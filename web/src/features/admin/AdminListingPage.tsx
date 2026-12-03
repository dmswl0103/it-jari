// 관리자 — 매물 한 곳: 사장님 연락처, 승인/반려/내리기, 확인 표시, '자리와 평판' 작성
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  formatManwon,
  VERIFIABLE_FIELDS,
  type AdminListing,
  type PlaceInfo,
  type Status,
  type Verification,
} from '@shared/domain';
import { StatusMark } from '../../components/Badges';
import Button from '../../components/Button';
import ChoiceGroup from '../../components/ChoiceGroup';
import { Field, TextArea, TextInput } from '../../components/Field';
import Screen from '../../components/Screen';
import { ErrorBox, Loading } from '../../components/States';
import {
  categoryLabel,
  handoverLabel,
  landlordLabel,
  listingStatusMeta,
  modeLabel,
  revenueDocsLabel,
  statusMeta,
} from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { useApi } from '../../lib/useApi';

const fieldLabel: Record<(typeof VERIFIABLE_FIELDS)[number], string> = {
  reason: '넘기려는 이유',
  assets: '넘겨받을 수 있는 것',
  allowedUse: '가능한 업종',
  revenue: '매출',
  rent: '월세·보증금',
  landlord: '건물주',
};

const STATUSES: Status[] = ['verified', 'stated', 'unknown'];

const emptyPlace: PlaceInfo = {
  footTraffic: { weekday: 0, weekend: 0, peak: '', status: 'unknown' },
  nearby: { sameCategory: 0, marketDistanceM: 0, busStopDistanceM: 0, status: 'unknown' },
  reviews: { rating: 0, count: 0, tags: [], status: 'unknown' },
  summary: '',
};

export default function AdminListingPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ listing: AdminListing }>(`/admin/listings/${id}`);

  if (loading && !data) return <Screen title="매물" back="/admin?tab=listings"><Loading /></Screen>;
  if (error || !data) return <Screen title="매물" back="/admin?tab=listings"><ErrorBox message={error ?? ''} onRetry={reload} /></Screen>;
  const l = data.listing;
  const p = l.private;

  return (
    <Screen title={`#${l.id} ${l.alias}`} back="/admin?tab=listings" tone="mist">
      <section className="rounded-[22px] bg-white shadow-card p-4">
        <div className="flex items-center justify-between">
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${listingStatusMeta[l.status].tone}`}>{listingStatusMeta[l.status].label}</span>
          <Link to={`/shops/${l.id}`} className="text-[13px] font-semibold text-brand underline">
            리포트로 보기
          </Link>
        </div>
        <h2 className="mt-3 text-[15px] font-bold text-brand">사장님 연락처</h2>
        <p className="text-[14px] text-ink">
          {l.owner.name} · {l.owner.email} {l.owner.phone && `· ${l.owner.phone}`}
        </p>
        <h2 className="mt-3 text-[15px] font-bold text-brand">요약</h2>
        <p className="text-[14px] leading-relaxed text-ink">
          {categoryLabel[l.category]} · {l.years}년 · {l.area} {l.areaDetail} · 연 매출 {l.revenueBand}
          <br />
          {l.modes.map((m) => modeLabel[m]).join('·')} 잇기 · 양도대금 {formatManwon(l.transferMin)}~{formatManwon(l.transferMax)} · {handoverLabel[l.handoverWhen]}
        </p>
        <h2 className="mt-3 text-[15px] font-bold text-brand">비공개 정보</h2>
        <p className="text-[14px] leading-relaxed text-ink">
          매출 {p.revenue.length ? p.revenue.map((r) => `${r.year}년 ${formatManwon(r.amount)}`).join(' / ') : '없음'} (자료 {revenueDocsLabel[p.revenueDocs]})
          <br />
          보증금 {p.deposit === null ? '-' : formatManwon(p.deposit)} · 월세 {p.monthlyRent === null ? '-' : formatManwon(p.monthlyRent)}
          <br />
          건물주: {landlordLabel[p.landlordState]} {p.landlordNote && `— ${p.landlordNote}`}
        </p>
      </section>

      <ReviewBox l={l} onDone={reload} />
      <VerificationBox l={l} onDone={reload} />
    </Screen>
  );
}

function ReviewBox({ l, onDone }: { l: AdminListing; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const act = async (action: 'approve' | 'reject' | 'takedown') => {
    setBusy(action);
    setError(null);
    try {
      await api(`/admin/listings/${l.id}/review`, { method: 'POST', body: { action, reason: reason || undefined } });
      setReason('');
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  if (l.status === 'closed') return null;
  return (
    <section className="mt-3 rounded-[22px] bg-white shadow-card p-4">
      <h2 className="text-[15px] font-bold text-brand">심사</h2>
      <p className="mt-1 text-[13px] text-sub">찾아뵙고 확인한 뒤 승인해 주세요. 반려·내리기는 이유가 사장님께 보여요.</p>
      <div className="mt-3">
        <TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="반려·내리기 이유" maxLength={300} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {l.status !== 'active' && (
          <Button size="md" loading={busy === 'approve'} onClick={() => act('approve')}>
            승인
          </Button>
        )}
        {l.status === 'pending' && (
          <Button size="md" variant="outline" disabled={!reason} loading={busy === 'reject'} onClick={() => act('reject')}>
            반려
          </Button>
        )}
        {l.status === 'active' && (
          <Button size="md" variant="danger" disabled={!reason} loading={busy === 'takedown'} onClick={() => act('takedown')}>
            내리기
          </Button>
        )}
      </div>
      {error && <div className="mt-2"><ErrorBox message={error} /></div>}
    </section>
  );
}

function VerificationBox({ l, onDone }: { l: AdminListing; onDone: () => void }) {
  const [ver, setVer] = useState<Verification>(l.verification);
  const [usePlace, setUsePlace] = useState(!!l.place);
  const [place, setPlace] = useState<PlaceInfo>(l.place ?? emptyPlace);
  const [tags, setTags] = useState((l.place?.reviews.tags ?? []).join(', '));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setVer(l.verification);
  }, [l.verification]);

  const save = async () => {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const body = {
        verification: ver,
        place: usePlace
          ? { ...place, reviews: { ...place.reviews, tags: tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8) } }
          : null,
      };
      await api(`/admin/listings/${l.id}/verification`, { method: 'PUT', body });
      setMsg('저장했어요.');
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const num = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0;
  const setFt = (k: keyof PlaceInfo['footTraffic'], v: string | number) => setPlace((p) => ({ ...p, footTraffic: { ...p.footTraffic, [k]: v } }));
  const setNb = (k: keyof PlaceInfo['nearby'], v: string | number) => setPlace((p) => ({ ...p, nearby: { ...p.nearby, [k]: v } }));
  const setRv = (k: keyof PlaceInfo['reviews'], v: string | number) => setPlace((p) => ({ ...p, reviews: { ...p.reviews, [k]: v } }));
  const statusChoice = (value: Status, onChange: (s: Status) => void) => (
    <ChoiceGroup<Status> name="확인" options={STATUSES.map((s) => ({ value: s, label: statusMeta[s].label }))} value={value} onChange={onChange} />
  );

  return (
    <section className="mt-3 rounded-[22px] bg-white shadow-card p-4">
      <h2 className="text-[15px] font-bold text-brand">확인 표시</h2>
      <p className="mt-1 text-[13px] text-sub">자료로 확인한 항목은 '확인함'으로. 사장님이 고치면 그 항목만 '사장님 말씀'으로 돌아가요.</p>
      <ul className="mt-3 space-y-3">
        {VERIFIABLE_FIELDS.map((f) => (
          <li key={f}>
            <p className="mb-1.5 flex items-center gap-2 text-[14px] font-semibold text-ink">
              {fieldLabel[f]} <StatusMark status={ver[f]} />
            </p>
            {statusChoice(ver[f], (s) => setVer((v) => ({ ...v, [f]: s })))}
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-[15px] font-bold text-brand">자리와 평판</h2>
      <label className="mt-2 flex items-center gap-2 text-[14px]">
        <input type="checkbox" checked={usePlace} onChange={(e) => setUsePlace(e.target.checked)} className="size-5 accent-[#123d2c]" />
        공공 데이터·지도 리뷰로 채우기
      </label>
      {usePlace && (
        <div className="mt-3 space-y-4">
          <Field label="한 문단 요약">
            <TextArea maxLength={500} value={place.summary} onChange={(e) => setPlace((p) => ({ ...p, summary: e.target.value }))} />
          </Field>
          <Field label="지나다니는 사람 (하루 평균)">
            <div className="grid grid-cols-2 gap-2">
              <TextInput inputMode="numeric" suffix="명 평일" value={place.footTraffic.weekday || ''} onChange={(e) => setFt('weekday', num(e.target.value))} />
              <TextInput inputMode="numeric" suffix="명 주말" value={place.footTraffic.weekend || ''} onChange={(e) => setFt('weekend', num(e.target.value))} />
            </div>
            <TextInput className="mt-2" value={place.footTraffic.peak} onChange={(e) => setFt('peak', e.target.value)} placeholder="많은 시간대 (토·일 오전)" />
            <div className="mt-2">{statusChoice(place.footTraffic.status, (s) => setFt('status', s))}</div>
          </Field>
          <Field label="주변 (반경 300m)">
            <div className="grid grid-cols-3 gap-2">
              <TextInput inputMode="numeric" suffix="곳" value={place.nearby.sameCategory || ''} onChange={(e) => setNb('sameCategory', num(e.target.value))} placeholder="같은 업종" />
              <TextInput inputMode="numeric" suffix="m 시장" value={place.nearby.marketDistanceM || ''} onChange={(e) => setNb('marketDistanceM', num(e.target.value))} />
              <TextInput inputMode="numeric" suffix="m 버스" value={place.nearby.busStopDistanceM || ''} onChange={(e) => setNb('busStopDistanceM', num(e.target.value))} />
            </div>
            <div className="mt-2">{statusChoice(place.nearby.status, (s) => setNb('status', s))}</div>
          </Field>
          <Field label="손님 평">
            <div className="grid grid-cols-2 gap-2">
              <TextInput inputMode="decimal" suffix="점" value={place.reviews.rating || ''} onChange={(e) => setRv('rating', Math.min(5, num(e.target.value)))} />
              <TextInput inputMode="numeric" suffix="개 리뷰" value={place.reviews.count || ''} onChange={(e) => setRv('count', num(e.target.value))} />
            </div>
            <TextInput className="mt-2" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="자주 나온 말 (쉼표로) 오래된 단골집, 친절" />
            <div className="mt-2">{statusChoice(place.reviews.status, (s) => setRv('status', s))}</div>
          </Field>
        </div>
      )}

      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
      {msg && <p className="mt-3 text-[14px] font-semibold text-brand">{msg}</p>}
      <Button className="mt-4" size="md" variant="dark" loading={busy} onClick={save}>
        확인 표시 저장
      </Button>
    </section>
  );
}
