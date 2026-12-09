import React, { useContext, useEffect, useRef } from 'react';
import { View, StyleSheet, StatusBar, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSearch } from '@/hooks/useSearch';
import { SearchResults } from '@/components/SearchResults';
import { SearchField, TypeSegments } from '@/components/onyx/SearchField';
import { MusicPlayerContext } from '@/lib/player-context';
import { useLocalSearchParams } from 'expo-router';
import { useOnyx, space } from '@/theme/onyx';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function SearchScreen() {
  const searchState = useSearch();
  const { setQuery, setSearchType, searchTracks } = searchState;
  const { handleTrackSelect, musicQueue, isPlaying, currentTrack } = useContext(MusicPlayerContext);
  const p = useOnyx();
  const params = useLocalSearchParams();
  const lastQRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const q = params.q;
    if (!q || typeof q !== 'string') {
      lastQRef.current = undefined;
      return;
    }
    if (q === lastQRef.current) return;

    lastQRef.current = q;
    setQuery(q);
    const type = params.type;
    if (type && typeof type === 'string') {
      setSearchType(type as 'track' | 'album' | 'artist' | 'playlist');
    }
    searchTracks(q, type as 'track' | 'album' | 'artist' | 'playlist');
  }, [params.q, params.type, setQuery, setSearchType, searchTracks]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />

      {/* 居中头：38 圆盘 + 18/800 标题 + 结果数 */}
      <View style={styles.header}>
        <SearchField palette={p} value={searchState.query} onChange={searchState.setQuery} onSubmit={() => searchState.searchTracks(searchState.query, searchState.searchType)} />
      </View>
      <TypeSegments
        palette={p}
        value={searchState.searchType}
        onChange={(type) => {
          searchState.setSearchType(type);
          if (searchState.query.trim()) searchState.searchTracks(searchState.query, type);
        }}
      />

      <View style={styles.mainContent}>
        <SearchResults
          searchState={searchState}
          onTrackSelect={handleTrackSelect}
          onAddToQueue={musicQueue.addToQueue}
          isPlaying={isPlaying}
          currentTrack={currentTrack}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: space.xl,
    paddingTop: 8,
  },
  mainContent: {
    flex: 1,
    paddingTop: space.s,
  },
});
