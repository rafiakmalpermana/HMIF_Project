import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AnimatedCheckbox, MorphButton, MotionFadeSlide } from '../../../components/motion';
import type { MorphButtonState } from '../../../components/motion';
import { MOTION_DURATION, useSafeTimeout } from '../../../constants/motion';
import AuthImage from '../../../src/components/AuthImage';
import { Badge, Button, ErrorBox, ui } from '../../../src/components/ui';
import { formatDateTime, fromApiDate } from '../../../src/date';
import { confirmAction, showAlert } from '../../../src/dialog';
import { applyReminder, cancelReminder, isReminderScheduled } from '../../../src/notifications';
import { useAppDispatch, useAppSelector } from '../../../src/store/hooks';
import { deleteTask, fetchTask, updateTask } from '../../../src/store/taskSlice';
import { colors, priorityInfo, statusInfo, typeInfo } from '../../../src/theme';
import { getTaskCategories } from '../../../src/types';

export default function TaskDetailScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const dispatch = useAppDispatch();
  const { current, currentError } = useAppSelector((state) => state.tasks);
  const task = current?.id === id ? current : null;
  const [scheduled, setScheduled] = useState(false);
  const [toggleState, setToggleState] = useState<MorphButtonState>('idle');
  const { schedule } = useSafeTimeout();

  const validId = Number.isInteger(id) && id > 0;

  useFocusEffect(
    useCallback(() => {
      if (validId) void dispatch(fetchTask(id));
    }, [dispatch, id, validId])
  );

  useEffect(() => {
    if (task) void isReminderScheduled(task.id).then(setScheduled);
  }, [task]);

  if (!validId) {
    return (
      <View style={[ui.screen, ui.center]}>
        <ErrorBox message="ID tugas tidak valid." />
        <Button title="Kembali ke Dashboard" variant="outline" onPress={() => router.replace('/')} />
      </View>
    );
  }

  if (!task) {
    return (
      <View style={[ui.screen, ui.center]}>
        {currentError ? (
          <ErrorBox message={currentError} onRetry={() => void dispatch(fetchTask(id))} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const taskCategories = getTaskCategories(task);
  const done = task.status === 'done';

  const toggleDone = async () => {
    setToggleState('loading');
    const result = await dispatch(updateTask({ id, body: { status: done ? 'todo' : 'done' } }));
    if (updateTask.fulfilled.match(result)) {
      await applyReminder(result.payload);
      setToggleState('success');
      schedule(() => setToggleState('idle'), MOTION_DURATION.successHold);
    } else {
      setToggleState('error');
      showAlert('Gagal Mengubah Status', result.payload ?? 'Status tugas tidak berubah.');
      schedule(() => setToggleState('idle'), 900);
    }
  };

  const confirmDelete = () => {
    confirmAction(
      'Hapus Tugas',
      `"${task.title}" akan dihapus permanen.`,
      async () => {
        const result = await dispatch(deleteTask(id));
        if (!deleteTask.fulfilled.match(result)) {
          showAlert('Gagal Menghapus', result.payload ?? 'Tugas tidak terhapus.');
          return;
        }
        await cancelReminder(id);
        if (router.canGoBack()) router.back();
        else router.replace('/');
      },
      'Hapus'
    );
  };

  let reminderText = 'Tidak ada pengingat';
  if (task.reminder_at) {
    const when = fromApiDate(task.reminder_at);
    const state = scheduled
      ? 'Aktif di perangkat ini'
      : when.getTime() <= Date.now()
        ? 'Waktu sudah lewat'
        : 'Belum aktif di perangkat ini';
    reminderText = `${formatDateTime(when)}\n${state}`;
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={[ui.content, styles.content]}>
      <MotionFadeSlide variant="card" style={styles.content}>
        <View style={styles.titleRow}>
          <AnimatedCheckbox
            checked={done}
            disabled={toggleState === 'loading'}
            onToggle={() => void toggleDone()}
            activeColor="#2F6F4E"
            inactiveBorderColor={colors.gold}
            size={24}
            accessibilityLabel={done ? 'Tandai belum selesai' : 'Tandai selesai'}
          />
          <Text style={[styles.title, done && styles.titleDone]}>{task.title}</Text>
        </View>

        <View style={ui.row}>
          {taskCategories.map((cat) => {
            const info = typeInfo[cat.type] ?? typeInfo.departemen;
            const prefix = cat.type === 'timeline_proker' ? 'Timeline' : info.label;
            return <Badge key={cat.id} label={`${prefix}: ${cat.name}`} color={info.color} bg={info.bg} />;
          })}
          <Badge label={`Prioritas ${priorityInfo[task.priority].label}`} color={priorityInfo[task.priority].color} />
          <Badge label={statusInfo[task.status].label} color={statusInfo[task.status].color} />
        </View>

        <View style={[ui.card, styles.card]}>
          <Text style={ui.label}>Deadline</Text>
          <Text style={styles.value}>{formatDateTime(fromApiDate(task.deadline))}</Text>
          <Text style={[ui.label, styles.spaced]}>Pengingat</Text>
          <Text style={styles.value}>{reminderText}</Text>
          <Text style={[ui.label, styles.spaced]}>Deskripsi</Text>
          <Text style={styles.value}>{task.description || '-'}</Text>
        </View>

        {task.photo_name && <AuthImage key={task.photo_name} task={task} />}

        <MorphButton
          label={done ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
          loadingLabel="Memperbarui..."
          successLabel="Status Diperbarui"
          errorLabel="Coba Lagi"
          state={toggleState}
          backgroundColor="#2F6F4E"
          successColor="#2F6F4E"
          errorColor={colors.danger}
          textColor={colors.textLight}
          onPress={() => void toggleDone()}
        />
        <Button
          title="Edit Tugas"
          onPress={() => router.push({ pathname: '/task/edit/[id]', params: { id: String(id) } })}
        />
        <Button title="Hapus Tugas" variant="outline" color={colors.danger} onPress={confirmDelete} />
      </MotionFadeSlide>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: colors.navy },
  titleDone: { textDecorationLine: 'line-through', color: colors.muted },
  card: { gap: 2 },
  spaced: { marginTop: 12 },
  value: { color: colors.text, fontSize: 15 },
});
