import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { MorphButton, MotionFadeSlide } from '../../components/motion';
import type { MorphButtonState } from '../../components/motion';
import { MOTION_DURATION, useSafeTimeout } from '../../constants/motion';
import { formatDateTime, fromApiDate, toApiDate } from '../date';
import { showAlert } from '../dialog';
import { pickPhoto } from '../media';
import { ensureNotificationPermission } from '../notifications';
import { fetchCategories } from '../store/categorySlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { CATEGORY_TYPE_ORDER, colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import {
  getTaskCategories,
  type CategoryType,
  type PickedPhoto,
  type Priority,
  type Status,
  type Task,
  type TaskInput,
} from '../types';
import AuthImage from './AuthImage';
import { formatTimelineRange } from './CalendarModal';
import CategoryModal from './CategoryModal';
import DateTimeField from './DateTimeField';
import { Button, Chip, ErrorBox, Field, ui } from './ui';
import ZoomablePhoto from './ZoomablePhoto';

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

function buildInitialSelection(task?: Task): Partial<Record<CategoryType, number>> {
  if (!task) return {};
  const map: Partial<Record<CategoryType, number>> = {};
  for (const cat of getTaskCategories(task)) {
    if (map[cat.type] === undefined) {
      map[cat.type] = cat.id;
    }
  }
  return map;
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
  const [selectedByType, setSelectedByType] = useState<Partial<Record<CategoryType, number>>>(() =>
    buildInitialSelection(task)
  );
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
  const { schedule } = useSafeTimeout();

  const reminder = offset === null ? customReminder : new Date(deadline.getTime() - offset * 60_000);

  useEffect(() => {
    void dispatch(fetchCategories());
  }, [dispatch]);

  const selectedCategoryIds = useMemo(() => {
    const validIds = new Set(categories.map((c) => c.id));
    const ordered: number[] = [];
    for (const type of CATEGORY_TYPE_ORDER) {
      const pickedId = selectedByType[type];
      if (pickedId !== undefined && validIds.has(pickedId)) {
        ordered.push(pickedId);
      }
    }
    return ordered;
  }, [selectedByType, categories]);

  const selectedTimelineCategory = useMemo(() => {
    const pickedId = selectedByType.timeline_proker;
    if (pickedId === undefined) return null;
    return categories.find((c) => c.id === pickedId && c.type === 'timeline_proker') ?? null;
  }, [selectedByType.timeline_proker, categories]);

  const applyTimelineDateToDeadline = (ymd: string) => {
    const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return;
    setDeadline((prev) => {
      const next = new Date(prev);
      next.setFullYear(y, m - 1, d);
      return next;
    });
  };

  const toggleCategory = (type: CategoryType, id: number) => {
    const isDeselecting = selectedByType[type] === id;
    setSelectedByType((prev) => {
      const next = { ...prev };
      if (next[type] === id) {
        delete next[type];
      } else {
        next[type] = id;
      }
      return next;
    });

    // Saat memilih Timeline Proker yang sudah punya jadwal, sesuaikan tanggal deadline (jam tetap)
    if (!isDeselecting && type === 'timeline_proker') {
      const picked = categories.find((c) => c.id === id);
      const targetDate = picked?.end_date ?? picked?.start_date;
      if (targetDate) {
        applyTimelineDateToDeadline(targetDate);
      }
    }
  };

  const toggleReminder = async (value: boolean) => {
    if (value && !(await ensureNotificationPermission())) return;
    setRemind(value);
  };

  const flashErrorState = () => {
    setSubmitState('error');
    schedule(() => setSubmitState('idle'), 900);
  };

  const submit = async () => {
    if (!title.trim()) {
      flashErrorState();
      return showAlert('Judul Kosong', 'Isi judul tugas.');
    }
    if (selectedCategoryIds.length === 0) {
      flashErrorState();
      return showAlert('Kategori Kosong', 'Pilih minimal satu kategori tugas.');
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
          category_id: selectedCategoryIds[0],
          category_ids: selectedCategoryIds,
          deadline: toApiDate(deadline),
          priority,
          status,
          description: description.trim() || null,
          reminder_at: reminderAt,
        },
        photo
      );
      setSubmitState('success');
      schedule(() => setSubmitState('idle'), MOTION_DURATION.successHold);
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

          <View style={styles.categoryHeaderRow}>
            <Text style={ui.label}>Kategori</Text>
            <View style={styles.selectedPill}>
              <Text style={styles.selectedPillText}>
                {selectedCategoryIds.length}/{CATEGORY_TYPE_ORDER.length} terhubung
              </Text>
            </View>
          </View>
          <Text style={styles.categoryHint}>
            Pilih satu atau lebih kategori (maks. 1 per jenis) agar tugas otomatis tersinkron ke Departemen, Divisi,
            Program Kerja, dan Timeline. Tap ulang chip aktif untuk membatalkan.
          </Text>

          {categoryError && <ErrorBox message={categoryError} onRetry={() => void dispatch(fetchCategories())} />}
          {categories.length === 0 && !categoryError && (
            <Text style={styles.hint}>Belum ada kategori. Tambahkan lewat tombol di bawah.</Text>
          )}
          {CATEGORY_TYPE_ORDER.map((type) => {
            const list = categories.filter((c) => c.type === type);
            const hasSelection = selectedByType[type] !== undefined && list.some((c) => c.id === selectedByType[type]);
            return (
              list.length > 0 && (
                <View key={type} style={styles.group}>
                  <View style={styles.groupHeaderRow}>
                    <Text style={[styles.groupLabel, { color: typeInfo[type].color }]}>{typeInfo[type].label}</Text>
                    {hasSelection && <Text style={styles.groupPickedTag}>Terpilih</Text>}
                  </View>
                  <View style={ui.row}>
                    {list.map((c) => {
                      const range =
                        type === 'timeline_proker' ? formatTimelineRange(c.start_date, c.end_date) : null;
                      return (
                        <Chip
                          key={c.id}
                          label={range ? `${c.name} (${range})` : c.name}
                          color={typeInfo[type].color}
                          active={selectedByType[type] === c.id}
                          onPress={() => toggleCategory(type, c.id)}
                        />
                      );
                    })}
                  </View>
                </View>
              )
            );
          })}
          <View style={styles.block}>
            <Button title="Kelola Kategori" variant="outline" onPress={() => setManaging(true)} />
          </View>

          <DateTimeField label="Deadline" value={deadline} onChange={setDeadline} />
          {selectedTimelineCategory && (
            <Text style={styles.timelineSyncNote}>
              {selectedTimelineCategory.start_date
                ? `Tersinkron dengan jadwal Timeline "${selectedTimelineCategory.name}" (${formatTimelineRange(selectedTimelineCategory.start_date, selectedTimelineCategory.end_date)}). Mengubah deadline akan ikut menyesuaikan kalender.`
                : `Jadwal Timeline "${selectedTimelineCategory.name}" belum diatur — akan otomatis diisi mengikuti tanggal deadline saat disimpan.`}
            </Text>
          )}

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
                <ZoomablePhoto
                  source={{ uri: photo.uri }}
                  initialWidth={photo.width}
                  initialHeight={photo.height}
                  maxHeight={300}
                  title={title.trim() || 'Pratinjau Foto Lampiran'}
                />
              </MotionFadeSlide>
            ) : (
              task?.photo_name && <AuthImage key={task.photo_name} task={task} maxHeight={300} />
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
        onAdded={(created) => {
          setSelectedByType((prev) => ({
            ...prev,
            [created.type]: created.id,
          }));
          if (created.type === 'timeline_proker') {
            const targetDate = created.end_date ?? created.start_date;
            if (targetDate) applyTimelineDateToDeadline(targetDate);
          }
        }}
        onDeleted={(deletedId) =>
          setSelectedByType((prev) => {
            const next = { ...prev };
            for (const key of CATEGORY_TYPE_ORDER) {
              if (next[key] === deletedId) delete next[key];
            }
            return next;
          })
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectedPill: {
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 6,
  },
  selectedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.navy,
  },
  categoryHint: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
    marginBottom: 10,
  },
  group: { marginBottom: 10 },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  groupLabel: { fontWeight: '700' },
  groupPickedTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F6F4E',
  },
  block: { marginBottom: 16, gap: 8 },
  photoButtons: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontWeight: '700', color: colors.navy },
  reminder: { gap: 8 },
  timelineSyncNote: { fontSize: 12, color: colors.navy, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.gold, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginTop: -6, marginBottom: 14, lineHeight: 17 },
  hint: { color: colors.muted, marginBottom: 8 },
});
