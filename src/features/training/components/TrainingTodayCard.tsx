import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { useDailyLog } from '@/context';
import { Ionicons } from '@expo/vector-icons';
import { TodayBodyPalette } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { TrainingHeroArt } from '@/components/dashboard/TrainingHeroArt';
import { useOverlayActions } from '@/navigation/OverlayContext';
import { toDateString } from '@/utils/dateUtils';
import {
  StartWorkoutSheet,
  resolveScheduledProgramDay,
  resolveTomorrowProgramDay,
} from '../modals/StartWorkoutSheet';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { suggestFocus } from '../services/sessionBuilder';
import { buildWeeklyWorkoutBuckets } from '../services/trainingAnalytics';

export interface TrainingTodayCardProps {
  /** True when nested inside TodayMetricGrid (already provides 16px horizontal margin). */
  flush?: boolean;
  testID?: string;
}

const sentenceCase = (label: string): string =>
  label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();

/**
 * The training hero at the top of Body & activity on TodayScreen.
 * Preserves bottom navigation untouched while launching TrainingHubScreen via SlideInSubScreen
 * or quick-starting / resuming a workout.
 */
export const TrainingTodayCard: React.FC<TrainingTodayCardProps> = ({
  flush = false,
  testID = 'training-today-card',
}) => {
  const { openModal } = useOverlayActions();
  const { sessions, programs, activeProgram, routines, settings } = useTraining();
  const { draft, expand } = useTrainingSession();

  const [startSheetOpen, setStartSheetOpen] = useState(false);

  const { selectedDate, todayStr: contextToday } = useDailyLog();
  const todayStr = contextToday ?? toDateString();
  const isToday = !selectedDate || selectedDate === todayStr;
  const weeklyDone = useMemo(() => {
    const buckets = buildWeeklyWorkoutBuckets(sessions, 1);
    return buckets[0]?.workouts ?? 0;
  }, [sessions]);
  const goal = Math.max(1, settings.weeklyWorkoutGoal || 3);

  const scheduledDay = useMemo(
    () => resolveScheduledProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );

  const nextDay = useMemo(
    () =>
      scheduledDay ? null : resolveTomorrowProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, scheduledDay, todayStr]
  );

  const trainedToday = useMemo(
    () => sessions.some(s => !s.deleted && s.date === todayStr),
    [sessions, todayStr]
  );
  const focus = useMemo(() => suggestFocus(sessions), [sessions]);

  // Sessions on the date the Today screen is showing (used when it is not today)
  const selectedSessions = useMemo(
    () => sessions.filter(s => !s.deleted && s.date === selectedDate),
    [sessions, selectedDate]
  );
  const pastSummary = useMemo(() => {
    if (selectedSessions.length === 0) return 'No workout logged';
    const first = selectedSessions[0].name;
    const more = selectedSessions.length - 1;
    return `Trained · ${first}${more > 0 ? ` +${more} more` : ''}`;
  }, [selectedSessions]);

  // Mirrors the Overview hero: live, done, planned, rest, then today's focus.
  // `headline` is the big line, `context` the small one under it (its last words are the hub link).
  const { headline, context } = useMemo(() => {
    const hub = 'Library & routines';
    if (draft) return { headline: draft.name, context: `In progress · ${hub}` };
    if (!isToday) return { headline: pastSummary, context: hub };
    if (trainedToday) return { headline: 'Done for today.', context: `Nice work · ${hub}` };
    if (scheduledDay) {
      const n = scheduledDay.exercises.length;
      return {
        headline: scheduledDay.label,
        context: `${n} ${n === 1 ? 'exercise' : 'exercises'} · ${hub}`,
      };
    }
    if (activeProgram) {
      return {
        headline: 'Rest day.',
        context: nextDay ? `Next: ${nextDay.label} · ${hub}` : hub,
      };
    }
    if (focus.hasHistory) {
      return { headline: `${sentenceCase(focus.label)}.`, context: `Today's focus · ${hub}` };
    }
    return { headline: `${weeklyDone} of ${goal} workouts this week`, context: hub };
  }, [
    activeProgram,
    draft,
    focus,
    goal,
    isToday,
    nextDay,
    pastSummary,
    scheduledDay,
    trainedToday,
    weeklyDone,
  ]);

  // Past dates get no quick-start button; a live session can still be resumed from any date
  const showQuickBtn = Boolean(draft) || isToday;
  const quickLabel = draft ? 'Resume workout' : trainedToday ? 'Train again' : 'Start workout';

  const openHub = () => openModal({ type: 'trainingHub' });

  return (
    <View style={[styles.wrapper, flush && styles.wrapperFlush]} testID={testID}>
      <View style={styles.card}>
        <View style={styles.art} pointerEvents="none">
          <TrainingHeroArt />
        </View>
        <View style={styles.copy}>
          <PressableScale
            onPress={openHub}
            size="large"
            accessibilityRole="button"
            accessibilityLabel={`Gym and training, ${headline}. ${context}. Open training`}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <View style={styles.eyebrowRow}>
              <Ionicons name="barbell-outline" size={15} color={TodayBodyPalette.heroEyebrow} />
              <Text style={styles.eyebrow}>GYM & TRAINING</Text>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={TodayBodyPalette.heroEyebrow}
                accessibilityElementsHidden
                importantForAccessibility="no"
                testID="today-training-open-chevron"
              />
            </View>
            <Text
              style={styles.title}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              maxFontSizeMultiplier={1.2}
            >
              {headline}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              {context}
            </Text>
          </PressableScale>

          {showQuickBtn ? (
            <PressableScale
              onPress={() => (draft ? expand() : setStartSheetOpen(true))}
              style={styles.quickBtn}
              accessibilityRole="button"
              accessibilityLabel={quickLabel}
              testID="today-training-quick-btn"
            >
              <Text style={styles.quickBtnText}>{quickLabel}</Text>
              <Ionicons name="arrow-forward" size={16} color={TodayBodyPalette.heroButtonText} />
            </PressableScale>
          ) : null}
        </View>
      </View>

      <StartWorkoutSheet
        visible={startSheetOpen}
        onClose={() => setStartSheetOpen(false)}
        onManageRoutines={() => openModal({ type: 'trainingHub', initialScreen: 'routines' })}
        onPickByMuscle={() => openModal({ type: 'trainingHub', initialScreen: 'trainFocus' })}
        onPickExercises={() => openModal({ type: 'trainingHub', initialScreen: 'trainBuild' })}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginBottom: 12,
  },
  wrapperFlush: {
    marginHorizontal: 0,
    marginBottom: 0,
  },
  card: {
    backgroundColor: TodayBodyPalette.heroBg,
    borderRadius: 10,
    borderCurve: 'continuous',
    elevation: 0,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 156,
  },
  art: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    top: 0,
    width: '48%',
  },
  copy: {
    maxWidth: '68%',
    alignItems: 'flex-start',
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: TodayBodyPalette.heroEyebrow,
  },
  title: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: TodayBodyPalette.heroHeadline,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: TodayBodyPalette.heroBody,
  },
  quickBtn: {
    marginTop: 14,
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: TodayBodyPalette.heroButtonBg,
    elevation: 0,
  },
  quickBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: TodayBodyPalette.heroButtonText,
  },
});
