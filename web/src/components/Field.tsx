// 입력 칸들. 글씨는 16px 이상 (iOS 확대 방지), 오류는 칸 아래 빨간 글씨.
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <div className="px-0.5">
      <p className="mb-2 text-[15px] font-bold text-brand">
        {label}
        {hint && <span className="ml-2 text-[12px] font-medium text-sub">{hint}</span>}
      </p>
      {children}
      {error && <p className="mt-1.5 text-[13px] text-[#d92d20]">{error}</p>}
    </div>
  );
}

const box =
  'w-full rounded-[18px] bg-white px-4 text-[16px] text-ink shadow-card outline-none ring-brand-light transition placeholder:text-sub/60 focus:ring-2';

export function TextInput({ suffix, className = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { suffix?: string }) {
  if (suffix) {
    return (
      <div className={`flex h-13 items-center rounded-[18px] bg-white px-4 shadow-card ring-brand-light transition focus-within:ring-2 ${className}`}>
        <input className="h-full w-full min-w-0 bg-transparent text-[16px] text-ink outline-none placeholder:text-sub/60" {...rest} />
        <span className="shrink-0 pl-2 text-[15px] text-sub">{suffix}</span>
      </div>
    );
  }
  return <input className={`h-13 ${box} ${className}`} {...rest} />;
}

export function TextArea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`min-h-24 py-3 leading-relaxed ${box} ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`h-13 ${box} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[#123d2c]"
      />
      <span className="text-[14px] leading-relaxed text-ink">{children}</span>
    </label>
  );
}
