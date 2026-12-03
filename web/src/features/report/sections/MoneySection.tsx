// (라) 매출과 임대 조건 — 잠금 / 풀림
// 서버가 볼 권한이 없으면 숫자를 아예 보내지 않아요(private = null). 잠겨 있을 때는 흐린 가짜 막대만 그려요.
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis } from 'recharts';
import { formatManwon, type ListingDetail, type ListingPrivate } from '@shared/domain';
import Button from '../../../components/Button';
import { LockIcon } from '../../../components/icons';
import { landlordLabel, revenueDocsLabel } from '../../../data/labels';
import { Row, Section } from './Section';

interface Props {
  listing: ListingDetail;
  loggedIn: boolean;
  onInquire: () => void;
}

export default function MoneySection({ listing, loggedIn, onInquire }: Props) {
  const p = listing.private;
  return (
    <Section
      title="매출과 임대 조건"
      extra={
        !p && (
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand-light to-brand px-2 py-0.5 text-[11px] font-semibold text-white">
            <LockIcon size={11} />
            잠김
          </span>
        )
      }
    >
      {p ? <Unlocked listing={listing} p={p} /> : <Locked listing={listing} loggedIn={loggedIn} onInquire={onInquire} />}
    </Section>
  );
}

function Locked({ listing, loggedIn, onInquire }: Props) {
  const v = listing.viewer;
  const waiting = v.conversationId && v.stage === 'inquiry';
  return (
    <div>
      <div className="relative overflow-hidden rounded-[20px] bg-mist">
        <div aria-hidden className="select-none p-4 blur-[6px]">
          <div className="flex h-32 items-end justify-around gap-4 px-2">
            {[88, 80, 72].map((h, i) => (
              <div key={i} className="w-12 rounded-t-lg bg-brand/50" style={{ height: `${h}%` }} />
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex justify-between">
                <div className="h-3 w-20 rounded bg-sub/40" />
                <div className="h-3 w-24 rounded bg-sub/40" />
              </div>
            ))}
          </div>
        </div>
        {/* 반짝이는 빛이 지나가요 */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="h-full w-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-white/30 text-brand">
          <span className="flex size-16 animate-wiggle items-center justify-center rounded-[20px] bg-white shadow-lift">
            <LockIcon />
          </span>
        </div>
      </div>

      <p className="mt-4 text-[15px] leading-relaxed text-ink">
        최근 3년 매출, 월세와 보증금, 건물주 확인 내용은{' '}
        <b className="font-semibold text-brand">사장님과 대화를 시작하고, 사장님이 '정보 공개'를 누르면</b> 볼 수 있어요.
      </p>
      {waiting ? (
        <p className="mt-3 rounded-[16px] bg-accent-soft px-4 py-3 text-[14px] font-semibold text-accent">
          문의를 보냈어요. 사장님이 정보를 공개하면 여기가 풀려요.
        </p>
      ) : (
        !v.isAdmin &&
        !v.isOwner && (
          <Button className="mt-4" variant="outline" onClick={onInquire}>
            {loggedIn ? '사장님께 문의하고 정보 받기' : '로그인하고 문의하기'}
          </Button>
        )
      )}
    </div>
  );
}

function Unlocked({ listing, p }: { listing: ListingDetail; p: ListingPrivate }) {
  const { verification: ver } = listing;
  const data = [...p.revenue].sort((a, b) => a.year - b.year).map((r) => ({ year: `${r.year}년`, amount: r.amount }));
  const last = data.length - 1;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const trend =
    data.length >= 2 && data[last - 1].amount > 0
      ? Math.round(((data[last].amount - data[last - 1].amount) / data[last - 1].amount) * 100)
      : null;

  return (
    <div>
      <Row label="최근 매출" status={ver.revenue}>
        {data.length === 0 ? (
          <span className="text-sub">아직 적지 않았어요 (자료: {revenueDocsLabel[p.revenueDocs]})</span>
        ) : (
          <>
            <div className="mt-2 h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
                  <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#6B7C73', fontSize: 13 }} />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={56} isAnimationActive={!reduceMotion} animationDuration={700}>
                    {data.map((_, i) => (
                      <Cell key={i} fill={i === last ? '#123D2C' : '#A9BDB2'} />
                    ))}
                    <LabelList
                      dataKey="amount"
                      position="top"
                      formatter={(v) => formatManwon(Number(v)).replace(' 원', '')}
                      style={{ fill: '#3D5247', fontSize: 12, fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {trend !== null && (
              <p className="mt-2 animate-fade-up rounded-[16px] bg-mist px-4 py-3 text-[15px] font-semibold text-brand">
                지난해보다 {trend > 0 ? `+${trend}` : trend}% {trend < 0 ? '줄었어요' : trend > 0 ? '늘었어요' : '같아요'}
              </p>
            )}
          </>
        )}
      </Row>

      <Row label="월세와 보증금" status={ver.rent}>
        {p.deposit === null || p.monthlyRent === null ? (
          <span className="text-sub">아직 확인하지 못했어요</span>
        ) : (
          <>
            보증금 <b className="font-semibold">{formatManwon(p.deposit)}</b> · 월세 <b className="font-semibold">{formatManwon(p.monthlyRent)}</b>
          </>
        )}
      </Row>
      <Row label="건물주 확인" status={ver.landlord}>
        <b className="font-semibold">{landlordLabel[p.landlordState]}</b>
        {p.landlordNote && <span className="block text-[14px] text-sub">{p.landlordNote}</span>}
      </Row>
    </div>
  );
}
