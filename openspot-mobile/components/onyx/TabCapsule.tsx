import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnyx } from '@/theme/onyx';

/**
 * Onyx Chapters · Tab Capsule
 * 浮起的 sheet 胶囊，6pt 内边距，槽 64×44；选中槽换成 lift 胶囊 + 白图标。
 * 胶囊底下压一道 144pt 的渐隐，行不能从胶囊旁边或下面透出来。
 */

const TABS: { name: string; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'search', icon: 'search', label: 'Search' },
  { name: 'library', icon: 'albums', label: 'Library' },
  { name: 'downloads', icon: 'arrow-down-circle', label: 'Downloads' },
  { name: 'settings', icon: 'settings-sharp', label: 'Settings' },
];

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = TABS.reduce(
  (acc, t) => ({ ...acc, [t.name]: t.icon }),
  {}
);

export function OnyxTabBar({ state, navigation }: BottomTabBarProps) {
  const p = useOnyx();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 14) + 12;

  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[`${p.page}00`, `${p.page}CC`, p.page]}
        locations={[0, 0.55, 1]}
        style={[styles.fade, { height: 144 + insets.bottom, bottom: 0 }]}
      />
      <View
        pointerEvents="box-none"
        style={[styles.host, { bottom }]}
      >
        <View
          style={[
            styles.capsule,
            { backgroundColor: p.sheet, borderColor: p.hairline },
          ]}
        >
          {state.routes
            .filter((r) => !!ICONS[r.name])
            .map((route) => {
              const index = state.routes.findIndex((r) => r.key === route.key);
              const focused = state.index === index;
              const onPress = () => {
                if (Platform.OS === 'ios') {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name as never);
                }
              };
              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={route.name}
                  style={({ pressed }) => [
                    styles.slot,
                    focused && { backgroundColor: p.lift },
                    pressed && !focused && { opacity: 0.6 },
                  ]}
                >
                  <Ionicons name={ICONS[route.name]} size={18} color={focused ? p.ink : p.ink3} />
                </Pressable>
              );
            })}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  capsule: {
    flexDirection: 'row',
    padding: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  slot: {
    width: 64,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
