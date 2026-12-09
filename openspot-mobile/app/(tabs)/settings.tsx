import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';

import { ThemeMode, useThemeMode } from '@/hooks/theme-mode';
import { useApiStatus } from '@/hooks/useApiStatus';
import { useToast } from '@/hooks/useToast';
import { hexToHue, hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { OnyxPoster } from '@/components/onyx/Poster';
import { CapsuleButton, NotchedRail, SquareKey, onyxText } from '@/components/onyx/Controls';
import { HueCard, OverviewHeader, SectionHead, StepRow } from '@/components/onyx/Rows';

const CURRENT_VERSION = '3.1.5';
const LINKEDIN_URL = 'https://www.linkedin.com/in/jash-gro/';
const TELEGRAM_URL = 'https://telegram.dog/deveIoper_x';
const INSTAGRAM_URL = 'https://www.instagram.com/jash_gro/';
const YOUTUBE_URL = 'https://www.youtube.com/@nerdsClub';
const TWITTER_URL = 'https://twitter.com/jash_gro';
const GITHUB_URL = 'https://github.com/BlackHatDevX';
const UPDATE_CONFIG_URL = 'https://raw.githubusercontent.com/BlackHatDevX/openspot-config/refs/heads/main/update-mobile.json';
const KWORD_URL = 'https://kworb.net/spotify/';
const REGION_OVERRIDE_KEY = 'openspot_region_override_v1';
const REGION_URL_MAP_KEY = 'openspot_region_url_map_v1';
const REGION_URL_MAP_TIMESTAMP_KEY = 'openspot_region_url_map_ts_v1';
const REGION_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LANGUAGE_KEY = 'openspot_language_v1';
const PROVIDER_KEY = 'openspot_provider_v1';
const TRENDING_ENABLED_KEY = 'openspot_trending_enabled_v1';
const ROTATING_COVER_KEY = 'openspot_rotating_cover_v1';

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

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const { mode, setMode } = useThemeMode();
  const { t, i18n } = useTranslation();

  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [region, setRegion] = useState<string>('auto');
  const [regionOptions, setRegionOptions] = useState<string[]>(['auto']);
  const [language, setLanguage] = useState<string>('en');
  const [provider, setProvider] = useState<string>('saavn');
  const [trendingEnabled, setTrendingEnabled] = useState<boolean>(true);
  const [rotatingCover, setRotatingCover] = useState<boolean>(true);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [isRegionModalOpen, setIsRegionModalOpen] = useState(false);
  const [updateConfig, setUpdateConfig] = useState<UpdateConfig | null>(null);
  const [showForceUpdate, setShowForceUpdate] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showBetaWarning, setShowBetaWarning] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<string | null>(null);
  const { isProviderDisabled } = useApiStatus();
  const { toastMessage, toastType, showToast } = useToast();

  const currentVersion = Constants.expoConfig?.version ?? CURRENT_VERSION;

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

  const platformUpdateConfig = updateConfig ? (Platform.OS === 'ios' ? updateConfig.ios : updateConfig.android) : null;

  const isVersionSupported = platformUpdateConfig
    ? compareVersions(currentVersion, platformUpdateConfig.min_supported_version) >= 0
    : true;

  const updateAvailable = platformUpdateConfig
    ? compareVersions(platformUpdateConfig.latest_version, currentVersion) > 0
    : false;

  const modeOptions: { label: string; value: ThemeMode }[] = [
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
    { label: 'Auto', value: 'auto' },
  ];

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

  const providerOptions: { label: string; value: string }[] = [
    { label: 'Saavn', value: 'saavn' },
    { label: 'YouTube (Beta)', value: 'ytmusic' },
  ];

  const loadRegionOptions = async () => {
    try {
      const response = await fetch(KWORD_URL);
      const html = await response.text();
      const regionMap: Record<string, string> = {};
      const regex = /<tr><td class="mp text">([^<]+)<\/td>\s*<td class="mp text">[\s\S]*?<a href="([^"]+)">Weekly<\/a>/g;
      let match;
      while ((match = regex.exec(html)) !== null) {
        const name = match[1].trim();
        regionMap[name] = `https://kworb.net/spotify/${match[2]}`;
      }
      await AsyncStorage.setItem(REGION_URL_MAP_KEY, JSON.stringify(regionMap));
      await AsyncStorage.setItem(REGION_URL_MAP_TIMESTAMP_KEY, Date.now().toString());
      const mergedOptions = ['auto', ...Object.keys(regionMap)];
      setRegionOptions(mergedOptions);
      setRegion((current) => (mergedOptions.includes(current) ? current : 'auto'));
    } catch (error) {
      console.error('Failed to load supported regions:', error);
    }
  };

  const checkForUpdates = useCallback(async () => {
    setIsCheckingUpdate(true);
    try {
      const res = await fetch(UPDATE_CONFIG_URL);
      const data: UpdateConfig = await res.json();
      setUpdateConfig(data);

      const platformConfig = Platform.OS === 'ios' ? data.ios : data.android;
      setLatestVersion(platformConfig.latest_version);

      const supported = compareVersions(currentVersion, platformConfig.min_supported_version) >= 0;
      const hasUpdate = compareVersions(platformConfig.latest_version, currentVersion) > 0;

      if (!supported || (platformConfig.force_update && hasUpdate)) {
        setShowForceUpdate(true);
      }
    } catch (error) {
      console.error('Update check failed:', error);
    } finally {
      setIsCheckingUpdate(false);
    }
  }, [currentVersion]);

  const refreshRegionOptionsIfStale = useCallback(async () => {
    try {
      const timestamp = await AsyncStorage.getItem(REGION_URL_MAP_TIMESTAMP_KEY);
      if (!timestamp || Date.now() - parseInt(timestamp, 10) > REGION_CACHE_TTL_MS) {
        await loadRegionOptions();
      }
    } catch {
      await loadRegionOptions();
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadAllSettings = async () => {
      try {
        const [storedRegion, storedLanguage, storedProvider, storedTrending, storedRotating, cachedMap] = await Promise.all([
          AsyncStorage.getItem(REGION_OVERRIDE_KEY),
          AsyncStorage.getItem(LANGUAGE_KEY),
          AsyncStorage.getItem(PROVIDER_KEY),
          AsyncStorage.getItem(TRENDING_ENABLED_KEY),
          AsyncStorage.getItem(ROTATING_COVER_KEY),
          AsyncStorage.getItem(REGION_URL_MAP_KEY),
        ]);

        if (!isMounted) return;

        if (storedRegion && storedRegion.trim()) setRegion(storedRegion);
        if (storedLanguage && storedLanguage.trim()) {
          setLanguage(storedLanguage);
          await i18n.changeLanguage(storedLanguage);
        }
        if (storedProvider && storedProvider.trim()) setProvider(storedProvider);
        if (storedTrending !== null) setTrendingEnabled(storedTrending === 'true');
        if (storedRotating !== null) setRotatingCover(storedRotating === 'true');

        if (cachedMap) {
          const parsed = JSON.parse(cachedMap);
          const merged = ['auto', ...Object.keys(parsed)];
          setRegionOptions(merged);
          setRegion((current) => (merged.includes(current) ? current : 'auto'));
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
      }

      if (isMounted) {
        await refreshRegionOptionsIfStale();
        void checkForUpdates();
      }
    };

    void loadAllSettings();

    return () => {
      isMounted = false;
    };
  }, [i18n, checkForUpdates, refreshRegionOptionsIfStale]);

  const handleRegionChange = async (nextRegion: string) => {
    setRegion(nextRegion);
    try {
      await AsyncStorage.setItem(REGION_OVERRIDE_KEY, nextRegion);
    } catch (error) {
      console.error('Failed to save region setting:', error);
    }
  };

  const handleLanguageChange = async (nextLanguage: string) => {
    setLanguage(nextLanguage);
    try {
      await AsyncStorage.setItem(LANGUAGE_KEY, nextLanguage);
      await i18n.changeLanguage(nextLanguage);
    } catch (error) {
      console.error('Failed to save language setting:', error);
    }
  };

  const handleProviderChange = async (nextProvider: string) => {
    if (isProviderDisabled(nextProvider as 'saavn' | 'ytmusic')) {
      showToast('Currently API is down. Please use Saavn.', 'error');
      return;
    }

    if (nextProvider === 'ytmusic' && provider !== 'ytmusic') {
      setPendingProvider(nextProvider);
      setShowBetaWarning(true);
      return;
    }

    setProvider(nextProvider);
    try {
      await AsyncStorage.setItem(PROVIDER_KEY, nextProvider);
    } catch (error) {
      console.error('Failed to save provider setting:', error);
    }
  };

  const handleBetaWarningProceed = async () => {
    if (pendingProvider) {
      setProvider(pendingProvider);
      try {
        await AsyncStorage.setItem(PROVIDER_KEY, pendingProvider);
      } catch (error) {
        console.error('Failed to save provider setting:', error);
      }
    }
    setShowBetaWarning(false);
    setPendingProvider(null);
  };

  const handleBetaWarningBack = () => {
    setShowBetaWarning(false);
    setPendingProvider(null);
  };

  const handleTrendingToggle = async (enabled: boolean) => {
    setTrendingEnabled(enabled);
    try {
      await AsyncStorage.setItem(TRENDING_ENABLED_KEY, String(enabled));
    } catch (error) {
      console.error('Failed to save trending setting:', error);
    }
  };

  const handleRotatingCoverToggle = async (enabled: boolean) => {
    setRotatingCover(enabled);
    try {
      await AsyncStorage.setItem(ROTATING_COVER_KEY, String(enabled));
    } catch (error) {
      console.error('Failed to save rotating cover setting:', error);
    }
  };

  /* 设置页的 hue card 用当前 provider 自己的色（真实条目 = 音源） */
  const providerHue = useMemo(() => hueFor(`provider-${provider}`), [provider]);
  const modeIndex = modeOptions.findIndex((m) => m.value === mode);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.page }]} edges={['left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 52, paddingBottom: 200 }}
      >
        <OverviewHeader
          palette={p}
          title={t('settings.settings')}
          subtitle={`v${currentVersion}${updateAvailable ? ' · update available' : ' · up to date'}`}
          discIcon="refresh"
          onDiscPress={checkForUpdates}
        />

        {/* Hue card 全版：当前音源 = 这一屏唯一的色 */}
        <View style={{ marginTop: 18 }}>
          <HueCard
            palette={p}
            hue={providerHue}
            kicker="Music source"
            title={provider === 'ytmusic' ? 'YouTube Music' : 'Saavn'}
            owner={provider === 'ytmusic' ? 'Beta channel' : 'Primary'}
            facts={`${languageOptions.find((o) => o.value === language)?.label ?? 'English'} · ${mode} appearance`}
            seed={`provider-${provider}`}
            actionIcon="swap-horizontal"
            onAction={() => handleProviderChange(provider === 'saavn' ? 'ytmusic' : 'saavn')}
            primaryLabel={provider === 'ytmusic' ? 'Switch to Saavn' : 'Switch to YouTube'}
            primaryIcon="swap-horizontal"
            onPrimary={() => handleProviderChange(provider === 'saavn' ? 'ytmusic' : 'saavn')}
            keys={[
              { icon: 'language', label: 'language', onPress: () => setIsLanguageModalOpen(true) },
              { icon: 'globe-outline', label: 'region', onPress: () => setIsRegionModalOpen(true) },
            ]}
            tiles={[
              { icon: 'options', label: 'Quality', value: provider === 'ytmusic' ? 'Auto' : '320 kbps' },
              { icon: 'cloud-offline', label: 'Offline', value: `${trendingEnabled ? 'On' : 'Off'}` },
              { icon: 'disc', label: 'Cover', value: rotatingCover ? 'Spin' : 'Still' },
            ]}
          />
        </View>

        {/* 外观：三个方形键，选中＝白底黑勾 */}
        <View style={{ marginTop: 24 }}>
          <SectionHead palette={p} title={t('settings.theme')} count={modeOptions[modeIndex]?.label ?? 'Auto'} />
          <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, gap: 8 }}>
            {modeOptions.map((opt) => (
              <SquareKey
                key={opt.value}
                palette={p}
                icon={opt.value === 'light' ? 'sunny' : opt.value === 'dark' ? 'moon' : 'phone-portrait'}
                caption={opt.label}
                active={mode === opt.value}
                onPress={() => setMode(opt.value)}
              />
            ))}
            <View style={{ flex: 1 }} />
            <SquareKey palette={p} icon="refresh" caption="Check" onPress={checkForUpdates} />
          </View>
        </View>

        {/* 音源：step row（当前／待选） */}
        <View style={{ marginTop: 24 }}>
          <SectionHead palette={p} title={t('settings.music_provider')} count={provider === 'ytmusic' ? 'Beta' : 'Stable'} />
          {providerOptions.map((opt, i) => {
            const active = provider === opt.value;
            return (
              <StepRow
                key={opt.value}
                palette={p}
                index={i + 1}
                name={opt.label}
                caption={opt.value === 'saavn' ? 'JioSaavn · full catalogue' : 'YouTube Music · experimental'}
                state={active ? 'done' : 'todo'}
                onPress={() => handleProviderChange(opt.value)}
                value={active ? 'Active' : undefined}
              />
            );
          })}
        </View>

        {/* 播放：开关做成方形键（开＝白底黑勾） */}
        <View style={{ marginTop: 20 }}>
          <SectionHead palette={p} title="Playback" />
          <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, gap: 8, marginBottom: 6 }}>
            <SquareKey
              palette={p}
              icon={rotatingCover ? 'checkmark' : 'disc'}
              caption="Spinning cover"
              active={rotatingCover}
              onPress={() => handleRotatingCoverToggle(!rotatingCover)}
            />
            <SquareKey
              palette={p}
              icon={trendingEnabled ? 'checkmark' : 'trending-up'}
              caption="Trending"
              active={trendingEnabled}
              onPress={() => handleTrendingToggle(!trendingEnabled)}
            />
          </View>
          <StepRow
            palette={p}
            icon="globe-outline"
            name={t('settings.region')}
            caption="For the trending chart"
            value={region === 'auto' ? t('settings.auto') : region}
            state="plain"
            onPress={async () => {
              await refreshRegionOptionsIfStale();
              setIsRegionModalOpen(true);
            }}
          />
          <StepRow
            palette={p}
            icon="language"
            name={t('settings.language')}
            caption="Interface language"
            value={languageOptions.find((o) => o.value === language)?.label ?? 'English'}
            state="plain"
            onPress={() => setIsLanguageModalOpen(true)}
          />
        </View>

        {/* 版本与分享 */}
        <View style={{ marginTop: 20 }}>
          <SectionHead palette={p} title={t('settings.version')} count={latestVersion ? `v${latestVersion}` : undefined} />
          <View style={{ paddingHorizontal: space.margin }}>
            <View style={{ marginBottom: 12 }}>
              <NotchedRail palette={p} progress={updateAvailable ? 0.5 : 1} parts={5} height={4} gap={4} />
              <Text style={[t2.meta, { marginTop: 8 }]}>
                Current v{currentVersion}
                {updateAvailable ? ` · latest v${latestVersion}` : ' · you are current'}
              </Text>
              {!isVersionSupported ? (
                <Text style={[t2.meta, { marginTop: 4, color: p.ink2 }]}>
                  This build is no longer supported — please update.
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row' }}>
              {updateAvailable && platformUpdateConfig ? (
                <CapsuleButton palette={p} label="Update now" icon="arrow-up" onPress={() => Linking.openURL(platformUpdateConfig.release_url)} />
              ) : (
                <CapsuleButton
                  palette={p}
                  label={isCheckingUpdate ? 'Checking…' : 'Check again'}
                  icon="refresh"
                  variant="key"
                  onPress={checkForUpdates}
                  disabled={isCheckingUpdate}
                />
              )}
              {platformUpdateConfig ? (
                <CapsuleButton palette={p} label="Changelog" variant="key" onPress={() => setShowChangelog(true)} style={{ marginLeft: 8 }} />
              ) : null}
            </View>
            <View style={{ marginTop: 10 }}>
              <CapsuleButton
                palette={p}
                label={t('settings.share_app')}
                icon="share-outline"
                variant="key"
                onPress={async () => {
                  const shareUrl =
                    platformUpdateConfig?.release_url ||
                    (Platform.OS === 'ios'
                      ? `https://github.com/BlackHatDevX/openspot-music-app/releases/download/v${currentVersion}/OpenSpot-${currentVersion}-release.ipa`
                      : `https://github.com/BlackHatDevX/openspot-music-app/releases/download/v${currentVersion}/OpenSpot-${currentVersion}-release.apk`);
                  try {
                    await Share.share({ message: `${t('settings.share_message')}\n\n${shareUrl}` });
                  } catch {
                    // cancelled
                  }
                }}
              />
            </View>
          </View>
        </View>

        {/* 关于作者：圆盘一排，白＝主链接 */}
        <View style={{ marginTop: 24 }}>
          <SectionHead palette={p} title={t('settings.connect')} count="5" />
          <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, gap: 8 }}>
            {[
              { icon: 'logo-github' as const, url: GITHUB_URL, label: 'github' },
              { icon: 'send' as const, url: TELEGRAM_URL, label: 'telegram' },
              { icon: 'logo-instagram' as const, url: INSTAGRAM_URL, label: 'instagram' },
              { icon: 'logo-twitter' as const, url: TWITTER_URL, label: 'twitter' },
              { icon: 'logo-linkedin' as const, url: LINKEDIN_URL, label: 'linkedin' },
            ].map((s) => (
              <TouchableOpacity
                key={s.label}
                onPress={() => Linking.openURL(s.url)}
                accessibilityRole="link"
                accessibilityLabel={s.label}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: p.key,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={s.icon} size={18} color={p.ink} />
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ paddingHorizontal: space.margin, marginTop: 20 }}>
            <Text style={[t2.caps, { textTransform: 'none', letterSpacing: 0, fontWeight: '500' }]}>
              Onyx Chapters · made by @jashgro · open source
            </Text>
          </View>
        </View>
      </ScrollView>

      {toastMessage ? (
        <View style={[styles.toast, { backgroundColor: p.sheet, borderColor: p.hairline }]}>
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: toastType === 'error' ? p.key : p.accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 10,
            }}
          >
            <Ionicons
              name={toastType === 'error' ? 'alert' : 'checkmark'}
              size={11}
              color={toastType === 'error' ? p.ink : p.onAccent}
            />
          </View>
          <Text style={{ color: p.ink, fontSize: 14, fontWeight: '600', flex: 1 }}>{toastMessage}</Text>
        </View>
      ) : null}

      {/* 语言 / 地区选择：通用 sheet */}
      <PickerSheet
        visible={isLanguageModalOpen}
        palette={p}
        title={t('settings.language')}
        items={languageOptions.map((o) => ({ value: o.value, label: o.label, sub: o.nativeLabel }))}
        value={language}
        onSelect={(v) => {
          void handleLanguageChange(v);
          setIsLanguageModalOpen(false);
        }}
        onClose={() => setIsLanguageModalOpen(false)}
      />

      <PickerSheet
        visible={isRegionModalOpen}
        palette={p}
        title={t('settings.region')}
        items={regionOptions.map((r) => ({ value: r, label: r === 'auto' ? t('settings.auto') : r }))}
        value={region}
        onSelect={(v) => {
          void handleRegionChange(v);
          setIsRegionModalOpen(false);
        }}
        onClose={() => setIsRegionModalOpen(false)}
      />

      {/* 强制更新 */}
      <Modal visible={showForceUpdate} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 14 }}>
              <Ionicons name="arrow-up" size={18} color={p.ink} />
            </View>
            <Text style={[t2.stage, { textAlign: 'center', marginBottom: 6 }]}>
              {!isVersionSupported ? 'Update required' : 'Update available'}
            </Text>
            <Text style={[t2.subtitle, { textAlign: 'center', marginBottom: 16 }]}>
              {!isVersionSupported
                ? `Your version (v${currentVersion}) is no longer supported. Minimum required: v${platformUpdateConfig?.min_supported_version}`
                : `A new version (v${platformUpdateConfig?.latest_version}) is available.`}
            </Text>
            {platformUpdateConfig?.changelog?.[platformUpdateConfig.latest_version] ? (
              <View style={{ backgroundColor: p.page, borderRadius: radius.row, padding: space.inset, marginBottom: 16 }}>
                <Text style={[t2.caps, { marginBottom: 8 }]}>What&apos;s new</Text>
                {platformUpdateConfig.changelog[platformUpdateConfig.latest_version].map((item, idx) => (
                  <Text key={idx} style={[t2.meta, { marginBottom: 4 }]}>• {item}</Text>
                ))}
              </View>
            ) : null}
            <CapsuleButton palette={p} label="Update now" fullWidth onPress={() => Linking.openURL(platformUpdateConfig?.release_url || '')} />
          </View>
        </View>
      </Modal>

      {/* Changelog */}
      <Modal visible={showChangelog} transparent animationType="fade" onRequestClose={() => setShowChangelog(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet, maxHeight: '78%' }]}>
            <Text style={[t2.section, { textAlign: 'center', marginBottom: 14 }]}>Changelog</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {platformUpdateConfig?.changelog &&
                Object.entries(platformUpdateConfig.changelog)
                  .sort(([a], [b]) => compareVersions(b, a))
                  .map(([version, items]) => (
                    <View key={version} style={{ marginBottom: 16 }}>
                      <Text style={[t2.rowTitle, { marginBottom: 6 }]}>v{version}</Text>
                      {items.map((item, idx) => (
                        <Text key={idx} style={[t2.meta, { marginBottom: 4 }]}>• {item}</Text>
                      ))}
                    </View>
                  ))}
            </ScrollView>
            <TouchableOpacity onPress={() => setShowChangelog(false)} style={{ alignItems: 'center', paddingVertical: 14 }}>
              <Text style={{ color: p.ink2, fontSize: 15 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Beta 提示 */}
      <Modal visible={showBetaWarning} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
            <Text style={[t2.stage, { textAlign: 'center', marginBottom: 8 }]}>{t('settings.beta_warning_title')}</Text>
            <Text style={[t2.subtitle, { textAlign: 'center', marginBottom: 16 }]}>{t('settings.beta_warning_description')}</Text>
            <TouchableOpacity
              onPress={() => Linking.openURL('https://t.me/openspot_music/15')}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}
            >
              <Text style={{ color: p.ink2, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' }}>
                {t('settings.beta_warning_link')}
              </Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row' }}>
              <CapsuleButton palette={p} label={t('settings.back')} variant="key" onPress={handleBetaWarningBack} style={{ flex: 1 }} />
              <CapsuleButton palette={p} label={t('settings.proceed')} onPress={handleBetaWarningProceed} style={{ flex: 1, marginLeft: 8 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function PickerSheet({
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
          <Text style={[tt.section, { textAlign: 'center', marginBottom: 14 }]}>{title}</Text>
          <FlatList
            data={items}
            keyExtractor={(item) => item.value}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const active = value === item.value;
              return (
                <TouchableOpacity
                  onPress={() => onSelect(item.value)}
                  style={{ height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.inset, borderRadius: 16 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[tt.rowTight]} numberOfLines={1}>{item.label}</Text>
                    {item.sub ? (
                      <Text style={[tt.caps, { marginTop: 1, textTransform: 'none', letterSpacing: 0 }]} numberOfLines={1}>
                        {item.sub}
                      </Text>
                    ) : null}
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
  toast: {
    position: 'absolute',
    top: 56,
    left: space.margin,
    right: space.margin,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingVertical: space.inset,
    borderRadius: radius.row,
    borderWidth: 1,
    zIndex: 100,
  },
});
