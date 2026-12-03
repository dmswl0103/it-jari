// 대화 목록 — 새 메시지가 오면 실시간으로 다시 불러와요.
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { ConversationSummary } from '@shared/domain';
import Screen from '../../components/Screen';
import { Empty, ErrorBox, Loading } from '../../components/States';
import { stageMeta } from '../../data/labels';
import { useAuth } from '../../lib/auth';
import { onServerEvent } from '../../lib/realtime';
import { useApi } from '../../lib/useApi';

export function timeLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
}

export default function ChatListPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ conversations: ConversationSummary[] }>('/conversations');

  useEffect(() => onServerEvent(() => void reload()), [reload]);

  const list = data?.conversations ?? [];

  return (
    <Screen title="대화" tabs>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && list.length === 0 && (
        <Empty title="아직 대화가 없어요">
          {user?.role === 'owner' ? (
            '청년이 가게에 문의하면 여기에 대화가 생겨요.'
          ) : (
            <>
              마음에 드는 가게에서 <b>사장님께 문의하기</b>를 눌러 보세요.
              <br />
              <Link to="/shops" className="mt-3 inline-block font-bold text-brand underline">
                가게 찾기
              </Link>
            </>
          )}
        </Empty>
      )}
      <ul className={`divide-y divide-line/80 overflow-hidden rounded-[22px] bg-white ${list.length ? 'shadow-card' : ''}`}>
        {list.map((c) => (
          <li key={c.id}>
            <Link to={`/chats/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-mist/60">
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${
                  c.stage === 'cancelled' ? 'bg-mist text-sub' : 'bg-gradient-to-br from-brand-light to-brand text-white'
                }`}
              >
                {c.counterpartName.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[16px] font-bold text-brand">{c.counterpartName}</p>
                  <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-sub">
                    {stageMeta[c.stage].label}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[14px] text-sub">
                  {c.myRole === 'owner' && <span className="mr-1 text-ink">[{c.listingAlias}]</span>}
                  {c.lastMessage ?? '대화를 시작해 보세요'}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[12px] text-sub">{timeLabel(c.lastMessageAt)}</span>
                {c.unread > 0 && (
                  <span className="min-w-[20px] rounded-full bg-accent px-1.5 text-center text-[11px] font-bold leading-5 text-white">
                    {c.unread}
                  </span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
