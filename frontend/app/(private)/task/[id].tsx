import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import AuthImage from '../../../src/components/AuthImage';
import { Badge, Button, ErrorBox, ui } from '../../../src/components/ui';
import { formatDateTime, fromApiDate } from '../../../src/date';
import { confirmAction, showAlert } from '../../../src/dialog';
import { applyReminder, cancelReminder, isReminderScheduled } from '../../../src/notifications';
import { useAppDispatch, useAppSelector } from '../../../src/store/hooks';
import { deleteTask, fetchTask, updateTask } from '../../../src/store/taskSlice';
import { colors, priorityInfo, statusInfo, typeInfo } from '../../../src/theme';

export default function TaskDetailScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const dispatch = useAppDispatch();
  const { current, currentError } = useAppSelector((state) => state.tasks);
  const task = current?.id === id ? current : null;
  const [scheduled, setScheduled] = useState(false);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void dispatch(fetchTask(id));
    }, [dispatch, id])
  );

  useEffect(() => {
    if (task) void isReminderScheduled(task.id).then(setScheduled);
  }, [task]);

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

  const type = typeInfo[task.category_type] ?? typeInfo.departemen;
  const done = task.status === 'done';

  const toggleDone = async () => {
    setBusy(true);
    const result = await dispatch(updateTask({ id, body: { status: done ? 'todo' : 'done' } }));
    if (updateTask.fulfilled.match(result)) await applyReminder(result.payload);
    else showAlert('Gagal Mengubah Status', result.payload ?? 'Status tugas tidak berubah.');
    setBusy(false);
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
      <Text style={styles.title}>{task.title}</Text>
      <View style={ui.row}>
        <Badge label={`${type.label}: ${task.category_name}`} color={type.color} bg={type.bg} />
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

      <Button
        title={done ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
        color="#2F6F4E"
        loading={busy}
        onPress={toggleDone}
      />
      <Button
        title="Edit Tugas"
        onPress={() => router.push({ pathname: '/task/edit/[id]', params: { id: String(id) } })}
      />
      <Button title="Hapus Tugas" variant="outline" color={colors.danger} onPress={confirmDelete} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  title: { fontSize: 22, fontWeight: '800', color: colors.navy },
  card: { gap: 2 },
  spaced: { marginTop: 12 },
  value: { color: colors.text, fontSize: 15 },
});