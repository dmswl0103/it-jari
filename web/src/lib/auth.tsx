// 로그인 상태 — 회원 정보, 안 읽은 메시지 수, 실시간 연결을 앱 전체에 나눠 줘요.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AuthResponse, Role, User } from '@shared/domain';
import { api, tokens } from './api';
import { onServerEvent, startRealtime } from './realtime';

export interface SignupInput {
  email: string;
  password: string;
  name: string;
  role: Exclude<Role, 'admin'>;
  phone?: string;
  agreeTerms: boolean;
  agreePrivacy: boolean;
}

interface AuthState {
  user: User | null;
  ready: boolean; // 처음 로그인 확인이 끝났는지
  unread: number;
  login: (email: string, password: string) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [unread, setUnread] = useState(0);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const refreshMe = useCallback(async () => {
    if (!tokens.get()) {
      setUser(null);
      setUnread(0);
      return;
    }
    try {
      const me = await api<{ user: User | null; unread: number }>('/me');
      setUser(me.user);
      setUnread(me.unread);
    } catch {
      /* 네트워크 문제면 그대로 둬요 */
    }
  }, []);

  useEffect(() => {
    refreshMe().finally(() => setReady(true));
    // refresh 가 실패해 토큰이 지워지면 로그아웃 상태로
    return tokens.onCleared(() => {
      setUser(null);
      setUnread(0);
    });
  }, [refreshMe]);

  // 로그인한 동안 실시간 연결. 남이 보낸 메시지가 오면 안 읽음 수를 다시 물어봐요.
  useEffect(() => {
    if (!user) return;
    const stop = startRealtime();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onServerEvent((e) => {
      if ((e.type === 'message' && e.message.senderId !== userRef.current?.id) || e.type === 'hello') {
        clearTimeout(timer);
        timer = setTimeout(() => void refreshMe(), 300);
      }
    });
    return () => {
      stop();
      off();
      clearTimeout(timer);
    };
  }, [user?.id, refreshMe]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      unread,
      refreshMe,
      setUser,
      async login(email, password) {
        const r = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
        tokens.set(r);
        setUser(r.user);
        void refreshMe();
        return r.user;
      },
      async signup(input) {
        const r = await api<AuthResponse>('/auth/signup', { method: 'POST', body: input });
        tokens.set(r);
        setUser(r.user);
        return r.user;
      },
      async logout() {
        const t = tokens.get();
        if (t) await api('/auth/logout', { method: 'POST', body: { refreshToken: t.refreshToken } }).catch(() => {});
        tokens.clear();
        setUser(null);
        setUnread(0);
      },
    }),
    [user, ready, unread, refreshMe],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('AuthProvider 밖에서 useAuth 를 불렀어요');
  return v;
}
