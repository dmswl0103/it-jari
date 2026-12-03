// 회원가입 — 청년(이어받을 사람) / 사장님(넘길 사람)
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import ChoiceGroup from '../../components/ChoiceGroup';
import { Checkbox, Field, TextInput } from '../../components/Field';
import Screen from '../../components/Screen';
import { ErrorBox } from '../../components/States';
import { errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { loadLocalPreferences, savePreferences } from '../../lib/preferences';
import { track } from '../../lib/track';

type SignupRole = 'seeker' | 'owner';

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState<SignupRole>(params.get('role') === 'owner' ? 'owner' : 'seeker');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => track('signup_view', { role }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const pwOk = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const ready = email && pwOk && name.trim() && agreeTerms && agreePrivacy;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await signup({ email, password, name, role, phone: phone || undefined, agreeTerms, agreePrivacy });
      track('signup_done', { role });
      if (role === 'seeker') {
        // 가입 전에 이 기기에서 고른 조건이 있으면 계정에도 저장
        const local = loadLocalPreferences();
        if (local) await savePreferences(local, true).catch(() => {});
        const next = params.get('next');
        navigate(next && next.startsWith('/') ? next : local ? '/shops' : '/match', { replace: true });
      } else {
        navigate('/owner/listings/new', { replace: true });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="회원가입" back>
      <form onSubmit={submit} className="space-y-6">
        <Field label="어떤 분이세요?">
          <ChoiceGroup<SignupRole>
            name="가입 유형"
            options={[
              { value: 'seeker', label: '가게를 이어받고 싶어요', hint: '청년·예비 창업자' },
              { value: 'owner', label: '가게를 넘기고 싶어요', hint: '사장님 (간사님·가족이 대신 가입해도 돼요)' },
            ]}
            columns={1}
            value={role}
            onChange={setRole}
          />
        </Field>

        <Field label="이름 또는 닉네임" hint={role === 'seeker' ? '사장님께 이 이름으로 보여요' : '청년에게는 가게 별칭으로만 보여요'}>
          <TextInput aria-label="이름 또는 닉네임" required maxLength={20} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
        </Field>
        <Field label="이메일">
          <TextInput aria-label="이메일" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field
          label="비밀번호"
          hint="8자 이상, 영문과 숫자 함께"
          error={password && !pwOk ? '8자 이상, 영문과 숫자를 함께 넣어 주세요.' : null}
        >
          <TextInput aria-label="비밀번호" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="휴대폰 번호" hint={role === 'owner' ? '선택 · 코디네이터가 확인 연락을 드려요' : '선택'}>
          <TextInput aria-label="휴대폰 번호" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" />
        </Field>

        <div className="rounded-[22px] bg-white p-4 shadow-card">
          <Checkbox checked={agreeTerms && agreePrivacy} onChange={(v) => { setAgreeTerms(v); setAgreePrivacy(v); }}>
            <b className="font-bold text-brand">모두 동의</b>
          </Checkbox>
          <hr className="my-2 border-line" />
          <Checkbox checked={agreeTerms} onChange={setAgreeTerms}>
            [필수] <Link to="/terms" className="underline">이용약관</Link>에 동의해요
          </Checkbox>
          <Checkbox checked={agreePrivacy} onChange={setAgreePrivacy}>
            [필수] <Link to="/privacy" className="underline">개인정보 수집·이용</Link>에 동의해요 (이메일, 이름, 휴대폰 번호)
          </Checkbox>
        </div>

        {error && <ErrorBox message={error} />}
        <Button type="submit" disabled={!ready} loading={busy}>
          가입하기
        </Button>
        <p className="text-center text-[14px] text-sub">
          이미 회원이에요?{' '}
          <Link to="/login" className="font-bold text-brand underline">
            로그인
          </Link>
        </p>
      </form>
    </Screen>
  );
}
