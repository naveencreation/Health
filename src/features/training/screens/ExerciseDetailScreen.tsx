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
import { NumberRoll, PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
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
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { ExerciseArt } from '../components/ExerciseArt';
import { BodyMap } from '../components/BodyMap';
import { OverflowAction, OverflowMenu } from '../components/OverflowMenu';
import { formatSessionDate } from '../services/trainingFormat';
import { useTraining } from '../hooks/useTraining';
import {
  ExerciseDefinition,
  PersistedPrRecord,
  PrRecordKind,
  WorkoutSet,
} from '../types/training.types';

/** Past sessions listed before "Show all". */
const HISTORY_PREVIEW = 20;
const NOTE_SAVE_MS = 600;

const MUSCLE_LABELS = new Map(MUSCLE_METADATA.map(m => [m.id, m.label]));

const PR_KIND_LABELS: Record<PrRecordKind, string> = {
  weight: 'Weight PR',
  e1rm: 'e1RM PR',
  volume: 'Volume PR',
  rep_ladder: 'Rep Ladder PR',
  bw_reps: 'BW Reps PR',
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

  const [tab, setTab] = useState<'overview' | 'history' | 'records'>('overview');
  const [routineSheetOpen, setRoutineSheetOpen] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const exercise = useMemo(
    () => getCatalogExerciseById(exerciseId, customExercises),
    [exerciseId, customExercises]
  );

  const activeRoutines = useMemo(
    () => (routines ?? []).filter(r => !r.deleted && !r.archived),
    [routines]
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
    if (id) setOverrideRef.current(id, { note: noteValueRef.current });
    setNoteDraft(null);
  }, []);

  const handleNoteChange = (txt: string) => {
    setNoteDraft(txt);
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

  const matchingHistory = useMemo(() => {
    if (!exercise) return [];
    return sessions
      .filter(s => !s.deleted)
      .map(s => {
        const match = s.exercises.find(e => e.exerciseId === exercise.id);
        return match ? { session: s, sets: match.sets.filter(st => st.done) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.sets.length > 0)
      .sort((a, b) =>
        a.session.date < b.session.date ? 1 : a.session.date > b.session.date ? -1 : 0
      );
  }, [exercise, sessions]);

  const records = useMemo(() => {
    if (!exercise) return null;
    let bestWeight = 0;
    let bestE1rm = 0;
    let bestVol = 0;
    let bestBwReps = 0;
    let usedFallbackBw = false;
    const repLadder: Record<string, number> = {};
    const persistedPrs: { date: string; pr: PersistedPrRecord }[] = [];

    const isBwOrAssisted =
      exercise.exerciseType === 'bodyweight_reps' || exercise.exerciseType === 'assisted';

    for (const item of matchingHistory) {
      const hasRecordedBw = item.session.bodyWeightKg != null && item.session.bodyWeightKg > 0;
      const effectiveBw = hasRecordedBw ? item.session.bodyWeightKg! : bodyWeightKg;
      if (!hasRecordedBw && isBwOrAssisted) {
        usedFallbackBw = true;
      }

      if (Array.isArray(item.session.prRecords)) {
        for (const pr of item.session.prRecords) {
          if (pr.exerciseId === exercise.id) {
            persistedPrs.push({ date: item.session.date, pr });
          }
        }
      }

      for (const s of item.sets) {
        if (s.kind === 'W') continue;
        const w = Math.max(0, Number(s.weightKg) || 0);
        const r = Math.floor(Number(s.reps) || 0);
        const vol = calculateSetVolumeKg(s, exercise.exerciseType, effectiveBw, exercise.bwFactor);
        if (vol > bestVol) bestVol = vol;

        if (exercise.exerciseType === 'bodyweight_reps' && w === 0 && r > bestBwReps) {
          bestBwReps = r;
        }

        if (
          exercise.exerciseType !== 'assisted' &&
          exercise.exerciseType !== 'duration' &&
          exercise.exerciseType !== 'distance_duration'
        ) {
          if (w > bestWeight) bestWeight = w;
          const e1 = calculateE1rm(w, r, s.rpe);
          if (e1 > bestE1rm) bestE1rm = e1;
          if (r > 0 && w > 0) {
            const weightKey = w.toFixed(2);
            repLadder[weightKey] = Math.max(r, repLadder[weightKey] ?? 0);
          }
        }
      }
    }
    return {
      bestWeight,
      bestE1rm,
      bestVol,
      bestBwReps,
      usedFallbackBw,
      repLadder,
      persistedPrs,
    };
  }, [bodyWeightKg, exercise, matchingHistory]);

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

  const isBwOrAssisted =
    exercise.exerciseType === 'bodyweight_reps' || exercise.exerciseType === 'assisted';

  const describeSet = (set: WorkoutSet) => {
    if (exercise.exerciseType === 'duration') return `${set.durationSec ?? 0} s`;
    if (exercise.exerciseType === 'distance_duration') {
      return `${set.distanceKm ?? 0} km · ${set.durationSec ?? 0} s`;
    }
    if (exercise.exerciseType === 'bodyweight_reps') {
      const added = Math.max(0, Number(set.weightKg) || 0);
      return added > 0 ? `+${fmtCompactW(added)} × ${set.reps ?? 0}` : `BW × ${set.reps ?? 0}`;
    }
    if (exercise.exerciseType === 'assisted') {
      const assist = Math.abs(Number(set.weightKg) || 0);
      return `−${fmtCompactW(assist)} assisted × ${set.reps ?? 0}`;
    }
    return `${set.weightKg != null ? fmtW(set.weightKg) : 'BW'} × ${set.reps ?? 0}`;
  };

  const bestSessionSet = (sets: WorkoutSet[], sessionBw?: number) => {
    const working = sets.filter(s => s.kind !== 'W');
    if (!working.length) return null;
    const effectiveBw = sessionBw != null && sessionBw > 0 ? sessionBw : bodyWeightKg;
    const score = (set: WorkoutSet) => {
      if (exercise.exerciseType === 'duration') return set.durationSec ?? 0;
      if (exercise.exerciseType === 'distance_duration') return set.distanceKm ?? 0;
      return calculateSetVolumeKg(set, exercise.exerciseType, effectiveBw, exercise.bwFactor);
    };
    return working.reduce((best, set) => (score(set) > score(best) ? set : best));
  };

  const formatPrSummary = (pr: PersistedPrRecord) => {
    if (pr.kind === 'bw_reps') return `BW × ${pr.reps} reps`;
    if (pr.kind === 'rep_ladder') return `${fmtCompactW(pr.weightKg)} × ${pr.reps} reps`;
    if (pr.kind === 'volume') return `${fmtW(pr.value)} vol`;
    return `${fmtW(pr.value)}`;
  };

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
      label: exercise.archived ? 'Restore exercise' : 'Archive exercise',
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

  const visibleHistory = showAllHistory
    ? matchingHistory
    : matchingHistory.slice(0, HISTORY_PREVIEW);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="exercise-detail-screen"
    >
      <SubScreenHeader
        title="Exercise"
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <ExerciseArt
            slug={exercise.slug}
            equipment={exercise.equipment}
            name={exercise.name}
            size={128}
            animated
          />
          <View style={styles.heroInfo}>
            <Text style={Typography.headlineSm}>{exercise.name}</Text>
            <View style={styles.chipsWrap}>
              <Chip
                label={MUSCLE_LABELS.get(exercise.primaryMuscle) ?? exercise.primaryMuscle}
                tone="training"
              />
              <Chip label={exercise.equipment} tone="muted" />
              <Chip label={exercise.level} tone="muted" />
            </View>
          </View>
        </View>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Overview', value: 'overview' },
            { label: 'History', value: 'history' },
            { label: 'Records', value: 'records' },
          ]}
        />

        {tab === 'overview' ? (
          <View style={styles.sectionStack}>
            <View style={styles.card}>
              <Text style={Typography.headlineSm}>Muscles worked</Text>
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
              <View style={styles.chipsWrap}>
                <Chip
                  label={`Primary: ${MUSCLE_LABELS.get(exercise.primaryMuscle) ?? exercise.primaryMuscle}`}
                  tone="trainingSolid"
                />
                {exercise.secondaryMuscles.map(sec => (
                  <Chip key={sec} label={MUSCLE_LABELS.get(sec) ?? sec} tone="training" />
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={Typography.headlineSm}>How to perform</Text>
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
            </View>

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex1}>
                  <Text style={Typography.headlineSm}>Rest duration</Text>
                  <Text style={[Typography.bodySm, styles.muted]}>Custom per-exercise default</Text>
                </View>
                <Stepper
                  value={resolvedRestSec}
                  step={15}
                  min={15}
                  max={600}
                  format={v => `${v} s`}
                  accessibilityLabel="Exercise rest duration"
                  onChange={next => setExerciseOverride(exercise.id, { restSec: next })}
                />
              </View>

              <Text style={[styles.stickyLabel, styles.mt14]}>Personal sticky note</Text>
              <TextInput
                value={noteValue}
                onChangeText={handleNoteChange}
                onBlur={flushNote}
                accessibilityLabel="Personal sticky note"
                placeholder="Seat pin hole, grip width, pause tempo..."
                placeholderTextColor={Colors.textMuted}
                style={styles.noteInput}
                multiline
              />
            </View>
          </View>
        ) : null}

        {tab === 'history' ? (
          matchingHistory.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No history yet"
              body="Log this exercise in a workout to see past sets here."
            />
          ) : (
            <View style={styles.sectionStack}>
              {visibleHistory.map(({ session, sets }) => {
                const bestSet = bestSessionSet(sets, session.bodyWeightKg);
                const hasRecordedBw = session.bodyWeightKg != null && session.bodyWeightKg > 0;
                return (
                  <View key={session.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={Typography.headlineSm}>{session.name}</Text>
                      <Text style={[Typography.bodySm, styles.muted]}>
                        {formatSessionDate(session.date)}
                      </Text>
                    </View>
                    {isBwOrAssisted ? (
                      <Text style={[Typography.bodySm, styles.muted]}>
                        {hasRecordedBw
                          ? `Logged @ ${fmtW(session.bodyWeightKg!)} BW`
                          : 'Past BW not recorded · best set ranked est. @ current BW'}
                      </Text>
                    ) : null}
                    <View style={styles.setSummaryWrap}>
                      {sets.map((s, idx) => (
                        <Text key={s.id} style={[Typography.bodyMd, styles.tnum]}>
                          Set {idx + 1}: {describeSet(s)}
                        </Text>
                      ))}
                      {bestSet ? (
                        <Text style={[Typography.labelBold, styles.tnum]}>
                          Best working set: {describeSet(bestSet)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
              {matchingHistory.length > HISTORY_PREVIEW && !showAllHistory ? (
                <Button
                  label={`Show all ${matchingHistory.length} sessions`}
                  variant="secondary"
                  onPress={() => setShowAllHistory(true)}
                  testID="detail-history-show-all"
                />
              ) : null}
            </View>
          )
        ) : null}

        {tab === 'records' ? (
          !records ||
          (records.bestWeight === 0 &&
            records.bestE1rm === 0 &&
            records.bestVol === 0 &&
            records.bestBwReps === 0) ? (
            <EmptyState
              icon="trophy-outline"
              title="No personal records yet"
              body="Log this exercise twice to build personal records and trend history."
            />
          ) : (
            <View style={styles.sectionStack}>
              {exercise.exerciseType === 'bodyweight_reps' && records.bestBwReps > 0 ? (
                <View style={styles.statTile}>
                  <Text style={[Typography.bodySm, styles.muted]}>Best pure BW reps</Text>
                  <NumberRoll
                    value={records.bestBwReps}
                    format={n => `${n} reps`}
                    style={[Typography.headlineMd, styles.tnum, styles.trainingText]}
                  />
                </View>
              ) : null}

              {records.bestWeight > 0 || records.bestE1rm > 0 ? (
                <View style={styles.tilesGrid}>
                  <View style={styles.statTile}>
                    <Text style={[Typography.bodySm, styles.muted]}>
                      {exercise.exerciseType === 'bodyweight_reps' ? 'Max added load' : 'Heaviest'}
                    </Text>
                    <NumberRoll
                      value={records.bestWeight}
                      format={fmtW}
                      style={[Typography.headlineMd, styles.tnum]}
                    />
                  </View>
                  <View style={styles.statTile}>
                    <Text style={[Typography.bodySm, styles.muted]}>Best e1RM</Text>
                    <NumberRoll
                      value={records.bestE1rm}
                      format={fmtW}
                      style={[Typography.headlineMd, styles.tnum, styles.trainingText]}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.statTile}>
                <Text style={[Typography.bodySm, styles.muted]}>
                  {records.usedFallbackBw
                    ? 'Best set volume (est. @ current BW)'
                    : 'Best set volume'}
                </Text>
                <NumberRoll
                  value={records.bestVol}
                  format={fmtW}
                  style={[Typography.headlineMd, styles.tnum]}
                />
              </View>

              {records.persistedPrs.length > 0 ? (
                <View style={styles.card}>
                  <Text style={Typography.headlineSm}>Personal record milestones</Text>
                  <View style={styles.ladderWrap}>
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
                </View>
              ) : null}

              {Object.keys(records.repLadder).length > 0 || onOpenProgressChart ? (
                <View style={styles.card}>
                  {Object.keys(records.repLadder).length > 0 ? (
                    <>
                      <Text style={Typography.headlineSm}>Best reps at each weight</Text>
                      <View style={styles.ladderWrap}>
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
                    <View style={styles.mt12}>
                      <Button
                        label="View e1RM trend chart"
                        variant="trainingTint"
                        size="sm"
                        icon="trending-up-outline"
                        onPress={() => onOpenProgressChart(exercise.id)}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          )
        ) : null}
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
    flexDirection: 'row',
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    alignItems: 'center',
  },
  heroInfo: { flex: 1, gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectionStack: { gap: 12 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  bodyMapRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 12,
  },
  stepsList: { gap: 10, marginTop: 10 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.trainingDark,
  },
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
  stickyLabel: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textPrimary },
  mt14: { marginTop: 14 },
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
  setSummaryWrap: { marginTop: 8, gap: 4 },
  tnum: { fontVariant: ['tabular-nums'] },
  trainingText: { color: Colors.trainingDark },
  tilesGrid: { flexDirection: 'row', gap: 10 },
  statTile: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 4,
  },
  ladderWrap: { marginTop: 10, gap: 6 },
  ladderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  footerBar: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
  },
  routineSheetList: {
    gap: 10,
    paddingBottom: 12,
  },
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
