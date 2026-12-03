// 클릭 기록 — 서버(/api/track)에 쌓아 관리자 화면에서 봐요. 개인정보는 넣지 않아요. 실패해도 화면은 그대로.
import { API_BASE, tokens } from './api';

export type TrackEvent =
  | 'match_submit'
  | 'shop_view'
  | 'inquiry_click'
  | 'signup_view'
  | 'signup_done'
  | 'listing_submit'
  | 'ad_view'
  | 'ad_request';

export function track(event: TrackEvent, payload?: Record<string, string | number | boolean | null>): void {
  const access = tokens.get()?.accessToken;
  fetch(`${API_BASE}/track`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    body: JSON.stringify({ event, payload }),
  }).catch(() => {});
}
