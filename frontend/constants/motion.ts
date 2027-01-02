import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Easing, useReducedMotion } from 'react-native-reanimated';

/**
 * Standar durasi & kurva animasi PlanHim (Web & Android)
 * - Enter: 180–240ms dengan ease-out
 * - Exit: lebih cepat dari enter (130–160ms)
 * - Micro-interaction: 150ms
 */
export const MOTION_DURATION = {
  micro: 150,
  exit: 150,
  enterFast: 180,
  enter: 220,
  enterSlow: 240,
  layout: 200,
  rolling: 220,
  successHold: 520,
} as const;

export const MOTION_STAGGER = {
  stepMs: 40,
  maxItems: 8,
} as const;

export const EASING_ENTER = Easing.out(Easing.cubic);
export const EASING_EXIT = Easing.in(Easing.cubic);
export const EASING_STANDARD = Easing.inOut(Easing.cubic);

/**
 * Preset Spring berbasis fisika
 * - snappy: checkbox, toggle, scale press kartu & tombol
 * - sheet: bottom sheet / modal di layar mobile
 */
export const SPRING_SNAPPY = {
  damping: 18,
  stiffness: 320,
  mass: 0.75,
} as const;

export const SPRING_SHEET = {
  damping: 22,
  stiffness: 240,
  mass: 0.9,
} as const;

/**
 * Breakpoint desktop sesuai layout responsif PlanHim
 */
export const DESKTOP_BREAKPOINT = 768;

/**
 * Hitung jeda stagger aman (dibatasi maksimal 8 item pertama agar daftar panjang tetap cepat)
 */
export function getStaggerDelay(
  index: number,
  stepMs: number = MOTION_STAGGER.stepMs,
  maxItems: number = MOTION_STAGGER.maxItems
): number {
  const clampedIndex = Math.max(0, Math.min(index, maxItems - 1));
  return clampedIndex * stepMs;
}

/**
 * Hook global untuk membaca preferensi Reduced Motion (Android, iOS, & Web)
 */
export function useMotionConfig() {
  const nativeReduced = useReducedMotion();
  const [webReduced, setWebReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setWebReduced(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setWebReduced(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const reducedMotion = Boolean(nativeReduced || webReduced);

  return {
    reducedMotion,
    enterDuration: reducedMotion ? MOTION_DURATION.micro : MOTION_DURATION.enter,
    exitDuration: reducedMotion ? 130 : MOTION_DURATION.exit,
    layoutDuration: reducedMotion ? 0 : MOTION_DURATION.layout,
    staggerStep: reducedMotion ? 0 : MOTION_STAGGER.stepMs,
  };
}

/**
 * Hook timeout aman agar timer otomatis dibersihkan saat komponen unmount
 * (mencegah memory leak dan setState/navigasi setelah unmount).
 */
export function useSafeTimeout() {
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearAll = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current.clear();
  }, []);

  return { schedule, clearAll };
}
