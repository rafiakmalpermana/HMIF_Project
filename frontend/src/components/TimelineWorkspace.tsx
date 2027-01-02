import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MotionFadeSlide, MotionListItem, RollingNumber } from '../../components/motion';
import { formatDateTime, fromApiDate } from '../date';
import { colors, statusInfo } from '../theme';
import { getTaskCategories, type Category, type Task } from '../types';
import { formatShortDate, formatTimelineRange } from './CalendarModal';
import { Badge, Button, ui } from './ui';

const MONTHS_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const TIMELINE_PALETTE = [colors.navy, colors.maroon, colors.gold, colors.crimson, '#2F6F4E'];

function toYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function todayYmd(): string {
  const now = new Date();
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
}

function coversDate(category: Category, ymd: string): boolean {
  if (!category.start_date) return false;
  const start = category.start_date.slice(0, 10);
  const end = (category.end_date ?? category.start_date).slice(0, 10);
  return ymd >= start && ymd <= end;
}

export default function TimelineWorkspace({
  timelines,
  tasks,
  searchKeyword = '',
  isDesktop,
  onEditCalendar,
  onManageCategories,
  onSelectTask,
}: {
  timelines: Category[];
  tasks: Task[];
  searchKeyword?: string;
  isDesktop: boolean;
  onEditCalendar: (category: Category) => void;
  onManageCategories: () => void;
  onSelectTask: (task: Task) => void;
}) {
  const today = todayYmd();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [viewMode, setViewMode] = useState<'day' | 'all'>('all');
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const normalizedQuery = searchKeyword.trim().toLowerCase();

  const colorMap = useMemo(() => {
    const map = new Map<number, string>();
    timelines.forEach((item, index) => {
      map.set(item.id, TIMELINE_PALETTE[index % TIMELINE_PALETTE.length]);
    });
    return map;
  }, [timelines]);

  const searchedTimelines = useMemo(() => {
    if (!normalizedQuery) return timelines;
    const matchedCategoryIds = new Set<number>();
    tasks.forEach((task) => {
      getTaskCategories(task).forEach((cat) => matchedCategoryIds.add(cat.id));
    });
    return timelines.filter(
      (item) =>
        item.name.toLowerCase().includes(normalizedQuery) || matchedCategoryIds.has(item.id)
    );
  }, [timelines, tasks, normalizedQuery]);

  const weeks = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const offset = (firstDay + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: (string | null)[] = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(toYmd(viewYear, viewMonth, day));
    }
    while (cells.length % 7 !== 0) cells.push(null);

    const rows: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewYear, viewMonth]);

  const displayedTimelines = useMemo(() => {
    if (viewMode === 'all') return searchedTimelines;
    return searchedTimelines.filter((item) => coversDate(item, selectedDate));
  }, [searchedTimelines, viewMode, selectedDate]);

  const displayedTasks = useMemo(() => {
    if (viewMode === 'all') return tasks;
    return tasks.filter((task) => task.deadline.slice(0, 10) === selectedDate);
  }, [tasks, viewMode, selectedDate]);

  const changeMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(today);
    setViewMode('day');
  };

  const handleSelectDate = (ymd: string) => {
    setSelectedDate(ymd);
    setViewMode('day');
  };

  const handleFocusTimeline = (item: Category) => {
    const target = item.start_date ?? item.end_date;
    if (!target) {
      onEditCalendar(item);
      return;
    }
    const [y, m] = target.slice(0, 10).split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
      setSelectedDate(target.slice(0, 10));
      setViewMode('day');
    }
  };

  return (
    <View style={[styles.wrap, isDesktop && styles.wrapDesktop]}>
      <View style={[ui.card, styles.calendarCard, isDesktop && styles.calendarDesktop]}>
        <View style={styles.calTopRow}>
          <View>
            <Text style={styles.sectionKicker}>KALENDER PROGRAM KERJA</Text>
            <Text style={styles.monthTitle}>
              {MONTHS_FULL[viewMonth]} {viewYear}
            </Text>
          </View>

          <View style={styles.calNavGroup}>
            <Pressable onPress={jumpToToday} style={styles.todayChip}>
              <Text style={styles.todayChipText}>Hari Ini</Text>
            </Pressable>
            <Pressable onPress={() => changeMonth(-1)} style={styles.navIconBtn} hitSlop={8}>
              <Ionicons name="chevron-back" size={18} color={colors.navy} />
            </Pressable>
            <Pressable onPress={() => changeMonth(1)} style={styles.navIconBtn} hitSlop={8}>
              <Ionicons name="chevron-forward" size={18} color={colors.navy} />
            </Pressable>
          </View>
        </View>

        <View style={styles.weekHeader}>
          {WEEKDAYS.map((day) => (
            <Text key={day} style={styles.weekdayLabel}>
              {day}
            </Text>
          ))}
        </View>

        <MotionFadeSlide key={`${viewYear}-${viewMonth}`} variant="section" style={styles.grid}>
          {weeks.map((week, rowIdx) => (
            <View key={rowIdx} style={styles.weekRow}>
              {week.map((ymd, colIdx) => {
                if (!ymd) return <View key={colIdx} style={styles.cell} />;

                const dayNum = Number(ymd.slice(8, 10));
                const matched = searchedTimelines.filter((item) => coversDate(item, ymd));
                const hasTaskDeadline = tasks.some((t) => t.deadline.slice(0, 10) === ymd);
                const isSelected = viewMode === 'day' && ymd === selectedDate;
                const isToday = ymd === today;

                return (
                  <Pressable
                    key={ymd}
                    onPress={() => handleSelectDate(ymd)}
                    style={[
                      styles.cell,
                      matched.length > 0 && styles.cellScheduled,
                      isToday && !isSelected && styles.cellToday,
                      isSelected && styles.cellSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        isToday && !isSelected && styles.dayNumToday,
                        isSelected && styles.dayNumSelected,
                      ]}
                    >
                      {dayNum}
                    </Text>

                    <View style={styles.dotsRow}>
                      {matched.slice(0, hasTaskDeadline ? 2 : 3).map((item) => (
                        <View
                          key={item.id}
                          style={[
                            styles.dot,
                            { backgroundColor: isSelected ? colors.gold : (colorMap.get(item.id) ?? colors.navy) },
                          ]}
                        />
                      ))}
                      {hasTaskDeadline && (
                        <View
                          style={[
                            styles.deadlineDot,
                            {
                              backgroundColor: isSelected ? colors.textLight : colors.crimson,
                              borderColor: isSelected ? colors.gold : '#FFFFFF',
                            },
                          ]}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </MotionFadeSlide>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]} />
            <Text style={styles.legendText}>Ada Jadwal Timeline</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.crimson }]} />
            <Text style={styles.legendText}>Deadline Tugas</Text>
          </View>
        </View>
      </View>

      <View style={[styles.agendaColumn, isDesktop && styles.agendaDesktop]}>
        <View style={[ui.card, styles.agendaCard]}>
          <View style={styles.agendaHeader}>
            <View style={styles.agendaHeaderText}>
              <Text style={styles.sectionKicker}>
                {viewMode === 'all' ? 'SEMUA TIMELINE PROKER' : 'AGENDA TANGGAL TERPILIH'}
              </Text>
              {viewMode === 'all' ? (
                <View style={styles.agendaCountRow}>
                  <RollingNumber value={searchedTimelines.length} fontSize={17} textStyle={styles.agendaTitle} />
                  <Text style={styles.agendaTitle}> Tahapan Terjadwal</Text>
                </View>
              ) : (
                <Text style={styles.agendaTitle}>{formatShortDate(selectedDate)}</Text>
              )}
            </View>

            <View style={styles.modeSwitch}>
              <Pressable
                onPress={() => setViewMode('all')}
                style={[styles.modeBtn, viewMode === 'all' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeBtnText, viewMode === 'all' && styles.modeBtnTextActive]}>Semua</Text>
              </Pressable>
              <Pressable
                onPress={() => setViewMode('day')}
                style={[styles.modeBtn, viewMode === 'day' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeBtnText, viewMode === 'day' && styles.modeBtnTextActive]}>Tanggal</Text>
              </Pressable>
            </View>
          </View>

          <MotionFadeSlide key={`tl-${viewMode}-${selectedDate}-${normalizedQuery}`} variant="section">
            {displayedTimelines.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  {normalizedQuery
                    ? `Tidak ada tahapan timeline yang cocok dengan "${searchKeyword.trim()}".`
                    : viewMode === 'all'
                      ? 'Belum ada Timeline Program Kerja. Tambahkan lewat Kelola Kategori.'
                      : 'Tidak ada jadwal timeline pada tanggal ini.'}
                </Text>
                {viewMode === 'all' && !normalizedQuery && (
                  <Button title="Tambah Timeline" color={colors.crimson} onPress={onManageCategories} />
                )}
              </View>
            ) : (
              <View style={styles.timelineList}>
                {displayedTimelines.map((item, idx) => {
                  const accent = colorMap.get(item.id) ?? colors.crimson;
                  const range = formatTimelineRange(item.start_date, item.end_date);
                  const relatedCount = tasks.filter((t) => getTaskCategories(t).some((c) => c.id === item.id)).length;

                  return (
                    <MotionListItem key={item.id} index={idx} staggerStepMs={35}>
                      <View style={[styles.timelineItem, { borderLeftColor: accent }]}>
                        <Pressable onPress={() => handleFocusTimeline(item)} style={styles.timelineItemInfo}>
                          <Text style={styles.timelineItemName}>{item.name}</Text>
                          <Text style={styles.timelineItemDate}>{range ?? 'Jadwal belum diatur'}</Text>
                          <Text style={styles.timelineItemCount}>{relatedCount} tugas terkait</Text>
                        </Pressable>
                        <Pressable onPress={() => onEditCalendar(item)} style={styles.editScheduleBtn}>
                          <Ionicons name="calendar-outline" size={14} color={colors.navy} />
                          <Text style={styles.editScheduleText}>Atur</Text>
                        </Pressable>
                      </View>
                    </MotionListItem>
                  );
                })}
              </View>
            )}
          </MotionFadeSlide>
        </View>

        <View style={[ui.card, styles.agendaCard]}>
          <Text style={styles.sectionKicker}>TUGAS TIMELINE</Text>
          <MotionFadeSlide key={`tk-${viewMode}-${selectedDate}-${normalizedQuery}`} variant="section">
            {displayedTasks.length === 0 ? (
              <Text style={styles.emptyText}>
                {normalizedQuery
                  ? `Tidak ada tugas timeline yang cocok dengan "${searchKeyword.trim()}".`
                  : viewMode === 'all'
                    ? 'Belum ada tugas di kategori Timeline Program Kerja.'
                    : 'Tidak ada deadline tugas pada tanggal ini.'}
              </Text>
            ) : (
              <View style={styles.taskMiniList}>
                {displayedTasks.map((task, idx) => {
                  const status = statusInfo[task.status];
                  const timelineCat = getTaskCategories(task).find((c) => c.type === 'timeline_proker');
                  const categoryLabel = timelineCat?.name ?? task.category_name;
                  return (
                    <MotionListItem key={task.id} index={idx} staggerStepMs={35}>
                      <Pressable
                        onPress={() => onSelectTask(task)}
                        style={({ pressed }) => [styles.taskMiniCard, pressed && ui.pressed]}
                      >
                        <View style={styles.taskMiniTop}>
                          <Text style={styles.taskMiniTitle} numberOfLines={1}>
                            {task.title}
                          </Text>
                          <Badge label={status.label} color={status.color} />
                        </View>
                        <Text style={styles.taskMiniMeta}>
                          {categoryLabel} • {formatDateTime(fromApiDate(task.deadline))}
                        </Text>
                      </Pressable>
                    </MotionListItem>
                  );
                })}
              </View>
            )}
          </MotionFadeSlide>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  wrapDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  calendarCard: {
    gap: 12,
  },
  calendarDesktop: {
    flex: 1.35,
    minWidth: 0,
  },
  agendaColumn: {
    gap: 14,
  },
  agendaDesktop: {
    flex: 1,
    minWidth: 0,
  },
  agendaCard: {
    gap: 12,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
    letterSpacing: 0.8,
  },
  calTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  monthTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 2,
  },
  calNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  todayChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  navIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeader: {
    flexDirection: 'row',
    gap: 4,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    paddingVertical: 4,
  },
  grid: {
    gap: 6,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cell: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cellScheduled: {
    backgroundColor: colors.goldSoft,
    borderColor: 'rgba(169, 134, 67, 0.4)',
  },
  cellToday: {
    borderColor: colors.crimson,
    borderWidth: 1.5,
  },
  cellSelected: {
    backgroundColor: colors.navy,
    borderColor: colors.gold,
  },
  dayNum: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },
  dayNumToday: {
    color: colors.crimson,
  },
  dayNumSelected: {
    color: colors.textLight,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    minHeight: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  deadlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  agendaHeaderText: {
    flex: 1,
    minWidth: 140,
  },
  agendaCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  agendaTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.navy,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  modeBtnActive: {
    backgroundColor: colors.navy,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  modeBtnTextActive: {
    color: colors.textLight,
  },
  emptyBox: {
    gap: 10,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    fontStyle: 'italic',
  },
  timelineList: {
    gap: 10,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.bg,
    borderRadius: 10,
    borderLeftWidth: 4,
    padding: 12,
  },
  timelineItemInfo: {
    flex: 1,
    gap: 2,
  },
  timelineItemName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
  },
  timelineItemDate: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.crimson,
  },
  timelineItemCount: {
    fontSize: 11,
    color: colors.muted,
  },
  editScheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editScheduleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  taskMiniList: {
    gap: 8,
  },
  taskMiniCard: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  taskMiniTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  taskMiniTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },
  taskMiniMeta: {
    fontSize: 12,
    color: colors.muted,
  },
});
