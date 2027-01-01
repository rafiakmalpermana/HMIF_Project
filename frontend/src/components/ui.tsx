import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { colors } from '../theme';

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8B919A"
        style={[ui.input, props.multiline && ui.multiline, style]}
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
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        ui.button,
        { borderColor: color, backgroundColor: outline ? colors.card : color },
        (pressed || loading) && ui.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={outline ? color : colors.textLight} />
      ) : (
        <Text style={[ui.buttonText, { color: outline ? color : colors.textLight }]}>{title}</Text>
      )}
    </Pressable>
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[ui.chip, { borderColor: active ? color : colors.border }, active && { backgroundColor: color }]}
    >
      <Text style={[ui.chipText, active && ui.chipTextActive]}>{label}</Text>
    </Pressable>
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
    <View style={ui.error}>
      <Text style={ui.errorText}>{message}</Text>
      {onRetry && <Button title="Coba Lagi" variant="outline" color={colors.danger} onPress={onRetry} />}
    </View>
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