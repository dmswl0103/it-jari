// 불러오는 중 / 오류 / 비어 있음
import type { ReactNode } from 'react';

export function Loading({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-sub" role="status">
      <span className="size-8 animate-spin rounded-full border-[3px] border-brand/20 border-t-brand" />
      <span className="text-[14px]">{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-[18px] bg-[#fdecec] px-4 py-3 text-[14px] text-[#b42318]" role="alert">
      {message}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-2 font-bold underline">
          다시 시도
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-14 text-center">
      <p className="text-[17px] font-bold text-brand">{title}</p>
      {children && <div className="mt-2 text-[14px] leading-relaxed text-sub">{children}</div>}
    </div>
  );
}
