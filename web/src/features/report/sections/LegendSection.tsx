// (마) 확인 표시 설명 — 범례
import { StatusMark } from '../../../components/Badges';
import { statusMeta } from '../../../data/labels';
import type { Status } from '@shared/domain';
import { Section } from './Section';

const order: Status[] = ['verified', 'stated', 'unknown'];

export default function LegendSection() {
  return (
    <Section title="확인 표시 보는 법">
      <ul className="space-y-2.5">
        {order.map((s) => (
          <li key={s} className="flex items-center gap-3">
            <span className="w-24">
              <StatusMark status={s} />
            </span>
            <span className="text-[14px] text-ink">{statusMeta[s].desc}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
