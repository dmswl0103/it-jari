// 관리자(코디네이터) — 요약 / 매물 심사 / 광고 입금 확인 / 중개료 정산 / 회원
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  formatManwon,
  formatWon,
  PRICING,
  type AdminListing,
  type AdminSummary,
  type AdminUser,
  type AdOrder,
  type FeeRecord,
  type FeeStatus,
  type ListingStatus,
} from '@shared/domain';
import Button from '../../components/Button';
import { TextInput } from '../../components/Field';
import Screen from '../../components/Screen';
import { Empty, ErrorBox, Loading } from '../../components/States';
import {
  adStatusLabel,
  categoryLabel,
  feeStatusLabel,
  listingStatusMeta,
  payerLabel,
  roleLabel,
  stageMeta,
} from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { useApi } from '../../lib/useApi';

const TABS = [
  ['summary', '요약'],
  ['listings', '매물'],
  ['ads', '광고'],
  ['fees', '중개료'],
  ['users', '회원'],
] as const;
type Tab = (typeof TABS)[number][0];

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '-');

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'summary';

  return (
    <Screen title="관리자" tabs tone="mist">
      <div className="-mx-4 -mt-5 mb-5 flex gap-1 overflow-x-auto border-b border-black/5 bg-white px-3">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setParams({ tab: k })}
            className={`shrink-0 border-b-2 px-3 py-3 text-[15px] font-bold ${tab === k ? 'border-brand text-brand' : 'border-transparent text-sub'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'summary' && <SummaryTab />}
      {tab === 'listings' && <ListingsTab />}
      {tab === 'ads' && <AdsTab />}
      {tab === 'fees' && <FeesTab />}
      {tab === 'users' && <UsersTab />}
    </Screen>
  );
}

function SummaryTab() {
  const { data: s, error, loading, reload } = useApi<AdminSummary>('/admin/summary');
  if (loading && !s) return <Loading />;
  if (error || !s) return <ErrorBox message={error ?? ''} onRetry={reload} />;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Kpi label="검토 대기 매물" value={s.pending.listings} to="/admin?tab=listings" accent={s.pending.listings > 0} />
        <Kpi label="입금 확인할 광고" value={s.pending.ads} to="/admin?tab=ads" accent={s.pending.ads > 0} />
        <Kpi label="정산 전 중개료" value={s.pending.fees} to="/admin?tab=fees" accent={s.pending.fees > 0} />
      </div>
      <Card title="매출 (입금 확인 기준)">
        <Line label="광고료" value={formatWon(s.revenue.adsPaidWon)} />
        <Line label="중개료" value={formatWon(s.revenue.feesPaidWon)} />
        <Line label="받을 중개료" value={formatWon(s.revenue.feesOpenWon)} muted />
      </Card>
      <Card title="회원">
        {(['seeker', 'owner', 'admin'] as const).map((r) => (
          <Line key={r} label={roleLabel[r]} value={`${s.users[r]}명`} />
        ))}
      </Card>
      <Card title="매물">
        {(Object.keys(s.listings) as ListingStatus[]).map((k) => (
          <Line key={k} label={listingStatusMeta[k].label} value={`${s.listings[k]}곳`} />
        ))}
      </Card>
      <Card title="매칭 단계">
        {(Object.keys(s.conversations) as (keyof AdminSummary['conversations'])[]).map((k) => (
          <Line key={k} label={stageMeta[k].label} value={`${s.conversations[k]}건`} />
        ))}
      </Card>
      <Card title="화면 기록">
        {s.events.length === 0 && <p className="text-[14px] text-sub">아직 없어요.</p>}
        {s.events.map((e) => (
          <Line key={e.event} label={e.event} value={`${e.count}`} mono />
        ))}
      </Card>
    </div>
  );
}

function ListingsTab() {
  const [status, setStatus] = useState<ListingStatus | 'all'>('pending');
  const { data, error, loading, reload } = useApi<{ listings: AdminListing[] }>(`/admin/listings?status=${status}`);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(['pending', 'active', 'paused', 'rejected', 'closed', 'all'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${status === s ? 'bg-brand text-white' : 'bg-white text-sub'}`}
          >
            {s === 'all' ? '전체' : listingStatusMeta[s].label}
          </button>
        ))}
      </div>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.listings.length === 0 && <Empty title="해당하는 매물이 없어요" />}
      <ul className="space-y-2">
        {data?.listings.map((l) => (
          <li key={l.id}>
            <Link to={`/admin/listings/${l.id}`} className="block rounded-[22px] bg-white shadow-card p-4 hover:ring-2 hover:ring-brand/20">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[16px] font-bold text-brand">
                  #{l.id} {l.alias}
                </p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${listingStatusMeta[l.status].tone}`}>
                  {listingStatusMeta[l.status].label}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-sub">
                {categoryLabel[l.category]} · {l.years}년 · {l.area} · {formatManwon(l.transferMin)}~{formatManwon(l.transferMax)}
              </p>
              <p className="mt-1 text-[13px] text-ink">
                {l.owner.name} · {l.owner.email} {l.owner.phone && `· ${l.owner.phone}`}
              </p>
              <p className="mt-1 text-[12px] text-sub">
                본 사람 {l.viewCount} · 문의 {l.inquiryCount} {l.featured && '· 광고 중'}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AdsTab() {
  const { data, error, loading, reload } = useApi<{ orders: AdOrder[] }>('/admin/ads');
  return (
    <div>
      <p className="mb-3 text-[13px] text-sub">
        가격: {Object.values(PRICING.adPlans).map((p) => `${p.label} ${formatWon(p.priceWon)}`).join(' · ')}. 입금을 확인하면 그때부터 기간이 시작돼요.
      </p>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.orders.length === 0 && <Empty title="광고 신청이 없어요" />}
      <ul className="space-y-2">
        {data?.orders.map((o) => (
          <AdRow key={o.id} o={o} onChanged={reload} />
        ))}
      </ul>
    </div>
  );
}

function AdRow({ o, onChanged }: { o: AdOrder; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const act = async (action: 'confirm' | 'cancel') => {
    setBusy(action);
    setError(null);
    try {
      await api(`/admin/ads/${o.id}`, { method: 'POST', body: { action } });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <li className="rounded-[22px] bg-white shadow-card p-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/admin/listings/${o.listingId}`} className="truncate text-[15px] font-bold text-brand underline-offset-2 hover:underline">
          {o.listingAlias}
        </Link>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${o.status === 'requested' ? 'bg-accent text-white' : 'bg-mist text-sub'}`}>
          {adStatusLabel[o.status]}
        </span>
      </div>
      <p className="mt-1 text-[13px] text-ink">
        {o.days}일 · <b>{formatWon(o.amountWon)}</b> · 신청 {day(o.requestedAt)}
        {o.startsAt && ` · 노출 ${day(o.startsAt)}~${day(o.endsAt)}`}
      </p>
      <p className="text-[12px] text-sub">
        {o.ownerName} · {o.ownerEmail}
      </p>
      {o.status === 'requested' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="ghost" loading={busy === 'cancel'} onClick={() => act('cancel')}>
            취소
          </Button>
          <Button size="sm" loading={busy === 'confirm'} onClick={() => act('confirm')}>
            입금 확인 → 노출 시작
          </Button>
        </div>
      )}
      {error && <div className="mt-2"><ErrorBox message={error} /></div>}
    </li>
  );
}

function FeesTab() {
  const { data, error, loading, reload } = useApi<{ fees: FeeRecord[] }>('/admin/fees');
  return (
    <div>
      <p className="mb-3 text-[13px] text-sub">
        이어받기 성사 때 쪽마다 한 줄씩 생겨요 ({PRICING.brokerage.map((b) => `${payerLabel[b.payer]} ${b.ratePercent}% · 최소 ${formatWon(b.minWon)}`).join(' / ')}).
      </p>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.fees.length === 0 && <Empty title="아직 성사된 거래가 없어요" />}
      <ul className="space-y-2">
        {data?.fees.map((f) => (
          <FeeRow key={f.id} f={f} onChanged={reload} />
        ))}
      </ul>
    </div>
  );
}

function FeeRow({ f, onChanged }: { f: FeeRecord; onChanged: () => void }) {
  const [busy, setBusy] = useState<FeeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setStatus = async (status: FeeStatus) => {
    setBusy(status);
    setError(null);
    try {
      await api(`/admin/fees/${f.id}`, { method: 'POST', body: { status } });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const open = f.status === 'pending' || f.status === 'invoiced';
  return (
    <li className="rounded-[22px] bg-white shadow-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[15px] font-bold text-brand">
          {f.listingAlias} · {payerLabel[f.payer]}
        </p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${open ? 'bg-accent text-white' : 'bg-mist text-sub'}`}>
          {feeStatusLabel[f.status]}
        </span>
      </div>
      <p className="mt-1 text-[14px] text-ink">
        <b>{formatWon(f.amountWon)}</b> · 양도대금 {formatManwon(f.dealPrice)} × {f.ratePercent}%
      </p>
      <p className="text-[12px] text-sub">
        {f.payerName} · {f.payerEmail} {f.payerPhone && `· ${f.payerPhone}`} · {day(f.createdAt)}
        {f.paidAt && ` · 입금 ${day(f.paidAt)}`}
      </p>
      {open && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {f.status === 'pending' && (
            <Button size="sm" variant="outline" loading={busy === 'invoiced'} onClick={() => setStatus('invoiced')}>
              청구함
            </Button>
          )}
          <Button size="sm" loading={busy === 'paid'} onClick={() => setStatus('paid')} className={f.status === 'pending' ? '' : 'col-span-2'}>
            입금 확인
          </Button>
          <Button size="sm" variant="ghost" loading={busy === 'waived'} onClick={() => setStatus('waived')}>
            면제
          </Button>
        </div>
      )}
      {error && <div className="mt-2"><ErrorBox message={error} /></div>}
    </li>
  );
}

function UsersTab() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const { data, error, loading, reload } = useApi<{ users: AdminUser[] }>(`/admin/users${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  return (
    <div>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="이메일·이름 검색" />
        <Button type="submit" size="md" variant="dark" className="w-24">
          찾기
        </Button>
      </form>
      <p className="mb-3 text-[12px] text-sub">관리자 권한은 서버에서 ./deploy/scripts/admin.sh prod grant &lt;이메일&gt; 로 줘요.</p>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      <ul className="divide-y divide-line/80 overflow-hidden rounded-[22px] bg-white shadow-card">
        {data?.users.map((u) => (
          <li key={u.id} className="px-4 py-3">
            <p className="text-[15px] font-bold text-brand">
              {u.name} <span className="ml-1 text-[12px] font-semibold text-sub">{roleLabel[u.role]}</span>
            </p>
            <p className="text-[13px] text-ink">
              {u.email} {u.phone && `· ${u.phone}`}
            </p>
            <p className="text-[12px] text-sub">
              가입 {day(u.createdAt)} · 매물 {u.listingCount} · 대화 {u.conversationCount}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Kpi({ label, value, to, accent }: { label: string; value: number; to: string; accent: boolean }) {
  return (
    <Link to={to} className={`press rounded-[18px] p-3 shadow-card ${accent ? 'bg-gradient-to-br from-accent-light to-accent text-white' : 'bg-white text-brand'}`}>
      <p className="text-[24px] font-extrabold leading-none">{value}</p>
      <p className={`mt-1.5 text-[12px] leading-tight ${accent ? 'text-white/90' : 'text-sub'}`}>{label}</p>
    </Link>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[22px] bg-white shadow-card p-4">
      <h2 className="mb-2 text-[15px] font-bold text-brand">{title}</h2>
      <dl className="space-y-1.5">{children}</dl>
    </section>
  );
}

function Line({ label, value, muted, mono }: { label: string; value: string; muted?: boolean; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-2 text-[14px]">
      <dt className={`${muted ? 'text-sub' : 'text-ink'} ${mono ? 'font-mono text-[12px]' : ''}`}>{label}</dt>
      <dd className={`font-semibold ${muted ? 'text-sub' : 'text-brand'}`}>{value}</dd>
    </div>
  );
}
