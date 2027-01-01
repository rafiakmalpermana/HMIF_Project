import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { createElement } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { formatDay, formatTime } from '../date';
import { colors } from '../theme';
import { Button, ui } from './ui';

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
}) {
  if (Platform.OS === 'web') {
    return (
      <View style={ui.field}>
        <Text style={ui.label}>{label}</Text>
        {createElement('input', {
          type: 'datetime-local',
          value: toLocalInputValue(value),
          onChange: (event: { target: { value: string } }) => {
            const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(event.target.value);
            if (!match) return;
            const [, y, m, d, hh, mm] = match.map(Number);
            onChange(new Date(y, m - 1, d, hh, mm, 0, 0));
          },
          style: {
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: `1px solid ${colors.border}`,
            backgroundColor: '#FFF',
            color: colors.text,
            fontSize: 15,
            boxSizing: 'border-box',
          },
        })}
      </View>
    );
  }

  const open = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value,
      mode,
      is24Hour: true,
      onValueChange: (_event, picked) => {
        if (!picked) return;
        const next = new Date(value);
        if (mode === 'date') next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
        else next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
        onChange(next);
      },
    });

  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      {Platform.OS === 'android' ? (
        <View style={styles.row}>
          <View style={styles.date}>
            <Button title={formatDay(value)} variant="outline" color={colors.text} onPress={() => open('date')} />
          </View>
          <View style={styles.time}>
            <Button title={formatTime(value)} variant="outline" color={colors.text} onPress={() => open('time')} />
          </View>
        </View>
      ) : (
        <DateTimePicker
          value={value}
          mode="datetime"
          onValueChange={(_event, picked) => {
            if (picked) onChange(picked);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  date: { flex: 2 },
  time: { flex: 1 },
});