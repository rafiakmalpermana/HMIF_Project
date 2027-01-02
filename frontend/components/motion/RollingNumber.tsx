import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  EASING_ENTER,
  MOTION_DURATION,
  useMotionConfig,
} from '../../constants/motion';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export interface RollingNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  fontSize?: number;
  lineHeight?: number;
  textStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  duration?: number;
}

interface RollingDigitProps {
  digit: number;
  lineHeight: number;
  fontSize: number;
  textStyle?: StyleProp<TextStyle>;
  duration: number;
}

function RollingDigit({
  digit,
  lineHeight,
  fontSize,
  textStyle,
  duration,
}: RollingDigitProps) {
  const translateY = useSharedValue(-digit * lineHeight);

  useEffect(() => {
    translateY.value = withTiming(-digit * lineHeight, {
      duration,
      easing: EASING_ENTER,
    });
  }, [digit, lineHeight, duration, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <View style={[styles.digitViewport, { height: lineHeight }]}>
      <Animated.View style={animatedStyle}>
        {DIGITS.map((d) => (
          <View key={d} style={[styles.digitCell, { height: lineHeight }]}>
            <Text
              allowFontScaling={false}
              style={[
                styles.digitText,
                { fontSize, lineHeight },
                textStyle,
              ]}
            >
              {d}
            </Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * RollingNumber (Rolling Numbers)
 * Digit angka statistik bergulir vertikal ke nilai baru secara mulus di Web & Android.
 * Otomatis jatuh kembali ke teks biasa saat Reduced Motion aktif.
 */
export function RollingNumber({
  value,
  prefix = '',
  suffix = '',
  fontSize = 24,
  lineHeight,
  textStyle,
  containerStyle,
  duration = MOTION_DURATION.rolling,
}: RollingNumberProps) {
  const { reducedMotion } = useMotionConfig();
  const safeValue = Number.isFinite(value) ? Math.round(value) : 0;
  const computedLineHeight = lineHeight ?? Math.round(fontSize * 1.28);
  const formatted = `${prefix}${safeValue}${suffix}`;

  if (reducedMotion) {
    return (
      <View style={[styles.row, containerStyle]}>
        <Text
          style={[
            styles.digitText,
            { fontSize, lineHeight: computedLineHeight },
            textStyle,
          ]}
        >
          {formatted}
        </Text>
      </View>
    );
  }

  const chars = formatted.split('');

  return (
    <View
      accessible
      accessibilityLabel={formatted}
      style={[styles.row, containerStyle]}
    >
      {chars.map((char, idx) => {
        const isDigit = char >= '0' && char <= '9';
        if (!isDigit) {
          return (
            <Text
              key={`static-${idx}-${char}`}
              allowFontScaling={false}
              style={[
                styles.digitText,
                { fontSize, lineHeight: computedLineHeight },
                textStyle,
              ]}
            >
              {char}
            </Text>
          );
        }

        // Key dari kanan ke kiri menjaga kestabilan slot digit saat berubah 9 -> 10
        const slotFromRight = chars.length - idx;
        return (
          <RollingDigit
            key={`digit-${slotFromRight}`}
            digit={Number(char)}
            fontSize={fontSize}
            lineHeight={computedLineHeight}
            textStyle={textStyle}
            duration={duration}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  digitViewport: {
    overflow: 'hidden',
  },
  digitCell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
