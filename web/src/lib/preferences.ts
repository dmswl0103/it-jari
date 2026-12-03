// 청년이 고른 조건. 이 기기(localStorage)에 두고, 청년으로 로그인했으면 서버에도 저장해요.
import type { Budget, Preferences } from '@shared/domain';
import { api } from './api';

export type { Preferences };

const KEY = 'itjari_prefs';

/** 준비한 돈 구간 (만 원). high는 위쪽 끝이 없어요. */
export const budgetRange: Record<Budget, [number, number]> = {
  low: [0, 1000],
  mid: [1000, 3000],
  high: [3000, Infinity],
};

export function loadLocalPreferences(): Preferences | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Preferences) : null;
  } catch {
    return null;
  }
}

export function saveLocalPreferences(p: Preferences): void {
  localStorage.setItem(KEY, JSON.stringify(p));
}

/** 로그인한 청년이면 서버 값을 먼저, 없으면 이 기기 값 */
export async function loadPreferences(loggedInSeeker: boolean): Promise<Preferences | null> {
  if (loggedInSeeker) {
    try {
      const { preferences } = await api<{ preferences: Preferences | null }>('/me/preferences');
      if (preferences) {
        saveLocalPreferences(preferences);
        return preferences;
      }
    } catch {
      /* 아래로 */
    }
  }
  return loadLocalPreferences();
}

export async function savePreferences(p: Preferences, loggedInSeeker: boolean): Promise<void> {
  saveLocalPreferences(p);
  if (loggedInSeeker) await api('/me/preferences', { method: 'PUT', body: p });
}
