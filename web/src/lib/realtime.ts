// 실시간 알림 (SSE). EventSource 는 Authorization 머리글을 못 붙여서 fetch 스트림으로 직접 읽어요.
// 끊기면 1초 → 최대 30초 간격으로 다시 붙고, 다시 붙을 때마다 { type: 'hello' } 를 흘려서
// 화면이 놓친 메시지를 새로 불러오게 해요.
import type { ServerEvent } from '@shared/domain';
import { API_BASE, freshAccessToken, refreshTokens } from './api';

type Listener = (e: ServerEvent) => void;
const listeners = new Set<Listener>();

export function onServerEvent(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

const emit = (e: ServerEvent) => listeners.forEach((l) => l(e));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 로그인한 동안 한 번 켜 두면 돼요. 돌려준 함수를 부르면 꺼져요. */
export function startRealtime(): () => void {
  let stopped = false;
  let ctrl: AbortController | null = null;

  (async () => {
    let delay = 1000;
    while (!stopped) {
      try {
        const token = await freshAccessToken();
        if (!token) return;
        ctrl = new AbortController();
        const res = await fetch(`${API_BASE}/events`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal: ctrl.signal,
        });
        if (res.status === 401) {
          if (!(await refreshTokens())) return;
          continue;
        }
        if (!res.ok || !res.body) throw new Error(`events ${res.status}`);
        delay = 1000;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const data = chunk
              .split('\n')
              .filter((l) => l.startsWith('data:'))
              .map((l) => l.slice(5).trim())
              .join('\n');
            if (data) {
              try {
                emit(JSON.parse(data) as ServerEvent);
              } catch {
                /* 모르는 형식은 버려요 */
              }
            }
          }
        }
      } catch {
        /* 끊김 — 아래에서 다시 시도 */
      }
      if (stopped) break;
      await sleep(delay);
      delay = Math.min(delay * 2, 30_000);
    }
  })();

  return () => {
    stopped = true;
    ctrl?.abort();
  };
}
