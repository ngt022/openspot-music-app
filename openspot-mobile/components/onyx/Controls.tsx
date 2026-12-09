/**
 * Onyx Chapters · 签名件与控件
 * - NotchedRail：4pt 线被 4pt 缝切成条目的若干部分（拒绝连续条 / 环）
 * - DottedSlider：一颗白旋钮 + 一排点，替「多少」类设置
 * - Disc / SquareKey / CapsuleButton / PillTag / CountPill
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, space, type as typeScale, type OnyxPalette } from '@/theme/onyx';

/* ───────────────────────── 缺刻进度条 ───────────────────────── */

interface RailProps {
  palette: OnyxPalette;
  /** 0–1 */
  progress: number;
  /** 切成几段：3–12 */
  parts?: number;
  height?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  /** 进度模式下可拖动的白点 */
  onSeek?: (ratio: number) => void;
  /** 测量宽度后回调，供外边画刻度 */
  onWidth?: (w: number) => void;
}

export function NotchedRail({
  palette,
  progress,
  parts = 6,
  height = 4,
  gap = 4,
  style,
  onSeek,
  onWidth,
}: RailProps) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const n = Math.max(2, Math.min(14, Math.round(parts)));

  const seekTo = useCallback(
    (x: number) => {
      if (!onSeek || widthRef.current <= 0) return;
      onSeek(Math.max(0, Math.min(1, x / widthRef.current)));
    },
    [onSeek]
  );

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => seekTo(e.nativeEvent.locationX),
      onPanResponderMove: (e) => seekTo(e.nativeEvent.locationX),
    })
  ).current;

  return (
    <View
      style={[{ width: '100%', paddingVertical: onSeek ? 12 : 0 }, style]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        widthRef.current = w;
        setWidth(w);
        onWidth?.(w);
      }}
      {...(onSeek ? pan.panHandlers : {})}
    >
      <View style={{ flexDirection: 'row', height, gap }}>
        {Array.from({ length: n }).map((_, i) => {
          const segStart = i / n;
          const segEnd = (i + 1) / n;
          const fill = p <= segStart ? 0 : p >= segEnd ? 1 : (p - segStart) / (segEnd - segStart);
          return (
            <View
              key={i}
              style={{
                flex: 1,
                height,
                borderRadius: height / 2,
                backgroundColor: palette.lift,
                overflow: 'hidden',
              }}
            >
              {fill > 0 ? (
                <View
                  style={{
                    width: `${fill * 100}%`,
                    height,
                    borderRadius: height / 2,
                    backgroundColor: palette.accent,
                  }}
                />
              ) : null}
            </View>
          );
        })}
      </View>
      {onSeek && width > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 12 + height / 2 - 7,
            left: Math.max(0, Math.min(width - 14, p * width - 7)),
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: palette.accent,
          }}
        />
      ) : null}
    </View>
  );
}

/** 轨道上下那对 11.5/600 的计数（左 elapsed / 右 total） */
export function RailCaption({
  palette,
  left,
  right,
  style,
}: {
  palette: OnyxPalette;
  left: string;
  right: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between' }, style]}>
      <Text style={[styles.caption, { color: palette.ink3 }]}>{left}</Text>
      <Text style={[styles.caption, { color: palette.ink3 }]}>{right}</Text>
    </View>
  );
}

/* ───────────────────────── 点阵滑块 ───────────────────────── */

interface DottedSliderProps {
  palette: OnyxPalette;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** 旋钮里显示的文本 */
  format?: (v: number) => string;
  compact?: boolean;
  /** 左右两端的图标 */
  leftIcon?: keyof typeof Ionicons.glyphMap;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}

export function DottedSlider({
  palette,
  value,
  min,
  max,
  step = 0.05,
  onChange,
  format,
  compact,
  leftIcon,
  rightIcon,
  style,
}: DottedSliderProps) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const ratio = max > min ? (value - min) / (max - min) : 0;
  const h = compact ? 30 : 46;
  const knob = compact ? 20 : 36;
  const inset = compact ? 10 : 20;

  const apply = useCallback(
    (x: number) => {
      const usable = Math.max(1, widthRef.current - inset * 2);
      const r = Math.max(0, Math.min(1, (x - inset) / usable));
      const raw = min + r * (max - min);
      const snapped = Math.round(raw / step) * step;
      onChange(Math.max(min, Math.min(max, Number(snapped.toFixed(4)))));
    },
    [inset, max, min, onChange, step]
  );

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => apply(e.nativeEvent.locationX),
      onPanResponderMove: (e) => apply(e.nativeEvent.locationX),
    })
  ).current;

  const usable = Math.max(1, width - inset * 2);
  const knobLeft = inset + ratio * usable - knob / 2;
  const dotCount = compact ? 16 : 22;

  return (
    <View
      style={[
        {
          height: h,
          borderRadius: radius.full,
          backgroundColor: compact ? palette.page : palette.sheet,
          flexDirection: 'row',
          alignItems: 'center',
        },
        style,
      ]}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
        setWidth(e.nativeEvent.layout.width);
      }}
      {...pan.panHandlers}
    >
      {leftIcon ? (
        <Ionicons name={leftIcon} size={13} color={palette.ink3} style={{ marginLeft: 12 }} />
      ) : null}
      <View style={{ position: 'absolute', left: inset, right: inset, height: 14, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {Array.from({ length: dotCount }).map((_, i) => {
            const passed = i / (dotCount - 1) <= ratio;
            const major = i % 5 === 0;
            return (
              <View
                key={i}
                style={{
                  width: major ? (compact ? 3 : 3.8) : compact ? 2 : 2.2,
                  height: major ? (compact ? 3 : 3.8) : compact ? 2 : 2.2,
                  borderRadius: 4,
                  backgroundColor: passed ? palette.ink2 : palette.lift,
                }}
              />
            );
          })}
        </View>
      </View>
      {width > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: knobLeft,
            width: knob,
            height: knob,
            borderRadius: knob / 2,
            backgroundColor: palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              color: palette.onAccent,
              fontSize: compact ? 8.5 : 13,
              fontWeight: '800',
              fontVariant: ['tabular-nums'],
            }}
          >
            {format ? format(value) : value.toFixed(2)}
          </Text>
        </View>
      ) : null}
      {rightIcon ? (
        <Ionicons
          name={rightIcon}
          size={13}
          color={palette.ink3}
          style={{ position: 'absolute', right: 12 }}
        />
      ) : null}
    </View>
  );
}

/* ───────────────────────── 控件家族 ───────────────────────── */

interface DiscProps {
  palette: OnyxPalette;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  /** 88 白盘是每屏唯一主操作 */
  size?: number;
  variant?: 'key' | 'accent' | 'sheet';
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  onScrim?: boolean;
}

export function Disc({
  palette,
  icon,
  onPress,
  size = 58,
  variant = 'key',
  iconSize,
  disabled,
  style,
  accessibilityLabel,
  onScrim,
}: DiscProps) {
  const bg =
    variant === 'accent' ? palette.accent : onScrim ? palette.scrimControl : variant === 'sheet' ? palette.sheet : palette.key;
  const fg = variant === 'accent' ? palette.onAccent : palette.ink;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={iconSize ?? Math.round(size * 0.34)} color={fg} />
    </TouchableOpacity>
  );
}

interface SquareKeyProps {
  palette: OnyxPalette;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  /** 10.5/600 说明文字（图标下面 6pt） */
  caption?: string;
  active?: boolean;
  onScrim?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function SquareKey({
  palette,
  icon,
  onPress,
  caption,
  active,
  onScrim,
  size = 46,
  style,
  accessibilityLabel,
}: SquareKeyProps) {
  const bg = active ? palette.accent : onScrim ? palette.scrimControl : palette.key;
  const fg = active ? palette.onAccent : palette.ink;
  return (
    <View style={style}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? caption ?? icon}
        hitSlop={6}
        style={{
          width: size,
          height: size,
          borderRadius: radius.key,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={17} color={fg} />
      </TouchableOpacity>
      {caption ? (
        <Text
          style={{
            marginTop: 6,
            fontSize: typeScale.caps,
            fontWeight: '600',
            color: onScrim ? 'rgba(255,255,255,0.62)' : palette.ink3,
            textAlign: 'center',
          }}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

interface CapsuleButtonProps {
  palette: OnyxPalette;
  label: string;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'accent' | 'key' | 'onScrim';
  fullWidth?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function CapsuleButton({
  palette,
  label,
  onPress,
  icon,
  variant = 'accent',
  fullWidth,
  disabled,
  style,
}: CapsuleButtonProps) {
  const bg = variant === 'accent' ? palette.accent : variant === 'onScrim' ? palette.scrimControl : palette.key;
  const fg = variant === 'accent' ? palette.onAccent : palette.ink;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        {
          height: 46,
          paddingHorizontal: 18,
          borderRadius: radius.full,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={fg} style={{ marginRight: 7 }} /> : null}
      <Text style={{ color: fg, fontSize: typeScale.button, fontWeight: '800' }} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** 白色胶囊小标：每张列表只有「下一个 / 今天」带它 */
export function PillTag({ palette, label }: { palette: OnyxPalette; label: string }) {
  return (
    <View
      style={{
        backgroundColor: palette.accent,
        borderRadius: radius.full,
        paddingHorizontal: 7,
        paddingVertical: 2.5,
        alignSelf: 'flex-start',
      }}
    >
      <Text style={{ color: palette.onAccent, fontSize: typeScale.caps, fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

/** 40×30 计数胶囊（+5） */
export function CountPill({ palette, label }: { palette: OnyxPalette; label: string }) {
  return (
    <View
      style={{
        minWidth: 40,
        height: 30,
        paddingHorizontal: 8,
        borderRadius: radius.full,
        backgroundColor: palette.key,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: palette.ink2, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </View>
  );
}

/* ───────────────────────── 文本档位 ───────────────────────── */

export const onyxText = (palette: OnyxPalette) => ({
  hero: { color: palette.ink, fontSize: typeScale.hero, fontWeight: '800' as const, lineHeight: typeScale.hero, letterSpacing: -1.5 },
  itemTitle: { color: palette.ink, fontSize: typeScale.itemTitle, fontWeight: '800' as const, lineHeight: 40, letterSpacing: -0.6 },
  pageTitle: { color: palette.ink, fontSize: typeScale.pageTitle, fontWeight: '800' as const, lineHeight: 37, letterSpacing: -0.7 },
  tileFigure: { color: palette.ink, fontSize: typeScale.tile, fontWeight: '800' as const, lineHeight: 32, letterSpacing: -0.4 },
  stage: { color: palette.ink, fontSize: typeScale.stage, fontWeight: '800' as const, lineHeight: 31, letterSpacing: -0.4 },
  part: { color: palette.ink, fontSize: typeScale.part, fontWeight: '800' as const, lineHeight: 24 },
  section: { color: palette.ink, fontSize: typeScale.section, fontWeight: '800' as const, lineHeight: 22 },
  rowTitle: { color: palette.ink, fontSize: typeScale.row, fontWeight: '700' as const, lineHeight: 21 },
  rowTight: { color: palette.ink, fontSize: typeScale.rowTight, fontWeight: '700' as const, lineHeight: 20 },
  compact: { color: palette.ink, fontSize: typeScale.compact, fontWeight: '700' as const, lineHeight: 19 },
  subtitle: { color: palette.ink3, fontSize: typeScale.sub, fontWeight: '500' as const, lineHeight: 18 },
  trail: { color: palette.ink3, fontSize: typeScale.trail, fontWeight: '600' as const },
  meta: { color: palette.ink3, fontSize: typeScale.meta, fontWeight: '500' as const, lineHeight: 16 },
  caps: { color: palette.ink3, fontSize: typeScale.caps, fontWeight: '700' as const, letterSpacing: 0.7, textTransform: 'uppercase' as TextStyle['textTransform'] },
});

const styles = StyleSheet.create({
  caption: { fontSize: typeScale.chart, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
