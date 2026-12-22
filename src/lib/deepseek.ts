import { DEEPSEEK_BASE_URL } from '../constants';
import type { AppState, DeepSeekSettings } from '../types';
import { addDays, todayISO } from './date';
import { buildDeepSeekSummary } from './stats';

export type DeepSeekErrorCode =
  | 'config'
  | 'network'
  | 'auth'
  | 'balance'
  | 'rate-limit'
  | 'bad-request'
  | 'server'
  | 'empty'
  | 'format'
  | 'timeout';

export class DeepSeekError extends Error {
  code: DeepSeekErrorCode;
  status?: number;

  constructor(code: DeepSeekErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'DeepSeekError';
    this.code = code;
    this.status = status;
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const COACH_SYSTEM_PROMPT = [
  '你是一位严谨、务实的力量训练与体重管理教练。用户会提供一段由 App 聚合的训练数据摘要。',
  '请只根据摘要里的事实分析；数据不足就明确说缺少什么，不编造训练、伤病、饮食或体重变化的原因。',
  '不做医疗诊断，不建议带伤硬练、极端节食、脱水减重或使用药物；出现持续疼痛、眩晕、胸闷等情况时建议咨询医生或康复师。',
  '语气像靠谱的教练：直接、具体、不说空话。避免夸张承诺，不制造身材焦虑。',
  '使用简体中文和 Markdown。总长度控制在 600–800 个汉字，结构必须包含以下四个二级标题：',
  '## 一句话结论',
  '## 做得好的',
  '## 需要留意',
  '## 下周这样做',
  '最后一节给 3 条可执行动作，每条都尽量引用摘要中的数字，或说明缺什么数据。',
].join('\n');

export async function callDeepSeek(
  settings: DeepSeekSettings,
  messages: ChatMessage[],
  options: { signal?: AbortSignal; maxTokens?: number; temperature?: number; model?: string; timeoutMs?: number } = {},
): Promise<string> {
  const apiKey = settings.apiKey.trim();
  if (!apiKey) throw new DeepSeekError('config', '还没有填写 DeepSeek API Key。');
  const baseUrl = (settings.baseUrl.trim() || DEEPSEEK_BASE_URL).replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(`${baseUrl}/chat/completions`);
  } catch {
    throw new DeepSeekError('config', 'DeepSeek 接口地址格式不正确。');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname))) {
    throw new DeepSeekError('config', 'DeepSeek 接口地址必须是 HTTPS（本机调试除外）。');
  }
  if (url.username || url.password) throw new DeepSeekError('config', '接口地址里不要放用户名或密码。');
  const model = options.model?.trim() || settings.model.trim() || 'deepseek-chat';
  const body: Record<string, unknown> = {
    model,
    messages,
    stream: false,
    max_tokens: options.maxTokens ?? 1200,
  };
  if (typeof options.temperature === 'number') body.temperature = options.temperature;

  const controller = new AbortController();
  let timedOut = false;
  const timeoutMs = options.timeoutMs ?? (model.includes('reasoner') ? 120_000 : 60_000);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const externalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener('abort', externalAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch (error) {
    if (controller.signal.aborted) {
      if (timedOut) throw new DeepSeekError('timeout', 'DeepSeek 响应超时了，稍后再试一次。');
      throw new DeepSeekError('timeout', '已取消本次分析。');
    }
    throw new DeepSeekError(
      'network',
      '无法连接 DeepSeek。请检查网络；如果开启了广告拦截或防火墙，请允许访问 api.deepseek.com。',
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', externalAbort);
  }

  if (!response.ok) {
    let serverMessage = '';
    try {
      const payload = (await response.json()) as { error?: { message?: string } | string };
      serverMessage = typeof payload.error === 'string' ? payload.error : payload.error?.message ?? '';
    } catch {
      // 保持空字符串，用下面的本地化提示。
    }
    if (response.status === 401) throw new DeepSeekError('auth', 'DeepSeek API Key 无效或已失效，请到设置里更新。', 401);
    if (response.status === 402) throw new DeepSeekError('balance', 'DeepSeek 账户余额不足，请先去开放平台充值。', 402);
    if (response.status === 429) throw new DeepSeekError('rate-limit', '请求太频繁或额度暂时用完了，稍等一会儿再试。', 429);
    if (response.status === 400) {
      throw new DeepSeekError('bad-request', `DeepSeek 无法处理这次请求${serverMessage ? `：${serverMessage}` : '，请检查模型名称。'}`, 400);
    }
    throw new DeepSeekError('server', `DeepSeek 服务暂时出错（${response.status}），稍后再试。`, response.status);
  }
  let data: { choices?: Array<{ message?: { content?: string | null }; finish_reason?: string }> };
  try {
    data = await response.json();
  } catch {
    throw new DeepSeekError('empty', 'DeepSeek 返回了无法解析的内容，请稍后再试。');
  }
  const content = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!content) throw new DeepSeekError('empty', 'DeepSeek 这次没有返回分析内容，请再试一次。');
  return content;
}

export async function testDeepSeekConnection(settings: DeepSeekSettings): Promise<string> {
  return callDeepSeek(
    settings,
    [
      { role: 'system', content: '你是一个连接测试助手。只回复“连接成功”。' },
      { role: 'user', content: '连接测试' },
    ],
    { maxTokens: 24, temperature: 0, timeoutMs: 45_000 },
  );
}

export function buildReportMessages(
  summary: string,
  rangeDays: number,
  context: { goalWeight?: number | null } = {},
): ChatMessage[] {
  const goal =
    typeof context.goalWeight === 'number' && Number.isFinite(context.goalWeight)
      ? `用户自设目标体重：${context.goalWeight} kg（仅作方向参考，不要求快速达到）。`
      : '用户未设置目标体重。';
  return [
    { role: 'system', content: COACH_SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        `请基于以下最近 ${rangeDays} 天的聚合训练数据做一次复盘。${goal}`,
        '',
        summary,
        '',
        '请直接输出分析正文，不要复述数据表，也不要询问额外隐私。',
      ].join('\n'),
    },
  ];
}

export async function requestTrainingReview(
  state: AppState,
  rangeDays: number,
  options: { signal?: AbortSignal; today?: string } = {},
): Promise<{ content: string; summary: string }> {
  const today = options.today ?? todayISO();
  const from = addDays(today, -(rangeDays - 1));
  const summary = buildDeepSeekSummary(state, today, rangeDays);
  const content = await callDeepSeek(
    state.settings.deepseek,
    buildReportMessages(summary, rangeDays, { goalWeight: state.settings.goalWeight }),
    { signal: options.signal, maxTokens: 1600, temperature: 0.45 },
  );
  void from;
  return { content, summary };
}
