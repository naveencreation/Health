import React, { useMemo, useCallback } from 'react';
import { effectiveWaterMl } from '@/services/domain/hydration';
import { allowanceKcal, sumMeals } from '@/services/domain/nutritionMath';
import { useDailyLog, useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import {
  parseDateString,
  getRollingSevenDays,
  getWeekWindowEnd,
  formatRangeMonthTitle,
  SHORT_DAY_NAMES,
} from '@/utils/dateUtils';
import { dayBurnKcal } from '@/services/domain/stepMetrics';
import { METRICS } from '@/services/insights/metricRegistry';
import { DateStripView, DateStripDay, DateStripDayInfo } from './DateStripView';

export interface TopDateStripProps {
  metric?: 'calories' | 'water' | 'steps';
  style?: import('react-native').StyleProp<import('react-native').ViewStyle>;
}

export const TopDateStripComponent: React.FC<TopDateStripProps> = ({
  metric = 'calories',
  style,
}) => {
  const { todayStr, selectedDate, setSelectedDate, shiftDate, dailyLogs } = useDailyLog();
  const { userGoals } = useGoals();

  const isWater = metric === 'water';
  const isSteps = metric === 'steps';
  const budget = userGoals.dailyCalorieBudget || BIOMETRIC_DEFAULTS.dailyCalorieBudget;
  const waterGoal = userGoals.waterGoalMl || BIOMETRIC_DEFAULTS.waterGoalMl;
  const stepGoal = userGoals.stepGoal || BIOMETRIC_DEFAULTS.stepGoal;
  const progressColor = METRICS[metric].color;
  const trackColor = isWater
    ? Colors.waterTrack
    : isSteps
      ? Colors.surfaceInset
      : Colors.borderInset;

  const progressForDate = useCallback(
    (dateStr: string) => {
      const log = dailyLogs[dateStr];
      const value = isWater
        ? effectiveWaterMl(log)
        : isSteps
          ? (log?.steps ?? 0)
          : sumMeals(log?.meals).calories;
      const goal = isWater
        ? waterGoal
        : isSteps
          ? stepGoal
          : allowanceKcal(budget, dayBurnKcal(log));
      return goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
    },
    [dailyLogs, isWater, isSteps, waterGoal, stepGoal, budget]
  );

  const getDayInfo = useCallback(
    (dateStr: string): DateStripDayInfo => {
      const log = dailyLogs[dateStr];
      const hasActivity = isWater
        ? Boolean(log && typeof log.waterMl === 'number' && log.waterMl > 0)
        : isSteps
          ? Boolean(log && typeof log.steps === 'number' && log.steps > 0)
          : Boolean(log && Array.isArray(log.meals) && log.meals.length > 0);
      return { hasActivity, progress: progressForDate(dateStr) };
    },
    [dailyLogs, isWater, isSteps, progressForDate]
  );

  // The visible week is derived from selectedDate (same page as HeroCalorieCard), so the
  // week arrows move the selected day by 7 to keep the strip and the page on the same day.
  const windowEnd = getWeekWindowEnd(selectedDate, todayStr);
  const canGoForward = windowEnd < todayStr;

  const handlePrevWeek = useCallback(() => shiftDate(-7), [shiftDate]);

  const handleNextWeek = useCallback(() => {
    if (canGoForward) shiftDate(7);
  }, [canGoForward, shiftDate]);

  const handleJumpToToday = useCallback(() => {
    setSelectedDate(todayStr);
  }, [todayStr, setSelectedDate]);

  const { weekDays, monthTitle } = useMemo(() => {
    const rollingDates = getRollingSevenDays(windowEnd, todayStr);
    const days: DateStripDay[] = rollingDates.map(dateStr => {
      const d = parseDateString(dateStr);
      return {
        dateStr,
        dayName: SHORT_DAY_NAMES[d.getDay()],
        dayNum: d.getDate(),
        isToday: dateStr === todayStr,
        isSelected: dateStr === selectedDate,
        isFuture: dateStr > todayStr,
        progress: progressForDate(dateStr),
      };
    });
    return {
      weekDays: days,
      monthTitle: formatRangeMonthTitle(rollingDates[0], rollingDates[rollingDates.length - 1]),
    };
  }, [windowEnd, todayStr, selectedDate, progressForDate]);

  // Earliest browsable month: the oldest logged day (or the selected day if older)
  const earliestMonth = useMemo(() => {
    const oldest = Object.keys(dailyLogs).reduce((min, d) => (d < min ? d : min), selectedDate);
    return oldest.slice(0, 7);
  }, [dailyLogs, selectedDate]);

  const describeProgress = useCallback(
    (progress: number) => `${Math.round(progress * 100)} percent of ${metric} goal`,
    [metric]
  );

  return (
    <DateStripView
      style={style}
      weekDays={weekDays}
      selectedDate={selectedDate}
      todayStr={todayStr}
      monthTitle={monthTitle}
      canGoForward={canGoForward}
      onSelectDate={setSelectedDate}
      onPrevWeek={handlePrevWeek}
      onNextWeek={handleNextWeek}
      onJumpToToday={handleJumpToToday}
      progressColor={progressColor}
      trackColor={trackColor}
      accentColor={isWater ? Colors.waterDark : Colors.primaryDark}
      getDayInfo={getDayInfo}
      earliestMonth={earliestMonth}
      describeProgress={describeProgress}
    />
  );
};

export const TopDateStrip = React.memo(TopDateStripComponent);
