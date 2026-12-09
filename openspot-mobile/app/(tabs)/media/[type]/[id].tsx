import React, { useState, useContext, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  BackHandler,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { MusicAPI } from '@/lib/music-api';
import { Track } from '@/types/music';
import { MusicPlayerContext } from '@/lib/player-context';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { OnyxThumb } from '@/components/onyx/Poster';
import { CapsuleButton, NotchedRail, SquareKey, onyxText } from '@/components/onyx/Controls';
import { CentredHeader, MediaRow, SectionHead } from '@/components/onyx/Rows';

type MediaType = 'album' | 'artist' | 'playlist';

export default function MediaDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const params = useLocalSearchParams<{
    type?: string;
    id?: string;
    title?: string;
    image?: string;
    from?: string;
  }>();
  const normalizeParam = (val: string | string[] | undefined): string | undefined =>
    Array.isArray(val) ? val[0] : val;

  const mediaType = useMemo(() => (normalizeParam(params.type) || 'album') as MediaType, [params.type]);
  const mediaId = normalizeParam(params.id) || '';
  const title = normalizeParam(params.title) || 'Details';
  const coverImage = normalizeParam(params.image) || '';
  const fromPath = normalizeParam(params.from);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artistPage, setArtistPage] = useState(0);
  const [hasMoreSongs, setHasMoreSongs] = useState(true);
  const [totalSongs, setTotalSongs] = useState(0);
  const [isSaved, setIsSaved] = useState(false);

  const { handleTrackSelect, musicQueue, currentTrack, isPlaying } = useContext(MusicPlayerContext);
  const { isLiked, toggleLike } = useLikedSongs();
  const { t } = useTranslation();

  const hue = useMemo(() => hueFor(mediaId || title), [mediaId, title]);

  useEffect(() => {
    let isMounted = true;

    const fetchDetails = async () => {
      if (!mediaId) {
        setError('Missing item id');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      setArtistPage(0);
      setHasMoreSongs(true);
      setTotalSongs(0);
      try {
        let fetchedTracks: Track[] = [];
        if (mediaType === 'album') {
          fetchedTracks = await MusicAPI.getAlbumSongs(mediaId);
          setTotalSongs(fetchedTracks.length);
        } else if (mediaType === 'artist') {
          const result = await MusicAPI.getArtistSongs(mediaId, 0);
          fetchedTracks = result.tracks;
          const total = result.total > 0 ? result.total : fetchedTracks.length;
          setTotalSongs(total);
          setHasMoreSongs(total > fetchedTracks.length);
        } else {
          const result = await MusicAPI.getPlaylistSongsPaginated(mediaId, 0);
          fetchedTracks = result.tracks;
          const total = result.total > 0 ? result.total : fetchedTracks.length;
          setTotalSongs(total);
          setHasMoreSongs(total > fetchedTracks.length);
        }

        if (isMounted) {
          setTracks(fetchedTracks);
        }
      } catch (fetchError) {
        if (isMounted) {
          setError(fetchError instanceof Error ? fetchError.message : 'Failed to load songs');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    const checkIfSaved = async () => {
      const savedKey = `saved_${mediaType}_${mediaId}`;
      const saved = await AsyncStorage.getItem(savedKey);
      setIsSaved(!!saved);
    };

    fetchDetails();
    checkIfSaved();
    return () => {
      isMounted = false;
    };
  }, [mediaId, mediaType]);

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      handleTrackSelect(tracks[0], tracks, 0);
    }
  };

  const handleShufflePlay = () => {
    if (tracks.length > 0) {
      const shuffled = [...tracks].sort(() => Math.random() - 0.5);
      const randomIndex = Math.floor(Math.random() * shuffled.length);
      handleTrackSelect(shuffled[randomIndex], shuffled, randomIndex);
    }
  };

  const handleToggleSave = async () => {
    const savedKey = `saved_${mediaType}_${mediaId}`;
    if (isSaved) {
      await AsyncStorage.removeItem(savedKey);
      setIsSaved(false);
    } else {
      await AsyncStorage.setItem(
        savedKey,
        JSON.stringify({ type: mediaType, id: mediaId, title, image: coverImage, totalSongs })
      );
      setIsSaved(true);
    }
  };

  const loadMoreArtistSongs = async () => {
    if ((mediaType !== 'artist' && mediaType !== 'playlist') || isLoadingMore || !hasMoreSongs) return;
    setIsLoadingMore(true);
    const nextPage = artistPage + 1;
    try {
      const result =
        mediaType === 'artist'
          ? await MusicAPI.getArtistSongs(mediaId, nextPage)
          : await MusicAPI.getPlaylistSongsPaginated(mediaId, nextPage);
      if (result.tracks.length > 0) {
        setTracks((prev) => {
          const existingIds = new Set(prev.map((tr) => tr.id));
          const newTracks = result.tracks.filter((tr) => !existingIds.has(tr.id));
          const merged = [...prev, ...newTracks];
          if (totalSongs > 0) {
            setHasMoreSongs(merged.length < totalSongs);
          } else {
            setHasMoreSongs(result.tracks.length >= 50);
          }
          return merged;
        });
        setArtistPage(nextPage);
      } else {
        setHasMoreSongs(false);
      }
    } catch (err) {
      console.error('Failed to load more songs:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleBackPress = useCallback(() => {
    if (fromPath) {
      router.replace(fromPath as never);
      return;
    }
    router.back();
  }, [fromPath, router]);

  useFocusEffect(
    React.useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBackPress();
        return true;
      });
      const checkSavedStatus = async () => {
        const savedKey = `saved_${mediaType}_${mediaId}`;
        const saved = await AsyncStorage.getItem(savedKey);
        setIsSaved(!!saved);
      };
      checkSavedStatus();
      return () => subscription.remove();
    }, [handleBackPress, mediaType, mediaId])
  );

  const renderTrackItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => {
      const isCurrent = currentTrack?.id === item.id;
      return (
        <MediaRow
          palette={p}
          compactThumb={112}
          title={item.title}
          owner={item.artist}
          meta={`${String(index + 1).padStart(2, '0')} · ${MusicAPI.formatDuration((item.duration || 0) / 1000)}`}
          thumbUri={MusicAPI.getOptimalImage(item.images)}
          seed={item.id}
          current={isCurrent}
          tagLabel={isCurrent ? (isPlaying ? 'Playing' : 'Paused') : undefined}
          onPress={() => handleTrackSelect(item, tracks, index)}
          trailingIcon={isLiked(item.id) ? 'heart' : 'heart-outline'}
          onTrailingPress={() => toggleLike(item)}
        />
      );
    },
    [currentTrack?.id, isPlaying, handleTrackSelect, tracks, toggleLike, isLiked, p]
  );

  const stageW = Math.min(400, 360);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />

      <View style={{ paddingTop: insets.top + 52, flex: 1 }}>
        <CentredHeader
          palette={p}
          title={title}
          summary={`${totalSongs || tracks.length} ${t(`media.${mediaType}`)}${isSaved ? ' · saved' : ''}`}
          onBack={handleBackPress}
          actionIcon={isSaved ? 'heart' : 'heart-outline'}
          onAction={handleToggleSave}
        />

        {/* Stage 海报：屏幕宽 − 16，16:9，24 圆角；右上保存键；左下曲目数 */}
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <View style={{ width: stageW, height: Math.round((stageW * 9) / 16) }}>
            <OnyxThumb
              uri={coverImage || undefined}
              seed={mediaId || title}
              hue={hue}
              width={stageW}
              height={Math.round((stageW * 9) / 16)}
              r={radius.stage}
            />
            <TouchableOpacity
              onPress={handleToggleSave}
              accessibilityRole="button"
              accessibilityLabel="save"
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                width: 38,
                height: 38,
                borderRadius: 11,
                backgroundColor: 'rgba(0,0,0,0.42)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={isSaved ? 'heart' : 'heart-outline'} size={15} color="#FFFFFF" />
            </TouchableOpacity>
            <View
              style={{
                position: 'absolute',
                left: 10,
                bottom: 10,
                backgroundColor: 'rgba(0,0,0,0.48)',
                borderRadius: radius.full,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {t(`media.${mediaType}`)} · {tracks.length} songs
              </Text>
            </View>
          </View>

          <Text style={[t2.stage, { marginTop: 16, textAlign: 'center', paddingHorizontal: space.margin }]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={[t2.caps, { marginTop: 6, textAlign: 'center' }]} numberOfLines={1}>
            {[t(`media.${mediaType}`), totalSongs ? `${totalSongs} songs` : null, MusicAPI.formatDuration(tracks.reduce((a, b) => a + ((b.duration || 0) / 1000), 0))]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>

        {/* 播放 / 随机 / 队列 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.margin, marginTop: 18 }}>
          <CapsuleButton palette={p} label={t('media.play_all')} icon="play" onPress={handlePlayAll} disabled={tracks.length === 0} />
          <CapsuleButton
            palette={p}
            label={t('player.shuffle')}
            icon="shuffle"
            variant="key"
            onPress={handleShufflePlay}
            style={{ marginLeft: 8 }}
            disabled={tracks.length === 0}
          />
          <View style={{ flex: 1 }} />
          <SquareKey palette={p} icon="list" onPress={() => {}} accessibilityLabel="queue" />
        </View>

        {/* 总进度：缺刻条＝已听比例（这里用曲目序号） */}
        <View style={{ paddingHorizontal: space.margin, marginTop: 16 }}>
          <NotchedRail
            palette={p}
            progress={
              currentTrack && tracks.length
                ? Math.min(1, (tracks.findIndex((tr) => tr.id === currentTrack.id) + 1) / tracks.length)
                : 0
            }
            parts={Math.max(3, Math.min(12, tracks.length || 6))}
            height={3}
            gap={3}
          />
        </View>

        {isLoading ? (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <ActivityIndicator color={p.ink} />
            <Text style={[t2.meta, { marginTop: 12 }]}>{t('media.loading_songs')}</Text>
          </View>
        ) : error ? (
          <View style={{ alignItems: 'center', marginTop: 40, paddingHorizontal: 32 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="alert" size={18} color={p.ink} />
            </View>
            <Text style={[t2.rowTitle, { marginTop: 14, textAlign: 'center' }]}>{error}</Text>
          </View>
        ) : (
          <FlatList
            data={tracks}
            keyExtractor={(item, index) => `${mediaType}-${item.id?.toString?.() ?? 'unknown'}-${index}`}
            renderItem={renderTrackItem}
            contentContainerStyle={{ paddingTop: 10, paddingBottom: 200 }}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={5}
            initialNumToRender={10}
            ListEmptyComponent={
              <Text style={[t2.meta, { paddingHorizontal: space.margin, marginTop: 20 }]}>
                {t('media.no_songs_found', { type: t(`media.${mediaType}`) })}
              </Text>
            }
            ListFooterComponent={
              (mediaType === 'artist' || mediaType === 'playlist') && hasMoreSongs ? (
                <View style={{ alignItems: 'center', paddingVertical: space.xl }}>
                  {isLoadingMore ? (
                    <ActivityIndicator color={p.ink} />
                  ) : (
                    <CapsuleButton palette={p} label={t('components.show_more')} variant="key" onPress={loadMoreArtistSongs} />
                  )}
                </View>
              ) : (
                <View style={{ height: 8 }} />
              )
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
