import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { BottomSheet } from '@/components/common/BottomSheet';
import { haptics } from '@/utils/haptics';
import { WeightUnit } from '@/utils/units';
import { ExerciseArt } from './ExerciseArt';
import { PlateStrip } from './PlateStrip';
import { PressableScale } from '@/components/motion/PressableScale';
import { SetRow } from './SetRow';
import { KeypadField } from './NumericKeypadSheet';
import { ConfirmSheet } from './sheets/ConfirmSheet';
import { ExerciseActionsSheet } from './sheets/ExerciseActionsSheet';
import { buildPriorExerciseBaseline, detectSetPrs } from '../services/prDetector';
import {
  buildWorkingHistory,
  DEFAULT_PROGRESSION_RULE,
  ProgressionRule,
  suggestNextPlan,
} from '../services/progressionEngine';
import { formatLastLine, formatNextTarget } from '../services/lastNextFormat';
import {
  DISTANCE_STEP_KM,
  DURATION_STEP_SEC,
  fieldsFor,
  SetPatch,
  stepSetValue,
} from '../services/setEdit';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { calculateWarmupRamp } from '../services/warmupCalculator';
import {
  ExerciseDefinition,
  GymProfile,
  SessionExercise,
  WorkoutSession,
} from '../types/training.types';

const NOTE_DEBOUNCE_MS = 600;

export interface ExerciseSessionCardProps {
  exercise: SessionExercise;
  exerciseIndex: number;
  totalExercises: number;
  definition?: ExerciseDefinition;
  supersetBadge?: string;
  history: WorkoutSession[];
  bodyWeightKg: number;
  weightUnit: WeightUnit;
  weightStepKg: number;
  rpeMode: 'off' | 'rpe' | 'rir';
  progressionMode?: 'double' | 'linear';
  highlightedSetId?: string | null;
  activeGym?: GymProfile | null;
  savedNote?: string;
  canLinkSuperset: boolean;
  isSupersetLinkedWithNext: boolean;
  onSaveNote: (note: string) => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onSwap: () => void;
  onRemoveExercise: () => void;
  onOpenRestSheet: () => void;
  onToggleSuperset: () => void;
  onInsertWarmups: (warmups: { weightKg: number; reps: number }[]) => void;
  onCopyAllPrev: () => void;
  onAddSet: () => void;
  onRemoveWarmups: () => void;
  /** Apply the stepper edits (the edited set plus carried-over later sets). */
  onPatchSets: (patches: SetPatch[]) => void;
  /** Rest panel, rendered between the exercise art and the set table. */
  restSlot?: React.ReactNode;
  onApplyProgression: (weightKg: number, reps: number) => void;
  onOpenKeypad: (setId: string, field: KeypadField) => void;
  onOpenSetMenu: (setId: string) => void;
  /**
   * Swipe-to-delete a set; the parent runs the same delete + undo path as the set menu. The
   * exercise uid is captured here at swipe time, so switching exercise mid-animation is safe.
   * Return `false` when nothing was removed.
   */
  onDeleteSet?: (exUid: string, setId: string) => boolean | void;
  onPressPlates?: (weightKg: number) => void;
  /** y of the set row relative to the top of this card. */
  onSetRowLayout?: (setId: string, y: number) => void;
  onToggleDone: (setId: string) => void;
}

interface SetSlotProps {
  setId: string;
  onSetRowLayout?: (setId: string, y: number) => void;
  listYRef: React.MutableRefObject<number>;
  children: React.ReactNode;
}

/** Reports a set row's y without creating a new lambda per row on every render. */
const SetSlot = React.memo(function SetSlot({
  setId,
  onSetRowLayout,
  listYRef,
  children,
}: SetSlotProps) {
  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => onSetRowLayout?.(setId, listYRef.current + e.nativeEvent.layout.y),
    [listYRef, onSetRowLayout, setId]
  );
  return <View onLayout={onSetRowLayout ? handleLayout : undefined}>{children}</View>;
});

function ExerciseSessionCardImpl({
  exercise,
  exerciseIndex,
  totalExercises,
  definition,
  supersetBadge,
  history,
  bodyWeightKg,
  weightUnit,
  weightStepKg,
  rpeMode,
  progressionMode,
  highlightedSetId,
  activeGym,
  savedNote,
  canLinkSuperset,
  isSupersetLinkedWithNext,
  onSaveNote,
  onMoveLeft,
  onMoveRight,
  onSwap,
  onRemoveExercise,
  onOpenRestSheet,
  onToggleSuperset,
  onInsertWarmups,
  onCopyAllPrev,
  onAddSet,
  onRemoveWarmups,
  onPatchSets,
  restSlot,
  onApplyProgression,
  onOpenKeypad,
  onOpenSetMenu,
  onDeleteSet,
  onPressPlates,
  onSetRowLayout,
  onToggleDone,
}: ExerciseSessionCardProps) {
  const { fontScale } = useWindowDimensions();
  const exerciseUid = exercise.uid;
  const handleDeleteSet = useMemo(
    () => (onDeleteSet ? (setId: string) => onDeleteSet(exerciseUid, setId) : undefined),
    [onDeleteSet, exerciseUid]
  );
  const [showNoteInput, setShowNoteInput] = useState(Boolean(savedNote || exercise.notes));
  const [noteDraft, setNoteDraft] = useState(exercise.notes ?? savedNote ?? '');
  const [demoOpen, setDemoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const listYRef = useRef(0);

  // Exercise note: local state, saved on blur or after a pause in typing, not per keystroke.
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteDirty = useRef(false);
  const noteDraftRef = useRef(noteDraft);
  const onSaveNoteRef = useRef(onSaveNote);
  useEffect(() => {
    onSaveNoteRef.current = onSaveNote;
  });

  const flushNote = useCallback(() => {
    if (noteTimer.current) {
      clearTimeout(noteTimer.current);
      noteTimer.current = null;
    }
    if (noteDirty.current) {
      noteDirty.current = false;
      onSaveNoteRef.current(noteDraftRef.current);
    }
  }, []);

  useEffect(() => flushNote, [flushNote]);

  const handleNoteChange = useCallback(
    (val: string) => {
      setNoteDraft(val);
      noteDraftRef.current = val;
      noteDirty.current = true;
      if (noteTimer.current) clearTimeout(noteTimer.current);
      noteTimer.current = setTimeout(flushNote, NOTE_DEBOUNCE_MS);
    },
    [flushNote]
  );

  const baseline = useMemo(
    () =>
      buildPriorExerciseBaseline(
        exercise.exerciseId,
        history,
        exercise.exerciseType,
        bodyWeightKg,
        definition?.bwFactor ?? 0.65
      ),
    [bodyWeightKg, definition?.bwFactor, exercise.exerciseId, exercise.exerciseType, history]
  );

  const prBySetId = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const s of exercise.sets) {
      out[s.id] =
        detectSetPrs(
          exercise.exerciseId,
          exercise.name,
          s,
          baseline,
          exercise.exerciseType,
          bodyWeightKg,
          definition?.bwFactor ?? 0.65
        ).length > 0;
    }
    return out;
  }, [
    baseline,
    bodyWeightKg,
    definition?.bwFactor,
    exercise.exerciseId,
    exercise.exerciseType,
    exercise.name,
    exercise.sets,
  ]);

  // One medium haptic when a set becomes a PR (not for PRs already there on mount).
  const seenPrs = useRef<Set<string> | null>(null);
  useEffect(() => {
    const now = new Set(Object.keys(prBySetId).filter(id => prBySetId[id]));
    if (seenPrs.current) {
      for (const id of now) {
        if (!seenPrs.current.has(id)) {
          void haptics.impactMedium();
          break;
        }
      }
    }
    seenPrs.current = now;
  }, [prBySetId]);

  // LAST -> NEXT in plain words, from the pure engine.
  const lastNext = useMemo(() => {
    const hist = buildWorkingHistory(exercise.exerciseId, history);
    if (hist.length === 0) return null;
    const isTimedType =
      exercise.exerciseType === 'duration' || exercise.exerciseType === 'distance_duration';
    const rule: Partial<ProgressionRule> = {
      ...DEFAULT_PROGRESSION_RULE,
      kind: progressionMode === 'linear' ? 'linear' : 'double',
      repMin: exercise.repMin ?? 8,
      repMax: exercise.repMax ?? 12,
      jumpKg: weightStepKg,
      weightUnit,
      repsOnly: exercise.exerciseType === 'bodyweight_reps',
      assisted: exercise.exerciseType === 'assisted',
      effortCap: rpeMode === 'off' ? null : 9,
    };
    const next = isTimedType ? null : suggestNextPlan(hist, rule);
    return {
      last: formatLastLine(hist[0].sets, weightUnit),
      next,
      nextText: next ? formatNextTarget(next, hist[0].sets.length, weightUnit) : null,
      sessions: hist.length,
    };
  }, [
    exercise.exerciseId,
    exercise.exerciseType,
    exercise.repMax,
    exercise.repMin,
    history,
    progressionMode,
    rpeMode,
    weightStepKg,
    weightUnit,
  ]);
  const progression = lastNext?.next ?? null;

  const isBarbell = definition?.equipment === 'Barbell';
  const workingWeightForPlates = useMemo(() => {
    const firstWorking = exercise.sets.find(s => s.kind !== 'W' && (s.weightKg ?? 0) > 0);
    return firstWorking?.weightKg ?? progression?.weightKg ?? 0;
  }, [exercise.sets, progression?.weightKg]);

  const hasAnyPrev = exercise.sets.some(
    s => (s.prevWeightKg ?? 0) > 0 || (s.prevReps ?? 0) > 0 || (s.prevDurationSec ?? 0) > 0
  );
  const showWarmupRamp = isBarbell && workingWeightForPlates > (activeGym?.barKg ?? 20);
  const isTimed =
    exercise.exerciseType === 'duration' || exercise.exerciseType === 'distance_duration';

  // Latest sets through a ref keeps handleStep stable, so memoised rows do not all re-render.
  const setsRef = useRef(exercise.sets);
  const typeRef = useRef(exercise.exerciseType);
  const stepKgRef = useRef(weightStepKg);
  const unitRef = useRef(weightUnit);
  const patchRef = useRef(onPatchSets);
  useEffect(() => {
    setsRef.current = exercise.sets;
    typeRef.current = exercise.exerciseType;
    stepKgRef.current = weightStepKg;
    unitRef.current = weightUnit;
    patchRef.current = onPatchSets;
  });
  const handleStep = useCallback(
    (setId: string, cell: 'primary' | 'secondary', dir: 1 | -1): boolean => {
      const fields = fieldsFor(typeRef.current);
      const field = cell === 'primary' ? fields.primary : fields.secondary;
      if (!field) return false;
      const step =
        field === 'weightKg'
          ? stepKgRef.current
          : field === 'durationSec'
            ? DURATION_STEP_SEC
            : field === 'distanceKm'
              ? DISTANCE_STEP_KM
              : 1;
      const res = stepSetValue(setsRef.current, setId, field, dir, step, unitRef.current);
      if (res.limited) return false;
      patchRef.current(res.patches);
      return true;
    },
    []
  );

  const hasWarmups = exercise.sets.some(s => s.kind === 'W');
  const workingNumbers = useMemo(() => {
    let n = 0;
    return exercise.sets.map(s => (s.kind === 'W' ? 0 : ++n));
  }, [exercise.sets]);
  const muscleLabel =
    MUSCLE_METADATA.find(m => m.id === exercise.primaryMuscle)?.label ?? exercise.primaryMuscle;
  const noteShown = showNoteInput;
  const showNotePrompt = !noteShown && (lastNext?.sessions ?? 0) < 3;

  const closeMenuThen = useCallback((fn: () => void) => {
    setMenuOpen(false);
    fn();
  }, []);

  const showColumnHeader = fontScale <= 1.15;

  return (
    <View style={styles.root}>
      {supersetBadge ? (
        <View style={styles.ssBadge}>
          <Ionicons name="link" size={12} color={Colors.trainingDark} />
          <Text style={styles.ssBadgeText}>Superset {supersetBadge}</Text>
        </View>
      ) : null}
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {exercise.name}
      </Text>

      <View style={styles.chipRow}>
        <View style={styles.muscleChip}>
          <Text style={styles.muscleChipText}>{muscleLabel}</Text>
        </View>
        <PressableScale
          onPress={onSwap}
          style={styles.swapChip}
          accessibilityRole="button"
          accessibilityLabel={`Swap ${exercise.name}`}
          testID="exercise-swap-chip"
        >
          <Ionicons name="swap-horizontal" size={14} color={Colors.textSecondary} />
          <Text style={styles.swapChipText}>Swap</Text>
        </PressableScale>
        <View style={styles.flex} />
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={styles.moreBtn}
          accessibilityRole="button"
          accessibilityLabel={`${exercise.name} options`}
          testID="exercise-menu-btn"
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
        </Pressable>
      </View>

      {noteShown ? (
        <TextInput
          value={noteDraft}
          onChangeText={handleNoteChange}
          onBlur={flushNote}
          placeholder="Note for this exercise: seat height, cues"
          placeholderTextColor={Colors.textMuted}
          style={styles.noteInput}
          multiline
          accessibilityLabel="Exercise note"
          testID="exercise-note-input"
        />
      ) : showNotePrompt ? (
        <Pressable
          onPress={() => setShowNoteInput(true)}
          style={styles.notePrompt}
          accessibilityRole="button"
          accessibilityLabel="Add a pinned note"
          testID="exercise-note-prompt"
        >
          <Text style={styles.notePromptText}>Pinned note: seat, grip, machine…</Text>
        </Pressable>
      ) : null}

      {lastNext ? (
        <View style={styles.lastNext} testID="last-next">
          <View style={styles.lnRow}>
            <Text style={styles.lnLabel}>LAST</Text>
            <Text style={styles.lnLast} numberOfLines={2} testID="last-line">
              {lastNext.last}
            </Text>
          </View>
          {progression && lastNext.nextText ? (
            <View style={styles.lnRow} testID="next-line">
              <Text style={[styles.lnLabel, styles.lnLabelNext]}>NEXT</Text>
              <Text style={styles.lnNextWrap}>
                <Text style={[styles.lnNext, progression.dir === 'up' && styles.lnNextUp]}>
                  {lastNext.nextText}
                </Text>
                {progression.reason ? (
                  <Text style={styles.lnWhy}>{`  · ${progression.reason}`}</Text>
                ) : null}
              </Text>
              <Pressable
                onPress={() => onApplyProgression(progression.weightKg, progression.reps)}
                style={styles.useBtn}
                accessibilityRole="button"
                accessibilityLabel={`Use ${lastNext.nextText} for the sets not done yet`}
                testID="progression-apply-btn"
              >
                <Text style={styles.useBtnText}>Use</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      <Pressable
        onPress={() => setDemoOpen(true)}
        style={styles.artCard}
        accessibilityRole="button"
        accessibilityLabel={`View form demo for ${exercise.name}`}
        testID={`exercise-demo-btn-${exercise.exerciseId}`}
      >
        <ExerciseArt
          slug={definition?.slug}
          equipment={definition?.equipment}
          name={definition?.name}
          size={150}
          animated
        />
      </Pressable>

      {restSlot}

      <View style={styles.setCard} testID="set-table">
        {showColumnHeader ? (
          <View style={styles.colHeaderRow}>
            <Text style={[styles.colHeader, styles.colBadge]}>#</Text>
            <Text style={[styles.colHeader, styles.colInput]}>
              {isTimed
                ? 'TIME'
                : exercise.exerciseType === 'assisted'
                  ? `ASSIST (${weightUnit.toUpperCase()})`
                  : `WEIGHT (${weightUnit.toUpperCase()})`}
            </Text>
            {exercise.exerciseType !== 'duration' ? (
              <Text style={[styles.colHeader, styles.colInput]}>
                {exercise.exerciseType === 'distance_duration' ? 'DISTANCE (KM)' : 'REPS'}
              </Text>
            ) : null}
            <View style={styles.colCheck} />
          </View>
        ) : null}

        <View
          style={styles.setsList}
          onLayout={e => {
            listYRef.current = e.nativeEvent.layout.y;
          }}
        >
          {exercise.sets.map((s, idx) => (
            <SetSlot key={s.id} setId={s.id} onSetRowLayout={onSetRowLayout} listYRef={listYRef}>
              <SetRow
                index={idx}
                set={s}
                workingNumber={workingNumbers[idx]}
                exerciseType={exercise.exerciseType}
                weightUnit={weightUnit}
                rpeMode={rpeMode}
                isPr={prBySetId[s.id]}
                isHighlighted={highlightedSetId === s.id}
                onToggleDone={onToggleDone}
                onOpenKeypad={onOpenKeypad}
                onStep={handleStep}
                onOpenMenu={onOpenSetMenu}
                onDelete={handleDeleteSet}
              />
            </SetSlot>
          ))}
        </View>

        {isBarbell && workingWeightForPlates > 0 ? (
          <PlateStrip
            weightKg={workingWeightForPlates}
            weightUnit={weightUnit}
            activeGym={activeGym}
            onPress={onPressPlates ? () => onPressPlates(workingWeightForPlates) : undefined}
          />
        ) : null}

        <View style={styles.footer}>
          <PressableScale
            onPress={onAddSet}
            style={styles.dashBtn}
            accessibilityRole="button"
            accessibilityLabel="Add set"
            testID="add-set-btn"
          >
            <Ionicons name="add" size={16} color={Colors.textSecondary} />
            <Text style={styles.dashText}>Add set</Text>
          </PressableScale>
          {showWarmupRamp || hasWarmups ? (
            <PressableScale
              onPress={() => {
                if (hasWarmups) {
                  onRemoveWarmups();
                } else {
                  const ramp = calculateWarmupRamp(workingWeightForPlates, activeGym);
                  onInsertWarmups(ramp.map(r => ({ weightKg: r.weightKg, reps: r.reps })));
                }
              }}
              style={styles.dashBtn}
              accessibilityRole="button"
              accessibilityLabel={hasWarmups ? 'Remove warm-up sets' : 'Add warm-up sets'}
              testID="warmup-toggle-btn"
            >
              <Text style={styles.dashText}>{hasWarmups ? 'Remove warm-up' : 'Warm-up'}</Text>
            </PressableScale>
          ) : null}
        </View>
      </View>

      <ExerciseActionsSheet
        visible={menuOpen}
        exerciseName={exercise.name}
        restSec={exercise.restSec}
        canMoveEarlier={exerciseIndex > 0}
        canMoveLater={exerciseIndex < totalExercises - 1}
        canLinkSuperset={canLinkSuperset}
        isSupersetLinked={isSupersetLinkedWithNext}
        showCopyPrevious={hasAnyPrev}
        showWarmupRamp={showWarmupRamp}
        onRest={() => closeMenuThen(onOpenRestSheet)}
        onSwap={() => closeMenuThen(onSwap)}
        onToggleSuperset={() => closeMenuThen(onToggleSuperset)}
        onNote={() => closeMenuThen(() => setShowNoteInput(true))}
        onMoveEarlier={() => closeMenuThen(onMoveLeft)}
        onMoveLater={() => closeMenuThen(onMoveRight)}
        onCopyPrevious={() => closeMenuThen(onCopyAllPrev)}
        onWarmupRamp={() =>
          closeMenuThen(() => {
            const ramp = calculateWarmupRamp(workingWeightForPlates, activeGym);
            onInsertWarmups(ramp.map(r => ({ weightKg: r.weightKg, reps: r.reps })));
          })
        }
        onRemove={() => closeMenuThen(() => setConfirmRemove(true))}
        onClose={() => setMenuOpen(false)}
      />

      <ConfirmSheet
        visible={confirmRemove}
        title="Remove exercise?"
        body={`${exercise.name} and its ${exercise.sets.length} ${exercise.sets.length === 1 ? 'set' : 'sets'} will be removed from this workout.`}
        confirmLabel="Remove"
        cancelLabel="Keep"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          onRemoveExercise();
        }}
        testID="remove-exercise-confirm"
      />

      <BottomSheet
        visible={demoOpen}
        onClose={() => setDemoOpen(false)}
        title={exercise.name}
        testID="exercise-demo-sheet"
      >
        <View style={styles.demoHero}>
          <ExerciseArt
            slug={definition?.slug}
            equipment={definition?.equipment}
            name={definition?.name}
            size={148}
            animated
          />
          <Text style={styles.demoMeta}>
            {definition?.equipment ?? 'Exercise'} · {exercise.primaryMuscle}
            {definition?.level ? ` · ${definition.level}` : ''}
          </Text>
        </View>
        {definition?.steps?.length ? (
          <View style={styles.demoSection}>
            <Text style={styles.demoHeading}>How to perform</Text>
            {definition.steps.map((step, idx) => (
              <Text key={idx} style={styles.demoBullet}>
                {idx + 1}. {step}
              </Text>
            ))}
          </View>
        ) : null}
        {definition?.cues?.length ? (
          <View style={styles.demoSection}>
            <Text style={styles.demoHeading}>Form cues</Text>
            {definition.cues.map((cue, idx) => (
              <Text key={idx} style={styles.demoBullet}>
                • {cue}
              </Text>
            ))}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

export const ExerciseSessionCard = React.memo(ExerciseSessionCardImpl);

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  ssBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  ssBadgeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.2,
    color: Colors.textPrimary,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  muscleChip: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muscleChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  swapChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  swapChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  moreBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    elevation: 0,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notePrompt: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.borderMedium,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
  },
  notePromptText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
  },
  lastNext: {
    gap: 4,
  },
  lnRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  lnLabel: {
    width: 38,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  lnLabelNext: {
    color: Colors.training,
  },
  lnLast: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  lnNextWrap: {
    flex: 1,
    fontSize: 13,
  },
  lnNext: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  lnNextUp: {
    color: Colors.training,
  },
  lnWhy: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  useBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  useBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.training,
  },
  artCard: {
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  setCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  dashBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.borderMedium,
  },
  dashText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  noteInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  colHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 6,
    paddingRight: 2,
    marginBottom: 4,
  },
  colHeader: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.4,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  colBadge: { width: 36 },
  colInput: { flex: 1 },
  colCheck: { width: 38 },
  setsList: {
    gap: 4,
  },
  demoHero: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  demoMeta: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    textTransform: 'capitalize',
  },
  demoSection: {
    gap: 4,
    marginBottom: 10,
  },
  demoHeading: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  demoBullet: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
});
