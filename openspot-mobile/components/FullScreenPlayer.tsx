import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  StatusBar,
  Alert,
  Animated,
  Easing,
  AppState,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { FlatList, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Track } from '../types/music';
import { MusicAPI } from '../lib/music-api';
import { useLikedSongs } from '../hooks/useLikedSongs';
import { PlaylistStorage, Playlist } from '@/lib/playlist-storage';
import { DownloadButton } from './DownloadButton';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTranslation } from 'react-i18next';
import TrackPlayer, { RepeatMode } from 'react-native-track-player';
import { OnyxThumb } from './onyx/Poster';
import {
  CountPill,
  Disc,
  DottedSlider,
  NotchedRail,
  SquareKey,
  onyxText,
} from './onyx/Controls';
import { fmtMs } from './onyx/Rows';
import { hueFor, useOnyx, space } from '@/theme/onyx';

const ROTATING_COVER_KEY = 'openspot_rotating_cover_v1';

const ANIMATION_DURATION = 500;
const SUCCESS_TOAST_DURATION = 2000;
const TABLET_BREAKPOINT = 768;

const decodeHtmlEntities = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&#x60;/g, '`')
    .replace(/&#x3D;/g, '=');
};

const formatTime = (millis: number): string => {
  const totalSeconds = Math.floor(millis / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

interface FullScreenPlayerProps {
  isOpen: boolean;
  onClose: () => void;
  track: Track | null;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  position: number;
  duration: number;
  onSeek: (value: number) => void;
  volume: number;
  onVolumeChange: (value: number) => void;
  isMuted: boolean;
  onMuteToggle: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onShuffle: () => void;
  onShare?: () => void;
  musicQueue?: any;
  onQueueToggle?: () => void;
  onPlaylistsUpdated?: () => void;
}

export function FullScreenPlayer({
  isOpen,
  onClose,
  track,
  isPlaying,
  onPlayingChange,
  position,
  duration,
  onSeek,
  volume,
  onVolumeChange,
  isMuted,
  onMuteToggle,
  onNext,
  onPrevious,
  onShuffle,
  onShare,
  musicQueue,
  onQueueToggle,
  onPlaylistsUpdated,
}: FullScreenPlayerProps) {
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isTablet = windowWidth >= TABLET_BREAKPOINT;
  const isLandscape = windowWidth > windowHeight;

  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const { isLiked, toggleLike } = useLikedSongs();
  const { t } = useTranslation();

  const insets = useSafeAreaInsets();
  const palette = useOnyx();
  const tx = onyxText(palette);
  const nextTrack = useMemo(() => {
    const list = musicQueue?.tracks as Track[] | undefined;
    if (!list?.length) return null;
    const idx = typeof musicQueue?.currentIndex === 'number' ? musicQueue.currentIndex : 0;
    return list[idx + 1] ?? null;
  }, [musicQueue?.tracks, musicQueue?.currentIndex]);

  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPosition, setSeekPosition] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [addSuccess, setAddSuccess] = useState(false);

  const [repeatMode, setRepeatMode] = useState<RepeatMode>(RepeatMode.Off);
  const [rotatingCover, setRotatingCover] = useState<boolean>(true);

  const albumScaleAnim = useRef(new Animated.Value(1)).current;
  const likeScaleAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const rotationLoop = useRef<Animated.CompositeAnimation | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error' | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startRotation = useCallback(() => {
    if (rotationLoop.current) return;

    rotationLoop.current = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 360,
        duration: 20000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    rotationLoop.current.start();
  }, [rotateAnim]);

  const stopRotation = useCallback(() => {
    rotationLoop.current?.stop();
    rotationLoop.current = null;
    rotateAnim.setValue(0);
  }, [rotateAnim]);

  useEffect(() => {
    if (!track) return;
    const loadPlaylists = async () => {
      const pls = await PlaylistStorage.getPlaylists();
      setPlaylists(pls);
      const preSel = pls
        .filter(pl => pl.trackIds.includes(track.id.toString()))
        .map(pl => pl.name);
      setSelected(preSel);
    };
    loadPlaylists();
  }, [track]);

  useEffect(() => {
    stopRotation();
    if (isPlaying && rotatingCover) {
      rotationLoop.current = null;
      startRotation();
    }
  }, [isPlaying, rotatingCover, startRotation, stopRotation]);

  useEffect(() => {
    if (isOpen) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: ANIMATION_DURATION,
        useNativeDriver: true,
      }).start();
      TrackPlayer.getRepeatMode().then(setRepeatMode).catch(() => {});
      AsyncStorage.getItem(ROTATING_COVER_KEY).then((stored) => {
        const enabled = stored !== null ? stored === 'true' : true;
        setRotatingCover(enabled);
        if (enabled && isPlaying) {
          rotationLoop.current = null;
          startRotation();
        }
      }).catch(() => {});
    } else {
      fadeAnim.setValue(0);
    }
  }, [isOpen, fadeAnim, isPlaying, startRotation, rotationLoop]);

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;

    if (isPlaying) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(albumScaleAnim, {
            toValue: 1.02,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(albumScaleAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      albumScaleAnim.stopAnimation();
      albumScaleAnim.setValue(1);
    }

    return () => {
      if (animation) animation.stop();
    };
  }, [isPlaying, albumScaleAnim]);

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const loadRotatingCover = async () => {
      try {
        const stored = await AsyncStorage.getItem(ROTATING_COVER_KEY);
        if (stored !== null) {
          setRotatingCover(stored === 'true');
        }
      } catch (error) {
        console.error('Failed to load rotating cover setting:', error);
      }
    };
    loadRotatingCover();
  }, []);

  useEffect(() => {
    if (isPlaying && rotatingCover) {
      startRotation();
    } else {
      stopRotation();
    }
  }, [isPlaying, rotatingCover, startRotation, stopRotation]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active' && isPlaying && rotatingCover) {
        rotationLoop.current = null;
        startRotation();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [isPlaying, rotatingCover, startRotation]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  const handleClose = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
  }, [onClose]);

  const handlePlayPause = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPlayingChange(!isPlaying);
  }, [isPlaying, onPlayingChange]);

  const handlePrevious = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPrevious();
  }, [onPrevious]);

  const handleNext = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onNext();
  }, [onNext]);

  const handleLike = useCallback(() => {
    if (!track) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    Animated.sequence([
      Animated.timing(likeScaleAnim, {
        toValue: 1.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(likeScaleAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();

    toggleLike(track);
  }, [track, toggleLike, likeScaleAnim]);

  const handleShufflePress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onShuffle();
  }, [onShuffle]);

  const handleQueueToggle = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onQueueToggle?.();
  }, [onQueueToggle]);

  const handleArtistPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
    router.push({
      pathname: '/search',
      params: { q: track?.artist ?? '', type: 'artist' }
    });
  }, [router, track?.artist, onClose]);

  const handleSliderStart = useCallback(() => {
    setIsSeeking(true);
    setSeekPosition(position);
  }, [position]);

  const handleSliderChange = useCallback((value: number) => {
    setSeekPosition(value);
  }, []);

  const handleSliderComplete = useCallback((value: number) => {
    onSeek(value);
    setIsSeeking(false);
  }, [onSeek]);

  const handleRepeatToggle = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newMode =
      repeatMode === RepeatMode.Off
        ? RepeatMode.Track
        : repeatMode === RepeatMode.Track
          ? RepeatMode.Queue
          : RepeatMode.Off;

    try {
      await TrackPlayer.setRepeatMode(newMode);
      setRepeatMode(newMode);
    } catch (_e) {
      console.debug('TrackPlayer not ready, repeat mode change ignored', _e);
    }
  }, [repeatMode]);

  const getRepeatIcon = useCallback(() => {
    return repeatMode !== RepeatMode.Off ? 'repeat' : 'repeat-outline';
  }, [repeatMode]);

  const toggleSelect = useCallback((name: string) => {
    setSelected(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
    );
  }, []);

  const handleAddToPlaylist = useCallback(async () => {
    if (!track) return;
    setAdding(true);
    try {
      await PlaylistStorage.addTrackToPlaylists(track, selected);

      const toRemove = playlists.filter(
        pl => !selected.includes(pl.name) && pl.trackIds.includes(track.id.toString())
      );

      for (const pl of toRemove) {
        await PlaylistStorage.removeTrackFromPlaylist(track.id.toString(), pl.name);
      }

      setAddSuccess(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      successTimeoutRef.current = setTimeout(() => {
        setAddSuccess(false);
        setShowAddModal(false);
      }, SUCCESS_TOAST_DURATION);

      onPlaylistsUpdated?.();

      const updated = await PlaylistStorage.getPlaylists();
      setPlaylists(updated);
      const newSelected = updated
        .filter(pl => pl.trackIds.includes(track.id.toString()))
        .map(pl => pl.name);
      setSelected(newSelected);
    } catch (_e) {
      Alert.alert(t('components.error'), t('components.playlist_update_failed'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      console.error(_e);
    } finally {
      setAdding(false);
    }
  }, [track, selected, playlists, onPlaylistsUpdated, t]);

  const openPlaylistModal = useCallback(async () => {
    if (!track) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const pls = await PlaylistStorage.getPlaylists();
    setPlaylists(pls);
    const preSel = pls
      .filter(pl => pl.trackIds.includes(track.id.toString()))
      .map(pl => pl.name);
    setSelected(preSel);
    setShowAddModal(true);
  }, [track]);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToastMessage(message);
    setToastType(type);

    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      setToastType(null);
    }, SUCCESS_TOAST_DURATION);
  }, []);

  if (!track) return null;

  const displayedPosition = isSeeking ? seekPosition : position;
  const progress = duration > 0 ? Math.min(1, displayedPosition / duration) : 0;
  const hue = hueFor(track.id);
  const coverUri = (track as any).offlineThumbUri || track.images?.large;
  const stageW = Math.min(windowWidth - 32, isTablet ? 520 : windowWidth - 32);
  const stageH = Math.round((stageW * 9) / 16);

  const availablePlaylists = playlists.filter(p => p.name !== 'offline');
  const hasPlaylists = availablePlaylists.length > 0;
  const hasSelection = selected.length > 0;

  const stageLabel = `${fmtMs(displayedPosition)} / ${fmtMs(duration)}`;
  const capLine = [
    decodeHtmlEntities(track.artist),
    track.albumTitle ? decodeHtmlEntities(track.albumTitle) : null,
    MusicAPI.getQualityBadge(track) ?? null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={[styles.container, { backgroundColor: palette.page }]}>
          <StatusBar barStyle={palette.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

          {toastMessage ? (
            <View style={[styles.toast, { backgroundColor: palette.sheet, borderColor: palette.hairline }]}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: toastType === 'success' ? palette.accent : palette.key, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                <Ionicons name={toastType === 'success' ? 'checkmark' : 'alert'} size={11} color={toastType === 'success' ? palette.onAccent : palette.ink} />
              </View>
              <Text style={[styles.toastText, { color: palette.ink }]} numberOfLines={2}>{toastMessage}</Text>
            </View>
          ) : null}

          <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
            <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
              {/* 居中头：38 圆盘 × 2 + 18/800 标题 + 12/500 摘要 */}
              <View style={styles.header}>
                <TouchableOpacity onPress={handleClose} accessibilityRole="button" accessibilityLabel="close" style={[styles.headerDisc, { backgroundColor: palette.key }]}>
                  <Ionicons name="chevron-down" size={16} color={palette.ink} />
                </TouchableOpacity>
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }} numberOfLines={1}>
                    Now playing
                  </Text>
                  <Text style={[styles.headerSummary, { color: palette.ink3 }]} numberOfLines={1}>
                    {musicQueue?.tracks?.length ? `${musicQueue.currentIndex + 1} of ${musicQueue.tracks.length}` : capLine}
                  </Text>
                </View>
                <TouchableOpacity onPress={handleClose} accessibilityRole="button" accessibilityLabel="more" style={[styles.headerDisc, { backgroundColor: palette.key }]}>
                  <Ionicons name="ellipsis-horizontal" size={16} color={palette.ink} />
                </TouchableOpacity>
              </View>

              <ScrollView
                contentContainerStyle={{ paddingBottom: 40 + (musicQueue?.tracks?.length ? 96 : 0) }}
                showsVerticalScrollIndicator={false}
              >
                {/* Stage：屏幕宽 − 16，16:9，24 圆角；右上 38 黑 42% 键；左下是实时位置 */}
                <View style={{ alignItems: 'center', marginTop: 8 }}>
                  <View style={{ width: stageW, height: stageH }}>
                    <OnyxThumb uri={coverUri} seed={track.id} hue={hue} width={stageW} height={stageH} r={24} />
                    <TouchableOpacity
                      onPress={openPlaylistModal}
                      accessibilityRole="button"
                      accessibilityLabel="add to playlist"
                      style={styles.stageKey}
                    >
                      <Ionicons name="add" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                    <View style={styles.stageChip}>
                      <Text style={styles.stageChipText}>{stageLabel}</Text>
                    </View>
                  </View>

                  {/* 居中 26/800 标题 + 大写副标 */}
                  <Text style={[styles.stageTitle, { color: palette.ink }]} numberOfLines={2}>
                    {decodeHtmlEntities(track.title)}
                  </Text>
                  <TouchableOpacity onPress={handleArtistPress} accessibilityRole="button" accessibilityLabel="artist">
                    <Text style={[styles.stageCaps, { color: palette.ink3 }]} numberOfLines={1}>
                      {capLine}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 缺刻进度条：按队列切成 6 段，已过白、当前段半白；可拖动 */}
                <View style={{ paddingHorizontal: space.margin, marginTop: 18 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 }}>
                    <Text style={styles.railCaption}>{fmtMs(displayedPosition)}</Text>
                    <Text style={styles.railCaption}>{fmtMs(duration)}</Text>
                  </View>
                  <NotchedRail
                    palette={palette}
                    progress={progress}
                    parts={6}
                    height={4}
                    gap={4}
                    onSeek={(r) => {
                      handleSliderStart();
                      setSeekPosition(Math.round(r * duration));
                      handleSliderComplete(Math.round(r * duration));
                    }}
                  />
                </View>

                {/* 段落导航：« » + 当前段名 + 「第 x 段 · 共 y 段」 */}
                <View style={styles.partNav}>
                  <TouchableOpacity onPress={handlePrevious} style={styles.partNavBtn} accessibilityRole="button" accessibilityLabel="previous">
                    <Ionicons name="chevron-back" size={17} color={palette.ink} />
                    <Text style={styles.partNavCaps}>prev</Text>
                  </TouchableOpacity>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={{ color: palette.ink, fontSize: 19, fontWeight: '800' }} numberOfLines={1}>
                      {decodeHtmlEntities(track.title)}
                    </Text>
                    <Text style={[styles.partNavMeta, { color: palette.ink2 }]} numberOfLines={1}>
                      Track {musicQueue?.tracks?.length ? musicQueue.currentIndex + 1 : 1} of {musicQueue?.tracks?.length || 1} · {fmtMs(duration)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={handleNext} style={styles.partNavBtn} accessibilityRole="button" accessibilityLabel="next">
                    <Ionicons name="chevron-forward" size={17} color={palette.ink} />
                    <Text style={styles.partNavCaps}>next</Text>
                  </TouchableOpacity>
                </View>

                {/* 点阵滑块（音量）+ 方形键行 */}
                <View style={styles.deviceRow}>
                  <DottedSlider
                    palette={palette}
                    value={isMuted ? 0 : volume}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={onVolumeChange}
                    format={(v) => `${Math.round(v * 100)}`}
                    leftIcon="volume-mute"
                    rightIcon="volume-high"
                    style={{ flex: 1, marginRight: 8 }}
                  />
                  <SquareKey palette={palette} icon={isMuted ? 'volume-mute' : 'volume-low'} onPress={onMuteToggle} accessibilityLabel="mute" />
                  <SquareKey
                    palette={palette}
                    icon={getRepeatIcon() as keyof typeof Ionicons.glyphMap}
                    onPress={handleRepeatToggle}
                    active={repeatMode !== RepeatMode.Off}
                    accessibilityLabel="repeat"
                    style={{ marginLeft: 8 }}
                  />
                  <SquareKey
                    palette={palette}
                    icon={isLiked(track.id) ? 'heart' : 'heart-outline'}
                    onPress={handleLike}
                    active={isLiked(track.id)}
                    accessibilityLabel="like"
                    style={{ marginLeft: 8 }}
                  />
                  <SquareKey palette={palette} icon="download-outline" onPress={onShare} accessibilityLabel="download" style={{ marginLeft: 8 }} />
                </View>

                {/* 圆盘三件套：58 炭灰 / 88 白 / 58 炭灰 */}
                <View style={styles.discRow}>
                  <Disc palette={palette} icon="play-skip-back" size={58} iconSize={20} onPress={handlePrevious} accessibilityLabel="previous" />
                  <Disc
                    palette={palette}
                    variant="accent"
                    icon={isPlaying ? 'pause' : 'play'}
                    size={88}
                    iconSize={30}
                    onPress={handlePlayPause}
                    accessibilityLabel={isPlaying ? 'pause' : 'play'}
                    style={{ marginHorizontal: 34 }}
                  />
                  <Disc palette={palette} icon="play-skip-forward" size={58} iconSize={20} onPress={handleNext} accessibilityLabel="next" />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 14 }}>
                  <TouchableOpacity onPress={handleShufflePress} accessibilityRole="button" accessibilityLabel="shuffle" style={styles.quietAction}>
                    <Ionicons name="shuffle" size={15} color={musicQueue?.isShuffled ? palette.ink : palette.ink3} />
                    <Text style={[styles.quietActionText, { color: musicQueue?.isShuffled ? palette.ink : palette.ink3 }]}>Shuffle</Text>
                  </TouchableOpacity>
                  <View style={{ width: 1, height: 14, backgroundColor: palette.hairline, marginHorizontal: 14 }} />
                  <TouchableOpacity onPress={handleQueueToggle} accessibilityRole="button" accessibilityLabel="queue" style={styles.quietAction}>
                    <Ionicons name="list" size={15} color={palette.ink3} />
                    <Text style={[styles.quietActionText, { color: palette.ink3 }]}>Queue</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>

              {/* 底部抽屉：队列里下一个 */}
              {musicQueue?.tracks?.length ? (
                <View style={[styles.drawer, { backgroundColor: palette.sheet }]}>
                  <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: palette.lift, alignSelf: 'center', marginBottom: 9 }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingHorizontal: 4 }}>
                    <Ionicons name="lock-closed" size={13} color={palette.ink3} />
                    <Text style={{ flex: 1, textAlign: 'center', color: palette.ink, fontSize: 15, fontWeight: '800' }}>Queue</Text>
                    <TouchableOpacity onPress={handleQueueToggle} hitSlop={10} accessibilityRole="button" accessibilityLabel="open queue">
                      <Ionicons name="chevron-expand-outline" size={15} color={palette.ink3} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={handleQueueToggle} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
                    <OnyxThumb
                      uri={nextTrack ? MusicAPI.getOptimalImage(nextTrack.images) : undefined}
                      seed={nextTrack?.id ?? 'next'}
                      width={96}
                      height={54}
                      r={10}
                    />
                    <View style={{ flex: 1, marginLeft: space.inset }}>
                      <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>
                        {nextTrack ? decodeHtmlEntities(nextTrack.title) : 'Nothing queued'}
                      </Text>
                      <Text style={{ color: palette.ink3, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', marginTop: 3 }} numberOfLines={1}>
                        {nextTrack ? decodeHtmlEntities(nextTrack.artist) : 'Add something next'}
                      </Text>
                    </View>
                    <CountPill palette={palette} label={`+${Math.max(0, (musicQueue.tracks.length || 1) - (musicQueue.currentIndex + 2))}`} />
                  </TouchableOpacity>
                </View>
              ) : null}
            </Animated.View>
          </View>

          {/* Add-to-playlist：黑 62% 遮罩 + 30 圆角 sheet */}
          <Modal visible={showAddModal} transparent animationType="fade" onRequestClose={() => setShowAddModal(false)}>
            <View style={styles.modalOverlay}>
              <View style={[styles.sheet, { backgroundColor: palette.sheet }]}>
                <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: palette.lift, alignSelf: 'center', marginBottom: 14 }} />
                <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 14, textAlign: 'center' }}>
                  {t('components.add_to_playlist') || 'Add to playlist'}
                </Text>
                {hasPlaylists ? (
                  <FlatList
                    data={availablePlaylists}
                    keyExtractor={(item) => item.name}
                    style={{ width: '100%', maxHeight: 300 }}
                    renderItem={({ item }) => {
                      const active = selected.includes(item.name);
                      return (
                        <TouchableOpacity
                          onPress={() => toggleSelect(item.name)}
                          accessibilityRole="button"
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            height: 50,
                            paddingHorizontal: space.inset,
                            borderRadius: 16,
                            backgroundColor: active ? palette.key : palette.transparent,
                            marginBottom: 2,
                          }}
                        >
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 14,
                              backgroundColor: active ? palette.accent : palette.sheet,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {active ? (
                              <Ionicons name="checkmark" size={11} color={palette.onAccent} />
                            ) : (
                              <Ionicons name="add" size={12} color={palette.ink3} />
                            )}
                          </View>
                          <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700', marginLeft: space.l, flex: 1 }} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={{ color: palette.ink3, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                            {item.trackIds.length}
                          </Text>
                        </TouchableOpacity>
                      );
                    }}
                  />
                ) : (
                  <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                    <Ionicons name="albums-outline" size={40} color={palette.ink3} />
                    <Text style={{ color: palette.ink3, fontSize: 13, textAlign: 'center', marginTop: 12 }}>
                      {t('components.no_playlists_yet') || 'Create a playlist in Library first'}
                    </Text>
                  </View>
                )}
                <TouchableOpacity
                  onPress={handleAddToPlaylist}
                  disabled={!hasSelection || adding}
                  activeOpacity={0.86}
                  style={{
                    height: 46,
                    borderRadius: 999,
                    marginTop: 16,
                    backgroundColor: palette.accent,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !hasSelection || adding ? 0.4 : 1,
                  }}
                >
                  <Text style={{ color: palette.onAccent, fontSize: 15.5, fontWeight: '800' }}>
                    {adding ? (t('components.updating') || 'Updating…') : (t('components.update') || 'Update')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowAddModal(false)} style={{ alignItems: 'center', paddingVertical: 12 }}>
                  <Text style={{ color: palette.ink2, fontSize: 15 }}>{t('components.cancel') || 'Cancel'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.s,
    paddingBottom: space.m,
  },
  headerDisc: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSummary: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  stageKey: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageChip: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.48)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stageChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stageTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: space.l,
  },
  stageCaps: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: space.l,
  },
  railCaption: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#77767B',
    fontVariant: ['tabular-nums'],
  },
  partNav: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.margin,
    marginTop: 14,
  },
  partNavBtn: { alignItems: 'center', width: 44 },
  partNavCaps: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#77767B',
    marginTop: 2,
  },
  partNavMeta: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.margin,
    marginTop: 20,
  },
  discRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  quietAction: { flexDirection: 'row', alignItems: 'center' },
  quietActionText: { fontSize: 12.5, fontWeight: '600', marginLeft: 5 },
  drawer: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 9,
    paddingBottom: 12,
    paddingHorizontal: space.s,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  sheet: {
    width: '100%',
    maxHeight: '80%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: space.xxl,
    paddingBottom: 34,
  },
  toast: {
    position: 'absolute',
    top: 54,
    left: space.margin,
    right: space.margin,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingVertical: space.inset,
    borderRadius: 19,
    borderWidth: 1,
    zIndex: 1000,
  },
  toastText: { fontSize: 14, fontWeight: '600', flex: 1 },
});