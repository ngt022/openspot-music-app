import { createContext } from 'react';
import type { useMusicQueue } from '@/hooks/useMusicQueue';
import type { Track } from '@/types/music';

/**
 * 播放队列上下文单独放一个模块：
 * 屏幕和 now bar 都要用它，放在 layout 里会形成 components → app 的循环依赖。
 */
export interface MusicPlayerContextType {
  musicQueue: ReturnType<typeof useMusicQueue>;
  isPlaying: boolean;
  currentTrack: Track | null;
  handleTrackSelect: (track: Track, trackList?: Track[], startIndex?: number) => void;
  handleQueueTrackSelect: (track: Track, index: number) => void;
  handlePlayingStateChange: (playing: boolean) => void;
  toggleQueue: () => void;
  setPendingAutoPlay: () => void;
}

export const MusicPlayerContext = createContext<MusicPlayerContextType>({
  musicQueue: {} as ReturnType<typeof useMusicQueue>,
  isPlaying: false,
  currentTrack: null,
  handleTrackSelect: () => {},
  handleQueueTrackSelect: () => {},
  handlePlayingStateChange: () => {},
  toggleQueue: () => {},
  setPendingAutoPlay: () => {},
});
