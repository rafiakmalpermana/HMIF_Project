import React, { useEffect } from 'react';
import {
  GestureResponderEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  EASING_ENTER,
  MOTION_DURATION,
  SPRING_SNAPPY,
  useMotionConfig,
} from '../../constants/motion';

export interface AnimatedCheckboxProps {
  checked: boolean;
  onToggle: () => void;
  label?: string;
  size?: number;
  activeColor?: string;
  inactiveBorderColor?: string;
  checkColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * AnimatedCheckbox (Spring)
 * Checkbox/toggle taktil untuk menandai status tugas selesai.
 * Menghentikan propagasi klik agar tidak memicu onPress pada kartu induk (Web & Mobile).
 */
export function AnimatedCheckbox({
  checked,
  onToggle,
  label,
  size = 24,
  activeColor = '#10B981',
  inactiveBorderColor = '#94A3B8',
  checkColor = '#FFFFFF',
  disabled = false,
  style,
  labelStyle,
  accessibilityLabel,
}: AnimatedCheckboxProps) {
  const { reducedMotion } = useMotionConfig();
  const progress = useSharedValue(checked ? 1 : 0);
  const popScale = useSharedValue(1);

  useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, {
      duration: MOTION_DURATION.micro,
      easing: EASING_ENTER,
    });

    if (!reducedMotion) {
      popScale.value = withSequence(
        withTiming(checked ? 0.86 : 0.92, { duration: 60 }),
        withSpring(1, SPRING_SNAPPY)
      );
    } else {
      popScale.value = 1;
    }
  }, [checked, reducedMotion, progress, popScale]);

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ['transparent', activeColor]
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      [inactiveBorderColor, activeColor]
    ),
    transform: [{ scale: popScale.value }],
  }));

  const checkStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reducedMotion ? 1 : 0.55 + progress.value * 0.45 }],
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value * 0.4,
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    event.stopPropagation?.();
  };

  const handlePress = (event: GestureResponderEvent) => {
    event.stopPropagation?.();
    onToggle();
  };

  const radius = Math.round(size * 0.3);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? label ?? 'Tandai tugas selesai'}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPress={handlePress}
      hitSlop={8}
      style={[styles.container, disabled && styles.disabled, style]}
    >
      <Animated.View
        style={[
          styles.box,
          { width: size, height: size, borderRadius: radius },
          boxStyle,
        ]}
      >
        <Animated.View style={[styles.checkWrap, checkStyle]}>
          <View
            style={[
              styles.checkMark,
              {
                width: Math.round(size * 0.28),
                height: Math.round(size * 0.5),
                borderBottomColor: checkColor,
                borderRightColor: checkColor,
              },
            ]}
          />
        </Animated.View>
      </Animated.View>

      {label ? (
        <Animated.Text
          style={[
            styles.label,
            checked && styles.labelChecked,
            labelStyle,
            textAnimStyle,
          ]}
        >
          {label}
        </Animated.Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  disabled: {
    opacity: 0.5,
  },
  box: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    borderBottomWidth: 2.2,
    borderRightWidth: 2.2,
    transform: [{ rotate: '45deg' }, { translateY: -1 }],
  },
  label: {
    fontSize: 15,
    flexShrink: 1,
  },
  labelChecked: {
    textDecorationLine: 'line-through',
  },
});
