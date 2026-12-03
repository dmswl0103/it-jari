// 내 조건 입력 — 질문 네 개, 모두 눌러서 골라요. 로그인한 청년이면 계정에도 저장돼요.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BUDGETS, RESIDENCES, WANT_CATEGORIES, type Preferences } from '@shared/domain';
import Button from '../../components/Button';
import ChoiceGroup from '../../components/ChoiceGroup';
import Screen from '../../components/Screen';
import { ErrorBox } from '../../components/States';
import { budgetLabel, modeOptions, residenceLabel, wantCategoryLabel } from '../../data/labels';
import { errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { loadPreferences, savePreferences } from '../../lib/preferences';
import { nth } from '../../lib/stagger';
import { track } from '../../lib/track';

type Draft = { [K in keyof Preferences]: Preferences[K] | null };
const empty: Draft = { category: null, mode: null, budget: null, residence: null };

export default function MatchPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isSeeker = user?.role === 'seeker';
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPreferences(isSeeker).then((p) => p && setDraft(p));
  }, [isSeeker]);

  const set = <K extends keyof Draft>(k: K) => (v: Preferences[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const answered = Object.values(draft).filter(Boolean).length;
  const ready = answered === 4;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const p = draft as Preferences;
      await savePreferences(p, isSeeker);
      track('match_submit', { category: p.category, mode: p.mode, budget: p.budget, residence: p.residence });
      navigate('/shops');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="내 조건 알려 주기"
      back
      bottom={
        <Button onClick={submit} disabled={!ready} loading={busy}>
          {ready ? '맞는 가게 보기' : `${4 - answered}개만 더 골라 주세요`}
        </Button>
      }
    >
      {/* 몇 개 골랐는지 보여 주는 막대 */}
      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label="고른 질문 수"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={answered}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-light to-accent transition-[width] duration-500 ease-spring"
            style={{ width: `${(answered / 4) * 100}%` }}
          />
        </div>
        <span className="text-[13px] font-semibold tabular-nums text-sub">{answered}/4</span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-sub">네 가지만 눌러 주시면 맞는 가게를 찾아 드려요.</p>
      {error && <div className="mt-4"><ErrorBox message={error} /></div>}

      <div className="stagger mt-6 space-y-8">
        <Question i={0} n={1} title="하고 싶은 일" done={!!draft.category}>
          <ChoiceGroup
            name="하고 싶은 일"
            options={WANT_CATEGORIES.map((v) => ({ value: v, label: wantCategoryLabel[v] }))}
            value={draft.category}
            onChange={set('category')}
          />
        </Question>
        <Question i={1} n={2} title="잇는 방식" done={!!draft.mode}>
          <ChoiceGroup name="잇는 방식" columns={1} options={modeOptions} value={draft.mode} onChange={set('mode')} />
        </Question>
        <Question i={2} n={3} title="준비한 돈" done={!!draft.budget}>
          <ChoiceGroup
            name="준비한 돈"
            columns={1}
            options={BUDGETS.map((v) => ({ value: v, label: budgetLabel[v] }))}
            value={draft.budget}
            onChange={set('budget')}
          />
        </Question>
        <Question i={3} n={4} title="강화에 사나요?" done={!!draft.residence}>
          <ChoiceGroup
            name="강화에 사나요"
            columns={1}
            options={RESIDENCES.map((v) => ({ value: v, label: residenceLabel[v] }))}
            value={draft.residence}
            onChange={set('residence')}
          />
        </Question>
      </div>
    </Screen>
  );
}

function Question({
  i,
  n,
  title,
  done,
  children,
}: {
  i: number;
  n: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <section style={nth(i)}>
      <h2 className="mb-3 flex items-center gap-2 px-1 text-[17px] font-bold text-brand">
        <span
          className={`flex size-6 items-center justify-center rounded-full text-[12px] font-bold text-white transition-colors duration-300 ${
            done ? 'bg-brand-light' : 'bg-accent'
          }`}
        >
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
