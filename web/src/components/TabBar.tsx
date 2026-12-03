// 아래 탭 막대 — 역할에 따라 칸이 달라요.
import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ChatIcon, HomeIcon, SearchIcon, ShieldIcon, StoreIcon, UserIcon } from './icons';

interface Item {
  to: string;
  label: string;
  Icon: React.ComponentType;
  badge?: number;
}

export default function TabBar() {
  const { user, unread } = useAuth();

  const items: Item[] = [{ to: '/', label: '홈', Icon: HomeIcon }];
  if (!user) {
    items.push({ to: '/shops', label: '가게 찾기', Icon: SearchIcon }, { to: '/login', label: '로그인', Icon: UserIcon });
  } else {
    if (user.role === 'owner') items.push({ to: '/owner/listings', label: '내 가게', Icon: StoreIcon });
    else items.push({ to: '/shops', label: '가게 찾기', Icon: SearchIcon });
    if (user.role === 'admin') items.push({ to: '/admin', label: '관리', Icon: ShieldIcon });
    else items.push({ to: '/chats', label: '대화', Icon: ChatIcon, badge: unread });
    items.push({ to: '/my', label: '내 정보', Icon: UserIcon });
  }

  return (
    <nav className="glass sticky bottom-0 z-30 grid border-t border-black/5 pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map(({ to, label, Icon, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `press relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-sub/70'}`
          }
        >
          <Icon />
          {label}
          {!!badge && (
            <span className="absolute left-1/2 top-1 ml-2 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-white">
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
