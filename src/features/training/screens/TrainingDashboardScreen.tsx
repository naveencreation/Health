import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';
import { LabelMorph, PressableScale, StaggerIn } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useUndoToast } from '@/hooks/useUndoToast';
import { toDateString } from '@/utils/dateUtils';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { StartWorkoutSheet } from '../modals/StartWorkoutSheet';
import { BodyMap } from '../components/BodyMap';
import { TrainingWeekStrip } from '../components/TrainingWeekStrip';
import { UndoToast } from '../components/UndoToast';
import { ExploreExercises, ProgramStarters } from '../components/DashboardNewUserSections';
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
import {
  ActiveProgramState,
  MuscleId,
  TrainingHubRoute,
  TrainingProgram,
} from '../types/training.types';

export interface DashboardNavParams {
  sessionId?: string;
  program?: TrainingProgram;
  exerciseId?: string;
  segment?: 'routines' | 'programs';
}

export interface TrainingDashboardScreenProps {
  onBack: () => void;
  onNavigate: (route: TrainingHubRoute, params?: DashboardNavParams) => void;
  hideHeader?: boolean;
}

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
  const [pastPreset, setPastPreset] = useState<string | undefined>();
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
  const streakWeeks = useMemo(
    () => computeWeeklyTrainingStreak(activeSessions, goal),
    [activeSessions, goal]
  );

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
    let most: (typeof stats)[number] | null = null;
    let least: (typeof stats)[number] | null = null;
    for (const st of stats) {
      heatTiers[st.id] = st.tier;
      if (st.sets > 0) trainedGroups++;
      if (st.sets > 0 && (!most || st.sets > most.sets)) most = st;
      if (!least || st.sets < least.sets) least = st;
    }
    const labelOf = (id: MuscleId) => MUSCLE_METADATA.find(m => m.id === id)?.label ?? id;
    return {
      heatTiers,
      trainedGroups,
      mostTrained: most ? `${labelOf(most.id)} (${Math.round(most.sets * 10) / 10} sets)` : null,
      needsFocus: most && least ? labelOf(least.id) : null,
    };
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

  const hasHistory = activeSessions.length > 0;
  const isNewUser = !hasHistory && !activeProgram;
  const programName = activeProgram
    ? programs.find(pr => pr.id === activeProgram.programId)?.name
    : undefined;
  const heroEyebrow = programName
    ? `${programName} · Week ${activeProgram?.weekNumber ?? 1}`
    : draft
      ? 'In progress'
      : 'Ready to train';

  const trainedToday = activeSessions.some(s => s.date === todayStr);
  const heroLabel = draft ? 'Resume' : trainedToday ? 'Train again' : 'Start';

  const startHero = () => {
    if (draft) expand();
    else if (scheduledDay) start({ kind: 'todayPlan', day: scheduledDay });
    else setStartSheetOpen(true);
  };

  const quickAction = (
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    onPress: () => void
  ) => (
    <PressableScale
      key={label}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      style={styles.chip}
      accessibilityRole="button"
      accessibilityLabel={label === 'By muscle' ? 'Pick by muscle' : label}
      testID={`dashboard-chip-${label}`}
    >
      <Ionicons name={icon} size={18} color={Colors.textSecondary} />
      <Text style={styles.chipText}>{label}</Text>
    </PressableScale>
  );

  const tiles: {
    label: string;
    sub: string;
    icon: keyof typeof Ionicons.glyphMap;
    route: TrainingHubRoute;
  }[] = [
    {
      label: 'Exercise library',
      sub: `${getExerciseCatalog().length + customExercises.filter(c => !c.deleted).length} exercises`,
      icon: 'library-outline',
      route: 'library',
    },
    {
      label: 'Routines & plans',
      sub: `${routines.filter(r => !r.deleted && !r.archived).length} routines · ${programs.length} plans`,
      icon: 'clipboard-outline',
      route: 'routines',
    },
    {
      label: 'Strength progress',
      sub: 'e1RM, volume, PRs',
      icon: 'stats-chart-outline',
      route: 'progress',
    },
    {
      label: 'Workout history',
      sub: `${activeSessions.length} session${activeSessions.length === 1 ? '' : 's'}`,
      icon: 'calendar-outline',
      route: 'history',
    },
  ];

  return (
    <View style={styles.container} testID="training-dashboard">
      {!hideHeader ? (
        <SubScreenHeader title="Gym & Training" onBack={onBack} backLabel="Back to Today" />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <StaggerIn style={styles.stack} testID="dashboard-stack">
          {/* 1. Hero */}
          <View style={styles.heroCard} testID="dashboard-hero">
            <View style={styles.heroTop}>
              <View style={styles.flex1}>
                {isNewUser && !draft ? (
                  <>
                    <Text style={styles.heroEyebrow}>GET STARTED</Text>
                    <Text style={styles.heroTitle}>Ready for your first workout?</Text>
                    <Text style={styles.heroMeta}>
                      Log a session in seconds or follow a guided plan.
                    </Text>
                  </>
                ) : draft ? (
                  <>
                    <Text style={styles.heroEyebrow}>{heroEyebrow.toUpperCase()}</Text>
                    <Text style={styles.heroTitle} numberOfLines={2}>
                      {draft.name}
                    </Text>
                    <Text style={styles.heroMeta}>Workout in progress</Text>
                  </>
                ) : scheduledDay ? (
                  <>
                    <Text style={styles.heroEyebrow}>{heroEyebrow.toUpperCase()}</Text>
                    <Text style={styles.heroTitle}>{scheduledDay.label}</Text>
                    <Text style={styles.heroMeta}>
                      {scheduledDay.exercises.length} exercises · ~
                      {Math.max(25, scheduledDay.exercises.length * 10)} min
                    </Text>
                  </>
                ) : activeProgram ? (
                  <>
                    <Text style={styles.heroEyebrow}>{heroEyebrow.toUpperCase()}</Text>
                    <Text style={styles.heroTitle}>Rest day</Text>
                    <Text style={styles.heroMeta}>
                      {tomorrowDay ? `Next: ${tomorrowDay.label}` : 'Recover and come back strong'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.heroEyebrow}>READY TO TRAIN</Text>
                    <Text style={styles.heroTitle}>Start a workout</Text>
                    <Text style={styles.heroMeta}>
                      {activeGym.name} · Pick a routine or go freeform
                    </Text>
                  </>
                )}
              </View>
              {scheduledDay || draft || !activeProgram ? (
                <PressableScale
                  onPress={startHero}
                  style={styles.startBtn}
                  size="large"
                  haptic="medium"
                  accessibilityRole="button"
                  accessibilityLabel={
                    draft
                      ? `Resume ${draft.name}`
                      : scheduledDay
                        ? `Start ${scheduledDay.label}`
                        : 'Start workout'
                  }
                  testID="dashboard-start-btn"
                >
                  <Ionicons name="play" size={18} color={Colors.onPrimary} />
                  <LabelMorph
                    label={heroLabel}
                    style={styles.startText}
                    testID="dashboard-start-label"
                  />
                </PressableScale>
              ) : null}
            </View>

            {!draft && scheduledDay && scheduledMuscles.length > 0 ? (
              <View style={styles.chipWrap}>
                {scheduledMuscles.map(m => (
                  <View key={m} style={styles.muscleChip}>
                    <Text style={styles.muscleChipText}>{m}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {isNewUser && !draft ? (
              <PressableScale
                onPress={() => onNavigate('routines', { segment: 'programs' })}
                style={styles.linkBtn}
                accessibilityRole="button"
                accessibilityLabel="Follow a program"
                testID="dashboard-follow-program"
              >
                <Text style={styles.linkText}>or follow a program</Text>
              </PressableScale>
            ) : null}

            {!draft && scheduledDay ? (
              <View style={styles.planActions}>
                <PressableScale
                  onPress={handleSkipToday}
                  style={styles.ghostBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Skip today's workout"
                  testID="skip-today-btn"
                >
                  <Text style={styles.ghostText}>Skip today</Text>
                </PressableScale>
                {tomorrowDay ? (
                  <PressableScale
                    onPress={() => start({ kind: 'todayPlan', day: tomorrowDay })}
                    style={styles.ghostBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Do tomorrow's workout today"
                    testID="do-tomorrow-btn"
                  >
                    <Text style={styles.linkText}>Do tomorrow’s</Text>
                  </PressableScale>
                ) : null}
              </View>
            ) : null}

            {!draft && !scheduledDay && activeProgram ? (
              <PressableScale
                onPress={() => setStartSheetOpen(true)}
                style={styles.outlineBtn}
                accessibilityRole="button"
                accessibilityLabel="Train anyway"
                testID="dashboard-train-anyway"
              >
                <Text style={styles.outlineText}>Train anyway</Text>
              </PressableScale>
            ) : null}
          </View>

          {/* 2. This week */}
          <View style={styles.card} testID="dashboard-week">
            <TrainingWeekStrip
              sessions={activeSessions}
              weightUnit={weightUnit}
              workoutsThisWeek={thisWeek.workouts}
              weeklyGoal={goal}
              streakWeeks={streakWeeks}
              onOpenSession={sessionId => onNavigate('sessionDetail', { sessionId })}
              onLogPast={dateStr => {
                setPastPreset(dateStr);
                setStartSheetOpen(true);
              }}
            />
          </View>

          {/* 3. Quick actions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.chipStrip}
          >
            {quickAction('Empty', 'add-outline', () =>
              draft ? expand() : start({ kind: 'empty' })
            )}
            {quickAction('Routines', 'layers-outline', () => onNavigate('routines'))}
            {quickAction('By muscle', 'body-outline', () => onNavigate('bodyMap'))}
            {quickAction('Log past', 'time-outline', () => {
              setPastPreset(undefined);
              setStartSheetOpen(true);
            })}
          </ScrollView>

          {/* 4. New user: programs + explore */}
          {isNewUser ? (
            <>
              <ProgramStarters
                programs={programs}
                customExercises={customExercises}
                onOpenProgram={program => onNavigate('programDetail', { program })}
                onSeeAll={() => onNavigate('routines', { segment: 'programs' })}
              />
              <ExploreExercises
                customExercises={customExercises}
                onOpenExercise={exerciseId => onNavigate('exerciseDetail', { exerciseId })}
                onSeeAll={() => onNavigate('library')}
              />
            </>
          ) : null}

          {/* 5. Muscle snapshot */}
          <PressableScale
            onPress={() => onNavigate('muscleHeatmap')}
            style={styles.card}
            size="large"
            accessibilityRole="button"
            accessibilityLabel={`Muscle snapshot, last 7 days. ${muscleSnapshot.trainedGroups} muscle groups active. Open full heatmap`}
            testID="dashboard-muscle-snapshot"
          >
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Muscle snapshot (7d)</Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
            <View style={styles.snapshotRow}>
              <View style={styles.miniBodyMaps}>
                <BodyMap
                  sex={settings.bodyMapSex}
                  side="front"
                  mode="heat"
                  heatTiers={muscleSnapshot.heatTiers}
                  height={112}
                />
                <BodyMap
                  sex={settings.bodyMapSex}
                  side="back"
                  mode="heat"
                  heatTiers={muscleSnapshot.heatTiers}
                  height={112}
                />
              </View>
              <View style={styles.snapshotText}>
                {muscleSnapshot.mostTrained ? (
                  <>
                    <View>
                      <Text style={styles.mutedSm}>Most trained</Text>
                      <Text style={styles.labelMd}>{muscleSnapshot.mostTrained}</Text>
                    </View>
                    <View>
                      <Text style={styles.mutedSm}>Needs focus</Text>
                      <Text style={styles.labelMd}>{muscleSnapshot.needsFocus ?? 'Balanced'}</Text>
                    </View>
                  </>
                ) : (
                  <Text style={styles.mutedBody}>Train to see your muscle balance</Text>
                )}
              </View>
            </View>
          </PressableScale>

          {/* 6. Recent workouts */}
          {hasHistory ? (
            <View style={styles.card} testID="dashboard-recent">
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Recent workouts</Text>
                <PressableScale
                  onPress={() => onNavigate('history')}
                  style={styles.linkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="View all sessions"
                >
                  <Text style={styles.linkText}>See all</Text>
                </PressableScale>
              </View>
              <View style={styles.recentList}>
                {recentSessions.map(s => {
                  const meta = `${formatSessionDate(s.date)} · ${formatDurationMin(s.durationSec)} · ${formatVolume(s.totalVolumeKg, weightUnit)}`;
                  return (
                    <PressableScale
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
                        <Text style={styles.labelLg}>{s.name}</Text>
                        <Text style={styles.mutedSm}>{meta}</Text>
                      </View>
                      {s.prCount > 0 ? (
                        <View style={styles.prTag}>
                          <Text style={styles.prTagText}>{s.prCount} PR</Text>
                        </View>
                      ) : null}
                      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* 7. Strength highlight */}
          {strengthHighlight ? (
            <PressableScale
              onPress={() => onNavigate('progress')}
              style={[styles.card, styles.rowBetween]}
              size="large"
              accessibilityRole="button"
              accessibilityLabel={`Strength highlight: ${strengthHighlight.name}, estimated one rep max up ${kgToDisplay(strengthHighlight.deltaKg, weightUnit)} ${weightUnit}. Open progress`}
              testID="dashboard-strength-highlight"
            >
              <View style={styles.flex1}>
                <Text style={styles.mutedSm}>Strength highlight</Text>
                <Text style={styles.cardTitle}>
                  {strengthHighlight.name} e1RM {kgToDisplay(strengthHighlight.e1rmKg, weightUnit)}{' '}
                  {weightUnit}
                </Text>
                <Text style={styles.successText}>
                  ↑ {kgToDisplay(strengthHighlight.deltaKg, weightUnit)} {weightUnit} since your
                  last best
                </Text>
              </View>
              <Ionicons name="trending-up-outline" size={24} color={Colors.textSecondary} />
            </PressableScale>
          ) : null}

          {/* 8. Upcoming */}
          {upcoming.length > 0 ? (
            <View style={styles.card} testID="dashboard-upcoming">
              <Text style={styles.cardTitle}>Upcoming</Text>
              <View style={styles.upcomingList}>
                {upcoming.map((u, idx) => (
                  <View key={`${u.dateStr ?? idx}-${u.label}`} style={styles.rowBetween}>
                    <Text style={styles.bodyText} numberOfLines={1}>
                      {u.dateStr ? formatSessionDate(u.dateStr) : idx === 0 ? 'Next' : 'Then'} ·{' '}
                      {u.label}
                    </Text>
                    <Text style={styles.mutedSm}>{u.exerciseCount} exercises</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* 9. Gym tools */}
          <View style={styles.card} testID="dashboard-tools">
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Gym tools</Text>
              <PressableScale
                onPress={() => onNavigate('tools')}
                style={styles.linkBtn}
                accessibilityRole="button"
                accessibilityLabel="All tools"
              >
                <Text style={styles.linkText}>All tools</Text>
              </PressableScale>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.toolStrip}
            >
              {(
                [
                  ['Plates', 'disc-outline'],
                  ['Warm-up', 'flame-outline'],
                  ['1RM', 'calculator-outline'],
                  ['RPE', 'speedometer-outline'],
                ] as const
              ).map(([label, icon]) => (
                <PressableScale
                  key={label}
                  onPress={() => {
                    haptics.selection();
                    onNavigate('tools');
                  }}
                  style={styles.chip}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${label} calculator`}
                  testID={`dashboard-tool-${label}`}
                >
                  <Ionicons name={icon} size={18} color={Colors.textSecondary} />
                  <Text style={styles.chipText}>{label}</Text>
                </PressableScale>
              ))}
            </ScrollView>
          </View>

          {/* 10. Shortcut tiles */}
          <View style={styles.tileGrid}>
            {tiles.map(t => (
              <PressableScale
                key={t.label}
                onPress={() => onNavigate(t.route)}
                style={[styles.card, styles.tile]}
                size="large"
                accessibilityRole="button"
                accessibilityLabel={`${t.label}, ${t.sub}`}
                testID={`dashboard-tile-${t.route}`}
              >
                <Ionicons name={t.icon} size={20} color={Colors.trainingDark} />
                <Text style={styles.labelLg}>{t.label}</Text>
                <Text style={styles.mutedSm}>{t.sub}</Text>
              </PressableScale>
            ))}
          </View>
        </StaggerIn>
      </ScrollView>

      {skipUndo.toast ? (
        <UndoToast message="Today’s workout skipped" onUndo={handleUndoSkip} />
      ) : null}

      <StartWorkoutSheet
        visible={startSheetOpen}
        onClose={() => {
          setStartSheetOpen(false);
          setPastPreset(undefined);
        }}
        presetPastDate={pastPreset}
        onManageRoutines={() => onNavigate('routines')}
        onPickByMuscle={() => onNavigate('bodyMap')}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  stack: { gap: 14 },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  card: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    padding: 16,
    gap: 10,
  },
  heroCard: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 0.5,
    color: Colors.trainingDark,
  },
  heroTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  heroMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 56,
    minWidth: 104,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
  },
  startText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.onPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muscleChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
  },
  muscleChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  planActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ghostBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  ghostText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  outlineBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.card,
  },
  outlineText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.trainingDark },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
  cardTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  chipStrip: { paddingHorizontal: 16, gap: 8 },
  toolStrip: { gap: 8, paddingTop: 2, paddingRight: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipText: { fontFamily: Fonts.urbanist.medium, fontSize: 16, color: Colors.textPrimary },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  snapshotRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  miniBodyMaps: { width: 130, flexDirection: 'row', alignItems: 'center', gap: 6 },
  snapshotText: { flex: 1, gap: 12 },
  mutedSm: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  mutedBody: { fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.textSecondary },
  labelMd: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
  labelLg: { fontFamily: Fonts.urbanist.semiBold, fontSize: 16, color: Colors.textPrimary },
  bodyText: { flex: 1, fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.textPrimary },
  successText: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.successDark },
  recentList: { gap: 4 },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingVertical: 4,
  },
  prTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: Colors.warningLight,
  },
  prTagText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.warningDark },
  upcomingList: { gap: 8 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 96, padding: 14, gap: 4 },
});
