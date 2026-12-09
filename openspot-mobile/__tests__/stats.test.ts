/**
 * 首页统计的真实性测试
 *
 * 这几条是在给「编造数据」定死线：
 * 没有真实收听记录时，界面必须说 0，不能出现任何看起来像统计的数字。
 * 现在跑必然失败 —— 这正是要修的 bug。
 */
import { buildWeekSeries, buildStreak, buildCollectionTally } from '@/lib/stats';

describe('首页统计只能来自真实数据', () => {
  test('没有任何记录时，7 天序列全为 0', () => {
    const week = buildWeekSeries([]);
    expect(week).toHaveLength(7);
    expect(week.every((d) => d.value === 0)).toBe(true);
    expect(week.every((d) => d.current === false || d.value === 0)).toBe(true);
  });

  test('有 3 条记录时，7 天序列的总和必须等于 3（不能放大成几十）', () => {
    const plays = [
      { id: 'a', playedAt: new Date().toISOString() },
      { id: 'b', playedAt: new Date().toISOString() },
      { id: 'c', playedAt: new Date().toISOString() },
    ];
    const week = buildWeekSeries(plays);
    expect(week.reduce((s, d) => s + d.value, 0)).toBe(3);
  });

  test('连续收听天数只能等于真实连续天数', () => {
    const today = new Date();
    const iso = (offsetDays: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - offsetDays);
      return d.toISOString();
    };
    const playsAt = (...offsets: number[]) =>
      offsets.map((o, i) => ({ id: `t${i}`, playedAt: iso(o) }));

    // 今天 + 昨天 + 前天 = 3
    expect(buildStreak(playsAt(0, 1, 2))).toBe(3);
    // 今天 + 前天（断了一天）= 1
    expect(buildStreak(playsAt(0, 2))).toBe(1);
    // 什么都没有 = 0
    expect(buildStreak([])).toBe(0);
  });

  test('缺时间戳的记录不算数', () => {
    expect(buildWeekSeries([{ id: 'a' }, { id: 'b', playedAt: null }]).every((d) => d.value === 0)).toBe(true);
    expect(buildStreak([{ id: 'a' }])).toBe(0);
  });

  test('收藏进度的分母不能凭空 +12', () => {
    const tally = buildCollectionTally(7);
    expect(tally.done).toBe(7);
    expect(tally.total).toBe(7);
    expect(tally.ratio).toBe(1);
  });

  test('空收藏的比例是 0，不是 0/20 这种假分母', () => {
    const tally = buildCollectionTally(0);
    expect(tally.total).toBe(0);
    expect(tally.ratio).toBe(0);
  });
});
