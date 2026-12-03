// 가게 목록 — 1단계 공개: 이름 없는 요약만. 상위 노출(광고) 가게는 맨 위에 '광고' 표시와 함께.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatManwon, type ListingPublic, type Preferences } from '@shared/domain';
import { ModeBadges } from '../../components/Badges';
import { ChevronIcon, PinIcon } from '../../components/icons';
import Screen from '../../components/Screen';
import { Empty, ErrorBox, Loading } from '../../components/States';
import { categoryLabel } from '../../data/labels';
import { useAuth } from '../../lib/auth';
import { rankListings, type MatchResult } from '../../lib/match';
import { loadPreferences } from '../../lib/preferences';
import { nth } from '../../lib/stagger';
import { useApi } from '../../lib/useApi';

export default function ShopListPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ listings: ListingPublic[] }>('/listings');
  const [prefs, setPrefs] = useState<Preferences | null>(null);

  useEffect(() => {
    loadPreferences(user?.role === 'seeker').then(setPrefs);
  }, [user?.role]);

  const results = data ? rankListings(data.listings, prefs) : [];

  return (
    <Screen title="가게 찾기" tone="mist" tabs>
      {prefs ? (
        <div className="flex animate-fade-up items-end justify-between gap-3 px-1">
          <p className="text-[24px] font-extrabold leading-snug tracking-tight text-brand">
            맞는 가게 <span className="text-accent">{results.length}곳</span>
          </p>
          <Link to="/match" className="shrink-0 text-[13px] font-semibold text-sub underline">
            조건 바꾸기
          </Link>
        </div>
      ) : (
        <Link to="/match" className="press block animate-fade-up rounded-[22px] bg-gradient-to-br from-brand-light to-brand px-5 py-4 text-white shadow-lift">
          <p className="text-[16px] font-bold">내 조건을 알려 주세요</p>
          <p className="mt-0.5 text-[13px] text-white/75">네 가지만 고르면 잘 맞는 순서로 보여 드려요 →</p>
        </Link>
      )}
      <p className="mt-2 px-1 text-[13px] text-sub">처음에는 가게 이름 없이 요약만 보여 드려요.</p>

      <div className="mt-5">
        {loading && !data && <Loading />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        {data && results.length === 0 && <Empty title="아직 올라온 가게가 없어요">확인을 마친 가게가 곧 올라와요.</Empty>}
        <ul className="stagger space-y-3.5">
          {results.map((r, i) => (
            <li key={r.listing.id} style={nth(i + 1)}>
              <ShopCard result={r} top={i === 0 && !!prefs && !r.listing.featured} />
            </li>
          ))}
        </ul>
      </div>
    </Screen>
  );
}

function ShopCard({ result: { listing: l, score, reason }, top }: { result: MatchResult; top: boolean }) {
  return (
    <Link
      to={`/shops/${l.id}`}
      className={`press relative block overflow-hidden rounded-[26px] bg-white p-5 hover:shadow-lift ${
        l.featured ? 'shadow-card ring-2 ring-accent/40' : top ? 'shadow-lift ring-2 ring-brand-light/70' : 'shadow-card'
      }`}
    >
      {(score !== null || l.featured) && (
        <>
          <div className="flex items-center justify-between gap-3">
            {score !== null ? (
              <div className="flex items-center gap-2.5">
                <ScoreRing score={score} top={top} />
                <p className="text-[14px] font-bold text-brand">
                  내 조건과 <span className="text-[17px]">{score}%</span> 맞아요
                </p>
              </div>
            ) : (
              <span />
            )}
            {l.featured ? (
              <span className="rounded-full border border-accent px-2 py-0.5 text-[11px] font-bold text-accent">광고</span>
            ) : (
              top && (
                <span className="animate-pop rounded-full bg-gradient-to-r from-accent-light to-accent px-2.5 py-1 text-[11px] font-bold text-white shadow-glow [animation-delay:400ms]">
                  가장 잘 맞아요
                </span>
              )
            )}
          </div>
          {reason && <p className="mt-1.5 text-[13px] text-sub">{reason}</p>}
          <hr className="my-4 border-line/80" />
        </>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[19px] font-bold text-brand">{l.alias}</h2>
          <p className="mt-1 text-[14px] text-ink">
            {categoryLabel[l.category]} · <b className="font-semibold">{l.years}년</b> · 연 매출 {l.revenueBand}
          </p>
          <p className="mt-1 flex items-center gap-1 text-[13px] text-sub">
            <PinIcon />
            {l.area} {l.areaDetail}
          </p>
          <p className="mt-1 text-[13px] text-sub">
            예상 양도대금 {formatManwon(l.transferMin)}~{formatManwon(l.transferMax)}
          </p>
        </div>
        <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-mist text-sub">
          <ChevronIcon />
        </span>
      </div>

      <div className="mt-3">
        <ModeBadges modes={l.modes} />
      </div>

      {l.ownerNote && (
        <p className="mt-4 rounded-[16px] bg-mist px-4 py-3 text-[14px] leading-relaxed text-ink">
          <span className="mr-1 font-semibold text-brand">사장님 한마디</span>“{l.ownerNote}”
        </p>
      )}
    </Link>
  );
}

/** 점수를 작은 원 그래프로 — 화면에 들어오면 0에서 차오르는 애니메이션 */
function ScoreRing({ score, top }: { score: number; top: boolean }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(score), 250);
    return () => clearTimeout(t);
  }, [score]);

  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r={r} fill="none" stroke="#E8EEEA" strokeWidth="5" />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke={top ? '#F36A3D' : '#1F6B4C'}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${(c * shown) / 100} ${c}`}
        transform="rotate(-90 20 20)"
        style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(0.32, 0.72, 0, 1)' }}
      />
    </svg>
  );
}
