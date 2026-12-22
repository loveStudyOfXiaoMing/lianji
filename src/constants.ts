import type { Area, AreaOrMixed } from './types';

export interface AreaStyle {
  label: string;
  full: string;
  short: string;
  color: string;
  soft: string;
  ink: string;
}

export const AREA_META: Record<AreaOrMixed, AreaStyle> = {
  chest: { label: '胸', full: '胸部', short: '胸', color: '#E56A49', soft: '#FBE4DC', ink: '#87341F' },
  back: { label: '背', full: '背部', short: '背', color: '#268C7B', soft: '#DDF3ED', ink: '#165A50' },
  shoulders: { label: '肩', full: '肩部', short: '肩', color: '#8B6FE8', soft: '#ECE6FB', ink: '#563C9F' },
  legs: { label: '腿', full: '腿部', short: '腿', color: '#4078D6', soft: '#E1EBFB', ink: '#244D8F' },
  arms: { label: '臂', full: '手臂', short: '臂', color: '#C98A2E', soft: '#F8EBD6', ink: '#7D5415' },
  core: { label: '核心', full: '核心', short: '核', color: '#B66697', soft: '#F5E2EE', ink: '#783C60' },
  glutes: { label: '臀', full: '臀部', short: '臀', color: '#CC6685', soft: '#F9E2E9', ink: '#82374E' },
  cardio: { label: '有氧', full: '有氧', short: '有', color: '#D9587A', soft: '#FBE1E8', ink: '#8C2E48' },
  other: { label: '其他', full: '其他', short: '其', color: '#78847C', soft: '#E9EDE9', ink: '#47504A' },
  mixed: { label: '综合', full: '综合训练', short: '混', color: '#52645B', soft: '#E6ECE8', ink: '#2D4137' },
};

export const AREA_OPTIONS: Area[] = [
  'chest',
  'back',
  'shoulders',
  'legs',
  'arms',
  'core',
  'glutes',
  'cardio',
  'other',
];

export const ROUTINE_AREA_OPTIONS: AreaOrMixed[] = [...AREA_OPTIONS, 'mixed'];

export function areaStyle(area: AreaOrMixed | undefined | null): AreaStyle {
  return AREA_META[area ?? 'other'] ?? AREA_META.other;
}

export const HERO_LINES: Record<AreaOrMixed, string> = {
  chest: '把胸，练扎实。',
  back: '把背，拉展开。',
  shoulders: '把肩，撑起来。',
  legs: '把腿，踩稳了。',
  arms: '让手臂，更有力。',
  core: '把核心，收紧。',
  glutes: '把臀腿，练到位。',
  cardio: '让心跳，带节奏。',
  other: '按自己的节奏练。',
  mixed: '今天，认真流汗。',
};

export const RECOVERY_TIPS = [
  { title: '睡够一点', text: '今晚尽量留出 7–9 小时睡眠' },
  { title: '吃点蛋白', text: '每餐有一掌心优质蛋白' },
  { title: '轻松走走', text: '饭后散步 15–20 分钟' },
];

export const WEEKDAYS_SHORT = ['一', '二', '三', '四', '五', '六', '日'];
export const WEEKDAYS_FULL = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export const STORAGE_KEY = 'lianji.state.v1';
export const APP_VERSION = '1.2.0';
export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
export const DEEPSEEK_MODELS = [
  { id: 'deepseek-chat', name: 'DeepSeek V3 · 快速' },
  { id: 'deepseek-reasoner', name: 'DeepSeek R1 · 深度推理' },
];
