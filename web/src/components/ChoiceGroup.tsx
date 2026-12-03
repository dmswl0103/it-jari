// 눌러서 고르는 선택지 묶음. 하나만(single) / 여러 개(multi) 둘 다 써요.
// 아이폰 설정 앱처럼 흰 카드에 고르면 초록으로 바뀌고 체크가 톡 튀어나와요.
import { CheckIcon } from './icons';

interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string; // 선택지 아래 한 줄 설명
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T | T[] | null;
  onChange: (v: T) => void;
  columns?: 1 | 2;
  name: string; // 접근성용 그룹 이름
}

export default function ChoiceGroup<T extends string>({ options, value, onChange, columns = 2, name }: Props<T>) {
  const isOn = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);

  return (
    <div role="group" aria-label={name} className={`grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {options.map((o) => {
        const on = isOn(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`press flex items-center gap-3 rounded-[18px] px-4 py-3.5 text-left ${
              on
                ? 'bg-gradient-to-br from-brand-light to-brand text-white shadow-lift'
                : 'bg-white text-ink shadow-card hover:bg-white/80'
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{o.label}</span>
              {o.hint && (
                <span className={`mt-0.5 block text-[13px] leading-snug ${on ? 'text-white/75' : 'text-sub'}`}>
                  {o.hint}
                </span>
              )}
            </span>
            <span
              aria-hidden
              className={`flex size-[22px] shrink-0 items-center justify-center rounded-full ${
                on ? 'animate-pop bg-white text-brand' : 'border-2 border-line'
              }`}
            >
              {on && <CheckIcon size={13} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
