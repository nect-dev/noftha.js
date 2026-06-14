/** 指定ミリ秒だけ待機する。 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 配列から重複なしで `count` 件をランダム選出する（Fisher–Yates）。
 * 元の配列は破壊しない。
 */
export function sample<T>(items: readonly T[], count: number): T[] {
  if (count < 0) throw new RangeError("count must be >= 0");
  if (count > items.length) {
    throw new RangeError("count must be <= items.length");
  }
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 次の毎時 00 分 00 秒（日本時間）までの待機ミリ秒を返す。
 * @param now 基準時刻（既定は現在）。
 */
export function msUntilNextHourJst(now: Date = new Date()): number {
  // JST における現在時刻を UTC ベースで計算する。
  const jstNow = now.getTime() + JST_OFFSET_MS;
  const hourMs = 60 * 60 * 1000;
  const nextHour = Math.ceil((jstNow + 1) / hourMs) * hourMs;
  return nextHour - jstNow;
}
