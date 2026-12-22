import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadExerciseCatalog } from './exerciseGuides';
import { DeepSeekError } from './deepseek';
import {
  buildExerciseAdvisorMessages,
  parseExerciseRecommendations,
  suggestExercisesForRoutine,
} from './exerciseAdvisor';

const settings = {
  apiKey: 'sk-test-only',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com',
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DeepSeek 模板动作推荐', () => {
  it('提示词包含用户要求、已有动作和完整动作目录', async () => {
    const catalog = await loadExerciseCatalog();
    const messages = buildExerciseAdvisorMessages(
      catalog,
      '家里只有哑铃，想练胸和肩，40 分钟',
      5,
      ['杠铃卧推', '上斜哑铃卧推'],
      'chest',
    );
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('只从用户消息提供的动作目录中选择');
    const user = messages[1].content;
    expect(user).toContain('家里只有哑铃，想练胸和肩，40 分钟');
    expect(user).toContain('当前模板部位：胸部');
    expect(user).toContain('模板里已有这些动作（不要重复推荐）：杠铃卧推、上斜哑铃卧推');
    expect(user).toContain('请推荐最多 5 个动作');
    expect(user).toContain('0025|杠铃卧推|胸部|杠铃');
    const catalogLines = user.split('\n').filter((line) => /^\d{4}\|/.test(line));
    expect(catalogLines).toHaveLength(1324);
    expect(user).not.toContain('sk-test-only');
  });

  it('从模型 JSON 中校验并采用动作，过滤未知 id、重复项和已有动作', async () => {
    const catalog = await loadExerciseCatalog();
    const raw = JSON.stringify({
      summary: '胸肩哑铃组合，优先练推类动作。',
      items: [
        { id: '0334', sets: 4, reps: '12-15', reason: '练肩中束，哑铃就能做' },
        { id: '9999', sets: 3, reps: '10', reason: '不存在的动作' },
        { id: '0334', sets: 3, reps: '10', reason: '重复' },
        { id: '0025', sets: 9, reps: '12–15 次', reason: '已经有杠铃卧推，应被过滤' },
        { id: 289, sets: 3.6, reps: '8', reason: '  哑铃卧推，  适合替代杠铃  ' },
        { id: '0652', sets: 0, reps: '力竭', reason: '已有引体向上' },
      ],
    });
    const result = parseExerciseRecommendations(
      `\`\`\`json\n${raw}\n\`\`\``,
      catalog,
      ['杠铃卧推', '引体向上'],
      3,
    );
    expect(result.summary).toBe('胸肩哑铃组合，优先练推类动作。');
    expect(result.items.map((item) => item.guide.name)).toEqual(['哑铃侧平举', '哑铃卧推']);
    expect(result.items[0]).toMatchObject({ sets: 4, reps: '12-15', reason: '练肩中束，哑铃就能做' });
    expect(result.items[1]).toMatchObject({ sets: 4, reps: '8', reason: '哑铃卧推， 适合替代杠铃' });
    expect(result.items[1].guide.id).toBe('0289');
  });

  it('次数和组数不合法时落回安全值，并最多采用请求的数量', async () => {
    const catalog = await loadExerciseCatalog();
    const mk = (id: string, reps: unknown, sets: unknown) => ({ id, reps, sets, reason: '' });
    const result = parseExerciseRecommendations(
      JSON.stringify({
        items: [
          mk('0025', '20-8', 99),
          mk('0026', '力竭', -2),
          mk('0027', '12 次', 'abc'),
          mk('0028', '15~20', 0),
          mk('0029', '10', 7),
        ],
      }),
      catalog,
      [],
      4,
    );
    // 0026 在目录中是杠铃弯举，但次数非法 → 回落 10；0025 的范围倒置 → 回落 10
    expect(result.items[0]).toMatchObject({ sets: 6, reps: '10' });
    expect(result.items[1]).toMatchObject({ sets: 1, reps: '10' });
    expect(result.items[2]).toMatchObject({ sets: 3, reps: '12' });
    expect(result.items[3]).toMatchObject({ sets: 1, reps: '15-20' });
    expect(result.items).toHaveLength(4);
    expect(result.summary).toContain('4 个动作');
  });

  it('无法解析的 JSON、空 items 或全是目录外动作都会报 format 错误', async () => {
    const catalog = await loadExerciseCatalog();
    for (const raw of [
      '不是 JSON',
      JSON.stringify({ items: [] }),
      JSON.stringify({ items: [{ id: '9999' }, { id: 'nope' }] }),
    ]) {
      let caught: unknown;
      try {
        parseExerciseRecommendations(raw, catalog);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DeepSeekError);
      expect((caught as DeepSeekError).code).toBe('format');
    }
  });

  it('发送一次 chat completions 请求，采用有效推荐并返回建议组数次数', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://api.deepseek.com/chat/completions');
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe('deepseek-chat');
      expect(body.max_tokens).toBe(1600);
      expect(body.messages[0].content).toContain('JSON');
      const user = body.messages[1].content;
      expect(user).toContain('膝盖不太舒服，想选对膝盖友好的腿部动作');
      expect(user).toContain('模板里已有这些动作（不要重复推荐）：腿举');
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: '先选两个低冲击的腿部动作。',
                  items: [
                    { id: '0599', sets: 3, reps: '12', reason: '坐姿腿弯举对膝盖压力相对小' },
                    { id: '0739', sets: 3, reps: '10', reason: '腿举已在模板里，应被过滤' },
                  ],
                }),
              },
              finish_reason: 'stop',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', mockFetch);
    const result = await suggestExercisesForRoutine(settings, {
      requirements: '膝盖不太舒服，想选对膝盖友好的腿部动作',
      count: 1,
      existingNames: ['腿举'],
      areaHint: 'legs',
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].guide.name).toBe('杠杆坐姿腿弯举');
    expect(result.items[0]).toMatchObject({ sets: 3, reps: '12' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('没有配置 Key 或没有写要求时不会发请求', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    await expect(
      suggestExercisesForRoutine({ ...settings, apiKey: '' }, { requirements: '练胸', count: 3 }),
    ).rejects.toMatchObject({ code: 'config' });
    await expect(
      suggestExercisesForRoutine(settings, { requirements: '   ', count: 3 }),
    ).rejects.toMatchObject({ code: 'config' });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
