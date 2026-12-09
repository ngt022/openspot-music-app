import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useThemeMode, ThemeModeProvider } from '@/hooks/theme-mode';
import { LikedSongsProvider } from '@/hooks/useLikedSongs';
import { useApiStatus } from '@/hooks/useApiStatus';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import '@/lib/i18n';
import * as SystemUI from 'expo-system-ui';
import { onyxDark } from '@/theme/onyx';

SplashScreen.preventAutoHideAsync();
// Onyx：从启动起就是纯黑仪表盘，不留白闪
SystemUI.setBackgroundColorAsync(onyxDark.page).catch(() => {});

function AppNavigation() {
  const { resolvedScheme } = useThemeMode();
  const { apiStatus, loading } = useApiStatus();
  const PROVIDER_KEY = 'openspot_provider_v1';

  useEffect(() => {
    const checkAndSwitchProvider = async () => {
      if (loading || !apiStatus) return;

      try {
        const currentProvider = await AsyncStorage.getItem(PROVIDER_KEY);
        if (!currentProvider) return;

        if (currentProvider === 'ytmusic' && apiStatus.ytmusic?.disabled) {
          await AsyncStorage.setItem(PROVIDER_KEY, 'saavn');
          console.log('Auto-switched provider from ytmusic to saavn (ytmusic disabled)');
        } else if (currentProvider === 'saavn' && apiStatus.saavn?.disabled) {
          await AsyncStorage.setItem(PROVIDER_KEY, 'ytmusic');
          console.log('Auto-switched provider from saavn to ytmusic (saavn disabled)');
        }
      } catch (error) {
        console.error('Failed to check/switch provider:', error);
      }
    };

    checkAndSwitchProvider();
  }, [apiStatus, loading]);

  return (
    <LikedSongsProvider>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'light'} />
    </LikedSongsProvider>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeModeProvider>
          <AppNavigation />
        </ThemeModeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}