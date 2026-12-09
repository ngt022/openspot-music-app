import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  Animated,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import TrackPlayer, { Capability, Event, State, useProgress } from 'react-native-track-player';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';

import { Track } from '../types/music';
import { MusicAPI } from '../lib/music-api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FullScreenPlayer } from './FullScreenPlayer';
import { useLikedSongs } from '../hooks/useLikedSongs';
import { useColorScheme } from '../hooks/useColorScheme';
import { useTranslation } from 'react-i18next';
import { OnyxThumb } from './onyx/Poster';
import { Disc, NotchedRail, onyxText } from './onyx/Controls';
import { fmtMs } from './onyx/Rows';
import { useOnyx, space } from '@/theme/onyx';

interface PlayerProps {
  track: Track | null;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  musicQueue: any;
  onQueueToggle: () => void;
  pendingAutoPlayRef?: React.MutableRefObject<boolean>;
  showToast?: (message: string, type: 'success' | 'error') => void;
}

export function Player({
  track,
  isPlaying,
  onPlayingChange,
  musicQueue,
  onQueueToggle,
  pendingAutoPlayRef: externalPendingAutoPlayRef,
  showToast,
}: PlayerProps) {
  const { width: windowWidth } = useWindowDimensions();
  const playerReadyRef = useRef(false);
  const [playerReady, setPlayerReady] = useState(false);
  const internalPendingAutoPlayRef = useRef(false);
  const pendingAutoPlayRef = externalPendingAutoPlayRef || internalPendingAutoPlayRef;
  const lastQueueSignatureRef = useRef<string | null>(null);
  const lastTrackIdRef = useRef<string | number | null>(null);
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const palette = useOnyx();
  const tx = onyxText(palette);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullScreenOpen, setIsFullScreenOpen] = useState(false);
  const [isSeeking] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'downloading' | 'success' | 'error'>('idle');
  const [downloadError, setDownloadError] = useState<string>('');
  const [shareMode, setShareMode] = useState(false);

  const { isLiked, toggleLike } = useLikedSongs();
  const { t } = useTranslation();
  const rotationValue = useRef(new Animated.Value(0)).current;
  const rotationAnimationRef = useRef<Animated.CompositeAnimation | null>(null);
  const isMountedRef = useRef(true);
  const downloadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTrackIdRef = useRef<string | number | null>(null);
  const queueBuildAbortRef = useRef<AbortController | null>(null);
  const queueBuildGenRef = useRef(0);
  const queueBuildDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const isInternalChangeRef = useRef(false);
  const internalChangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNextCallRef = useRef(0);

  const suppressInternalChanges = useCallback((duration: number = 800) => {
    isInternalChangeRef.current = true;
    if (internalChangeTimerRef.current) {
      clearTimeout(internalChangeTimerRef.current);
    }
    internalChangeTimerRef.current = setTimeout(() => {
      isInternalChangeRef.current = false;
      internalChangeTimerRef.current = null;
    }, duration);
  }, []);

  const { position: tpPosition, duration: tpDuration } = useProgress(250);

  
  useEffect(() => {
    const setupPlayer = async () => {
      try {
        if (!playerReadyRef.current) {
          try {
            await TrackPlayer.setupPlayer();
          } catch (setupError: any) {
            if (!setupError?.message?.includes('already been initialized')) {
              throw setupError;
            }
          }
          
          await TrackPlayer.reset();
          await TrackPlayer.updateOptions({
            capabilities: [
              Capability.Play,
              Capability.Pause,
              Capability.SkipToNext,
              Capability.SkipToPrevious,
              Capability.SeekTo,
              Capability.Stop,
            ],
            compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext],
          });
          await TrackPlayer.setVolume(volume);
          playerReadyRef.current = true;
          if (isMountedRef.current) {
            setPlayerReady(true);
          }
        }
      } catch (error) {
        console.error('Failed to setup TrackPlayer:', error);
      }
    };

    setupPlayer();

    return () => {
      isMountedRef.current = false;
      currentTrackIdRef.current = null;
      if (downloadTimeoutRef.current) {
        clearTimeout(downloadTimeoutRef.current);
      }
      if (downloadAbortRef.current) {
        downloadAbortRef.current.abort();
      }
      if (queueBuildAbortRef.current) {
        queueBuildAbortRef.current.abort();
      }
      if (queueBuildDebounceRef.current) {
        clearTimeout(queueBuildDebounceRef.current);
      }
      stopRotation();
      TrackPlayer.stop().catch(() => {});
      TrackPlayer.reset().catch(() => {});
    };
  }, []);

  
  useEffect(() => {
    TrackPlayer.setVolume(volume).catch(() => {});
  }, [volume]);

  
  useEffect(() => {
    if (!isSeeking) {
      setPosition(tpPosition * 1000);
    }
    setDuration(prev => {
      const next = tpDuration * 1000;
      return prev !== next ? next : prev;
    });
  }, [tpPosition, tpDuration, isSeeking]);

  
  useEffect(() => {
    if (!playerReady) return;
    suppressInternalChanges(800);
    if (isPlaying) {
      pendingAutoPlayRef.current = true;
      TrackPlayer.play().catch(() => {});
    } else {
      TrackPlayer.pause().catch(() => {});
    }
    return () => {
      if (internalChangeTimerRef.current) {
        clearTimeout(internalChangeTimerRef.current);
        internalChangeTimerRef.current = null;
      }
    };
  }, [isPlaying, playerReady, pendingAutoPlayRef, suppressInternalChanges]);

  
  const startRotation = useCallback(() => {
    if (rotationAnimationRef.current) {
      rotationAnimationRef.current.stop();
    }
    rotationAnimationRef.current = Animated.loop(
      Animated.timing(rotationValue, {
        toValue: 1,
        duration: 10000,
        useNativeDriver: true,
      }),
      { iterations: -1 }
    );
    rotationAnimationRef.current.start();
  }, [rotationValue]);

  const stopRotation = useCallback(() => {
    if (rotationAnimationRef.current) {
      rotationAnimationRef.current.stop();
      rotationAnimationRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isPlaying) {
      startRotation();
    } else {
      stopRotation();
    }
    return () => stopRotation();
  }, [isPlaying, startRotation]);

  
  const resolveTrackUrl = async (t: Track): Promise<string> => {
    try {
      const offlineData = await AsyncStorage.getItem(`offline_${t.id}`);
      if (offlineData) {
        const { fileUri } = JSON.parse(offlineData);
        if (fileUri) {
          const info = await FileSystem.getInfoAsync(fileUri);
          if (info.exists) return fileUri;
        }
      }
    } catch {}
    return MusicAPI.getStreamUrl(t.id.toString(), t);
  };

  
  const musicQueueRef = useRef(musicQueue);
  useEffect(() => {
    musicQueueRef.current = musicQueue;
  }, [musicQueue]);

  const handleNext = useCallback(() => {
    if (Date.now() - lastNextCallRef.current < 300) return;
    lastNextCallRef.current = Date.now();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const queue = musicQueueRef.current;
    const nextTrack = queue.playNext();
    if (nextTrack) {
      suppressInternalChanges(500);
      onPlayingChange(true);
    } else {
      onPlayingChange(false);
    }
  }, [onPlayingChange, suppressInternalChanges]);

  const handlePrevious = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const queue = musicQueueRef.current;
    const prevTrack = queue.playPrevious();
    if (prevTrack) {
      suppressInternalChanges(500);
      pendingAutoPlayRef.current = true;
      onPlayingChange(true);
    }
  }, [pendingAutoPlayRef, onPlayingChange, suppressInternalChanges]);

  
  useEffect(() => {
    const sub = TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
      if (isInternalChangeRef.current) return;
      pendingAutoPlayRef.current = true;
      handleNext();
    });
    return () => sub.remove();
  }, [handleNext, pendingAutoPlayRef]);

  
  useEffect(() => {
    const sub = TrackPlayer.addEventListener(Event.PlaybackState, (event) => {
      
      if (isInternalChangeRef.current) return;

      
      if (event.state === State.Playing) {
        if (!isPlaying) onPlayingChange(true);
      } else if (event.state === State.Paused) {
        if (isPlaying) onPlayingChange(false);
      }
    });
    return () => sub.remove();
  }, [isPlaying, onPlayingChange]);
  
  useEffect(() => {
    const sub = TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, async (event) => {
      if (isInternalChangeRef.current) return;
      const activeTrack = event.track;
      if (!activeTrack?.id) return;
      if (!musicQueueRef.current?.tracks?.length) {
        if (musicQueueRef.current?.setCurrentIndex) {
          musicQueueRef.current.setCurrentIndex(-1);
        }
        return;
      }
      const queueIndex = musicQueueRef.current.tracks.findIndex(
        (t: Track) => t.id.toString() === activeTrack.id
      );
      if (queueIndex >= 0 && musicQueueRef.current.setCurrentIndex) {
        musicQueueRef.current.setCurrentIndex(queueIndex);
      }
    });
    return () => sub.remove();
  }, []);

  
  const syncTrackPlayerQueue = useCallback(async () => {
    if (!playerReady) {
      pendingAutoPlayRef.current = false;
      return;
    }
    if (!musicQueue?.tracks?.length || musicQueue.currentIndex < 0) {
      pendingAutoPlayRef.current = false;
      return;
    }
    if (!track) {
      pendingAutoPlayRef.current = false;
      return;
    }

    if (queueBuildDebounceRef.current) {
      clearTimeout(queueBuildDebounceRef.current);
    }
    if (queueBuildAbortRef.current) {
      queueBuildAbortRef.current.abort();
      queueBuildAbortRef.current = null;
    }

    queueBuildGenRef.current = -(Math.abs(queueBuildGenRef.current) + 1);
    const myGen = Math.abs(queueBuildGenRef.current);

    queueBuildDebounceRef.current = setTimeout(async () => {
      queueBuildDebounceRef.current = null;
      if (Math.abs(queueBuildGenRef.current) !== myGen) return;

      const queueTracks = musicQueue.tracks as Track[];
      const startIndex = musicQueue.currentIndex as number;
      const orderHash = queueTracks.map(t => t.id).join(',');
      const currentTrack = queueTracks[startIndex];
      const signature = `${currentTrack?.id}|${queueTracks.length}|${startIndex}|${orderHash}`;
      const isSameSignature = lastQueueSignatureRef.current === signature;

      const currentTrackId = String(currentTrack?.id);
      if (lastTrackIdRef.current !== currentTrackId) {
        lastTrackIdRef.current = currentTrackId;
        lastQueueSignatureRef.current = null;
      }

      if (isSameSignature) {
        if (pendingAutoPlayRef.current || isPlaying) {
          pendingAutoPlayRef.current = false;
          await TrackPlayer.play();
        } else {
          await TrackPlayer.pause();
        }
        return;
      }

      lastQueueSignatureRef.current = signature;
      currentTrackIdRef.current = currentTrack?.id;

      const current = queueTracks[startIndex];
      if (!current) return;

      const shouldPlayNow = pendingAutoPlayRef.current || isPlaying;
      pendingAutoPlayRef.current = false;

      
      suppressInternalChanges(1500);

      const activeTrack = await TrackPlayer.getActiveTrack();
      const isSameTrack = activeTrack?.id === current.id.toString();

      try {
        if (isSameTrack) {
          
          const tpQueue = await TrackPlayer.getQueue();
          const currentIndexInTp = tpQueue.findIndex(item => item.id === current.id.toString());
          if (currentIndexInTp !== -1) {
            for (let i = tpQueue.length - 1; i >= 0; i--) {
              if (i !== currentIndexInTp) {
                try {
                  await TrackPlayer.remove(i);
                } catch {}
              }
            }
          }
        } else {
          let currentUrl: string;
          try {
            currentUrl = await resolveTrackUrl(current);
          } catch (streamError) {
            console.error('[Player] Failed to resolve stream URL:', streamError);
            await TrackPlayer.pause();
            onPlayingChange(false);
            if (showToast) {
              showToast(t('player.stream_error_message'), 'error');
            } else {
              Alert.alert(
                t('player.stream_error_title'),
                t('player.stream_error_message')
              );
            }
            return;
          }
          const currentItem = {
            id: current.id.toString(),
            url: currentUrl,
            title: current.title,
            artist: current.artist,
            artwork: MusicAPI.getOptimalImage(current.images),
            duration: current.duration ? Math.floor(current.duration / 1000) : undefined,
          };
          await TrackPlayer.reset();
          await TrackPlayer.add([currentItem]);

          const nextTrack = queueTracks[startIndex + 1];
          if (nextTrack) {
            try {
              const nextUrl = await resolveTrackUrl(nextTrack);
              await TrackPlayer.add({
                id: nextTrack.id.toString(),
                url: nextUrl,
                title: nextTrack.title,
                artist: nextTrack.artist,
                artwork: MusicAPI.getOptimalImage(nextTrack.images),
                duration: nextTrack.duration ? Math.floor(nextTrack.duration / 1000) : undefined,
              });
            } catch {}
          }

          if (shouldPlayNow) await TrackPlayer.play();
          else await TrackPlayer.pause();
        }
      } finally {
        suppressInternalChanges(800);
      }

      if (queueBuildAbortRef.current) {
        queueBuildAbortRef.current.abort();
      }
      queueBuildAbortRef.current = new AbortController();

      void (async () => {
        const signal = queueBuildAbortRef.current?.signal;
        if (!signal) return;
        try {
          for (let i = startIndex + 1; i < queueTracks.length; i++) {
            if (signal.aborted) break;
            const t = queueTracks[i];
            try {
              const url = await resolveTrackUrl(t);
              await TrackPlayer.add([
                {
                  id: t.id.toString(),
                  url,
                  title: t.title,
                  artist: t.artist,
                  artwork: MusicAPI.getOptimalImage(t.images),
                  duration: t.duration ? Math.floor(t.duration / 1000) : undefined,
                },
              ]);
            } catch {}
          }
          for (let i = startIndex - 1; i >= 0; i--) {
            if (signal.aborted) break;
            const t = queueTracks[i];
            try {
              const url = await resolveTrackUrl(t);
              await TrackPlayer.add(
                [
                  {
                    id: t.id.toString(),
                    url,
                    title: t.title,
                    artist: t.artist,
                    artwork: MusicAPI.getOptimalImage(t.images),
                    duration: t.duration ? Math.floor(t.duration / 1000) : undefined,
                  },
                ],
                0
              );
            } catch (e) {console.error(e)}
          }
        } catch (error) {
          console.error('[Player] Queue build error (gen:', myGen, '):', error);
        } finally {
          if (Math.abs(queueBuildGenRef.current) === myGen) {
            queueBuildGenRef.current = myGen;
          }
          if (queueBuildAbortRef.current?.signal === signal) {
            queueBuildAbortRef.current = null;
          }
        }
      })();
    }, 50);
  }, [playerReady, musicQueue?.tracks, musicQueue?.currentIndex, track, isPlaying, onPlayingChange, pendingAutoPlayRef, t]);

  
  useEffect(() => {
    if (!playerReady) return;
    void syncTrackPlayerQueue();
  }, [playerReady, syncTrackPlayerQueue]);

  
  const handlePlayPause = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      
      suppressInternalChanges(500);
      
      if (isPlaying) {
        await TrackPlayer.pause();
        onPlayingChange(false);
      } else {
        pendingAutoPlayRef.current = true;
        await TrackPlayer.play();
        onPlayingChange(true);
      }
    } catch (error) {
      console.error('Error in handlePlayPause:', error);
      isInternalChangeRef.current = false;
    }
  }, [isPlaying, onPlayingChange, pendingAutoPlayRef, suppressInternalChanges]);

  const handleSeek = async (value: number) => {
    try {
      setPosition(value);
      await TrackPlayer.seekTo(value / 1000);
    } catch (error) {
      console.error('Error seeking:', error);
    }
  };

  const handleVolumeChange = async (value: number) => {
    setVolume(value);
    await TrackPlayer.setVolume(isMuted ? 0 : value).catch(() => {});
  };
  const handleMute = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newMutedState = !isMuted;
    setIsMuted(newMutedState);
    await TrackPlayer.setVolume(newMutedState ? 0 : volume).catch(() => {});
  };
  const handleShuffle = () => musicQueue.toggleShuffle();

  
  const handleShare = async () => {
    if (!track) return;
    if (downloadStatus === 'downloading') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (isPlaying) {
      TrackPlayer.pause().catch(() => {});
      onPlayingChange(false);
    }

    if (isMountedRef.current) {
      setShareMode(true);
      setDownloadProgress(0);
      setDownloadStatus('idle');
      setDownloadError('');
      setIsDownloadModalOpen(true);
    }

    if (downloadAbortRef.current) {
      downloadAbortRef.current.abort();
    }
    downloadAbortRef.current = new AbortController();

    try {
      const signal = downloadAbortRef.current.signal;
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        if (isMountedRef.current) {
          setDownloadError('Sharing is not available on this device');
          setDownloadStatus('error');
        }
        return;
      }

      if (isMountedRef.current) setDownloadStatus('downloading');
      const audioUrl = await MusicAPI.getDownloadUrl(track.id.toString(), track);

      const sanitizeFileName = (name: string): string => {
        if (!name) return 'unknown';
        const sanitized = name.replace(/[<>:"/\\|?*]/g, '').trim();
        return sanitized.length > 0 ? sanitized.substring(0, 50) : 'unknown';
      };
      const safeTitle = sanitizeFileName(track.title);
      const safeArtist = sanitizeFileName(track.artist);
      const safeFileName = `${safeTitle}_${safeArtist}_${Date.now()}.mp3`;
      const fileUri = FileSystem.documentDirectory + safeFileName;

      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (fileInfo.exists) {
        if (isMountedRef.current) {
          setDownloadError('File already exists. Please try again for a unique filename.');
          setDownloadStatus('error');
        }
        return;
      }

      const downloadResumable = FileSystem.createDownloadResumable(
        audioUrl,
        fileUri,
        { sessionType: FileSystem.FileSystemSessionType.BACKGROUND },
        (downloadProgress) => {
          if (isMountedRef.current && !signal.aborted) {
            const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
            setDownloadProgress(Math.round(progress * 100));
          }
        }
      );

      const downloadResult = await downloadResumable.downloadAsync();
      if (signal.aborted) return;

      if (downloadResult) {
        await Sharing.shareAsync(downloadResult.uri, {
          mimeType: 'audio/mpeg',
          dialogTitle: `Share ${track.title} by ${track.artist}`,
          UTI: 'public.audio',
        });

        if (isMountedRef.current) {
          setDownloadStatus('success');
          if (downloadTimeoutRef.current) clearTimeout(downloadTimeoutRef.current);
          downloadTimeoutRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              setIsDownloadModalOpen(false);
              downloadTimeoutRef.current = null;
            }
          }, 3000);
        }
      }
    } catch (error) {
      console.error('Download failed:', error);
      if (isMountedRef.current) {
        setDownloadError('Download failed. Please check your internet connection and try again.');
        setDownloadStatus('error');
      }
    }
  };

  const handleCloseDownloadModal = () => {
    if (downloadAbortRef.current) {
      downloadAbortRef.current.abort();
    }
    if (downloadTimeoutRef.current) {
      clearTimeout(downloadTimeoutRef.current);
      downloadTimeoutRef.current = null;
    }
    if (isMountedRef.current) {
      setIsDownloadModalOpen(false);
      setShareMode(false);
    }
  };

  if (!track) return null;

  const progress = duration > 0 ? Math.min(1, position / duration) : 0;

  return (
    <>
      {/* Now Bar —— 正在进行的那个东西，钉在顶部：sheet 面 + 78×44 海报 + 38 白盘 + 迷你缺刻条 */}
      <View style={{ marginHorizontal: space.inset, backgroundColor: palette.sheet, borderRadius: 20, paddingHorizontal: space.inset, paddingVertical: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity activeOpacity={0.86} onPress={() => setIsFullScreenOpen(true)} accessibilityRole="button" accessibilityLabel={track.title}>
            <OnyxThumb uri={MusicAPI.getOptimalImage(track.images)} seed={track.id} width={78} height={44} r={8} />
          </TouchableOpacity>
          <TouchableOpacity
            style={{ flex: 1, marginLeft: space.inset, paddingRight: 8 }}
            activeOpacity={0.86}
            onPress={() => setIsFullScreenOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${track.title} ${track.artist}`}
          >
            <Text style={[tx.compact, { color: palette.ink }]} numberOfLines={1}>
              {track.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <Text style={[tx.meta, { color: palette.ink2, flexShrink: 1 }]} numberOfLines={1}>
                {track.artist}
              </Text>
              <Text style={[tx.meta, { color: palette.ink3, marginLeft: 6, fontVariant: ['tabular-nums'] }]}>
                {duration > 0 ? `· ${fmtMs(position)} / ${fmtMs(duration)}` : ''}
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => toggleLike(track)} hitSlop={8} accessibilityRole="button" accessibilityLabel="like" style={{ marginRight: 6, padding: 4 }}>
            <Ionicons
              name={isLiked(track.id) ? 'heart' : 'heart-outline'}
              size={19}
              color={isLiked(track.id) ? palette.ink : palette.ink2}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={onQueueToggle} hitSlop={8} accessibilityRole="button" accessibilityLabel="queue" style={{ marginRight: 8, padding: 4 }}>
            <Ionicons name="list" size={19} color={palette.ink2} />
          </TouchableOpacity>
          <Disc
            palette={palette}
            variant="accent"
            size={38}
            iconSize={14}
            icon={isPlaying ? 'pause' : 'play'}
            onPress={handlePlayPause}
            accessibilityLabel={isPlaying ? 'pause' : 'play'}
          />
        </View>
        <View style={{ marginTop: 9 }}>
          <NotchedRail palette={palette} progress={progress} parts={6} height={3} gap={3} />
        </View>
      </View>

      {/* Download / Share sheet：黑 62% 遮罩 + 30 圆角 sheet */}
      <Modal visible={isDownloadModalOpen} transparent animationType="fade" onRequestClose={handleCloseDownloadModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.downloadModal, { backgroundColor: palette.sheet }]}>
            <View style={styles.modalHeader}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: palette.key, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={shareMode ? 'share-outline' : 'arrow-down'} size={15} color={palette.ink} />
              </View>
              <Text style={[tx.section, { flex: 1, textAlign: 'center' }]}>
                {shareMode ? t('player.share') : t('components.download')}
              </Text>
              <TouchableOpacity onPress={handleCloseDownloadModal} hitSlop={10} accessibilityRole="button" accessibilityLabel="close">
                <Ionicons name="close" size={18} color={palette.ink3} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.xl }}>
              <OnyxThumb uri={MusicAPI.getOptimalImage(track.images)} seed={track.id} width={78} height={44} r={8} />
              <View style={{ flex: 1, marginLeft: space.inset }}>
                <Text style={tx.rowTight} numberOfLines={1}>{track.title}</Text>
                <Text style={[tx.meta, { marginTop: 2 }]} numberOfLines={1}>{track.artist}</Text>
              </View>
            </View>

            <View style={{ alignItems: 'center' }}>
              {downloadStatus === 'idle' && <Text style={[tx.meta, { marginBottom: 10 }]}>{t('components.preparing_download')}</Text>}

              {downloadStatus === 'downloading' && (
                <>
                  <Text style={[tx.tileFigure, { fontVariant: ['tabular-nums'] }]}>{downloadProgress}%</Text>
                  <Text style={[tx.caps, { color: palette.ink3, marginTop: 4, marginBottom: 14, textTransform: 'none', letterSpacing: 0 }]}>
                    {t('components.downloading')}
                  </Text>
                  <NotchedRail palette={palette} progress={downloadProgress / 100} parts={10} height={4} gap={4} />
                </>
              )}

              {downloadStatus === 'success' && (
                <>
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                    <Ionicons name="checkmark" size={20} color={palette.onAccent} />
                  </View>
                  <Text style={[tx.rowTitle]}>{t('components.download_complete')}</Text>
                </>
              )}

              {downloadStatus === 'error' && (
                <>
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: palette.key, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                    <Ionicons name="alert" size={18} color={palette.ink} />
                  </View>
                  <Text style={tx.rowTitle}>{t('components.download_failed')}</Text>
                  <Text style={[tx.meta, { textAlign: 'center', marginTop: 6, marginBottom: 14 }]}>{downloadError}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      handleCloseDownloadModal();
                      setTimeout(() => handleShare(), 300);
                    }}
                    style={{ height: 44, paddingHorizontal: 22, borderRadius: 999, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: palette.onAccent, fontSize: 15, fontWeight: '800' }}>{t('components.try_again')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      <FullScreenPlayer
        isOpen={isFullScreenOpen}
        onClose={() => setIsFullScreenOpen(false)}
        track={track}
        isPlaying={isPlaying}
        onPlayingChange={onPlayingChange}
        position={position}
        duration={duration}
        onSeek={handleSeek}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        isMuted={isMuted}
        onMuteToggle={handleMute}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onShuffle={handleShuffle}
        onShare={handleShare}
        musicQueue={musicQueue}
        onQueueToggle={onQueueToggle}
      />
    </>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.62)',
    paddingHorizontal: space.margin,
  },
  downloadModal: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 30,
    padding: space.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: space.xl,
  },
});