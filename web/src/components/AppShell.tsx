// 앱 전체 틀 — 휴대폰에서는 화면 가득, 넓은 화면에서는 가운데 폭 480px 기둥.
// 넓은 화면 배경에는 빛이 천천히 떠다니고, 화면이 바뀔 때마다 옆에서 스르륵 들어와요.
import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AppIcon, BrandName } from './Brand';

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-brand-dark sm:flex sm:justify-center">
      <div aria-hidden className="pointer-events-none fixed inset-0 hidden overflow-hidden sm:block">
        <div className="absolute -left-40 -top-40 size-[520px] animate-float rounded-full bg-brand-light/50 blur-3xl" />
        <div className="absolute -bottom-48 right-[-10%] size-[560px] animate-float-slow rounded-full bg-accent/25 blur-3xl" />
      </div>

      <aside className="relative hidden animate-fade-up lg:sticky lg:top-0 lg:mr-20 lg:flex lg:h-dvh lg:max-w-xs lg:flex-col lg:justify-center">
        <AppIcon size={72} />
        <p className="mt-6 text-6xl font-extrabold tracking-tight text-white">
          <BrandName />
        </p>
        <p className="mt-4 text-lg leading-relaxed text-white/70">
          은퇴하는 가게의 자리와 단골을
          <br />
          강화로 들어오는 청년이 이어받아요.
        </p>
        <p className="mt-10 text-sm text-white/40">팀 인잇 · 인천대학교</p>
      </aside>

      <div className="relative flex min-h-dvh w-full flex-col bg-white sm:max-w-[480px] sm:shadow-2xl">
        <div key={pathname} className="flex flex-1 animate-page-in flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}
