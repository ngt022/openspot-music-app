import React, { useCallback, useMemo, useRef, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Track } from '@/types/music';
import { MusicAPI } from '@/lib/music-api';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useTranslation } from 'react-i18next';
import { hueFor, radius, space, useOnyx } from '@/theme/onyx';
import { OnyxThumb } from '@/components/onyx/Poster';
import { CapsuleButton, NotchedRail, onyxText } from '@/components/onyx/Controls';

interface MusicQueueInterface {
  tracks: Track[];
  currentIndex: number;
  isShuffled: boolean;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  removeFromQueue: (index: number) => void;
  toggleShuffle: () => boolean;
  clearQueue: () => void;
}

interface QueueDisplayProps {
  isOpen: boolean;
  onClose: () => void;
  musicQueue: MusicQueueInterface;
  onTrackSelect: (track: Track, index: number) => void;
  currentTrack: Track | null;
}

const ITEM_H = 74;

export function QueueDisplay({ isOpen, onClose, musicQueue, onTrackSelect, currentTrack }: QueueDisplayProps) {
  const insets = useSafeAreaInsets();
  const p = useOnyx();
  const t2 = onyxText(p);
  const { t } = useTranslation();
  const { isLiked, toggleLike } = useLikedSongs();
  const flatListRef = useRef<FlatList<Track>>(null);

  useEffect(() => {
    if (isOpen && musicQueue.tracks.length > 0) {
      const scrollIndex = Math.max(0, musicQueue.currentIndex - 3);
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: scrollIndex * ITEM_H, animated: true });
      }, 100);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isOpen, musicQueue.currentIndex, musicQueue.tracks.length]);

  const renderItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => {
      const isCurrent = musicQueue.currentIndex === index;
      return (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: space.m,
            paddingVertical: 9,
            marginHorizontal: space.s,
            borderRadius: 16,
            backgroundColor: isCurrent ? p.sheet : p.transparent,
          }}
        >
          <TouchableOpacity onPress={() => onTrackSelect(item, index)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={item.title}>
            <OnyxThumb
              uri={MusicAPI.getOptimalImage(item.images)}
              seed={item.id}
              width={78}
              height={44}
              r={8}
              dim={!isCurrent && index < musicQueue.currentIndex}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={{ flex: 1, marginLeft: space.inset }}
            onPress={() => onTrackSelect(item, index)}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={[t2.compact, { color: isCurrent ? p.ink : index < musicQueue.currentIndex ? p.ink2 : p.ink }]} numberOfLines={1}>
              {item.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <Text style={[t2.caps, { color: p.ink3, textTransform: 'uppercase' }]} numberOfLines={1}>
                {item.artist}
              </Text>
              <Text style={[t2.meta, { marginLeft: 6, fontVariant: ['tabular-nums'] }]}>
                {MusicAPI.formatDuration((item.duration ?? 0) / 1000)}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => musicQueue.moveQueueItem(index, Math.max(0, index - 1))}
            disabled={index === 0}
            hitSlop={6}
            style={{ padding: 5 }}
            accessibilityLabel="move up"
          >
            <Ionicons name="chevron-up" size={16} color={index === 0 ? p.lift : p.ink3} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => musicQueue.moveQueueItem(index, Math.min(musicQueue.tracks.length - 1, index + 1))}
            disabled={index === musicQueue.tracks.length - 1}
            hitSlop={6}
            style={{ padding: 5 }}
            accessibilityLabel="move down"
          >
            <Ionicons
              name="chevron-down"
              size={16}
              color={index === musicQueue.tracks.length - 1 ? p.lift : p.ink3}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => toggleLike(item)} hitSlop={6} style={{ padding: 5 }} accessibilityLabel="like">
            <Ionicons name={isLiked(item.id) ? 'heart' : 'heart-outline'} size={17} color={isLiked(item.id) ? p.ink : p.ink3} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => musicQueue.removeFromQueue(index)} hitSlop={6} style={{ padding: 5 }} accessibilityLabel="remove">
            <Ionicons name="close" size={17} color={p.ink3} />
          </TouchableOpacity>
        </View>
      );
    },
    [musicQueue, isLiked, toggleLike, onTrackSelect, p, t2]
  );

  const totalMs = useMemo(
    () => musicQueue.tracks.reduce((a, b) => a + (b.duration || 0), 0),
    [musicQueue.tracks]
  );

  const remaining = Math.max(0, musicQueue.tracks.length - (musicQueue.currentIndex + 1));

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: p.page, paddingTop: insets.top }]}>
        {/* 抓手 + 居中头 */}
        <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: p.lift, alignSelf: 'center', marginTop: 8 }} />

        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="close"
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="chevron-down" size={15} color={p.ink} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: p.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }}>{t('components.queue')}</Text>
            <Text style={[t2.meta, { marginTop: 2 }]}>
              {musicQueue.tracks.length} {musicQueue.tracks.length !== 1 ? t('components.songs') : t('components.song')} ·{' '}
              {MusicAPI.formatDuration(Math.floor(totalMs / 1000))}
            </Text>
          </View>
          <View style={{ width: 38, height: 38 }} />
        </View>

        {/* 队列整体位置：缺刻条说「第几个 / 共几个」 */}
        {musicQueue.tracks.length > 0 ? (
          <View style={{ paddingHorizontal: space.margin, marginTop: 6, marginBottom: 10 }}>
            <NotchedRail
              palette={p}
              progress={(musicQueue.currentIndex + 1) / musicQueue.tracks.length}
              parts={Math.max(3, Math.min(12, musicQueue.tracks.length))}
              height={3}
              gap={3}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }}>
              <Text style={[t2.meta]}>
                Track {musicQueue.currentIndex + 1} of {musicQueue.tracks.length}
              </Text>
              <Text style={[t2.meta]}>{remaining} left</Text>
            </View>
          </View>
        ) : null}

        {/* 两个方形键：着色开关 / 清空 */}
        <View style={{ flexDirection: 'row', paddingHorizontal: space.margin, marginBottom: 8, gap: 8 }}>
          <TouchableOpacity
            onPress={musicQueue.toggleShuffle}
            accessibilityRole="button"
            accessibilityLabel="shuffle"
            style={{
              height: 38,
              paddingHorizontal: 14,
              borderRadius: radius.full,
              backgroundColor: musicQueue.isShuffled ? p.accent : p.key,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons name="shuffle" size={14} color={musicQueue.isShuffled ? p.onAccent : p.ink} />
            <Text
              style={{
                marginLeft: 6,
                fontSize: 12,
                fontWeight: '700',
                color: musicQueue.isShuffled ? p.onAccent : p.ink2,
              }}
            >
              {t('components.shuffle')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={musicQueue.clearQueue}
            accessibilityRole="button"
            accessibilityLabel="clear queue"
            style={{
              height: 38,
              paddingHorizontal: 14,
              borderRadius: radius.full,
              backgroundColor: p.key,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons name="trash-outline" size={14} color={p.ink2} />
            <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: p.ink2 }}>{t('components.clear')}</Text>
          </TouchableOpacity>
        </View>

        {musicQueue.tracks.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: p.key, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="list" size={18} color={p.ink} />
            </View>
            <Text style={[t2.rowTitle, { marginTop: 14 }]}>{t('components.queue_empty')}</Text>
            <Text style={[t2.meta, { marginTop: 6, textAlign: 'center' }]}>{t('components.queue_empty_hint')}</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={musicQueue.tracks}
            renderItem={renderItem}
            keyExtractor={(item, i) => `${item.id}-${i}`}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 4, paddingBottom: 60 + insets.bottom }}
            getItemLayout={(_, index) => ({ length: ITEM_H, offset: ITEM_H * index, index })}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={5}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.m,
    paddingBottom: space.m,
  },
});
