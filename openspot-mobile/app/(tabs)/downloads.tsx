import React, { useState, useCallback, useContext, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlaylistStorage } from '@/lib/playlist-storage';
import { Track } from '@/types/music';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { MusicAPI } from '@/lib/music-api';
import { MusicPlayerContext } from '@/lib/player-context';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useConnectivity } from '@/hooks/useConnectivity';
import { useRouter } from 'expo-router';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { OnyxPoster, OnyxThumb } from '@/components/onyx/Poster';
import { CapsuleButton, NotchedRail, onyxText } from '@/components/onyx/Controls';
import { MediaRow, SectionHead } from '@/components/onyx/Rows';

type SortKey = 'dateAdded' | 'title' | 'artist';

interface OfflineTrackMeta {
  trackData: Track;
  fileUri?: string;
  thumbUri?: string;
}

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

interface TrackRowProps {
  item: Track;
  thumbUri: string | null;
  isLikedTrack: boolean;
  isSelected: boolean;
  selectionMode: boolean;
  isActiveTrack: boolean;
  isCurrentlyPlaying: boolean;
  onPlay: () => void;
  onLike: () => void;
  onDelete: () => void;
  onLongPress: () => void;
  onSelect: () => void;
}

export default function DownloadsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const { isOffline } = useConnectivity();
  const router = useRouter();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('dateAdded');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showSortMenu, setShowSortMenu] = useState(false);

  const { isLiked, toggleLike } = useLikedSongs();
  const { handleTrackSelect, currentTrack, isPlaying } = useContext(MusicPlayerContext);

  const searchInputRef = useRef<TextInput>(null);
  const tracksRef = useRef<Track[]>([]);
  tracksRef.current = tracks;

  const fetchOfflineTracks = useCallback(async () => {
    setLoading(true);
    try {
      const playlists = await PlaylistStorage.getPlaylists();
      const offline = playlists.find((pl) => pl.name === 'offline');
      if (!offline) {
        setTracks([]);
        return;
      }

      const reversedIds = [...offline.trackIds].reverse();

      const entries = await Promise.all(
        reversedIds.map(async (id) => {
          try {
            const raw = await AsyncStorage.getItem(`offline_${id}`);
            if (raw) {
              const meta: OfflineTrackMeta = JSON.parse(raw);
              if (meta.trackData) return { id, meta };
            }
          } catch {
            /* ignore corrupt entries */
          }

          if (!isOffline) {
            try {
              const resolved = await MusicAPI.resolveTrackById(id);
              if (resolved) return { id, meta: { trackData: resolved } as OfflineTrackMeta };
            } catch (e) {
              console.warn(`API fallback failed for track ${id}:`, e);
            }
          }
          return null;
        })
      );

      const valid = entries.filter(Boolean) as { id: string; meta: OfflineTrackMeta }[];
      setTracks(valid.map((e) => e.meta.trackData));

      const newThumbMap: Record<string, string> = {};
      for (const { id, meta } of valid) {
        if (meta.thumbUri) newThumbMap[id] = meta.thumbUri;
      }
      setThumbMap(newThumbMap);
    } finally {
      setLoading(false);
    }
  }, [isOffline]);

  useFocusEffect(
    React.useCallback(() => {
      fetchOfflineTracks();
      return () => {
        setSelectionMode(false);
        setSelectedIds(new Set());
      };
    }, [fetchOfflineTracks])
  );

  const displayedTracks = useMemo(() => {
    let result = [...tracks];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((tr) => tr.title.toLowerCase().includes(q) || tr.artist.toLowerCase().includes(q));
    }
    if (sortKey === 'title') result.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortKey === 'artist') result.sort((a, b) => a.artist.localeCompare(b.artist));
    return result;
  }, [tracks, searchQuery, sortKey]);

  const handlePlay = useCallback(
    (track: Track, indexInDisplayed: number) => {
      if (displayedTracks.length === 0) return;
      handleTrackSelect(track, displayedTracks, indexInDisplayed);
    },
    [displayedTracks, handleTrackSelect]
  );

  const handleShuffle = useCallback(() => {
    if (displayedTracks.length === 0) return;
    const shuffled = [...displayedTracks].sort(() => Math.random() - 0.5);
    handleTrackSelect(shuffled[0], shuffled, 0);
  }, [displayedTracks, handleTrackSelect]);

  const handlePlayAll = useCallback(() => {
    if (displayedTracks.length > 0) {
      handleTrackSelect(displayedTracks[0], displayedTracks, 0);
    }
  }, [displayedTracks, handleTrackSelect]);

  const deleteTrack = useCallback(async (track: Track) => {
    try {
      await PlaylistStorage.removeTrackFromPlaylist(track.id.toString(), 'offline');
      const raw = await AsyncStorage.getItem(`offline_${track.id}`);
      if (raw) {
        const { fileUri, thumbUri } = JSON.parse(raw);
        if (fileUri) await FileSystem.deleteAsync(fileUri, { idempotent: true });
        if (thumbUri) await FileSystem.deleteAsync(thumbUri, { idempotent: true });
        await AsyncStorage.removeItem(`offline_${track.id}`);
      }

      setTracks((prev) => prev.filter((tr) => tr.id !== track.id));
      setThumbMap((prev) => {
        const next = { ...prev };
        delete next[track.id.toString()];
        return next;
      });
    } catch {
      Alert.alert('Error', 'Failed to delete offline file.');
    }
  }, []);

  const handleDelete = useCallback(
    (track: Track) => {
      Alert.alert(
        t('components.delete_download') || 'Delete Download',
        `Remove "${track.title}" from offline music?`,
        [
          { text: t('common.cancel') || 'Cancel', style: 'cancel' },
          { text: t('common.delete') || 'Delete', style: 'destructive', onPress: () => deleteTrack(track) },
        ]
      );
    },
    [deleteTrack, t]
  );

  const handleDeleteSelected = useCallback(() => {
    Alert.alert(
      'Delete Selected',
      `Remove ${selectedIds.size} track${selectedIds.size > 1 ? 's' : ''} from offline music?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            const toDelete = tracksRef.current.filter((tr) => selectedIds.has(tr.id.toString()));
            await Promise.all(toDelete.map(deleteTrack));
            setSelectionMode(false);
            setSelectedIds(new Set());
          },
        },
      ]
    );
  }, [selectedIds, deleteTrack]);

  const toggleSelection = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      if (next.size === 0) setSelectionMode(false);
      return next;
    });
  }, []);

  const enterSelectionMode = useCallback((id: string) => {
    setSelectionMode(true);
    setSelectedIds(new Set([id]));
  }, []);

  const exitSelectionMode = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(displayedTracks.map((tr) => tr.id.toString())));
  }, [displayedTracks]);

  const totalBytesKnown = tracks.length;

  const renderItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => {
      const isActiveTrack = currentTrack?.id?.toString() === item.id?.toString();
      const isCurrentlyPlaying = isActiveTrack && isPlaying;
      const selected = selectedIds.has(item.id.toString());
      return (
        <MediaRow
          palette={p}
          title={item.title}
          owner={item.artist}
          meta={
            selectionMode
              ? selected
                ? 'Selected'
                : 'Tap to select'
              : `${MusicAPI.formatDuration((item.duration || 0) / 1000)} · saved offline`
          }
          thumbUri={thumbMap[item.id.toString()] ?? MusicAPI.getOptimalImage(item.images)}
          seed={item.id}
          current={isActiveTrack}
          tagLabel={isActiveTrack ? (isCurrentlyPlaying ? 'Playing' : 'Paused') : undefined}
          done={selectionMode && selected}
          onPress={() => (selectionMode ? toggleSelection(item.id.toString()) : handlePlay(item, index))}
          trailingIcon={isLiked(item.id) ? 'heart' : 'heart-dislike-outline'}
          onTrailingPress={() => toggleLike(item)}
        />
      );
    },
    [thumbMap, isLiked, selectedIds, selectionMode, currentTrack, isPlaying, handlePlay, toggleLike, p]
  );

  const keyExtractor = useCallback((item: Track) => item.id.toString(), []);

  const SORT_LABELS: Record<SortKey, string> = {
    dateAdded: t('downloads.date_added'),
    title: t('downloads.title'),
    artist: t('downloads.artist'),
  };

  const discBtn = (icon: keyof typeof Ionicons.glyphMap, onPress: () => void, label: string) => (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: p.key,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 8,
      }}
    >
      <Ionicons name={icon} size={15} color={p.ink} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <View style={{ paddingTop: insets.top + 52, flex: 1 }}>
        {/* 概览头 / 选择态头 */}
        <View style={styles.header}>
          {selectionMode ? (
            <>
              <TouchableOpacity onPress={exitSelectionMode} hitSlop={HIT_SLOP} accessibilityLabel="close">
                <Ionicons name="close" size={22} color={p.ink} />
              </TouchableOpacity>
              <View style={{ flex: 1, marginLeft: space.inset }}>
                <Text style={t2.pageTitle} numberOfLines={1}>
                  {selectedIds.size} selected
                </Text>
                <Text style={[t2.subtitle, { marginTop: 2 }]}>
                  {tracks.length} offline songs
                </Text>
              </View>
              {discBtn('checkmark-done', selectAll, 'select all')}
              {discBtn('trash', handleDeleteSelected, 'delete selected')}
            </>
          ) : (
            <>
              <View style={{ flex: 1 }}>
                <Text style={t2.pageTitle} numberOfLines={1}>
                  {t('components.downloads')}
                </Text>
                <Text style={[t2.subtitle, { marginTop: 2 }]} numberOfLines={1}>
                  {totalBytesKnown} songs · available offline
                </Text>
              </View>
              {discBtn('search', () => { setShowSearch((v) => !v); setShowSortMenu(false); }, 'search')}
              {discBtn('funnel', () => { setShowSortMenu((v) => !v); setShowSearch(false); }, 'sort')}
              {discBtn('shuffle', handleShuffle, 'shuffle')}
              {discBtn('play', handlePlayAll, 'play all')}
            </>
          )}
        </View>

        {/* 搜索胶囊 */}
        {showSearch ? (
          <View style={[styles.searchBar, { backgroundColor: p.sheet }]}>
            <Ionicons name="search" size={16} color={p.ink3} />
            <TextInput
              ref={searchInputRef}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search downloads"
              placeholderTextColor={p.ink3}
              style={{ flex: 1, marginLeft: 10, color: p.ink, fontSize: 15, fontWeight: '500', paddingVertical: 0 }}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={HIT_SLOP} accessibilityLabel="clear">
                <Ionicons name="close" size={16} color={p.ink3} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* 排序：sheet 面板 + 50 高行 */}
        {showSortMenu ? (
          <View style={[styles.sortMenu, { backgroundColor: p.sheet }]}>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
              <TouchableOpacity
                key={key}
                onPress={() => { setSortKey(key); setShowSortMenu(false); }}
                style={{
                  height: 50,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: space.inset,
                  borderRadius: 16,
                }}
              >
                <Text style={[t2.rowTight, { flex: 1, color: sortKey === key ? p.ink : p.ink2 }]}>
                  {SORT_LABELS[key]}
                </Text>
                {sortKey === key ? (
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.accent, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="checkmark" size={11} color={p.onAccent} />
                  </View>
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* 生效中的筛选：白胶囊小标 */}
        {(sortKey !== 'dateAdded' || searchQuery) && !showSearch && !showSortMenu ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: space.margin, marginBottom: 10 }}>
            {searchQuery ? (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.key, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 }}
              >
                <Text style={{ color: p.ink, fontSize: 12, fontWeight: '700' }}>&quot;{searchQuery}&quot;</Text>
                <Ionicons name="close" size={12} color={p.ink2} style={{ marginLeft: 5 }} />
              </TouchableOpacity>
            ) : null}
            {sortKey !== 'dateAdded' ? (
              <TouchableOpacity
                onPress={() => setSortKey('dateAdded')}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.key, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 }}
              >
                <Text style={{ color: p.ink2, fontSize: 12, fontWeight: '700' }}>{SORT_LABELS[sortKey]}</Text>
                <Ionicons name="close" size={12} color={p.ink2} style={{ marginLeft: 5 }} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* 顶部一条：离线库的完成比例 */}
        {tracks.length > 0 ? (
          <View style={{ paddingHorizontal: space.margin, marginBottom: 10 }}>
            <NotchedRail palette={p} progress={1} parts={7} height={3} gap={3} />
            <Text style={[t2.meta, { marginTop: 6 }]}>
              {tracks.length} of {tracks.length} saved for offline
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={p.ink} style={{ marginTop: 40 }} />
        ) : displayedTracks.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 24, paddingHorizontal: space.margin }}>
            {/* 空屏也必须有海报：一张 16:9 的离线海报 + 缺刻条，屏才不缺颜色 */}
            <OnyxPoster
              seed="offline-empty"
              hue={hueFor('offline-empty')}
              width={320}
              height={180}
              r={radius.stage}
            />
            <Text style={[t2.rowTitle, { marginTop: 18, textAlign: 'center' }]}>
              {searchQuery ? `No results for "${searchQuery}"` : 'Nothing saved for offline yet'}
            </Text>
            <Text style={[t2.meta, { marginTop: 6, textAlign: 'center' }]}>
              {searchQuery
                ? 'Try a different title or artist.'
                : 'Tap the download key on any track and it lands here, playable with no network.'}
            </Text>
            <View style={{ width: '100%', marginTop: 18 }}>
              <NotchedRail palette={p} progress={0} parts={6} height={4} gap={4} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }}>
                <Text style={[t2.meta]}>0 saved</Text>
                <Text style={[t2.meta]}>start with your Liked songs</Text>
              </View>
            </View>
            <CapsuleButton
              palette={p}
              label="Open Liked songs"
              icon="heart"
              onPress={() => router.push('/library')}
              style={{ marginTop: 20 }}
            />
          </View>
        ) : (
          <FlatList
            data={displayedTracks}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            contentContainerStyle={{ paddingBottom: 200 }}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={8}
            initialNumToRender={12}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.margin,
    marginBottom: 14,
  },
  searchBar: {
    height: 46,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    marginHorizontal: space.margin,
    marginBottom: 10,
  },
  sortMenu: {
    marginHorizontal: space.margin,
    borderRadius: radius.row,
    padding: 6,
    marginBottom: 10,
  },
});
