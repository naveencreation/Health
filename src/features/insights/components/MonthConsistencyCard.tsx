import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import {
  cellLevel,
  type CalendarCell,
  type HabitDayCounts,
  type HabitFilter,
  type MonthCalendar,
} from '@/services/insights/habitConsistency';
import { MONTH_NAMES, SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';
import { CardDivider } from './OverviewParts';
import { HabitFilterTabs, HabitLegend, HabitStats, habitShades } from './ConsistencyParts';
import { ControlRadii } from '@/theme/controls';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { CrossFade, fireHaptic, useReducedMotionPref } from '@/components/motion';

export interface MonthConsistencyCardProps {
  calendar: MonthCalendar;
  daysInMonth: number;
  habitDays: HabitDayCounts;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NOTE = 'Logging consistency, not health quality';
const fillFor = (level: number | null, filter: HabitFilter): string => {
  if (level === null) return 'transparent';
  const shades = habitShades(filter);
  if (filter === 'all') return [P.card, shades.low, shades.mid, shades.high][level];
  return level ? shades.high : P.calDayNone;
};
const darkCell = (level: number | null, filter: HabitFilter) =>
  level !== null && (filter === 'all' ? level === 3 : level === 1);

const habitNames = (cell: CalendarCell): string[] =>
  [cell.flags?.food && 'Food', cell.flags?.water && 'Water', cell.flags?.steps && 'Steps'].filter(
    Boolean
  ) as string[];

/** The selected-day outline: fades in over 140 ms (instant under reduced motion). */
const DayOutline: React.FC<{ selected: boolean }> = ({ selected }) => {
  const reduced = useReducedMotionPref();
  const opacity = useSharedValue(selected ? 1 : 0);
  React.useEffect(() => {
    const to = selected ? 1 : 0;
    opacity.value = reduced
      ? to
      : withTiming(to, { duration: MotionDurations.micro, easing: MotionCurves.easeOut });
  }, [selected, reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View pointerEvents="none" style={[styles.dayOutline, style]} />;
};

export const MonthConsistencyCard: React.FC<MonthConsistencyCardProps> = ({
  calendar,
  daysInMonth,
  habitDays,
}) => {
  const [filter, setFilter] = useState<HabitFilter>('all');
  const shades = habitShades(filter);
  const [note, setNote] = useState(NOTE);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const first = parseDateString(calendar.cells[0]?.dateStr ?? '');
  const monthName = MONTH_NAMES[first.getMonth()];
  const monthShort = SHORT_MONTHS[first.getMonth()];

  const slots: (CalendarCell | null)[] = [
    ...Array.from({ length: calendar.leadingBlanks }, () => null),
    ...calendar.cells,
  ];
  while (slots.length % 7 !== 0) slots.push(null);
  const rows = Array.from({ length: slots.length / 7 }, (_, r) => slots.slice(r * 7, r * 7 + 7));

  const total = habitDays.elapsed;
  return (
    <View style={styles.card} testID="insights-card-consistency">
      <View style={styles.head}>
        <Text style={styles.title}>Monthly habits</Text>
        <Text style={styles.days}>{`${daysInMonth} days`}</Text>
      </View>
      <HabitFilterTabs
        value={filter}
        onChange={f => {
          setFilter(f);
          setNote(NOTE);
          setSelectedDay(null);
        }}
      />
      <View style={styles.grid}>
        <View style={styles.row}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={styles.weekday}>
              {w}
            </Text>
          ))}
        </View>
        {rows.map((row, r) => (
          <View key={r} style={styles.row}>
            {row.map((cell, i) => {
              if (!cell) return <View key={i} style={styles.cellSlot} />;
              const level = cellLevel(cell, filter);
              const dark = darkCell(level, filter);
              return (
                <Pressable
                  key={i}
                  testID={`insights-cal-day-${cell.day}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    cell.flags
                      ? `${monthName} ${cell.day}: ${cell.count} recorded ${cell.count === 1 ? 'habit' : 'habits'}`
                      : `${monthName} ${cell.day}`
                  }
                  disabled={!cell.flags}
                  onPress={() => {
                    fireHaptic('selection');
                    setSelectedDay(cell.day);
                    const names = habitNames(cell);
                    setNote(
                      `${cell.day} ${monthShort} · ${names.length ? `${names.join(', ')} recorded` : 'Nothing recorded'}`
                    );
                  }}
                  style={[styles.day, { backgroundColor: fillFor(level, filter) }]}
                >
                  <DayOutline selected={selectedDay === cell.day} />
                  <Text
                    style={[
                      styles.dayText,
                      { color: dark ? P.card : level === null ? P.calWeekday : P.calDayText },
                    ]}
                  >
                    {cell.day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <HabitLegend
        items={
          filter === 'all'
            ? [
                { color: shades.low, label: '1 habit' },
                { color: shades.mid, label: '2 habits' },
                { color: shades.high, label: '3 habits' },
              ]
            : [
                { color: P.calDayNone, label: 'Not logged' },
                { color: shades.high, label: 'Logged' },
              ]
        }
      />
      <CrossFade transitionKey={note}>
        <Text style={styles.note} testID="insights-cal-note">
          {note}
        </Text>
      </CrossFade>
      <CardDivider style={styles.divider} />
      <HabitStats
        stats={[
          {
            icon: 'restaurant-outline',
            category: 'nutrition',
            value: `${habitDays.food}/${total}`,
            label: 'Nutrition',
          },
          {
            icon: 'water-outline',
            category: 'hydration',
            value: `${habitDays.water}/${total}`,
            label: 'Hydration',
          },
          {
            icon: 'footsteps-outline',
            category: 'movement',
            value: `${habitDays.steps}/${total}`,
            label: 'Movement',
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: P.card,
    borderColor: P.cardBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 16,
    elevation: 0,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.textHead },
  days: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.muted },
  grid: { gap: 5 },
  row: { flexDirection: 'row', gap: 5 },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    padding: 3,
    color: P.calWeekday,
  },
  cellSlot: { flex: 1, minHeight: 28 },
  day: {
    flex: 1,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderCurve: 'continuous',
    elevation: 0,
  },
  dayOutline: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.5,
    borderColor: P.textStrong,
    borderRadius: 6,
    borderCurve: 'continuous',
    elevation: 0,
  },
  dayText: { fontFamily: Fonts.urbanist.regular, fontSize: 11 },
  note: {
    minHeight: 16,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.muted,
  },
  divider: { marginVertical: 13 },
});
