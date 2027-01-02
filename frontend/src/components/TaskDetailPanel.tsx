import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AnimatedCheckbox, MorphButton, MotionFadeSlide } from '../../components/motion';
import type { MorphButtonState } from '../../components/motion';
import { MOTION_DURATION } from '../../constants/motion';
import { formatDateTime, fromApiDate } from '../date';
import { colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import { getTaskCategories, type CategoryType, type Status, type Task } from '../types';
import AuthImage from './AuthImage';
import { Badge, Button, Chip, ui } from './ui';

export default function TaskDetailPanel({
  task,
  activeType,
  busy = false,
  onToggleDone,
  onChangeStatus,
  onEdit,
  onDelete,
  onOpenFull,
  onCreateTask,
}: {
  task: Task | null;
  activeType?: CategoryType;
  busy?: boolean;
  onToggleDone: (task: Task) => void;
  onChangeStatus?: (task: Task, nextStatus: Status) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onOpenFull: (task: Task) => void;
  onCreateTask: () => void;
}) {
  const [toggleState, setToggleState] = useState<MorphButtonState>('idle');
  const prevStatusRef = useRef<string | null>(task?.status ?? null);
  const prevTaskIdRef = useRef<number | null>(task?.id ?? null);

  useEffect(() => {
    if (!task) {
      setToggleState('idle');
      prevTaskIdRef.current = null;
      prevStatusRef.current = null;
      return;
    }

    if (prevTaskIdRef.current !== task.id) {
      prevTaskIdRef.current = task.id;
      prevStatusRef.current = task.status;
      setToggleState(busy ? 'loading' : 'idle');
      return;
    }

    if (busy) {
      setToggleState('loading');
      return;
    }

    if (prevStatusRef.current && prevStatusRef.current !== task.status) {
      prevStatusRef.current = task.status;
      setToggleState('success');
      const timer = setTimeout(() => setToggleState('idle'), MOTION_DURATION.successHold);
      return () => clearTimeout(timer);
    }

    prevStatusRef.current = task.status;
    setToggleState('idle');
  }, [task?.id, task?.status, busy]);

  if (!task) {
    return (
      <MotionFadeSlide key="empty-detail" variant="section">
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
      </MotionFadeSlide>
    );
  }

  const taskCategories = getTaskCategories(task);
  const accentCategory =
    (activeType ? taskCategories.find((c) => c.type === activeType) : undefined) ?? taskCategories[0];
  const type = typeInfo[accentCategory?.type ?? task.category_type] ?? typeInfo.departemen;
  const priority = priorityInfo[task.priority];
  const status = statusInfo[task.status];
  const done = task.status === 'done';
  const overdue = !done && fromApiDate(task.deadline).getTime() < Date.now();

  const nextStepStatus: Status =
    task.status === 'todo' ? 'in_progress' : task.status === 'in_progress' ? 'done' : 'todo';
  const nextStepLabel =
    task.status === 'todo'
      ? 'Mulai Kerjakan'
      : task.status === 'in_progress'
        ? 'Tandai Selesai'
        : 'Tandai Belum Selesai';
  const nextStepColor =
    task.status === 'todo' ? colors.maroon : task.status === 'in_progress' ? '#2F6F4E' : colors.navy;

  const handleStatusSelect = (target: Status) => {
    if (busy || target === task.status) return;
    if (onChangeStatus) onChangeStatus(task, target);
    else onToggleDone(task);
  };

  return (
    <MotionFadeSlide key={`task-detail-${task.id}`} variant="section">
      <View style={[ui.card, styles.panel, { borderTopColor: type.color }]}>
        <View style={styles.panelHeader}>
          <Text style={styles.panelKicker}>DETAIL TUGAS TERPILIH</Text>
          <View style={styles.titleRow}>
            <AnimatedCheckbox
              checked={done}
              disabled={busy}
              onToggle={() => onToggleDone(task)}
              activeColor="#2F6F4E"
              inactiveBorderColor={colors.gold}
              size={24}
              accessibilityLabel={done ? 'Tandai belum selesai' : 'Tandai selesai'}
            />
            <Text style={[styles.title, done && styles.titleDone]}>{task.title}</Text>
          </View>
        </View>

        <View style={ui.row}>
          {taskCategories.map((cat) => {
            const info = typeInfo[cat.type] ?? typeInfo.departemen;
            const prefix = cat.type === 'timeline_proker' ? 'Timeline' : info.label;
            return <Badge key={cat.id} label={`${prefix}: ${cat.name}`} color={info.color} bg={info.bg} />;
          })}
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

        {task.photo_name ? <AuthImage key={task.photo_name} task={task} maxHeight={360} /> : null}

        <View style={styles.statusSwitchBox}>
          <Text style={ui.label}>Ubah Status Cepat</Text>
          <View style={ui.row}>
            {(Object.keys(statusInfo) as Status[]).map((key) => (
              <Chip
                key={key}
                label={statusInfo[key].label}
                color={statusInfo[key].color}
                active={task.status === key}
                onPress={() => handleStatusSelect(key)}
              />
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <MorphButton
            label={nextStepLabel}
            loadingLabel="Memperbarui..."
            successLabel="Status Diperbarui"
            state={toggleState}
            backgroundColor={nextStepColor}
            successColor="#2F6F4E"
            errorColor={colors.danger}
            textColor={colors.textLight}
            onPress={() => handleStatusSelect(nextStepStatus)}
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
    </MotionFadeSlide>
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
    gap: 6,
  },
  panelKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
    letterSpacing: 0.8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: colors.navy,
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: colors.muted,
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
  statusSwitchBox: {
    gap: 2,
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
