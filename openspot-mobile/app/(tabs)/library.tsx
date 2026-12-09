import React, { useState, useContext, useCallback } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Text,
  Modal,
  TextInput,
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { MusicPlayerContext } from '@/lib/player-context';
import { Ionicons } from '@expo/vector-icons';
import { PlaylistStorage, Playlist } from '@/lib/playlist-storage';
import { MusicAPI } from '@/lib/music-api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { importSpotifyPlaylist, isSpotifyImportConfigured } from '@/lib/spotify-import';
import { Track } from '@/types/music';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { buildCollectionTally } from '@/lib/stats';
import { OnyxPoster } from '@/components/onyx/Poster';
import {
  CentredHeader,
  MediaRow,
  OverviewHeader,
  SectionHead,
  StepRow,
  TallyRow,
} from '@/components/onyx/Rows';
import { CapsuleButton, NotchedRail, SquareKey, onyxText } from '@/components/onyx/Controls';

export default function LibraryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const { handleTrackSelect, currentTrack, isPlaying } = useContext(MusicPlayerContext);
  const { getLikedSongsAsTrack, isLiked, toggleLike } = useLikedSongs();
  const likedTracks = getLikedSongsAsTrack();

  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<Track[]>([]);
  const [showLikedSongs, setShowLikedSongs] = useState(false);
  const [savedMedia, setSavedMedia] = useState<any[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importName, setImportName] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'fetching' | 'resolving' | 'done' | 'error'>('idle');
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  const [playlistCovers, setPlaylistCovers] = useState<Record<string, string>>({});

  const fetchSavedMedia = useCallback(async () => {
    const allKeys = await AsyncStorage.getAllKeys();
    const savedKeys = allKeys.filter((key) => key.startsWith('saved_'));
    const savedItems = await Promise.all(
      savedKeys.map(async (key) => {
        const data = await AsyncStorage.getItem(key);
        return data ? JSON.parse(data) : null;
      })
    );
    setSavedMedia(savedItems.filter(Boolean));
  }, []);

  const handleRemoveSavedMedia = async (key: string) => {
    await AsyncStorage.removeItem(key);
    fetchSavedMedia();
  };

  const handleSavedMediaPress = (item: any) => {
    router.push(`/media/${item.type}/${item.id}?title=${encodeURIComponent(item.title)}&image=${encodeURIComponent(item.image)}`);
  };

  const refreshSelectedPlaylistTracks = async (playlistName: string) => {
    const updated = (await PlaylistStorage.getPlaylists()).find((pl) => pl.name === playlistName);
    if (!updated) {
      setSelectedPlaylist(null);
      setPlaylistTracks([]);
      return;
    }
    setSelectedPlaylist(updated);
    const tracks = await PlaylistStorage.getPlaylistTracks(updated);
    setPlaylistTracks(tracks);
  };

  const fetchPlaylists = useCallback(async () => {
    const pls = await PlaylistStorage.getPlaylists();
    const filteredPlaylists = pls.filter((pl) => pl.name !== 'offline');
    setPlaylists(filteredPlaylists);

    const covers: Record<string, string> = {};
    for (const pl of filteredPlaylists) {
      if (pl.trackIds.length > 0) {
        const track = await PlaylistStorage.getTrackData(pl.trackIds[0]);
        if (track && track.images) {
          covers[pl.name] = MusicAPI.getOptimalImage(track.images);
        }
      }
    }
    setPlaylistCovers(covers);
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchPlaylists();
      fetchSavedMedia();
    }, [fetchPlaylists, fetchSavedMedia])
  );

  const handlePlaylistPress = async (playlist: Playlist) => {
    await refreshSelectedPlaylistTracks(playlist.name);
  };

  const handleCreatePlaylist = async () => {
    setShowCreateModal(true);
  };

  const handleCreatePlaylistSubmit = async () => {
    if (!newPlaylistName.trim()) return;
    await PlaylistStorage.addPlaylist({
      name: newPlaylistName.trim(),
      cover: '',
      trackIds: [],
    });
    setNewPlaylistName('');
    setShowCreateModal(false);
    fetchPlaylists();
  };

  const handleImportSpotify = async () => {
    if (!importUrl.trim() || !importName.trim()) return;
    setImportStatus('fetching');
    setImportProgress({ current: 0, total: 0 });
    try {
      const result = await importSpotifyPlaylist(
        importUrl.trim(),
        importName.trim(),
        (msg, current, total) => {
          if (current !== undefined && total !== undefined) {
            setImportProgress({ current, total });
            if (current < total) {
              setImportStatus('resolving');
            } else {
              setImportStatus('done');
            }
          }
        }
      );
      setImportStatus(result.success ? 'done' : 'error');
    } catch (e) {
      console.error('Spotify import failed:', e);
      setImportStatus('error');
    }
  };

  const handleBackToLibrary = () => {
    setSelectedPlaylist(null);
    setShowLikedSongs(false);
    setPlaylistTracks([]);
  };

  const handleRemoveTrackFromPlaylist = async (trackId: string, playlistName: string) => {
    await PlaylistStorage.removeTrackFromPlaylist(trackId, playlistName);
    await fetchPlaylists();
    if (selectedPlaylist) await refreshSelectedPlaylistTracks(playlistName);
  };

  const handlePlaylistPlay = async (playlist: Playlist, shuffle = false) => {
    const tracks = await PlaylistStorage.getPlaylistTracks(playlist);
    if (tracks.length > 0) {
      let playTracks = tracks;
      if (shuffle) {
        playTracks = [...tracks].sort(() => Math.random() - 0.5);
      }
      handleTrackSelect(playTracks[0], playTracks, 0);
    }
  };

  const handleLikedSongsPlay = (shuffle = false) => {
    let playTracks = likedTracks;
    if (shuffle) {
      playTracks = [...likedTracks].sort(() => Math.random() - 0.5);
    }
    if (playTracks.length > 0) {
      handleTrackSelect(playTracks[0], playTracks, 0);
    }
  };

  const handleDeletePlaylist = async (playlist: Playlist) => {
    Alert.alert(
      'Delete Playlist',
      `Are you sure you want to delete the playlist "${playlist.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const all = await PlaylistStorage.getPlaylists();
            const updated = all.filter((pl) => pl.name !== playlist.name);
            await PlaylistStorage.savePlaylists(updated);
            fetchPlaylists();
          },
        },
      ]
    );
  };

  const discBtn = (icon: keyof typeof Ionicons.glyphMap, onPress?: () => void, label?: string) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: p.key,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={15} color={p.ink} />
    </TouchableOpacity>
  );

  /* ───────────── 单曲列表（我喜欢 / 歌单内） ───────────── */
  const renderTrackRow = (item: Track, index: number, list: Track[], opts?: { onRemove?: () => void }) => {
    const active = currentTrack?.id?.toString() === item.id?.toString();
    return (
      <StepRow
        key={`${item.id}-${index}`}
        palette={p}
        index={index + 1}
        name={item.title}
        caption={item.artist}
        state={active ? 'current' : 'plain'}
        icon={active ? (isPlaying ? 'volume-high' : 'pause') : undefined}
        value={MusicAPI.formatDuration((item.duration || 0) / 1000)}
        onPress={() => handleTrackSelect(item, list, index)}
        trailing={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => toggleLike(item)} hitSlop={10} style={{ paddingHorizontal: 6 }}>
              <Ionicons
                name={isLiked(item.id) ? 'heart' : 'heart-outline'}
                size={18}
                color={isLiked(item.id) ? p.ink : p.ink3}
              />
            </TouchableOpacity>
            {opts?.onRemove ? (
              <TouchableOpacity onPress={opts.onRemove} hitSlop={10} style={{ paddingHorizontal: 6 }}>
                <Ionicons name="remove-circle-outline" size={18} color={p.ink3} />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />
    );
  };

  /* ───────────── 我喜欢：Item page 形态 ───────────── */
  if (showLikedSongs) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
        <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />
        <View style={{ paddingTop: insets.top + 52 }}>
          <CentredHeader
            palette={p}
            title={t('library.liked_songs')}
            summary={`${likedTracks.length} ${likedTracks.length === 1 ? t('components.song') : t('components.songs')}`}
            onBack={handleBackToLibrary}
            actionIcon="shuffle"
            onAction={() => handleLikedSongsPlay(true)}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.margin, marginTop: 14, marginBottom: 10 }}>
            <OnyxPoster seed="liked-songs" hue={hueFor('liked')} width={96} height={54} r={radius.thumb} />
            <View style={{ flex: 1, marginLeft: space.inset }}>
              <NotchedRail
                palette={p}
                progress={buildCollectionTally(likedTracks.length).ratio}
                parts={6}
                height={3}
                gap={3}
              />
              <Text style={[t2.meta, { marginTop: 7 }]}>
                {likedTracks.length} saved · {MusicAPI.formatDuration(likedTracks.reduce((a, b) => a + (b.duration || 0), 0) / 1000)}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, marginBottom: 8 }}>
            <CapsuleButton
              palette={p}
              label={t('media.play_all')}
              icon="play"
              onPress={() => handleLikedSongsPlay(false)}
              disabled={likedTracks.length === 0}
            />
            <CapsuleButton
              palette={p}
              label={t('player.shuffle')}
              icon="shuffle"
              variant="key"
              onPress={() => handleLikedSongsPlay(true)}
              style={{ marginLeft: 8 }}
              disabled={likedTracks.length === 0}
            />
          </View>
          <FlatList
            data={likedTracks}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item, index }) => renderTrackRow(item, index, likedTracks)}
            ListEmptyComponent={<Text style={[t2.meta, { paddingHorizontal: space.margin, marginTop: 16 }]}>{t('components.no_liked_songs')}</Text>}
            contentContainerStyle={{ paddingBottom: 200, paddingTop: 6 }}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={8}
            initialNumToRender={12}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </SafeAreaView>
    );
  }

  /* ───────────── 歌单内：Item page 形态 ───────────── */
  if (selectedPlaylist) {
    const hue = hueFor(selectedPlaylist.name);
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
        <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />
        <View style={{ paddingTop: insets.top + 52, flex: 1 }}>
          <CentredHeader
            palette={p}
            title={selectedPlaylist.name}
            summary={`${selectedPlaylist.trackIds.length} ${t('components.songs')}`}
            onBack={handleBackToLibrary}
            actionIcon="shuffle"
            onAction={() => handlePlaylistPlay(selectedPlaylist, true)}
          />
          <View style={{ alignItems: 'center', marginTop: 16 }}>
            {(() => {
              const cover = (() => {
                if (selectedPlaylist.trackIds.length > 0) {
                  const lastId = selectedPlaylist.trackIds[selectedPlaylist.trackIds.length - 1];
                  const tr = [...likedTracks, ...playlistTracks].find((x) => x.id.toString() === lastId);
                  if (tr?.images) return MusicAPI.getOptimalImage(tr.images);
                }
                return null;
              })();
              const w = Math.min(360, 320);
              return cover ? (
                <View style={{ width: w, height: Math.round((w * 9) / 16), borderRadius: radius.stage, overflow: 'hidden' }}>
                  <OnyxPoster seed={selectedPlaylist.name} hue={hue} width={w} height={Math.round((w * 9) / 16)} r={radius.stage} />
                </View>
              ) : (
                <OnyxPoster seed={selectedPlaylist.name} hue={hue} width={w} height={Math.round((w * 9) / 16)} r={radius.stage} />
              );
            })()}
            <Text style={[t2.stage, { marginTop: 16, textAlign: 'center', paddingHorizontal: space.margin }]} numberOfLines={2}>
              {selectedPlaylist.name}
            </Text>
            <Text style={[t2.caps, { marginTop: 6, textAlign: 'center' }]}>
              Local playlist · {selectedPlaylist.trackIds.length} songs
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.margin, marginTop: 18 }}>
            <CapsuleButton palette={p} label={t('media.play_all')} icon="play" onPress={() => handlePlaylistPlay(selectedPlaylist, false)} />
            <CapsuleButton palette={p} label={t('player.shuffle')} icon="shuffle" variant="key" onPress={() => handlePlaylistPlay(selectedPlaylist, true)} style={{ marginLeft: 8 }} />
            <View style={{ flex: 1 }} />
            <SquareKey palette={p} icon="trash-outline" onPress={() => handleDeletePlaylist(selectedPlaylist)} accessibilityLabel="delete playlist" />
          </View>
          <FlatList
            data={playlistTracks}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item, index }) =>
              renderTrackRow(item, index, playlistTracks, {
                onRemove: () => handleRemoveTrackFromPlaylist(item.id.toString(), selectedPlaylist.name),
              })
            }
            ListEmptyComponent={<Text style={[t2.meta, { paddingHorizontal: space.margin, marginTop: 16 }]}>{t('components.no_tracks_playlist')}</Text>}
            contentContainerStyle={{ paddingBottom: 200, paddingTop: 8 }}
            extraData={playlistTracks}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={8}
            initialNumToRender={12}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </SafeAreaView>
    );
  }

  /* ───────────── 资料库首页：Item page ───────────── */
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 52, paddingBottom: 200 }}
      >
        <OverviewHeader
          palette={p}
          title={t('components.your_library')}
          subtitle={`${likedTracks.length + playlists.length + savedMedia.length} items · ${playlists.length} playlists`}
          discIcon="add"
          onDiscPress={handleCreatePlaylist}
        />

        {/* 四个方形键 */}
        <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, marginTop: 18, gap: 8 }}>
          <SquareKey palette={p} icon="play" caption={t('library.liked_songs')} onPress={() => setShowLikedSongs(true)} />
          <SquareKey palette={p} icon="add" caption={t('components.create_playlist')} onPress={handleCreatePlaylist} />
          <SquareKey palette={p} icon="cloud-download" caption="Spotify" onPress={() => { if (!isSpotifyImportConfigured()) { setImportStatus('error'); } setShowImportModal(true); }} />
          <SquareKey palette={p} icon="shuffle" caption={t('player.shuffle')} onPress={() => handleLikedSongsPlay(true)} />
        </View>

        {/* 我喜欢：tally row */}
        <View style={{ marginTop: 26 }}>
          <SectionHead palette={p} title={t('library.liked_songs')} count={`${likedTracks.length} songs`} onPress={() => setShowLikedSongs(true)} />
          <TallyRow
            palette={p}
            title={t('library.liked_songs')}
            uri={likedTracks[0]?.images?.large}
            seed="liked-songs"
            done={likedTracks.length}
            total={buildCollectionTally(likedTracks.length).total}
            onPress={() => setShowLikedSongs(true)}
          />
        </View>

        {/* 已保存的专辑 / 艺人 / 歌单：media rows */}
        {savedMedia.length > 0 ? (
          <View style={{ marginTop: 22 }}>
            <SectionHead palette={p} title={t('library.saved')} count={`${savedMedia.length} items`} />
            {savedMedia.slice(0, 6).map((item) => (
              <MediaRow
                key={`saved_${item.type}_${item.id}`}
                palette={p}
                title={item.title}
                owner={t(`media.${item.type}`)}
                meta="Saved"
                thumbUri={item.image}
                seed={`${item.type}-${item.id}`}
                hue={hueFor(item.id)}
                onPress={() => handleSavedMediaPress(item)}
                trailingIcon="close"
                onTrailingPress={() => handleRemoveSavedMedia(`saved_${item.type}_${item.id}`)}
              />
            ))}
          </View>
        ) : null}

        {/* 我的歌单：media rows（96×54 海报） */}
        <View style={{ marginTop: 22 }}>
          <SectionHead palette={p} title={'Playlists'} count={`${playlists.length}`} />
          {playlists.length === 0 ? (
            <Text style={[t2.meta, { paddingHorizontal: space.margin }]}>
              No playlists yet — create one to start collecting tracks.
            </Text>
          ) : (
            playlists.map((pl) => {
              const cover = playlistCovers[pl.name] ?? null;
              const hue = hueFor(pl.name);
              return (
                <MediaRow
                  key={pl.name}
                  palette={p}
                  compactThumb={96}
                  title={pl.name}
                  owner={`Local playlist · ${pl.trackIds.length} ${t('components.songs')}`}
                  meta=""
                  thumbUri={cover}
                  seed={pl.name}
                  hue={hue}
                  onPress={() => handlePlaylistPress(pl)}
                  trailingIcon="play"
                  onTrailingPress={() => handlePlaylistPlay(pl, false)}
                />
              );
            })
          )}
        </View>

        <View style={{ marginTop: 20, paddingHorizontal: space.margin }}>
          <CapsuleButton palette={p} label={t('components.create_playlist')} icon="add" onPress={handleCreatePlaylist} variant="key" fullWidth />
        </View>
      </ScrollView>

      {/* 新建歌单：30 圆角 sheet */}
      <Modal visible={showCreateModal} transparent animationType="fade" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
            <Text style={[t2.section, { marginBottom: 14, textAlign: 'center' }]}>{t('components.create_playlist')}</Text>
            <TextInput
              value={newPlaylistName}
              onChangeText={setNewPlaylistName}
              placeholder={t('components.playlist_name')}
              placeholderTextColor={p.ink3}
              style={[styles.field, { backgroundColor: p.page, color: p.ink }]}
            />
            <View style={{ marginTop: 16 }}>
              <CapsuleButton palette={p} label={t('common.continue') || 'Create'} fullWidth onPress={handleCreatePlaylistSubmit} />
            </View>
            <TouchableOpacity onPress={() => setShowCreateModal(false)} style={{ alignItems: 'center', paddingVertical: 12 }}>
              <Text style={{ color: p.ink2, fontSize: 15 }}>{t('components.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Spotify 导入：同一 sheet 形态 */}
      <Modal visible={showImportModal} transparent animationType="fade" onRequestClose={() => setShowImportModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
            <Text style={[t2.section, { marginBottom: 14, textAlign: 'center' }]}>Import from Spotify</Text>
            <TextInput
              value={importUrl}
              onChangeText={setImportUrl}
              placeholder="Playlist URL"
              placeholderTextColor={p.ink3}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.field, { backgroundColor: p.page, color: p.ink }]}
            />
            <TextInput
              value={importName}
              onChangeText={setImportName}
              placeholder="New playlist name"
              placeholderTextColor={p.ink3}
              style={[styles.field, { backgroundColor: p.page, color: p.ink, marginTop: 10 }]}
            />
            {importStatus !== 'idle' ? (
              <View style={{ marginTop: 14 }}>
                <Text style={[t2.meta]}>
                  {importStatus === 'fetching' && 'Fetching playlist…'}
                  {importStatus === 'resolving' && `Importing ${importProgress.current} of ${importProgress.total}…`}
                  {importStatus === 'done' && `Done — ${importProgress.current} tracks matched`}
                  {importStatus === 'error' && 'Could not import from that URL.'}
                </Text>
                <View style={{ marginTop: 8 }}>
                  <NotchedRail
                    palette={p}
                    progress={importProgress.total > 0 ? importProgress.current / importProgress.total : importStatus === 'done' ? 1 : 0.1}
                    parts={8}
                    height={3}
                    gap={3}
                  />
                </View>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', marginTop: 18 }}>
              <CapsuleButton
                palette={p}
                label={importStatus === 'done' || importStatus === 'error' ? 'Close' : 'Cancel'}
                variant="key"
                onPress={() => {
                  setShowImportModal(false);
                  if (importStatus !== 'fetching' && importStatus !== 'resolving') {
                    setImportStatus('idle');
                    setImportUrl('');
                    setImportName('');
                    fetchPlaylists();
                  }
                }}
              />
              {importStatus === 'idle' ? (
                <CapsuleButton palette={p} label="Import" onPress={handleImportSpotify} style={{ marginLeft: 8 }} />
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: space.xxl,
    paddingBottom: 34,
  },
  field: {
    height: 46,
    borderRadius: radius.row,
    paddingHorizontal: space.xl,
    fontSize: 15,
    fontWeight: '600',
  },
});
