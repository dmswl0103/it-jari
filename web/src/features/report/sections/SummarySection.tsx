// (가) 요약 — 공개
import { formatManwon, type ListingDetail } from '@shared/domain';
import { ModeBadges, StatusMark } from '../../../components/Badges';
import { PinIcon } from '../../../components/icons';
import { categoryLabel, handoverLabel } from '../../../data/labels';

export default function SummarySection({ listing: l }: { listing: ListingDetail }) {
  return (
    <section className="relative -mx-4 -mt-5 overflow-hidden rounded-b-[32px] bg-gradient-to-br from-brand-light via-brand to-brand-dark px-5 pb-6 pt-5 text-white">
      <div aria-hidden className="absolute -right-16 -top-16 size-56 animate-float rounded-full bg-accent/30 blur-3xl" />
      <div className="relative">
      <p className="text-[13px] font-semibold text-white/60">가게 리포트</p>
      <h1 className="mt-1 text-[26px] font-extrabold leading-tight">{l.alias}</h1>
      <p className="mt-2 text-[15px] text-white/85">
        {categoryLabel[l.category]} · {l.years}년째 · 연 매출 {l.revenueBand}
      </p>
      <p className="mt-1 flex items-center gap-1 text-[13px] text-white/65">
        <PinIcon />
        {l.area} {l.areaDetail}
      </p>
      <p className="mt-1 text-[13px] text-white/65">
        예상 양도대금 {formatManwon(l.transferMin)}~{formatManwon(l.transferMax)} · 넘기고 싶은 시기 {handoverLabel[l.handoverWhen]}
      </p>
      <div className="mt-3 [&_span]:bg-white/12 [&_span]:text-white">
        <ModeBadges modes={l.modes} />
      </div>

      {l.reason && (
        <div className="mt-5 animate-fade-up rounded-[20px] bg-white p-4 text-ink shadow-lift [animation-delay:150ms]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-sub">가게를 넘기려는 이유</p>
            <StatusMark status={l.verification.reason} />
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed">{l.reason}</p>
        </div>
      )}
      </div>
    </section>
  );
}
