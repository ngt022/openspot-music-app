/**
 * Onyx Chapters · 播放事件日志
 *
 * 原始 `addToRecentlyPlayed` 只存了 Track 本身，没有时间，
 * 因此任何「本周收听 / 连续天数」都算不出来（之前的实现是编的）。
 * 这里补一条带时间戳、可裁剪的轻量事件流，供统计使用。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PlayEvent } from '@/lib/stats';

const KEY = 'openspot_play_events_v1';
/** 只留最近 60 天，够算 7 日图与连续天数 */
const MAX_AGE_DAYS = 60;
const MAX_EVENTS = 5000;

interface StoredEvent {
  id: string;
  /** epoch ms，避免时区串解析差异 */
  at: number;
}

function prune(events: StoredEvent[], now: number): StoredEvent[] {
  const cutoff = now - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  const kept = events.filter((e) => e.at >= cutoff);
  return kept.slice(-MAX_EVENTS);
}

export const PlayLog = {
  /** 记一次播放。失败不影响播放本身。 */
  async record(trackId: string | number, at: number = Date.now()): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const parsed: StoredEvent[] = raw ? JSON.parse(raw) : [];
      const next = prune(
        Array.isArray(parsed) ? [...parsed, { id: String(trackId), at }] : [{ id: String(trackId), at }],
        at
      );
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch (error) {
      console.warn('[PlayLog] record failed:', error);
    }
  },

  /** 读取事件流，已转成统计层要的 PlayEvent 结构 */
  async read(): Promise<PlayEvent[]> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (!raw) return [];
      const parsed: StoredEvent[] = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((e) => typeof e?.at === 'number' && Number.isFinite(e.at))
        .map((e) => ({ id: e.id, playedAt: new Date(e.at).toISOString() }));
    } catch (error) {
      console.warn('[PlayLog] read failed:', error);
      return [];
    }
  },

  async clear(): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEY);
    } catch (error) {
      console.warn('[PlayLog] clear failed:', error);
    }
  },
};
