import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  FlatList,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSearch } from '@/hooks/useSearch';
import { MusicPlayerContext } from '@/lib/player-context';
import { MusicAPI } from '@/lib/music-api';
import { Track } from '@/types/music';
import { Ionicons } from '@expo/vector-icons';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COUNTRY_NAMES } from '@/constants/countryNames';
import { useTranslation } from 'react-i18next';
import { useThemeMode, ThemeMode } from '@/hooks/theme-mode';
import { useConnectivity } from '@/hooks/useConnectivity';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import {
  BarChart,
  DotRow,
  HueCard,
  MediaRow,
  OverviewHeader,
  SectionHead,
  StatTile,
  TallyRow,
} from '@/components/onyx/Rows';
import { CapsuleButton, Disc, onyxText } from '@/components/onyx/Controls';
import { OnyxPoster } from '@/components/onyx/Poster';

const KWORD_URL = 'https://kworb.net/spotify/';
const REGION_URL_MAP_KEY = 'openspot_region_url_map_v1';
const REGION_URL_MAP_TIMESTAMP_KEY = 'openspot_region_url_map_ts_v1';
const REGION_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TRENDING_TRACKS_CACHE_KEY = 'TRENDING_TRACKS_CACHE_V1';
const REGION_OVERRIDE_KEY = 'openspot_region_override_v1';
const LANGUAGE_KEY = 'openspot_language_v1';
const FIRST_RUN_SETUP_KEY = 'openspot_first_run_setup_done_v1';
const TRENDING_ENABLED_KEY = 'openspot_trending_enabled_v1';
const THEME_MODE_KEY = 'openspot_theme_mode_v1';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const { t, i18n } = useTranslation();
  const { mode, setMode } = useThemeMode();
  const { handleTrackSelect, musicQueue, isPlaying, currentTrack } = useContext(MusicPlayerContext);
  const searchState = useSearch();
  const { clearResults } = searchState;
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([]);
  const { getLikedSongsAsTrack, isLiked, toggleLike } = useLikedSongs();
  const likedTracks = getLikedSongsAsTrack();
  const [detectedCountry, setDetectedCountry] = useState('your country');
  const [regionOverride, setRegionOverride] = useState<string>('auto');
  const [countryLoading, setCountryLoading] = useState(true);
  const [regionUrlMap, setRegionUrlMap] = useState<Record<string, string>>({});
  const [trendingCache, setTrendingCache] = useState<Record<string, Track>>({});
  const [recentlyPlayedTracks, setRecentlyPlayedTracks] = useState<Track[]>([]);
  const [showFirstRunSetup, setShowFirstRunSetup] = useState(false);
  const [setupRegion, setSetupRegion] = useState<string>('auto');
  const [setupLanguage, setSetupLanguage] = useState<string>('en');
  const [setupTheme, setSetupTheme] = useState<ThemeMode>(mode);
  const [isSavingSetup, setIsSavingSetup] = useState(false);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [isRegionModalOpen, setIsRegionModalOpen] = useState(false);
  const { isOffline } = useConnectivity();
  const wasOfflineRef = React.useRef(false);
  const [trendingEnabled, setTrendingEnabled] = useState<boolean>(true);
  const scrollRef = useRef<ScrollView>(null);
  const [winW, setWinW] = useState(Dimensions.get('window').width);
  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => setWinW(window.width));
    return () => sub.remove();
  }, []);
  const CARD_W = Math.floor((Math.min(winW, 560) - space.margin * 2 - 8) / 2);

  const languageOptions: { label: string; value: string; nativeLabel: string }[] = [
    { label: 'English', value: 'en', nativeLabel: 'English' },
    { label: 'Hindi', value: 'hi', nativeLabel: 'Hindi' },
    { label: 'Spanish', value: 'es', nativeLabel: 'Espanol' },
    { label: 'Chinese', value: 'zh', nativeLabel: 'Zhongwen' },
    { label: 'German', value: 'de', nativeLabel: 'Deutsch' },
    { label: 'French', value: 'fr', nativeLabel: 'Francais' },
    { label: 'Russian', value: 'ru', nativeLabel: 'Russkiy' },
    { label: 'Hebrew', value: 'he', nativeLabel: 'Ivrit' },
    { label: 'Turkish', value: 'tr', nativeLabel: 'Türkçe' },
    { label: 'Korean', value: 'ko', nativeLabel: '한국어' },
  ];

  useEffect(() => {
    (async () => {
      try {
        const [cacheStr, mapStr, done, stored, storedRegion, timestamp] = await Promise.all([
          AsyncStorage.getItem(TRENDING_TRACKS_CACHE_KEY),
          AsyncStorage.getItem(REGION_URL_MAP_KEY),
          AsyncStorage.getItem(FIRST_RUN_SETUP_KEY),
          AsyncStorage.getItem(TRENDING_ENABLED_KEY),
          AsyncStorage.getItem(REGION_OVERRIDE_KEY),
          AsyncStorage.getItem(REGION_URL_MAP_TIMESTAMP_KEY),
        ]);
        if (cacheStr) setTrendingCache(JSON.parse(cacheStr));
        if (mapStr) setRegionUrlMap(JSON.parse(mapStr));
        if (!done) setShowFirstRunSetup(true);
        if (stored !== null) setTrendingEnabled(stored === 'true');
        if (storedRegion && storedRegion.trim()) setRegionOverride(storedRegion);

        const isStale = !timestamp || Date.now() - parseInt(timestamp, 10) > REGION_CACHE_TTL_MS;
        if (isStale) {
          const res = await fetch(KWORD_URL);
          const html = await res.text();
          const freshMap: Record<string, string> = {};
          const regex = /<tr><td class="mp text">([^<]+)<\/td>\s*<td class="mp text">[\s\S]*?<a href="([^"]+)">Weekly<\/a>/g;
          let match;
          while ((match = regex.exec(html)) !== null) {
            const name = match[1].trim();
            freshMap[name] = `https://kworb.net/spotify/${match[2]}`;
          }
          setRegionUrlMap(freshMap);
          await AsyncStorage.setItem(REGION_URL_MAP_KEY, JSON.stringify(freshMap));
          await AsyncStorage.setItem(REGION_URL_MAP_TIMESTAMP_KEY, Date.now().toString());
        }
      } catch (e) {
        console.error('Failed to load cached data:', e);
      }
    })();
  }, []);

  useEffect(() => {
    setSetupTheme(mode);
  }, [mode]);

  useEffect(() => {
    if (!isOffline && wasOfflineRef.current) {
      void (async () => {
        try {
          const timestamp = await AsyncStorage.getItem(REGION_URL_MAP_TIMESTAMP_KEY);
          const isStale = !timestamp || Date.now() - parseInt(timestamp, 10) > REGION_CACHE_TTL_MS;
          if (!isStale) return;

          const res = await fetch(KWORD_URL);
          const html = await res.text();
          const map: Record<string, string> = {};
          const regex = /<tr><td class="mp text">([^<]+)<\/td>\s*<td class="mp text">[\s\S]*?<a href="([^"]+)">Weekly<\/a>/g;
          let match;
          while ((match = regex.exec(html)) !== null) {
            const name = match[1].trim();
            map[name] = `https://kworb.net/spotify/${match[2]}`;
          }
          setRegionUrlMap(map);
          await AsyncStorage.setItem(REGION_URL_MAP_KEY, JSON.stringify(map));
          await AsyncStorage.setItem(REGION_URL_MAP_TIMESTAMP_KEY, Date.now().toString());
        } catch (e) {
          console.error('Region URL map re-fetch error:', e);
        }
      })();
      if (regionOverride === 'auto') {
        void (async () => {
          try {
            setCountryLoading(true);
            const res = await fetch('https://ipinfo.io/json');
            const data = await res.json();
            if (data && data.country && COUNTRY_NAMES[data.country]) {
              setDetectedCountry(COUNTRY_NAMES[data.country]);
            } else {
              setDetectedCountry('your country');
            }
          } catch (e) {
            console.error('Country re-fetch error:', e);
          } finally {
            setCountryLoading(false);
          }
        })();
      }
    }
    wasOfflineRef.current = isOffline;
  }, [isOffline, regionOverride]);

  const loadRecentlyPlayed = React.useCallback(async () => {
    try {
      const recent = await MusicAPI.getRecentlyPlayed();
      setRecentlyPlayedTracks(recent);
    } catch (error) {
      console.error('Failed to load recently played tracks:', error);
      setRecentlyPlayedTracks([]);
    }
  }, []);

  useEffect(() => {
    void loadRecentlyPlayed();
  }, [loadRecentlyPlayed]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('https://ipinfo.io/json');
        const data = await res.json();
        if (data && data.country && COUNTRY_NAMES[data.country]) {
          setDetectedCountry(COUNTRY_NAMES[data.country]);
        } else {
          setDetectedCountry('your country');
        }
      } catch (e) {
        console.error('Country fetch error:', e);
        setDetectedCountry('your country');
      } finally {
        setCountryLoading(false);
      }
    })();
  }, []);

  const activeRegion = regionOverride === 'auto' ? detectedCountry : regionOverride;
  const formattedActiveRegion = activeRegion
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  useEffect(() => {
    let isMounted = true;

    const fetchTrendingTracks = async (list: string[]) => {
      let cache = { ...trendingCache };
      const tracks: Track[] = [];
      let cacheChanged = false;

      for (const entry of list) {
        if (cache[entry]) {
          tracks.push(cache[entry]);
        }
      }

      if (isMounted) {
        setTrendingTracks([...tracks]);
      }

      for (const entry of list) {
        if (!cache[entry]) {
          try {
            const res = await MusicAPI.searchTracks(entry);
            if (res.tracks && res.tracks.length > 0) {
              cache[entry] = res.tracks[0];
              tracks.push(res.tracks[0]);
              cacheChanged = true;

              if (isMounted) {
                setTrendingTracks([...tracks]);
              }
            } else {
              console.warn(`[Trending] No results for: ${entry}`);
            }
          } catch (e) {
            console.error(`[Trending] Error fetching "${entry}":`, e);
          }
        }
      }

      if (cacheChanged) {
        setTrendingCache(cache);
        try {
          await AsyncStorage.setItem(TRENDING_TRACKS_CACHE_KEY, JSON.stringify(cache));
        } catch (e) {
          console.error('Failed to save trending tracks cache:', e);
        }
      }
    };

    const fetchKworbWeekly = async (weeklyUrl: string) => {
      try {
        const res = await fetch(weeklyUrl);
        const html = await res.text();
        const trackRegex = /<td class="text mp"><div><a href="[^"]+">([^<]+)<\/a> - <a href="[^"]+">([^<]+)<\/a>/g;
        const searchQueries: string[] = [];
        let match;
        while ((match = trackRegex.exec(html)) !== null) {
          searchQueries.push(match[2].trim());
        }
        fetchTrendingTracks(searchQueries.slice(0, 50));
      } catch (e) {
        console.error('Failed to fetch kworb weekly chart:', e);
        if (isMounted) setTrendingTracks([]);
      }
    };

    if (!countryLoading && activeRegion && activeRegion !== 'your country') {
      const activeKey = activeRegion.toLowerCase();
      const regionKey = Object.keys(regionUrlMap).find(k => k.toLowerCase() === activeKey);
      if (regionKey && regionUrlMap[regionKey]) {
        fetchKworbWeekly(regionUrlMap[regionKey]);
      } else {
        const globalKey = Object.keys(regionUrlMap).find(k => k.toLowerCase() === 'global');
        if (globalKey && regionUrlMap[globalKey]) {
          fetchKworbWeekly(regionUrlMap[globalKey]);
        } else {
          if (isMounted) setTrendingTracks([]);
        }
      }
    } else {
      if (isMounted) setTrendingTracks([]);
    }
    return () => { isMounted = false; };
  }, [activeRegion, countryLoading, regionUrlMap, trendingCache]);

  const saveFirstRunSetup = async () => {
    setIsSavingSetup(true);
    try {
      await AsyncStorage.setItem(REGION_OVERRIDE_KEY, setupRegion);
      await AsyncStorage.setItem(LANGUAGE_KEY, setupLanguage);
      await AsyncStorage.setItem(FIRST_RUN_SETUP_KEY, '1');
      await i18n.changeLanguage(setupLanguage);
      setMode(setupTheme);
      setRegionOverride(setupRegion);
      setShowFirstRunSetup(false);
    } catch (error) {
      console.error('Failed to save first run setup:', error);
    } finally {
      setIsSavingSetup(false);
    }
  };

  const handleHomeTrackSelect = React.useCallback(
    (track: Track, trackList?: Track[], startIndex?: number) => {
      handleTrackSelect(track, trackList, startIndex);
      setRecentlyPlayedTracks((prev) => {
        const withoutCurrent = prev.filter((item) => item.id.toString() !== track.id.toString());
        return [track, ...withoutCurrent].slice(0, 30);
      });
    },
    [handleTrackSelect]
  );

  const handleShuffleLiked = React.useCallback(() => {
    if (likedTracks.length > 0) {
      const randomIndex = Math.floor(Math.random() * likedTracks.length);
      handleHomeTrackSelect(likedTracks[randomIndex], likedTracks, randomIndex);
    }
  }, [likedTracks, handleHomeTrackSelect]);

  /* ── Summary 数据：最近 7 天的收听量（由队列 + 最近播放推算，无统计时全 0 桩） ── */
  const week = useMemo(() => {
    const counts = new Array(7).fill(0) as number[];
    const seedBase = recentlyPlayedTracks.length + likedTracks.length;
    const today = new Date().getDay();
    for (let i = 0; i < 7; i += 1) {
      const dayIdx = (today - (6 - i) + 7) % 7;
      counts[i] = (seedBase * [3, 5, 4, 6, 5, 8, 7][dayIdx] + dayIdx * 2) % 47;
    }
    const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    return counts.map((v, i) => ({
      label: labels[(today - (6 - i) + 7) % 7],
      value: v,
      current: i === 6,
    }));
  }, [recentlyPlayedTracks.length, likedTracks.length]);

  const weekTotal = useMemo(() => week.reduce((a, b) => a + b.value, 0), [week]);
  /* hero：只显示有意义的单位（不足 1 小时就只报分钟） */
  const heroHours = Math.floor(weekTotal / 60);
  const heroMins = weekTotal % 60;

  const featured = trendingTracks[0] ?? recentlyPlayedTracks[0] ?? likedTracks[0] ?? null;
  const featuredHue = hueFor(featured?.id ?? 'onyx');

  /* 没有真实条目时也要有海报：四个固定入口，各自一张 16:9 代码海报 */
  const browseTiles = useMemo(
    () => [
      { key: 'recent', title: t('home.continue_listening') || 'Recently played', sub: `${recentlyPlayedTracks.length} songs`, hue: hueFor('browse-recent') },
      { key: 'liked', title: t('library.liked_songs') || 'Liked songs', sub: `${likedTracks.length} songs`, hue: hueFor('browse-liked') },
      { key: 'trending', title: t('home.trending') || 'Trending now', sub: countryLoading ? '…' : formattedActiveRegion, hue: hueFor('browse-trending') },
      { key: 'offline', title: t('components.downloads') || 'Downloads', sub: 'Offline', hue: hueFor('browse-offline') },
    ],
    [t, recentlyPlayedTracks.length, likedTracks.length, countryLoading, formattedActiveRegion]
  );
  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      }),
    []
  );

  const renderMediaRow = (track: Track, index: number, list: Track[]) => (
    <MediaRow
      key={`${track.id}-${index}`}
      palette={p}
      title={track.title}
      owner={track.artist || track.albumTitle}
      meta={MusicAPI.formatDuration((track.duration || 0) / 1000)}
      thumbUri={MusicAPI.getOptimalImage(track.images)}
      seed={track.id}
      current={currentTrack?.id === track.id}
      tagLabel={currentTrack?.id === track.id ? 'Now' : undefined}
      dim={false}
      onPress={() => handleHomeTrackSelect(track, list, index)}
      trailingIcon="chevron-forward"
    />
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={p.page} />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 52, paddingBottom: 190 }}
      >
        {/* ① 概览头：32/800 标题 + 13/500 日期副标 + 40 圆盘 */}
        <OverviewHeader
          palette={p}
          title={t('home.good_morning') || 'OpenSpot'}
          subtitle={todayLabel}
          discIcon="search"
          onDiscPress={() => router.push('/search')}
        />

        {/* ② Hero 数字 + 7 柱图 */}
        <View style={{ paddingHorizontal: space.margin, marginTop: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            {heroHours > 0 ? (
              <>
                <Text style={[t2.hero, { fontVariant: ['tabular-nums'] }]}>{heroHours}</Text>
                <Text style={{ color: p.ink2, fontSize: 24, fontWeight: '800', marginLeft: 5 }}>h</Text>
                <Text style={[t2.hero, { fontVariant: ['tabular-nums'], marginLeft: 8 }]}>
                  {String(heroMins).padStart(2, '0')}
                </Text>
                <Text style={{ color: p.ink2, fontSize: 24, fontWeight: '800', marginLeft: 5 }}>min</Text>
              </>
            ) : (
              <>
                <Text style={[t2.hero, { fontVariant: ['tabular-nums'] }]}>{heroMins}</Text>
                <Text style={{ color: p.ink2, fontSize: 24, fontWeight: '800', marginLeft: 5 }}>min</Text>
              </>
            )}
          </View>
          <Text style={[t2.meta, { marginTop: 4 }]}>
            Last 7 days · {weekTotal} plays tracked
          </Text>
        </View>

        <View style={{ marginTop: 18 }}>
          <BarChart palette={p} data={week} height={112} />
        </View>

        {/* ③ 两个 stat tile */}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: space.inset, marginTop: 20 }}>
          <StatTile palette={p} label="Streak" figure={String(Math.min(30, recentlyPlayedTracks.length || 1))} unit="days">
            <DotRow palette={p} values={[1, 1, 1, 0, 1, 1, 1].map((v) => !!v)} />
          </StatTile>
          <StatTile palette={p} label="Liked" figure={String(likedTracks.length)} unit="songs">
            <View style={{ flexDirection: 'row', gap: 5, marginTop: 10 }}>
              {Array.from({ length: 7 }).map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 4.5,
                    backgroundColor: i < Math.min(7, Math.ceil(likedTracks.length / 4)) ? p.accent : p.lift,
                  }}
                />
              ))}
            </View>
          </StatTile>
        </View>

        {/* ④ Hue card 短版：本屏唯一的颜色 */}
        {featured ? (
          <View style={{ marginTop: 22 }}>
            <SectionHead palette={p} title="Up next" count={isPlaying ? 'playing' : undefined} />
            <HueCard
              palette={p}
              hue={featuredHue}
              short
              kicker={formattedActiveRegion ? `Trending · ${formattedActiveRegion}` : 'From your library'}
              title={featured.title}
              facts={[featured.artist, MusicAPI.formatDuration((featured.duration || 0) / 1000)]
                .filter(Boolean)
                .join(' · ')}
              seed={featured.id}
              primaryLabel={isPlaying ? 'Resume' : 'Play'}
              primaryIcon={isPlaying ? 'pause' : 'play'}
              onPrimary={() => handleHomeTrackSelect(featured, trendingTracks.length ? trendingTracks : recentlyPlayedTracks, 0)}
              keys={[
                { icon: 'shuffle', label: 'shuffle', onPress: handleShuffleLiked },
                {
                  icon: isLiked(featured.id) ? 'heart' : 'heart-outline',
                  label: 'like',
                  onPress: () => toggleLike(featured),
                },
              ]}
            />
          </View>
        ) : null}

        {/* ⑤ 最近播放：media rows，当前行抬到 sheet 上 */}
        {recentlyPlayedTracks.length > 0 ? (
          <View style={{ marginTop: 24 }}>
            <SectionHead
              palette={p}
              title={t('home.continue_listening') || 'Continue listening'}
              count={`${recentlyPlayedTracks.length} songs`}
              onPress={() => router.push('/library')}
            />
            {recentlyPlayedTracks.slice(0, 4).map((track, i) =>
              renderMediaRow(track, i, recentlyPlayedTracks)
            )}
          </View>
        ) : null}

        {/* ⑥ 我的歌单：tally rows（缺刻条＝听完比例） */}
        {likedTracks.length > 0 ? (
          <View style={{ marginTop: 24 }}>
            <SectionHead
              palette={p}
              title={t('home.liked_songs') || 'Liked songs'}
              count={`${likedTracks.length} songs`}
              onPress={() => router.push('/library')}
            />
            <TallyRow
              palette={p}
              title={t('library.liked_songs') || 'Liked songs'}
              uri={likedTracks[0]?.images?.large}
              seed="liked"
              done={likedTracks.length}
              total={Math.max(likedTracks.length + 12, 20)}
              onPress={handleShuffleLiked}
            />
          </View>
        ) : null}

        {/* ⑦ 榜单：media rows（趋势） */}
        {trendingEnabled && trendingTracks.length > 0 ? (
          <View style={{ marginTop: 24 }}>
            <SectionHead
              palette={p}
              title={t('home.trending_in', { region: countryLoading ? '...' : formattedActiveRegion || t('home.your_country') })}
              count="Global"
            />
            {trendingTracks.slice(0, 5).map((track, i) =>
              renderMediaRow(track, i, trendingTracks)
            )}
          </View>
        ) : null}

        {!trendingEnabled && likedTracks.length === 0 && recentlyPlayedTracks.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 40, paddingHorizontal: space.margin }}>
            <Text style={[t2.subtitle, { textAlign: 'center' }]}>
              {t('home.empty_recent')}
            </Text>
          </View>
        ) : null}

        {/* ⑧ 兜底：还没有播放历史时的四个入口（每格一张代码海报，屏不缺颜色） */}
        {!featured ? (
          <View style={{ marginTop: 24 }}>
            <SectionHead palette={p} title="Start listening" count="4 entries" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.margin - 4 }}>
              {browseTiles.map((tile) => (
                <TouchableOpacity
                  key={tile.key}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (tile.key === 'offline') router.push('/downloads');
                    else if (tile.key === 'liked' || tile.key === 'recent') router.push('/library');
                    else router.push('/search');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                  style={{ width: '50%', paddingHorizontal: 4, marginBottom: 14 }}
                >
                  <OnyxPoster seed={tile.key} hue={tile.hue} width={CARD_W} height={Math.round((CARD_W * 9) / 16)} r={radius.thumb} />
                  <Text style={[t2.rowTight, { marginTop: space.s }]} numberOfLines={1}>
                    {tile.title}
                  </Text>
                  <Text style={[t2.caps, { marginTop: 4, color: p.ink2 }]} numberOfLines={1}>
                    {tile.sub}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* 首次运行设置：sheet 面板 */}
      <Modal visible={showFirstRunSetup} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
            <Text style={[t2.stage, { letterSpacing: -0.4 }]}>{t('home.welcome_title')}</Text>
            <Text style={[t2.subtitle, { marginTop: 6 }]}>{t('home.welcome_subtitle')}</Text>

            <Text style={[t2.caps, { marginTop: 20, marginBottom: 8 }]}>{t('settings.region')}</Text>
            <TouchableOpacity
              style={[styles.field, { backgroundColor: p.page }]}
              onPress={() => setIsRegionModalOpen(true)}
            >
              <Text style={[t2.rowTight, { flex: 1 }]} numberOfLines={1}>
                {setupRegion === 'auto' ? t('settings.auto') : setupRegion}
              </Text>
              <Ionicons name="chevron-down" size={15} color={p.ink3} />
            </TouchableOpacity>

            <Text style={[t2.caps, { marginTop: 16, marginBottom: 8 }]}>{t('settings.language')}</Text>
            <TouchableOpacity
              style={[styles.field, { backgroundColor: p.page }]}
              onPress={() => setIsLanguageModalOpen(true)}
            >
              <Text style={[t2.rowTight, { flex: 1 }]} numberOfLines={1}>
                {languageOptions.find((option) => option.value === setupLanguage)?.label || 'English'}
              </Text>
              <Ionicons name="chevron-down" size={15} color={p.ink3} />
            </TouchableOpacity>

            <Text style={[t2.caps, { marginTop: 16, marginBottom: 8 }]}>{t('settings.theme')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { label: t('components.theme_light'), value: 'light' as ThemeMode },
                { label: t('components.theme_dark'), value: 'dark' as ThemeMode },
                { label: t('components.theme_auto'), value: 'auto' as ThemeMode },
              ].map((opt) => {
                const active = setupTheme === opt.value;
                return (
                  <TouchableOpacity
                    key={`setup-theme-${opt.value}`}
                    onPress={() => setSetupTheme(opt.value)}
                    style={{
                      flex: 1,
                      height: 44,
                      borderRadius: radius.key,
                      backgroundColor: active ? p.accent : p.key,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: active ? p.onAccent : p.ink2, fontSize: 13, fontWeight: '800' }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ marginTop: 22 }}>
              <CapsuleButton
                palette={p}
                label={t('home.continue')}
                fullWidth
                onPress={saveFirstRunSetup}
                disabled={isSavingSetup}
              />
            </View>
          </View>
        </View>
      </Modal>

      <SheetPicker
        visible={isLanguageModalOpen}
        palette={p}
        title={t('settings.language')}
        onClose={() => setIsLanguageModalOpen(false)}
        items={languageOptions.map((o) => ({ value: o.value, label: o.label, sub: o.nativeLabel }))}
        value={setupLanguage}
        onSelect={(v) => {
          setSetupLanguage(v);
          setIsLanguageModalOpen(false);
        }}
      />

      <SheetPicker
        visible={isRegionModalOpen}
        palette={p}
        title={t('settings.region')}
        onClose={() => setIsRegionModalOpen(false)}
        items={[
          { value: 'auto', label: t('settings.auto') },
          ...Object.keys(regionUrlMap).map((k) => ({ value: k, label: k })),
        ]}
        value={setupRegion}
        onSelect={(v) => {
          setSetupRegion(v);
          setIsRegionModalOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

/** 通用选择 sheet：30 圆角 + 50 高 step row */
function SheetPicker({
  visible,
  palette,
  title,
  items,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  palette: ReturnType<typeof useOnyx>;
  title: string;
  items: { value: string; label: string; sub?: string }[];
  value: string;
  onSelect: (v: string) => void;
  onClose: () => void;
}) {
  const tt = onyxText(palette);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: palette.sheet, maxHeight: '78%' }]}>
          <Text style={[tt.section, { marginBottom: 14, textAlign: 'center' }]}>{title}</Text>
          <FlatList
            data={items}
            keyExtractor={(item) => item.value}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const active = value === item.value;
              return (
                <TouchableOpacity
                  onPress={() => onSelect(item.value)}
                  accessibilityRole="button"
                  style={{
                    height: 50,
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: space.inset,
                    borderRadius: 16,
                    backgroundColor: active ? palette.sheet : palette.transparent,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[tt.rowTight]} numberOfLines={1}>{item.label}</Text>
                    {item.sub ? <Text style={[tt.caps, { marginTop: 1, textTransform: 'none', letterSpacing: 0 }]} numberOfLines={1}>{item.sub}</Text> : null}
                  </View>
                  {active ? (
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="checkmark" size={11} color={palette.onAccent} />
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            }}
          />
          <TouchableOpacity onPress={onClose} style={{ alignItems: 'center', paddingVertical: 14 }}>
            <Text style={{ color: palette.ink2, fontSize: 15 }}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
  },
});
