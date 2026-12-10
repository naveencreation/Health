import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NumberRoll, PressableScale, StaggerIn } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Stepper } from '@/components/common/Stepper';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import {
  calculateE1rm,
  calculateSetVolumeKg,
  resolveDefaultRestSec,
} from '@/services/domain/trainingMath';
import { kgToDisplay } from '@/utils/units';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { applyExerciseVisibility } from '../services/exerciseSearch';
import { suggestNextTarget } from '../services/progressionEngine';
import {
  buildExerciseSessionStats,
  ExerciseSessionStat,
  filterByRange,
  TREND_RANGES,
  TrendRange,
} from '../services/exerciseSessionStats';
import { ExerciseArt } from '../components/ExerciseArt';
import { BodyMap } from '../components/BodyMap';
import { OverflowAction, OverflowMenu } from '../components/OverflowMenu';
import { TrainingLineChart } from '../components/TrainingLineChart';
import {
  formatRestClock,
  formatSessionDate,
  formatTimedSet,
  formatVolume,
} from '../services/trainingFormat';
import { useTraining } from '../hooks/useTraining';
import {
  ExerciseDefinition,
  PersistedPrRecord,
  PrRecordKind,
  WorkoutSet,
} from '../types/training.types';

/** Sessions listed in the History section before "See all". */
const HISTORY_PREVIEW = 5;
/** Sessions listed in the history sheet before "+N more". */
const SHEET_PREVIEW = 6;
const SIMILAR_LIMIT = 4;
const NOTE_SAVE_MS = 600;

const MUSCLE_LABELS = new Map(MUSCLE_METADATA.map(m => [m.id, m.label]));

const PR_KIND_LABELS: Record<PrRecordKind, string> = {
  weight: 'Weight PR',
  e1rm: 'Est. 1RM PR',
  volume: 'Volume PR',
  rep_ladder: 'Rep Ladder PR',
  bw_reps: 'BW Reps PR',
};

const NEXT_REASONS: Record<string, string> = {
  increase_weight: 'you hit every rep',
  add_rep: 'one more rep than last time',
  rpe_hold: 'last session was close to max effort',
  deload_stall: 'progress has stalled',
  baseline: 'a starting point',
};

export interface ExerciseDetailScreenProps {
  exerciseId: string;
  hasLiveWorkout?: boolean;
  backLabel?: string;
  onBack: () => void;
  /** Starts a new workout that begins with this exercise (shown when no workout is live). */
  onStartWithExercise?: (exercise: ExerciseDefinition) => void;
  onAddToWorkout?: (exercise: ExerciseDefinition) => void;
  onAddToRoutine?: (exercise: ExerciseDefinition, routineId?: string) => void;
  onCreateRoutineWithExercise?: (exercise: ExerciseDefinition) => void;
  onOpenProgressChart?: (exerciseId: string) => void;
  onEditCustomExercise?: (exercise: ExerciseDefinition) => void;
}

interface FoldProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  testID?: string;
  children: React.ReactNode;
}

const Fold: React.FC<FoldProps> = ({ title, open, onToggle, testID, children }) => (
  <View style={styles.card}>
    <PressableScale
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded: open }}
      style={styles.foldHead}
      testID={testID}
    >
      <Text style={styles.foldTitle}>{title}</Text>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.textMuted} />
    </PressableScale>
    {open ? <View style={styles.foldBody}>{children}</View> : null}
  </View>
);

/** Examples that fit the equipment, so a push-up does not suggest a seat pin. */
function notePlaceholder(equipment: string): string {
  if (equipment === 'Machine' || equipment === 'Cable') return 'Seat height, grip, pin position...';
  if (equipment === 'Barbell' || equipment === 'Dumbbell' || equipment === 'Kettlebell') {
    return 'Grip width, stance, tempo...';
  }
  return 'Hand position, tempo, how it felt...';
}

export const ExerciseDetailScreen: React.FC<ExerciseDetailScreenProps> = ({
  exerciseId,
  hasLiveWorkout = false,
  backLabel = 'Back',
  onBack,
  onStartWithExercise,
  onAddToWorkout,
  onAddToRoutine,
  onCreateRoutineWithExercise,
  onOpenProgressChart,
  onEditCustomExercise,
}) => {
  const { userGoals } = useGoals();
  const {
    customExercises,
    routines,
    sessions,
    settings,
    exerciseOverrides,
    setExerciseOverride,
    saveCustomExercise,
  } = useTraining();

  // Tapping a Similar row swaps the shown exercise in place; Back still leaves the screen.
  const [swap, setSwap] = useState<{ base: string; id: string } | null>(null);
  const activeId = swap && swap.base === exerciseId ? swap.id : exerciseId;
  const [routineSheetOpen, setRoutineSheetOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRange, setHistoryRange] = useState<TrendRange>('90D');
  const [historyMore, setHistoryMore] = useState(false);
  // Instructions start open for an exercise the user has never logged
  const [howOpenOverride, setHowOpenOverride] = useState<boolean | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);
  const [musclesOpen, setMusclesOpen] = useState(false);
  const [similarOpen, setSimilarOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const exercise = useMemo(
    () => getCatalogExerciseById(activeId, customExercises),
    [activeId, customExercises]
  );

  const activeRoutines = useMemo(
    () => (routines ?? []).filter(r => !r.deleted && !r.archived),
    [routines]
  );
  const routineCount = useMemo(
    () =>
      exercise
        ? activeRoutines.filter(r => r.exercises.some(e => e.exerciseId === exercise.id)).length
        : 0,
    [activeRoutines, exercise]
  );

  const units: 'kg' | 'lbs' = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const fmtW = (kg: number) => `${kgToDisplay(kg, units).toFixed(1)} ${units}`;
  const fmtCompactW = (kg: number) => {
    const disp = kgToDisplay(kg, units);
    return `${Number.isInteger(disp) ? disp : disp.toFixed(1)} ${units}`;
  };
  const bodyWeightKg = resolveGoals(userGoals).currentWeightKg;

  const override = exercise ? exerciseOverrides[exercise.id] : undefined;
  const resolvedRestSec = exercise
    ? resolveDefaultRestSec({
        exerciseUserOverrideSec: override?.restSec,
        catalogDefaultRestSec: exercise.defaultRestSec,
        isCompound: exercise.isCompound,
        defaultRestCompoundSec: settings.defaultRestCompoundSec,
        defaultRestIsolationSec: settings.defaultRestIsolationSec,
      })
    : 120;

  const savedNote = override?.note ?? '';
  const noteValue = noteDraft ?? savedNote;
  const noteValueRef = useRef(noteValue);
  const exerciseIdRef = useRef(exercise?.id);
  const setOverrideRef = useRef(setExerciseOverride);
  useEffect(() => {
    noteValueRef.current = noteValue;
    exerciseIdRef.current = exercise?.id;
    setOverrideRef.current = setExerciseOverride;
  });

  const flushNote = useCallback(() => {
    if (noteTimer.current) {
      clearTimeout(noteTimer.current);
      noteTimer.current = null;
    }
    const id = exerciseIdRef.current;
    if (id) {
      setOverrideRef.current(id, { note: noteValueRef.current });
      setNoteSaved(true);
    }
    setNoteDraft(null);
  }, []);

  const handleNoteChange = (txt: string) => {
    setNoteDraft(txt);
    setNoteSaved(false);
    noteValueRef.current = txt;
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(flushNote, NOTE_SAVE_MS);
  };

  // Leaving the screen with an unsaved note still saves it
  useEffect(
    () => () => {
      if (noteTimer.current) {
        clearTimeout(noteTimer.current);
        noteTimer.current = null;
        const id = exerciseIdRef.current;
        if (id) setOverrideRef.current(id, { note: noteValueRef.current });
      }
    },
    []
  );

  /** Oldest first. */
  const stats = useMemo(
    () => (exercise ? buildExerciseSessionStats(exercise, sessions ?? [], bodyWeightKg) : []),
    [bodyWeightKg, exercise, sessions]
  );
  const historyDesc = useMemo(() => [...stats].reverse(), [stats]);
  const howOpen = howOpenOverride ?? stats.length === 0;

  const records = useMemo(() => {
    if (!exercise) return null;
    let bestWeight = 0;
    let bestE1rm = 0;
    let bestVol = 0;
    let bestBwReps = 0;
    let usedFallbackBw = false;
    let bestSet: { set: WorkoutSet; date: string; score: number } | null = null;
    const repLadder: Record<string, number> = {};
    const persistedPrs: { date: string; pr: PersistedPrRecord }[] = [];

    const isBwOrAssisted =
      exercise.exerciseType === 'bodyweight_reps' || exercise.exerciseType === 'assisted';
    const weighted =
      exercise.exerciseType !== 'assisted' &&
      exercise.exerciseType !== 'duration' &&
      exercise.exerciseType !== 'distance_duration';

    for (const stat of stats) {
      const effectiveBw = stat.bodyWeightKg ?? bodyWeightKg;
      if (stat.usedFallbackBw && isBwOrAssisted) usedFallbackBw = true;
      const session = sessions.find(s => s.id === stat.sessionId);
      if (session && Array.isArray(session.prRecords)) {
        for (const pr of session.prRecords) {
          if (pr.exerciseId === exercise.id) persistedPrs.push({ date: stat.date, pr });
        }
      }
      for (const s of stat.sets) {
        const w = Math.max(0, Number(s.weightKg) || 0);
        const r = Math.floor(Number(s.reps) || 0);
        const vol = calculateSetVolumeKg(s, exercise.exerciseType, effectiveBw, exercise.bwFactor);
        if (vol > bestVol) bestVol = vol;
        if (exercise.exerciseType === 'bodyweight_reps' && w === 0 && r > bestBwReps) {
          bestBwReps = r;
        }
        let score = 0;
        if (weighted) {
          if (w > bestWeight) bestWeight = w;
          const e1 = calculateE1rm(w, r, s.rpe);
          if (e1 > bestE1rm) bestE1rm = e1;
          if (r > 0 && w > 0) {
            const key = w.toFixed(2);
            repLadder[key] = Math.max(r, repLadder[key] ?? 0);
          }
          score = exercise.exerciseType === 'weight_reps' ? e1 : vol;
        } else if (exercise.exerciseType === 'duration') {
          score = s.durationSec ?? 0;
        } else if (exercise.exerciseType === 'distance_duration') {
          score = s.distanceKm ?? 0;
        } else {
          score = r;
        }
        if (score > (bestSet?.score ?? 0)) bestSet = { set: s, date: stat.date, score };
      }
    }
    // Best workout: the session with the largest total for this exercise
    const sessionTotal = (st: ExerciseSessionStat) => {
      if (exercise.exerciseType === 'duration') {
        return st.sets.reduce((a, s) => a + (s.durationSec ?? 0), 0);
      }
      if (exercise.exerciseType === 'distance_duration') {
        return st.sets.reduce((a, s) => a + (s.distanceKm ?? 0), 0);
      }
      return st.volumeKg;
    };
    let bestWorkout: { total: number; date: string } | null = null;
    for (const st of stats) {
      const total = sessionTotal(st);
      if (total > (bestWorkout?.total ?? 0)) bestWorkout = { total, date: st.date };
    }
    return {
      bestWeight,
      bestE1rm,
      bestVol,
      bestBwReps,
      usedFallbackBw,
      repLadder,
      persistedPrs,
      bestSet: bestSet as { set: WorkoutSet; date: string; score: number } | null,
      bestWorkout: bestWorkout as { total: number; date: string } | null,
    };
  }, [bodyWeightKg, exercise, sessions, stats]);

  const next = useMemo(() => {
    if (!exercise || exercise.exerciseType !== 'weight_reps' || stats.length === 0) return null;
    return suggestNextTarget({
      exerciseId: exercise.id,
      history: sessions,
      weightStepKg: settings.weightStepKg,
      weightUnit: units,
    });
  }, [exercise, sessions, settings.weightStepKg, stats.length, units]);

  const similar = useMemo(() => {
    if (!exercise) return [];
    return applyExerciseVisibility([...customExercises, ...getExerciseCatalog()], exerciseOverrides)
      .filter(
        e =>
          e.id !== exercise.id &&
          e.primaryMuscle === exercise.primaryMuscle &&
          !e.archived &&
          !e.deleted
      )
      .slice(0, SIMILAR_LIMIT);
  }, [customExercises, exercise, exerciseOverrides]);

  const rangeStats = useMemo(() => filterByRange(stats, historyRange), [historyRange, stats]);

  if (!exercise) {
    return (
      <View style={styles.root}>
        <SubScreenHeader title="Exercise" onBack={onBack} backLabel={backLabel} />
        <View style={styles.pad16}>
          <EmptyState title="Exercise not found" body="This exercise is no longer available." />
        </View>
      </View>
    );
  }

  const type = exercise.exerciseType;
  const isBwOrAssisted = type === 'bodyweight_reps' || type === 'assisted';
  const secondary = exercise.secondaryMuscles.map(m => MUSCLE_LABELS.get(m) ?? m).join(', ');

  const describeSet = (set: WorkoutSet) => {
    if (type === 'duration' || type === 'distance_duration') return formatTimedSet(set);
    if (type === 'bodyweight_reps') {
      const added = Math.max(0, Number(set.weightKg) || 0);
      return added > 0 ? `+${fmtCompactW(added)} × ${set.reps ?? 0}` : `BW × ${set.reps ?? 0}`;
    }
    if (type === 'assisted') {
      const assist = Math.abs(Number(set.weightKg) || 0);
      return `−${fmtCompactW(assist)} assisted × ${set.reps ?? 0}`;
    }
    return `${set.weightKg != null ? fmtW(set.weightKg) : 'BW'} × ${set.reps ?? 0}`;
  };

  const formatPrSummary = (pr: PersistedPrRecord) => {
    if (pr.kind === 'bw_reps') return `BW × ${pr.reps} reps`;
    if (pr.kind === 'rep_ladder') return `${fmtCompactW(pr.weightKg)} × ${pr.reps} reps`;
    if (pr.kind === 'volume') return `${fmtW(pr.value)} vol`;
    return `${fmtW(pr.value)}`;
  };

  const hasRecords =
    !!records &&
    (records.bestWeight > 0 ||
      records.bestE1rm > 0 ||
      records.bestVol > 0 ||
      records.bestBwReps > 0 ||
      records.bestSet !== null);

  // The headline number of the PERSONAL RECORD card, by exercise type
  const prHeadline = (() => {
    if (!records) return null;
    if (type === 'bodyweight_reps' && records.bestBwReps > 0) {
      return {
        value: records.bestBwReps,
        format: (n: number) => `${n} reps`,
        detail: 'Best pure BW reps',
      };
    }
    if (records.bestWeight > 0 && (type === 'weight_reps' || type === 'bodyweight_reps')) {
      return {
        value: records.bestWeight,
        format: fmtW,
        detail: `1RM est. ${fmtW(records.bestE1rm)}`,
      };
    }
    if (type === 'duration' && records.bestSet) {
      return {
        value: records.bestSet.score,
        format: (n: number) => `${n} s`,
        detail: 'Longest hold',
      };
    }
    if (type === 'distance_duration' && records.bestSet) {
      return {
        value: records.bestSet.score,
        format: (n: number) => `${n} km`,
        detail: 'Longest distance',
      };
    }
    if (records.bestSet) {
      return {
        value: records.bestSet.score,
        format: (n: number) => `${n} reps`,
        detail: 'Best set',
      };
    }
    return null;
  })();
  const relStrength =
    type === 'weight_reps' && records && records.bestE1rm > 0 && bodyWeightKg > 0
      ? Math.round((records.bestE1rm / bodyWeightKg) * 100) / 100
      : null;

  const canAddToRoutine = Boolean(onAddToRoutine || onCreateRoutineWithExercise);

  const menuActions: OverflowAction[] = [];
  if (canAddToRoutine) {
    menuActions.push({
      label: 'Add to routine',
      icon: 'clipboard-outline',
      onPress: () => setRoutineSheetOpen(true),
      testID: 'detail-menu-add-to-routine',
    });
  }
  if (exercise.isCustom) {
    if (onEditCustomExercise) {
      menuActions.push({
        label: 'Edit exercise',
        icon: 'create-outline',
        onPress: () => onEditCustomExercise(exercise),
        testID: 'detail-menu-edit',
      });
    }
    menuActions.push({
      label: exercise.archived ? 'Show exercise' : 'Hide exercise',
      icon: exercise.archived ? 'refresh-outline' : 'archive-outline',
      onPress: () => saveCustomExercise({ ...exercise, archived: !exercise.archived }),
      testID: 'detail-menu-archive',
    });
  } else {
    menuActions.push({
      label: override?.hidden ? 'Show exercise' : 'Hide exercise',
      icon: override?.hidden ? 'eye-outline' : 'eye-off-outline',
      onPress: () => setExerciseOverride(exercise.id, { hidden: !override?.hidden }),
      testID: 'detail-menu-hide',
    });
  }

  const rangeDesc = rangeStats.slice().reverse();
  const sheetRows = historyMore ? rangeDesc : rangeDesc.slice(0, SHEET_PREVIEW);
  const chartKind = type === 'weight_reps' ? 'e1rm' : 'reps';
  const chartPoints = rangeStats.map((s, i) => ({
    key: `${s.sessionId}_${i}`,
    label: formatSessionDate(s.date).replace(/ \d{4}$/, ''),
    value: chartKind === 'e1rm' ? kgToDisplay(s.bestE1rmKg, units) : s.bestReps,
  }));
  const hasChart = chartPoints.length >= 2 && chartPoints.some(p => p.value > 0);

  const bwNote = (stat: ExerciseSessionStat) =>
    stat.usedFallbackBw
      ? 'Past BW not recorded · est. @ current BW'
      : `Logged @ ${fmtW(stat.bodyWeightKg ?? bodyWeightKg)} BW`;

  const rightValue = (stat: ExerciseSessionStat) => {
    if (type === 'weight_reps') return fmtCompactW(stat.heaviestKg);
    if (type === 'duration') {
      return `${stat.sets.reduce((a, s) => a + (s.durationSec ?? 0), 0)} s`;
    }
    if (type === 'distance_duration') {
      return `${stat.sets.reduce((a, s) => a + (s.distanceKm ?? 0), 0)} km`;
    }
    return `${stat.totalReps} reps`;
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="exercise-detail-screen"
    >
      <SubScreenHeader
        title={exercise.name}
        onBack={onBack}
        backLabel={backLabel}
        right={
          <OverflowMenu
            label="Exercise options"
            title={exercise.name}
            actions={menuActions}
            testID="exercise-overflow-btn"
          />
        }
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <ExerciseArt
            slug={exercise.slug}
            equipment={exercise.equipment}
            name={exercise.name}
            size={176}
            animated
          />
        </View>

        <View style={styles.titleBlock}>
          <Text style={Typography.headlineMd} accessibilityRole="header">
            {exercise.name}
          </Text>
          {exercise.aliases.length > 0 ? (
            <Text style={styles.alias}>Also: {exercise.aliases.join(', ')}</Text>
          ) : null}
        </View>

        <View style={styles.metaTrio}>
          <View style={styles.metaCell}>
            <Text style={styles.eyebrow}>PRIMARY</Text>
            <Text style={styles.metaValue}>
              {MUSCLE_LABELS.get(exercise.primaryMuscle) ?? exercise.primaryMuscle}
            </Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.eyebrow}>SECONDARY</Text>
            <Text style={styles.metaValue}>{secondary || 'None'}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.eyebrow}>EQUIPMENT</Text>
            <Text style={styles.metaValue}>{exercise.equipment}</Text>
          </View>
        </View>

        {exercise.archived ? (
          <View style={[styles.card, styles.banner]} testID="detail-archived-banner">
            <Text style={[styles.flex1, styles.bannerText]}>
              Hidden. It stays out of lists and suggestions; your history is kept.
            </Text>
          </View>
        ) : null}

        <StaggerIn style={styles.sectionStack}>
          {canAddToRoutine ? (
            <PressableScale
              key="routine"
              onPress={() => setRoutineSheetOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Routines for this exercise"
              style={[styles.card, styles.rowCard]}
              testID="detail-add-to-routine-row"
            >
              <View style={styles.rowIcon}>
                <Ionicons name="albums-outline" size={20} color={Colors.training} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.rowTitle}>Routines</Text>
                <Text style={styles.rowSub}>
                  {routineCount > 0
                    ? `In ${routineCount} ${routineCount === 1 ? 'routine' : 'routines'}`
                    : 'Not in any routine yet'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </PressableScale>
          ) : null}

          {hasRecords && records && prHeadline ? (
            <PressableScale
              key="pr"
              onPress={() => setHistoryOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Personal record, open history"
              style={styles.card}
              testID="detail-pr-card"
            >
              <View style={styles.eyebrowRow}>
                <Ionicons name="trophy-outline" size={13} color={Colors.trainingDark} />
                <Text style={styles.eyebrow}>PERSONAL RECORD</Text>
              </View>
              <NumberRoll
                value={prHeadline.value}
                format={prHeadline.format}
                style={[Typography.headlineMd, styles.tnum, styles.trainingText]}
              />
              <Text style={styles.rowSub}>{prHeadline.detail}</Text>
              {relStrength != null ? (
                <Text style={styles.rowSub}>
                  Your estimated 1RM is {relStrength}× your body weight
                </Text>
              ) : null}
              <View style={styles.cells}>
                <View style={styles.cell}>
                  <Text style={styles.eyebrow}>BEST SET</Text>
                  <Text style={[styles.cellValue, styles.tnum]}>
                    {records.bestSet ? describeSet(records.bestSet.set) : '–'}
                  </Text>
                  <Text style={styles.rowSub}>
                    {records.bestSet ? formatSessionDate(records.bestSet.date) : ''}
                  </Text>
                </View>
                <View style={styles.cell}>
                  <Text style={styles.eyebrow}>BEST WORKOUT</Text>
                  <Text style={[styles.cellValue, styles.tnum]}>
                    {records.bestWorkout
                      ? type === 'duration'
                        ? `${records.bestWorkout.total} s`
                        : type === 'distance_duration'
                          ? `${records.bestWorkout.total} km`
                          : formatVolume(records.bestWorkout.total, units)
                      : '–'}
                  </Text>
                  <Text style={styles.rowSub}>
                    {records.bestWorkout ? formatSessionDate(records.bestWorkout.date) : ''}
                  </Text>
                </View>
              </View>
            </PressableScale>
          ) : null}

          {next ? (
            <View key="next" style={styles.card} testID="detail-next-card">
              <Text style={styles.eyebrow}>NEXT</Text>
              <View style={styles.nextLine}>
                <Ionicons
                  name={
                    next.reason === 'increase_weight'
                      ? 'arrow-up'
                      : next.isDeload
                        ? 'arrow-down'
                        : 'remove'
                  }
                  size={14}
                  color={next.isDeload ? Colors.warning : Colors.success}
                />
                <Text style={styles.nextText}>
                  {next.label}
                  <Text style={styles.rowSub}> · {NEXT_REASONS[next.reason] ?? ''}</Text>
                </Text>
              </View>
            </View>
          ) : null}

          <Fold
            key="how"
            title="How to"
            open={howOpen}
            onToggle={() => setHowOpenOverride(!howOpen)}
          >
            {exercise.steps.length === 0 ? (
              <Text style={styles.rowSub}>No steps yet.</Text>
            ) : (
              <View style={styles.stepsList}>
                {exercise.steps.map((step, idx) => (
                  <View key={idx} style={styles.stepRow}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{idx + 1}</Text>
                    </View>
                    <Text style={[Typography.bodyMd, styles.stepText]}>{step}</Text>
                  </View>
                ))}
              </View>
            )}
            {exercise.cues.length > 0 ? (
              <View style={styles.cuesBox}>
                <Text style={styles.cuesTitle}>Form cues</Text>
                {exercise.cues.map((cue, idx) => (
                  <Text key={idx} style={[Typography.bodySm, styles.muted]}>
                    • {cue}
                  </Text>
                ))}
              </View>
            ) : null}
          </Fold>

          <Fold
            key="muscles"
            title="Muscles worked"
            open={musclesOpen}
            onToggle={() => setMusclesOpen(v => !v)}
          >
            <View style={styles.bodyMapRow}>
              <BodyMap
                sex={settings.bodyMapSex}
                side="front"
                mode="highlight"
                primaryMuscle={exercise.primaryMuscle}
                secondaryMuscles={exercise.secondaryMuscles}
                height={144}
              />
              <BodyMap
                sex={settings.bodyMapSex}
                side="back"
                mode="highlight"
                primaryMuscle={exercise.primaryMuscle}
                secondaryMuscles={exercise.secondaryMuscles}
                height={144}
              />
            </View>
          </Fold>

          <View key="history" style={styles.historyBlock}>
            <View style={styles.sectionHead}>
              <Text style={styles.eyebrow}>HISTORY</Text>
              {historyDesc.length > 0 ? (
                <PressableScale
                  onPress={() => setHistoryOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="See all history"
                  style={styles.pillLink}
                  testID="detail-history-see-all"
                >
                  <Text style={styles.pillLinkText}>See all</Text>
                </PressableScale>
              ) : null}
            </View>
            {historyDesc.length === 0 ? (
              <View style={styles.card}>
                <Text style={[styles.rowSub, styles.center]}>
                  No sessions logged yet. Train this exercise to build history.
                </Text>
              </View>
            ) : (
              <View style={[styles.card, styles.listCard]}>
                {historyDesc.slice(0, HISTORY_PREVIEW).map(stat => (
                  <View key={stat.sessionId} style={styles.histRow}>
                    <Text style={styles.histDate}>{formatSessionDate(stat.date)}</Text>
                    <View style={styles.flex1}>
                      <Text style={styles.rowTitle}>
                        {stat.sets.length} {stat.sets.length === 1 ? 'set' : 'sets'}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        Best set: {stat.bestSet ? describeSet(stat.bestSet) : '–'}
                      </Text>
                      {isBwOrAssisted ? (
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {bwNote(stat)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.cellValue, styles.tnum]}>{rightValue(stat)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View key="notes" style={styles.card}>
            <Text style={styles.stickyLabel}>Notes</Text>
            <TextInput
              value={noteValue}
              onChangeText={handleNoteChange}
              onBlur={flushNote}
              accessibilityLabel="Personal sticky note"
              placeholder={notePlaceholder(exercise.equipment)}
              placeholderTextColor={Colors.textMuted}
              style={styles.noteInput}
              multiline
            />
            {noteSaved ? (
              <Text style={styles.rowSub} accessibilityLiveRegion="polite">
                Saved
              </Text>
            ) : null}
          </View>

          <View key="settings" style={styles.card}>
            <Text style={styles.stickyLabel}>Settings for this exercise</Text>
            <View style={[styles.rowBetween, styles.mt12]}>
              <View style={styles.flex1}>
                <Text style={styles.rowTitle}>Rest timer</Text>
                <Text style={styles.rowSub}>Starts after each set</Text>
              </View>
              <Stepper
                value={resolvedRestSec}
                step={15}
                min={15}
                max={600}
                format={formatRestClock}
                accessibilityLabel="Exercise rest duration"
                onChange={nextSec => setExerciseOverride(exercise.id, { restSec: nextSec })}
              />
            </View>
          </View>

          {similar.length > 0 ? (
            <Fold
              key="similar"
              title="Similar"
              open={similarOpen}
              onToggle={() => setSimilarOpen(v => !v)}
            >
              {similar.map(item => (
                <PressableScale
                  key={item.id}
                  onPress={() => {
                    setSwap({ base: exerciseId, id: item.id });
                    setHistoryOpen(false);
                    scrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${item.equipment}`}
                  style={styles.simRow}
                  testID={`detail-similar-${item.id}`}
                >
                  <ExerciseArt
                    slug={item.slug}
                    equipment={item.equipment}
                    name={item.name}
                    size={44}
                  />
                  <View style={styles.flex1}>
                    <Text style={styles.rowTitle}>{item.name}</Text>
                    <Text style={styles.rowSub}>{item.equipment}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                </PressableScale>
              ))}
            </Fold>
          ) : null}
        </StaggerIn>
      </ScrollView>

      {hasLiveWorkout && onAddToWorkout ? (
        <View style={styles.footerBar}>
          <Button
            label="Add to workout"
            variant="training"
            fullWidth
            icon="add"
            onPress={() => onAddToWorkout(exercise)}
            testID="detail-add-to-workout"
          />
        </View>
      ) : !hasLiveWorkout && onStartWithExercise ? (
        <View style={styles.footerBar}>
          <Button
            label="Start with this exercise"
            variant="training"
            fullWidth
            icon="play"
            onPress={() => onStartWithExercise(exercise)}
            testID="detail-start-with-exercise"
          />
        </View>
      ) : null}

      <BottomSheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="History"
        testID="exercise-history-sheet"
      >
        <View style={styles.sheetStack}>
          <Text style={styles.rowSub}>{exercise.name}</Text>
          {stats.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No history yet"
              body="Log this exercise in a workout to see past sets here."
            />
          ) : (
            <>
              <SegmentedControl
                value={historyRange}
                onChange={v => {
                  setHistoryRange(v);
                  setHistoryMore(false);
                }}
                options={TREND_RANGES.map(r => ({ label: r, value: r }))}
              />
              <Text style={styles.eyebrow}>
                {chartKind === 'e1rm' ? 'ESTIMATED 1RM' : 'BEST REPS'}
              </Text>
              {hasChart ? (
                <TrainingLineChart
                  points={chartPoints}
                  selectedIndex={chartPoints.length - 1}
                  onSelect={() => undefined}
                  formatValue={v => String(Math.round(v * 10) / 10)}
                  accessibilityLabel={`${chartKind === 'e1rm' ? 'Estimated 1RM' : 'Best reps'} over time`}
                  testID="exercise-history-chart"
                />
              ) : (
                <Text style={styles.rowSub}>Log it a couple more times in this period.</Text>
              )}

              <Text style={styles.eyebrow}>SESSIONS · {rangeStats.length}</Text>
              <View style={[styles.card, styles.listCard]}>
                {sheetRows.map(stat => (
                  <View key={stat.sessionId} style={styles.histRow}>
                    <Text style={styles.histDate}>{formatSessionDate(stat.date)}</Text>
                    <View style={styles.flex1}>
                      <Text style={styles.rowTitle}>{stat.sessionName}</Text>
                      {stat.sets.map((s, idx) => (
                        <Text key={s.id} style={[styles.rowSub, styles.tnum]}>
                          Set {idx + 1}: {describeSet(s)}
                        </Text>
                      ))}
                      {isBwOrAssisted ? <Text style={styles.rowSub}>{bwNote(stat)}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
              {!historyMore && rangeStats.length > SHEET_PREVIEW ? (
                <PressableScale
                  onPress={() => setHistoryMore(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`${rangeStats.length - SHEET_PREVIEW} more sessions`}
                  style={styles.pillLink}
                  testID="detail-history-show-all"
                >
                  <Text style={styles.pillLinkText}>+{rangeStats.length - SHEET_PREVIEW} more</Text>
                </PressableScale>
              ) : null}

              {records && hasRecords ? (
                <>
                  <Text style={styles.eyebrow}>RECORDS</Text>
                  <View style={[styles.card, styles.listCard]}>
                    {type === 'bodyweight_reps' && records.bestBwReps > 0 ? (
                      <View style={styles.ladderRow}>
                        <Text style={[Typography.bodyMd, styles.muted]}>Best pure BW reps</Text>
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          {records.bestBwReps} reps
                        </Text>
                      </View>
                    ) : null}
                    {records.bestWeight > 0 ? (
                      <View style={styles.ladderRow}>
                        <Text style={[Typography.bodyMd, styles.muted]}>
                          {type === 'bodyweight_reps' ? 'Max added load' : 'Heaviest'}
                        </Text>
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          {fmtW(records.bestWeight)}
                        </Text>
                      </View>
                    ) : null}
                    {records.bestE1rm > 0 ? (
                      <View style={styles.ladderRow}>
                        <Text style={[Typography.bodyMd, styles.muted]}>Best est. 1RM</Text>
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          {fmtW(records.bestE1rm)}
                        </Text>
                      </View>
                    ) : null}
                    {records.bestVol > 0 ? (
                      <View style={styles.ladderRow}>
                        <Text style={[Typography.bodyMd, styles.muted]}>
                          {records.usedFallbackBw
                            ? 'Best set volume (est. @ current BW)'
                            : 'Best set volume'}
                        </Text>
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          {fmtW(records.bestVol)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </>
              ) : null}

              {records && records.persistedPrs.length > 0 ? (
                <>
                  <Text style={styles.eyebrow}>PERSONAL RECORD MILESTONES</Text>
                  <View style={[styles.card, styles.listCard]}>
                    {records.persistedPrs.map((entry, idx) => (
                      <View
                        key={`${entry.pr.setId}-${entry.pr.kind}-${idx}`}
                        style={styles.ladderRow}
                      >
                        <Text style={[Typography.bodyMd, styles.muted]}>
                          {PR_KIND_LABELS[entry.pr.kind]} · {formatSessionDate(entry.date)}
                        </Text>
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          {formatPrSummary(entry.pr)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              {records && Object.keys(records.repLadder).length > 0 ? (
                <>
                  <Text style={styles.eyebrow}>BEST REPS AT EACH WEIGHT</Text>
                  <View style={[styles.card, styles.listCard]}>
                    {Object.entries(records.repLadder)
                      .sort(([a], [b]) => Number(b) - Number(a))
                      .map(([weight, reps]) => (
                        <View key={weight} style={styles.ladderRow}>
                          <Text style={[Typography.bodyMd, styles.muted]}>
                            {fmtW(Number(weight))}
                          </Text>
                          <Text style={[Typography.labelBold, styles.tnum]}>{reps} reps</Text>
                        </View>
                      ))}
                  </View>
                </>
              ) : null}

              {onOpenProgressChart ? (
                <Button
                  label="Full view"
                  variant="trainingTint"
                  icon="trending-up-outline"
                  fullWidth
                  onPress={() => {
                    setHistoryOpen(false);
                    onOpenProgressChart(exercise.id);
                  }}
                  testID="detail-history-full-view"
                />
              ) : null}
            </>
          )}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={routineSheetOpen}
        onClose={() => setRoutineSheetOpen(false)}
        title="Add to routine"
        testID="add-to-routine-sheet"
      >
        <View style={styles.routineSheetList}>
          {activeRoutines.map(routine => (
            <PressableScale
              key={routine.id}
              onPress={() => {
                setRoutineSheetOpen(false);
                onAddToRoutine?.(exercise, routine.id);
              }}
              style={styles.routineOptionRow}
              testID={`add-to-routine-${routine.id}`}
            >
              <View style={styles.flex1}>
                <Text style={Typography.headlineSm}>Add to {routine.name}</Text>
                <Text style={[Typography.bodySm, styles.muted]}>
                  {routine.exercises.length} exercise{routine.exercises.length === 1 ? '' : 's'}
                </Text>
              </View>
              <Ionicons name="add-circle-outline" size={24} color={Colors.training} />
            </PressableScale>
          ))}
          <Button
            label="Create a new routine with this exercise"
            variant="training"
            fullWidth
            icon="add"
            onPress={() => {
              setRoutineSheetOpen(false);
              if (onCreateRoutineWithExercise) {
                onCreateRoutineWithExercise(exercise);
              } else {
                onAddToRoutine?.(exercise);
              }
            }}
            testID="create-routine-with-exercise-btn"
          />
        </View>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  pad16: { padding: 16 },
  scrollContent: { padding: 16, paddingBottom: 24, gap: 14 },
  heroCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    alignItems: 'center',
    elevation: 0,
  },
  titleBlock: { gap: 4 },
  alias: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  metaTrio: { flexDirection: 'row', gap: 10 },
  metaCell: { flex: 1, gap: 2 },
  metaValue: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionStack: { gap: 12 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 4,
    elevation: 0,
  },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bannerText: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  listCard: { paddingVertical: 4, paddingHorizontal: 12, gap: 0 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  rowTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  rowSub: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  center: { textAlign: 'center' },
  cells: { flexDirection: 'row', gap: 10, marginTop: 10 },
  cell: {
    flex: 1,
    gap: 2,
    backgroundColor: Colors.surfaceLow,
    borderRadius: ControlRadii.input,
    borderCurve: 'continuous',
    padding: 10,
  },
  cellValue: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  nextLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  nextText: { flex: 1, fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  foldHead: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  foldTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  foldBody: { marginTop: 6 },
  historyBlock: { gap: 8, marginTop: 4 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  pillLink: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pillLinkText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.training },
  histRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  histDate: {
    width: 76,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  sheetStack: { gap: 10, paddingBottom: 12 },
  simRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  bodyMapRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 8 },
  stepsList: { gap: 10, marginTop: 4 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    elevation: 0,
  },
  stepNumText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.trainingDark },
  stepText: { flex: 1, color: Colors.textPrimary },
  cuesBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 4,
  },
  cuesTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.trainingDark },
  muted: { color: Colors.textSecondary },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  flex1: { flex: 1 },
  stickyLabel: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  mt12: { marginTop: 12 },
  noteInput: {
    marginTop: 8,
    minHeight: 68,
    backgroundColor: Colors.surfaceLow,
    borderRadius: ControlRadii.input,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 12,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlignVertical: 'top',
  },
  tnum: { fontVariant: ['tabular-nums'] },
  trainingText: { color: Colors.trainingDark },
  ladderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  footerBar: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
  },
  routineSheetList: { gap: 10, paddingBottom: 12 },
  routineOptionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: ControlRadii.card,
    padding: 12,
  },
});
