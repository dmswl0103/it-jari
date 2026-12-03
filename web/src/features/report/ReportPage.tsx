// 가게 리포트 — 단계별 공개. 매출·임대 조건은 사장님이 '정보 공개'를 누른 대화의 청년에게만 보여요.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ListingDetail } from '@shared/domain';
import Button from '../../components/Button';
import Screen from '../../components/Screen';
import { ErrorBox, Loading } from '../../components/States';
import { listingStatusMeta, stageMeta } from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { track } from '../../lib/track';
import { useApi } from '../../lib/useApi';
import AssetsSection from './sections/AssetsSection';
import LegendSection from './sections/LegendSection';
import MoneySection from './sections/MoneySection';
import PlaceSection from './sections/PlaceSection';
import SummarySection from './sections/SummarySection';
import { nth } from '../../lib/stagger';

export default function ReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ listing: ListingDetail }>(`/listings/${id}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (data) track('shop_view', { listingId: Number(id), unlocked: !!data.listing.private });
  }, [data?.listing.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 로그인/역할이 바뀌면 보이는 범위가 달라져요
  useEffect(() => {
    void reload();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !data) return <Screen title="가게 리포트" back><Loading /></Screen>;
  if (error || !data) {
    return (
      <Screen title="가게 리포트" back>
        <ErrorBox message={error ?? '가게를 찾지 못했어요.'} onRetry={reload} />
      </Screen>
    );
  }

  const l = data.listing;
  const v = l.viewer;

  const inquire = async () => {
    track('inquiry_click', { listingId: l.id });
    if (!user) return navigate(`/login?next=${encodeURIComponent(`/shops/${l.id}`)}`);
    setBusy(true);
    setActionError(null);
    try {
      const r = await api<{ id: number }>(`/listings/${l.id}/conversations`, { method: 'POST', body: {} });
      navigate(`/chats/${r.id}`);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  let bottom: React.ReactNode = null;
  if (v.isOwner) {
    bottom = (
      <Button variant="dark" onClick={() => navigate(`/owner/listings/${l.id}/edit`)}>
        내 가게 고치기
      </Button>
    );
  } else if (v.conversationId && v.stage !== 'cancelled') {
    bottom = (
      <Button variant="dark" onClick={() => navigate(`/chats/${v.conversationId}`)}>
        대화 이어가기 · {stageMeta[v.stage!].label}
      </Button>
    );
  } else if (!user || user.role === 'seeker') {
    bottom = l.status === 'active' && (
      <Button onClick={inquire} loading={busy}>
        {user ? '사장님께 문의하기' : '로그인하고 문의하기'}
      </Button>
    );
  }

  return (
    <Screen title={l.alias} back tone="mist" bottom={bottom || undefined}>
      {v.isOwner && (
        <p className="-mx-4 -mt-5 mb-5 flex items-center justify-between bg-accent-soft px-4 py-3 text-[14px] font-semibold text-accent">
          내 가게예요 — 청년에게는 매출·임대 조건이 '정보 공개' 전까지 가려져 보여요.
          <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] ${listingStatusMeta[l.status].tone}`}>
            {listingStatusMeta[l.status].label}
          </span>
        </p>
      )}
      {actionError && <div className="mb-3"><ErrorBox message={actionError} /></div>}
      <div className="stagger space-y-3.5 [&>*:first-child]:animate-none">
        <SummarySection listing={l} />
        <div style={nth(1)}>
          <PlaceSection listing={l} />
        </div>
        <div style={nth(2)}>
          <AssetsSection listing={l} />
        </div>
        <div style={nth(3)}>
          <MoneySection listing={l} loggedIn={!!user} onInquire={inquire} />
        </div>
        <div style={nth(4)}>
          <LegendSection />
        </div>
      </div>
      {user?.role === 'owner' && !v.isOwner && (
        <p className="mt-4 text-center text-[13px] text-sub">
          사장님 계정으로는 다른 가게에 문의할 수 없어요. <Link to="/owner/listings" className="underline">내 가게</Link>
        </p>
      )}
    </Screen>
  );
}
