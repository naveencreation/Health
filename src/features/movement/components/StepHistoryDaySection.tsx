import React from 'react';
import { StyleSheet, View, Text, Pressable, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { Enter, Exit, Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { StepLogEntry } from '@/types';
import { fmtInt, formatDayHeader } from '@/utils/format';
import type { StepDayGroup } from '../services/stepHistory';
import { StepTimelineRow } from './StepTimelineRow';

export interface StepHistoryDaySectionProps {
  day: StepDayGroup;
  /** The day total shown in the header (log steps, or the session sum when the log has none). */
  daySteps: number;
  /** Steps in the day total that no listed session accounts for. */
  unlistedSteps: number;
  isExpanded: boolean;
  onToggle: (dateStr: string) => void;
  onOpenMenu: (entry: StepLogEntry, dateStr: string, e: GestureResponderEvent) => void;
}

const StepHistoryDaySectionBase: React.FC<StepHistoryDaySectionProps> = ({
  day,
  daySteps,
  unlistedSteps,
  isExpanded,
  onToggle,
  onOpenMenu,
}) => {
  const {
    dateStr,
    entries,
    totalTime: dayTotalTime,
    totalCalories: dayTotalCalories,
    totalDistance: dayTotalDistance,
  } = day;

  const hasMoreThan5 = entries.length > 5;
  const hiddenCount = hasMoreThan5 && !isExpanded ? entries.length - 5 : 0;
  const visibleEntries = hiddenCount > 0 ? entries.slice(0, 5) : entries;

  return (
    <View style={styles.daySection}>
      <View style={styles.dayHeaderRow}>
        <Text style={styles.dayHeaderTitle}>{formatDayHeader(dateStr, { weekday: true })}</Text>
        <Text style={styles.dayHeaderTotal}>
          {fmtInt(daySteps)}
          <Text style={styles.dayHeaderUnit}> steps</Text>
        </Text>
      </View>
      <Text style={styles.dayMeta}>
        {`${entries.length} ${entries.length === 1 ? 'session' : 'sessions'} · ${fmtInt(
          dayTotalTime
        )} min · ${fmtInt(dayTotalCalories)} kcal · ${dayTotalDistance.toFixed(1)} km`}
      </Text>

      <Animated.View style={styles.dayCard} layout={Layout.reflow()}>
        {entries.length === 0 ? (
          <View style={styles.dayEmptyRow}>
            <Text style={styles.dayEmptyText}>No step sessions for this date</Text>
          </View>
        ) : (
          <>
            {entries.some(entry => entry.source === 'synthetic') ? (
              <Text style={styles.estimateNote} accessibilityRole="text">
                ~ marks an estimated breakdown of the daily total, not recorded sessions.
              </Text>
            ) : null}
            {visibleEntries.map((entry, index) => {
              const isLast = index === visibleEntries.length - 1;
              const position =
                visibleEntries.length === 1 && hiddenCount === 0
                  ? 'single'
                  : index === 0
                    ? 'first'
                    : isLast && hiddenCount === 0
                      ? 'last'
                      : 'middle';

              return (
                // The rows past the fifth fade in and out with "Show more"; the card and the rows
                // under them glide (Reanimated layout, not LayoutAnimation, which flickers here)
                <Animated.View
                  key={entry.id || `session_${index}`}
                  layout={Layout.reflow()}
                  entering={index >= 5 ? Enter.fade() : undefined}
                  exiting={index >= 5 ? Exit.fade() : undefined}
                >
                  <StepTimelineRow
                    entry={entry}
                    position={position}
                    onPressMenu={e => onOpenMenu(entry, dateStr, e)}
                  />
                </Animated.View>
              );
            })}

            {unlistedSteps > 0 ? (
              <Text style={styles.estimateNote} accessibilityRole="text">
                The day&apos;s total also includes {fmtInt(unlistedSteps)} steps not listed here.
              </Text>
            ) : null}

            {hasMoreThan5 && (
              <Pressable
                style={({ pressed }) => [styles.expandToggleBtn, pressed && styles.btnPressed]}
                onPress={() => onToggle(dateStr)}
                accessibilityRole="button"
                accessibilityLabel={
                  isExpanded ? 'Show less sessions' : `Show ${entries.length - 5} more sessions`
                }
              >
                <Text style={styles.expandToggleText}>
                  {isExpanded ? 'Show less' : `Show ${hiddenCount} more`}
                </Text>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={Colors.steps}
                />
              </Pressable>
            )}
          </>
        )}
      </Animated.View>
    </View>
  );
};

export const StepHistoryDaySection = React.memo(StepHistoryDaySectionBase);

const styles = StyleSheet.create({
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  daySection: {
    marginBottom: 28,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 4,
  },
  dayHeaderTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayHeaderTotal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayHeaderUnit: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  dayMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    overflow: 'hidden',
    paddingVertical: 6,
  },
  estimateNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  expandToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingLeft: 102,
    paddingBottom: 4,
  },
  expandToggleText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.steps,
  },
  dayEmptyRow: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayEmptyText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
  },
});
