// 리포트 구역 공통 틀 + 한 줄 항목(내용 + 확인 표시)
import type { ReactNode } from 'react';
import type { Status } from '@shared/domain';
import { StatusMark } from '../../../components/Badges';

export function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[26px] bg-white p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="text-[18px] font-bold tracking-tight text-brand">{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

export function Row({ label, status, children }: { label: string; status?: Status; children: ReactNode }) {
  return (
    <div className="border-t border-line/80 py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-sub">{label}</p>
        {status && <StatusMark status={status} />}
      </div>
      <div className="mt-1 text-[15px] leading-relaxed text-ink">{children}</div>
    </div>
  );
}
