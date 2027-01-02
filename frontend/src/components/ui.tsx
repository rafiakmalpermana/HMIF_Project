import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  type TextStyle,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { MotionFadeSlide } from '../../components/motion';
import { SPRING_SNAPPY, useMotionConfig } from '../../constants/motion';
import { colors } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle) : null;
const WEB_FIELD_FOCUS_RING =
  Platform.OS === 'web' ? ({ boxShadow: '0 0 0 3px rgba(169, 134, 67, 0.2)' } as unknown as TextStyle) : null;

export function Field({ label, style, onFocus, onBlur, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8B919A"
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          ui.input,
          props.multiline && ui.multiline,
          WEB_NO_OUTLINE,
          focused && ui.inputFocused,
          focused && WEB_FIELD_FOCUS_RING,
          style,
        ]}
        {...props}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading = false,
  variant = 'primary',
  color = colors.primary,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'outline';
  color?: string;
}) {
  const outline = variant === 'outline';
  const { reducedMotion } = useMotionConfig();
  const scale = useSharedValue(1);
  const pressedOpacity = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pressedOpacity.value,
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (loading) return;
    pressedOpacity.value = withTiming(0.84, { duration: 80 });
    scale.value = reducedMotion ? withTiming(0.98, { duration: 90 }) : withSpring(0.97, SPRING_SNAPPY);
  };

  const handlePressOut = () => {
    pressedOpacity.value = withTiming(1, { duration: 120 });
    scale.value = reducedMotion ? withTiming(1, { duration: 90 }) : withSpring(1, SPRING_SNAPPY);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        ui.button,
        { borderColor: color, backgroundColor: outline ? colors.card : color },
        loading && ui.pressed,
        animStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={outline ? color : colors.textLight} />
      ) : (
        <Text style={[ui.buttonText, { color: outline ? color : colors.textLight }]}>{title}</Text>
      )}
    </AnimatedPressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color = colors.primary,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  color?: string;
}) {
  const { reducedMotion } = useMotionConfig();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = reducedMotion ? withTiming(0.98, { duration: 80 }) : withSpring(0.95, SPRING_SNAPPY);
  };

  const handlePressOut = () => {
    scale.value = reducedMotion ? withTiming(1, { duration: 80 }) : withSpring(1, SPRING_SNAPPY);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        ui.chip,
        { borderColor: active ? color : colors.border },
        active && { backgroundColor: color },
        animStyle,
      ]}
    >
      <Text style={[ui.chipText, active && ui.chipTextActive]}>{label}</Text>
    </AnimatedPressable>
  );
}

export function Badge({ label, color, bg }: { label: string; color: string; bg?: string }) {
  return (
    <View style={[ui.badge, { borderColor: color, backgroundColor: bg ?? colors.card }]}>
      <Text style={[ui.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <MotionFadeSlide variant="banner">
      <View style={ui.error}>
        <Text style={ui.errorText}>{message}</Text>
        {onRetry && <Button title="Coba Lagi" variant="outline" color={colors.danger} onPress={onRetry} />}
      </View>
    </MotionFadeSlide>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colors.navy, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  inputFocused: {
    borderColor: colors.gold,
    backgroundColor: '#FFFFFF',
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  button: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.72 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: colors.textLight },
  badge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
  error: {
    backgroundColor: colors.dangerBg,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginBottom: 12,
  },
  errorText: { color: colors.danger, fontWeight: '600' },
});
