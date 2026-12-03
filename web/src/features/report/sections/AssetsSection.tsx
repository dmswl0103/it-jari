// (다) 넘겨받을 수 있는 것 — 공개. 자리 / 단골 / 설비 / 방식 네 칸
import type { ListingDetail } from '@shared/domain';
import { StatusMark } from '../../../components/Badges';
import { categoryLabel } from '../../../data/labels';
import { Section } from './Section';

export default function AssetsSection({ listing: l }: { listing: ListingDetail }) {
  const cells = [
    { key: '자리', text: l.assets.place },
    { key: '단골', text: l.assets.regulars },
    { key: '설비', text: l.assets.equipment },
    { key: '방식', text: l.assets.knowhow },
  ].filter((c) => c.text);

  return (
    <Section title="넘겨받을 수 있는 것" extra={<StatusMark status={l.verification.assets} />}>
      {cells.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {cells.map((c) => (
            <div key={c.key} className="rounded-[18px] bg-mist p-3.5">
              <p className="text-[15px] font-bold text-brand">{c.key}</p>
              <p className="mt-1 text-[13px] leading-snug text-ink">{c.text}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex items-start justify-between gap-2 rounded-[18px] border border-line/80 px-4 py-3">
        <p className="text-[14px] leading-relaxed text-ink">
          <span className="font-semibold text-brand">가능한 업종 </span>
          {l.convertibleTo.map((c) => categoryLabel[c]).join('·')}
          {l.allowedUse && <span className="block text-[13px] text-sub">{l.allowedUse}</span>}
        </p>
        <StatusMark status={l.verification.allowedUse} />
      </div>
    </Section>
  );
}
