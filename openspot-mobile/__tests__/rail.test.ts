import { buildRailSegments, partsForCount, railFillTotal } from '@/lib/rail';

describe('缺刻进度条切段', () => {
  test('进度 0 时每段都空', () => {
    const segs = buildRailSegments(0, 6);
    expect(segs).toHaveLength(6);
    expect(segs.every((s) => s.fill === 0)).toBe(true);
  });

  test('进度 1 时每段填满', () => {
    const segs = buildRailSegments(1, 6);
    expect(segs.every((s) => s.fill === 1)).toBe(true);
  });

  test('一半进度：前 3 段满，第 4 段半，后面空', () => {
    const segs = buildRailSegments(0.5, 6);
    expect(segs[0].fill).toBe(1);
    expect(segs[1].fill).toBe(1);
    expect(segs[2].fill).toBe(1);
    expect(segs[3].fill).toBeCloseTo(0, 5);
    expect(segs[5].fill).toBe(0);
  });

  test('越界输入被 clamp，不会算出负段或超长段', () => {
    expect(buildRailSegments(-5, 6).every((s) => s.fill === 0)).toBe(true);
    expect(buildRailSegments(9, 6).every((s) => s.fill === 1)).toBe(true);
    expect(buildRailSegments(NaN, 6).every((s) => s.fill === 0)).toBe(true);
  });

  test('段数被限制在 2–14（规范上限）', () => {
    expect(buildRailSegments(0.5, 1)).toHaveLength(2);
    expect(buildRailSegments(0.5, 99)).toHaveLength(14);
  });

  test('总填充量等于进度', () => {
    expect(railFillTotal(0.37, 7)).toBeCloseTo(0.37, 6);
    expect(railFillTotal(0, 5)).toBe(0);
    expect(railFillTotal(1, 5)).toBeCloseTo(1, 6);
  });

  test('按条目数决定段数', () => {
    expect(partsForCount(0)).toBe(3);
    expect(partsForCount(6)).toBe(6);
    expect(partsForCount(40)).toBe(12);
    expect(partsForCount(Number.NaN)).toBe(3);
  });
});
