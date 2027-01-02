import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { MorphButton, MotionFadeSlide } from '../../components/motion';
import type { MorphButtonState } from '../../components/motion';
import { MOTION_DURATION } from '../../constants/motion';
import { formatDateTime, fromApiDate, toApiDate } from '../date';
import { showAlert } from '../dialog';
import { pickPhoto } from '../media';
import { ensureNotificationPermission } from '../notifications';
import { fetchCategories } from '../store/categorySlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { CATEGORY_TYPE_ORDER, colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import type { PickedPhoto, Priority, Status, Task, TaskInput } from '../types';
import AuthImage from './AuthImage';
import CategoryModal from './CategoryModal';
import DateTimeField from './DateTimeField';
import { Button, Chip, ErrorBox, Field, ui } from './ui';

const PRESETS = [
  { label: '1 Hari', minutes: 1440 },
  { label: '3 Jam', minutes: 180 },
  { label: '1 Jam', minutes: 60 },
  { label: '15 Menit', minutes: 15 },
];

function tomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setSeconds(0, 0);
  return date;
}

export default function TaskForm({
  task,
  submitLabel,
  onSubmit,
}: {
  task?: Task;
  submitLabel: string;
  onSubmit: (input: TaskInput, photo: PickedPhoto | null) => Promise<void>;
}) {
  const dispatch = useAppDispatch();
  const { items: categories, error: categoryError } = useAppSelector((state) => state.categories);

  const [title, setTitle] = useState(task?.title ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(task?.category_id ?? null);
  const [deadline, setDeadline] = useState(() => (task ? fromApiDate(task.deadline) : tomorrow()));
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<Status>(task?.status ?? 'todo');
  const [description, setDescription] = useState(task?.description ?? '');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [remind, setRemind] = useState(!!task?.reminder_at);
  const [offset, setOffset] = useState<number | null>(task?.reminder_at ? null : 60);
  const [customReminder, setCustomReminder] = useState(() =>
    task?.reminder_at ? fromApiDate(task.reminder_at) : new Date(Date.now() + 3600_000)
  );
  const [submitState, setSubmitState] = useState<MorphButtonState>('idle');
  const [managing, setManaging] = useState(false);

  const reminder = offset === null ? customReminder : new Date(deadline.getTime() - offset * 60_000);

  useEffect(() => {
    void dispatch(fetchCategories());
  }, [dispatch]);

  const toggleReminder = async (value: boolean) => {
    if (value && !(await ensureNotificationPermission())) return;
    setRemind(value);
  };

  const flashErrorState = () => {
    setSubmitState('error');
    setTimeout(() => setSubmitState('idle'), 900);
  };

  const submit = async () => {
    if (!title.trim()) {
      flashErrorState();
      return showAlert('Judul Kosong', 'Isi judul tugas.');
    }
    if (!categories.some((c) => c.id === categoryId)) {
      flashErrorState();
      return showAlert('Kategori Kosong', 'Pilih kategori tugas.');
    }

    const reminderAt = remind && status !== 'done' ? toApiDate(reminder) : null;
    if (reminderAt) {
      if (reminderAt > toApiDate(deadline)) {
        flashErrorState();
        return showAlert('Pengingat Tidak Valid', 'Waktu pengingat harus sebelum deadline.');
      }
      if (reminderAt !== task?.reminder_at && reminder.getTime() <= Date.now()) {
        flashErrorState();
        return showAlert('Pengingat Sudah Lewat', 'Pilih waktu pengingat yang lain.');
      }
    }

    setSubmitState('loading');
    try {
      await onSubmit(
        {
          title: title.trim(),
          category_id: categoryId!,
          deadline: toApiDate(deadline),
          priority,
          status,
          description: description.trim() || null,
          reminder_at: reminderAt,
        },
        photo
      );
      setSubmitState('success');
      setTimeout(() => setSubmitState('idle'), MOTION_DURATION.successHold);
    } catch {
      flashErrorState();
    }
  };

  const choosePhoto = async (source: 'camera' | 'gallery') => {
    const picked = await pickPhoto(source);
    if (picked) setPhoto(picked);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={ui.screen}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <MotionFadeSlide variant="card">
          <Field
            label="Judul Tugas"
            placeholder="Masukkan judul tugas"
            value={title}
            onChangeText={setTitle}
            maxLength={150}
          />

          <Text style={ui.label}>Kategori</Text>
          {categoryError && <ErrorBox message={categoryError} onRetry={() => void dispatch(fetchCategories())} />}
          {categories.length === 0 && !categoryError && (
            <Text style={styles.hint}>Belum ada kategori. Tambahkan lewat tombol di bawah.</Text>
          )}
          {CATEGORY_TYPE_ORDER.map((type) => {
            const list = categories.filter((c) => c.type === type);
            return (
              list.length > 0 && (
                <View key={type} style={styles.group}>
                  <Text style={[styles.groupLabel, { color: typeInfo[type].color }]}>{typeInfo[type].label}</Text>
                  <View style={ui.row}>
                    {list.map((c) => (
                      <Chip
                        key={c.id}
                        label={c.name}
                        color={typeInfo[type].color}
                        active={categoryId === c.id}
                        onPress={() => setCategoryId(c.id)}
                      />
                    ))}
                  </View>
                </View>
              )
            );
          })}
          <View style={styles.block}>
            <Button title="Kelola Kategori" variant="outline" onPress={() => setManaging(true)} />
          </View>

          <DateTimeField label="Deadline" value={deadline} onChange={setDeadline} />

          <Text style={ui.label}>Prioritas</Text>
          <View style={[ui.row, styles.block]}>
            {(Object.keys(priorityInfo) as Priority[]).map((key) => (
              <Chip
                key={key}
                label={priorityInfo[key].label}
                color={priorityInfo[key].color}
                active={priority === key}
                onPress={() => setPriority(key)}
              />
            ))}
          </View>

          {task && (
            <>
              <Text style={ui.label}>Status</Text>
              <View style={[ui.row, styles.block]}>
                {(Object.keys(statusInfo) as Status[]).map((key) => (
                  <Chip
                    key={key}
                    label={statusInfo[key].label}
                    color={statusInfo[key].color}
                    active={status === key}
                    onPress={() => setStatus(key)}
                  />
                ))}
              </View>
            </>
          )}

          <Field
            label="Deskripsi (Opsional)"
            placeholder="Tambahkan catatan atau rincian tugas"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={5000}
          />

          <Text style={ui.label}>Foto Lampiran</Text>
          <View style={styles.block}>
            {photo ? (
              <MotionFadeSlide variant="section">
                <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="contain" />
              </MotionFadeSlide>
            ) : (
              task?.photo_name && <AuthImage key={task.photo_name} task={task} />
            )}
            <View style={styles.photoButtons}>
              <View style={styles.flex}>
                <Button title="Kamera" variant="outline" onPress={() => choosePhoto('camera')} />
              </View>
              <View style={styles.flex}>
                <Button title="Galeri" variant="outline" onPress={() => choosePhoto('gallery')} />
              </View>
            </View>
            {photo && (
              <Button title="Hapus Foto Baru" variant="outline" color={colors.muted} onPress={() => setPhoto(null)} />
            )}
          </View>

          {status !== 'done' && (
            <View style={[ui.card, styles.block]}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Pengingat</Text>
                <Switch value={remind} onValueChange={toggleReminder} />
              </View>
              {remind && (
                <MotionFadeSlide variant="section" style={styles.reminder}>
                  <Text style={ui.label}>Sebelum Deadline</Text>
                  <View style={ui.row}>
                    {PRESETS.map((p) => (
                      <Chip
                        key={p.minutes}
                        label={p.label}
                        active={offset === p.minutes}
                        onPress={() => setOffset(p.minutes)}
                      />
                    ))}
                    <Chip
                      label="Atur Sendiri"
                      active={offset === null}
                      onPress={() => {
                        setCustomReminder(reminder);
                        setOffset(null);
                      }}
                    />
                  </View>
                  {offset === null && (
                    <MotionFadeSlide variant="section">
                      <DateTimeField label="Waktu Pengingat" value={customReminder} onChange={setCustomReminder} />
                    </MotionFadeSlide>
                  )}
                  <Text style={styles.hint}>Diingatkan pada {formatDateTime(reminder)}</Text>
                </MotionFadeSlide>
              )}
            </View>
          )}

          <MorphButton
            label={submitLabel}
            loadingLabel="Menyimpan..."
            successLabel="Tersimpan!"
            errorLabel="Periksa Form"
            state={submitState}
            backgroundColor={colors.primary}
            successColor="#2F6F4E"
            errorColor={colors.danger}
            textColor={colors.textLight}
            onPress={() => void submit()}
          />
        </MotionFadeSlide>
      </ScrollView>

      <CategoryModal
        visible={managing}
        onClose={() => setManaging(false)}
        onAdded={(created) => setCategoryId(created.id)}
        onDeleted={(deletedId) => {
          if (categoryId === deletedId) setCategoryId(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: 10 },
  groupLabel: { fontWeight: '700', marginBottom: 6 },
  block: { marginBottom: 16, gap: 8 },
  preview: { width: '100%', height: 240, borderRadius: 12, backgroundColor: colors.border },
  photoButtons: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontWeight: '700', color: colors.navy },
  reminder: { gap: 8 },
  hint: { color: colors.muted, marginBottom: 8 },
});
