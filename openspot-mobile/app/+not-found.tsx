import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useOnyx, radius, space } from '@/theme/onyx';

export default function NotFoundScreen() {
  const router = useRouter();
  const p = useOnyx();
  return (
    <View style={[styles.container, { backgroundColor: p.page }]}>
      <View style={[styles.surface, { backgroundColor: p.sheet }]}>
        <View style={[styles.disc, { backgroundColor: p.key }]}>
          <Ionicons name="compass-outline" size={20} color={p.ink} />
        </View>
        <Text style={[styles.title, { color: p.ink }]}>This screen does not exist.</Text>
        <Text style={[styles.sub, { color: p.ink3 }]}>The page you asked for is not part of this build.</Text>
        <TouchableOpacity
          onPress={() => router.replace('/')}
          style={[styles.cta, { backgroundColor: p.accent }]}
          accessibilityRole="button"
          accessibilityLabel="Go to home screen"
        >
          <Text style={[styles.ctaText, { color: p.onAccent }]}>Go to home screen</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.margin,
  },
  surface: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radius.card,
    padding: space.xxl,
    alignItems: 'center',
  },
  disc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  sub: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  cta: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: 15.5,
    fontWeight: '800',
  },
});
