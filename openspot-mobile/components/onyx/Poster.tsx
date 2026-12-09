/**
 * Onyx Chapters · Poster（16:9 平涂海报）
 * 每个条目自带一张：斜向两段底色 + 一个母题（大圆 / 条纹+点 / 同心弧 / 阶梯块）。
 * 有真实封面时用真实图，但仍在 16:9 画框里。
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';

import { hashSeed, hueFor, type Hue } from '@/theme/onyx';

export type Motif = 'wave' | 'bars' | 'arcs' | 'steps';
const MOTIFS: Motif[] = ['wave', 'bars', 'arcs', 'steps'];

let uid = 0;

interface PosterProps {
  seed: string | number;
  hue?: Hue;
  motif?: Motif;
  width: number;
  height: number;
  /** 画框圆角：thumb 10 / stage 24 / nowbar 8 / tally 7 */
  r?: number;
  style?: StyleProp<ViewStyle>;
}

export function OnyxPoster({ seed, hue, motif, width, height, r = 10, style }: PosterProps) {
  const h = hue ?? hueFor(seed);
  const m = motif ?? MOTIFS[hashSeed(String(seed)) % MOTIFS.length];
  const gid = React.useMemo(() => `onyx-poster-${(uid += 1)}`, []);
  const W = 160;
  const H = 90;

  return (
    <View style={[{ width, height, borderRadius: r, overflow: 'hidden' }, style]}>
      <Svg width={width} height={height} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={h.g1} />
            <Stop offset="1" stopColor={h.g2} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill={`url(#${gid})`} />
        {m === 'wave' ? (
          <G>
            <Circle cx={118} cy={22} r={34} fill={h.quiet} />
            {[46, 60, 74].map((y, i) => (
              <Path
                key={y}
                d={`M -6 ${y} C 26 ${y - 12}, 62 ${y + 12}, 96 ${y - 2} S 150 ${y - 16}, 168 ${y - 6}`}
                stroke={h.ink}
                strokeWidth={i === 1 ? 3.2 : 2}
                strokeLinecap="round"
                fill="none"
                opacity={i === 1 ? 1 : 0.75}
              />
            ))}
            <Circle cx={34} cy={46} r={4} fill={h.ink} />
            <Circle cx={62} cy={60} r={3} fill={h.ink} />
            <Circle cx={96} cy={74} r={4.5} fill={h.ink} />
          </G>
        ) : null}
        {m === 'bars' ? (
          <G>
            <Rect x={22} y={40} width={20} height={50} rx={10} fill={h.ink} />
            <Rect x={72} y={20} width={20} height={70} rx={10} fill={h.quiet} />
            <Rect x={122} y={52} width={20} height={38} rx={10} fill={h.ink} opacity={0.72} />
            <Rect x={0} y={82} width={W} height={8} fill={h.ink} opacity={0.18} />
          </G>
        ) : null}
        {m === 'arcs' ? (
          <G>
            {/* 同心弧从画框左上角发出，但半径要落在框内，才读得出是弧不是整片色 */}
            {[78, 58, 38, 18].map((rr, i) => (
              <Circle
                key={rr}
                cx={16}
                cy={8}
                r={rr}
                stroke={i % 2 === 0 ? h.ink : h.quiet}
                strokeWidth={i % 2 === 0 ? 7 : 4.5}
                fill="none"
                opacity={0.92 - i * 0.08}
              />
            ))}
            <Circle cx={132} cy={70} r={9} fill={h.quiet} />
          </G>
        ) : null}
        {m === 'steps' ? (
          <G>
            <Rect x={14} y={62} width={26} height={28} rx={8} fill={h.quiet} />
            <Rect x={44} y={48} width={26} height={42} rx={8} fill={h.ink} />
            <Rect x={74} y={32} width={26} height={58} rx={8} fill={h.quiet} />
            <Rect x={104} y={18} width={26} height={72} rx={8} fill={h.ink} />
            <Rect x={134} y={44} width={26} height={46} rx={8} fill={h.quiet} opacity={0.6} />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

interface ThumbProps {
  uri?: string | null;
  seed: string | number;
  width: number;
  height: number;
  r?: number;
  /** 右下角尺寸徽标（3:40） */
  badge?: string;
  hue?: Hue;
  motif?: Motif;
  dim?: boolean;
}

/** 真实封面优先，没有就落回代码画的海报；两者都在 16:9 画框里 */
export function OnyxThumb({ uri, seed, width, height, r = 10, badge, hue, motif, dim }: ThumbProps) {
  const [failed, setFailed] = React.useState(false);
  const showImage = !!uri && !failed;
  return (
    <View style={{ width, height }}>
      {showImage ? (
        <View style={{ width, height, borderRadius: r, overflow: 'hidden', opacity: dim ? 0.55 : 1 }}>
          <Image
            source={{ uri: uri as string }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            onError={() => setFailed(true)}
            transition={120}
          />
        </View>
      ) : (
        <OnyxPoster seed={seed} hue={hue} motif={motif} width={width} height={height} r={r} />
      )}
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
    fontVariant: ['tabular-nums'],
  },
});
