// 시작 화면 — 로그인 전에는 두 갈래(이어받기 / 넘기기), 로그인 뒤에는 역할에 맞는 바로가기
import { useNavigate } from 'react-router-dom';
import { AppIcon, BrandName } from '../../components/Brand';
import Button from '../../components/Button';
import { LeafIcon, PeopleIcon, ShieldIcon } from '../../components/icons';
import { Footer } from '../../components/Screen';
import TabBar from '../../components/TabBar';
import { roleLabel } from '../../data/labels';
import { useAuth } from '../../lib/auth';
import { nth } from '../../lib/stagger';

const promises = [
  { Icon: () => <ShieldIcon size={20} />, text: '확인된 가게만 올라와요', sub: '코디네이터가 직접 찾아가 확인해요' },
  { Icon: PeopleIcon, text: '2주 동안 같이 일해 보고 정해요', sub: '사장님 옆에서 먼저 배워 봐요', accent: true },
  { Icon: LeafIcon, text: '계약 뒤 6개월까지 도와드려요', sub: '장부·홍보·새 단장까지', accent: true },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="flex flex-1 flex-col bg-mist">
      {/* 위쪽 짙은 초록 영역 — 빛이 천천히 떠다녀요 */}
      <section className="relative overflow-hidden rounded-b-[36px] bg-gradient-to-br from-brand-light via-brand to-brand-dark px-6 pb-14 pt-[max(56px,calc(env(safe-area-inset-top)+24px))] text-white">
        <div aria-hidden className="absolute -right-16 -top-20 size-64 animate-float rounded-full bg-accent/35 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -left-10 size-64 animate-float-slow rounded-full bg-[#3fa077]/40 blur-3xl" />
        <div aria-hidden className="absolute -right-8 top-24 size-40 rounded-full border-[16px] border-white/6" />

        <div className="stagger relative">
          <div style={nth(0)}>
            <AppIcon size={60} />
          </div>
          <p style={nth(1)} className="mt-6 text-sm font-semibold tracking-wide text-white/60">
            강화 가게 잇기
          </p>
          <h1 style={nth(2)} className="mt-1.5 text-[48px] font-extrabold leading-none tracking-tight">
            <BrandName />
          </h1>
          <p style={nth(3)} className="mt-5 text-[19px] font-medium leading-relaxed text-white/90">
            은퇴하는 가게의 자리와 단골을
            <br />
            이어받아 시작하세요.
          </p>
          {user && (
            <p style={nth(4)} className="mt-6 inline-flex rounded-full bg-white/10 px-3 py-1 text-[13px] text-white/90">
              {user.name} 님 · {roleLabel[user.role]}
            </p>
          )}
        </div>
      </section>

      <main className="stagger -mt-7 flex-1 px-4">
        <div style={nth(4)} className="relative space-y-2.5 rounded-[28px] bg-white p-3 shadow-lift">
          {!user && (
            <>
              <Button onClick={() => navigate('/shops')}>가게를 이어받고 싶어요</Button>
              <Button variant="outline" onClick={() => navigate('/signup?role=owner')}>
                가게를 넘기고 싶어요
              </Button>
              <p className="pt-1 text-center text-[14px] text-sub">
                이미 회원이에요?{' '}
                <button type="button" onClick={() => navigate('/login')} className="font-bold text-brand underline">
                  로그인
                </button>
              </p>
            </>
          )}
          {user?.role === 'seeker' && (
            <>
              <Button onClick={() => navigate('/shops')}>맞는 가게 보기</Button>
              <Button variant="outline" onClick={() => navigate('/match')}>
                내 조건 바꾸기
              </Button>
            </>
          )}
          {user?.role === 'owner' && (
            <>
              <Button onClick={() => navigate('/owner/listings/new')}>가게 올리기</Button>
              <Button variant="outline" onClick={() => navigate('/owner/listings')}>
                내 가게 관리
              </Button>
            </>
          )}
          {user?.role === 'admin' && (
            <>
              <Button variant="dark" onClick={() => navigate('/admin')}>
                관리자 화면
              </Button>
              <Button variant="outline" onClick={() => navigate('/shops')}>
                올라간 가게 보기
              </Button>
            </>
          )}
        </div>

        <p style={nth(5)} className="mt-8 px-4 text-[13px] font-semibold text-sub">
          세 가지 약속
        </p>
        {/* 아이폰 설정 앱 같은 묶음 목록 */}
        <ol style={nth(6)} className="mt-2 overflow-hidden rounded-[22px] bg-white shadow-card">
          {promises.map((p, i) => (
            <li key={p.text} className="flex items-center gap-3.5 pl-4">
              <span
                aria-hidden
                className={`flex size-10 shrink-0 items-center justify-center rounded-[12px] text-white ${
                  p.accent ? 'bg-gradient-to-br from-accent-light to-accent' : 'bg-gradient-to-br from-brand-light to-brand'
                }`}
              >
                <p.Icon />
              </span>
              <span className={`min-w-0 flex-1 py-3.5 pr-4 ${i > 0 ? 'border-t border-line/80' : ''}`}>
                <span className="block text-[15px] font-semibold text-ink">
                  <span className="sr-only">{i + 1}. </span>
                  {p.text}
                </span>
                <span className="mt-0.5 block text-[13px] text-sub">{p.sub}</span>
              </span>
            </li>
          ))}
        </ol>
      </main>

      <div className="mt-8">
        <Footer />
      </div>
      <TabBar />
    </div>
  );
}
