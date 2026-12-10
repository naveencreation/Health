import React, { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  GestureResponderEvent,
  AccessibilityInfo,
  findNodeHandle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { MotionDurations, MotionCurves } from '@/theme/motion';
import { useBackHandler } from '@/navigation/OverlayContext';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { parseDateString, MONTH_NAMES, dateKey, pad2 } from '@/utils/dateUtils';

/** 32 px arrow + 6 px slop each side = 44 px target */
const ARROW_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

export interface DateStripDay {
  dateStr: string;
  dayName: string; // 'SUN', 'MON', etc.
  dayNum: number; // 20, 21, etc.
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  progress: number; // 0 to 1
}

export interface DateStripDayInfo {
  progress: number; // 0 to 1
  hasActivity: boolean;
}

export interface DateStripViewProps {
  weekDays: DateStripDay[];
  selectedDate: string;
  todayStr: string;
  /** Title shown in the month selector while the calendar is closed. */
  monthTitle: string;
  canGoForward: boolean;
  onSelectDate: (dateStr: string) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onJumpToToday: () => void;
  progressColor: string;
  trackColor: string;
  /** Icon and text colour of the "Today" return pill. */
  accentColor?: string;
  /** Progress and activity for any date shown in the month grid. */
  getDayInfo: (dateStr: string) => DateStripDayInfo;
  /** Oldest browsable month as 'YYYY-MM'. */
  earliestMonth: string;
  /** Calendar cell label fragment for a browsable day, e.g. '50 percent of water goal'. */
  describeProgress: (progress: number) => string;
  /** Appended to calendar labels when the day has activity; null omits it. */
  activityLabel?: string | null;
  /** Appended to week capsule labels (e.g. ', workout logged'); omitted by default. */
  describeStripProgress?: (progress: number) => string;
  /** One line under the month grid explaining the day rings. */
  legend?: string;
  style?: import('react-native').StyleProp<import('react-native').ViewStyle>;
}

export const DateStripView: React.FC<DateStripViewProps> = ({
  weekDays,
  selectedDate,
  todayStr,
  monthTitle: monthHeaderTitle,
  canGoForward,
  onSelectDate,
  onPrevWeek,
  onNextWeek,
  onJumpToToday,
  progressColor,
  trackColor,
  accentColor = Colors.primaryDark,
  getDayInfo,
  earliestMonth,
  describeProgress,
  activityLabel = 'has entries',
  legend = 'A full ring means the daily goal was reached',
  describeStripProgress,
  style,
}) => {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const selectorRef = useRef<View>(null);
  const [weekHeight, setWeekHeight] = useState(76);
  const [monthHeight, setMonthHeight] = useState(330);
  const expansion = useSharedValue(0);
  useEffect(() => {
    expansion.value = reducedMotion
      ? isCalendarOpen
        ? 1
        : 0
      : withTiming(isCalendarOpen ? 1 : 0, {
          duration: MotionDurations.screen,
          easing: MotionCurves.easeOut,
        });
  }, [isCalendarOpen, reducedMotion, expansion]);
  const expansionStyle = useAnimatedStyle(() => ({
    height: weekHeight + (monthHeight - weekHeight) * expansion.value,
  }));
  const weekStyle = useAnimatedStyle(() => ({
    opacity: interpolate(expansion.value, [0, 0.4], [1, 0], Extrapolation.CLAMP),
  }));
  const monthStyle = useAnimatedStyle(() => ({
    opacity: interpolate(expansion.value, [0.4, 1], [0, 1], Extrapolation.CLAMP),
  }));

  useEffect(() => {
    let mounted = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReducedMotion(value);
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (mounted && !changed) setReducedMotion(value);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const dismissCalendar = useCallback(() => {
    setIsCalendarOpen(false);
    requestAnimationFrame(() => {
      const node = findNodeHandle(selectorRef.current);
      if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
    });
  }, []);
  useBackHandler(isCalendarOpen, () => {
    dismissCalendar();
    return true;
  });

  const isViewingToday = selectedDate === todayStr;

  const [calendarYear, setCalendarYear] = useState(() =>
    parseDateString(selectedDate).getFullYear()
  );
  const [calendarMonth, setCalendarMonth] = useState(() =>
    parseDateString(selectedDate).getMonth()
  );

  const touchStart = useRef({ x: 0, y: 0 });

  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  }, []);

  const onTouchEnd = useCallback(
    (e: GestureResponderEvent) => {
      const dx = e.nativeEvent.pageX - touchStart.current.x;
      const dy = e.nativeEvent.pageY - touchStart.current.y;
      // Only a mostly-horizontal swipe changes week; a diagonal page scroll does not
      if (Math.abs(dx) < 2 * Math.abs(dy)) return;
      if (dx > 48) {
        onPrevWeek();
      } else if (dx < -48) {
        if (canGoForward) {
          onNextWeek();
        }
      }
    },
    [onPrevWeek, onNextWeek, canGoForward]
  );

  const handleOpenCalendar = useCallback(() => {
    if (isCalendarOpen) {
      dismissCalendar();
      return;
    }
    const d = parseDateString(selectedDate);
    setCalendarYear(d.getFullYear());
    setCalendarMonth(d.getMonth());
    setIsCalendarOpen(true);
  }, [isCalendarOpen, selectedDate, dismissCalendar]);

  const todayDate = useMemo(() => parseDateString(todayStr), [todayStr]);
  const canGoNextMonth = useMemo(() => {
    if (calendarYear < todayDate.getFullYear()) return true;
    if (calendarYear === todayDate.getFullYear()) {
      return calendarMonth < todayDate.getMonth();
    }
    return false;
  }, [calendarYear, calendarMonth, todayDate]);

  const canGoPrevMonth = `${calendarYear}-${pad2(calendarMonth + 1)}` > earliestMonth;

  const prevMonth = useCallback(() => {
    if (!canGoPrevMonth) return;
    if (calendarMonth === 0) {
      setCalendarYear(calendarYear - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth(calendarMonth - 1);
    }
  }, [canGoPrevMonth, calendarMonth, calendarYear]);

  const nextMonth = useCallback(() => {
    if (!canGoNextMonth) return;
    if (calendarMonth === 11) {
      setCalendarYear(calendarYear + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth(calendarMonth + 1);
    }
  }, [canGoNextMonth, calendarMonth, calendarYear]);

  const monthGrid = useMemo(() => {
    const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const allCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    // Rows that are entirely in the future carry nothing to pick: stop at the current week
    const todayParts = todayStr.split('-').map(Number);
    const isTodayMonth = todayParts[0] === calendarYear && todayParts[1] - 1 === calendarMonth;
    const cellCount = isTodayMonth
      ? Math.min(allCells, Math.ceil((firstWeekday + todayParts[2]) / 7) * 7)
      : allCells;

    return Array.from({ length: cellCount }, (_, index) => {
      const date = new Date(calendarYear, calendarMonth, index - firstWeekday + 1);
      const dateStr = dateKey(date.getFullYear(), date.getMonth(), date.getDate());
      const info = getDayInfo(dateStr);
      return {
        dayNum: date.getDate(),
        dateStr,
        month: date.getMonth(),
        year: date.getFullYear(),
        isCurrentMonth: date.getMonth() === calendarMonth,
        isToday: dateStr === todayStr,
        isSelected: dateStr === selectedDate,
        isFuture: dateStr > todayStr,
        isBeforeHistory: dateStr.slice(0, 7) < earliestMonth,
        hasActivity: info.hasActivity,
        progress: info.progress,
      };
    });
  }, [calendarYear, calendarMonth, todayStr, selectedDate, earliestMonth, getDayInfo]);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.headerToolbar}>
        <Pressable
          ref={selectorRef}
          style={({ pressed }) => [styles.monthSelector, pressed ? styles.btnPressed : null]}
          onPress={handleOpenCalendar}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Change month, currently ${isCalendarOpen ? `${MONTH_NAMES[calendarMonth]} ${calendarYear}` : monthHeaderTitle}`}
          accessibilityState={{ expanded: isCalendarOpen }}
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={Colors.textSlate600}
            style={styles.monthIcon}
          />
          <Text style={styles.monthTitleText}>
            {isCalendarOpen ? `${MONTH_NAMES[calendarMonth]} ${calendarYear}` : monthHeaderTitle}
          </Text>
          <Ionicons
            name={isCalendarOpen ? 'chevron-up' : 'chevron-down'}
            size={13}
            color={Colors.textSecondary}
            style={styles.chevronDown}
          />
        </Pressable>

        <View style={styles.rightActionGroup}>
          {(!isViewingToday ||
            (isCalendarOpen &&
              (calendarMonth !== todayDate.getMonth() ||
                calendarYear !== todayDate.getFullYear()))) && (
            <Pressable
              style={({ pressed }) => [styles.todayPill, pressed ? styles.btnPressed : null]}
              onPress={() => {
                onJumpToToday();
                if (isCalendarOpen) dismissCalendar();
              }}
              accessibilityRole="button"
              accessibilityLabel="Return to today"
            >
              <Ionicons name="arrow-undo-outline" size={12} color={accentColor} />
              <Text style={[styles.todayPillText, { color: accentColor }]}>Today</Text>
            </Pressable>
          )}

          <View style={styles.weekArrowsContainer}>
            {isCalendarOpen ? (
              <>
                <Pressable
                  style={[styles.arrowCircle, !canGoPrevMonth && styles.arrowCircleDisabled]}
                  onPress={prevMonth}
                  disabled={!canGoPrevMonth}
                  hitSlop={ARROW_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  accessibilityState={{ disabled: !canGoPrevMonth }}
                >
                  <Ionicons name="chevron-back" size={15} color={Colors.textSlate700} />
                </Pressable>
                <Pressable
                  style={[styles.arrowCircle, !canGoNextMonth && styles.arrowCircleDisabled]}
                  onPress={nextMonth}
                  disabled={!canGoNextMonth}
                  hitSlop={ARROW_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  accessibilityState={{ disabled: !canGoNextMonth }}
                >
                  <Ionicons name="chevron-forward" size={15} color={Colors.textSlate700} />
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  style={({ pressed }) => [styles.arrowCircle, pressed ? styles.btnPressed : null]}
                  onPress={onPrevWeek}
                  hitSlop={ARROW_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Previous week"
                >
                  <Ionicons name="chevron-back" size={15} color={Colors.textSlate700} />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.arrowCircle,
                    !canGoForward && styles.arrowCircleDisabled,
                    pressed && canGoForward ? styles.btnPressed : null,
                  ]}
                  onPress={onNextWeek}
                  disabled={!canGoForward}
                  hitSlop={ARROW_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Next week"
                  accessibilityState={{ disabled: !canGoForward }}
                >
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={canGoForward ? Colors.textSlate700 : Colors.textMuted}
                  />
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>

      <Animated.View style={[styles.expansionViewport, expansionStyle]}>
        <Animated.View
          style={[styles.expansionLayer, weekStyle]}
          pointerEvents={isCalendarOpen ? 'none' : 'auto'}
          accessibilityElementsHidden={isCalendarOpen}
          importantForAccessibility={isCalendarOpen ? 'no-hide-descendants' : 'auto'}
          aria-hidden={isCalendarOpen}
          onLayout={event => setWeekHeight(event.nativeEvent.layout.height)}
        >
          <View style={styles.stripRow} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {weekDays.map(item => {
              if (item.isSelected) {
                // High-Contrast Active Capsule (Black/Obsidian with circular progress)
                const size = 32;
                const strokeWidth = 2.5;
                const radius = (size - strokeWidth) / 2;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset =
                  circumference - circumference * Math.max(0.08, item.progress);

                return (
                  <Pressable
                    key={item.dateStr}
                    style={({ pressed }) => [
                      styles.activeCapsule,
                      pressed ? styles.pressedCapsule : null,
                    ]}
                    onPress={() => onSelectDate(item.dateStr)}
                    accessibilityRole="button"
                    accessibilityLabel={`Selected ${item.dayName} ${item.dayNum}${describeStripProgress?.(item.progress) ?? ''}`}
                    accessibilityState={{ selected: true }}
                  >
                    <View style={styles.activeCircleWrapper}>
                      <Svg width={size} height={size} style={styles.svgRing}>
                        <Circle
                          cx={size / 2}
                          cy={size / 2}
                          r={radius}
                          stroke="rgba(255, 255, 255, 0.25)"
                          strokeWidth={strokeWidth}
                          fill="none"
                        />
                        <Circle
                          cx={size / 2}
                          cy={size / 2}
                          r={radius}
                          stroke={Colors.onPrimary}
                          strokeWidth={strokeWidth}
                          strokeDasharray={`${circumference} ${circumference}`}
                          strokeDashoffset={strokeDashoffset}
                          strokeLinecap="round"
                          fill="none"
                          transform={`rotate(-90 ${size / 2} ${size / 2})`}
                        />
                      </Svg>
                      <Text style={styles.activeDayNumText}>{item.dayNum}</Text>
                    </View>

                    <Text style={styles.activeDayNameText}>{item.dayName}</Text>
                  </Pressable>
                );
              }

              // Unselected Translucent White Capsule with Subtle Mini Ring & Today Indicator
              const size = 32;
              const strokeWidth = 2;
              const radius = (size - strokeWidth) / 2;
              const circumference = 2 * Math.PI * radius;
              const hasProgress = !item.isFuture && item.progress > 0;
              const strokeDashoffset = circumference - circumference * item.progress;

              return (
                <Pressable
                  key={item.dateStr}
                  style={({ pressed }) => [
                    styles.capsule,
                    item.isFuture ? styles.futureCapsule : null,
                    pressed ? styles.pressedCapsule : null,
                  ]}
                  onPress={() => onSelectDate(item.dateStr)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${item.dayName} ${item.dayNum}${describeStripProgress?.(item.progress) ?? ''}`}
                  disabled={item.isFuture}
                  accessibilityState={{ selected: false }}
                >
                  <View style={styles.circleNumberWrapper}>
                    {!item.isFuture ? (
                      <Svg width={size} height={size} style={styles.svgRing}>
                        <Circle
                          cx={size / 2}
                          cy={size / 2}
                          r={radius}
                          stroke={trackColor}
                          strokeWidth={strokeWidth}
                          fill="none"
                        />
                        {hasProgress ? (
                          <Circle
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            stroke={progressColor}
                            strokeWidth={strokeWidth}
                            strokeDasharray={`${circumference} ${circumference}`}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap="round"
                            fill="none"
                            transform={`rotate(-90 ${size / 2} ${size / 2})`}
                          />
                        ) : null}
                      </Svg>
                    ) : (
                      <View style={styles.futureCircleBg} />
                    )}

                    <Text
                      style={[styles.dayNumText, item.isFuture ? styles.futureDayNumText : null]}
                    >
                      {item.dayNum}
                    </Text>

                    {item.isToday && <View style={styles.todayIndicatorDot} />}
                  </View>

                  <Text
                    style={[styles.dayNameText, item.isFuture ? styles.futureDayNameText : null]}
                  >
                    {item.dayName}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
        <Animated.View
          testID="calendar-panel"
          style={[styles.expansionLayer, styles.inlineCalendar, monthStyle]}
          pointerEvents={isCalendarOpen ? 'auto' : 'none'}
          accessibilityElementsHidden={!isCalendarOpen}
          importantForAccessibility={!isCalendarOpen ? 'no-hide-descendants' : 'auto'}
          aria-hidden={!isCalendarOpen}
          onLayout={event => setMonthHeight(event.nativeEvent.layout.height)}
        >
          <View style={styles.modalWeekdaysRow}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((initial, index) => (
              <Text key={index} style={styles.modalWeekdayText}>
                {initial}
              </Text>
            ))}
          </View>

          <View style={styles.modalGrid}>
            {monthGrid.map(cell => {
              const disabled = cell.isFuture || cell.isBeforeHistory;
              return (
                <View key={cell.dateStr} style={styles.modalDaySlot}>
                  <Pressable
                    style={[
                      styles.modalDayCell,
                      cell.isSelected && styles.modalDayCellSelected,
                      !cell.isCurrentMonth && styles.modalAdjacentDay,
                      disabled && styles.modalDayCellFuture,
                    ]}
                    disabled={disabled}
                    focusable={isCalendarOpen && !disabled}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.dayNum} ${MONTH_NAMES[cell.month]} ${cell.year}${cell.isToday ? ', today' : ''}${cell.isFuture ? ', future date' : ''}${cell.isBeforeHistory ? ', before available history' : ''}${!disabled ? `, ${describeProgress(cell.progress)}` : ''}${cell.hasActivity && activityLabel ? `, ${activityLabel}` : ''}`}
                    accessibilityState={{ disabled, selected: cell.isSelected }}
                    onPress={() => {
                      onSelectDate(cell.dateStr);
                      dismissCalendar();
                    }}
                  >
                    {!disabled && cell.progress > 0 && (
                      <Svg
                        width={42}
                        height={42}
                        style={styles.modalProgressRing}
                        pointerEvents="none"
                      >
                        <Circle
                          cx={21}
                          cy={21}
                          r={19.5}
                          fill="none"
                          stroke={cell.isSelected ? 'rgba(255,255,255,0.25)' : trackColor}
                          strokeWidth={2.5}
                        />
                        <Circle
                          cx={21}
                          cy={21}
                          r={19.5}
                          fill="none"
                          stroke={cell.isSelected ? Colors.onPrimary : progressColor}
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 19.5} ${2 * Math.PI * 19.5}`}
                          strokeDashoffset={2 * Math.PI * 19.5 * (1 - cell.progress)}
                          transform="rotate(-90 21 21)"
                        />
                      </Svg>
                    )}
                    <Text
                      style={[
                        styles.modalDayText,
                        cell.isSelected && styles.modalDayTextSelected,
                        cell.isToday && !cell.isSelected && styles.modalDayTextToday,
                        disabled && styles.modalDayTextFuture,
                      ]}
                    >
                      {cell.dayNum}
                    </Text>
                    {cell.isToday && !cell.isSelected && <View style={styles.modalTodayDot} />}
                  </Pressable>
                </View>
              );
            })}
          </View>
          <Text style={styles.calendarLegend}>{legend}</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  monthIcon: {
    marginRight: 1,
  },
  monthTitleText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  chevronDown: {
    marginTop: 1,
  },
  rightActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.fatLight,
    borderWidth: 1,
    borderColor: Colors.burnBorder,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 5,
  },
  todayPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  todayPillText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.primaryDark,
  },
  weekArrowsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowCircleDisabled: {
    opacity: 0.35,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },

  stripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  capsule: {
    width: 42,
    height: 72,
    borderRadius: 21,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  futureCapsule: {
    backgroundColor: Colors.card,
    borderColor: Colors.borderWhisper,
  },
  circleNumberWrapper: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  futureCircleBg: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'transparent',
  },
  dayNumText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSlate700,
  },
  futureDayNumText: {
    color: Colors.textMuted,
  },
  todayIndicatorDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  dayNameText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    color: Colors.textSecondary,
    letterSpacing: 0.3,
  },
  futureDayNameText: {
    color: Colors.textMuted,
  },

  activeCapsule: {
    width: 44,
    height: 76,
    borderRadius: 22,
    backgroundColor: Colors.inverseSurface,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  activeCircleWrapper: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  svgRing: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  activeDayNumText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  activeDayNameText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.onPrimary,
    letterSpacing: 0.3,
  },
  pressedCapsule: {
    opacity: 0.92,
    transform: [{ scale: 0.97 }],
  },

  expansionViewport: { overflow: 'hidden' },
  expansionLayer: { position: 'absolute', left: 0, right: 0, top: 0 },
  inlineCalendar: {
    paddingTop: 8,
    paddingBottom: 8,
  },
  modalWeekdaysRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  modalWeekdayText: {
    width: '14.2857%',
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  calendarLegend: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
  modalGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  modalDaySlot: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  modalDayCell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalProgressRing: { position: 'absolute', top: -1, left: -1 },
  modalDayCellSelected: {
    backgroundColor: Colors.inverseSurface,
    borderColor: Colors.inverseSurface,
  },
  modalAdjacentDay: { opacity: 0.55 },
  modalDayCellFuture: { opacity: 0.3 },
  modalDayText: { fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.textSlate800 },
  modalDayTextSelected: { color: Colors.onPrimary, fontFamily: Fonts.urbanist.bold },
  modalDayTextToday: { fontFamily: Fonts.urbanist.bold },
  modalDayTextFuture: { color: Colors.textMuted },
  modalTodayDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textPrimary,
  },
});
