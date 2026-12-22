import { areaStyle } from '../constants';
import type { AreaOrMixed, DeepSeekSettings } from '../types';
import { callDeepSeek, DeepSeekError, type ChatMessage } from './deepseek';
import {
  EXERCISE_GUIDE_ALIASES,
  loadExerciseCatalog,
  type ExerciseGuide,
} from './exerciseGuides';

export interface ExerciseRecommendation {
  guide: ExerciseGuide;
  sets: number;
  reps: string;
  reason: string;
}

export interface AdvisorResult {
  summary: string;
  items: ExerciseRecommendation[];
}

const ADVISOR_SYSTEM_PROMPT = [
  '你是一名严谨、务实的力量训练教练。用户想为一份训练模板挑选动作。',
  '你必须只从用户消息提供的动作目录中选择动作：id 必须照抄目录里的编号，绝不能编造编号，也不能推荐目录之外的动作。',
  '根据用户的目标部位、可用器械、训练时长、经验与偏好挑选互补的动作；不要重复同一个动作，不要推荐“模板里已有”的动作。',
  '每个动作给出组数（1–6 的整数）、次数（用“8-12”或“10”这样的字符串）和不超过 28 个汉字的具体理由。不要编造用户的训练重量或身体数据。',
  '不诊断疾病或伤病，不承诺疗效。若用户提到疼痛、伤病、孕期或术后情况，保持保守，建议先咨询医生或康复师，避免推荐高风险动作。',
  '全部用简体中文。只输出一个合法 JSON 对象，不要 Markdown 代码块、不要注释或多余文字。JSON 格式必须是：',
  '{"summary":"一句不超过 40 字的总体说明","items":[{"id":"0025","sets":4,"reps":"8-12","reason":"具体理由"}]}',
].join('\n');

function normalizedName(name: string): string {
  return name.trim().toLowerCase();
}

export function buildExerciseAdvisorMessages(
  catalog: ExerciseGuide[],
  requirements: string,
  count: number,
  existingNames: string[],
  areaHint?: AreaOrMixed,
): ChatMessage[] {
  const cleanRequirements = requirements.trim().slice(0, 400);
  const cleanExisting = existingNames
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, 60);
  const catalogLines = catalog.map(
    (guide) => `${guide.id}|${guide.name}|${areaStyle(guide.area).full}|${guide.equipment}`,
  );
  const context: string[] = [];
  if (areaHint && areaHint !== 'mixed' && areaHint !== 'other') {
    context.push(`当前模板部位：${areaStyle(areaHint).full}`);
  }
  if (cleanExisting.length) {
    context.push(`模板里已有这些动作（不要重复推荐）：${cleanExisting.join('、')}`);
  }
  const userContent = [
    '用户要求：',
    cleanRequirements,
    ...(context.length ? ['', ...context] : []),
    '',
    `请推荐最多 ${Math.max(1, Math.min(8, Math.round(count)))} 个动作。`,
    '',
    '可用动作目录如下。每行格式：ID|中文名|部位|器械',
    catalogLines.join('\n'),
  ].join('\n');
  return [
    { role: 'system', content: ADVISOR_SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ];
}

function cleanReps(raw: unknown): string {
  const text = String(raw ?? '')
    .trim()
    .replace(/[–—−~～至到]/g, '-')
    .replace(/\s+/g, '')
    .replace(/次$/, '');
  if (/^\d{1,3}(-\d{1,3})?$/.test(text)) {
    const numbers = text.split('-').map(Number);
    if (numbers.every((value) => value >= 1 && value <= 100)) {
      if (numbers.length === 1 || numbers[0] <= numbers[1]) return text;
    }
  }
  return '10';
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const withoutFence = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(withoutFence) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = withoutFence.indexOf('{');
    const end = withoutFence.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(withoutFence.slice(start, end + 1)) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // 落到下面的统一提示。
      }
    }
  }
  throw new DeepSeekError(
    'format',
    'DeepSeek 返回的推荐格式无法解析，本次没有采用。请再试一次。',
  );
}

/**
 * 校验模型返回的 JSON：只接受动作目录中真实存在的 id，去掉重复动作和模板里已有的动作。
 * 这一步是最后一道闸门，即使模型不守格式，也不会把未知动作或离谱组数写进模板。
 */
export function parseExerciseRecommendations(
  rawContent: string,
  catalog: ExerciseGuide[],
  existingNames: string[] = [],
  count = 5,
): AdvisorResult {
  const root = extractJsonObject(rawContent);
  const byId = new Map(catalog.map((guide) => [guide.id, guide]));
  const existing = new Set(existingNames.map(normalizedName));
  const existingIds = new Set<string>();
  for (const name of existingNames) {
    const id = EXERCISE_GUIDE_ALIASES[name.trim()];
    if (id) existingIds.add(id);
  }
  const rawItems = Array.isArray(root.items) ? root.items : [];
  const limit = Math.max(1, Math.min(8, Math.round(count)));
  const items: ExerciseRecommendation[] = [];
  const used = new Set<string>();

  for (const candidate of rawItems) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue;
    const entry = candidate as Record<string, unknown>;
    const rawId = String(entry.id ?? '').trim();
    if (!rawId) continue;
    const id = /^\d{1,4}$/.test(rawId) ? rawId.padStart(4, '0') : rawId;
    const guide = byId.get(id) ?? byId.get(rawId);
    if (
      !guide ||
      used.has(guide.id) ||
      existing.has(normalizedName(guide.name)) ||
      existingIds.has(guide.id)
    ) {
      continue;
    }
    const requestedSets = Number(entry.sets);
    const sets = Number.isFinite(requestedSets)
      ? Math.max(1, Math.min(6, Math.round(requestedSets)))
      : 3;
    const reason =
      typeof entry.reason === 'string'
        ? entry.reason.replace(/\s+/g, ' ').trim().slice(0, 60)
        : '';
    items.push({ guide, sets, reps: cleanReps(entry.reps), reason });
    used.add(guide.id);
    if (items.length >= limit) break;
  }

  if (!items.length) {
    throw new DeepSeekError(
      'format',
      'DeepSeek 这次没有给出可用且不重复的动作，本次没有采用。请换个说法再试一次。',
    );
  }
  const summary =
    typeof root.summary === 'string' && root.summary.trim()
      ? root.summary.replace(/\s+/g, ' ').trim().slice(0, 120)
      : `已根据你的要求选出 ${items.length} 个动作。`;
  return { summary, items };
}

export async function suggestExercisesForRoutine(
  settings: DeepSeekSettings,
  input: {
    requirements: string;
    count: number;
    existingNames?: string[];
    areaHint?: AreaOrMixed;
    signal?: AbortSignal;
  },
): Promise<AdvisorResult> {
  const requirements = input.requirements.trim();
  if (!requirements) {
    throw new DeepSeekError('config', '先写一点你的要求，再让 DeepSeek 推荐动作。');
  }
  const catalog = await loadExerciseCatalog();
  const count = Math.max(1, Math.min(8, Math.round(input.count) || 5));
  const messages = buildExerciseAdvisorMessages(
    catalog,
    requirements,
    count,
    input.existingNames ?? [],
    input.areaHint,
  );
  const content = await callDeepSeek(settings, messages, {
    signal: input.signal,
    maxTokens: 1600,
    temperature: 0.35,
  });
  return parseExerciseRecommendations(content, catalog, input.existingNames ?? [], count);
}
