import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';
import { BottomSheet } from '@/components/common/BottomSheet';
import {
  CountUp,
  LabelMorph,
  PressableScale,
  ProgressRing,
  StaggerIn,
  StreakFlame,
} from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useUndoToast } from '@/hooks/useUndoToast';
import { toDateString } from '@/utils/dateUtils';
import { WeightUnit } from '@/utils/units';
import { StartWorkoutSheet } from '../modals/StartWorkoutSheet';
import { BodyMap } from '../components/BodyMap';
import { TrainingWeekStrip } from '../components/TrainingWeekStrip';
import { UndoToast } from '../components/UndoToast';
import { ExploreExercises } from '../components/DashboardNewUserSections';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useLocalStore } from '../hooks/useLocalStore';
import { prefsStore } from '../services/trainingLocal';
import { useStartWorkout } from '../hooks/useStartWorkout';
import {
  computeMuscleStats,
  HeatmapIntensityTier,
  MUSCLE_METADATA,
} from '../services/muscleAnalytics';
import { resolveScheduledProgramDay, resolveTomorrowProgramDay } from '../services/schedule';
import {
  ActivityLevel,
  buildActivityGrid,
  buildFocusPool,
  computeWeekStats,
  doneExerciseIds,
  relativeDayLabel,
  suggestFocus,
} from '../services/sessionBuilder';
import {
  buildWeeklyWorkoutBuckets,
  computeWeeklyTrainingStreak,
} from '../services/trainingAnalytics';
import { formatVolume } from '../services/trainingFormat';
import {
  ActiveProgramState,
  ExerciseDefinition,
  MuscleId,
  TrainingHubRoute,
  TrainingProgram,
} from '../types/training.types';

export interface DashboardNavParams {
  sessionId?: string;
  program?: TrainingProgram;
  exerciseId?: string;
  routineId?: string;
  segment?: 'routines' | 'programs';
  /** Train flow: muscles that arrive selected. */
  muscles?: MuscleId[];
  trainKind?: 'focus' | 'cardio';
}

export interface TrainingDashboardScreenProps {
  onBack: () => void;
  onNavigate: (route: TrainingHubRoute, params?: DashboardNavParams) => void;
  hideHeader?: boolean;
}

type HeroKey = 'resume' | 'planned' | 'done' | 'rest' | 'focus' | 'first';

interface HeroModel {
  key: HeroKey;
  eyebrow: string;
  title: string;
  sub: string;
  button: string;
  /** Muted (raised) button for the secondary states. */
  muted: boolean;
  muscles: MuscleId[];
  showMenu: boolean;
}

const HEAT_FILL: Record<ActivityLevel, string> = {
  0: Colors.trainingHeat0,
  1: Colors.trainingBorder,
  2: Colors.trainingHeat2,
  3: Colors.trainingSecondary,
  4: Colors.training,
};

const labelOf = (id: MuscleId) => MUSCLE_METADATA.find(m => m.id === id)?.label ?? id;

/** "Chest, shoulders & triceps": plain muscle names, first three, sentence case. */
const muscleTitle = (muscles: MuscleId[]): string => {
  const names = muscles.slice(0, 3).map((m, i) => {
    const l = labelOf(m).toLowerCase();
    return i === 0 ? l.charAt(0).toUpperCase() + l.slice(1) : l;
  });
  if (names.length <= 1) return names[0] ?? 'Full body';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
};

const HOW_IT_WORKS: { title: string; body: string }[] = [
  { title: 'Pick a workout', body: 'Start the beginner plan or choose your own exercises.' },
  { title: 'Log every set', body: 'Enter weight and reps, then tick the set.' },
  { title: 'Rest, then repeat', body: 'A rest timer starts on its own after each set.' },
];

const BEGINNER_PROGRAM_ID = 'prog_fb_beg';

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
    settings,
    skipTodayProgramDay,
    activateProgram,
  } = useTraining();
  const { draft, expand } = useTrainingSession();
  const { start } = useStartWorkout();

  const localPrefs = useLocalStore(prefsStore);
  const [startSheetOpen, setStartSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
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
  const weekStats = useMemo(() => computeWeekStats(activeSessions), [activeSessions]);
  const activity = useMemo(() => buildActivityGrid(activeSessions, 12), [activeSessions]);

  const scheduledDay = useMemo(
    () => resolveScheduledProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );
  const tomorrowDay = useMemo(
    () => resolveTomorrowProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );

  const strengthSessionsToday = activeSessions.filter(s => s.date === todayStr);
  const trainedToday = strengthSessionsToday.length > 0;

  const focus = useMemo(() => suggestFocus(activeSessions), [activeSessions]);
  const done = useMemo(() => doneExerciseIds(activeSessions), [activeSessions]);
  const allExercises = useMemo(
    () => [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
    [customExercises]
  );

  const scheduledMuscles = useMemo<MuscleId[]>(() => {
    if (!scheduledDay) return [];
    const seen = new Set<MuscleId>();
    for (const exId of scheduledDay.exercises) {
      const ex = getCatalogExerciseById(exId, customExercises);
      if (ex) seen.add(ex.primaryMuscle);
    }
    return Array.from(seen);
  }, [customExercises, scheduledDay]);

  const focusPool = useMemo(
    () => buildFocusPool(allExercises, focus.muscles, done),
    [allExercises, done, focus.muscles]
  );
  const recommended = useMemo<ExerciseDefinition[]>(
    () => focusPool.filter(e => e.equipment !== 'Cardio').slice(0, 8),
    [focusPool]
  );

  const [referenceMs] = useState(() => Date.now());

  const muscleSnapshot = useMemo(() => {
    const lookup: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const ex of allExercises) {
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
    return {
      heatTiers,
      trainedGroups,
      mostTrained: most ? `${labelOf(most.id)} (${Math.round(most.sets * 10) / 10} sets)` : null,
      needsFocus: most && least ? labelOf(least.id) : null,
    };
  }, [activeSessions, allExercises, referenceMs, settings.muscleSetTarget]);

  const routineTiles = useMemo(
    () =>
      routines
        .filter(r => !r.deleted && !r.archived)
        .sort((a, b) => (b.lastDoneAt ?? '').localeCompare(a.lastDoneAt ?? '')),
    [routines]
  );

  const handleSkipToday = () => {
    if (!activeProgram) return;
    setMenuOpen(false);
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
  const isNewUser = !hasHistory && !activeProgram && !draft;
  const experience = localPrefs.data.experience;
  const beginnerProgram = useMemo(() => {
    const byName = (n: string) => programs.find(pr => pr.name === n);
    const beginner =
      programs.find(pr => pr.id === BEGINNER_PROGRAM_ID) ?? byName('Full Body Beginner');
    if (experience === 'new') return beginner;
    if (experience === 'some') {
      return byName('Upper / Lower') ?? byName('Push · Pull · Legs') ?? beginner;
    }
    return undefined;
  }, [programs, experience]);
  const beginnerDay = beginnerProgram?.days[0];
  const forBeginners = beginnerProgram?.name === 'Full Body Beginner' && experience === 'new';
  const showFirstWorkout = isNewUser && !!beginnerProgram && !!beginnerDay;
  const showGenericFirst = isNewUser && !showFirstWorkout && !draft;
  const programName = activeProgram
    ? programs.find(pr => pr.id === activeProgram.programId)?.name
    : undefined;

  // The hero's five states (plus a live workout), in priority order
  const hero = useMemo<HeroModel>(() => {
    if (draft) {
      return {
        key: 'resume',
        eyebrow: 'IN PROGRESS',
        title: draft.name,
        sub: 'Workout in progress',
        button: 'Resume',
        muted: false,
        muscles: [],
        showMenu: false,
      };
    }
    if (trainedToday) {
      const last = strengthSessionsToday[strengthSessionsToday.length - 1];
      return {
        key: 'done',
        eyebrow: "TODAY'S ROUTINE",
        title: last.name,
        sub: 'Done for today · nice work',
        button: 'Train again',
        muted: true,
        muscles: [],
        showMenu: false,
      };
    }
    if (scheduledDay) {
      const n = scheduledDay.exercises.length;
      const week = programName && activeProgram ? ` · Week ${activeProgram.weekNumber ?? 1}` : '';
      return {
        key: 'planned',
        eyebrow: "TODAY'S ROUTINE",
        title: scheduledDay.label,
        sub: `${n} exercises · ~${Math.max(25, n * 10)} min${week}`,
        button: 'Start workout',
        muted: false,
        muscles: scheduledMuscles,
        showMenu: true,
      };
    }
    if (activeProgram) {
      return {
        key: 'rest',
        eyebrow: activeProgram.scheduleKind === 'rotation' ? 'ROTATION' : 'WEEKLY PLAN',
        title: 'Rest day',
        sub: tomorrowDay ? `Next: ${tomorrowDay.label}` : 'Recover and come back strong',
        button: 'Train anyway',
        muted: true,
        muscles: [],
        showMenu: false,
      };
    }
    if (focus.hasHistory) {
      const count = Math.min(6, focusPool.length);
      return {
        key: 'focus',
        eyebrow: 'SUGGESTED FOR TODAY',
        title: muscleTitle(focus.muscles),
        sub: `${count} exercises · ~${Math.max(25, count * 10)} min`,
        button: 'Start workout',
        muted: false,
        muscles: focus.muscles,
        showMenu: false,
      };
    }
    const firstCount = Math.min(6, focusPool.length);
    return {
      key: 'first',
      eyebrow: 'SUGGESTED FOR TODAY',
      title: muscleTitle(focus.muscles),
      sub: `${firstCount} exercises · ~${Math.max(25, firstCount * 10)} min`,
      button: 'Start workout',
      muted: false,
      muscles: focus.muscles,
      showMenu: false,
    };
  }, [
    activeProgram,
    draft,
    focus,
    focusPool.length,
    programName,
    scheduledDay,
    scheduledMuscles,
    strengthSessionsToday,
    tomorrowDay,
    trainedToday,
  ]);

  const startHero = () => {
    switch (hero.key) {
      case 'resume':
        expand();
        break;
      case 'planned':
        if (scheduledDay) start({ kind: 'todayPlan', day: scheduledDay });
        break;
      case 'done': {
        const last = strengthSessionsToday[strengthSessionsToday.length - 1];
        const routine = routines.find(r => r.id === last?.routineId && !r.deleted && !r.archived);
        if (scheduledDay) start({ kind: 'todayPlan', day: scheduledDay });
        else if (routine) start({ kind: 'routine', routine });
        else setStartSheetOpen(true);
        break;
      }
      case 'rest':
        setStartSheetOpen(true);
        break;
      case 'focus':
        onNavigate('trainFocus', { muscles: focus.muscles });
        break;
      case 'first':
        onNavigate('trainFocus');
        break;
    }
  };

  const heroLabel = hero.button;
  const heroA11y =
    hero.key === 'resume'
      ? `Resume ${hero.title}`
      : hero.key === 'planned'
        ? `Start ${hero.title}`
        : hero.key === 'done'
          ? 'Train again'
          : hero.key === 'rest'
            ? 'Train anyway'
            : 'Start workout';

  const heroMuscles = hero.muscles;
  const heroIcon: keyof typeof Ionicons.glyphMap = 'play';

  const tiles: {
    label: string;
    sub: string;
    icon: keyof typeof Ionicons.glyphMap;
    route: TrainingHubRoute;
  }[] = [
    {
      label: 'Exercises',
      sub: `${allExercises.length} exercises`,
      icon: 'library-outline',
      route: 'library',
    },
    {
      label: 'Plans',
      sub: `${routineTiles.length} routines · ${programs.length} plans`,
      icon: 'clipboard-outline',
      route: 'routines',
    },
    {
      label: 'History',
      sub: `${activeSessions.length} session${activeSessions.length === 1 ? '' : 's'}`,
      icon: 'calendar-outline',
      route: 'history',
    },
    {
      label: 'Tools',
      sub: 'Calculators and timers',
      icon: 'construct-outline',
      route: 'tools',
    },
  ];

  const startFirstWorkout = () => {
    if (beginnerProgram && beginnerDay) start({ kind: 'todayPlan', day: beginnerDay });
  };
  const firstCount = beginnerDay?.exercises.length ?? 0;

  const tileGrid = (
    <View style={styles.tileGrid}>
      <PressableScale
        onPress={() => onNavigate('progress')}
        style={[styles.card, styles.tile, styles.tileFull]}
        size="large"
        accessibilityRole="button"
        accessibilityLabel="Progress, Bodyweight, photos and PRs"
        testID="dashboard-tile-progress"
      >
        <Ionicons name="trending-up-outline" size={20} color={Colors.trainingDark} />
        <Text style={styles.labelLg}>Progress</Text>
        <Text style={styles.mutedSm}>Bodyweight, photos and PRs</Text>
      </PressableScale>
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
  );

  const menuRow = (
    label: string,
    sub: string,
    icon: keyof typeof Ionicons.glyphMap,
    onPress: () => void,
    testID: string
  ) => (
    <PressableScale
      key={testID}
      onPress={onPress}
      style={styles.menuRow}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={20} color={Colors.trainingDark} />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.labelLg}>{label}</Text>
        <Text style={styles.mutedSm}>{sub}</Text>
      </View>
    </PressableScale>
  );

  return (
    <View style={styles.container} testID="training-dashboard">
      {!hideHeader ? (
        <SubScreenHeader title="Training" onBack={onBack} backLabel="Back to Today" />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <View testID="dashboard-week">
          <TrainingWeekStrip
            bare
            hideDayLine={isNewUser}
            sessions={activeSessions}
            weightUnit={weightUnit}
            onOpenSession={sessionId => onNavigate('sessionDetail', { sessionId })}
            onLogPast={dateStr => {
              setPastPreset(dateStr);
              setStartSheetOpen(true);
            }}
          />
        </View>
        <StaggerIn style={styles.stack} testID="dashboard-stack">
          {/* 2. Hero */}
          {showFirstWorkout ? (
            <View style={styles.heroCard} testID="dashboard-hero" accessibilityLabel="firstWorkout">
              <View style={styles.heroEyebrowRow}>
                <Text style={styles.heroEyebrow}>YOUR FIRST WORKOUT</Text>
              </View>
              <Text style={styles.heroTitle} numberOfLines={2}>
                {beginnerProgram?.name}
              </Text>
              <Text style={styles.heroMeta}>
                {`${firstCount} exercises · ~${Math.max(25, firstCount * 10)} min${forBeginners ? ' · made for beginners' : ''}`}
              </Text>
              <View style={styles.heroButtons}>
                <PressableScale
                  onPress={startFirstWorkout}
                  style={styles.startBtn}
                  size="large"
                  haptic="medium"
                  accessibilityRole="button"
                  accessibilityLabel="Start first workout"
                  testID="dashboard-start-btn"
                >
                  <Ionicons name="play" size={18} color={Colors.onPrimary} />
                  <Text style={styles.startText}>Start first workout</Text>
                </PressableScale>
              </View>
              <PressableScale
                onPress={() => onNavigate('trainFocus')}
                style={styles.linkBtn}
                accessibilityRole="button"
                accessibilityLabel="Choose exercises yourself"
                testID="dashboard-choose-own"
              >
                <Text style={styles.linkText}>or choose exercises yourself</Text>
              </PressableScale>
            </View>
          ) : showGenericFirst ? (
            <View style={styles.heroCard} testID="dashboard-hero" accessibilityLabel="firstWorkout">
              <View style={styles.heroEyebrowRow}>
                <Text style={styles.heroEyebrow}>YOUR FIRST WORKOUT</Text>
              </View>
              <Text style={styles.heroTitle} numberOfLines={2}>
                Start training
              </Text>
              <Text style={styles.heroMeta}>Choose exercises or start an empty workout</Text>
              <View style={styles.heroButtons}>
                <PressableScale
                  onPress={() => onNavigate('trainFocus')}
                  style={styles.startBtn}
                  size="large"
                  haptic="medium"
                  accessibilityRole="button"
                  accessibilityLabel="Choose exercises"
                  testID="dashboard-start-btn"
                >
                  <Ionicons name="play" size={18} color={Colors.onPrimary} />
                  <Text style={styles.startText}>Choose exercises</Text>
                </PressableScale>
              </View>
              <PressableScale
                onPress={() => onNavigate('routines', { segment: 'programs' })}
                style={styles.linkBtn}
                accessibilityRole="button"
                accessibilityLabel="Follow a program"
                testID="dashboard-follow-program"
              >
                <Text style={styles.linkText}>or follow a program</Text>
              </PressableScale>
            </View>
          ) : (
            <View style={styles.heroCard} testID="dashboard-hero" accessibilityLabel={hero.key}>
              {heroMuscles.length > 0 ? (
                <View style={styles.heroFigure} pointerEvents="none" testID="dashboard-hero-figure">
                  <BodyMap
                    sex={settings.bodyMapSex}
                    side="front"
                    mode="highlight"
                    primaryMuscle={heroMuscles[0]}
                    secondaryMuscles={heroMuscles.slice(1)}
                    height={112}
                  />
                </View>
              ) : null}
              <View style={styles.heroEyebrowRow}>
                {hero.key === 'done' ? (
                  <View style={styles.checkBadge}>
                    <Ionicons name="checkmark" size={13} color={Colors.onPrimary} />
                  </View>
                ) : hero.key === 'rest' ? (
                  <Ionicons name="bed-outline" size={18} color={Colors.trainingDark} />
                ) : null}
                <Text style={styles.heroEyebrow}>{hero.eyebrow}</Text>
              </View>
              <Text
                style={[styles.heroTitle, heroMuscles.length > 0 && styles.heroTitlePad]}
                numberOfLines={2}
              >
                {hero.title}
              </Text>
              <Text style={styles.heroMeta}>{hero.sub}</Text>
              <View style={styles.heroButtons}>
                <PressableScale
                  onPress={startHero}
                  style={[styles.startBtn, hero.muted && styles.startBtnMuted]}
                  size="large"
                  haptic="medium"
                  accessibilityRole="button"
                  accessibilityLabel={heroA11y}
                  testID="dashboard-start-btn"
                >
                  <Ionicons
                    name={heroIcon}
                    size={18}
                    color={hero.muted ? Colors.textPrimary : Colors.onPrimary}
                  />
                  <LabelMorph
                    label={heroLabel}
                    style={[styles.startText, hero.muted && styles.startTextMuted]}
                    testID="dashboard-start-label"
                  />
                </PressableScale>
                {hero.showMenu ? (
                  <PressableScale
                    onPress={() => setMenuOpen(true)}
                    style={styles.roundBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Today's plan menu"
                    testID="dashboard-plan-menu"
                  >
                    <Ionicons name="ellipsis-horizontal" size={22} color={Colors.textPrimary} />
                  </PressableScale>
                ) : null}
              </View>
            </View>
          )}

          {isNewUser ? null : (
            <>
              {/* 4. This week */}
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>This week</Text>
                <PressableScale
                  onPress={() => onNavigate('progress')}
                  style={styles.streakPill}
                  accessibilityRole="button"
                  accessibilityLabel={`${streakWeeks} week streak. Open progress`}
                  testID="dashboard-streak"
                >
                  <StreakFlame streak={streakWeeks} size={18} color={Colors.trainingDark} />
                  <Text style={styles.streakUnit}>wk</Text>
                </PressableScale>
              </View>
              <View style={[styles.card, styles.statsCard]} testID="dashboard-week-stats">
                <View style={styles.stat}>
                  <Text style={styles.statKey}>LIFTED</Text>
                  <Text style={styles.statVal} testID="dashboard-stat-volume">
                    {weekStats.volumeKg > 0 ? formatVolume(weekStats.volumeKg, weightUnit) : '0'}
                  </Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statKey}>SETS</Text>
                  <CountUp
                    to={weekStats.sets}
                    style={styles.statVal}
                    testID="dashboard-stat-sets"
                  />
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statKey}>RECORDS</Text>
                  <CountUp to={weekStats.prs} style={styles.statVal} testID="dashboard-stat-prs" />
                </View>
                <View
                  style={styles.ringWrap}
                  accessible
                  accessibilityLabel={`Weekly goal: ${thisWeek.workouts} of ${goal} workouts`}
                >
                  <ProgressRing
                    progress={Math.min(1, thisWeek.workouts / goal)}
                    size={48}
                    strokeWidth={5}
                    testID="week-goal-ring"
                  />
                  <Text style={styles.ringLabel}>
                    {thisWeek.workouts}/{goal} workouts
                  </Text>
                </View>
              </View>
            </>
          )}

          {isNewUser ? (
            <View style={styles.card} testID="dashboard-how-it-works">
              <Text style={styles.cardTitle}>How it works</Text>
              {HOW_IT_WORKS.map((row, i) => (
                <View key={row.title} style={styles.howRow}>
                  <View style={styles.howNum}>
                    <Text style={styles.howNumText}>{i + 1}</Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.labelLg}>{row.title}</Text>
                    <Text style={styles.mutedSm}>{row.body}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {tileGrid}

          {/* 5. Routines */}
          {routineTiles.length > 0 ? (
            <View style={styles.section} testID="dashboard-routines">
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Routines</Text>
                <PressableScale
                  onPress={() => onNavigate('routines')}
                  style={styles.linkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="See all routines"
                >
                  <Text style={styles.linkText}>See all</Text>
                </PressableScale>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.bleed}
                contentContainerStyle={styles.tileStrip}
              >
                {routineTiles.map(r => {
                  const last = r.lastDoneAt ? relativeDayLabel(r.lastDoneAt) : '';
                  return (
                    <PressableScale
                      key={r.id}
                      onPress={() => {
                        haptics.selection();
                        onNavigate('routineEditor', { routineId: r.id });
                      }}
                      style={styles.folderTile}
                      size="large"
                      accessibilityRole="button"
                      accessibilityLabel={`${r.name}, ${r.exercises.length} exercises. Open routine`}
                      testID={`dashboard-routine-${r.id}`}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={styles.labelLg} numberOfLines={1}>
                          {r.name}
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                      </View>
                      <Text style={styles.mutedSm} numberOfLines={1}>
                        {r.exercises.length} exercises{last ? ` · ${last}` : ''}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {isNewUser ? null : (
            <>
              {/* 7. Activity */}
              <View style={styles.section} testID="dashboard-activity">
                <Text style={styles.sectionTitle}>Activity</Text>
                <View
                  style={styles.card}
                  accessible
                  accessibilityLabel={`Last 12 weeks, ${activity.sessionCount} sessions`}
                >
                  <View style={styles.heatGrid}>
                    {activity.columns.map((col, ci) => (
                      <View key={ci} style={styles.heatCol}>
                        {col.map(cell => (
                          <View
                            key={cell.date}
                            style={[
                              styles.heatCell,
                              { backgroundColor: HEAT_FILL[cell.level] },
                              cell.future && styles.heatFuture,
                            ]}
                          />
                        ))}
                      </View>
                    ))}
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.mutedSm}>Last 12 weeks</Text>
                    <Text style={styles.mutedSm}>{activity.sessionCount} sessions</Text>
                  </View>
                </View>
              </View>

              {/* 8. Muscle snapshot */}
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
                          <Text style={styles.labelMd}>
                            {muscleSnapshot.needsFocus ?? 'Balanced'}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <Text style={styles.mutedBody}>Train to see your muscle balance</Text>
                    )}
                  </View>
                </View>
              </PressableScale>

              {/* 9. Recommended */}
              <ExploreExercises
                customExercises={customExercises}
                exercises={recommended.length === 0 ? undefined : recommended}
                title={recommended.length === 0 ? 'Explore exercises' : 'Recommended'}
                onOpenExercise={exerciseId => onNavigate('exerciseDetail', { exerciseId })}
                onSeeAll={() => onNavigate('library')}
              />
            </>
          )}
        </StaggerIn>
      </ScrollView>

      {skipUndo.toast ? (
        <UndoToast message="Today’s workout skipped" onUndo={handleUndoSkip} />
      ) : null}

      <BottomSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={scheduledDay?.label ?? 'Today’s plan'}
        testID="dashboard-plan-sheet"
      >
        <View style={styles.menuStack}>
          {menuRow(
            'Skip today',
            'Your plan moves on. You can undo it.',
            'play-skip-forward-outline',
            handleSkipToday,
            'skip-today-btn'
          )}
          {tomorrowDay
            ? menuRow(
                'Do tomorrow’s workout today',
                tomorrowDay.label,
                'swap-horizontal',
                () => {
                  setMenuOpen(false);
                  start({ kind: 'todayPlan', day: tomorrowDay });
                },
                'do-tomorrow-btn'
              )
            : null}
          {scheduledDay?.routineId
            ? menuRow(
                'Edit',
                'Change exercises, sets and notes',
                'create-outline',
                () => {
                  setMenuOpen(false);
                  onNavigate('routineEditor', { routineId: scheduledDay.routineId });
                },
                'edit-routine-btn'
              )
            : null}
          {menuRow(
            'Weekly plan',
            'See which routine lands on which day',
            'calendar-outline',
            () => {
              setMenuOpen(false);
              onNavigate('routines');
            },
            'weekly-plan-btn'
          )}
        </View>
      </BottomSheet>

      <StartWorkoutSheet
        visible={startSheetOpen}
        onClose={() => {
          setStartSheetOpen(false);
          setPastPreset(undefined);
        }}
        presetPastDate={pastPreset}
        onManageRoutines={() => onNavigate('routines')}
        onPickByMuscle={() => onNavigate('trainFocus')}
        onPickExercises={() => onNavigate('trainBuild', { muscles: [], trainKind: 'focus' })}
      />
    </View>
  );
};

const CELL = 14;

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingTop: 4, paddingBottom: 120, gap: 14 },
  stack: { gap: 14, paddingHorizontal: 16 },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  section: { gap: 4 },
  card: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    padding: 16,
    gap: 10,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  streakUnit: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.trainingDark },
  heroCard: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.trainingBorder,
    padding: 16,
    gap: 4,
    overflow: 'hidden',
  },
  heroFigure: { position: 'absolute', right: 12, top: 12, opacity: 0.85 },
  heroEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  checkBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.successDark,
  },
  heroEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.trainingDark,
  },
  heroTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 28,
    lineHeight: 34,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  heroTitlePad: { paddingRight: 64 },
  heroMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    paddingRight: 64,
  },
  heroButtons: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  startBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
  },
  startBtnMuted: {
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  startText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    letterSpacing: 0.5,
    color: Colors.onPrimary,
  },
  startTextMuted: { color: Colors.textPrimary },
  roundBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
  sectionTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textSecondary },
  cardTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  statsCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stat: { flex: 1, gap: 2 },
  statKey: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  statVal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  ringWrap: { alignItems: 'center', gap: 4 },
  ringLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 11, color: Colors.textSecondary },
  tileStrip: { paddingHorizontal: 16, gap: 10 },
  folderTile: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.trainingBorder,
    width: 168,
    minHeight: 76,
    padding: 12,
    gap: 6,
  },
  heatGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  heatCol: { gap: 4 },
  heatCell: { width: CELL, height: CELL, borderRadius: 4, borderCurve: 'continuous' },
  heatFuture: { opacity: 0.4 },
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
  labelLg: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  menuStack: { gap: 8 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.trainingLight,
  },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  howNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.trainingLight,
  },
  howNumText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.trainingDark },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tileFull: { flexBasis: '100%' },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 96, padding: 14, gap: 4 },
});
