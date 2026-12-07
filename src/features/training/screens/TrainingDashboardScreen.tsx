import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useUndoToast } from '@/hooks/useUndoToast';
import { FULL_DAY_NAMES, parseDateString, toDateString } from '@/utils/dateUtils';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { StartWorkoutSheet } from '../modals/StartWorkoutSheet';
import { BodyMap } from '../components/BodyMap';
import { UndoToast } from '../components/UndoToast';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useStartWorkout } from '../hooks/useStartWorkout';
import {
  computeMuscleStats,
  HeatmapIntensityTier,
  MUSCLE_METADATA,
} from '../services/muscleAnalytics';
import { resolveScheduledProgramDay, resolveTomorrowProgramDay } from '../services/schedule';
import { computeStrengthHighlight } from '../services/strengthHighlight';
import {
  buildWeeklyWorkoutBuckets,
  computeWeeklyTrainingStreak,
} from '../services/trainingAnalytics';
import { formatDurationMin, formatSessionDate, formatVolume } from '../services/trainingFormat';
import { buildUpcomingDays } from '../services/upcomingSchedule';
import { ActiveProgramState, MuscleId, TrainingHubRoute } from '../types/training.types';

export interface TrainingDashboardScreenProps {
  onBack: () => void;
  onNavigate: (route: TrainingHubRoute, params?: { sessionId?: string }) => void;
  hideHeader?: boolean;
}

const WEEKDAY_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const TrainingDashboardScreen: React.FC<TrainingDashboardScreenProps> = ({
  onBack,
  onNavigate,
  hideHeader = false,
}) => {
  const { userGoals } = useGoals();
  const {
    sessions,
    routines,
    programs,
    customExercises,
    activeProgram,
    activeGym,
    settings,
    skipTodayProgramDay,
    activateProgram,
  } = useTraining();
  const { draft, expand } = useTrainingSession();
  const { start } = useStartWorkout();

  const [startSheetOpen, setStartSheetOpen] = useState(false);
  const skipUndo = useUndoToast<{ before: ActiveProgramState }>();

  const todayStr = toDateString();
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const activeSessions = useMemo(() => sessions.filter(s => !s.deleted), [sessions]);
  const weeklyBuckets = useMemo(
    () => buildWeeklyWorkoutBuckets(activeSessions, 2),
    [activeSessions]
  );
  const thisWeek = weeklyBuckets[weeklyBuckets.length - 1] ?? { workouts: 0, volumeKg: 0 };
  const goal = Math.max(1, settings.weeklyWorkoutGoal || 3);
  const progressPct = Math.min(1, thisWeek.workouts / goal);
  const streakWeeks = useMemo(
    () => computeWeeklyTrainingStreak(activeSessions, goal),
    [activeSessions, goal]
  );

  const currentWeekDays = useMemo(() => {
    const today = parseDateString(todayStr);
    const dow = (today.getDay() + 6) % 7; // Mon=0..Sun=6
    const monday = new Date(today);
    monday.setDate(today.getDate() - dow);
    const sessionDates = new Set(activeSessions.map(s => s.date));
    return WEEKDAY_SHORT.map((letter, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const dateStr = toDateString(d);
      return {
        letter,
        dateStr,
        fullName: FULL_DAY_NAMES[d.getDay()],
        done: sessionDates.has(dateStr),
        isToday: dateStr === todayStr,
      };
    });
  }, [activeSessions, todayStr]);

  const scheduledDay = useMemo(
    () => resolveScheduledProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );

  const tomorrowDay = useMemo(
    () => resolveTomorrowProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );

  const upcoming = useMemo(
    () => buildUpcomingDays(programs, activeProgram, routines, todayStr, 3),
    [activeProgram, programs, routines, todayStr]
  );

  const strengthHighlight = useMemo(
    () => computeStrengthHighlight(activeSessions),
    [activeSessions]
  );

  const scheduledMuscles = useMemo(() => {
    if (!scheduledDay) return [];
    const seen = new Set<string>();
    const labels: string[] = [];
    for (const exId of scheduledDay.exercises) {
      const ex = getCatalogExerciseById(exId, customExercises);
      if (ex && !seen.has(ex.primaryMuscle)) {
        seen.add(ex.primaryMuscle);
        const label =
          MUSCLE_METADATA.find(m => m.id === ex.primaryMuscle)?.label ?? ex.primaryMuscle;
        labels.push(label);
      }
      if (labels.length >= 3) break;
    }
    return labels;
  }, [customExercises, scheduledDay]);

  const [referenceMs] = useState(() => Date.now());

  const muscleSnapshot = useMemo(() => {
    const lookup: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const ex of [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)]) {
      lookup[ex.id] = { primaryMuscle: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles };
    }
    const effectiveNowMs = Math.max(
      referenceMs,
      ...activeSessions.map(s => Date.parse(s.endedAt ?? s.startedAt) || 0)
    );
    const stats = computeMuscleStats(
      activeSessions,
      lookup,
      7,
      effectiveNowMs,
      settings.muscleSetTarget ?? 10
    );
    const heatTiers: Partial<Record<MuscleId, HeatmapIntensityTier>> = {};
    let trainedGroups = 0;
    for (const st of stats) {
      heatTiers[st.id] = st.tier;
      if (st.sets > 0) trainedGroups++;
    }
    return { heatTiers, trainedGroups };
  }, [activeSessions, customExercises, referenceMs, settings.muscleSetTarget]);

  const recentSessions = useMemo(
    () =>
      [...activeSessions]
        .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0))
        .slice(0, 3),
    [activeSessions]
  );

  const handleSkipToday = () => {
    if (!activeProgram) return;
    skipUndo.show({ before: activeProgram });
    skipTodayProgramDay(todayStr);
  };

  const handleUndoSkip = () => {
    const pending = skipUndo.toast;
    if (!pending) return;
    activateProgram(pending.before);
    skipUndo.dismiss();
  };

  const isEmpty = activeSessions.length === 0 && !scheduledDay && !draft;

  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct);

  return (
    <View style={styles.container} testID="training-dashboard">
      {!hideHeader ? (
        <SubScreenHeader title="Training" onBack={onBack} backLabel="Back to Today" />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        {scheduledDay ? (
          <View style={styles.planCard}>
            <View style={styles.planTop}>
              <View style={styles.flex1}>
                <Text style={styles.planEyebrow}>Today’s plan</Text>
                <Text style={styles.planTitle}>{scheduledDay.label}</Text>
                <Text style={styles.planSub}>
                  {scheduledDay.exercises.length} exercises · about{' '}
                  {Math.max(25, scheduledDay.exercises.length * 10)} min
                </Text>
              </View>
              <Pressable
                onPress={() => (draft ? expand() : start({ kind: 'todayPlan', day: scheduledDay }))}
                style={styles.goBtn}
                accessibilityRole="button"
                accessibilityLabel={`${draft ? 'Resume' : 'Start'} ${scheduledDay.label}`}
                testID="dashboard-start-btn"
              >
                <Ionicons name="play" size={16} color={Colors.onPrimary} />
                <Text style={styles.goText}>{draft ? 'Resume' : 'Start'}</Text>
              </Pressable>
            </View>
            {scheduledMuscles.length > 0 ? (
              <View style={styles.muscleChipRow}>
                {scheduledMuscles.map(m => (
                  <View key={m} style={styles.muscleChip}>
                    <Text style={styles.muscleChipText}>{m}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.planActions}>
              <Pressable
                onPress={handleSkipToday}
                style={styles.skipBtn}
                accessibilityRole="button"
                accessibilityLabel="Skip today's workout"
                testID="skip-today-btn"
              >
                <Text style={styles.skipText}>Skip today</Text>
              </Pressable>
              {tomorrowDay ? (
                <Pressable
                  onPress={() => start({ kind: 'todayPlan', day: tomorrowDay })}
                  style={styles.skipBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Do tomorrow's workout today"
                  testID="do-tomorrow-btn"
                >
                  <Text style={styles.tomorrowText}>Do tomorrow’s</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : isEmpty ? (
          <EmptyState
            icon="barbell-outline"
            title="Start your first workout"
            body="Log a workout to track personal records, muscle balance and weekly progress."
            testID="dashboard-empty-state"
            actions={[
              {
                label: 'Start a workout',
                variant: 'training',
                onPress: () => setStartSheetOpen(true),
              },
              {
                label: 'Browse library',
                variant: 'secondary',
                onPress: () => onNavigate('library'),
              },
              {
                label: 'Pick a program',
                variant: 'secondary',
                onPress: () => onNavigate('routines'),
              },
            ]}
          />
        ) : (
          <View style={styles.planCard}>
            <Text style={styles.planEyebrow}>Ready to train</Text>
            <Text style={styles.planTitle}>
              {draft ? `Workout in progress: ${draft.name}` : 'Start a workout'}
            </Text>
            <Text style={styles.planSub}>{activeGym.name} · Pick a routine or go freeform</Text>
            <Button
              variant="training"
              icon={draft ? 'play-circle' : 'barbell-outline'}
              label={draft ? `Resume: ${draft.name}` : 'Start workout'}
              onPress={() => (draft ? expand() : setStartSheetOpen(true))}
              testID="dashboard-start-btn"
            />
          </View>
        )}

        {!isEmpty ? (
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.ringWrap}>
                <Svg width={54} height={54}>
                  <Circle
                    cx={27}
                    cy={27}
                    r={ringRadius}
                    stroke={Colors.trainingTrack}
                    strokeWidth={5}
                    fill="none"
                  />
                  <Circle
                    cx={27}
                    cy={27}
                    r={ringRadius}
                    stroke={Colors.training}
                    strokeWidth={5}
                    fill="none"
                    strokeDasharray={`${ringCircumference} ${ringCircumference}`}
                    strokeDashoffset={ringDashOffset}
                    strokeLinecap="round"
                    transform="rotate(-90 27 27)"
                  />
                </Svg>
                <Text style={styles.ringCenterText}>
                  {thisWeek.workouts}/{goal}
                </Text>
              </View>
              <View style={styles.flex1}>
                <Text style={styles.heroEyebrow}>This week</Text>
                <Text style={styles.heroStat}>
                  {thisWeek.workouts} of {goal} workouts
                </Text>
                <Text style={styles.heroSub}>
                  {formatVolume(thisWeek.volumeKg, weightUnit)} lifted · {activeGym.name}
                </Text>
              </View>
              {streakWeeks > 0 ? (
                <View
                  style={styles.streakBadge}
                  accessible
                  accessibilityLabel={`${streakWeeks} week streak`}
                >
                  <Ionicons name="flame" size={16} color={Colors.trainingDark} />
                  <Text style={styles.streakText}>{streakWeeks}w</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.weekDotsRow}>
              {currentWeekDays.map(d => (
                <View
                  key={d.dateStr}
                  style={[
                    styles.weekDot,
                    d.done && styles.weekDotDone,
                    d.isToday && !d.done && styles.weekDotToday,
                  ]}
                  accessible
                  accessibilityLabel={`${d.fullName}${d.isToday ? ', today' : ''}${
                    d.done ? ', workout done' : ''
                  }`}
                >
                  {d.done ? (
                    <Ionicons name="checkmark" size={16} color={Colors.onPrimary} />
                  ) : (
                    <Text style={[styles.weekDotText, d.isToday && styles.weekDotTextToday]}>
                      {d.letter}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickStrip}
        >
          <Pressable
            onPress={() => (draft ? expand() : start({ kind: 'empty' }))}
            style={styles.quickChipPrimary}
            accessibilityRole="button"
            accessibilityLabel={draft ? 'Resume workout' : 'Start an empty workout'}
          >
            <Ionicons name="add" size={18} color={Colors.onPrimary} />
            <Text style={styles.quickChipPrimaryText}>Empty workout</Text>
          </Pressable>
          <Pressable
            onPress={() => onNavigate('bodyMap')}
            style={styles.quickChip}
            accessibilityRole="button"
            accessibilityLabel="Pick by muscle"
          >
            <Ionicons name="body-outline" size={18} color={Colors.training} />
            <Text style={styles.quickChipText}>Pick by muscle</Text>
          </Pressable>
          <Pressable
            onPress={() => setStartSheetOpen(true)}
            style={styles.quickChip}
            accessibilityRole="button"
            accessibilityLabel="Log a past workout"
          >
            <Ionicons name="calendar-outline" size={18} color={Colors.training} />
            <Text style={styles.quickChipText}>Log past</Text>
          </Pressable>
          {['Plates', 'Warm-up', '1RM'].map(tool => (
            <Pressable
              key={tool}
              onPress={() => onNavigate('tools')}
              style={styles.quickChip}
              accessibilityRole="button"
              accessibilityLabel={`Open ${tool} calculator`}
              testID={`dashboard-tool-${tool}`}
            >
              <Ionicons name="calculator-outline" size={18} color={Colors.training} />
              <Text style={styles.quickChipText}>{tool}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {upcoming.length > 0 ? (
          <View style={styles.card} testID="dashboard-upcoming">
            <Text style={styles.sectionTitle}>Upcoming</Text>
            <View style={styles.upcomingList}>
              {upcoming.map((u, idx) => (
                <View key={`${u.dateStr ?? idx}-${u.label}`} style={styles.upcomingRow}>
                  <Text style={styles.upcomingWhen}>
                    {u.dateStr ? formatSessionDate(u.dateStr) : idx === 0 ? 'Next' : 'Then'}
                  </Text>
                  <Text style={styles.upcomingLabel} numberOfLines={1}>
                    {u.label}
                  </Text>
                  <Text style={styles.upcomingMeta}>{u.exerciseCount} exercises</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {strengthHighlight ? (
          <Pressable
            onPress={() => onNavigate('progress')}
            style={styles.card}
            accessibilityRole="button"
            accessibilityLabel={`Strength highlight: ${strengthHighlight.name}, estimated one rep max up ${kgToDisplay(strengthHighlight.deltaKg, weightUnit)} ${weightUnit}. Open progress`}
            testID="dashboard-strength-highlight"
          >
            <Text style={styles.sectionTitle}>Strength highlight</Text>
            <View style={styles.highlightRow}>
              <View style={styles.flex1}>
                <Text style={styles.highlightName}>{strengthHighlight.name}</Text>
                <Text style={styles.highlightMeta}>
                  Est. 1RM {kgToDisplay(strengthHighlight.e1rmKg, weightUnit)} {weightUnit} ·{' '}
                  {formatSessionDate(strengthHighlight.date)}
                </Text>
              </View>
              <View style={styles.deltaBadge}>
                <Ionicons name="trending-up" size={16} color={Colors.successDark} />
                <Text style={styles.deltaText}>
                  +{kgToDisplay(strengthHighlight.deltaKg, weightUnit)} {weightUnit}
                </Text>
              </View>
            </View>
          </Pressable>
        ) : null}

        {activeSessions.length > 0 ? (
          <Pressable
            onPress={() => onNavigate('muscleHeatmap')}
            style={styles.card}
            accessibilityRole="button"
            accessibilityLabel={`Muscle snapshot, last 7 days. ${muscleSnapshot.trainedGroups} muscle groups active. Open full heatmap`}
            testID="dashboard-muscle-snapshot"
          >
            <View style={styles.snapshotHeader}>
              <View>
                <Text style={styles.sectionTitle}>Muscle snapshot (7 days)</Text>
                <Text style={styles.snapshotSub}>
                  {muscleSnapshot.trainedGroups} muscle group
                  {muscleSnapshot.trainedGroups === 1 ? '' : 's'} active this week
                </Text>
              </View>
              <Text style={styles.linkText}>Full heatmap</Text>
            </View>
            <View style={styles.miniBodyMaps}>
              <BodyMap
                sex={settings.bodyMapSex}
                side="front"
                mode="heat"
                heatTiers={muscleSnapshot.heatTiers}
                height={108}
              />
              <BodyMap
                sex={settings.bodyMapSex}
                side="back"
                mode="heat"
                heatTiers={muscleSnapshot.heatTiers}
                height={108}
              />
            </View>
          </Pressable>
        ) : null}

        {!isEmpty ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent sessions</Text>
              {activeSessions.length > 0 ? (
                <Pressable
                  onPress={() => onNavigate('history')}
                  style={styles.linkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="View all sessions"
                >
                  <Text style={styles.linkText}>View all</Text>
                </Pressable>
              ) : null}
            </View>

            {recentSessions.length === 0 ? (
              <View style={styles.emptyRecent}>
                <Text style={styles.emptyRecentText}>
                  Finished workouts show up here, with their volume and any personal records.
                </Text>
              </View>
            ) : (
              <View style={styles.recentList}>
                {recentSessions.map(s => {
                  const meta = `${formatSessionDate(s.date)} · ${formatDurationMin(s.durationSec)} · ${formatVolume(s.totalVolumeKg, weightUnit)}`;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => onNavigate('sessionDetail', { sessionId: s.id })}
                      style={styles.recentRow}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.name}, ${meta}${
                        s.prCount > 0
                          ? `, ${s.prCount} personal record${s.prCount === 1 ? '' : 's'}`
                          : ''
                      }`}
                    >
                      <View style={styles.flex1}>
                        <Text style={styles.recentTitle}>{s.name}</Text>
                        <Text style={styles.recentMeta}>{meta}</Text>
                      </View>
                      {s.prCount > 0 ? (
                        <View style={styles.prTag}>
                          <Text style={styles.prTagText}>{s.prCount} PR</Text>
                        </View>
                      ) : null}
                      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>

      {skipUndo.toast ? (
        <UndoToast message="Today’s workout skipped" onUndo={handleUndoSkip} />
      ) : null}

      <StartWorkoutSheet
        visible={startSheetOpen}
        onClose={() => setStartSheetOpen(false)}
        onManageRoutines={() => onNavigate('routines')}
        onPickByMuscle={() => onNavigate('bodyMap')}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 44,
  },
  heroCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    padding: 16,
    gap: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.training,
  },
  heroStat: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    color: Colors.textPrimary,
  },
  heroSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ringWrap: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenterText: {
    position: 'absolute',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.trainingDark,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  streakText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  weekDotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  upcomingList: { gap: 4 },
  upcomingRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upcomingWhen: {
    width: 88,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  upcomingLabel: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  upcomingMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  highlightRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  highlightName: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  highlightMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.successLight,
  },
  deltaText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.successDark },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  weekDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDotDone: {
    backgroundColor: Colors.training,
  },
  weekDotToday: {
    borderWidth: 1.5,
    borderColor: Colors.training,
    backgroundColor: Colors.trainingLight,
  },
  weekDotText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  weekDotTextToday: {
    color: Colors.trainingDark,
  },
  planCard: {
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    padding: 15,
    gap: 10,
  },
  planTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  muscleChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  muscleChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
  },
  muscleChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  planEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.training,
  },
  planTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  planSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  planActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skipBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
  },
  skipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  tomorrowText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.training,
  },
  goBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.training,
  },
  goText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  quickStrip: {
    gap: 8,
  },
  quickChipPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.training,
  },
  quickChipPrimaryText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  snapshotCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  snapshotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  snapshotSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  miniBodyMaps: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  linkText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  emptyRecent: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  emptyRecentText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  recentList: {
    gap: 8,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 56,
    padding: 12,
  },
  recentTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  recentMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  prTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: Colors.warningLight,
  },
  prTagText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.warningDark,
  },
});
