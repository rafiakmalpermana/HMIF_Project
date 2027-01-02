import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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
import { getTaskCategories, type Category, type CategoryType, type Status, type Task } from '../../src/types';

const SEARCH_DEBOUNCE_MS = 300;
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
  const isWideDesktop = width >= 1200;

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
    const trimmed = search.trim();
    if (!trimmed) {
      setKeyword('');
      return;
    }
    const timer = setTimeout(() => setKeyword(trimmed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Ambil semua status untuk menu/pencarian aktif agar statistik Bento Grid tetap akurat & pindah tab status berlangsung instan
  const loadTasks = useCallback(
    () => dispatch(fetchTasks({ type: activeType, search: keyword || undefined })),
    [dispatch, activeType, keyword]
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

  useEffect(() => {
    if (categoryId && !visibleCategories.some((c) => c.id === categoryId)) {
      setCategoryId(undefined);
    }
  }, [categoryId, visibleCategories]);

  const timelineCategories = useMemo(
    () =>
      categories
        .filter((category) => category.type === 'timeline_proker')
        .sort((a, b) => (a.start_date ?? '9999-12-31').localeCompare(b.start_date ?? '9999-12-31')),
    [categories]
  );

  // Tugas dalam menu & sub-kategori aktif (sebelum dipotong filter status) untuk statistik Bento Grid & hitungan tab
  const sectionTasks = useMemo(
    () =>
      items.filter((task) => {
        const taskCats = getTaskCategories(task);
        if (activeType && !taskCats.some((c) => c.type === activeType)) return false;
        if (categoryId && !taskCats.some((c) => c.id === categoryId)) return false;
        return true;
      }),
    [items, activeType, categoryId]
  );

  const filteredTasks = useMemo(
    () => (status ? sectionTasks.filter((task) => task.status === status) : sectionTasks),
    [sectionTasks, status]
  );

  const selectedTask = useMemo(() => {
    if (filteredTasks.length === 0) return null;
    return filteredTasks.find((task) => task.id === selectedTaskId) ?? filteredTasks[0];
  }, [filteredTasks, selectedTaskId]);

  const stats = useMemo(() => {
    const total = sectionTasks.length;
    const todo = sectionTasks.filter((t) => t.status === 'todo').length;
    const inProgress = sectionTasks.filter((t) => t.status === 'in_progress').length;
    const done = sectionTasks.filter((t) => t.status === 'done').length;

    const now = Date.now();
    const upcoming = sectionTasks
      .filter((t) => t.status !== 'done')
      .map((t) => ({ task: t, ms: fromApiDate(t.deadline).getTime() }))
      .sort((a, b) => a.ms - b.ms);

    const nearest = upcoming.find((u) => u.ms >= now) ?? upcoming[0] ?? null;
    const nearestLabel = nearest ? formatDay(fromApiDate(nearest.task.deadline)) : 'Tidak ada';
    const nearestSub = nearest ? nearest.task.title : 'Semua agenda beres';

    return { total, todo, inProgress, done, nearestLabel, nearestSub };
  }, [sectionTasks]);

  const statusTabItems = useMemo<CategoryTabItem[]>(
    () => [
      { id: 'all', label: 'Semua Status', count: stats.total, color: colors.navy },
      ...TASK_STATUSES.map((key) => ({
        id: key,
        label: statusInfo[key].label,
        count: key === 'todo' ? stats.todo : key === 'in_progress' ? stats.inProgress : stats.done,
        color: statusInfo[key].color,
      })),
    ],
    [stats.total, stats.todo, stats.inProgress, stats.done]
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

  // Filter aktif HANYA menghitung filter yang benar-benar dipilih pengguna (bukan menu navigasi sidebar).
  const hasActiveFilter = Boolean(categoryId || status || keyword);
  const missingCategoryForSection = Boolean(activeType && visibleCategories.length === 0);

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (categoryId) {
      const cat = visibleCategories.find((c) => c.id === categoryId);
      if (cat) parts.push(`kategori "${cat.name}"`);
    }
    if (status) {
      parts.push(`status "${statusInfo[status].label}"`);
    }
    if (keyword) {
      parts.push(`kata kunci "${keyword}"`);
    }
    return parts.join(', ');
  }, [categoryId, visibleCategories, status, keyword]);

  const handleResetFilters = () => {
    setSearch('');
    setKeyword('');
    setCategoryId(undefined);
    setStatus(undefined);
  };

  // Saat pindah menu sidebar, reset filter sub-kategori dan status agar tidak terbawa ke menu lain yang kosong.
  const handleSelectNav = (nextNav: NavKey) => {
    setActiveNav(nextNav);
    setCategoryId(undefined);
    setStatus(undefined);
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

  const handleChangeStatus = async (task: Task, nextStatus: Status) => {
    if (nextStatus === task.status) return;
    setBusyDetail(true);
    const result = await dispatch(updateTask({ id: task.id, body: { status: nextStatus } }));
    if (updateTask.fulfilled.match(result)) {
      await applyReminder(result.payload);
    } else {
      showAlert('Gagal Mengubah Status', result.payload ?? 'Status tugas tidak berubah.');
    }
    setBusyDetail(false);
  };

  const handleToggleDone = async (task: Task) => {
    const nextStatus: Status = task.status === 'done' ? 'todo' : 'done';
    await handleChangeStatus(task, nextStatus);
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
    syncTaskDeadlines,
  }: {
    startDate: string | null;
    endDate: string | null;
    syncTaskDeadlines?: boolean;
  }) => {
    if (!calendarCategory) return;
    const result = await dispatch(
      updateCategory({
        id: calendarCategory.id,
        body: {
          start_date: startDate,
          end_date: endDate,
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
      void loadTasks();
    }
  };

  const pageMeta = PAGE_TITLES[activeNav];
  const bentoCardBasis = isWideDesktop ? styles.bentoCol4 : styles.bentoCol2;
  const donePercent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
  const sectionLabel = activeType ? typeInfo[activeType].label : null;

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
                <Text style={styles.bentoLabel}>Sedang Dikerjakan</Text>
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

        {keyword.length > 0 && (
          <MotionFadeSlide variant="banner">
            <View style={styles.searchBanner}>
              <View style={styles.searchBannerLeft}>
                <Ionicons name="search" size={15} color={colors.navy} />
                <Text style={styles.searchBannerText} numberOfLines={1}>
                  Hasil pencarian untuk <Text style={styles.searchBannerQuery}>&quot;{keyword}&quot;</Text>
                </Text>
              </View>
              <Pressable onPress={handleResetFilters} style={styles.searchBannerReset} hitSlop={8}>
                <Text style={styles.searchBannerResetText}>Reset</Text>
              </Pressable>
            </View>
          </MotionFadeSlide>
        )}

        {error && <ErrorBox message={error} onRetry={loadTasks} />}
        {loading && !refreshing && <ActivityIndicator color={colors.navy} style={styles.spinner} />}

        <MotionFadeSlide key={activeNav} variant="section" style={styles.navContentWrap}>
          {activeNav === 'timeline_proker' ? (
            <TimelineWorkspace
              timelines={timelineCategories}
              tasks={filteredTasks}
              searchKeyword={keyword}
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
                      <View style={styles.filterEmptyRow}>
                        <Text style={styles.filterEmpty}>
                          Belum ada {typeInfo[activeType].label.toLowerCase()}. Tambahkan lewat Kelola Kategori.
                        </Text>
                        <Pressable onPress={() => setManaging(true)} hitSlop={6}>
                          <Text style={styles.filterEmptyAction}>+ Tambah</Text>
                        </Pressable>
                      </View>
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
                    {hasActiveFilter && (
                      <Pressable onPress={handleResetFilters} hitSlop={8}>
                        <Text style={styles.resetFilterLink}>Reset Filter</Text>
                      </Pressable>
                    )}
                  </View>

                  {!loading && !error && filteredTasks.length === 0 ? (
                    <MotionFadeSlide variant="section">
                      <View style={[ui.card, styles.emptyCard]}>
                        <Ionicons
                          name={
                            hasActiveFilter
                              ? 'search-outline'
                              : missingCategoryForSection
                                ? 'folder-open-outline'
                                : 'clipboard-outline'
                          }
                          size={32}
                          color={colors.gold}
                        />
                        <Text style={styles.emptyTitle}>
                          {hasActiveFilter
                            ? 'Tidak ada tugas yang sesuai'
                            : missingCategoryForSection
                              ? `Belum ada kategori ${sectionLabel}`
                              : sectionLabel
                                ? `Belum ada tugas di ${sectionLabel}`
                                : 'Belum ada tugas'}
                        </Text>
                        <Text style={styles.emptyDesc}>
                          {hasActiveFilter
                            ? `Tidak ditemukan tugas untuk ${activeFilterSummary}. Ubah atau reset filter untuk melihat semua tugas.`
                            : missingCategoryForSection
                              ? `Tambahkan kategori ${sectionLabel?.toLowerCase()} terlebih dahulu agar Anda bisa mulai membuat tugas di sini.`
                              : sectionLabel
                                ? `Belum ada tugas pada kategori ${sectionLabel}. Mulai dengan menambahkan tugas baru.`
                                : 'Mulai dengan menambahkan tugas atau program kerja baru.'}
                        </Text>
                        <View style={styles.emptyBtn}>
                          {hasActiveFilter ? (
                            <Button
                              title="Reset Pencarian & Filter"
                              variant="outline"
                              color={colors.navy}
                              onPress={handleResetFilters}
                            />
                          ) : missingCategoryForSection ? (
                            <Button
                              title={`Tambah ${sectionLabel}`}
                              color={colors.gold}
                              onPress={() => setManaging(true)}
                            />
                          ) : (
                            <Button
                              title="Tambah Tugas"
                              color={colors.crimson}
                              onPress={() => router.push('/create')}
                            />
                          )}
                        </View>
                      </View>
                    </MotionFadeSlide>
                  ) : (
                    filteredTasks.map((task, index) => (
                      <MotionListItem key={task.id} index={index}>
                        <TaskCard
                          task={task}
                          activeType={activeType}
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
                      activeType={activeType}
                      busy={busyDetail}
                      onToggleDone={(task) => void handleToggleDone(task)}
                      onChangeStatus={(task, next) => void handleChangeStatus(task, next)}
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
        showSyncTasks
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
    padding: 20,
    paddingBottom: 48,
    gap: 18,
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
  searchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.navy,
  },
  searchBannerQuery: {
    fontWeight: '800',
  },
  searchBannerReset: {
    backgroundColor: colors.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  searchBannerResetText: {
    color: colors.textLight,
    fontSize: 12,
    fontWeight: '700',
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
  filterEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterEmpty: {
    fontSize: 13,
    color: colors.muted,
    fontStyle: 'italic',
    flexShrink: 1,
  },
  filterEmptyAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  workspace: {
    gap: 16,
  },
  workspaceDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  listPane: {
    flex: 1,
    minWidth: 0,
  },
  listPaneDesktop: {
    flex: 0.58,
    minWidth: 0,
  },
  detailPaneDesktop: {
    flex: 0.42,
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
  resetFilterLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.crimson,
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
    textAlign: 'center',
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
