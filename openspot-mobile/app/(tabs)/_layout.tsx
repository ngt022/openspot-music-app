import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Tabs, usePathname } from 'expo-router';
import { Player } from '@/components/Player';
import { QueueDisplay } from '@/components/QueueDisplay';
import { useMusicQueue } from '@/hooks/useMusicQueue';
import { PlayLog } from '@/lib/play-log';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { OnyxTabBar } from '@/components/onyx/TabCapsule';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Track } from '@/types/music';
import { View, Modal, Text, TouchableOpacity, StyleSheet, Linking, ScrollView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MusicAPI } from '@/lib/music-api';
import { MusicPlayerContext } from '@/lib/player-context';
import { useTranslation } from 'react-i18next';
import { useConnectivity } from '@/hooks/useConnectivity';
import { OfflineBanner } from '@/components/OfflineBanner';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useApiStatus } from '@/hooks/useApiStatus';
import { useToast } from '@/hooks/useToast';
import { useOnyx, radius, space } from '@/theme/onyx';

interface PlatformUpdateConfig {
  latest_version: string;
  min_supported_version: string;
  force_update: boolean;
  changelog: Record<string, string[]>;
  release_url: string;
}

interface UpdateConfig {
  android: PlatformUpdateConfig;
  ios: PlatformUpdateConfig;
}

const UPDATE_CONFIG_URL = 'https://raw.githubusercontent.com/BlackHatDevX/openspot-config/refs/heads/main/update-mobile.json';

export { MusicPlayerContext } from '@/lib/player-context';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const musicQueue = useMusicQueue();
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const pendingPlayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isOffline } = useConnectivity();
  const pathname = usePathname();
  const { isProviderDisabled } = useApiStatus();
  const { toastMessage, toastType, showToast } = useToast();

  const isIOS = Platform.OS === 'ios';
  const onyx = useOnyx();
  const tabTheme = useMemo(
    () => ({
      background: onyx.sheet,
      border: onyx.key,
      active: onyx.ink,
      inactive: onyx.ink3,
      safeArea: onyx.page,
    }),
    [onyx]
  );

  const [updateConfig, setUpdateConfig] = useState<UpdateConfig | null>(null);
  const [showForceUpdate, setShowForceUpdate] = useState(false);
  const currentVersion = Constants.expoConfig?.version ?? '3.1.5';

  const compareVersions = (v1: string, v2: string): number => {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);
    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const a = parts1[i] || 0;
      const b = parts2[i] || 0;
      if (a > b) return 1;
      if (a < b) return -1;
    }
    return 0;
  };

  const platformUpdateConfig = updateConfig
    ? (Platform.OS === 'ios' ? updateConfig.ios : updateConfig.android)
    : null;

  useEffect(() => {
    const checkUpdateOnStart = async () => {
      try {
        const res = await fetch(UPDATE_CONFIG_URL);
        const data: UpdateConfig = await res.json();
        setUpdateConfig(data);

        const platformConfig = Platform.OS === 'ios' ? data.ios : data.android;

        const isSupported = compareVersions(currentVersion, platformConfig.min_supported_version) >= 0;
        const hasUpdate = compareVersions(platformConfig.latest_version, currentVersion) > 0;

        if (!isSupported || (platformConfig.force_update && hasUpdate)) {
          setShowForceUpdate(true);
        }
      } catch (error) {
        console.error('Auto update check failed:', error);
      }
    };
    void checkUpdateOnStart();
  }, [currentVersion]);

  const pendingAutoPlayRef = useRef(false);

  const setPendingAutoPlay = () => {
    pendingAutoPlayRef.current = true;
  };

  const currentTrack = useMemo(
    () => musicQueue.tracks[musicQueue.currentIndex] ?? null,
    [musicQueue.tracks, musicQueue.currentIndex]
  );

  const handleTrackSelect = (track: Track, trackList?: Track[], startIndex?: number) => {
    const trackProvider = track.provider || 'saavn';
    if (isProviderDisabled(trackProvider as 'saavn' | 'ytmusic')) {
      showToast('Currently API is down. Please use Saavn.', 'error');
      return;
    }

    if (pendingPlayTimeoutRef.current) {
      clearTimeout(pendingPlayTimeoutRef.current);
      pendingPlayTimeoutRef.current = null;
    }

    const isSameTrack = currentTrack?.id === track.id;
    const isSameQueue = trackList
      ? trackList.length === musicQueue.tracks.length &&
        trackList[startIndex ?? 0]?.id === track.id &&
        musicQueue.currentIndex === (startIndex ?? 0)
      : true;

    if (isSameTrack && isSameQueue) {
      pendingAutoPlayRef.current = !isPlaying;
      setIsPlaying(prev => !prev);
      return;
    }


    setIsPlaying(false);

    pendingAutoPlayRef.current = true;

    if (trackList && startIndex !== undefined) {
      musicQueue.setQueueTracks(trackList, startIndex);
    } else {
      musicQueue.setQueueTracks([track], 0);
    }

    void MusicAPI.addToRecentlyPlayed(track);
    void PlayLog.record(track.id);
    setIsPlaying(true);
  };

  const handleQueueTrackSelect = (track: Track, index: number) => {
    const trackProvider = track.provider || 'saavn';
    if (isProviderDisabled(trackProvider as 'saavn' | 'ytmusic')) {
      showToast('Currently API is down. Please use Saavn.', 'error');
      return;
    }

    const isSameTrack = currentTrack?.id === track.id;
    if (isSameTrack) {
      setIsPlaying(prev => !prev);
      return;
    }
    setIsPlaying(false);
    pendingAutoPlayRef.current = true;
    musicQueue.setCurrentIndex(index);
    setIsPlaying(true);
  };

  const handlePlayingStateChange = (playing: boolean) => {
    setIsPlaying(playing);
  };

  const toggleQueue = () => {
    setIsQueueOpen(prev => !prev);
  };

  const closeQueue = () => {
    setIsQueueOpen(false);
  };

  return (
    <MusicPlayerContext.Provider
      value={{
        musicQueue,
        isPlaying,
        currentTrack,
        handleTrackSelect,
        handleQueueTrackSelect,
        handlePlayingStateChange,
        toggleQueue,
        setPendingAutoPlay,
      }}
    >
      <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: tabTheme.safeArea }}>
        <View style={{ flex: 1, position: 'relative' }}>
          {isOffline && !pathname?.includes('/downloads') && <OfflineBanner />}
          <Tabs
            tabBar={(props) => <OnyxTabBar {...props} />}
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: onyx.page },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: t('tabs.home'),
                tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
              }}
            />
            <Tabs.Screen
              name="search"
              options={{
                title: t('tabs.search'),
                tabBarIcon: ({ color }) => <IconSymbol size={28} name="magnifyingglass" color={color} />,
              }}
            />
            <Tabs.Screen
              name="library"
              options={{
                title: t('tabs.library'),
                tabBarIcon: ({ color }) => <IconSymbol size={28} name="books.vertical.fill" color={color} />,
              }}
            />
            <Tabs.Screen
              name="downloads"
              options={{
                title: t('tabs.downloads'),
                tabBarIcon: ({ color }) => <IconSymbol size={28} name="arrow.down.circle.fill" color={color} />,
              }}
            />
            <Tabs.Screen
              name="settings"
              options={{
                title: t('settings.settings'),
                tabBarIcon: ({ color }) => <IconSymbol size={28} name="gearshape.fill" color={color} />,
              }}
            />
            <Tabs.Screen
              name="media/[type]/[id]"
              options={{ href: null }}
            />
          </Tabs>

          {isQueueOpen && (
            <QueueDisplay
              isOpen={isQueueOpen}
              onClose={closeQueue}
              musicQueue={musicQueue}
              onTrackSelect={handleQueueTrackSelect}
              currentTrack={currentTrack}
            />
          )}

          {currentTrack && (
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: Math.max(insets.top, 8) - 4,
                zIndex: 100,
              }}
            >
              <Player
                track={currentTrack}
                isPlaying={isPlaying}
                onPlayingChange={handlePlayingStateChange}
                musicQueue={musicQueue}
                onQueueToggle={toggleQueue}
                pendingAutoPlayRef={pendingAutoPlayRef}
                showToast={showToast}
              />
            </View>
          )}
        </View>

        {/* Force Update Modal：Onyx sheet 面板，30pt 上圆角，压在黑 50% 遮罩上 */}
        <Modal visible={showForceUpdate} transparent animationType="fade">
          <View style={[styles.forceUpdateOverlay, { backgroundColor: 'rgba(0,0,0,0.62)' }]}>
            <View style={[styles.forceUpdateCard, { backgroundColor: onyx.sheet }]}>
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: onyx.key,
                  alignItems: 'center',
                  justifyContent: 'center',
                  alignSelf: 'center',
                  marginBottom: 14,
                }}
              >
                <Ionicons name="arrow-up" size={18} color={onyx.ink} />
              </View>
              <Text
                style={{
                  color: onyx.ink,
                  fontSize: 22,
                  fontWeight: '800',
                  letterSpacing: -0.3,
                  marginBottom: 6,
                  textAlign: 'center',
                }}
              >
                {platformUpdateConfig && compareVersions(currentVersion, platformUpdateConfig.min_supported_version) < 0
                  ? 'Update Required'
                  : 'Update Available'}
              </Text>
              <Text
                style={{
                  color: onyx.ink2,
                  fontSize: 13,
                  lineHeight: 18,
                  textAlign: 'center',
                  marginBottom: 16,
                }}
              >
                {platformUpdateConfig && compareVersions(currentVersion, platformUpdateConfig.min_supported_version) < 0
                  ? `Your version (v${currentVersion}) is no longer supported. Minimum required: v${platformUpdateConfig.min_supported_version}`
                  : `A new version (v${platformUpdateConfig?.latest_version}) is available. Please update to continue.`}
              </Text>
              {platformUpdateConfig?.changelog && platformUpdateConfig.changelog[platformUpdateConfig.latest_version] && (
                <ScrollView
                  style={[
                    styles.changelogBox,
                    { backgroundColor: onyx.page, borderColor: onyx.hairline, borderWidth: 1 },
                  ]}
                >
                  <Text
                    style={{
                      color: onyx.ink3,
                      fontSize: 10.5,
                      fontWeight: '700',
                      letterSpacing: 0.7,
                      textTransform: 'uppercase',
                      marginBottom: 8,
                    }}
                  >
                    What&apos;s new
                  </Text>
                  {platformUpdateConfig.changelog[platformUpdateConfig.latest_version].map((item, idx) => (
                    <Text key={idx} style={{ color: onyx.ink2, fontSize: 13, lineHeight: 18, marginBottom: 4 }}>
                      • {item}
                    </Text>
                  ))}
                </ScrollView>
              )}
              <TouchableOpacity
                style={[styles.updateButton, { backgroundColor: onyx.accent }]}
                onPress={() => Linking.openURL(platformUpdateConfig?.release_url || 'https://github.com/BlackHatDevX/openspot-music-app/releases')}
              >
                <Text style={[styles.updateButtonText, { color: onyx.onAccent }]}>Update Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {toastMessage && (
          <View
            style={[
              styles.toastContainer,
              { backgroundColor: onyx.sheet, borderColor: onyx.hairline, borderWidth: 1 },
            ]}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: toastType === 'error' ? onyx.key : onyx.accent,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 10,
              }}
            >
              <Ionicons
                name={toastType === 'error' ? 'alert' : 'checkmark'}
                size={11}
                color={toastType === 'error' ? onyx.ink : onyx.onAccent}
              />
            </View>
            <Text style={[styles.toastText, { color: onyx.ink }]}>{toastMessage}</Text>
          </View>
        )}
      </SafeAreaView>
    </MusicPlayerContext.Provider>
  );
}

const styles = StyleSheet.create({
  forceUpdateOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.margin,
  },
  forceUpdateCard: {
    width: '90%',
    maxHeight: '76%',
    borderRadius: radius.card,
    padding: space.xxl,
  },
  changelogBox: {
    width: '100%',
    maxHeight: 150,
    borderRadius: radius.row,
    padding: space.inset,
    marginBottom: space.xl,
  },
  updateButton: {
    width: '100%',
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  updateButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  toastContainer: {
    position: 'absolute',
    top: 56,
    left: space.margin,
    right: space.margin,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingVertical: space.inset,
    borderRadius: radius.row,
    zIndex: 100,
  },
  toastIcon: {
    marginRight: space.m,
  },
  toastText: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
});