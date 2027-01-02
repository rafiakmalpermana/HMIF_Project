import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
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

export type MorphButtonState = 'idle' | 'loading' | 'success' | 'error';

export interface MorphButtonProps {
  label: string;
  onPress: () => void;
  state?: MorphButtonState;
  disabled?: boolean;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  backgroundColor?: string;
  successColor?: string;
  errorColor?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function CheckGlyph({ color }: { color: string }) {
  return (
    <View style={styles.checkWrap}>
      <View
        style={[
          styles.checkMark,
          { borderBottomColor: color, borderRightColor: color },
        ]}
      />
    </View>
  );
}

/**
 * MorphButton (Morph + Spring)
 * Mengubah tombol mulus antar state: idle -> loading -> success / error.
 */
export function MorphButton({
  label,
  onPress,
  state = 'idle',
  disabled = false,
  loadingLabel,
  successLabel = 'Berhasil',
  errorLabel = 'Coba Lagi',
  backgroundColor = '#1D4ED8',
  successColor = '#10B981',
  errorColor = '#EF4444',
  textColor = '#FFFFFF',
  style,
  textStyle,
  testID,
}: MorphButtonProps) {
  const { reducedMotion } = useMotionConfig();
  const pressScale = useSharedValue(1);
  const shakeX = useSharedValue(0);
  const successPop = useSharedValue(1);

  const isBusy = state === 'loading' || state === 'success';
  const isDisabled = disabled || isBusy;

  useEffect(() => {
    if (reducedMotion) {
      shakeX.value = 0;
      successPop.value = 1;
      return;
    }

    if (state === 'error') {
      shakeX.value = withSequence(
        withTiming(-6, { duration: 45 }),
        withTiming(6, { duration: 45 }),
        withTiming(-4, { duration: 45 }),
        withTiming(0, { duration: 45 })
      );
    } else if (state === 'success') {
      successPop.value = withSequence(
        withTiming(0.95, { duration: 70, easing: EASING_ENTER }),
        withSpring(1, SPRING_SNAPPY)
      );
    }
  }, [state, reducedMotion, shakeX, successPop]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shakeX.value },
      { scale: pressScale.value * successPop.value },
    ],
  }));

  const currentBg =
    state === 'success'
      ? successColor
      : state === 'error'
        ? errorColor
        : backgroundColor;

  const handlePressIn = () => {
    if (isDisabled) return;
    pressScale.value = reducedMotion
      ? withTiming(0.98, { duration: 100 })
      : withSpring(0.97, SPRING_SNAPPY);
  };

  const handlePressOut = () => {
    pressScale.value = reducedMotion
      ? withTiming(1, { duration: 100 })
      : withSpring(1, SPRING_SNAPPY);
  };

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: state === 'loading' }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.button,
        { backgroundColor: currentBg },
        disabled && styles.disabled,
        style,
        animatedContainerStyle,
      ]}
    >
      {state === 'loading' && (
        <Animated.View
          key="loading"
          entering={FadeIn.duration(MOTION_DURATION.micro)}
          exiting={FadeOut.duration(120)}
          style={styles.row}
        >
          <ActivityIndicator size="small" color={textColor} />
          {loadingLabel ? (
            <Text style={[styles.label, { color: textColor }, textStyle]}>
              {loadingLabel}
            </Text>
          ) : null}
        </Animated.View>
      )}

      {state === 'success' && (
        <Animated.View
          key="success"
          entering={FadeIn.duration(MOTION_DURATION.micro)}
          exiting={FadeOut.duration(120)}
          style={styles.row}
        >
          <CheckGlyph color={textColor} />
          {successLabel ? (
            <Text style={[styles.label, { color: textColor }, textStyle]}>
              {successLabel}
            </Text>
          ) : null}
        </Animated.View>
      )}

      {state === 'error' && (
        <Animated.View
          key="error"
          entering={FadeIn.duration(MOTION_DURATION.micro)}
          exiting={FadeOut.duration(120)}
          style={styles.row}
        >
          <Text style={[styles.label, { color: textColor }, textStyle]}>
            {errorLabel}
          </Text>
        </Animated.View>
      )}

      {state === 'idle' && (
        <Animated.View
          key="idle"
          entering={FadeIn.duration(MOTION_DURATION.micro)}
          exiting={FadeOut.duration(120)}
          style={styles.row}
        >
          <Text style={[styles.label, { color: textColor }, textStyle]}>
            {label}
          </Text>
        </Animated.View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  checkWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    width: 7,
    height: 12,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    transform: [{ rotate: '45deg' }, { translateY: -1 }],
  },
});
