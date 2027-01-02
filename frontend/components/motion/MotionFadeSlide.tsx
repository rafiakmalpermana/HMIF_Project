import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
} from 'react-native-reanimated';
import {
  EASING_ENTER,
  EASING_EXIT,
  MOTION_DURATION,
  useMotionConfig,
} from '../../constants/motion';

export interface MotionFadeSlideProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
  duration?: number;
  exitDuration?: number;
  variant?: 'card' | 'banner' | 'section';
}

/**
 * MotionFadeSlide (Ease-out Enter + Fast Exit)
 * Cocok untuk:
 * - Form card Login & Daftar (variant="card", 220ms ease-out)
 * - Banner error validasi (variant="banner", 150ms masuk & keluar)
 * - Transisi konten tanggal Kalender Timeline (variant="section", 190ms ease-out)
 */
export function MotionFadeSlide({
  children,
  style,
  delay = 0,
  duration,
  exitDuration,
  variant = 'card',
}: MotionFadeSlideProps) {
  const { reducedMotion } = useMotionConfig();

  const enterMs =
    duration ??
    (variant === 'banner'
      ? MOTION_DURATION.micro
      : variant === 'section'
        ? 190
        : MOTION_DURATION.enter);

  const exitMs = exitDuration ?? MOTION_DURATION.exit;

  const entering = reducedMotion
    ? FadeIn.duration(MOTION_DURATION.micro)
    : FadeInDown.delay(delay).duration(enterMs).easing(EASING_ENTER);

  const exiting = reducedMotion
    ? FadeOut.duration(130)
    : FadeOutUp.duration(exitMs).easing(EASING_EXIT);

  return (
    <Animated.View entering={entering} exiting={exiting} style={style}>
      {children}
    </Animated.View>
  );
}
