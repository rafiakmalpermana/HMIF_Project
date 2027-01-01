import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDateTime, fromApiDate } from '../date';
import { colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import type { Task } from '../types';
import { Badge, ui } from './ui';

export default function TaskCard({
  task,
  selected = false,
  onPress,
}: {
  task: Task;
  selected?: boolean;
  onPress: () => void;
}) {
  const type = typeInfo[task.category_type] ?? typeInfo.departemen;
  const priority = priorityInfo[task.priority];
  const status = statusInfo[task.status];
  const overdue = task.status !== 'done' && fromApiDate(task.deadline).getTime() < Date.now();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        ui.card,
        styles.card,
        { borderLeftColor: type.color },
        selected && styles.selectedCard,
        pressed && ui.pressed,
      ]}
    >
      <Text style={[styles.title, task.status === 'done' && styles.done]} numberOfLines={2}>
        {task.title}
      </Text>
      <Text style={[styles.deadline, overdue && styles.overdue]}>
        {formatDateTime(fromApiDate(task.deadline))}
        {overdue ? ' • Terlambat' : ''}
      </Text>
      <View style={ui.row}>
        <Badge label={`${type.label}: ${task.category_name}`} color={type.color} bg={type.bg} />
        <Badge label={`Prioritas ${priority.label}`} color={priority.color} />
        <Badge label={status.label} color={status.color} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 5,
    marginBottom: 12,
    gap: 8,
  },
  selectedCard: {
    borderColor: colors.gold,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF8',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  done: {
    textDecorationLine: 'line-through',
    color: colors.muted,
  },
  deadline: {
    color: colors.muted,
    fontSize: 13,
  },
  overdue: {
    color: colors.danger,
    fontWeight: '600',
  },
});