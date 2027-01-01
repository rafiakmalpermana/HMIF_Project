import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { formatDateTime, fromApiDate } from '../date';
import { colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import type { Task } from '../types';
import AuthImage from './AuthImage';
import { Badge, Button, ui } from './ui';

export default function TaskDetailPanel({
  task,
  busy = false,
  onToggleDone,
  onEdit,
  onDelete,
  onOpenFull,
  onCreateTask,
}: {
  task: Task | null;
  busy?: boolean;
  onToggleDone: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onOpenFull: (task: Task) => void;
  onCreateTask: () => void;
}) {
  if (!task) {
    return (
      <View style={[ui.card, styles.emptyCard]}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="document-text-outline" size={28} color={colors.gold} />
        </View>
        <Text style={styles.emptyTitle}>Pratinjau Tugas</Text>
        <Text style={styles.emptyDesc}>
          Pilih salah satu tugas di sebelah kiri untuk melihat detail, foto lampiran, atau mengubah statusnya.
        </Text>
        <View style={styles.emptyBtnWrap}>
          <Button title="Tambah Tugas Baru" color={colors.navy} onPress={onCreateTask} />
        </View>
      </View>
    );
  }

  const type = typeInfo[task.category_type] ?? typeInfo.departemen;
  const priority = priorityInfo[task.priority];
  const status = statusInfo[task.status];
  const done = task.status === 'done';
  const overdue = !done && fromApiDate(task.deadline).getTime() < Date.now();

  return (
    <View style={[ui.card, styles.panel, { borderTopColor: type.color }]}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelKicker}>DETAIL TUGAS TERPILIH</Text>
        <Text style={styles.title}>{task.title}</Text>
      </View>

      <View style={ui.row}>
        <Badge label={`${type.label}: ${task.category_name}`} color={type.color} bg={type.bg} />
        <Badge label={`Prioritas ${priority.label}`} color={priority.color} />
        <Badge label={status.label} color={status.color} />
      </View>

      <View style={styles.metaBox}>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={16} color={overdue ? colors.crimson : colors.navy} />
          <View style={styles.metaTextWrap}>
            <Text style={styles.metaLabel}>Deadline</Text>
            <Text style={[styles.metaValue, overdue && styles.overdueText]}>
              {formatDateTime(fromApiDate(task.deadline))}
              {overdue ? ' • Terlambat' : ''}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="notifications-outline" size={16} color={colors.gold} />
          <View style={styles.metaTextWrap}>
            <Text style={styles.metaLabel}>Pengingat</Text>
            <Text style={styles.metaValue}>
              {task.reminder_at ? formatDateTime(fromApiDate(task.reminder_at)) : 'Tidak ada pengingat'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.descBox}>
        <Text style={ui.label}>Deskripsi</Text>
        <Text style={styles.descText}>{task.description || 'Belum ada deskripsi.'}</Text>
      </View>

      {task.photo_name ? <AuthImage key={task.photo_name} task={task} /> : null}

      <View style={styles.actions}>
        <Button
          title={done ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
          color="#2F6F4E"
          loading={busy}
          onPress={() => onToggleDone(task)}
        />
        <View style={styles.actionRow}>
          <View style={styles.flex}>
            <Button title="Edit" color={colors.navy} onPress={() => onEdit(task)} />
          </View>
          <View style={styles.flex}>
            <Button title="Buka Penuh" variant="outline" color={colors.navy} onPress={() => onOpenFull(task)} />
          </View>
        </View>
        <Button title="Hapus Tugas" variant="outline" color={colors.danger} onPress={() => onDelete(task)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 22,
    gap: 10,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.navy,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBtnWrap: {
    marginTop: 8,
    width: '100%',
  },
  panel: {
    borderTopWidth: 4,
    gap: 14,
  },
  panelHeader: {
    gap: 4,
  },
  panelKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.navy,
  },
  metaBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  metaTextWrap: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    marginTop: 1,
  },
  overdueText: {
    color: colors.crimson,
  },
  descBox: {
    gap: 2,
  },
  descText: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 21,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});