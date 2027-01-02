import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  EASING_ENTER,
  EASING_EXIT,
  MOTION_DURATION,
  SPRING_SNAPPY,
  useMotionConfig,
} from '../../constants/motion';
import { colors } from '../theme';

const MIN_SCALE = 1;
const MAX_SCALE = 3;
const ZOOM_STEP = 0.5;
const DOUBLE_TAP_MS = 280;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface PhotoZoomModalProps {
  visible: boolean;
  source: ImageSourcePropType | null;
  aspectRatio?: number | null;
  title?: string;
  onClose: () => void;
}

export default function PhotoZoomModal({
  visible,
  source,
  aspectRatio,
  title,
  onClose,
}: PhotoZoomModalProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const { reducedMotion } = useMotionConfig();

  const [mounted, setMounted] = useState(visible);
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);

  const modalProgress = useSharedValue(visible ? 1 : 0);
  const scaleSV = useSharedValue(1);
  const txSV = useSharedValue(0);
  const tySV = useSharedValue(0);

  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 0, y: 0 });
  const lastTapRef = useRef(0);

  // Hitung ukuran dasar foto agar pas maksimal di dalam viewport lightbox
  const stageW = Math.max(240, winW - 32);
  const stageH = Math.max(240, winH - 164);
  const ratio = aspectRatio && aspectRatio > 0 ? aspectRatio : 4 / 3;

  let baseW = stageW;
  let baseH = stageW / ratio;
  if (baseH > stageH) {
    baseH = stageH;
    baseW = stageH * ratio;
  }
  baseW = Math.round(baseW);
  baseH = Math.round(baseH);

  const boundsRef = useRef({ baseW, baseH, stageW, stageH });
  boundsRef.current = { baseW, baseH, stageW, stageH };

  const getMaxPan = useCallback((targetScale: number) => {
    const { baseW: bw, baseH: bh, stageW: sw, stageH: sh } = boundsRef.current;
    const maxX = Math.max(0, (bw * targetScale - sw) / 2 + (targetScale > 1 ? 24 : 0));
    const maxY = Math.max(0, (bh * targetScale - sh) / 2 + (targetScale > 1 ? 24 : 0));
    return { maxX, maxY };
  }, []);

  const applyZoom = useCallback(
    (rawNext: number, animate = true) => {
      const next = Math.round(clamp(rawNext, MIN_SCALE, MAX_SCALE) * 100) / 100;
      zoomRef.current = next;
      setZoom(next);

      const { maxX, maxY } = getMaxPan(next);
      const nextX = next <= 1 ? 0 : clamp(offsetRef.current.x, -maxX, maxX);
      const nextY = next <= 1 ? 0 : clamp(offsetRef.current.y, -maxY, maxY);
      offsetRef.current = { x: nextX, y: nextY };

      if (!animate || reducedMotion) {
        scaleSV.value = withTiming(next, { duration: reducedMotion ? 100 : 140 });
        txSV.value = withTiming(nextX, { duration: reducedMotion ? 100 : 140 });
        tySV.value = withTiming(nextY, { duration: reducedMotion ? 100 : 140 });
      } else {
        scaleSV.value = withSpring(next, SPRING_SNAPPY);
        txSV.value = withSpring(nextX, SPRING_SNAPPY);
        tySV.value = withSpring(nextY, SPRING_SNAPPY);
      }
    },
    [getMaxPan, reducedMotion, scaleSV, txSV, tySV]
  );

  const resetZoom = useCallback(() => {
    applyZoom(1, true);
  }, [applyZoom]);

  // Animasi buka / tutup modal lightbox
  useEffect(() => {
    let unmountTimer: ReturnType<typeof setTimeout> | undefined;

    if (visible) {
      setMounted(true);
      zoomRef.current = 1;
      offsetRef.current = { x: 0, y: 0 };
      setZoom(1);
      scaleSV.value = 1;
      txSV.value = 0;
      tySV.value = 0;

      modalProgress.value = withTiming(1, {
        duration: reducedMotion ? MOTION_DURATION.micro : MOTION_DURATION.enter,
        easing: EASING_ENTER,
      });
    } else if (mounted) {
      const exitMs = reducedMotion ? 130 : MOTION_DURATION.exit;
      modalProgress.value = withTiming(0, {
        duration: exitMs,
        easing: EASING_EXIT,
      });
      unmountTimer = setTimeout(() => {
        setMounted(false);
      }, exitMs + 16);
    }

    return () => {
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [visible, mounted, reducedMotion, modalProgress, scaleSV, txSV, tySV]);

  // Shortcut keyboard & scroll wheel zoom di Web
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        applyZoom(zoomRef.current + ZOOM_STEP);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        applyZoom(zoomRef.current - ZOOM_STEP);
      } else if (event.key === '0') {
        event.preventDefault();
        resetZoom();
      }
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.deltaY < 0) {
        applyZoom(zoomRef.current + 0.25, false);
      } else if (event.deltaY > 0) {
        applyZoom(zoomRef.current - 0.25, false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleWheel);
    };
  }, [visible, onClose, applyZoom, resetZoom]);

  const handleImageTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < DOUBLE_TAP_MS) {
      lastTapRef.current = 0;
      applyZoom(zoomRef.current > 1.05 ? 1 : 2);
      return;
    }
    lastTapRef.current = now;
  }, [applyZoom]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        zoomRef.current > 1.02 && (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4),
      onPanResponderGrant: () => {
        dragStartRef.current = { ...offsetRef.current };
        setDragging(true);
      },
      onPanResponderMove: (_evt, gesture) => {
        const currentScale = zoomRef.current;
        const { baseW: bw, baseH: bh, stageW: sw, stageH: sh } = boundsRef.current;
        const maxX = Math.max(0, (bw * currentScale - sw) / 2 + 24);
        const maxY = Math.max(0, (bh * currentScale - sh) / 2 + 24);
        const nx = clamp(dragStartRef.current.x + gesture.dx, -maxX, maxX);
        const ny = clamp(dragStartRef.current.y + gesture.dy, -maxY, maxY);
        offsetRef.current = { x: nx, y: ny };
        txSV.value = nx;
        tySV.value = ny;
      },
      onPanResponderRelease: () => {
        setDragging(false);
      },
      onPanResponderTerminate: () => {
        setDragging(false);
      },
    })
  ).current;

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: modalProgress.value,
  }));

  const imageAnimStyle = useAnimatedStyle(() => ({
    opacity: modalProgress.value,
    transform: [
      { translateX: txSV.value },
      { translateY: tySV.value },
      { scale: scaleSV.value * (reducedMotion ? 1 : 0.94 + modalProgress.value * 0.06) },
    ],
  }));

  if (!mounted || !source) return null;

  const webImageCursor: ViewStyle | null =
    Platform.OS === 'web'
      ? ({
          cursor: zoom > 1.02 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          userSelect: 'none',
        } as unknown as ViewStyle)
      : null;

  const zoomPercent = Math.round(zoom * 100);
  const canZoomOut = zoom > MIN_SCALE + 0.01;
  const canZoomIn = zoom < MAX_SCALE - 0.01;

  return (
    <Modal
      transparent
      visible={mounted}
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.root, backdropAnimStyle]}>
        <Pressable
          accessibilityLabel="Tutup pratinjau foto"
          style={styles.backdropHit}
          onPress={() => {
            if (zoomRef.current <= 1.02) onClose();
          }}
        />

        <SafeAreaView edges={['top']} style={styles.topBarSafe} pointerEvents="box-none">
          <View style={styles.topBar}>
            <View style={styles.titleWrap}>
              <Ionicons name="image-outline" size={16} color={colors.gold} />
              <Text style={styles.titleText} numberOfLines={1}>
                {title || 'Foto Lampiran'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup zoom foto"
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={22} color={colors.textLight} />
            </Pressable>
          </View>
        </SafeAreaView>

        <View style={styles.stage} pointerEvents="box-none">
          <Animated.View
            {...panResponder.panHandlers}
            style={[
              styles.imageFrame,
              { width: baseW, height: baseH },
              webImageCursor,
              imageAnimStyle,
            ]}
          >
            <Pressable
              onPress={handleImageTap}
              style={styles.imagePress}
              accessibilityRole="imagebutton"
              accessibilityLabel="Ketuk dua kali untuk memperbesar atau mengembalikan ukuran foto"
            >
              <Image
                source={source}
                style={{ width: baseW, height: baseH }}
                resizeMode="contain"
              />
            </Pressable>
          </Animated.View>
        </View>

        <SafeAreaView edges={['bottom']} style={styles.bottomBarSafe} pointerEvents="box-none">
          <View style={styles.bottomWrap}>
            <View style={styles.toolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Perkecil foto"
                disabled={!canZoomOut}
                onPress={() => applyZoom(zoomRef.current - ZOOM_STEP)}
                style={({ pressed }) => [
                  styles.toolBtn,
                  !canZoomOut && styles.toolBtnDisabled,
                  pressed && canZoomOut && styles.pressed,
                ]}
              >
                <Ionicons name="remove" size={20} color={colors.textLight} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset ukuran foto ke 100 persen"
                onPress={resetZoom}
                style={({ pressed }) => [styles.percentPill, pressed && styles.pressed]}
              >
                <Text style={styles.percentText}>{zoomPercent}%</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Perbesar foto"
                disabled={!canZoomIn}
                onPress={() => applyZoom(zoomRef.current + ZOOM_STEP)}
                style={({ pressed }) => [
                  styles.toolBtn,
                  !canZoomIn && styles.toolBtnDisabled,
                  pressed && canZoomIn && styles.pressed,
                ]}
              >
                <Ionicons name="add" size={20} color={colors.textLight} />
              </Pressable>
            </View>

            <Text style={styles.hintText}>
              {Platform.OS === 'web'
                ? 'Klik 2x atau scroll untuk zoom • Geser saat diperbesar • Esc tutup'
                : 'Ketuk 2x untuk zoom • Geser saat diperbesar'}
            </Text>
          </View>
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(14, 33, 61, 0.94)',
  },
  backdropHit: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  topBarSafe: {
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(14, 33, 61, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(169, 134, 67, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  titleText: {
    flex: 1,
    color: colors.textLight,
    fontSize: 13,
    fontWeight: '700',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(163, 11, 46, 0.9)',
    borderWidth: 1.5,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageFrame: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  imagePress: {
    width: '100%',
    height: '100%',
  },
  bottomBarSafe: {
    zIndex: 10,
  },
  bottomWrap: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 6,
    gap: 8,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 33, 61, 0.92)',
    borderWidth: 1.5,
    borderColor: colors.gold,
    borderRadius: 999,
    padding: 5,
  },
  toolBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnDisabled: {
    opacity: 0.35,
  },
  percentPill: {
    minWidth: 68,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    color: colors.textLight,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hintText: {
    color: colors.textCream,
    fontSize: 11,
    opacity: 0.8,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
