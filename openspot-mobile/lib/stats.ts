/**
 * Onyx Chapters · 统计口径
 *
 * 原则：屏幕上出现的每个数字都必须能追溯到真实记录。
 * 没有数据就说 0，不放大、不补分母、不按「今天星期几」编波形。
 *
 * 注意：日期一律按设备本地时区切天。用 UTC（toISOString 的日期部分）
 * 会在东八区把 00:00–08:00 的播放算到前一天，连续天数直接算错。
 */

export interface PlayEvent {
  /** 曲目 id，仅用于去重展示 */
  id: string | number;
  /** ISO 时间串；缺失视为未知，不计入 */
  playedAt?: string | null;
}

export interface WeekPoint {
  label: string;
  value: number;
  current: boolean;
}

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** 本地日期键（YYYY-MM-DD），按设备时区切天 */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 解析一条播放记录的时间；非法/缺失返回 null */
function parsePlayedAt(value?: string | null): Date | null {
  if (!value) return null;
  const t = new Date(value);
  return Number.isNaN(t.getTime()) ? null : t;
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 最近 7 天的真实播放次数。
 * 只统计有合法时间戳、且落在最近 7 个自然日内的记录；其余一律不计。
 */
export function buildWeekSeries(plays: PlayEvent[], now: Date = new Date()): WeekPoint[] {
  const buckets = new Map<string, number>();
  const order: { key: string; date: Date }[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = startOfDay(now);
    d.setDate(d.getDate() - offset);
    const k = dayKey(d);
    buckets.set(k, 0);
    order.push({ key: k, date: d });
  }

  for (const play of plays) {
    const t = parsePlayedAt(play.playedAt);
    if (!t) continue;
    const k = dayKey(t);
    if (buckets.has(k)) {
      buckets.set(k, (buckets.get(k) ?? 0) + 1);
    }
  }

  return order.map(({ key, date }, i) => ({
    label: WEEKDAY[date.getDay()],
    value: buckets.get(key) ?? 0,
    current: i === order.length - 1,
  }));
}

/** 连续收听天数：从今天往回数，遇到空白日就停。没有记录就是 0。 */
export function buildStreak(plays: PlayEvent[], now: Date = new Date()): number {
  const days = new Set<string>();
  for (const play of plays) {
    const t = parsePlayedAt(play.playedAt);
    if (t) days.add(dayKey(t));
  }
  if (days.size === 0) return 0;

  const cursor = startOfDay(now);
  // 今天还没听也允许从昨天起算（当天可能刚开始）
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  for (let i = 0; i < 3650; i += 1) {
    if (!days.has(dayKey(cursor))) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * 集合进度：done/total 都来自真实数量，不补分母。
 * total 为 0 时 ratio 记 0（轨道全空），而不是 0/20。
 */
export function buildCollectionTally(done: number, total?: number): {
  done: number;
  total: number;
  ratio: number;
} {
  const safeDone = Math.max(0, Math.floor(done) || 0);
  const safeTotal = Math.max(safeDone, Math.floor(total ?? done) || 0);
  return {
    done: safeDone,
    total: safeTotal,
    ratio: safeTotal > 0 ? safeDone / safeTotal : 0,
  };
}

/** hero 数字：不足 1 小时只报分钟，避免出现 "0h 42min" 这种半真半假 */
export function formatHeroMinutes(totalMinutes: number): {
  figure: string;
  unit: string;
} {
  const m = Math.max(0, Math.round(totalMinutes) || 0);
  if (m >= 60) {
    return { figure: `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}`, unit: 'min' };
  }
  return { figure: String(m), unit: 'min' };
}
