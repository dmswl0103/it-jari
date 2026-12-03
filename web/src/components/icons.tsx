// 작은 아이콘 모음 (외부 아이콘 라이브러리 없이 오프라인에서도 보이게)
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const BackIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

export const ChevronIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M9 18l6-6-6-6" />
  </svg>
);

export const LockIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} aria-hidden>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 018 0v4" />
  </svg>
);

export const CheckIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={3} aria-hidden>
    <path d="M5 12l5 5L20 7" />
  </svg>
);

export const SparkIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
  </svg>
);

export const PinIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M12 21s-7-6.1-7-11a7 7 0 0114 0c0 4.9-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

/** 확인 표시용 아이콘 — 이모지는 기기마다 글꼴이 달라 깨질 수 있어서 SVG로 그려요 */
export const VerifiedIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="currentColor" />
    <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const StatedIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2h-9l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2z" fill="currentColor" />
    <circle cx="8" cy="11" r="1.4" fill="#fff" />
    <circle cx="12" cy="11" r="1.4" fill="#fff" />
    <circle cx="16" cy="11" r="1.4" fill="#fff" />
  </svg>
);

export const UnknownIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="currentColor" />
    <path d="M9.2 9.3a2.9 2.9 0 015.6 1c0 1.9-2.8 2.4-2.8 4.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="18" r="1.4" fill="#fff" />
  </svg>
);

export const SproutIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 21v-9" />
    <path d="M12 12C12 7 8 5 4 5c0 4 3 7 8 7z" fill="currentColor" fillOpacity=".2" />
    <path d="M12 14c0-4 3-6 7-6 0 4-3 6-7 6z" fill="currentColor" fillOpacity=".2" />
  </svg>
);

// ── 탭·동작 아이콘 ──
const tab = { width: 24, height: 24, viewBox: '0 0 24 24', ...base } as const;

export const HomeIcon = () => (
  <svg {...tab} aria-hidden>
    <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z" />
  </svg>
);

export const SearchIcon = () => (
  <svg {...tab} aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

export const ChatIcon = () => (
  <svg {...tab} aria-hidden>
    <path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H9l-5 4V6a1 1 0 011-1z" />
  </svg>
);

export const UserIcon = () => (
  <svg {...tab} aria-hidden>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);

export const StoreIcon = () => (
  <svg {...tab} aria-hidden>
    <path d="M4 10v10h16V10" />
    <path d="M3 10l2-6h14l2 6c0 1.7-1.3 3-3 3s-3-1.3-3-3c0 1.7-1.3 3-3 3s-3-1.3-3-3c0 1.7-1.3 3-3 3s-3-1.3-3-3z" />
    <path d="M10 20v-5h4v5" />
  </svg>
);

export const ShieldIcon = ({ size = 24 }: { size?: number }) => (
  <svg {...tab} width={size} height={size} aria-hidden>
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

export const SendIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M22 2L11 13" />
    <path d="M22 2l-7 20-4-9-9-4z" />
  </svg>
);

export const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const MegaphoneIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1z" />
    <path d="M15 9a4 4 0 010 6M18 6a8 8 0 010 12" />
  </svg>
);

export const PeopleIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} aria-hidden>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    <circle cx="17" cy="9" r="2.6" />
    <path d="M16.5 14.2c2.6.3 4.5 2.6 4.5 5.8" />
  </svg>
);

export const LeafIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} aria-hidden>
    <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" />
    <path d="M5 19l7-7" />
  </svg>
);
