import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MorphButton, MotionFadeSlide, MotionListItem, RollingNumber } from '../../components/motion';
import type { MorphButtonState } from '../../components/motion';
import { MOTION_DURATION, useSafeTimeout } from '../../constants/motion';
import { confirmAction, showAlert } from '../dialog';
import { cancelReminder } from '../notifications';
import { addCategory, fetchCategories, removeCategory, updateCategory } from '../store/categorySlice';
import { fetchTasks } from '../store/taskSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { CATEGORY_TYPE_ORDER, colors, gradients, typeInfo } from '../theme';
import type { Category, CategoryType } from '../types';
import BrandHeader from './BrandHeader';
import CalendarModal, { formatTimelineRange } from './CalendarModal';
import { Button, Chip, ErrorBox, Field, ui } from './ui';

const PLACEHOLDER_BY_TYPE: Record<CategoryType, string> = {
  departemen: 'Contoh: Departemen PSDM',
  divisi: 'Contoh: Divisi Kewirausahaan',
  program_kerja: 'Contoh: Seminar Nasional',
  timeline_proker: 'Contoh: Rapat Perdana / Hari H',
};

function groupCategoriesByType(categories: Category[]) {
  return CATEGORY_TYPE_ORDER.map((groupType, index) => ({
    step: index + 1,
    type: groupType,
    info: typeInfo[groupType],
    list: categories
      .filter((category) => category.type === groupType)
      .sort((a, b) => {
        if (groupType === 'timeline_proker') {
          const aDate = a.start_date ?? '9999-12-31';
          const bDate = b.start_date ?? '9999-12-31';
          if (aDate !== bDate) return aDate.localeCompare(bDate);
        }
        return a.name.localeCompare(b.name);
      }),
  }));
}

export default function CategoryModal({
  visible,
  onClose,
  onAdded,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  onAdded?: (category: Category) => void;
  onDeleted?: (deletedId: number) => void;
}) {
  const dispatch = useAppDispatch();
  const { items: categories, error: categoryError } = useAppSelector((state) => state.categories);

  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>('departemen');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [addState, setAddState] = useState<MorphButtonState>('idle');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const { schedule, clearAll } = useSafeTimeout();

  useEffect(() => {
    if (visible) {
      clearAll();
      setAddState('idle');
      void dispatch(fetchCategories());
    }
  }, [visible, dispatch, clearAll]);

  const groupedCategories = useMemo(() => groupCategoriesByType(categories), [categories]);
  const draftRangeText = formatTimelineRange(startDate, endDate);

  const handleSelectType = (nextType: CategoryType) => {
    setType(nextType);
    if (nextType !== 'timeline_proker') {
      setStartDate(null);
      setEndDate(null);
    }
  };

  const handleOpenNewCalendar = () => {
    setEditingCategory(null);
    setCalendarOpen(true);
  };

  const handleOpenEditCalendar = (category: Category) => {
    setEditingCategory(category);
    setCalendarOpen(true);
  };

  const handleSaveCalendar = async ({
    startDate: nextStart,
    endDate: nextEnd,
    syncTaskDeadlines,
  }: {
    startDate: string | null;
    endDate: string | null;
    syncTaskDeadlines?: boolean;
  }) => {
    if (!editingCategory) {
      setStartDate(nextStart);
      setEndDate(nextEnd);
      return;
    }

    const result = await dispatch(
      updateCategory({
        id: editingCategory.id,
        body: {
          start_date: nextStart,
          end_date: nextEnd,
          sync_task_deadlines: Boolean(syncTaskDeadlines),
        },
      })
    );
    if (!updateCategory.fulfilled.match(result)) {
      const msg = result.payload ?? 'Jadwal timeline tidak tersimpan.';
      showAlert('Gagal Menyimpan', msg);
      throw new Error(msg);
    }
    if (syncTaskDeadlines) {
      void dispatch(fetchTasks({}));
    }
  };

  const handleAdd = async () => {
    if (!name.trim()) {
      setAddState('error');
      schedule(() => setAddState('idle'), 900);
      showAlert('Nama Kosong', `Isi nama ${typeInfo[type].label.toLowerCase()} terlebih dahulu.`);
      return;
    }

    setAddState('loading');
    const result = await dispatch(
      addCategory({
        name: name.trim(),
        type,
        start_date: type === 'timeline_proker' ? startDate : null,
        end_date: type === 'timeline_proker' ? endDate : null,
      })
    );

    if (addCategory.fulfilled.match(result)) {
      setName('');
      setStartDate(null);
      setEndDate(null);
      setAddState('success');
      onAdded?.(result.payload);
      schedule(() => setAddState('idle'), MOTION_DURATION.successHold);
    } else {
      setAddState('error');
      showAlert('Gagal Menyimpan', result.payload ?? 'Kategori tidak tersimpan.');
      schedule(() => setAddState('idle'), 900);
    }
  };

  const handleRemove = (category: Category) => {
    confirmAction(
      'Hapus Kategori',
      `Tugas yang hanya berada di "${category.name}" akan ikut terhapus. Tugas yang juga terhubung ke kategori lain tetap dipertahankan.`,
      async () => {
        setDeletingId(category.id);
        const result = await dispatch(removeCategory(category.id));
        setDeletingId(null);

        if (!removeCategory.fulfilled.match(result)) {
          showAlert('Gagal Menghapus', result.payload ?? 'Kategori tidak terhapus.');
          return;
        }
        await Promise.all(result.payload.deleted_task_ids.map(cancelReminder));
        onDeleted?.(category.id);
      },
      'Hapus'
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <StatusBar style="light" />

        <LinearGradient
          colors={gradients.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroHeader}
        >
          <SafeAreaView edges={['top']}>
            <View style={styles.heroInner}>
              <View style={styles.heroTopRow}>
                <BrandHeader variant="compact" />
                <Pressable onPress={onClose} style={styles.closePill}>
                  <Text style={styles.closePillText}>Tutup</Text>
                </Pressable>
              </View>

              <View style={styles.goldLine} />

              <Text style={styles.heading}>Kelola Kategori</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
            {categoryError && <ErrorBox message={categoryError} onRetry={() => void dispatch(fetchCategories())} />}

            <Text style={ui.label}>Jenis Kategori</Text>
            <View style={[ui.row, styles.gap]}>
              {CATEGORY_TYPE_ORDER.map((key) => (
                <Chip
                  key={key}
                  label={typeInfo[key].label}
                  color={typeInfo[key].color}
                  active={type === key}
                  onPress={() => handleSelectType(key)}
                />
              ))}
            </View>

            <Field
              label={`Nama ${typeInfo[type].label}`}
              value={name}
              onChangeText={setName}
              maxLength={100}
              placeholder={PLACEHOLDER_BY_TYPE[type]}
            />

            {type === 'timeline_proker' && (
              <MotionFadeSlide variant="section" style={styles.calendarBox}>
                <Text style={ui.label}>Jadwal Timeline</Text>
                <Pressable onPress={handleOpenNewCalendar} style={styles.calendarPicker}>
                  <View style={styles.calendarPickerText}>
                    <Text style={draftRangeText ? styles.calendarValue : styles.calendarPlaceholder}>
                      {draftRangeText ?? 'Pilih tanggal mulai dan selesai'}
                    </Text>
                  </View>
                  <Text style={styles.calendarBadge}>Kalender</Text>
                </Pressable>
              </MotionFadeSlide>
            )}

            <MorphButton
              label={`Tambah ${typeInfo[type].label}`}
              loadingLabel="Menyimpan..."
              successLabel="Ditambahkan!"
              errorLabel="Periksa Nama"
              state={addState}
              backgroundColor={typeInfo[type].color}
              successColor="#2F6F4E"
              errorColor={colors.danger}
              textColor={colors.textLight}
              onPress={() => void handleAdd()}
            />

            {groupedCategories.map((group) => (
              <View key={group.type} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: group.info.color }]}>
                    {group.step}. {group.info.label}
                  </Text>
                  <RollingNumber value={group.list.length} fontSize={13} textStyle={styles.sectionCount} />
                </View>

                {group.list.length === 0 ? (
                  <Text style={styles.empty}>Belum ada {group.info.label.toLowerCase()}.</Text>
                ) : (
                  group.list.map((category, idx) => {
                    const timelineText = formatTimelineRange(category.start_date, category.end_date);
                    return (
                      <MotionListItem key={category.id} index={idx} staggerStepMs={35}>
                        <View style={[ui.card, styles.item, { borderLeftColor: group.info.color }]}>
                          <View style={styles.itemText}>
                            <Text style={styles.name}>{category.name}</Text>
                            {category.type === 'timeline_proker' && (
                              <Text style={styles.timelineDate}>{timelineText ?? 'Jadwal belum diatur'}</Text>
                            )}
                          </View>

                          <View style={styles.itemActions}>
                            {category.type === 'timeline_proker' && (
                              <Pressable
                                onPress={() => handleOpenEditCalendar(category)}
                                hitSlop={8}
                                style={styles.calendarEditBtn}
                              >
                                <Text style={styles.calendarEditText}>Jadwal</Text>
                              </Pressable>
                            )}
                            <Pressable
                              onPress={() => handleRemove(category)}
                              disabled={deletingId === category.id}
                              hitSlop={10}
                              style={styles.deleteBtn}
                            >
                              <Text style={styles.delete}>
                                {deletingId === category.id ? 'Menghapus...' : 'Hapus'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </MotionListItem>
                    );
                  })
                )}
              </View>
            ))}

            <View style={styles.close}>
              <Button title="Tutup" variant="outline" onPress={onClose} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <CalendarModal
          visible={calendarOpen}
          title={editingCategory ? editingCategory.name : 'Atur Jadwal Timeline'}
          initialStart={editingCategory ? editingCategory.start_date : startDate}
          initialEnd={editingCategory ? editingCategory.end_date : endDate}
          showSyncTasks={Boolean(editingCategory)}
          onClose={() => setCalendarOpen(false)}
          onSave={handleSaveCalendar}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  heroHeader: {
    borderBottomWidth: 2,
    borderBottomColor: colors.gold,
  },
  heroInner: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  goldLine: {
    height: 1,
    backgroundColor: colors.gold,
    opacity: 0.45,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textLight,
  },
  closePill: {
    backgroundColor: 'rgba(250, 250, 250, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(169, 134, 67, 0.75)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  closePillText: {
    color: colors.textLight,
    fontWeight: '700',
    fontSize: 12,
  },
  gap: {
    marginBottom: 14,
  },
  calendarBox: {
    marginBottom: 14,
  },
  calendarPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  calendarPickerText: {
    flex: 1,
  },
  calendarValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },
  calendarPlaceholder: {
    fontSize: 14,
    color: colors.muted,
  },
  calendarBadge: {
    backgroundColor: colors.goldSoft,
    color: colors.navy,
    fontWeight: '700',
    fontSize: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    overflow: 'hidden',
  },
  section: {
    marginTop: 22,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
  },
  empty: {
    color: colors.muted,
    fontStyle: 'italic',
    marginTop: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 5,
    marginTop: 8,
    gap: 8,
  },
  itemText: {
    flex: 1,
  },
  name: {
    fontWeight: '700',
    fontSize: 15,
    color: colors.navy,
  },
  timelineDate: {
    fontSize: 12,
    color: colors.crimson,
    marginTop: 3,
    fontWeight: '600',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calendarEditBtn: {
    backgroundColor: colors.goldSoft,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  calendarEditText: {
    color: colors.navy,
    fontWeight: '700',
    fontSize: 12,
  },
  deleteBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  delete: {
    color: colors.danger,
    fontWeight: '700',
  },
  close: {
    marginTop: 24,
  },
});
