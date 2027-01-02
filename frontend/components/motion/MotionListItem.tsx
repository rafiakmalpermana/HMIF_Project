import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  LinearTransition,
} from 'react-native-reanimated';
import {
  EASING_ENTER,
  EASING_EXIT,
  MOTION_DURATION,
  getStaggerDelay,
  useMotionConfig,
} from '../../constants/motion';

export interface MotionListItemProps {
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  staggerStepMs?: number;
  maxStaggerItems?: number;
  disableEnter?: boolean;
  disableExit?: boolean;
  disableLayout?: boolean;
}

/**
 * MotionListItem (Layout Animation + Stagger + Exit Animation)
 * - Stagger 35–45ms dibatasi maks 8 item pertama
 * - Layout animation (LinearTransition) saat item lain dihapus/difilter
 * - Exit animation lebih cepat (150ms) dari enter (220ms)
 */
export function MotionListItem({
  index,
  children,
  style,
  staggerStepMs = 40,
  maxStaggerItems = 8,
  disableEnter = false,
  disableExit = false,
  disableLayout = false,
}: MotionListItemProps) {
  const { reducedMotion } = useMotionConfig();

  const delay = reducedMotion
    ? 0
    : getStaggerDelay(index, staggerStepMs, maxStaggerItems);

  const entering = disableEnter
    ? undefined
    : reducedMotion
      ? FadeIn.duration(MOTION_DURATION.micro)
      : FadeInDown.delay(delay)
          .duration(MOTION_DURATION.enter)
          .easing(EASING_ENTER);

  const exiting = disableExit
    ? undefined
    : reducedMotion
      ? FadeOut.duration(130)
      : FadeOutUp.duration(MOTION_DURATION.exit).easing(EASING_EXIT);

  const layout =
    disableLayout || reducedMotion
      ? undefined
      : LinearTransition.duration(MOTION_DURATION.layout).easing(EASING_ENTER);

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      layout={layout}
      style={style}
    >
      {children}
    </Animated.View>
  );
}
