// 사장님 — 상위 노출(광고) 신청. 결제는 아직 없고, 입금 안내를 보여 준 뒤 관리자가 입금을 확인하면 시작돼요.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { formatWon, PRICING, type AdPlan, type AdStatus } from '@shared/domain';
import Button from '../../components/Button';
import ChoiceGroup from '../../components/ChoiceGroup';
import Screen from '../../components/Screen';
import { ErrorBox, Loading } from '../../components/States';
import { adStatusLabel } from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { track } from '../../lib/track';
import { useApi } from '../../lib/useApi';

interface Order {
  id: number;
  plan: AdPlan;
  days: number;
  amountWon: number;
  status: AdStatus;
  requestedAt: string;
  startsAt: string | null;
  endsAt: string | null;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '');

export default function PromotePage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ orders: Order[]; bankInfo: string | null }>(`/listings/${id}/ads`);
  const [plan, setPlan] = useState<AdPlan>('week');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [requested, setRequested] = useState<{ amountWon: number; bankInfo: string | null } | null>(null);

  useEffect(() => track('ad_view', { listingId: Number(id) }), [id]);

  const pending = data?.orders.some((o) => o.status === 'requested');

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ amountWon: number; bankInfo: string | null }>(`/listings/${id}/ads`, { method: 'POST', body: { plan } });
      track('ad_request', { listingId: Number(id), plan });
      setRequested(r);
      void reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="상위 노출"
      back="/owner/listings"
      bottom={
        !requested &&
        !pending && (
          <Button onClick={submit} loading={busy}>
            {formatWon(PRICING.adPlans[plan].priceWon)} 신청하기
          </Button>
        )
      }
    >
      <div className="rounded-[26px] bg-gradient-to-br from-brand-light via-brand to-brand-dark p-5 text-white shadow-lift">
        <p className="text-[13px] font-semibold text-white/70">가게 찾기 목록 맨 위에</p>
        <p className="mt-1 text-[21px] font-extrabold leading-snug">더 많은 청년에게 먼저 보여요</p>
        <p className="mt-2 text-[14px] leading-relaxed text-white/80">
          '광고' 표시와 함께 목록 맨 위에 올라가요. 청년의 조건과 맞는 정도는 그대로 보여요.
        </p>
      </div>

      {requested || pending ? (
        <section className="mt-5 rounded-[26px] bg-white p-5 shadow-card ring-2 ring-accent/40">
          <h2 className="text-[17px] font-bold text-accent">신청을 받았어요</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink">아래 계좌로 입금해 주시면, 확인한 때부터 노출이 시작돼요.</p>
          <p className="mt-3 rounded-[16px] bg-mist px-4 py-3 text-[15px] font-semibold text-brand">
            {requested?.bankInfo ?? data?.bankInfo ?? '입금 계좌는 잇-자리가 문자로 따로 안내해 드려요.'}
          </p>
          {requested && <p className="mt-2 text-[14px] text-sub">입금할 금액 {formatWon(requested.amountWon)}</p>}
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="mb-3 text-[16px] font-bold text-brand">기간 고르기</h2>
          <ChoiceGroup<AdPlan>
            name="기간"
            columns={1}
            options={(Object.keys(PRICING.adPlans) as AdPlan[]).map((p) => ({
              value: p,
              label: `${PRICING.adPlans[p].label} · ${formatWon(PRICING.adPlans[p].priceWon)}`,
              hint: p === 'month' ? '하루 3,000원꼴' : undefined,
            }))}
            value={plan}
            onChange={setPlan}
          />
          <p className="mt-3 text-[13px] leading-relaxed text-sub">
            이미 노출 중이면 끝나는 날 뒤로 이어서 붙어요. 가게를 내리면 노출도 멈춰요(기간은 돌려드리지 않아요).
          </p>
        </section>
      )}

      {err && <div className="mt-4"><ErrorBox message={err} /></div>}

      <h2 className="mb-2 mt-8 text-[16px] font-bold text-brand">신청 내역</h2>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.orders.length === 0 && <p className="text-[14px] text-sub">아직 없어요.</p>}
      <ul className="divide-y divide-line">
        {data?.orders.map((o) => (
          <li key={o.id} className="flex items-center justify-between py-3 text-[14px]">
            <span>
              <b className="text-brand">{PRICING.adPlans[o.plan]?.label ?? `${o.days}일`}</b> · {formatWon(o.amountWon)}
              {o.startsAt && (
                <span className="ml-1 text-sub">
                  ({fmt(o.startsAt)}~{fmt(o.endsAt)})
                </span>
              )}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${o.status === 'active' ? 'bg-accent text-white' : 'bg-mist text-sub'}`}>
              {adStatusLabel[o.status]}
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
