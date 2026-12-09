import React from 'react';
import { ActivityIndicator, Dimensions, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Track, Album, Artist, PlaylistSearchItem } from '@/types/music';
import { MusicAPI } from '@/lib/music-api';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { OnyxPoster, OnyxThumb } from '@/components/onyx/Poster';
import { MediaRow, SectionHead } from '@/components/onyx/Rows';
import { CapsuleButton, NotchedRail, PillTag, onyxText } from '@/components/onyx/Controls';

interface UseSearchReturn {
  query: string;
  setQuery: (query: string) => void;
  results: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: PlaylistSearchItem[];
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  searchType: 'track' | 'album' | 'artist' | 'playlist';
  searchTracks: (searchQuery: string, type?: 'track' | 'album' | 'artist' | 'playlist') => Promise<void>;
  loadMore: () => Promise<void>;
  clearResults: () => void;
}

interface SearchResultsProps {
  searchState: UseSearchReturn;
  onTrackSelect: (track: Track, trackList?: Track[], startIndex?: number) => void;
  onAddToQueue?: (track: Track) => void;
  isPlaying: boolean;
  currentTrack: Track | null;
}

export function SearchResults({
  searchState,
  onTrackSelect,
  onAddToQueue,
  isPlaying,
  currentTrack,
}: SearchResultsProps) {
  const p = useOnyx();
  const t2 = onyxText(p);
  const { t } = useTranslation();
  const router = useRouter();
  const { results, albums, artists, playlists, isLoading, error, hasMore, loadMore, query, searchType } = searchState;
  const { isLiked, toggleLike } = useLikedSongs();
  const CARD_W = Math.floor((Dimensions.get('window').width - space.xl - space.s) / 2);

  const displayData =
    searchType === 'track'
      ? results
      : searchType === 'album'
        ? albums
        : searchType === 'artist'
          ? artists
          : playlists;

  /* 队列原型：媒体行 132×74 海报 + 标题 + 大写所属 + 12pt 元信息 + 时长 badge */
  const renderTrackItem = ({ item, index }: { item: Track; index: number }) => {
    const isCurrent = currentTrack?.id === item.id;
    return (
      <View style={{ marginBottom: 2 }}>
        <MediaRow
          palette={p}
          title={item.title}
          owner={item.artist}
          meta={item.albumTitle || undefined}
          badge={MusicAPI.formatDuration((item.duration || 0) / 1000)}
          thumbUri={MusicAPI.getOptimalImage(item.images)}
          seed={item.id}
          current={isCurrent}
          tagLabel={isCurrent ? (isPlaying ? 'Playing' : 'Paused') : undefined}
          onPress={() => onTrackSelect(item, results, index)}
          trailingIcon={isLiked(item.id) ? 'heart' : 'heart-outline'}
          onTrailingPress={() => {
            toggleLike(item);
            if (onAddToQueue) onAddToQueue(item);
          }}
        />
      </View>
    );
  };

  if (isLoading && displayData.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={p.ink} />
        <Text style={[t2.meta, { marginTop: 14 }]}>{t('components.searching')}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="alert" size={18} color={p.ink} />
        </View>
        <Text style={[t2.rowTitle, { marginTop: 14, textAlign: 'center' }]}>{t('components.search_error')}</Text>
        <Text style={[t2.meta, { marginTop: 6, textAlign: 'center' }]}>{error}</Text>
      </View>
    );
  }

  if (!query.trim()) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="search" size={18} color={p.ink} />
        </View>
        <Text style={[t2.rowTitle, { marginTop: 14 }]}>{t('common.search')}</Text>
        <Text style={[t2.meta, { marginTop: 6, textAlign: 'center' }]}>{t('search.search_start_typing')}</Text>
      </View>
    );
  }

  if (displayData.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="search" size={18} color={p.ink} />
        </View>
        <Text style={[t2.rowTitle, { marginTop: 14 }]}>{t('components.no_results')}</Text>
        <Text style={[t2.meta, { marginTop: 6, textAlign: 'center' }]}>{t('components.try_searching')}</Text>
      </View>
    );
  }

  if (searchType !== 'track') {
    return (
      <FlatList
        data={displayData as any[]}
        key={searchType}
        numColumns={2}
        keyExtractor={(item: any) => `${searchType}-${String(item.id)}`}
        columnWrapperStyle={{ paddingHorizontal: space.s }}
        contentContainerStyle={{ paddingTop: space.s, paddingBottom: 190 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.margin, paddingBottom: space.m }}>
            <Text style={[t2.caps]}>
              {displayData.length} {searchType === 'artist' ? 'artists' : searchType === 'album' ? 'albums' : 'playlists'}
            </Text>
          </View>
        }
        renderItem={({ item }: { item: any }) => {
          const title = item.name ?? item.title ?? '';
          const image = item.images ? MusicAPI.getOptimalImage(item.images) : '';
          const sub =
            searchType === 'album'
              ? item.artists?.primary?.[0]?.name || item.year || ''
              : searchType === 'artist'
                ? item.role || t('components.artist')
                : item.songCount
                  ? `${item.songCount} ${t('components.songs')}`
                  : t('components.playlist');
          return (
            <TouchableOpacity
              style={{ flex: 1, marginHorizontal: space.xxs, marginBottom: space.xl }}
              activeOpacity={0.82}
              onPress={() =>
                router.push({
                  pathname: '/media/[type]/[id]',
                  params: { type: searchType, id: String(item.id), title, image, from: '/search' },
                })
              }
            >
              <OnyxPoster seed={item.id} hue={hueFor(item.id)} width={CARD_W} height={Math.round((CARD_W * 9) / 16)} r={radius.thumb} />
              <Text style={[t2.rowTight, { marginTop: space.s }]} numberOfLines={2}>
                {title}
              </Text>
              <Text style={[t2.caps, { marginTop: 4, color: p.ink2 }]} numberOfLines={1}>
                {sub}
              </Text>
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={
          hasMore ? (
            <View style={{ alignItems: 'center', paddingVertical: space.xl }}>
              {isLoading ? <ActivityIndicator color={p.ink} /> : null}
            </View>
          ) : null
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => hasMore && !isLoading && loadMore()}
      />
    );
  }

  return (
    <FlatList
      data={results}
      keyExtractor={(item) => `track-${String(item.id)}`}
      renderItem={renderTrackItem}
      contentContainerStyle={{ paddingTop: space.xs, paddingBottom: 190 }}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={{ paddingHorizontal: space.margin, paddingBottom: space.s }}>
          <Text style={[t2.caps]}>
            {results.length} songs{results.length > 0 ? ' · tap to play' : ''}
          </Text>
        </View>
      }
      ListFooterComponent={
        hasMore ? (
          <View style={{ alignItems: 'center', paddingVertical: space.xl }}>
            {isLoading ? (
              <ActivityIndicator color={p.ink} />
            ) : (
              <CapsuleButton palette={p} label={t('components.show_more')} variant="key" onPress={loadMore} />
            )}
          </View>
        ) : (
          <View style={{ height: 8 }} />
        )
      }
      onEndReachedThreshold={0.5}
      onEndReached={() => hasMore && !isLoading && loadMore()}
    />
  );
}
