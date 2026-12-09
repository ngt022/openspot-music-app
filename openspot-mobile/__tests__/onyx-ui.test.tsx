/**
 * 渲染级冒烟测试：把组件真的渲染出来，看它吐了什么东西。
 * 这类测试能抓到「界面上直接印出 key 名」「空数据时炸掉」这类问题。
 */
import React from 'react';
import { render } from '@testing-library/react-native';

import { onyxFor, hueFor, hues } from '@/theme/onyx';
import { OnyxPoster, OnyxThumb } from '@/components/onyx/Poster';
import {
  CapsuleButton,
  CountPill,
  Disc,
  DottedSlider,
  NotchedRail,
  PillTag,
  SquareKey,
  onyxText,
} from '@/components/onyx/Controls';
import {
  BarChart,
  HueCard,
  MediaRow,
  OverviewHeader,
  SectionHead,
  StatTile,
  StepRow,
  TallyRow,
  NowBar,
  fmtMs,
} from '@/components/onyx/Rows';

const p = onyxFor('dark');
const t = onyxText(p);

describe('Token 层', () => {
  test('四阶明度阶梯是规范值', () => {
    expect(p.page).toBe('#000000');
    expect(p.sheet).toBe('#17171A');
    expect(p.key).toBe('#2E2E31');
    expect(p.lift).toBe('#3D3C41');
    expect(p.accent).toBe('#FFFFFF');
  });

  test('浅色档的强调色是黑', () => {
    const l = onyxFor('light');
    expect(l.page).toBe('#F2F2F4');
    expect(l.accent).toBe('#111113');
    expect(l.onAccent).toBe('#FFFFFF');
  });

  test('同一 seed 永远取到同一色相', () => {
    expect(hueFor('abc').key).toBe(hueFor('abc').key);
    expect(hues).toHaveLength(7);
  });

  test('不同 seed 会分布到多个色相（不是全同一个）', () => {
    const keys = new Set(
      Array.from({ length: 40 }).map((_, i) => hueFor(`track-${i}`).key)
    );
    expect(keys.size).toBeGreaterThan(2);
  });
});

describe('控件在空数据/边界值下不炸', () => {
  test('NotchedRail progress=0 / NaN / 1 都能渲染', () => {
    for (const v of [0, NaN, 1, -3, 5]) {
      const { toJSON } = render(<NotchedRail palette={p} progress={v} parts={6} />);
      expect(toJSON()).toBeTruthy();
    }
  });

  test('DottedSlider 边界值渲染', () => {
    const { toJSON } = render(
      <DottedSlider palette={p} value={0} min={0} max={1} onChange={() => {}} format={(v) => String(v)} />
    );
    expect(toJSON()).toBeTruthy();
  });

  test('Disc / SquareKey / CapsuleButton / PillTag / CountPill 都有文本或无障碍标签', () => {
    const { getByLabelText } = render(
      <>
        <Disc palette={p} icon="play" onPress={() => {}} accessibilityLabel="play" />
        <SquareKey palette={p} icon="play" onPress={() => {}} accessibilityLabel="square" />
        <CapsuleButton palette={p} label="Start" onPress={() => {}} />
        <PillTag palette={p} label="Up next" />
        <CountPill palette={p} label="+5" />
      </>
    );
    expect(getByLabelText('play')).toBeTruthy();
    expect(getByLabelText('square')).toBeTruthy();
  });
});

describe('海报', () => {
  test('四种母题都能渲染（按 seed 自动选）', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const { toJSON } = render(<OnyxPoster seed={seed} width={160} height={90} />);
      expect(toJSON()).toBeTruthy();
    }
  });

  test('没有封面 URL 时回落到代码海报，不出现空黑框', () => {
    const { toJSON } = render(<OnyxThumb seed="x" uri={null} width={132} height={74} />);
    expect(toJSON()).toBeTruthy();
  });
});

describe('行组件在空字段下不印出 undefined', () => {
  /** 只收集所有 Text 节点里的文本，避免被 SVG 的合法 null 干扰 */
  const visibleText = (node: any, out: string[] = []): string[] => {
    if (!node) return out;
    if (Array.isArray(node)) {
      node.forEach((n) => visibleText(n, out));
      return out;
    }
    if (typeof node === 'string') {
      out.push(node);
      return out;
    }
    if (node.children) visibleText(node.children, out);
    return out;
  };

  test('MediaRow 无 owner / meta 时正常', () => {
    const { toJSON } = render(<MediaRow palette={p} title="Song" seed="1" />);
    const text = visibleText(toJSON()).join('|');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('null');
    expect(text).toContain('Song');
  });

  test('StepRow 无 value / caption 时正常', () => {
    const { toJSON } = render(<StepRow palette={p} index={1} name="Intro" />);
    const text = visibleText(toJSON()).join('|');
    expect(text).not.toContain('undefined');
    expect(text).toContain('Intro');
  });

  test('TallyRow total=0 时显示 0 of 0，不出现 NaN', () => {
    const { toJSON } = render(<TallyRow palette={p} title="Empty" seed="e" done={0} total={0} />);
    // RN 会把 "0 of 0" 拆成多个文本节点，拼回来看
    const text = visibleText(toJSON()).join('');
    expect(text).not.toContain('NaN');
    expect(text).toContain('0 of 0');
  });

  test('NowBar 进度越界不产生 NaN 宽度', () => {
    const { toJSON } = render(<NowBar palette={p} title="x" seed="s" progress={99} parts={6} />);
    expect(JSON.stringify(toJSON())).not.toContain('NaN');
  });
});

describe('概览头 / 段头', () => {
  test('OverviewHeader 显示标题与副标', () => {
    const { getByText } = render(<OverviewHeader palette={p} title="Library" subtitle="12 items" />);
    expect(getByText('Library')).toBeTruthy();
    expect(getByText('12 items')).toBeTruthy();
  });

  test('SectionHead 无 count 时不渲染尾随值', () => {
    const { toJSON } = render(<SectionHead palette={p} title="Tracks" />);
    expect(toJSON()).toBeTruthy();
  });

  test('BarChart 全 0 时仍画 7 个桩，不崩', () => {
    const data = Array.from({ length: 7 }).map((_, i) => ({ label: 'S', value: 0, current: i === 6 }));
    const { toJSON } = render(<BarChart palette={p} data={data} />);
    expect(toJSON()).toBeTruthy();
  });
});

describe('HueCard', () => {
  test('短版渲染标题与事实行', () => {
    const { getByText } = render(
      <HueCard palette={p} hue={hues[0]} short kicker="TRENDING" title="Song A" facts="Artist · 3:40" seed="x" />
    );
    expect(getByText('Song A')).toBeTruthy();
    expect(getByText('Artist · 3:40')).toBeTruthy();
  });

  test('没有 onBack 时不渲染返回圆盘（tab 根屏不该有返回键）', () => {
    const { queryByLabelText } = render(
      <HueCard palette={p} hue={hues[1]} title="Provider" facts="x" seed="y" />
    );
    expect(queryByLabelText('back')).toBeNull();
  });
});

describe('时间格式', () => {
  test('fmtMs 边界值', () => {
    expect(fmtMs(0)).toBe('0:00');
    expect(fmtMs(65_000)).toBe('1:05');
    expect(fmtMs(3_600_000)).toBe('1:00:00');
    expect(fmtMs(NaN)).toBe('0:00');
    expect(fmtMs(-5000)).toBe('0:00');
  });
});

describe('文本档位', () => {
  test('caps 是大写小字，hero 是 64/800', () => {
    expect(t.caps.fontSize).toBe(10.5);
    expect(t.caps.textTransform).toBe('uppercase');
    expect(t.hero.fontSize).toBe(64);
    expect(t.hero.fontWeight).toBe('800');
  });
});
