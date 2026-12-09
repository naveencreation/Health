import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DateStripView,
  DateStripDay,
  DateStripDayInfo,
} from '@/components/dashboard/DateStripView';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import {
  formatRangeMonthTitle,
  parseDateString,
  SHORT_DAY_NAMES,
  SHORT_MONTHS,
  shiftDateClamped,
  toDateString,
} from '@/utils/dateUtils';
import { WeightUnit } from '@/utils/units';
import { formatDurationMin, formatVolume } from '../services/trainingFormat';
import { WorkoutSession } from '../types/training.types';

export interface TrainingWeekStripProps {
  /** Every session; deleted ones are ignored here. */
  sessions: WorkoutSession[];
  weightUnit: WeightUnit;
  onOpenSession: (sessionId: string) => void;
  /** Open the past-workout flow, prefilled with the selected day. */
  onLogPast: (dateStr: string) => void;
  /** Top-of-screen variant: no title row, the strip keeps its own padding (like TopDateStrip). */
  bare?: boolean;
  /** Hide the selected-day line (new users have nothing to show there). */
  hideDayLine?: boolean;
}

const addDays = (dateStr: string, days: number): string => {
  const d = parseDateString(dateStr);
  d.setDate(d.getDate() + days);
  return toDateString(d);
};

/** Monday of the calendar week holding dateStr. */
const mondayOf = (dateStr: string): string =>
  addDays(dateStr, -((parseDateString(dateStr).getDay() + 6) % 7));

const describeProgress = (progress: number) =>
  progress > 0 ? 'workout logged' : 'no workout logged';
const describeStripProgress = (progress: number) => (progress > 0 ? ', workout logged' : '');

export const TrainingWeekStrip: React.FC<TrainingWeekStripProps> = ({
  sessions,
  weightUnit,
  onOpenSession,
  onLogPast,
  bare = false,
  hideDayLine = false,
}) => {
  const todayStr = toDateString();
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const s of sessions) {
      if (s.deleted) continue;
      const list = map.get(s.date);
      if (list) list.push(s);
      else map.set(s.date, [s]);
    }
    return map;
  }, [sessions]);

  const weekStart = mondayOf(selectedDate);
  const canGoForward = weekStart < mondayOf(todayStr);

  const weekDays = useMemo<DateStripDay[]>(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const dateStr = addDays(weekStart, i);
        return {
          dateStr,
          dayName: SHORT_DAY_NAMES[parseDateString(dateStr).getDay()],
          dayNum: parseDateString(dateStr).getDate(),
          isToday: dateStr === todayStr,
          isSelected: dateStr === selectedDate,
          isFuture: dateStr > todayStr,
          progress: sessionsByDate.has(dateStr) ? 1 : 0,
        };
      }),
    [weekStart, todayStr, selectedDate, sessionsByDate]
  );

  const isCurrentWeek = weekStart === mondayOf(todayStr);
  const weekCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < 7; i++) n += sessionsByDate.get(addDays(weekStart, i))?.length ?? 0;
    return n;
  }, [sessionsByDate, weekStart]);
  const weekStartDate = parseDateString(weekStart);
  const weekTitle = isCurrentWeek
    ? 'This week'
    : `Week of ${weekStartDate.getDate()} ${SHORT_MONTHS[weekStartDate.getMonth()]}`;

  const monthTitle = formatRangeMonthTitle(weekStart, addDays(weekStart, 6));

  const earliestMonth = useMemo(() => {
    let oldest = todayStr < selectedDate ? todayStr : selectedDate;
    for (const d of sessionsByDate.keys()) if (d < oldest) oldest = d;
    return oldest.slice(0, 7);
  }, [sessionsByDate, todayStr, selectedDate]);

  const getDayInfo = useCallback(
    (dateStr: string): DateStripDayInfo => {
      const done = sessionsByDate.has(dateStr);
      return { progress: done ? 1 : 0, hasActivity: done };
    },
    [sessionsByDate]
  );

  const handlePrevWeek = useCallback(
    () => setSelectedDate(d => shiftDateClamped(d, -7, todayStr)),
    [todayStr]
  );
  const handleNextWeek = useCallback(() => {
    if (canGoForward) setSelectedDate(d => shiftDateClamped(d, 7, todayStr));
  }, [canGoForward, todayStr]);
  const handleJumpToToday = useCallback(() => setSelectedDate(todayStr), [todayStr]);

  const daySessions = sessionsByDate.get(selectedDate) ?? [];

  return (
    <View style={bare ? styles.wrapBare : styles.wrap} testID="training-week-strip">
      {bare ? null : (
        <View style={styles.headerRow}>
          <Text style={styles.title}>{weekTitle}</Text>
          <Text style={styles.count} testID="week-strip-count">
            {weekCount} {weekCount === 1 ? 'workout' : 'workouts'}
          </Text>
        </View>
      )}

      <DateStripView
        style={bare ? undefined : styles.strip}
        weekDays={weekDays}
        selectedDate={selectedDate}
        todayStr={todayStr}
        monthTitle={monthTitle}
        canGoForward={canGoForward}
        onSelectDate={setSelectedDate}
        onPrevWeek={handlePrevWeek}
        onNextWeek={handleNextWeek}
        onJumpToToday={handleJumpToToday}
        progressColor={Colors.training}
        trackColor={Colors.trainingTrack}
        accentColor={Colors.trainingDark}
        getDayInfo={getDayInfo}
        earliestMonth={earliestMonth}
        describeProgress={describeProgress}
        activityLabel={null}
        describeStripProgress={describeStripProgress}
      />

      {hideDayLine ? null : (
        <View style={[styles.dayArea, bare && styles.dayAreaBare]} testID="training-week-day">
          {daySessions.length > 0 ? (
            daySessions.map(s => {
              const meta = `${formatDurationMin(s.durationSec)} · ${formatVolume(s.totalVolumeKg, weightUnit)}`;
              return (
                <PressableScale
                  key={s.id}
                  onPress={() => onOpenSession(s.id)}
                  style={styles.sessionRow}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}, ${meta}${
                    s.prCount > 0
                      ? `, ${s.prCount} personal record${s.prCount === 1 ? '' : 's'}`
                      : ''
                  }`}
                >
                  <View style={styles.flex1}>
                    <Text style={styles.sessionName} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={styles.sessionMeta}>{meta}</Text>
                  </View>
                  {s.prCount > 0 ? (
                    <View style={styles.prTag}>
                      <Text style={styles.prTagText}>{s.prCount} PR</Text>
                    </View>
                  ) : null}
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                </PressableScale>
              );
            })
          ) : (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>No workout logged</Text>
              <PressableScale
                onPress={() => onLogPast(selectedDate)}
                style={styles.logLink}
                accessibilityRole="button"
                accessibilityLabel="Log workout"
              >
                <Text style={styles.logLinkText}>Log workout</Text>
              </PressableScale>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  wrap: { gap: 8 },
  wrapBare: { gap: 0 },
  dayAreaBare: { paddingHorizontal: 16 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  count: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  strip: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  dayArea: { gap: 2 },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingVertical: 4,
  },
  sessionName: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  sessionMeta: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  prTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: Colors.warningLight,
  },
  prTagText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.warningDark },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
  },
  emptyText: { fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.textSecondary },
  logLink: { minHeight: 44, justifyContent: 'center' },
  logLinkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
});
