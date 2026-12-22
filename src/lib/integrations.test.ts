import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../types';
import { createInitialState, SEED_ROUTINE_IDS } from './seed';
import { markLeave } from './actions';
import { makeDoneBenchSession } from './integration-fixtures';
import {
  applyOpenGymImport,
  deriveOpenGymCycle,
  fetchOpenGymSnapshot,
  normalizeOpenGymBaseUrl,
  OpenGymError,
  type OpenGymSnapshot,
  type OpenGymState,
} from './openGym';
import {
  buildReportMessages,
  callDeepSeek,
  DeepSeekError,
  requestTrainingReview,
  testDeepSeekConnection,
} from './deepseek';
import { buildDeepSeekSummary } from './stats';

function makeOgState(): OpenGymState {
  return {
    unit: 'kg',
    customEx: [{ id: 'custom-1', n: '我的器械划船', bp: 'back' }],
    routines: [
      {
        id: 'r-chest',
        name: 'OpenGym 推力',
        ex: [
          { id: '0025', sets: 4, reps: 8 },
          { id: '0814', sets: 3, reps: 10 },
        ],
      },
      {
        id: 'r-back',
        name: 'OpenGym 拉力',
        ex: [
          { id: '0652', sets: 4, reps: 8 },
          { id: 'custom-1', sets: 3, reps: 12 },
        ],
      },
    ],
    workouts: [
      {
        id: 'w-20',
        d: '2026-12-20',
        routineId: 'r-back',
        name: 'OpenGym 拉力',
        start: Date.parse('2026-12-20T10:00:00+08:00'),
        end: Date.parse('2026-12-20T11:00:00+08:00'),
        entries: [
          { id: '0652', sets: [{ w: 0, r: 8, done: true }, { w: 0, r: 7, done: true }] },
          { id: 'custom-1', sets: [{ w: 40, r: 12, done: true }, { w: 40, r: 12, done: true }] },
        ],
      },
      {
        id: 'w-16',
        d: '2026-12-16',
        routineId: 'r-chest',
        name: 'OpenGym 推力',
        start: Date.parse('2026-12-16T19:00:00+08:00'),
        end: Date.parse('2026-12-16T20:00:00+08:00'),
        entries: [
          {
            id: '0025',
            sets: [
              { w: 60, r: 8, done: true },
              { w: 60, r: 7, done: true },
              { w: 60, r: 6, done: false },
            ],
          },
          { id: '0814', sets: [{ w: 0, r: 10, done: true }] },
        ],
      },
      {
        id: 'w-22',
        d: '2026-12-22',
        routineId: 'r-chest',
        name: 'OpenGym 推力',
        entries: [{ id: '0025', sets: [{ w: 60, r: 8, done: true }] }],
      },
    ],
    bodyweight: [{ d: '2026-12-19', w: 73.4 }, { d: '2026-12-21', w: 73.1 }, { d: '2026-12-22', w: 72.9 }],
    exWeights: { '0025': { w: 60, d: '2026-12-16' } },
    rotation: { id: 'rot-1', sequence: ['r-chest', 'r-back', 'rest'] },
    queue: { ids: ['r-back'], rotationId: 'rot-1', startsOn: '2026-12-20' },
  };
}

function makeSnapshot(overrides: Partial<OpenGymSnapshot> = {}): OpenGymSnapshot {
  return {
    baseUrl: 'https://mock.opengym.test',
    token: 'ogt_test_token',
    user: { id: 'u-1', name: '阿哲' },
    scopes: { workouts: 'view', plans: 'view', bodyweight: 'view' },
    expiresAt: Date.now() + 86_400_000,
    state: makeOgState(),
    rev: 7,
    fetchedAt: Date.now(),
    ...overrides,
  };
}

function baseState(): AppState {
  return createInitialState(new Date(2026, 11, 22, 12));
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('OpenGym 只读同步', () => {
  it('验证并规范化服务器地址', () => {
    expect(normalizeOpenGymBaseUrl(' https://opengym.ch/ ')).toBe('https://opengym.ch');
    expect(normalizeOpenGymBaseUrl('https://example.com/gym/')).toBe('https://example.com/gym');
    expect(normalizeOpenGymBaseUrl('http://localhost:3000/')).toBe('http://localhost:3000');
    expect(() => normalizeOpenGymBaseUrl('http://example.com')).toThrow(OpenGymError);
    expect(() => normalizeOpenGymBaseUrl('https://user:pass@example.com')).toThrow(OpenGymError);
    expect(() => normalizeOpenGymBaseUrl('https://example.com/?x=1')).toThrow(OpenGymError);
    expect(() => normalizeOpenGymBaseUrl('')).toThrow(OpenGymError);
  });

  it('按文档调用 /api/token/me 与 /api/token/data，并带 Bearer', async () => {
    const calls: Array<{ url: string; auth: string }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({ url, auth: headers.get('Authorization') ?? '' });
      if (url.endsWith('/api/token/me')) {
        return jsonResponse({
          user: { id: 'u-1', name: '阿哲' },
          token: { scopes: { workouts: 'view' }, exp: 1893456000000 },
        });
      }
      return jsonResponse({ state: { workouts: [] }, rev: 4, wid: 'wid' });
    });
    const snapshot = await fetchOpenGymSnapshot('https://mock.opengym.test/', 'ogt_abc', mockFetch as unknown as typeof fetch);
    expect(calls).toEqual([
      { url: 'https://mock.opengym.test/api/token/me', auth: 'Bearer ogt_abc' },
      { url: 'https://mock.opengym.test/api/token/data', auth: 'Bearer ogt_abc' },
    ]);
    expect(snapshot.user.name).toBe('阿哲');
    expect(snapshot.rev).toBe(4);
    expect(snapshot.scopes).toEqual({ workouts: 'view' });
  });

  it('把 401/404/429 和网络失败翻译为可操作的中文错误', async () => {
    const token = 'ogt_abc';
    for (const [status, code] of [
      [401, 'auth'],
      [404, 'not-found'],
      [429, 'rate-limit'],
    ] as const) {
      const mockFetch = vi.fn(async () => jsonResponse({ error: 'x' }, status));
      await expect(
        fetchOpenGymSnapshot('https://mock.opengym.test', token, mockFetch as unknown as typeof fetch),
      ).rejects.toMatchObject({ code });
    }
    const rejectFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(
      fetchOpenGymSnapshot('https://mock.opengym.test', token, rejectFetch as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: 'network' });
    await expect(
      fetchOpenGymSnapshot('https://mock.opengym.test', '   ', rejectFetch as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: 'auth' });
  });

  it('映射动作名称、组数、重量与自定义动作，并保留 70% 主部位标签', () => {
    const state = baseState();
    state.sessions = [makeDoneBenchSession('2026-12-22')];
    state.weighIns = [
      { id: 'local-w', date: '2026-12-22', weight: 72.5, source: 'local', createdAt: 1 },
    ];
    state.schedule = markLeave(state, '2026-12-23', '', 1).schedule;
    const { state: next, receipt } = applyOpenGymImport(state, makeSnapshot(), {
      workouts: true,
      bodyweight: true,
      routines: true,
      cycle: true,
    }, Date.parse('2026-12-22T21:00:00+08:00'));
    expect(receipt).toMatchObject({
      workouts: 2,
      weighIns: 2,
      routines: 2,
      skippedWorkouts: 1,
      skippedWeighIns: 1,
      cycleApplied: true,
      cycleDays: 3,
    });
    expect(next.sessions.filter((session) => session.source === 'opengym')).toHaveLength(2);
    expect(next.sessions.filter((session) => session.source === 'local')).toHaveLength(1);
    const w20 = next.sessions.find((session) => session.externalId === 'w-20');
    expect(w20?.exercises[0].name).toBe('引体向上');
    expect(w20?.exercises[1].name).toBe('我的器械划船');
    expect(w20?.exercises[1].sets).toHaveLength(2);
    const w16 = next.sessions.find((session) => session.externalId === 'w-16');
    expect(w16?.exercises[0].name).toBe('杠铃卧推');
    expect(w16?.exercises[0].sets).toHaveLength(2); // 未完成的那一组不导入
    expect(next.weighIns).toHaveLength(3);
    expect(next.weighIns.find((entry) => entry.date === '2026-12-19')?.weight).toBe(73.4);
    expect(next.routines.find((routine) => routine.id === 'og:r-chest')?.area).toBe('chest');
    expect(next.schedule.anchor).toBe('2026-12-22');
    expect(next.schedule.cycle.map((item) => item.routineId)).toEqual(['og:r-chest', 'og:r-back', null]);
    expect(next.schedule.leaves['2026-12-23']).toBeUndefined(); // 使用 OG 周期会从今天起算
    expect(next.settings.openGym.userName).toBe('阿哲');
    expect(next.settings.openGym.token).toBe('ogt_test_token');
  });

  it('重复同步不重复叠加训练、体重或模板', () => {
    const initial = baseState();
    const snapshot = makeSnapshot();
    const first = applyOpenGymImport(initial, snapshot, {
      workouts: true,
      bodyweight: true,
      routines: true,
      cycle: false,
    });
    const second = applyOpenGymImport(first.state, snapshot, {
      workouts: true,
      bodyweight: true,
      routines: true,
      cycle: false,
    });
    expect(second.state.sessions).toHaveLength(first.state.sessions.length);
    expect(second.state.weighIns).toHaveLength(first.state.weighIns.length);
    expect(second.state.routines).toHaveLength(first.state.routines.length);
    expect(second.receipt.workouts).toBe(3);
    expect(second.receipt.weighIns).toBe(0);
    expect(second.receipt.routines).toBe(0);
  });

  it('OpenGym 单位是 lb 时换算为 kg', () => {
    const og: OpenGymState = {
      unit: 'lb',
      workouts: [
        {
          id: 'wlb',
          d: '2026-12-15',
          entries: [{ id: '0025', sets: [{ w: 225, r: 5, done: true }] }],
        },
      ],
      bodyweight: [{ d: '2026-12-15', w: 160 }],
    };
    const snapshot = makeSnapshot({ state: og });
    const { state } = applyOpenGymImport(baseState(), snapshot, {
      workouts: true,
      bodyweight: true,
      routines: true,
      cycle: false,
    });
    expect(state.weighIns[0].weight).toBe(72.6);
    expect(state.sessions[0].exercises[0].sets[0].weight).toBe(102.1);
  });

  it('周期优先用 rotation.sequence，缺失时退回 queue.ids', () => {
    const routines = [
      { id: 'og:r-chest', name: 'c', area: 'chest' as const, exercises: [], updatedAt: 1 },
      { id: 'og:r-back', name: 'b', area: 'back' as const, exercises: [], updatedAt: 1 },
    ];
    expect(
      deriveOpenGymCycle(
        { rotation: { sequence: ['r-chest', 'rest', 'r-back'] }, queue: { ids: ['r-back'] } },
        routines,
      ).map((item) => item.routineId),
    ).toEqual(['og:r-chest', null, 'og:r-back']);
    expect(
      deriveOpenGymCycle({ queue: { ids: ['r-back', 'r-chest'] } }, routines).map((item) => item.routineId),
    ).toEqual(['og:r-back', 'og:r-chest']);
  });

  it('空 state 仍可保存连接配置', () => {
    const snapshot = makeSnapshot({ state: null, rev: 0 });
    const { state, receipt } = applyOpenGymImport(baseState(), snapshot, {
      workouts: true,
      bodyweight: true,
      routines: true,
      cycle: true,
    });
    expect(receipt.workouts).toBe(0);
    expect(receipt.cycleApplied).toBe(false);
    expect(state.settings.openGym.token).toBe('ogt_test_token');
    expect(state.sessions).toHaveLength(0);
  });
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
