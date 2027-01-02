import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { MorphButton, MotionFadeSlide, MotionModal } from '../../components/motion';
import { useSafeTimeout } from '../../constants/motion';
import type { MorphButtonState } from '../../components/motion';
import { colors } from '../theme';
import { Button } from './ui';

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
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const ACCENT = colors.crimson;
const ACCENT_BG = colors.goldSoft;

function toYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseYmd(value: string): { year: number; month: number; day: number } {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return { year, month: month - 1, day };
}

function todayYmd(): string {
  const now = new Date();
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatShortDate(ymd: string): string {
  const { year, month, day } = parseYmd(ymd);
  return `${day} ${MONTHS_SHORT[month]} ${year}`;
}

export function formatTimelineRange(startDate?: string | null, endDate?: string | null): string | null {
  if (!startDate) return null;

  const start = startDate.slice(0, 10);
  const end = (endDate ?? startDate).slice(0, 10);
  if (start === end) return formatShortDate(start);

  const s = parseYmd(start);
  const e = parseYmd(end);
  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${MONTHS_SHORT[s.month]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${MONTHS_SHORT[s.month]} – ${e.day} ${MONTHS_SHORT[e.month]} ${s.year}`;
  }
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

export default function CalendarModal({
  visible,
  title = 'Atur Kalender Timeline',
  initialStart,
  initialEnd,
  showSyncTasks = false,
  onClose,
  onSave,
}: {
  visible: boolean;
  title?: string;
  initialStart?: string | null;
  initialEnd?: string | null;
  showSyncTasks?: boolean;
  onClose: () => void;
  onSave: (range: {
    startDate: string | null;
    endDate: string | null;
    syncTaskDeadlines?: boolean;
  }) => void | Promise<void>;
}) {
  const today = todayYmd();
  const [startDate, setStartDate] = useState<string | null>(initialStart ?? null);
  const [endDate, setEndDate] = useState<string | null>(initialEnd ?? null);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [syncTaskDeadlines, setSyncTaskDeadlines] = useState(true);
  const [saveState, setSaveState] = useState<MorphButtonState>('idle');
  const { schedule, clearAll } = useSafeTimeout();

  useEffect(() => {
    if (!visible) return;

    clearAll();
    setSaveState('idle');
    setSyncTaskDeadlines(true);
    const cleanStart = initialStart ? initialStart.slice(0, 10) : null;
    const cleanEnd = initialEnd ? initialEnd.slice(0, 10) : cleanStart;
    setStartDate(cleanStart);
    setEndDate(cleanEnd);

    if (cleanStart) {
      const parsed = parseYmd(cleanStart);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    } else {
      const now = new Date();
      setViewYear(now.getFullYear());
      setViewMonth(now.getMonth());
    }
  }, [visible, initialStart, initialEnd, clearAll]);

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

  const changeMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  const handleSelectDay = (ymd: string) => {
    if (!startDate || (startDate && endDate)) {
      setStartDate(ymd);
      setEndDate(null);
      return;
    }

    if (ymd < startDate) {
      setEndDate(startDate);
      setStartDate(ymd);
    } else {
      setEndDate(ymd);
    }
  };

  const handleConfirm = async () => {
    setSaveState('loading');
    try {
      await onSave({
        startDate,
        endDate: startDate ? (endDate ?? startDate) : null,
        syncTaskDeadlines: showSyncTasks ? syncTaskDeadlines : false,
      });
      setSaveState('success');
      schedule(() => {
        onClose();
      }, 320);
    } catch {
      setSaveState('error');
      schedule(() => setSaveState('idle'), 900);
    }
  };

  const effectiveEnd = endDate ?? startDate;

  return (
    <MotionModal visible={visible} onClose={onClose} maxWidth={420} contentStyle={styles.dialog}>
      <View style={styles.dialogInner}>
        <View style={styles.topRow}>
          <View style={styles.titleBox}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>Tap 1 tanggal untuk 1 hari, atau tap 2 tanggal untuk rentang.</Text>
          </View>
          <Pressable onPress={jumpToToday} style={styles.todayBtn}>
            <Text style={styles.todayText}>Hari ini</Text>
          </Pressable>
        </View>

        <View style={styles.navRow}>
          <Pressable onPress={() => changeMonth(-1)} style={styles.navBtn} hitSlop={8}>
            <Text style={styles.navArrow}>‹</Text>
          </Pressable>
          <Text style={styles.monthLabel}>
            {MONTHS_FULL[viewMonth]} {viewYear}
          </Text>
          <Pressable onPress={() => changeMonth(1)} style={styles.navBtn} hitSlop={8}>
            <Text style={styles.navArrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((day) => (
            <Text key={day} style={styles.weekday}>
              {day}
            </Text>
          ))}
        </View>

        <MotionFadeSlide key={`${viewYear}-${viewMonth}`} variant="section" style={styles.grid}>
          {weeks.map((week, rowIdx) => (
            <View key={rowIdx} style={styles.weekRow}>
              {week.map((ymd, colIdx) => {
                if (!ymd) return <View key={colIdx} style={styles.cell} />;

                const dayNumber = Number(ymd.slice(8, 10));
                const isStart = ymd === startDate;
                const isEnd = ymd === effectiveEnd && Boolean(startDate);
                const isSelected = isStart || isEnd;
                const isInRange = Boolean(startDate && effectiveEnd && ymd > startDate && ymd < effectiveEnd);
                const isToday = ymd === today;

                return (
                  <Pressable
                    key={ymd}
                    onPress={() => handleSelectDay(ymd)}
                    style={[
                      styles.cell,
                      isInRange && styles.inRangeCell,
                      isSelected && styles.selectedCell,
                      isToday && !isSelected && styles.todayCell,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isInRange && styles.inRangeText,
                        isSelected && styles.selectedText,
                        isToday && !isSelected && styles.todayDayText,
                      ]}
                    >
                      {dayNumber}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </MotionFadeSlide>

        <View style={styles.summary}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Tanggal Mulai</Text>
            <Text style={styles.summaryValue}>{startDate ? formatShortDate(startDate) : 'Belum dipilih'}</Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Tanggal Selesai</Text>
            <Text style={styles.summaryValue}>{effectiveEnd ? formatShortDate(effectiveEnd) : 'Belum dipilih'}</Text>
          </View>
        </View>

        {showSyncTasks && Boolean(startDate) && (
          <View style={styles.syncRow}>
            <View style={styles.syncTextWrap}>
              <Text style={styles.syncLabel}>Sinkronkan deadline tugas terkait</Text>
              <Text style={styles.syncHint}>
                Tanggal deadline tugas di timeline ini mengikuti tanggal selesai (jam tetap).
              </Text>
            </View>
            <Switch value={syncTaskDeadlines} onValueChange={setSyncTaskDeadlines} />
          </View>
        )}

        <View style={styles.actions}>
          <View style={styles.actionFlex}>
            <Button
              title="Reset"
              variant="outline"
              color={colors.muted}
              onPress={() => {
                setStartDate(null);
                setEndDate(null);
              }}
            />
          </View>
          <View style={styles.actionFlex}>
            <Button title="Batal" variant="outline" onPress={onClose} />
          </View>
          <View style={styles.actionFlex}>
            <MorphButton
              label="Simpan"
              successLabel="OK"
              state={saveState}
              backgroundColor={ACCENT}
              successColor="#2F6F4E"
              errorColor={colors.danger}
              textColor={colors.textLight}
              style={styles.saveMorphBtn}
              onPress={() => void handleConfirm()}
            />
          </View>
        </View>
      </View>
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  dialogInner: {
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleBox: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.navy,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  todayBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: ACCENT_BG,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  todayText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrow: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.navy,
    lineHeight: 24,
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.navy,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    paddingVertical: 4,
  },
  grid: {
    gap: 4,
  },
  cell: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inRangeCell: {
    backgroundColor: ACCENT_BG,
  },
  selectedCell: {
    backgroundColor: ACCENT,
  },
  todayCell: {
    borderWidth: 1.5,
    borderColor: colors.gold,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  inRangeText: {
    color: colors.navy,
    fontWeight: '700',
  },
  selectedText: {
    color: colors.textLight,
    fontWeight: '800',
  },
  todayDayText: {
    color: ACCENT,
    fontWeight: '800',
  },
  summary: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 2,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  syncTextWrap: {
    flex: 1,
    gap: 2,
  },
  syncLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
  },
  syncHint: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 15,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionFlex: {
    flex: 1,
  },
  saveMorphBtn: {
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
});
