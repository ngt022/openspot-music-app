/* Jest 全局桩：原生模块在 Node 里没有实现，按需 mock 掉 */

// AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// 播放器（原生）
jest.mock('react-native-track-player', () => ({
  __esModule: true,
  default: {
    setupPlayer: jest.fn(() => Promise.resolve()),
    updateOptions: jest.fn(() => Promise.resolve()),
    reset: jest.fn(() => Promise.resolve()),
    add: jest.fn(() => Promise.resolve()),
    play: jest.fn(() => Promise.resolve()),
    pause: jest.fn(() => Promise.resolve()),
    stop: jest.fn(() => Promise.resolve()),
    seekTo: jest.fn(() => Promise.resolve()),
    setVolume: jest.fn(() => Promise.resolve()),
    setRepeatMode: jest.fn(() => Promise.resolve()),
    getRepeatMode: jest.fn(() => Promise.resolve(0)),
    getActiveTrack: jest.fn(() => Promise.resolve(null)),
    getQueue: jest.fn(() => Promise.resolve([])),
    remove: jest.fn(() => Promise.resolve()),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  Capability: { Play: 1, Pause: 2, SkipToNext: 3, SkipToPrevious: 4, SeekTo: 5, Stop: 6 },
  Event: { PlaybackQueueEnded: 'PlaybackQueueEnded', PlaybackState: 'PlaybackState', PlaybackActiveTrackChanged: 'PlaybackActiveTrackChanged' },
  State: { Playing: 'playing', Paused: 'paused' },
  RepeatMode: { Off: 0, Track: 1, Queue: 2 },
  useProgress: () => ({ position: 0, duration: 0 }),
}));

// 文件系统
jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///documents/',
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: false })),
  deleteAsync: jest.fn(() => Promise.resolve()),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  downloadAsync: jest.fn(() => Promise.resolve({ uri: 'file:///x.mp3' })),
  createDownloadResumable: jest.fn(() => ({
    downloadAsync: jest.fn(() => Promise.resolve({ uri: 'file:///x.mp3' })),
    cancelAsync: jest.fn(() => Promise.resolve()),
  })),
  FileSystemSessionType: { BACKGROUND: 1, FOREGROUND: 0 },
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  return {
    GestureHandlerRootView: View,
    FlatList: require('react-native').FlatList,
  };
});
jest.mock('@sharcoux/slider', () => ({ Slider: 'Slider' }));
