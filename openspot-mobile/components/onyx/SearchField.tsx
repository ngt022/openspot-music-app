/**
 * Onyx Chapters · 搜索控件
 * SearchField：46pt sheet 胶囊，16pt Ink 3 放大镜，15/500 占位，无边框无聚焦环。
 * TypeSegments：一条 sheet 胶囊里四格，选中格换成 lift 胶囊（不用色相）。
 */
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, space, type as typeScale, type OnyxPalette } from '@/theme/onyx';

export function SearchField({
  palette,
  value,
  onChange,
  onSubmit,
  placeholder = 'Songs, albums, artists',
}: {
  palette: OnyxPalette;
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
}) {
  return (
    <View
      style={{
        height: 46,
        borderRadius: radius.full,
        backgroundColor: palette.sheet,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: space.xl,
      }}
    >
      <Ionicons name="search" size={16} color={palette.ink3} />
      <TextInput
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={palette.ink3}
        returnKeyType="search"
        autoCorrect={false}
        style={{
          flex: 1,
          marginLeft: 10,
          color: palette.ink,
          fontSize: typeScale.compact,
          fontWeight: '500',
          paddingVertical: 0,
        }}
      />
      {value.length > 0 ? (
        <TouchableOpacity onPress={() => onChange('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="clear">
          <Ionicons name="close" size={16} color={palette.ink3} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

type SearchType = 'track' | 'album' | 'artist' | 'playlist';

export function TypeSegments({
  palette,
  value,
  onChange,
  labels,
}: {
  palette: OnyxPalette;
  value: SearchType;
  onChange: (t: SearchType) => void;
  labels?: Record<SearchType, string>;
}) {
  const items: { key: SearchType; label: string }[] = [
    { key: 'track', label: labels?.track ?? 'Songs' },
    { key: 'album', label: labels?.album ?? 'Albums' },
    { key: 'artist', label: labels?.artist ?? 'Artists' },
    { key: 'playlist', label: labels?.playlist ?? 'Playlists' },
  ];
  return (
    <View
      style={{
        flexDirection: 'row',
        marginHorizontal: space.xl,
        marginTop: space.m,
        padding: 4,
        borderRadius: radius.full,
        backgroundColor: palette.sheet,
        gap: 4,
      }}
    >
      {items.map((item) => {
        const active = value === item.key;
        return (
          <TouchableOpacity
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              height: 34,
              borderRadius: radius.full,
              backgroundColor: active ? palette.lift : palette.transparent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: active ? palette.ink : palette.ink3,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const searchStyles = StyleSheet.create({});
