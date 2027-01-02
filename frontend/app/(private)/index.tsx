import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  AnimatedCategoryTabs,
  MotionFadeSlide,
  MotionListItem,
  RollingNumber,
} from '../../components/motion';
import type { CategoryTabItem } from '../../components/motion';
import AppLayout, { type NavKey } from '../../src/components/AppLayout';
import CalendarModal, { formatTimelineRange } from '../../src/components/CalendarModal';
import CategoryModal from '../../src/components/CategoryModal';
import TaskCard from '../../src/components/TaskCard';
import TaskDetailPanel from '../../src/components/TaskDetailPanel';
import TimelineWorkspace from '../../src/components/TimelineWorkspace';
import { Button, ErrorBox, ui } from '../../src/components/ui';
import { formatDay, fromApiDate } from '../../src/date';
import { confirmAction, showAlert } from '../../src/dialog';
import { applyReminder, cancelReminder } from '../../src/notifications';
import { logout } from '../../src/store/authSlice';
import { fetchCategories, updateCategory } from '../../src/store/categorySlice';
import { useAppDispatch, useAppSelector } from '../../src/store/hooks';
import { deleteTask, fetchTasks, updateTask } from '../../src/store/taskSlice';
import { colors, statusInfo, typeInfo } from '../../src/theme';
import type { Category, CategoryType, Status, Task } from '../../src/types';

const SEARCH_DEBOUNCE_MS = 350;
const TASK_STATUSES = Object.keys(statusInfo) as Status[];

const PAGE_TITLES: Record<NavKey, { title: string; subtitle: string }> = {
  all: { title: 'Dashboard', subtitle: 'Ringkasan program kerja dan seluruh tugas' },
  departemen: { title: 'Departemen', subtitle: 'Agenda dan tugas per departemen' },
  divisi: { title: 'Divisi', subtitle: 'Koordinasi operasional tiap divisi' },
  program_kerja: { title: 'Program Kerja', subtitle: 'Pantau pelaksanaan program kerja himpunan' },
  timeline_proker: { title: 'Timeline Program Kerja', subtitle: 'Kalender tahapan dan jadwal kegiatan' },
};

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const isWideDesktop = width >= 1024;

  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const categories = useAppSelector((state) => state.categories.items);
  const { items, loading, error } = useAppSelector((state) => state.tasks);

  const [activeNav, setActiveNav] = useState<NavKey>('all');
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState<number>();
  const [status, setStatus] = useState<Status>();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [busyDetail, setBusyDetail] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [managing, setManaging] = useState(false);
  const [calendarCategory, setCalendarCategory] = useState<Category | null>(null);

  const activeType: CategoryType | undefined = activeNav === 'all' ? undefined : activeNav;

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const loadTasks = useCallback(
    () => dispatch(fetchTasks({ type: activeType, status, search: keyword || undefined })),
    [dispatch, activeType, status, keyword]
  );

  useFocusEffect(
    useCallback(() => {
      void loadTasks();
      void dispatch(fetchCategories());
    }, [loadTasks, dispatch])
  );

  const visibleCategories = useMemo(
    () =>
      activeType
        ? categories
            .filter((category) => category.type === activeType)
            .sort((a, b) => {
              if (activeType === 'timeline_proker') {
                const aDate = a.start_date ?? '9999-12-31';
                const bDate = b.start_date ?? '9999-12-31';
                if (aDate !== bDate) return aDate.localeCompare(bDate);
              }
              return a.name.localeCompare(b.name);
            })
        : [],
    [categories, activeType]
  );

  const timelineCategories = useMemo(
    () =>
      categories
        .filter((category) => category.type === 'timeline_proker')
        .sort((a, b) => (a.start_date ?? '9999-12-31').localeCompare(b.start_date ?? '9999-12-31')),
    [categories]
  );

  const filteredTasks = useMemo(
    () => (categoryId ? items.filter((task) => task.category_id === categoryId) : items),
    [items, categoryId]
  );

  const selectedTask = useMemo(() => {
    if (filteredTasks.length === 0) return null;
    return filteredTasks.find((task) => task.id === selectedTaskId) ?? filteredTasks[0];
  }, [filteredTasks, selectedTaskId]);

  const stats = useMemo(() => {
    const total = filteredTasks.length;
    const inProgress = filteredTasks.filter((t) => t.status === 'in_progress').length;
    const done = filteredTasks.filter((t) => t.status === 'done').length;

    const now = Date.now();
    const upcoming = filteredTasks
      .filter((t) => t.status !== 'done')
      .map((t) => ({ task: t, ms: fromApiDate(t.deadline).getTime() }))
      .sort((a, b) => a.ms - b.ms);

    const nearest = upcoming.find((u) => u.ms >= now) ?? upcoming[0] ?? null;
    const nearestLabel = nearest ? formatDay(fromApiDate(nearest.task.deadline)) : 'Tidak ada';
    const nearestSub = nearest ? nearest.task.title : 'Semua agenda beres';

    return { total, inProgress, done, nearestLabel, nearestSub };
  }, [filteredTasks]);

  const statusTabItems = useMemo<CategoryTabItem[]>(
    () => [
      { id: 'all', label: 'Semua Status', color: colors.navy },
      ...TASK_STATUSES.map((key) => ({
        id: key,
        label: statusInfo[key].label,
        color: statusInfo[key].color,
      })),
    ],
    []
  );

  const categoryTabItems = useMemo<CategoryTabItem[]>(() => {
    if (!activeType) return [];
    const accent = typeInfo[activeType].color;
    return [
      { id: 'all', label: 'Semua', color: accent },
      ...visibleCategories.map((category) => {
        const range =
          category.type === 'timeline_proker' ? formatTimelineRange(category.start_date, category.end_date) : null;
        return {
          id: String(category.id),
          label: range ? `${category.name} (${range})` : category.name,
          color: accent,
        };
      }),
    ];
  }, [activeType, visibleCategories]);

  const hasActiveFilter = Boolean(activeType || categoryId || status || keyword);

  const handleSelectNav = (nextNav: NavKey) => {
    setActiveNav(nextNav);
    setCategoryId(undefined);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTasks(), dispatch(fetchCategories())]);
    setRefreshing(false);
  };

  const handleConfirmLogout = () => {
    confirmAction(
      'Keluar Akun',
      'Apakah Anda yakin ingin keluar dari akun ini?',
      () => {
        void dispatch(logout());
      },
      'Keluar'
    );
  };

  const handleOpenTaskFull = (task: Task) => {
    router.push({
      pathname: '/task/[id]',
      params: { id: String(task.id) },
    });
  };

  const handlePressTask = (task: Task) => {
    if (isDesktop) {
      setSelectedTaskId(task.id);
      return;
    }
    handleOpenTaskFull(task);
  };

  const handleToggleDone = async (task: Task) => {
    setBusyDetail(true);
    const nextStatus: Status = task.status === 'done' ? 'todo' : 'done';
    const result = await dispatch(updateTask({ id: task.id, body: { status: nextStatus } }));
    if (updateTask.fulfilled.match(result)) {
      await applyReminder(result.payload);
      void loadTasks();
    } else {
      showAlert('Gagal Mengubah Status', result.payload ?? 'Status tugas tidak berubah.');
    }
    setBusyDetail(false);
  };

  const handleDeleteTask = (task: Task) => {
    confirmAction(
      'Hapus Tugas',
      `"${task.title}" akan dihapus permanen.`,
      async () => {
        const result = await dispatch(deleteTask(task.id));
        if (!deleteTask.fulfilled.match(result)) {
          showAlert('Gagal Menghapus', result.payload ?? 'Tugas tidak terhapus.');
          return;
        }
        await cancelReminder(task.id);
        if (selectedTaskId === task.id) setSelectedTaskId(null);
      },
      'Hapus'
    );
  };

  const handleSaveTimelineCalendar = async ({
    startDate,
    endDate,
  }: {
    startDate: string | null;
    endDate: string | null;
  }) => {
    if (!calendarCategory) return;
    const result = await dispatch(
      updateCategory({
        id: calendarCategory.id,
        body: { start_date: startDate, end_date: endDate },
      })
    );
    if (!updateCategory.fulfilled.match(result)) {
      showAlert('Gagal Menyimpan', result.payload ?? 'Jadwal timeline tidak tersimpan.');
    }
  };

  const pageMeta = PAGE_TITLES[activeNav];
  const bentoCardBasis = isWideDesktop ? styles.bentoCol4 : styles.bentoCol2;
  const donePercent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  return (
    <AppLayout
      activeNav={activeNav}
      onSelectNav={handleSelectNav}
      title={pageMeta.title}
      subtitle={pageMeta.subtitle}
      search={search}
      onChangeSearch={setSearch}
      userName={user?.name ?? 'Pengurus'}
      userNim={user?.nim}
      onManageCategories={() => setManaging(true)}
      onCreateTask={() => router.push('/create')}
      onLogout={handleConfirmLogout}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, isDesktop && styles.contentDesktop]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <View style={styles.bentoGrid}>
          <MotionListItem index={0} style={[styles.bentoItem, bentoCardBasis]} disableExit disableLayout>
            <View style={[ui.card, styles.bentoCard, { borderTopColor: colors.navy }]}>
              <View style={styles.bentoTop}>
                <Text style={styles.bentoLabel}>Total Program / Tugas</Text>
                <Ionicons name="layers-outline" size={18} color={colors.navy} />
              </View>
              <RollingNumber
                value={stats.total}
                fontSize={28}
                textStyle={[styles.bentoValue, { color: colors.navy }]}
              />
              <Text style={styles.bentoSub} numberOfLines={1}>
                {activeType ? `Kategori ${typeInfo[activeType].label}` : 'Seluruh kategori aktif'}
              </Text>
            </View>
          </MotionListItem>

          <MotionListItem index={1} style={[styles.bentoItem, bentoCardBasis]} disableExit disableLayout>
            <View style={[ui.card, styles.bentoCard, { borderTopColor: colors.gold }]}>
              <View style={styles.bentoTop}>
                <Text style={styles.bentoLabel}>Sedang Berjalan</Text>
                <Ionicons name="time-outline" size={18} color={colors.gold} />
              </View>
              <RollingNumber
                value={stats.inProgress}
                fontSize={28}
                textStyle={[styles.bentoValue, { color: colors.gold }]}
              />
              <Text style={styles.bentoSub} numberOfLines={1}>
                Dalam proses pengerjaan
              </Text>
            </View>
          </MotionListItem>

          <MotionListItem index={2} style={[styles.bentoItem, bentoCardBasis]} disableExit disableLayout>
            <View style={[ui.card, styles.bentoCard, { borderTopColor: colors.maroon }]}>
              <View style={styles.bentoTop}>
                <Text style={styles.bentoLabel}>Selesai</Text>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.maroon} />
              </View>
              <RollingNumber
                value={stats.done}
                fontSize={28}
                textStyle={[styles.bentoValue, { color: colors.maroon }]}
              />
              <Text style={styles.bentoSub} numberOfLines={1}>
                {stats.total > 0 ? `${donePercent}% tercapai` : 'Belum ada selesai'}
              </Text>
            </View>
          </MotionListItem>

          <MotionListItem index={3} style={[styles.bentoItem, bentoCardBasis]} disableExit disableLayout>
            <View style={[ui.card, styles.bentoCard, { borderTopColor: colors.crimson }]}>
              <View style={styles.bentoTop}>
                <Text style={styles.bentoLabel}>Agenda Terdekat</Text>
                <Ionicons name="flag-outline" size={18} color={colors.crimson} />
              </View>
              <Text style={[styles.bentoValueSmall, { color: colors.crimson }]} numberOfLines={1}>
                {stats.nearestLabel}
              </Text>
              <Text style={styles.bentoSub} numberOfLines={1}>
                {stats.nearestSub}
              </Text>
            </View>
          </MotionListItem>
        </View>

        {error && <ErrorBox message={error} onRetry={loadTasks} />}
        {loading && !refreshing && <ActivityIndicator color={colors.navy} style={styles.spinner} />}

        <MotionFadeSlide key={activeNav} variant="section" style={styles.navContentWrap}>
          {activeNav === 'timeline_proker' ? (
            <TimelineWorkspace
              timelines={timelineCategories}
              tasks={filteredTasks}
              isDesktop={isDesktop}
              onEditCalendar={(category) => setCalendarCategory(category)}
              onManageCategories={() => setManaging(true)}
              onSelectTask={(task) => handleOpenTaskFull(task)}
            />
          ) : (
            <>
              <View style={[ui.card, styles.filterPanel]}>
                {activeType && (
                  <View style={styles.filterGroup}>
                    <Text style={[styles.filterHeading, { color: typeInfo[activeType].color }]}>
                      Filter {typeInfo[activeType].label}
                    </Text>
                    {visibleCategories.length > 0 ? (
                      <AnimatedCategoryTabs
                        key={activeType}
                        items={categoryTabItems}
                        activeId={categoryId ? String(categoryId) : 'all'}
                        onSelect={(id) => setCategoryId(id === 'all' ? undefined : Number(id))}
                        activeColor={typeInfo[activeType].color}
                        activeTextColor={colors.textLight}
                        inactiveTextColor={colors.navy}
                        trackBackgroundColor={colors.bg}
                      />
                    ) : (
                      <Text style={styles.filterEmpty}>
                        Belum ada {typeInfo[activeType].label.toLowerCase()}. Tambahkan lewat Kelola Kategori.
                      </Text>
                    )}
                  </View>
                )}

                <View style={styles.filterGroup}>
                  <Text style={styles.filterHeading}>Status Pengerjaan</Text>
                  <AnimatedCategoryTabs
                    items={statusTabItems}
                    activeId={status ?? 'all'}
                    onSelect={(id) => setStatus(id === 'all' ? undefined : (id as Status))}
                    activeColor={colors.navy}
                    activeTextColor={colors.textLight}
                    inactiveTextColor={colors.navy}
                    trackBackgroundColor={colors.bg}
                  />
                </View>
              </View>

              <View style={[styles.workspace, isDesktop && styles.workspaceDesktop]}>
                <View style={[styles.listPane, isDesktop && styles.listPaneDesktop]}>
                  <View style={styles.listHeaderRow}>
                    <View style={styles.listTitleRow}>
                      <Text style={styles.listSectionTitle}>Daftar Tugas (</Text>
                      <RollingNumber
                        value={filteredTasks.length}
                        fontSize={15}
                        textStyle={styles.listSectionTitle}
                      />
                      <Text style={styles.listSectionTitle}>)</Text>
                    </View>
                  </View>

                  {!loading && !error && filteredTasks.length === 0 ? (
                    <MotionFadeSlide variant="section">
                      <View style={[ui.card, styles.emptyCard]}>
                        <Ionicons name="clipboard-outline" size={32} color={colors.gold} />
                        <Text style={styles.emptyTitle}>
                          {hasActiveFilter ? 'Tidak ada tugas yang sesuai' : 'Belum ada tugas'}
                        </Text>
                        <Text style={styles.emptyDesc}>
                          {hasActiveFilter
                            ? 'Coba ubah filter kategori, status, atau kata kunci pencarian.'
                            : 'Mulai dengan menambahkan tugas atau program kerja baru.'}
                        </Text>
                        {!hasActiveFilter && (
                          <View style={styles.emptyBtn}>
                            <Button title="Tambah Tugas" color={colors.crimson} onPress={() => router.push('/create')} />
                          </View>
                        )}
                      </View>
                    </MotionFadeSlide>
                  ) : (
                    filteredTasks.map((task, index) => (
                      <MotionListItem key={task.id} index={index}>
                        <TaskCard
                          task={task}
                          selected={isDesktop && selectedTask?.id === task.id}
                          onPress={() => handlePressTask(task)}
                          onToggleDone={(item) => void handleToggleDone(item)}
                        />
                      </MotionListItem>
                    ))
                  )}
                </View>

                {isDesktop && (
                  <View style={styles.detailPaneDesktop}>
                    <TaskDetailPanel
                      task={selectedTask}
                      busy={busyDetail}
                      onToggleDone={(task) => void handleToggleDone(task)}
                      onEdit={(task) => router.push({ pathname: '/task/edit/[id]', params: { id: String(task.id) } })}
                      onDelete={handleDeleteTask}
                      onOpenFull={handleOpenTaskFull}
                      onCreateTask={() => router.push('/create')}
                    />
                  </View>
                )}
              </View>
            </>
          )}
        </MotionFadeSlide>
      </ScrollView>

      <CategoryModal
        visible={managing}
        onClose={() => setManaging(false)}
        onDeleted={(deletedId) => {
          if (categoryId === deletedId) setCategoryId(undefined);
          void loadTasks();
        }}
      />

      <CalendarModal
        visible={Boolean(calendarCategory)}
        title={calendarCategory ? calendarCategory.name : 'Atur Jadwal Timeline'}
        initialStart={calendarCategory?.start_date}
        initialEnd={calendarCategory?.end_date}
        onClose={() => setCalendarCategory(null)}
        onSave={handleSaveTimelineCalendar}
      />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 100,
    gap: 16,
  },
  contentDesktop: {
    padding: 24,
    paddingBottom: 48,
    gap: 20,
  },
  navContentWrap: {
    gap: 16,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  bentoItem: {
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  bentoCol2: {
    width: '50%',
  },
  bentoCol4: {
    width: '25%',
  },
  bentoCard: {
    borderTopWidth: 4,
    gap: 6,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  bentoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    flex: 1,
  },
  bentoValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  bentoValueSmall: {
    fontSize: 16,
    fontWeight: '800',
    marginVertical: 4,
  },
  bentoSub: {
    fontSize: 12,
    color: colors.muted,
  },
  spinner: {
    marginVertical: 8,
  },
  filterPanel: {
    gap: 12,
  },
  filterGroup: {
    gap: 8,
  },
  filterHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  filterEmpty: {
    fontSize: 13,
    color: colors.muted,
    fontStyle: 'italic',
  },
  workspace: {
    gap: 16,
  },
  workspaceDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  listPane: {
    flex: 1,
  },
  listPaneDesktop: {
    flex: 0.6,
    minWidth: 0,
  },
  detailPaneDesktop: {
    flex: 0.4,
    minWidth: 0,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  listTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.navy,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBtn: {
    marginTop: 8,
  },
});
