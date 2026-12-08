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
import { Fonts, Typography } from '@/theme/typography';
import { BottomSheet } from '@/components/common/BottomSheet';
import { haptics } from '@/utils/haptics';
import { WeightUnit } from '@/utils/units';
import { ExerciseArt } from './ExerciseArt';
import { PlateStrip } from './PlateStrip';
import { SetRow } from './SetRow';
import { KeypadField } from './NumericKeypadSheet';
import { ConfirmSheet } from './sheets/ConfirmSheet';
import { ExerciseActionsSheet } from './sheets/ExerciseActionsSheet';
import { buildPriorExerciseBaseline, detectSetPrs } from '../services/prDetector';
import { ProgressionSuggestion, suggestNextTarget } from '../services/progressionEngine';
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
  progressionHint?: ProgressionSuggestion | null;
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
  onCopyPrev: (setId: string) => void;
  onCopyAllPrev: () => void;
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
  progressionHint,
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
  onCopyPrev,
  onCopyAllPrev,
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

  const progression = useMemo(
    () =>
      progressionHint ??
      suggestNextTarget({
        exerciseId: exercise.exerciseId,
        history,
        mode: progressionMode ?? 'double',
        repMin: exercise.repMin ?? 8,
        repMax: exercise.repMax ?? 12,
        weightStepKg,
        weightUnit,
      }),
    [
      exercise.exerciseId,
      exercise.repMax,
      exercise.repMin,
      history,
      progressionHint,
      progressionMode,
      weightStepKg,
      weightUnit,
    ]
  );

  const isBarbell = definition?.equipment === 'Barbell';
  const workingWeightForPlates = useMemo(() => {
    const firstWorking = exercise.sets.find(s => s.kind !== 'W' && (s.weightKg ?? 0) > 0);
    return firstWorking?.weightKg ?? progression?.targetWeightKg ?? 0;
  }, [exercise.sets, progression?.targetWeightKg]);

  const hasAnyPrev = exercise.sets.some(
    s => (s.prevWeightKg ?? 0) > 0 || (s.prevReps ?? 0) > 0 || (s.prevDurationSec ?? 0) > 0
  );
  const showWarmupRamp = isBarbell && workingWeightForPlates > (activeGym?.barKg ?? 20);
  const doneCount = exercise.sets.filter(s => s.done).length;
  const isTimed =
    exercise.exerciseType === 'duration' || exercise.exerciseType === 'distance_duration';

  const closeMenuThen = useCallback((fn: () => void) => {
    setMenuOpen(false);
    fn();
  }, []);

  const showColumnHeader = fontScale <= 1.15;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => setDemoOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`View form demo for ${exercise.name}`}
          testID={`exercise-demo-btn-${exercise.exerciseId}`}
        >
          <ExerciseArt
            slug={definition?.slug}
            equipment={definition?.equipment}
            name={definition?.name}
            size={52}
          />
        </Pressable>
        <View style={styles.headerCopy}>
          {supersetBadge ? (
            <View style={styles.ssBadge}>
              <Text style={styles.ssBadgeText}>Superset {supersetBadge}</Text>
            </View>
          ) : null}
          <Text style={styles.title} numberOfLines={2}>
            {exercise.name}
          </Text>
          <Text style={styles.caption}>
            {doneCount}/{exercise.sets.length} sets · Rest {exercise.restSec}s
          </Text>
        </View>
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

      {showNoteInput ? (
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
      ) : null}

      {progression ? (
        <View style={[styles.targetBanner, progression.isDeload && styles.deloadBanner]}>
          <Text style={styles.targetText} numberOfLines={2}>
            {progression.label.startsWith('Target')
              ? progression.label
              : `Target · ${progression.label}`}
          </Text>
          <Pressable
            onPress={() => onApplyProgression(progression.targetWeightKg, progression.targetReps)}
            style={styles.applyBtn}
            accessibilityRole="button"
            accessibilityLabel="Apply suggested target"
            testID="progression-apply-btn"
          >
            <Text style={styles.applyText}>Apply</Text>
          </Pressable>
        </View>
      ) : null}

      {isBarbell && workingWeightForPlates > 0 ? (
        <PlateStrip
          weightKg={workingWeightForPlates}
          weightUnit={weightUnit}
          activeGym={activeGym}
          onPress={onPressPlates ? () => onPressPlates(workingWeightForPlates) : undefined}
        />
      ) : null}

      {showColumnHeader ? (
        <View style={styles.colHeaderRow}>
          <Text style={[styles.colHeader, styles.colBadge]}>SET</Text>
          <Text style={[styles.colHeader, styles.colPrev]}>PREV</Text>
          <Text style={[styles.colHeader, styles.colInput]}>
            {isTimed ? 'TIME' : weightUnit.toUpperCase()}
          </Text>
          {exercise.exerciseType !== 'duration' ? (
            <Text style={[styles.colHeader, styles.colInput]}>
              {exercise.exerciseType === 'distance_duration' ? 'KM' : 'REPS'}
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
              exerciseType={exercise.exerciseType}
              weightUnit={weightUnit}
              rpeMode={rpeMode}
              isPr={prBySetId[s.id]}
              isHighlighted={highlightedSetId === s.id}
              onToggleDone={onToggleDone}
              onOpenKeypad={onOpenKeypad}
              onCopyPrev={onCopyPrev}
              onOpenMenu={onOpenSetMenu}
              onDelete={handleDeleteSet}
            />
          </SetSlot>
        ))}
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
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  headerCopy: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  ssBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ssBadgeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  title: {
    ...Typography.headlineSm,
    color: Colors.textPrimary,
  },
  caption: {
    ...Typography.bodySm,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  moreBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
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
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 4,
    marginBottom: 10,
  },
  deloadBanner: {
    backgroundColor: Colors.warningLight,
    borderColor: Colors.warningBorder,
  },
  targetText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
  },
  applyText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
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
  colBadge: { width: 28 },
  colPrev: { width: 52 },
  colInput: { flexGrow: 1, flexShrink: 1, flexBasis: 72, minWidth: 56 },
  colCheck: { width: 48 },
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
