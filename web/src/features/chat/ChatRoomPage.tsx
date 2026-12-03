// 대화방 — 메시지 + 매칭 단계(문의 → 정보 공개 → 2주 체험 → 계약 → 성사)
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  brokerageFees,
  formatWon,
  STAGE_FLOW,
  type ConversationAction,
  type ConversationDetail,
  type Message,
} from '@shared/domain';
import Button from '../../components/Button';
import { TextInput } from '../../components/Field';
import { BackIcon, CheckIcon, SendIcon } from '../../components/icons';
import { ErrorBox, Loading } from '../../components/States';
import { payerLabel, stageMeta } from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { onServerEvent } from '../../lib/realtime';

export default function ChatRoomPage() {
  const { id } = useParams();
  const convId = Number(id);
  const navigate = useNavigate();
  const { user, refreshMe } = useAuth();
  const [conv, setConv] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  const load = useCallback(async () => {
    try {
      const r = await api<{ conversation: ConversationDetail }>(`/conversations/${convId}`);
      setConv(r.conversation);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [convId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addMessages = (ms: Message[]) =>
    setConv((c) => {
      if (!c) return c;
      const seen = new Set(c.messages.map((m) => m.id));
      const fresh = ms.filter((m) => !seen.has(m.id));
      return fresh.length ? { ...c, messages: [...c.messages, ...fresh], lastMessage: fresh.at(-1)!.body } : c;
    });

  // 실시간: 이 방 메시지는 바로 붙이고, 단계가 바뀌거나 다시 연결되면 새로 불러와요.
  useEffect(
    () =>
      onServerEvent((e) => {
        if (e.type === 'message' && e.message.conversationId === convId) addMessages([e.message]);
        else if ((e.type === 'conversation' && e.conversationId === convId) || e.type === 'hello') void load();
      }),
    [convId, load],
  );

  // 읽음 처리
  const lastId = conv?.messages.at(-1)?.id ?? 0;
  useEffect(() => {
    if (!lastId) return;
    api(`/conversations/${convId}/read`, { method: 'POST', body: { messageId: lastId } })
      .then(() => refreshMe())
      .catch(() => {});
  }, [convId, lastId, refreshMe]);

  // 새 메시지가 오면 아래로 (내가 위를 보고 있지 않을 때만)
  useLayoutEffect(() => {
    if (atBottom.current) window.scrollTo(0, document.body.scrollHeight);
  }, [conv?.messages.length]);
  useEffect(() => {
    const onScroll = () => {
      atBottom.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 80;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const r = await api<{ message: Message }>(`/conversations/${convId}/messages`, { method: 'POST', body: { body } });
      setText('');
      atBottom.current = true;
      addMessages([r.message]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중 Enter 는 글자 확정이라 보내지 않아요.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  if (!conv) {
    return (
      <div className="flex flex-1 flex-col">
        <RoomHeader title="대화" onBack={() => navigate('/chats')} />
        <div className="p-5">{error ? <ErrorBox message={error} onRetry={load} /> : <Loading />}</div>
      </div>
    );
  }

  const closed = conv.stage === 'cancelled';

  return (
    <div className="flex flex-1 flex-col bg-mist">
      <RoomHeader
        title={conv.counterpartName}
        sub={conv.listingAlias}
        onBack={() => navigate('/chats')}
        right={
          <Link to={`/shops/${conv.listingId}`} className="rounded-lg px-2 py-1 text-[13px] font-semibold text-brand hover:bg-mist">
            리포트
          </Link>
        }
      />
      <StageBar conv={conv} />
      <ActionPanel conv={conv} onChanged={load} />

      <div ref={listRef} className="flex-1 space-y-2 px-4 py-4">
        {conv.messages.map((m, i) => (
          <Bubble key={m.id} m={m} mine={m.kind === 'text' && m.senderId === user?.id} prev={conv.messages[i - 1]} />
        ))}
      </div>

      {error && <div className="px-4 pb-2"><ErrorBox message={error} /></div>}
      <div className="glass sticky bottom-0 z-20 border-t border-black/5 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        {closed ? (
          <p className="py-2 text-center text-[14px] text-sub">끝난 대화예요.</p>
        ) : (
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              maxLength={2000}
              placeholder="메시지를 적어 주세요"
              aria-label="메시지"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] bg-white px-4 py-2.5 text-[16px] leading-snug shadow-card outline-none ring-brand-light transition focus:ring-2"
              style={{ height: `${Math.min(128, 44 + (text.split('\n').length - 1) * 22)}px` }}
            />
            <button
              type="button"
              onClick={send}
              disabled={!text.trim() || sending}
              aria-label="보내기"
              className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-accent-light to-accent text-white shadow-glow disabled:opacity-40 disabled:shadow-none"
            >
              <SendIcon />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RoomHeader({ title, sub, onBack, right }: { title: string; sub?: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <header className="glass sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-black/5 px-2 pt-[env(safe-area-inset-top)]">
      <button type="button" aria-label="뒤로" onClick={onBack} className="press flex size-10 items-center justify-center rounded-full text-brand-light hover:bg-brand/6">
        <BackIcon />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[16px] font-bold leading-tight text-brand">{title}</h1>
        {sub && <p className="truncate text-[12px] text-sub">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

function StageBar({ conv }: { conv: ConversationDetail }) {
  if (conv.stage === 'cancelled') {
    return <p className="bg-white px-4 py-2 text-center text-[13px] text-sub">{stageMeta.cancelled.desc}</p>;
  }
  const cur = STAGE_FLOW.indexOf(conv.stage);
  return (
    <div className="border-b border-line bg-white px-4 pb-3 pt-2">
      <ol className="flex items-center">
        {STAGE_FLOW.map((s, i) => {
          const done = i < cur || conv.stage === 'done';
          const now = i === cur && conv.stage !== 'done';
          const accent = s === 'trial' || s === 'done';
          return (
            <li key={s} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`flex size-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  done ? 'bg-brand text-white' : now ? (accent ? 'bg-accent text-white' : 'bg-brand text-white') : 'border-2 border-line text-sub'
                } ${now ? 'ring-4 ring-accent/20' : ''}`}
              >
                {done ? <CheckIcon size={12} /> : i + 1}
              </span>
              <span className={`text-[11px] font-semibold ${now ? 'text-brand' : 'text-sub'}`}>{stageMeta[s].label}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-center text-[13px] text-ink">{stageMeta[conv.stage].desc}</p>
    </div>
  );
}

/** 내 역할과 지금 단계에 맞는 버튼 */
function ActionPanel({ conv, onChanged }: { conv: ConversationDetail; onChanged: () => void }) {
  const [busy, setBusy] = useState<ConversationAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [price, setPrice] = useState('');

  if (conv.stage === 'cancelled') return null;

  const act = async (action: ConversationAction, extra?: object) => {
    setBusy(action);
    setError(null);
    try {
      await api(`/conversations/${conv.id}/actions`, { method: 'POST', body: { action, ...extra } });
      setConfirmCancel(false);
      setCompleting(false);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (conv.stage === 'done') {
    const fees = conv.dealPrice ? brokerageFees(conv.dealPrice) : [];
    const mine = fees.find((f) => f.payer === conv.myRole);
    return (
      <div className="border-b border-line bg-accent-soft px-4 py-3 text-[14px] leading-relaxed text-ink">
        <b className="text-accent">이어받기가 성사됐어요.</b>
        {mine && (
          <span className="block">
            {payerLabel[conv.myRole]} 중개료 <b>{formatWon(mine.amountWon)}</b> (양도대금의 {mine.ratePercent}%) — 잇-자리가 따로 안내해 드려요.
          </span>
        )}
      </div>
    );
  }

  const owner = conv.myRole === 'owner';
  const primary: { label: string; action: ConversationAction; hint?: string } | null = owner
    ? conv.stage === 'inquiry'
      ? { label: '매출·임대 조건 공개하기', action: 'disclose', hint: '이 청년에게만 보여요' }
      : conv.stage === 'disclosed'
        ? { label: '2주 체험 시작하기', action: 'start_trial', hint: '날짜를 정한 뒤 눌러 주세요' }
        : conv.stage === 'trial'
          ? { label: '계약 단계로 넘어가기', action: 'start_contract' }
          : null
    : conv.stage === 'inquiry'
      ? { label: '매출·임대 조건 보여 달라고 부탁하기', action: 'request_disclose' }
      : conv.stage === 'disclosed'
        ? { label: '2주 체험 신청하기', action: 'request_trial', hint: '사장님과 2주 동안 같이 일해 봐요' }
        : null;

  const priceNum = Number(price.replace(/[^\d]/g, ''));
  const preview = priceNum > 0 ? brokerageFees(priceNum) : [];

  return (
    <div className="space-y-2 border-b border-line bg-white px-4 py-3">
      {primary && (
        <div>
          <Button size="md" onClick={() => act(primary.action)} loading={busy === primary.action}>
            {primary.label}
          </Button>
          {primary.hint && <p className="mt-1 text-center text-[12px] text-sub">{primary.hint}</p>}
        </div>
      )}

      {owner && conv.stage === 'contract' && !completing && (
        <Button size="md" onClick={() => setCompleting(true)}>
          이어받기 성사로 표시하기
        </Button>
      )}
      {completing && (
        <div className="rounded-[18px] bg-mist p-3">
          <p className="mb-2 text-[14px] font-bold text-brand">최종 양도대금</p>
          <TextInput inputMode="numeric" suffix="만 원" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="예: 2000" />
          {preview.length > 0 && (
            <p className="mt-2 text-[13px] leading-relaxed text-sub">
              중개료 — {preview.map((f) => `${payerLabel[f.payer]} ${formatWon(f.amountWon)}`).join(' · ')} (양도대금의 {preview[0].ratePercent}%,
              최소 금액 있음)
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="md" variant="ghost" onClick={() => setCompleting(false)}>
              닫기
            </Button>
            <Button size="md" disabled={!priceNum} loading={busy === 'complete'} onClick={() => act('complete', { dealPrice: priceNum })}>
              성사 확정
            </Button>
          </div>
        </div>
      )}

      {conv.stage === 'disclosed' && !owner && (
        <Link to={`/shops/${conv.listingId}`} className="block text-center text-[13px] font-semibold text-brand underline">
          리포트에서 매출·임대 조건 보기
        </Link>
      )}

      {confirmCancel ? (
        <div className="flex items-center gap-2 rounded-[18px] bg-[#fdecec] p-2 pl-3">
          <p className="flex-1 text-[13px] text-[#b42318]">정말 이 대화를 마칠까요? 상대에게도 알려져요.</p>
          <Button size="sm" variant="ghost" className="w-auto" onClick={() => setConfirmCancel(false)}>
            아니요
          </Button>
          <Button size="sm" variant="danger" className="w-auto" loading={busy === 'cancel'} onClick={() => act('cancel')}>
            마치기
          </Button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmCancel(true)} className="block w-full text-center text-[12px] text-sub underline">
          대화 그만두기
        </button>
      )}
      {error && <ErrorBox message={error} />}
    </div>
  );
}

function Bubble({ m, mine, prev }: { m: Message; mine: boolean; prev?: Message }) {
  const showDate = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
  return (
    <>
      {showDate && (
        <p className="py-2 text-center text-[12px] text-sub">
          {new Date(m.createdAt).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })}
        </p>
      )}
      {m.kind === 'system' ? (
        <p className="mx-auto max-w-[90%] rounded-2xl bg-brand/8 px-4 py-2 text-center text-[13px] leading-relaxed text-brand">{m.body}</p>
      ) : (
        <div className={`flex items-end gap-1.5 ${mine ? 'flex-row-reverse' : ''}`}>
          <p
            className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed ${
              mine ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-white text-ink'
            }`}
          >
            {m.body}
          </p>
          <span className="shrink-0 text-[11px] text-sub">
            {new Date(m.createdAt).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}
          </span>
        </div>
      )}
    </>
  );
}
