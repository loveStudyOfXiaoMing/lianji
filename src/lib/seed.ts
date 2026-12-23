import { DEEPSEEK_BASE_URL, STORAGE_KEY } from '../constants';
import type { AppState } from '../types';
import { todayISO } from './date';

export function createInitialState(now: Date = new Date()): AppState {
  return {
    version: 1,
    settings: {
      name: '',
      goalWeight: null,
      restSec: 90,
      restSound: true,
      restKeepAwake: false,
      deepseek: {
        apiKey: '',
        model: 'deepseek-chat',
        baseUrl: DEEPSEEK_BASE_URL,
      },
    },
    routines: [],
    schedule: {
      anchor: todayISO(now),
      cycle: [],
      leaves: {},
      dayChoices: {},
    },
    sessions: [],
    weighIns: [],
    aiReports: [],
  };
}

export function clearLocalState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略无痕模式等环境下的存储错误
  }
  try {
    if (typeof sessionStorage === 'undefined') return;
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith('lianji.workout-run.')) sessionStorage.removeItem(key);
    }
  } catch {
    // 忽略无痕模式等环境下的存储错误
  }
}
