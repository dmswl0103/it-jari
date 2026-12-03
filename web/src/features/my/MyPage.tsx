// 내 정보 — 이름·연락처 고치기, 비밀번호 바꾸기, 로그아웃, 회원 탈퇴
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AuthResponse } from '@shared/domain';
import Button from '../../components/Button';
import { Field, TextInput } from '../../components/Field';
import { ChevronIcon } from '../../components/icons';
import Screen from '../../components/Screen';
import { ErrorBox } from '../../components/States';
import { roleLabel } from '../../data/labels';
import { api, errorMessage, tokens } from '../../lib/api';
import { useAuth } from '../../lib/auth';

export default function MyPage() {
  const { user, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<'none' | 'profile' | 'password' | 'delete'>('none');
  if (!user) return null;

  const links: { to: string; label: string }[] = [];
  if (user.role === 'seeker') links.push({ to: '/match', label: '내 조건' }, { to: '/chats', label: '대화' });
  if (user.role === 'owner') links.push({ to: '/owner/listings', label: '내 가게' }, { to: '/chats', label: '대화' });
  if (user.role === 'admin') links.push({ to: '/admin', label: '관리자 화면' });

  return (
    <Screen title="내 정보" tabs>
      <section className="rounded-[26px] bg-gradient-to-br from-brand-light via-brand to-brand-dark p-5 text-white shadow-lift">
        <p className="text-[13px] text-white/70">{roleLabel[user.role]}</p>
        <p className="mt-1 text-[22px] font-extrabold">{user.name}</p>
        <p className="mt-1 text-[14px] text-white/80">{user.email}</p>
        {user.phone && <p className="text-[14px] text-white/80">{user.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, '$1-$2-$3')}</p>}
      </section>

      <ul className="mt-5 divide-y divide-line/80 overflow-hidden rounded-[22px] bg-white shadow-card">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="flex items-center justify-between px-4 py-3.5 text-[15px] font-semibold text-ink hover:bg-mist">
              {l.label}
              <ChevronIcon />
            </Link>
          </li>
        ))}
        <MenuButton label="이름·연락처 고치기" open={panel === 'profile'} onClick={() => setPanel(panel === 'profile' ? 'none' : 'profile')} />
        {panel === 'profile' && <ProfileForm onDone={(u) => { setUser(u); setPanel('none'); }} />}
        <MenuButton label="비밀번호 바꾸기" open={panel === 'password'} onClick={() => setPanel(panel === 'password' ? 'none' : 'password')} />
        {panel === 'password' && <PasswordForm onDone={() => setPanel('none')} />}
      </ul>

      <div className="mt-6 space-y-3">
        <Button
          variant="outline"
          onClick={async () => {
            await logout();
            navigate('/', { replace: true });
          }}
        >
          로그아웃
        </Button>
        <button type="button" onClick={() => setPanel(panel === 'delete' ? 'none' : 'delete')} className="block w-full py-2 text-center text-[13px] text-sub underline">
          회원 탈퇴
        </button>
        {panel === 'delete' && <DeleteForm />}
      </div>
    </Screen>
  );
}

function MenuButton({ label, open, onClick }: { label: string; open: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center justify-between px-4 py-3.5 text-left text-[15px] font-semibold text-ink hover:bg-mist">
        {label}
        <span className={`transition ${open ? 'rotate-90' : ''}`}>
          <ChevronIcon />
        </span>
      </button>
    </li>
  );
}

function ProfileForm({ onDone }: { onDone: (u: AuthResponse['user']) => void }) {
  const { user } = useAuth();
  const [name, setName] = useState(user!.name);
  const [phone, setPhone] = useState(user!.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ user: AuthResponse['user'] }>('/me', { method: 'PATCH', body: { name, phone } });
      onDone(r.user);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="space-y-4 bg-mist px-4 py-4">
      <Field label="이름 또는 닉네임">
        <TextInput maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="휴대폰 번호" hint="선택">
        <TextInput type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" />
      </Field>
      {error && <ErrorBox message={error} />}
      <Button size="md" variant="dark" onClick={save} loading={busy} disabled={!name.trim()}>
        저장
      </Button>
    </li>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const pwOk = next.length >= 8 && /[A-Za-z]/.test(next) && /\d/.test(next);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<AuthResponse>('/me/password', { method: 'POST', body: { current, next } });
      tokens.set(r); // 다른 기기는 로그아웃, 이 기기는 새 토큰
      setOk(true);
      setTimeout(onDone, 1200);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="space-y-4 bg-mist px-4 py-4">
      <Field label="지금 비밀번호">
        <TextInput type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </Field>
      <Field label="새 비밀번호" hint="8자 이상, 영문과 숫자" error={next && !pwOk ? '8자 이상, 영문과 숫자를 함께 넣어 주세요.' : null}>
        <TextInput type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </Field>
      {error && <ErrorBox message={error} />}
      {ok && <p className="text-[14px] font-semibold text-brand">바꿨어요. 다른 기기에서는 다시 로그인해야 해요.</p>}
      <Button size="md" variant="dark" onClick={save} loading={busy} disabled={!current || !pwOk}>
        바꾸기
      </Button>
    </li>
  );
}

function DeleteForm() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/me', { method: 'DELETE', body: { password } });
      await logout();
      navigate('/', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 rounded-[18px] bg-white p-4 ring-2 ring-[#fda29b]">
      <p className="text-[14px] leading-relaxed text-ink">
        탈퇴하면 이름·연락처가 지워지고 다시 로그인할 수 없어요. 올린 가게는 내려가고, 진행 중인 대화는 마무리돼요. 정산이 필요한 거래 기록은 법에 따라 보관돼요.
      </p>
      <TextInput type="password" placeholder="비밀번호 확인" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <ErrorBox message={error} />}
      <Button size="md" variant="danger" onClick={remove} loading={busy} disabled={!password}>
        탈퇴하기
      </Button>
    </div>
  );
}
