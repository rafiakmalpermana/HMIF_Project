import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text } from 'react-native';
import { api, authHeaders } from '../api';
import { colors } from '../theme';
import type { Task } from '../types';

/** Foto lampiran yang diambil dengan header Bearer JWT. Pasang key={task.photo_name}. */
export default function AuthImage({ task }: { task: Task }) {
  const [failed, setFailed] = useState(false);
  const [webUri, setWebUri] = useState<string | null>(null);
  const url = api.photoUrl(task);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setWebUri(null);

    fetch(url, { headers: authHeaders() })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setWebUri(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (failed) return <Text style={styles.failed}>Foto tidak dapat dimuat.</Text>;

  if (Platform.OS === 'web') {
    if (!webUri) return null;
    return <Image source={{ uri: webUri }} style={styles.image} resizeMode="contain" onError={() => setFailed(true)} />;
  }

  return (
    <Image
      source={{ uri: url, headers: authHeaders() }}
      style={styles.image}
      resizeMode="contain"
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 240, borderRadius: 12, backgroundColor: colors.border },
  failed: { color: colors.danger },
});