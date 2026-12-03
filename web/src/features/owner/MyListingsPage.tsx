// 사장님 — 내 가게 목록: 상태, 본 사람·문의 수, 상위 노출, 잠시 내리기/다시 올리기/거래 끝내기
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ListingStatus, MyListing } from '@shared/domain';
import Button from '../../components/Button';
import { MegaphoneIcon, PlusIcon } from '../../components/icons';
import Screen from '../../components/Screen';
import { Empty, ErrorBox, Loading } from '../../components/States';
import { categoryLabel, listingStatusMeta } from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { useApi } from '../../lib/useApi';

export default function MyListingsPage() {
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<{ listings: MyListing[] }>('/my/listings');

  return (
    <Screen
      title="내 가게"
      tone="mist"
      tabs
      right={
        <button type="button" onClick={() => navigate('/owner/listings/new')} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[14px] font-bold text-accent">
          <PlusIcon />
          올리기
        </button>
      }
    >
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.listings.length === 0 && (
        <Empty title="아직 올린 가게가 없어요">
          처음에는 이름 없이 요약만 올라가요. 코디네이터가 확인한 뒤 목록에 보여요.
          <div className="mt-5">
            <Button onClick={() => navigate('/owner/listings/new')}>가게 올리기</Button>
          </div>
          <p className="mt-3 font-bold text-accent">못 넘기면 비용은 0원이에요.</p>
        </Empty>
      )}
      <ul className="space-y-3">
        {data?.listings.map((l) => (
          <li key={l.id}>
            <ListingCard l={l} onChanged={reload} />
          </li>
        ))}
      </ul>
    </Screen>
  );
}

function ListingCard({ l, onChanged }: { l: MyListing; onChanged: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<ListingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const meta = listingStatusMeta[l.status];

  const setStatus = async (status: 'active' | 'paused' | 'closed') => {
    setBusy(status);
    setError(null);
    try {
      await api(`/listings/${l.id}/status`, { method: 'POST', body: { status } });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const featuredUntil = l.featuredUntil && new Date(l.featuredUntil) > new Date() ? new Date(l.featuredUntil) : null;

  return (
    <div className="rounded-[26px] bg-white p-5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/shops/${l.id}`} className="text-[19px] font-bold text-brand hover:underline">
            {l.alias}
          </Link>
          <p className="mt-0.5 text-[13px] text-sub">
            {categoryLabel[l.category]} · {l.years}년 · {l.area}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${meta.tone}`}>{meta.label}</span>
      </div>

      {l.status === 'pending' && (
        <p className="mt-3 rounded-[16px] bg-mist px-4 py-3 text-[14px] text-ink">코디네이터가 찾아뵙고 확인한 뒤 목록에 올려 드려요.</p>
      )}
      {l.status === 'rejected' && l.rejectReason && (
        <p className="mt-3 rounded-[16px] bg-[#fdecec] px-4 py-3 text-[14px] text-[#b42318]">
          <b>고쳐 주세요:</b> {l.rejectReason}
        </p>
      )}
      {l.status === 'paused' && l.rejectReason && (
        <p className="mt-3 rounded-[16px] bg-mist px-4 py-3 text-[14px] text-ink">관리자가 잠시 내렸어요: {l.rejectReason}</p>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="본 사람" value={l.viewCount} />
        <Stat label="문의" value={l.inquiryCount} />
        <Stat label="상위 노출" value={featuredUntil ? `~${featuredUntil.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}` : l.pendingAd ? '입금 확인 중' : '없음'} />
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button size="md" variant="outline" onClick={() => navigate(`/owner/listings/${l.id}/edit`)} disabled={l.status === 'closed'}>
          고치기
        </Button>
        {l.status === 'active' ? (
          <Button size="md" onClick={() => navigate(`/owner/listings/${l.id}/promote`)}>
            <MegaphoneIcon />
            상위 노출
          </Button>
        ) : (
          <Button size="md" variant="dark" onClick={() => navigate('/chats')}>
            문의 보기
          </Button>
        )}
      </div>

      {l.status !== 'closed' && (
        <div className="mt-3 flex items-center justify-center gap-4 text-[13px]">
          {l.status === 'active' && (
            <button type="button" className="text-sub underline" disabled={!!busy} onClick={() => setStatus('paused')}>
              잠시 내리기
            </button>
          )}
          {l.status === 'paused' && !l.rejectReason && (
            <button type="button" className="font-semibold text-brand underline" disabled={!!busy} onClick={() => setStatus('active')}>
              다시 올리기
            </button>
          )}
          {confirmClose ? (
            <span className="flex items-center gap-2">
              <span className="text-[#b42318]">목록에서 완전히 내릴까요?</span>
              <button type="button" className="font-bold text-[#b42318] underline" onClick={() => setStatus('closed')}>
                네
              </button>
              <button type="button" className="text-sub underline" onClick={() => setConfirmClose(false)}>
                아니요
              </button>
            </span>
          ) : (
            <button type="button" className="text-sub underline" onClick={() => setConfirmClose(true)}>
              거래 끝내기
            </button>
          )}
        </div>
      )}
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[14px] bg-mist px-2 py-2">
      <dt className="text-[11px] text-sub">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-bold text-brand">{value}</dd>
    </div>
  );
}
