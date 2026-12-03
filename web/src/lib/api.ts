// API 호출 — 로그인은 JWT. access token 을 Authorization 머리글로 붙이고,
// 만료되면 refresh token 으로 한 번 갱신한 뒤 다시 보내요.
import type { AuthResponse, AuthTokens } from '@shared/domain';

export const API_BASE = `${import.meta.env.BASE_URL}api`; // /it_jari/api

const KEY = 'itjari_auth';

interface Stored extends AuthTokens {
  expiresAt: number; // ms
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ── 토큰 보관 ─────────────────────────────────────────────────────────

const listeners = new Set<() => void>();

export const tokens = {
  get(): Stored | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Stored) : null;
    } catch {
      return null;
    }
  },
  set(t: AuthTokens): void {
    const stored: Stored = { ...t, expiresAt: Date.now() + t.expiresIn * 1000 };
    localStorage.setItem(KEY, JSON.stringify(stored));
  },
  clear(): void {
    localStorage.removeItem(KEY);
    listeners.forEach((l) => l());
  },
  /** 갱신에 실패해 로그아웃됐을 때 알림 */
  onCleared(l: () => void): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

// ── 갱신 (동시에 여러 요청이 만료돼도 한 번만) ─────────────────────────

let refreshing: Promise<boolean> | null = null;

export function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  const current = tokens.get();
  if (!current) return Promise.resolve(false);
  refreshing = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        // 다른 탭이 먼저 갱신했을 수 있어요 — 저장된 토큰이 바뀌었으면 그걸 써요.
        if (tokens.get()?.refreshToken !== current.refreshToken) return true;
        tokens.clear();
        return false;
      }
      tokens.set((await res.json()) as AuthResponse);
      return true;
    } catch {
      return false; // 네트워크 문제 — 토큰은 지우지 않아요
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** 곧 만료될 토큰은 미리 갱신해요. */
export async function freshAccessToken(): Promise<string | null> {
  const t = tokens.get();
  if (!t) return null;
  if (t.expiresAt - Date.now() < 30_000) await refreshTokens();
  return tokens.get()?.accessToken ?? null;
}

// ── 호출 ──────────────────────────────────────────────────────────────

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const send = async () => {
    const access = await freshAccessToken();
    return fetch(`${API_BASE}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && tokens.get()) {
      const peek = (await res.clone().json().catch(() => ({}))) as { error?: string };
      if (peek.error === 'token_expired' && (await refreshTokens())) res = await send();
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'network', '인터넷 연결을 확인해 주세요.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? 'error', data.message ?? '잠시 문제가 생겼어요. 다시 해 주세요.');
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : '잠시 문제가 생겼어요.';
}
