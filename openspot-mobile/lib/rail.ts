/**
 * Onyx Chapters · 缺刻进度条的切段逻辑
 * 进度条是签名件，切段算错整屏都是错的 —— 单独抽出来测。
 */

export interface RailSegment {
  /** 0–1，本段填充比例 */
  fill: number;
  start: number;
  end: number;
}

/**
 * 把一次进度切成 n 段，返回每段的填充比例。
 * @param progress 0–1，会被 clamp
 * @param parts 段数，限制在 2–14（规范：超过 14 段要合并）
 */
export function buildRailSegments(progress: number, parts: number): RailSegment[] {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const n = Math.max(2, Math.min(14, Math.round(parts) || 2));
  const out: RailSegment[] = [];
  for (let i = 0; i < n; i += 1) {
    const start = i / n;
    const end = (i + 1) / n;
    const fill = p <= start ? 0 : p >= end ? 1 : (p - start) / (end - start);
    out.push({ fill, start, end });
  }
  return out;
}

/** 轨道总填充量应等于 progress（浮点容差内） */
export function railFillTotal(progress: number, parts: number): number {
  const segs = buildRailSegments(progress, parts);
  return segs.reduce((sum, s) => sum + s.fill / segs.length, 0);
}

/** 按条目数决定切几段：3–12 段，超出就 12（规范上限） */
export function partsForCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 3;
  return Math.max(3, Math.min(12, Math.round(count)));
}
