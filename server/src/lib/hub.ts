// 실시간 알림 (Server-Sent Events). 로그인한 사람마다 열린 연결을 모아 두고, 새 메시지가 오면 보내요.
// 백엔드 컨테이너가 하나일 때만 맞는 방식이에요. 여러 개로 늘리면 Redis pub/sub 같은 게 필요해요.
import type { ServerResponse } from 'node:http';
import type { ServerEvent } from '../../../shared/domain.ts';

const clients = new Map<number, Set<ServerResponse>>();

export function addClient(userId: number, res: ServerResponse): () => void {
  let set = clients.get(userId);
  if (!set) clients.set(userId, (set = new Set()));
  set.add(res);
  return () => {
    set.delete(res);
    if (set.size === 0) clients.delete(userId);
  };
}

export function publish(userIds: number[], event: ServerEvent): void {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const id of new Set(userIds)) {
    for (const res of clients.get(id) ?? []) res.write(data);
  }
}

export function connectedCount(): number {
  let n = 0;
  for (const s of clients.values()) n += s.size;
  return n;
}
