// 아주 단순한 메모리 속 횟수 제한. 백엔드 컨테이너가 하나라서 이걸로 충분해요.
import { config } from '../config.ts';
import { HttpError } from './errors.ts';

const buckets = new Map<string, number[]>();

/** key마다 windowMs 동안 max번까지. 넘으면 429. */
export function limit(key: string, max: number, windowMs: number): void {
  max = Math.ceil(max * config.rateLimitScale);
  const now = Date.now();
  const list = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    buckets.set(key, list);
    throw new HttpError(429, 'too_many', '너무 자주 시도했어요. 잠시 뒤에 다시 해 주세요.');
  }
  list.push(now);
  buckets.set(key, list);
}

// 오래된 기록 청소 (10분마다)
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of buckets) {
    if (list.every((t) => now - t > 60 * 60 * 1000)) buckets.delete(k);
  }
}, 10 * 60 * 1000).unref();
