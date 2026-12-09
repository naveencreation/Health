import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LabelMorph, PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { useOverlay } from '@/navigation/OverlayContext';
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

/**
 * Option B entry card hosted under Body & activity on TodayScreen.
 * Preserves bottom navigation untouched while launching TrainingHubScreen via SlideInSubScreen
 * or quick-starting / resuming a workout.
 */
export const TrainingTodayCard: React.FC<TrainingTodayCardProps> = ({
  flush = false,
  testID = 'training-today-card',
}) => {
  const { openModal } = useOverlay();
  const { sessions, programs, activeProgram, routines, settings } = useTraining();
  const { draft, expand } = useTrainingSession();

  const [startSheetOpen, setStartSheetOpen] = useState(false);

  const todayStr = toDateString();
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

  // Mirrors the Overview hero: live, done, planned, rest, then today's focus
  const headline = draft
    ? `In progress · ${draft.name}`
    : trainedToday
      ? 'Done for today · nice work'
      : scheduledDay
        ? `${scheduledDay.label} · ${scheduledDay.exercises.length} exercises`
        : activeProgram
          ? `Rest day${nextDay ? ` · Next: ${nextDay.label}` : ''}`
          : focus.hasHistory
            ? `Today's focus · ${focus.label}`
            : `${weeklyDone} of ${goal} workouts this week`;

  const subtitle = draft ? 'Open your active session' : 'Library, routines and progress';

  const openHub = () => openModal({ type: 'trainingHub' });

  return (
    <View style={[styles.wrapper, flush && styles.wrapperFlush]} testID={testID}>
      <View style={styles.card}>
        <PressableScale
          onPress={openHub}
          style={styles.copy}
          size="large"
          accessibilityRole="button"
          accessibilityLabel={`Gym and training, ${headline}. Open training`}
        >
          <Text style={styles.eyebrow}>Gym & Training</Text>
          <Text style={styles.title} numberOfLines={1}>
            {headline}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </PressableScale>

        <PressableScale
          onPress={() => (draft ? expand() : setStartSheetOpen(true))}
          style={[styles.quickBtn, draft ? styles.quickBtnActive : styles.quickBtnIdle]}
          accessibilityRole="button"
          accessibilityLabel={
            draft ? 'Resume workout' : trainedToday ? 'Train again' : 'Start workout'
          }
          testID="today-training-quick-btn"
        >
          <LabelMorph
            label={draft ? 'Resume' : trainedToday ? 'Again' : 'Start'}
            style={[styles.quickBtnText, !draft && styles.quickBtnTextIdle]}
          />
        </PressableScale>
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
    ...ArchitecturalSurfaces.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardPressed: {
    transform: [{ scale: 0.99 }],
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.trainingDark,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  quickBtn: {
    minWidth: 76,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnIdle: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  quickBtnActive: {
    backgroundColor: Colors.training,
  },
  quickBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
  quickBtnTextIdle: {
    color: Colors.textPrimary,
  },
});
