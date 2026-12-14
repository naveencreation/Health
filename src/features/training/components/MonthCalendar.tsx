import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { PressedOpacity } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { dateKey, MONTH_NAMES } from '@/utils/dateUtils';
import { formatSessionDate } from '../services/trainingFormat';
import { WorkoutSession } from '../types/training.types';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export interface CalendarMonth {
  year: number;
  /** 0-based */
  month: number;
}

export interface MonthCalendarProps {
  sessions: WorkoutSession[];
  /** The month shown. */
  cursor: CalendarMonth;
  onCursorChange: (next: CalendarMonth) => void;
  /** Called with a past or current day key. Future days are inert. */
  onSelectDate: (dateStr: string) => void;
  /** Local YYYY-MM-DD of today; the next arrow is disabled in this month. */
  todayKey: string;
  /** Rendered between the month navigation and the grid (the month stats). */
  children?: React.ReactNode;
}

export const MonthCalendar: React.FC<MonthCalendarProps> = ({
  sessions,
  cursor,
  onCursorChange,
  onSelectDate,
  todayKey,
  children,
}) => {
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      if (s.deleted) continue;
      map.set(s.date, (map.get(s.date) ?? 0) + 1);
    }
    return map;
  }, [sessions]);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const out: ({ day: number; key: string; count: number } | null)[] = [];
    for (let i = 0; i < startOffset; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const k = dateKey(cursor.year, cursor.month, d);
      out.push({ day: d, key: k, count: sessionsByDate.get(k) ?? 0 });
    }
    return out;
  }, [cursor.month, cursor.year, sessionsByDate]);

  const monthLabelAt = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  };
  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    onCursorChange({ year: d.getFullYear(), month: d.getMonth() });
  };
  const atCurrentMonth = dateKey(cursor.year, cursor.month, 1).slice(0, 7) >= todayKey.slice(0, 7);

  return (
    <View style={styles.card} testID="month-calendar">
      <View style={styles.header}>
        <PressableScale
          onPress={() => shiftMonth(-1)}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel={`Previous month, ${monthLabelAt(-1)}`}
          testID="calendar-prev"
        >
          <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
        </PressableScale>
        <Text style={styles.monthLabel} accessibilityRole="header">
          {MONTH_NAMES[cursor.month]} {cursor.year}
        </Text>
        <PressableScale
          onPress={() => shiftMonth(1)}
          disabled={atCurrentMonth}
          style={[styles.navBtn, atCurrentMonth && styles.navBtnOff]}
          accessibilityRole="button"
          accessibilityState={{ disabled: atCurrentMonth }}
          accessibilityLabel={`Next month, ${monthLabelAt(1)}`}
          testID="calendar-next"
        >
          <Ionicons name="chevron-forward" size={20} color={Colors.textPrimary} />
        </PressableScale>
      </View>

      {children}

      <View style={styles.weekRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekday} importantForAccessibility="no">
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell, idx) => {
          if (!cell) return <View key={`blank-${idx}`} style={styles.cell} />;
          const future = cell.key > todayKey;
          const today = cell.key === todayKey;
          const trained = cell.count > 0;
          if (future) {
            return (
              <View key={cell.key} style={styles.cell} accessibilityElementsHidden>
                <Text style={[styles.dayNum, styles.dayNumFuture]}>{cell.day}</Text>
              </View>
            );
          }
          return (
            <Pressable
              key={cell.key}
              onPress={() => onSelectDate(cell.key)}
              accessibilityRole="button"
              accessibilityLabel={`${formatSessionDate(cell.key)}, ${
                trained
                  ? `${cell.count} ${cell.count === 1 ? 'workout' : 'workouts'}`
                  : 'no workouts'
              }`}
              style={({ pressed }) => [styles.cell, pressed && { opacity: PressedOpacity }]}
              testID={`calendar-day-${cell.key}`}
            >
              <View
                style={[
                  styles.dayCircle,
                  trained && styles.dayCircleOn,
                  today && styles.dayCircleToday,
                ]}
              >
                <Text style={[styles.dayNum, trained && styles.dayNumOn]}>{cell.day}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  navBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    elevation: 0,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnOff: { opacity: 0.35 },
  monthLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  weekRow: { flexDirection: 'row', marginTop: 12, marginBottom: 4 },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textMuted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.28%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  dayCircleOn: { backgroundColor: Colors.training },
  dayCircleToday: { borderColor: Colors.trainingDark },
  dayNum: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dayNumOn: { fontFamily: Fonts.urbanist.bold, color: Colors.onPrimary },
  dayNumFuture: { color: Colors.textMuted, opacity: 0.5 },
});
