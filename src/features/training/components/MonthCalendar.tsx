import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { dateKey, MONTH_NAMES } from '@/utils/dateUtils';
import { formatSessionDate } from '../services/trainingFormat';
import { WorkoutSession } from '../types/training.types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface MonthCalendarProps {
  sessions: WorkoutSession[];
  selectedDate: string | null;
  onSelectDate: (dateStr: string | null) => void;
}

export const MonthCalendar: React.FC<MonthCalendarProps> = ({
  sessions,
  selectedDate,
  onSelectDate,
}) => {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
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

  const shiftMonth = (delta: number) => {
    setCursor(prev => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const monthLabelAt = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  };
  const prevMonthLabel = monthLabelAt(-1);
  const nextMonthLabel = monthLabelAt(1);

  return (
    <View style={styles.card} testID="month-calendar">
      <View style={styles.header}>
        <PressableScale
          onPress={() => shiftMonth(-1)}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel={`Previous month, ${prevMonthLabel}`}
          testID="calendar-prev"
        >
          <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
        </PressableScale>
        <Text style={styles.monthLabel} accessibilityRole="header">
          {MONTH_NAMES[cursor.month]} {cursor.year}
        </Text>
        <PressableScale
          onPress={() => shiftMonth(1)}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel={`Next month, ${nextMonthLabel}`}
          testID="calendar-next"
        >
          <Ionicons name="chevron-forward" size={20} color={Colors.textPrimary} />
        </PressableScale>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map(w => (
          <Text key={w} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell, idx) => {
          if (!cell) return <View key={`blank-${idx}`} style={styles.cell} />;
          const active = selectedDate === cell.key;
          const hasWorkout = cell.count > 0;
          return (
            <PressableScale
              key={cell.key}
              onPress={() => onSelectDate(active ? null : cell.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${formatSessionDate(cell.key)}, ${
                hasWorkout
                  ? `${cell.count} ${cell.count === 1 ? 'workout' : 'workouts'}`
                  : 'no workouts'
              }`}
              style={[styles.cell, hasWorkout && styles.cellTrained, active && styles.cellSelected]}
            >
              <Text
                style={[
                  styles.dayNum,
                  hasWorkout && styles.dayNumTrained,
                  active && styles.dayNumSelected,
                ]}
              >
                {cell.day}
              </Text>
              {hasWorkout ? <View style={[styles.dot, active && styles.dotSelected]} /> : null}
            </PressableScale>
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
  monthLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    marginVertical: 2,
  },
  cellTrained: {
    backgroundColor: Colors.trainingLight,
  },
  cellSelected: {
    backgroundColor: Colors.training,
  },
  dayNum: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dayNumTrained: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.trainingDark,
  },
  dayNumSelected: {
    color: Colors.onPrimary,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.training,
    marginTop: 2,
  },
  dotSelected: {
    backgroundColor: Colors.onPrimary,
  },
});
