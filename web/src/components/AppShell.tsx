// 앱 전체 틀 — 휴대폰에서는 화면 가득, 넓은 화면(노트북·프로젝터)에서는 가운데 아이폰 모양 틀 안에 보여 줘요.
// 틀은 늘 같은 크기(420×880)로 그리고, 창 크기에 맞춰 통째로 줄이거나 키워요 — 어떤 해상도에서도 폰 비율과 안쪽 배치가 같아요.
// 넓은 화면 배경(민트 화이트)에는 초록·골드 빛이 천천히 떠다니고, 화면이 바뀔 때마다 옆에서 스르륵 들어와요.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { SCROLL_ROOT_ID, scrollToTop } from '../lib/scrollRoot';
import { AppIcon, BrandName } from './Brand';
import Splash from './Splash';

const PHONE_W = 420;
const PHONE_H = 880;
const PHONE_MARGIN = 24; // 틀 바깥 최소 여백 (테두리 그림자 12px 포함)
const PHONE_FILL = 0.86; // 창 높이를 이만큼만 채워요 — 꽉 차면 답답해 보여서 위아래로 숨 쉴 자리를 남겨요
const WIDE = 640; // Tailwind sm — 이보다 좁으면 틀 없이 화면 가득
const ASIDE_FROM = 1024; // Tailwind lg — 이때부터 왼쪽 소개가 나와요
const ASIDE_SPACE = 400; // 소개 폭(최대 320) + 사이 간격(80)

/** 창에 맞는 폰 배율. 작은 창에서는 줄이고, 큰 모니터·프로젝터에서는 1.15배까지 키워요. 좁은 화면(틀 없음)은 1 */
function phoneScale(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < WIDE) return 1;
  const roomW = w - PHONE_MARGIN * 2 - (w >= ASIDE_FROM ? ASIDE_SPACE : 0);
  const roomH = Math.min(h - PHONE_MARGIN * 2, h * PHONE_FILL);
  const next = Math.min(1.15, roomH / PHONE_H, roomW / PHONE_W);
  return Math.max(0.4, Math.round(next * 1000) / 1000);
}

function usePhoneScale(): number {
  const [scale, setScale] = useState(phoneScale);
  useEffect(() => {
    const onResize = () => setScale(phoneScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const scale = usePhoneScale();

  // 화면이 바뀌면 맨 위로 (휴대폰 틀 안 스크롤 + 모바일 창 스크롤 둘 다)
  useEffect(() => {
    scrollToTop();
  }, [pathname]);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-mist sm:flex sm:h-dvh sm:items-center sm:justify-center sm:overflow-hidden sm:p-6">
      {/* 넓은 화면 배경: 천천히 떠다니는 빛 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden sm:block">
        <div className="absolute -left-40 -top-40 size-[520px] animate-float rounded-full bg-brand-light/30 blur-3xl" />
        <div className="absolute -bottom-48 right-[-10%] size-[560px] animate-float-slow rounded-full bg-accent-light/35 blur-3xl" />
      </div>

      {/* 틀 바깥 소개 — 아주 넓은 화면에서만 */}
      <aside className="relative hidden animate-fade-up lg:mr-20 lg:flex lg:max-w-xs lg:flex-col">
        <AppIcon size={72} animated />
        <p className="mt-6 text-6xl text-ink">
          <BrandName />
        </p>
        <p className="mt-4 text-2xl font-bold tracking-tight text-brand-dark">끝과 시작을 함께.</p>
        <p className="mt-3 text-lg font-medium leading-relaxed text-ink/85">
          은퇴하는 가게의 자리와 단골을
          <br />
          다음 사장님이 이어받아요.
        </p>
        <p className="mt-10 text-sm text-sub">in-it · 인천대학교</p>
      </aside>

      {/* 아이폰 틀 — 넓은 화면에서는 420×880 으로 그린 뒤 배율만 바꿔요. 자리(바깥 상자)는 줄어든 크기만큼만 차지해요.
          배율은 transform: scale 이 아니라 zoom 으로 걸어요: transform 으로 줄이면 sticky 머리글·탭 막대가
          스크롤 위치마다 다른 소수점 자리에 놓여서 1~2픽셀씩 떨려 보여요 */}
      <div className="sm:relative sm:shrink-0" style={scale !== 1 ? { width: PHONE_W * scale, height: PHONE_H * scale } : undefined}>
        <div
          style={scale !== 1 ? { zoom: scale } : undefined}
          className="relative flex min-h-dvh w-full flex-col bg-white sm:h-[880px] sm:min-h-0 sm:w-[420px] sm:overflow-hidden sm:rounded-[54px] sm:shadow-phone"
        >
          <Splash />
          <StatusBar />
          <div id={SCROLL_ROOT_ID} className="no-scrollbar flex flex-1 flex-col sm:overflow-y-auto sm:overflow-x-hidden sm:overscroll-contain">
            <div key={pathname} className="flex flex-1 animate-page-in flex-col">
              {children}
            </div>
          </div>
          {/* 아래 홈 막대 자리 — 탭 막대·입력 칸이 둥근 모서리에 가리지 않게 (실제 아이폰의 아래 안전 영역).
              스크롤 영역 위로 3px 겹쳐요: 틀에 배율이 걸려 경계가 소수점 자리에 놓이면 그 사이로 뒤 내용이 실금처럼 비쳐요 */}
          <div aria-hidden className="relative -mt-[3px] hidden h-[27px] shrink-0 bg-white sm:block">
            <span className="absolute bottom-2 left-1/2 h-[5px] w-32 -translate-x-1/2 rounded-full bg-ink/35" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 넓은 화면의 휴대폰 틀에서만 보이는 상태 표시줄 (9:41 + 다이내믹 아일랜드) */
function StatusBar() {
  return (
    <div aria-hidden className="relative z-30 hidden h-12 shrink-0 items-center justify-between bg-white px-8 text-[15px] font-semibold text-ink sm:flex">
      <span className="w-14">9:41</span>
      <span className="absolute left-1/2 top-2.5 h-[30px] w-[110px] -translate-x-1/2 rounded-full bg-black" />
      <span className="flex w-14 items-center justify-end gap-1.5">
        <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
          <rect x="0" y="7" width="3" height="4" rx="1" />
          <rect x="4.5" y="5" width="3" height="6" rx="1" />
          <rect x="9" y="2.5" width="3" height="8.5" rx="1" />
          <rect x="13.5" y="0" width="3" height="11" rx="1" />
        </svg>
        <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
          <rect x="0.5" y="0.5" width="21" height="11" rx="3.5" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="16" height="8" rx="2" fill="currentColor" />
          <path d="M23 4v4c.8-.3 1.3-1.1 1.3-2S23.8 4.3 23 4z" fill="currentColor" opacity=".5" />
        </svg>
      </span>
    </div>
  );
}
