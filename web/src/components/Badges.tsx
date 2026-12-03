// 작은 표시들: 잇는 방식 배지, 확인 표시(✅/💬/❔)
import { modeLabel, statusMeta } from '../data/labels';
import type { Mode, Status } from '@shared/domain';
import { StatedIcon, UnknownIcon, VerifiedIcon } from './icons';

const statusIcon: Record<Status, () => React.JSX.Element> = {
  verified: VerifiedIcon,
  stated: StatedIcon,
  unknown: UnknownIcon,
};

export function ModeBadges({ modes }: { modes: Mode[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {modes.map((m) => (
        <span key={m} className="rounded-full bg-brand/8 px-2.5 py-1 text-xs font-semibold text-brand">
          {modeLabel[m]} 잇기
        </span>
      ))}
    </div>
  );
}

export function StatusMark({ status, compact = false }: { status: Status; compact?: boolean }) {
  const meta = statusMeta[status];
  const Icon = statusIcon[status];
  const tone =
    status === 'verified'
      ? 'bg-brand/8 text-brand'
      : status === 'stated'
        ? 'bg-[#eef2fb] text-[#34508a]'
        : 'bg-[#f3f1ec] text-[#6d6553]';
  return (
    <span
      title={meta.desc}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}
    >
      <Icon />
      {compact ? <span className="sr-only">{meta.label}</span> : meta.label}
    </span>
  );
}
