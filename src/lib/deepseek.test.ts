import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppState, Session } from '../types';
import { createInitialState } from './seed';
import {
  buildReportMessages,
  callDeepSeek,
  requestTrainingReview,
  testDeepSeekConnection,
} from './deepseek';

function baseState(): AppState {
  return createInitialState(new Date(2026, 11, 22, 12));
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeDoneBenchSession(date: string): Session {
  const ts = Date.parse(`${date}T12:00:00+08:00`);
  return {
    id: `local-${date}`,
    date,
    routineId: 'seed-chest',
    name: '胸日 · 推力',
    area: 'chest',
    createdAt: ts,
    updatedAt: ts,
    completedAt: ts,
    exercises: [
      {
        id: `ex-${date}`,
        name: '杠铃卧推',
        area: 'chest',
        sets: [{ id: 's1', weight: 60, reps: 8, done: true }],
      },
    ],
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DeepSeek 接入', () => {
  const settings = { apiKey: 'sk-test-only', model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com' };

  it('发送 OpenAI 兼容的 chat completions 请求并读取正文', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://api.deepseek.com/chat/completions');
      expect(init?.method).toBe('POST');
      const headers = new Headers(init?.headers);
      expect(headers.get('Authorization')).toBe('Bearer sk-test-only');
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe('deepseek-chat');
      expect(body.stream).toBe(false);
      expect(body.temperature).toBe(0.4);
      expect(body.messages[0]).toEqual({ role: 'user', content: '你好' });
      return jsonResponse({ choices: [{ message: { content: '  这是复盘  ' }, finish_reason: 'stop' }] });
    });
    vi.stubGlobal('fetch', mockFetch);
    const content = await callDeepSeek(settings, [{ role: 'user', content: '你好' }], {
      temperature: 0.4,
      maxTokens: 500,
    });
    expect(content).toBe('这是复盘');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('缺少 Key、401、402、429、空响应都有清楚的错误类型', async () => {
    await expect(callDeepSeek({ ...settings, apiKey: '' }, [])).rejects.toMatchObject({ code: 'config' });
    for (const [status, code] of [
      [401, 'auth'],
      [402, 'balance'],
      [429, 'rate-limit'],
    ] as const) {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { message: 'server message' } }, status)));
      await expect(callDeepSeek(settings, [{ role: 'user', content: 'x' }])).rejects.toMatchObject({ code });
    }
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ choices: [{ message: { content: '   ' } }] })));
    await expect(callDeepSeek(settings, [{ role: 'user', content: 'x' }])).rejects.toMatchObject({ code: 'empty' });
  });

  it('网络错误与取消不会伪装成成功', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    await expect(callDeepSeek(settings, [{ role: 'user', content: 'x' }])).rejects.toMatchObject({ code: 'network' });
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError');
      return jsonResponse({});
    }));
    await expect(
      callDeepSeek(settings, [{ role: 'user', content: 'x' }], { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('连接测试只发极小的请求', async () => {
    const spy = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.max_tokens).toBe(24);
      return jsonResponse({ choices: [{ message: { content: '连接成功' } }] });
    });
    vi.stubGlobal('fetch', spy);
    expect(await testDeepSeekConnection(settings)).toBe('连接成功');
  });

  it('训练复盘只把聚合摘要发给模型，并附带目标体重', async () => {
    const captured: {
      body?: { messages: Array<{ role: string; content: string }>; model: string };
    } = {};
    vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      captured.body = JSON.parse(String(init?.body));
      return jsonResponse({ choices: [{ message: { content: '## 一句话结论\n继续稳住节奏。' } }] });
    }));
    const state = baseState();
    state.settings.deepseek = { ...settings };
    state.settings.name = '私密昵称';
    state.settings.goalWeight = 70;
    state.sessions = [makeDoneBenchSession('2026-12-22')];
    const { content, summary } = await requestTrainingReview(state, 28, { today: '2026-12-22' });
    expect(content).toContain('一句话结论');
    expect(summary).toContain('杠铃卧推');
    expect(captured.body?.model).toBe('deepseek-chat');
    expect(captured.body?.messages[0].role).toBe('system');
    expect(captured.body?.messages[1].content).toContain('目标体重：70 kg');
    expect(captured.body?.messages.map((message: { content: string }) => message.content).join('\n')).not.toContain('私密昵称');
  });

  it('复盘提示词要求四段结构、不诊断、不编造', () => {
    const messages = buildReportMessages('摘要', 28);
    expect(messages[0].content).toContain('## 一句话结论');
    expect(messages[0].content).toContain('## 下周这样做');
    expect(messages[0].content).toContain('不做医疗诊断');
    expect(messages[0].content).toContain('不编造');
    expect(messages[1].content).toContain('摘要');
  });
});
