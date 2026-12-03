// 로그인
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import { Field, TextInput } from '../../components/Field';
import Screen from '../../components/Screen';
import { ErrorBox } from '../../components/States';
import { errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';

export function homeFor(role: string): string {
  return role === 'owner' ? '/owner/listings' : role === 'admin' ? '/admin' : '/shops';
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(email, password);
      navigate(next && next.startsWith('/') ? next : homeFor(user.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="로그인" back="/">
      <form onSubmit={submit} className="space-y-5">
        <Field label="이메일">
          <TextInput aria-label="이메일" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label="비밀번호">
          <TextInput aria-label="비밀번호" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <ErrorBox message={error} />}
        <Button type="submit" loading={busy}>
          로그인
        </Button>
      </form>
      <div className="mt-8 rounded-[22px] bg-white p-4 text-center text-[14px] text-ink shadow-card">
        아직 회원이 아니에요?
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to={`/signup?role=seeker${next ? `&next=${encodeURIComponent(next)}` : ''}`} className="rounded-xl bg-white py-2.5 font-bold text-brand">
            청년으로 가입
          </Link>
          <Link to="/signup?role=owner" className="rounded-xl bg-white py-2.5 font-bold text-brand">
            사장님으로 가입
          </Link>
        </div>
      </div>
    </Screen>
  );
}
