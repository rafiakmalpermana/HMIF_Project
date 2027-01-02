import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, type ImageSourcePropType, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { api, authHeaders } from '../api';
import { colors } from '../theme';
import type { Task } from '../types';
import ZoomablePhoto from './ZoomablePhoto';

export default function AuthImage({
  task,
  maxHeight = 360,
}: {
  task: Pick<Task, 'id' | 'photo_name'> & { title?: string };
  maxHeight?: number;
}) {
  const [webUri, setWebUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(Platform.OS === 'web');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const photoUrl = api.photoUrl(task);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

    setLoading(true);
    setFailed(false);
    setWebUri(null);

    fetch(photoUrl, {
      headers: authHeaders(),
      signal: controller?.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setWebUri(objectUrl);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      controller?.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl, attempt]);

  if (loading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={colors.navy} />
        <Text style={styles.stateText}>Memuat foto lampiran...</Text>
      </View>
    );
  }

  if (failed) {
    return (
      <View style={styles.stateBox}>
        <Ionicons name="image-outline" size={22} color={colors.muted} />
        <Text style={styles.stateText}>Foto lampiran gagal dimuat.</Text>
        <Pressable
          onPress={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
          style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
        >
          <Text style={styles.retryText}>Coba Lagi</Text>
        </Pressable>
      </View>
    );
  }

  const source: ImageSourcePropType | null =
    Platform.OS === 'web'
      ? webUri
        ? { uri: webUri }
        : null
      : { uri: photoUrl, headers: authHeaders() };

  if (!source) return null;

  return (
    <ZoomablePhoto
      source={source}
      maxHeight={maxHeight}
      title={task.title || 'Foto Lampiran'}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  stateBox: {
    width: '100%',
    minHeight: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  stateText: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '600',
  },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.navy,
  },
  retryText: {
    color: colors.textLight,
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
