/**
 * Onyx Chapters · 行与面
 * MediaRow（带海报的条目行）/ StepRow（步骤、设置、交易）/ TallyRow（带自身进度的条目）
 * SectionHead / OverviewHeader / CentredHeader / NowBar / HueCard / StatTile / BarChart
 */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { OnyxThumb, type Motif } from '@/components/onyx/Poster';
import { CountPill, NotchedRail, PillTag, onyxText } from '@/components/onyx/Controls';
import { hueFor, radius, space, type as typeScale, type Hue, type OnyxPalette } from '@/theme/onyx';

export const fmtMs = (ms: number): string => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
};

/* ───────────── 概览头：32/800 标题 + 13/500 副标 + 40 圆盘 ───────────── */

export function OverviewHeader({
  palette,
  title,
  subtitle,
  discIcon,
  onDiscPress,
  right,
  style,
}: {
  palette: OnyxPalette;
  title: string;
  subtitle?: string;
  discIcon?: keyof typeof Ionicons.glyphMap;
  onDiscPress?: () => void;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = onyxText(palette);
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.margin }, style]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={t.pageTitle} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text style={[t.subtitle, { marginTop: 2 }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {discIcon ? (
        <TouchableOpacity
          onPress={onDiscPress}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={discIcon}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: palette.key,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={discIcon} size={16} color={palette.ink} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/* ───────────── 居中头：两端 38 圆盘 + 18/800 标题 + 12/500 摘要 ───────────── */

export function CentredHeader({
  palette,
  title,
  summary,
  onBack,
  onAction,
  actionIcon = 'ellipsis-horizontal',
  style,
}: {
  palette: OnyxPalette;
  title: string;
  summary?: string;
  onBack?: () => void;
  onAction?: () => void;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const t = onyxText(palette);
  const disc = (icon: keyof typeof Ionicons.glyphMap, press?: () => void, label?: string) => (
    <TouchableOpacity
      onPress={press}
      disabled={!press}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: palette.key,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={15} color={palette.ink} />
    </TouchableOpacity>
  );
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.s },
        style,
      ]}
    >
      {disc('chevron-back', onBack, 'back')}
      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 10 }}>
        <Text
          style={{ color: palette.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }}
          numberOfLines={1}
        >
          {title}
        </Text>
        {summary ? (
          <Text style={[t.meta, { marginTop: 2 }]} numberOfLines={1}>
            {summary}
          </Text>
        ) : null}
      </View>
      {onAction ? disc(actionIcon, onAction) : <View style={{ width: 38, height: 38 }} />}
    </View>
  );
}

/* ───────────── 段落头：17/800 + 尾随 13/600 计数 ───────────── */

export function SectionHead({
  palette,
  title,
  count,
  onPress,
  style,
}: {
  palette: OnyxPalette;
  title: string;
  count?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const t = onyxText(palette);
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space.margin,
          marginBottom: space.m,
        },
        style,
      ]}
    >
      <Text style={t.section} numberOfLines={1}>
        {title}
      </Text>
      {count ? (
        onPress ? (
          <TouchableOpacity onPress={onPress} accessibilityRole="button" hitSlop={8}>
            <Text style={[t.trail, { fontVariant: ['tabular-nums'] }]}>{count}</Text>
          </TouchableOpacity>
        ) : (
          <Text style={[t.trail, { fontVariant: ['tabular-nums'] }]}>{count}</Text>
        )
      ) : null}
    </View>
  );
}

/* ───────────── Media Row：132×74 海报 + 标题 + 大写所属 + 元信息 ───────────── */

interface MediaRowProps {
  palette: OnyxPalette;
  title: string;
  owner?: string;
  meta?: string;
  thumbUri?: string | null;
  seed: string | number;
  badge?: string;
  hue?: Hue;
  motif?: Motif;
  onPress?: () => void;
  /** 当前 / 下一个：抬到 sheet 上并带 pill tag */
  current?: boolean;
  tagLabel?: string;
  /** 已听/已完成：右侧 28 白盘黑勾 */
  done?: boolean;
  /** 未到达：标题用 ink2 */
  dim?: boolean;
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  onTrailingPress?: () => void;
  compactThumb?: number;
}

export function MediaRow({
  palette,
  title,
  owner,
  meta,
  thumbUri,
  seed,
  badge,
  hue,
  motif,
  onPress,
  current,
  tagLabel,
  done,
  dim,
  trailingIcon = 'ellipsis-horizontal',
  onTrailingPress,
  compactThumb,
}: MediaRowProps) {
  const t = onyxText(palette);
  const tw = compactThumb ?? 132;
  const th = Math.round((tw * 9) / 16);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.m,
          paddingVertical: 9,
          marginHorizontal: space.s,
          borderRadius: radius.row,
          backgroundColor: current ? palette.sheet : palette.transparent,
        },
        pressed && { opacity: 0.72 },
      ]}
    >
      <OnyxThumb
        uri={thumbUri}
        seed={seed}
        width={tw}
        height={th}
        r={radius.thumb}
        badge={badge}
        hue={hue}
        motif={motif}
      />
      <View style={{ flex: 1, marginLeft: space.l, paddingRight: space.s }}>
        <Text
          style={[t.rowTitle, { color: dim ? palette.ink2 : palette.ink }]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {owner ? (
          <Text style={[t.caps, { color: palette.ink2, marginTop: 4 }]} numberOfLines={1}>
            {owner}
          </Text>
        ) : null}
        {meta ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            {tagLabel ? (
              <View style={{ marginRight: 6 }}>
                <PillTag palette={palette} label={tagLabel} />
              </View>
            ) : null}
            <Text style={[t.meta, { flexShrink: 1 }]} numberOfLines={1}>
              {meta}
            </Text>
          </View>
        ) : tagLabel ? (
          <View style={{ marginTop: 4 }}>
            <PillTag palette={palette} label={tagLabel} />
          </View>
        ) : null}
      </View>
      {done ? (
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="checkmark" size={12} color={palette.onAccent} />
        </View>
      ) : trailingIcon && onTrailingPress ? (
        <TouchableOpacity onPress={onTrailingPress} hitSlop={10} accessibilityRole="button">
          <Ionicons name={trailingIcon} size={15} color={palette.lift} />
        </TouchableOpacity>
      ) : (
        <Ionicons name={trailingIcon} size={15} color={palette.lift} />
      )}
    </Pressable>
  );
}

/* ───────────── Step Row：28 状态圆盘 + 名称 + 大写第二行 + 尾随值 ───────────── */

export type StepState = 'done' | 'current' | 'todo' | 'plain';

interface StepRowProps {
  palette: OnyxPalette;
  index?: number;
  name: string;
  caption?: string;
  value?: string;
  state?: StepState;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function StepRow({
  palette,
  index,
  name,
  caption,
  value,
  state = 'plain',
  icon,
  onPress,
  trailing,
  style,
}: StepRowProps) {
  const t = onyxText(palette);
  const isCurrent = state === 'current';
  const discStyle =
    state === 'done'
      ? { backgroundColor: palette.accent }
      : state === 'current'
        ? { backgroundColor: palette.key }
        : state === 'todo'
          ? { backgroundColor: palette.sheet }
          : { backgroundColor: palette.key };
  const content =
    state === 'done' ? (
      <Ionicons name="checkmark" size={11} color={palette.onAccent} />
    ) : icon ? (
      <Ionicons name={icon} size={12} color={palette.ink} />
    ) : (
      <Text
        style={{
          color: state === 'todo' ? palette.ink3 : palette.ink,
          fontSize: 12,
          fontWeight: '800',
          fontVariant: ['tabular-nums'],
        }}
      >
        {index ?? ''}
      </Text>
    );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={({ pressed }) => [
        {
          height: 50,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.inset,
          marginHorizontal: space.listInset,
          borderRadius: 16,
          backgroundColor: isCurrent ? palette.sheet : palette.transparent,
        },
        pressed && onPress ? { opacity: 0.7 } : null,
        style,
      ]}
    >
      <View style={[{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, discStyle]}>
        {content}
      </View>
      <View style={{ flex: 1, marginLeft: space.l, paddingRight: 8 }}>
        <Text
          style={[t.rowTight, { color: state === 'todo' ? palette.ink2 : palette.ink }]}
          numberOfLines={1}
        >
          {name}
        </Text>
        {caption ? (
          <Text style={[t.caps, { color: palette.ink3, marginTop: 1 }]} numberOfLines={1}>
            {caption}
          </Text>
        ) : null}
      </View>
      {trailing ?? (value ? (
        <Text
          style={[
            t.trail,
            {
              color: isCurrent || state === 'done' ? palette.ink : palette.ink3,
              fontVariant: ['tabular-nums'],
            },
          ]}
        >
          {value}
        </Text>
      ) : null)}
    </Pressable>
  );
}

/* ───────────── Tally Row：64×36 海报 + 标题 + 「3 of 6」+ 缺刻条 ───────────── */

export function TallyRow({
  palette,
  title,
  uri,
  seed,
  done,
  total,
  badge,
  onPress,
}: {
  palette: OnyxPalette;
  title: string;
  uri?: string | null;
  seed: string | number;
  done: number;
  total: number;
  badge?: string;
  onPress?: () => void;
}) {
  const t = onyxText(palette);
  const complete = total > 0 && done >= total;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        { paddingHorizontal: space.margin, paddingVertical: 9 },
        pressed && onPress ? { opacity: 0.72 } : null,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <OnyxThumb uri={uri} seed={seed} width={64} height={36} r={7} badge={badge} />
        <Text style={[t.compact, { flex: 1, marginLeft: space.inset }]} numberOfLines={1}>
          {title}
        </Text>
        <Text
          style={[
            { fontSize: 12.5, fontWeight: '600', color: complete ? palette.ink : palette.ink3, fontVariant: ['tabular-nums'] },
          ]}
        >
          {done} of {total}
        </Text>
      </View>
      <View style={{ marginLeft: 64 + space.inset, marginTop: space.s }}>
        <NotchedRail palette={palette} progress={total > 0 ? done / total : 0} parts={Math.max(2, Math.min(12, total || 4))} height={3} gap={3} />
      </View>
    </Pressable>
  );
}

/* ───────────── Now Bar：正在进行的那个东西，钉在顶部 ───────────── */

export function NowBar({
  palette,
  title,
  subtitle,
  uri,
  seed,
  progress,
  parts,
  onPress,
  onAction,
  actionIcon,
  actionLabel,
}: {
  palette: OnyxPalette;
  title: string;
  subtitle?: string;
  uri?: string | null;
  seed: string | number;
  progress: number;
  parts: number;
  onPress?: () => void;
  onAction?: () => void;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
}) {
  const t = onyxText(palette);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title} ${actionLabel ?? ''}`}
      style={({ pressed }) => [
        {
          marginHorizontal: space.inset,
          backgroundColor: palette.sheet,
          borderRadius: 20,
          paddingHorizontal: space.inset,
          paddingVertical: space.m,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <OnyxThumb uri={uri} seed={seed} width={78} height={44} r={8} />
        <View style={{ flex: 1, marginLeft: space.inset, paddingRight: 8 }}>
          <Text style={t.compact} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[t.meta, { color: palette.ink2, marginTop: 2 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {onAction ? (
          <TouchableOpacity
            onPress={onAction}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={actionLabel ?? 'play'}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: palette.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={actionIcon ?? 'play'} size={15} color={palette.onAccent} />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={{ marginTop: 9 }}>
        <NotchedRail palette={palette} progress={progress} parts={parts} height={3} gap={3} />
      </View>
    </Pressable>
  );
}

/* ───────────── Hue Card：条目自己的头部，三段色相跌落 ───────────── */

interface HueCardProps {
  palette: OnyxPalette;
  hue: Hue;
  kicker?: string;
  title: string;
  facts?: string;
  owner?: string;
  seed: string | number;
  onBack?: () => void;
  onAction?: () => void;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  /** 短版（首页「下一个」）：约 160pt，无圆盘无 tile */
  short?: boolean;
  primaryLabel?: string;
  onPrimary?: () => void;
  primaryIcon?: keyof typeof Ionicons.glyphMap;
  keys?: { icon: keyof typeof Ionicons.glyphMap; onPress?: () => void; label?: string }[];
  tiles?: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[];
}

export function HueCard({
  palette,
  hue,
  kicker,
  title,
  facts,
  owner,
  seed,
  onBack,
  onAction,
  actionIcon = 'heart',
  short,
  primaryLabel,
  onPrimary,
  primaryIcon,
  keys,
  tiles,
}: HueCardProps) {
  const line = (opacity: number) => `rgba(255,255,255,${opacity})`;
  return (
    <LinearGradient
      colors={[hue.ramp[0], hue.ramp[1], hue.ramp[2]]}
      locations={[0, 0.52, 1]}
      start={{ x: 0.15, y: 0 }}
      end={{ x: 0.55, y: 1 }}
      style={{
        marginHorizontal: space.inset,
        borderRadius: radius.card,
        padding: space.xl,
        overflow: 'hidden',
      }}
    >
      {/* tab 根屏不该出现返回键：只有传了 onBack / onAction 才占这一行 */}
      {!short && (onBack || onAction) ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="back"
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: 'rgba(0,0,0,0.26)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-back" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 38, height: 38 }} />
          )}
          {onAction ? (
            <TouchableOpacity
              onPress={onAction}
              accessibilityRole="button"
              accessibilityLabel="action"
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: 'rgba(0,0,0,0.26)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={actionIcon} size={16} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 38, height: 38 }} />
          )}
        </View>
      ) : null}

      {short && kicker ? (
        <Text
          style={{
            color: line(0.62),
            fontSize: typeScale.caps,
            fontWeight: '700',
            letterSpacing: 0.7,
            textTransform: 'uppercase',
          }}
        >
          {kicker}
        </Text>
      ) : null}

      <Text
        style={{
          color: '#FFFFFF',
          fontSize: short ? typeScale.tile : typeScale.itemTitle,
          fontWeight: '800',
          lineHeight: short ? 33 : 41,
          letterSpacing: -0.6,
          marginTop: short ? 6 : 0,
        }}
        numberOfLines={2}
      >
        {title}
      </Text>

      {owner || facts ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: short ? 6 : 12 }}>
          {!short && owner ? (
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                backgroundColor: 'rgba(255,255,255,0.14)',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                {owner.trim().charAt(0).toUpperCase()}
              </Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            {!short && owner ? (
              <Text style={{ color: '#FFFFFF', fontSize: typeScale.rowTight, fontWeight: '700' }} numberOfLines={1}>
                {owner}
              </Text>
            ) : null}
            {facts ? (
              <Text
                style={{
                  color: line(0.68),
                  fontSize: short ? typeScale.meta : 12.5,
                  fontWeight: '500',
                  marginTop: short ? 0 : 2,
                }}
                numberOfLines={1}
              >
                {facts}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {primaryLabel ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: short ? 14 : 16 }}>
          <TouchableOpacity
            onPress={onPrimary}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel={primaryLabel}
            style={{
              height: 46,
              paddingHorizontal: 18,
              borderRadius: radius.full,
              backgroundColor: '#FFFFFF',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {primaryIcon ? (
              <Ionicons name={primaryIcon} size={14} color="#000000" style={{ marginRight: 7 }} />
            ) : null}
            <Text style={{ color: '#000000', fontSize: typeScale.button, fontWeight: '800' }} numberOfLines={1}>
              {primaryLabel}
            </Text>
          </TouchableOpacity>
          {keys?.map((k, i) => (
            <TouchableOpacity
              key={`${k.icon}-${i}`}
              onPress={k.onPress}
              accessibilityRole="button"
              accessibilityLabel={k.label ?? k.icon}
              style={{
                width: 46,
                height: 46,
                marginLeft: 8,
                borderRadius: radius.key,
                backgroundColor: 'rgba(0,0,0,0.30)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={k.icon} size={17} color="#FFFFFF" />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {tiles?.length ? (
        <>
          <Text
            style={{
              color: line(0.62),
              fontSize: 11.5,
              fontWeight: '700',
              marginTop: 16,
              marginBottom: 6,
            }}
          >
            For this piece
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {tiles.map((tl) => (
              <View
                key={tl.label}
                style={{
                  flex: 1,
                  borderRadius: radius.key,
                  backgroundColor: 'rgba(0,0,0,0.30)',
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name={tl.icon} size={10.5} color={line(0.62)} />
                  <Text
                    style={{ color: line(0.62), fontSize: typeScale.caps, fontWeight: '700', marginLeft: 4 }}
                    numberOfLines={1}
                  >
                    {tl.label}
                  </Text>
                </View>
                <Text
                  style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700', marginTop: 5 }}
                  numberOfLines={1}
                >
                  {tl.value}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </LinearGradient>
  );
}

/* ───────────── Stat Tile：22 圆角 / 116 高 / 点阵或迷你条 ───────────── */

export function StatTile({
  palette,
  label,
  figure,
  unit,
  children,
  style,
}: {
  palette: OnyxPalette;
  label: string;
  figure: string;
  unit?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = onyxText(palette);
  return (
    <View
      style={[
        {
          flex: 1,
          minHeight: 116,
          borderRadius: radius.tile,
          backgroundColor: palette.sheet,
          padding: space.l,
          justifyContent: 'space-between',
        },
        style,
      ]}
    >
      <View>
        <Text style={t.caps} numberOfLines={1}>
          {label}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 4 }}>
          <Text style={[t.tileFigure, { fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
            {figure}
          </Text>
          {unit ? (
            <Text
              style={{ color: palette.ink2, fontSize: 14, fontWeight: '700', marginLeft: 5 }}
              numberOfLines={1}
            >
              {unit}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** 9pt 点阵，每点一个最近的日子（白＝命中） */
export function DotRow({ palette, values }: { palette: OnyxPalette; values: boolean[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 5, marginTop: 10 }}>
      {values.map((v, i) => (
        <View
          key={i}
          style={{
            width: 9,
            height: 9,
            borderRadius: 4.5,
            backgroundColor: v ? palette.accent : palette.lift,
          }}
        />
      ))}
    </View>
  );
}

/* ───────────── Bar Chart：最多 7–8 根，无轴无网格 ───────────── */

export function BarChart({
  palette,
  data,
  height = 112,
  compact,
}: {
  palette: OnyxPalette;
  data: { label: string; value: number; current?: boolean }[];
  height?: number;
  compact?: boolean;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barW = compact ? 22 : 34;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: space.margin,
      }}
    >
      {data.map((d, i) => {
        const h = d.value <= 0 ? 10 : Math.max(10, Math.round((d.value / max) * height));
        const isCurrent = d.current;
        return (
          <View key={`${d.label}-${i}`} style={{ alignItems: 'center', flex: 1 }}>
            {d.value > 0 ? (
              <Text
                style={{
                  fontSize: typeScale.chart,
                  fontWeight: '700',
                  color: isCurrent ? palette.ink : palette.ink3,
                  marginBottom: 7,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {d.value}
              </Text>
            ) : null}
            <View
              style={{
                width: barW,
                height: h,
                borderRadius: d.value <= 0 ? 5 : 11,
                backgroundColor: d.value <= 0 ? palette.sheet : isCurrent ? palette.accent : palette.key,
              }}
            />
            <Text
              style={{
                fontSize: typeScale.chart,
                fontWeight: '700',
                color: isCurrent ? palette.ink : palette.ink3,
                marginTop: 7,
              }}
            >
              {d.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** 底部抽屉：30 上圆角，跑出屏幕下缘 */
export function BottomDrawer({
  palette,
  title,
  onPress,
  onAction,
  children,
}: {
  palette: OnyxPalette;
  title: string;
  onPress?: () => void;
  onAction?: () => void;
  children?: React.ReactNode;
}) {
  const t = onyxText(palette);
  return (
    <View
      style={{
        marginHorizontal: space.s,
        backgroundColor: palette.sheet,
        borderTopLeftRadius: radius.card,
        borderTopRightRadius: radius.card,
        paddingTop: 9,
        paddingBottom: space.xl,
        paddingHorizontal: space.s,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: 38,
          height: 5,
          borderRadius: 3,
          backgroundColor: palette.lift,
          alignSelf: 'center',
          marginBottom: 10,
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, marginBottom: 8 }}>
        <Ionicons name="list" size={15} color={palette.ink3} />
        <Text style={[t.compact, { flex: 1, textAlign: 'center', fontWeight: '800' }]} numberOfLines={1}>
          {title}
        </Text>
        <TouchableOpacity onPress={onAction} hitSlop={10} accessibilityRole="button" accessibilityLabel="expand">
          <Ionicons name="chevron-expand-outline" size={15} color={palette.ink3} />
        </TouchableOpacity>
      </View>
      <Pressable onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.75 }]}>
        {children}
      </Pressable>
    </View>
  );
}

/** 一行 meta 用的小胶囊（来源 / 音质 / provider） */
export function MetaChip({ palette, label }: { palette: OnyxPalette; label: string }) {
  return (
    <View
      style={{
        backgroundColor: palette.key,
        borderRadius: radius.full,
        paddingHorizontal: 9,
        paddingVertical: 3,
        marginRight: 6,
      }}
    >
      <Text style={{ color: palette.ink2, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export { CountPill };
const styles = StyleSheet.create({});
