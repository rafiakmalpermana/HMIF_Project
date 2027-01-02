import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  type ImageLoadEvent,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { colors } from '../theme';
import PhotoZoomModal from './PhotoZoomModal';

export interface ZoomablePhotoProps {
  source: ImageSourcePropType;
  initialWidth?: number;
  initialHeight?: number;
  maxHeight?: number;
  title?: string;
  onError?: () => void;
}

const WEB_ZOOM_CURSOR: ViewStyle | null =
  Platform.OS === 'web' ? ({ cursor: 'zoom-in' } as unknown as ViewStyle) : null;

export default function ZoomablePhoto({
  source,
  initialWidth,
  initialHeight,
  maxHeight = 360,
  title,
  onError,
}: ZoomablePhotoProps) {
  const initialRatio =
    initialWidth && initialHeight && initialWidth > 0 && initialHeight > 0
      ? initialWidth / initialHeight
      : null;

  const [containerWidth, setContainerWidth] = useState(0);
  const [aspectRatio, setAspectRatio] = useState<number | null>(initialRatio);
  const [loaded, setLoaded] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const sourceKey =
    typeof source === 'object' && source !== null && 'uri' in source && typeof source.uri === 'string'
      ? source.uri
      : '';

  useEffect(() => {
    setLoaded(false);
    setAspectRatio(initialRatio);
  }, [sourceKey, initialRatio]);

  // Fallback deteksi dimensi gambar untuk URI lokal/blob jika belum tersedia
  useEffect(() => {
    if (aspectRatio || !sourceKey) return;
    const hasHeaders =
      typeof source === 'object' && source !== null && 'headers' in source && Boolean(source.headers);
    if (hasHeaders) return;

    let active = true;
    Image.getSize(
      sourceKey,
      (w, h) => {
        if (active && w > 0 && h > 0) {
          setAspectRatio(w / h);
        }
      },
      () => {
        // Biarkan onLoad yang menangani jika getSize tidak didukung pada skema URI tertentu
      }
    );
    return () => {
      active = false;
    };
  }, [sourceKey, aspectRatio, source]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextW = Math.floor(event.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== containerWidth) {
      setContainerWidth(nextW);
    }
  };

  const handleLoad = (event: ImageLoadEvent) => {
    const native = event.nativeEvent as unknown as {
      source?: { width?: number; height?: number };
      target?: { naturalWidth?: number; naturalHeight?: number };
    };
    const w = native?.source?.width || native?.target?.naturalWidth || 0;
    const h = native?.source?.height || native?.target?.naturalHeight || 0;
    if (w > 0 && h > 0) {
      setAspectRatio(w / h);
    }
    setLoaded(true);
  };

  // Hitung dimensi bingkai pas 1:1 mengikuti proporsi foto tanpa ruang kosong lebar
  const effectiveW = containerWidth > 0 ? containerWidth : 320;
  let frameWidth = effectiveW;
  let frameHeight = Math.min(maxHeight, 200);
  let useContain = false;

  if (aspectRatio && aspectRatio > 0) {
    const naturalHeightAtFullWidth = effectiveW / aspectRatio;
    if (naturalHeightAtFullWidth <= maxHeight) {
      // Landscape atau rasio normal: penuhi lebar 100% dengan tinggi proporsional asli
      frameWidth = effectiveW;
      frameHeight = Math.max(120, Math.round(naturalHeightAtFullWidth));
    } else {
      // Portrait / tinggi: batasi maxHeight & sesuaikan lebar bingkai mengikuti proporsi gambar
      frameHeight = maxHeight;
      const proportionalWidth = Math.round(maxHeight * aspectRatio);
      const minReadableWidth = Math.min(effectiveW, 140);
      if (proportionalWidth < minReadableWidth) {
        // Gambar strip vertikal ekstrem (mis. desain lanyard): beri lebar minimal agar mudah diklik
        frameWidth = minReadableWidth;
        useContain = true;
      } else {
        frameWidth = Math.min(effectiveW, proportionalWidth);
      }
    }
  }

  return (
    <View style={styles.outer} onLayout={handleLayout}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Perbesar ${title || 'foto lampiran'}`}
        onPress={() => setZoomOpen(true)}
        style={({ pressed }) => [
          styles.frame,
          { width: frameWidth, height: frameHeight },
          useContain && styles.containBg,
          WEB_ZOOM_CURSOR,
          pressed && styles.pressed,
        ]}
      >
        <Image
          source={source}
          style={styles.image}
          resizeMode={useContain ? 'contain' : 'cover'}
          onLoad={handleLoad}
          onError={onError}
        />

        {!loaded && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={colors.navy} />
          </View>
        )}

        {loaded && (
          <View style={styles.zoomBadge} pointerEvents="none">
            <Ionicons name="expand-outline" size={13} color={colors.textLight} />
            <Text style={styles.zoomBadgeText}>Perbesar</Text>
          </View>
        )}
      </Pressable>

      <PhotoZoomModal
        visible={zoomOpen}
        source={source}
        aspectRatio={aspectRatio}
        title={title}
        onClose={() => setZoomOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    alignItems: 'center',
  },
  frame: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    position: 'relative',
  },
  containBg: {
    backgroundColor: colors.surface,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  zoomBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 33, 61, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(169, 134, 67, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  zoomBadgeText: {
    color: colors.textLight,
    fontSize: 11,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.9,
  },
});
