// 서비스 이름 "잇-자리". 가운데 줄표(이어 주는 선)만 주황으로 칠해요.
export const BRAND = '잇-자리';

export function BrandName({ className = '' }: { className?: string }) {
  return (
    <span className={className}>
      잇<span className="text-accent">-</span>자리
    </span>
  );
}

/** 앱 아이콘처럼 생긴 작은 로고 타일 */
export function AppIcon({ size = 56 }: { size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderRadius: size * 0.27 }}
      className="relative inline-flex items-center justify-center overflow-hidden bg-gradient-to-br from-white to-[#e6efe9] shadow-lift"
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32">
        {/* 두 개의 고리가 이어지는 모양 = 가게를 잇는다 */}
        <circle cx="12" cy="16" r="7" fill="none" stroke="#123D2C" strokeWidth="3.4" />
        <circle cx="20" cy="16" r="7" fill="none" stroke="#F36A3D" strokeWidth="3.4" />
        <path d="M12 9a7 7 0 016.2 3.8" fill="none" stroke="#123D2C" strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}
