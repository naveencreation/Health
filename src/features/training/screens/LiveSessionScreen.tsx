import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { EmptyState } from '@/components/common/EmptyState';
import { useUndoToast } from '@/hooks/useUndoToast';
import { haptics } from '@/utils/haptics';
import { calculateSessionVolumeKg } from '@/services/domain/trainingMath';
import { displayToKg, WeightUnit } from '@/utils/units';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { isFilledUntickedSet, markFilledSetsDonePatches } from '../services/finishSets';
import { applyExerciseVisibility } from '../services/exerciseSearch';
import { calculateBarbellPlates } from '../services/plateCalculator';
import { getSupersetBadges } from '../services/supersetHelpers';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { ExerciseStrip } from '../components/ExerciseStrip';
import { ExerciseSessionCard } from '../components/ExerciseSessionCard';
import { ExercisePager } from '../components/ExercisePager';
import { SetPatch } from '../services/setEdit';
import { AUTO_ADVANCE_MS, nextExerciseWithWork, primaryAction } from '../services/sessionNav';
import {
  MachineIncrementPicker,
  selectedMachineIncrement,
} from '../components/MachineIncrementPicker';
import { KeypadField } from '../components/NumericKeypadSheet';
import { RestDock, RestSheet } from '../components/RestDock';
import { ConfirmSheet } from '../components/sheets/ConfirmSheet';
import { ExerciseOrderSheet } from '../components/sheets/ExerciseOrderSheet';
import { PlateBreakdownSheet } from '../components/sheets/PlateBreakdownSheet';
import { SetActionsSheet } from '../components/sheets/SetActionsSheet';
import { SetRestSheet } from '../components/sheets/SetRestSheet';
import { WorkoutNoteSheet } from '../components/sheets/WorkoutNoteSheet';
import { MAX_SESSION_EXERCISES } from '../context/TrainingSessionContext';
import { ExerciseDefinition, SessionExercise, SetKind, WorkoutSet } from '../types/training.types';
import { LiveActionBar } from './live/LiveActionBar';
import { RecoveryBanner, VolumeDeltaBar } from './live/LiveSessionBanners';
import { LiveSessionHeader } from './live/LiveSessionHeader';
import { LiveExercisePicker, PickerMode } from './live/LiveExercisePicker';
import { KeypadTarget, LiveKeypad } from './live/LiveKeypad';
import { UndoToast } from '../components/UndoToast';

/** Keeps the target row clear of the top of the scroll area when scrolled into view. */
const SCROLL_LEAD = 140;

interface SetRestTarget {
  exUid: string;
  setId: string;
  setIndex: number;
  sec: number;
  hasOverride: boolean;
}

export const LiveSessionScreen: React.FC = () => {
  const { userGoals } = useGoals();
  const {
    sessions,
    customExercises,
    programs,
    activeGym,
    activeProgram,
    settings,
    exerciseOverrides,
    setExerciseOverride,
  } = useTraining();
  const {
    draft,
    needsRecoveryPrompt,
    previousRoutineVolumeKg,
    minimize,
    togglePause,
    dismissRecoveryPrompt,
    finishAtLastCompletedSet,
    discardWorkout,
    finish,
    setActiveExerciseIndex,
    addExercise,
    removeExercise,
    reorderExercise,
    swapExercise,
    updateExerciseNote,
    updateSessionNote,
    setExerciseRestSec,
    toggleSupersetWithNext,
    addSet,
    insertWarmupSets,
    duplicateSet,
    deleteSet,
    restoreDeletedSet,
    updateSet,
    toggleSetDone,
    copyAllPreviousSets,
    applyProgressionTarget,
    startRest,
    adjustRest,
    skipRest,
    onRestExpired,
    getElapsedSec,
  } = useTrainingSession();

  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const bodyWeightKg = userGoals.currentWeightKg || resolveGoals().currentWeightKg;

  const undo = useUndoToast<{ exUid: string; entries: { set: WorkoutSet; index: number }[] }>();
  const showUndo = undo.show;
  const capNotice = useUndoToast<true>();
  const handleAddExercise = (ex: ExerciseDefinition) => {
    if (addExercise(ex) === false) capNotice.show(true);
  };

  const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
  const [orderSheetVisible, setOrderSheetVisible] = useState(false);
  const [plateModalWeightKg, setPlateModalWeightKg] = useState<number | null>(null);
  const [setMenuTarget, setSetMenuTarget] = useState<{ exUid: string; setId: string } | null>(null);
  const [setRestTarget, setSetRestTarget] = useState<SetRestTarget | null>(null);
  const [restSheetVisible, setRestSheetVisible] = useState(false);
  const [discardConfirmVisible, setDiscardConfirmVisible] = useState(false);
  const [dropConfirmVisible, setDropConfirmVisible] = useState(false);
  const [noteSheetVisible, setNoteSheetVisible] = useState(false);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
  const [keypadHeld, setKeypadHeld] = useState<{
    target: KeypadTarget;
    exercise: SessionExercise;
  } | null>(null);
  const [finishConfirmVisible, setFinishConfirmVisible] = useState(false);
  const [emptyFinishVisible, setEmptyFinishVisible] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const setRowYRef = useRef<Record<string, number>>({});
  const cardYRef = useRef(0);

  const catalog = useMemo(
    () =>
      applyExerciseVisibility(
        [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
        exerciseOverrides
      ),
    [customExercises, exerciseOverrides]
  );
  const bwFactorById = useMemo(() => {
    const out: Record<string, number> = {};
    for (const ex of catalog) {
      if (ex.bwFactor != null) out[ex.id] = ex.bwFactor;
    }
    return out;
  }, [catalog]);

  const activeProgramMode = useMemo<'double' | 'linear'>(
    () =>
      (programs ?? []).find(p => p.id === activeProgram?.programId)?.progressionMode ?? 'double',
    [activeProgram?.programId, programs]
  );

  const activeEx = draft ? draft.exercises[draft.activeExerciseIndex] : undefined;

  // Handlers read the latest state through this ref so their identity stays stable and the
  // memoised exercise card and set rows do not re-render for unrelated changes.
  const latest = useRef({ draft, activeEx });
  useEffect(() => {
    latest.current = { draft, activeEx };
  });

  const swapTargetEx = useMemo(
    () =>
      pickerMode?.type === 'swap' && pickerMode.exUid && draft
        ? draft.exercises.find(e => e.uid === pickerMode.exUid)
        : undefined,
    [draft, pickerMode]
  );

  const plateBreakdown = useMemo(
    () =>
      plateModalWeightKg != null ? calculateBarbellPlates(plateModalWeightKg, activeGym) : null,
    [activeGym, plateModalWeightKg]
  );

  const scrollToSet = useCallback((setId: string) => {
    // The tick that calls this also mounts the rest dock above the list, which moves every row.
    // Wait two frames so the rows have re-reported their y, then scroll to where they really are.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const y = setRowYRef.current[setId];
        if (y == null) return;
        scrollRef.current?.scrollTo({
          y: Math.max(0, cardYRef.current + y - SCROLL_LEAD),
          animated: true,
        });
      })
    );
  }, []);

  /** Shared by the row ✓ and the bar's Complete set: toggle, haptic, bring the next set into view. */
  const toggleDone = useCallback(
    (setId: string) => {
      const ex = latest.current.activeEx;
      if (!ex) return;
      const idx = ex.sets.findIndex(s => s.id === setId);
      if (idx < 0) return;
      const wasDone = ex.sets[idx].done;
      toggleSetDone(ex.uid, setId);
      if (wasDone) {
        void haptics.impactLight();
        return;
      }
      void haptics.success();
      const next =
        ex.sets.slice(idx + 1).find(s => !s.done) ?? ex.sets.find(s => s.id !== setId && !s.done);
      if (next) scrollToSet(next.id);
    },
    [scrollToSet, toggleSetDone]
  );

  const openKeypad = useCallback((setId: string, field: KeypadField) => {
    const ex = latest.current.activeEx;
    if (ex) setKeypadTarget({ exUid: ex.uid, setId, field });
  }, []);

  const openSetMenu = useCallback((setId: string) => {
    const ex = latest.current.activeEx;
    if (ex) setSetMenuTarget({ exUid: ex.uid, setId });
  }, []);

  /** One delete path for the ⋯ menu and the swipe: remove the set, then offer Undo. */
  const deleteSetWithUndo = useCallback(
    (exUid: string, setId: string): boolean => {
      const removed = deleteSet(exUid, setId);
      if (!removed) return false;
      void haptics.impactLight();
      showUndo({ exUid, entries: [{ set: removed.set, index: removed.index }] });
      return true;
    },
    [deleteSet, showUndo]
  );
  const handleSetRowLayout = useCallback((setId: string, y: number) => {
    setRowYRef.current[setId] = y;
  }, []);

  const saveExerciseNote = useCallback(
    (note: string) => {
      const ex = latest.current.activeEx;
      if (ex) updateExerciseNote(ex.uid, note);
    },
    [updateExerciseNote]
  );

  const moveActive = useCallback(
    (delta: number) => {
      const d = latest.current.draft;
      if (d) reorderExercise(d.activeExerciseIndex, d.activeExerciseIndex + delta);
    },
    [reorderExercise]
  );
  const moveEarlier = useCallback(() => moveActive(-1), [moveActive]);
  const moveLater = useCallback(() => moveActive(1), [moveActive]);

  const openSwap = useCallback(() => {
    const ex = latest.current.activeEx;
    if (ex) setPickerMode({ type: 'swap', exUid: ex.uid });
  }, []);
  const removeActive = useCallback(() => {
    const ex = latest.current.activeEx;
    if (ex) removeExercise(ex.uid);
  }, [removeExercise]);
  const openRestSheet = useCallback(() => setRestSheetVisible(true), []);
  const toggleSuperset = useCallback(() => {
    const d = latest.current.draft;
    if (d) toggleSupersetWithNext(d.activeExerciseIndex);
  }, [toggleSupersetWithNext]);
  const insertWarmups = useCallback(
    (warmups: { weightKg: number; reps: number }[]) => {
      const ex = latest.current.activeEx;
      if (ex) insertWarmupSets(ex.uid, warmups);
    },
    [insertWarmupSets]
  );
  const copyAllPrev = useCallback(() => {
    const ex = latest.current.activeEx;
    if (ex) copyAllPreviousSets(ex.uid);
  }, [copyAllPreviousSets]);
  const addSetToActive = useCallback(() => {
    const ex = latest.current.activeEx;
    if (ex) addSet(ex.uid);
  }, [addSet]);
  const patchSets = useCallback(
    (patches: SetPatch[]) => {
      const ex = latest.current.activeEx;
      if (!ex) return;
      for (const { setId, patch } of patches) updateSet(ex.uid, setId, patch);
    },
    [updateSet]
  );
  const removeWarmups = useCallback(() => {
    const ex = latest.current.activeEx;
    if (!ex) return;
    // Only warm-ups that were not logged; done ones are kept
    const entries: { set: WorkoutSet; index: number }[] = [];
    for (const st of ex.sets) {
      if (st.kind !== 'W' || st.done) continue;
      const removed = deleteSet(ex.uid, st.id);
      if (removed) entries.push({ set: removed.set, index: removed.index });
    }
    if (entries.length) {
      void haptics.impactLight();
      showUndo({ exUid: ex.uid, entries });
    }
  }, [deleteSet, showUndo]);
  const goTo = useCallback(
    (index: number) => {
      const d = latest.current.draft;
      if (!d) return;
      const clamped = Math.max(0, Math.min(d.exercises.length - 1, index));
      if (clamped !== d.activeExerciseIndex) setActiveExerciseIndex(clamped);
    },
    [setActiveExerciseIndex]
  );
  const swipePrev = useCallback(() => {
    const d = latest.current.draft;
    if (d) goTo(d.activeExerciseIndex - 1);
  }, [goTo]);
  const swipeNext = useCallback(() => {
    const d = latest.current.draft;
    if (d) goTo(d.activeExerciseIndex + 1);
  }, [goTo]);

  const applyProgression = useCallback(
    (w: number, r: number) => {
      const ex = latest.current.activeEx;
      if (ex) applyProgressionTarget(ex.uid, w, r);
    },
    [applyProgressionTarget]
  );

  const openAddPicker = useCallback(() => setPickerMode({ type: 'add' }), []);
  const closePicker = useCallback(() => setPickerMode(null), []);

  // Auto-advance: when the last set of the exercise on screen is ticked, move on to the next
  // exercise with sets left after 0.9 s (medium haptic). Opening an exercise that is already
  // complete never advances, only a tick does.
  const activeAllDone = Boolean(
    activeEx && activeEx.sets.length > 0 && activeEx.sets.every(st => st.done)
  );
  const activeUid = activeEx?.uid;
  const prevAllDone = useRef<{ uid?: string; done: boolean }>({
    uid: activeUid,
    done: activeAllDone,
  });
  useEffect(() => {
    const prev = prevAllDone.current;
    prevAllDone.current = { uid: activeUid, done: activeAllDone };
    if (!activeAllDone || prev.uid !== activeUid || prev.done) return;
    const timer = setTimeout(() => {
      const d = latest.current.draft;
      if (!d || d.exercises[d.activeExerciseIndex]?.uid !== activeUid) return;
      const next = nextExerciseWithWork(d.exercises, d.activeExerciseIndex);
      if (next < 0) return;
      void haptics.impactMedium();
      setActiveExerciseIndex(next);
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [activeAllDone, activeUid, setActiveExerciseIndex]);

  const runFinish = useCallback(async () => {
    setFinishing(true);
    try {
      const result = await finish();
      if (result.status === 'saved') void haptics.success();
      else if (result.status === 'empty') setEmptyFinishVisible(true);
    } finally {
      setFinishing(false);
    }
  }, [finish]);

  if (!draft) return null;

  const filledUnticked = draft.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter(isFilledUntickedSet).length,
    0
  );

  const finishWithFilledSets = () => {
    setFinishConfirmVisible(false);
    const nowIso = new Date().toISOString();
    for (const fix of markFilledSetsDonePatches(draft.exercises, nowIso)) {
      updateSet(fix.exUid, fix.setId, fix.patch);
    }
    void runFinish();
  };

  const requestFinish = () => {
    if (finishing) return;
    if (filledUnticked > 0) {
      setFinishConfirmVisible(true);
      return;
    }
    const total = draft.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
    const done = draft.exercises.reduce((sum, ex) => sum + ex.sets.filter(s => s.done).length, 0);
    if (done > 0 && total - done > 0) {
      setFinishConfirmVisible(true);
      return;
    }
    void runFinish();
  };

  const activeDef: ExerciseDefinition | undefined = activeEx
    ? (getCatalogExerciseById(activeEx.exerciseId, customExercises) ?? undefined)
    : undefined;
  const isMachineLike = activeDef?.equipment === 'Machine' || activeDef?.equipment === 'Cable';
  const machineName = activeEx
    ? exerciseOverrides[activeEx.exerciseId]?.machineByGym?.[activeGym.id]
    : undefined;
  const machineStep = isMachineLike ? selectedMachineIncrement(activeGym, machineName) : undefined;
  const supersetBadges = getSupersetBadges(draft.exercises);
  const effectiveWeightStepKg =
    machineStep ??
    (weightUnit === 'lbs' && settings.weightStepLb != null
      ? displayToKg(settings.weightStepLb, 'lbs')
      : settings.weightStepKg);
  const liveVolumeKg = calculateSessionVolumeKg(draft.exercises, bodyWeightKg, bwFactorById);
  const completedCount = draft.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter(s => s.done).length,
    0
  );
  const totalSetCount = draft.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const unfinishedCount = totalSetCount - completedCount;

  const nextUndoneIdx = activeEx ? activeEx.sets.findIndex(s => !s.done) : -1;
  const nextUndone = activeEx && nextUndoneIdx >= 0 ? activeEx.sets[nextUndoneIdx] : null;
  const action = primaryAction(draft.exercises, draft.activeExerciseIndex);
  const completeLabel =
    action === 'set' ? 'Set done' : action === 'next' ? 'Next exercise' : 'Finish session';
  const completeA11yLabel = action === 'set' ? `Complete set ${nextUndoneIdx + 1}` : completeLabel;

  const handleComplete = () => {
    if (action === 'set' && nextUndone) {
      toggleDone(nextUndone.id);
    } else if (action === 'next') {
      const target = nextExerciseWithWork(draft.exercises, draft.activeExerciseIndex);
      goTo(target >= 0 ? target : draft.activeExerciseIndex + 1);
    } else {
      requestFinish();
    }
  };

  const menuEx = setMenuTarget
    ? draft.exercises.find(e => e.uid === setMenuTarget.exUid)
    : undefined;
  const menuSetIdx =
    menuEx && setMenuTarget ? menuEx.sets.findIndex(s => s.id === setMenuTarget.setId) : -1;
  const menuSet = menuEx && menuSetIdx >= 0 ? menuEx.sets[menuSetIdx] : undefined;
  const keypadEx = keypadTarget
    ? draft.exercises.find(e => e.uid === keypadTarget.exUid)
    : undefined;

  // Keep the keypad mounted and hold its last target while it slides out
  if (
    keypadTarget &&
    keypadEx &&
    (keypadHeld?.target !== keypadTarget || keypadHeld.exercise !== keypadEx)
  ) {
    setKeypadHeld({ target: keypadTarget, exercise: keypadEx });
  }

  const pickKind = (kind: SetKind) => {
    if (!setMenuTarget) return;
    updateSet(setMenuTarget.exUid, setMenuTarget.setId, { kind });
    setSetMenuTarget(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LiveSessionHeader
        name={draft.name}
        paused={Boolean(draft.paused)}
        backdatedDate={draft.backdated ? (draft.backdatedDate ?? 'a past day') : undefined}
        hasNote={Boolean(draft.sessionNote)}
        finishing={finishing}
        getElapsedSec={getElapsedSec}
        onMinimize={minimize}
        onTogglePause={togglePause}
        onOpenNote={() => setNoteSheetVisible(true)}
        onFinish={requestFinish}
      />

      {needsRecoveryPrompt ? (
        <RecoveryBanner
          onFinishAtLastSet={() => void finishAtLastCompletedSet()}
          onKeepGoing={dismissRecoveryPrompt}
          onDiscard={() => setDiscardConfirmVisible(true)}
        />
      ) : null}

      {previousRoutineVolumeKg != null ? (
        <VolumeDeltaBar
          liveVolumeKg={liveVolumeKg}
          previousVolumeKg={previousRoutineVolumeKg}
          weightUnit={weightUnit}
        />
      ) : null}

      <ExerciseStrip
        exercises={draft.exercises}
        activeIndex={draft.activeExerciseIndex}
        volumeKg={liveVolumeKg}
        weightUnit={weightUnit}
        onSelect={goTo}
        onOpenOverview={() => setOrderSheetVisible(true)}
      />

      <View style={styles.bodyWrap}>
        <ScrollView
          ref={scrollRef}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          {!activeEx ? (
            <EmptyState
              icon="barbell-outline"
              title="No exercises yet"
              body="Add an exercise to start logging sets, or finish or discard any time."
              actions={[{ label: 'Add exercise', onPress: openAddPicker }]}
            />
          ) : (
            <>
              {isMachineLike ? (
                <MachineIncrementPicker
                  gym={activeGym}
                  selectedName={machineName}
                  weightUnit={weightUnit}
                  onChange={name => {
                    const selections = {
                      ...exerciseOverrides[activeEx.exerciseId]?.machineByGym,
                    };
                    if (name) selections[activeGym.id] = name;
                    else delete selections[activeGym.id];
                    setExerciseOverride(activeEx.exerciseId, { machineByGym: selections });
                  }}
                />
              ) : null}
              <View
                onLayout={e => {
                  cardYRef.current = e.nativeEvent.layout.y;
                }}
              >
                <ExercisePager
                  index={draft.activeExerciseIndex}
                  pageKey={activeEx.uid}
                  onSwipePrev={swipePrev}
                  onSwipeNext={swipeNext}
                >
                  <ExerciseSessionCard
                    key={activeEx.uid}
                    exercise={activeEx}
                    exerciseIndex={draft.activeExerciseIndex}
                    totalExercises={draft.exercises.length}
                    definition={activeDef}
                    supersetBadge={supersetBadges[activeEx.uid]}
                    history={sessions}
                    bodyWeightKg={bodyWeightKg}
                    weightUnit={weightUnit}
                    weightStepKg={effectiveWeightStepKg}
                    rpeMode={settings.rpeMode}
                    progressionMode={activeProgramMode}
                    activeGym={activeGym}
                    savedNote={exerciseOverrides[activeEx.exerciseId]?.note}
                    highlightedSetId={nextUndone?.id ?? null}
                    canLinkSuperset={draft.activeExerciseIndex < draft.exercises.length - 1}
                    isSupersetLinkedWithNext={Boolean(
                      activeEx.supersetGroup &&
                      draft.exercises[draft.activeExerciseIndex + 1]?.supersetGroup ===
                        activeEx.supersetGroup
                    )}
                    onSaveNote={saveExerciseNote}
                    onMoveLeft={moveEarlier}
                    onMoveRight={moveLater}
                    onSwap={openSwap}
                    onRemoveExercise={removeActive}
                    onOpenRestSheet={openRestSheet}
                    onToggleSuperset={toggleSuperset}
                    onInsertWarmups={insertWarmups}
                    onCopyAllPrev={copyAllPrev}
                    onAddSet={addSetToActive}
                    onRemoveWarmups={removeWarmups}
                    onPatchSets={patchSets}
                    onApplyProgression={applyProgression}
                    onOpenKeypad={openKeypad}
                    onOpenSetMenu={openSetMenu}
                    onPressPlates={setPlateModalWeightKg}
                    onSetRowLayout={handleSetRowLayout}
                    onToggleDone={toggleDone}
                    restSlot={
                      <RestDock
                        restEndsAtMs={draft.restEndsAtMs ?? null}
                        restDurationSec={draft.restDurationSec ?? settings.defaultRestCompoundSec}
                        restDoneAtMs={draft.restDoneAtMs ?? null}
                        exerciseName={draft.restExerciseName}
                        nextSetLabel={nextUndone ? `Set ${nextUndoneIdx + 1}` : undefined}
                        getElapsedSec={getElapsedSec}
                        setsDone={completedCount}
                        setsTotal={totalSetCount}
                        onExpired={onRestExpired}
                        onAdjust={adjustRest}
                        onSkip={skipRest}
                        onOpenSettings={openRestSheet}
                        vibrate={settings.vibrateAtRestEnd}
                      />
                    }
                  />
                </ExercisePager>
              </View>

              <Animated.View layout={Layout.reflow()}>
                <Pressable
                  onPress={openAddPicker}
                  style={styles.addExerciseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Add exercise"
                  testID="strip-add-exercise"
                >
                  <Ionicons name="add" size={18} color={Colors.textPrimary} />
                  <Text style={styles.addExerciseText}>Add exercise</Text>
                </Pressable>
              </Animated.View>
            </>
          )}

          <Animated.View style={styles.sessionFooterActions} layout={Layout.reflow()}>
            {draft.exercises.length > 1 && activeEx ? (
              <Pressable
                onPress={() => setDropConfirmVisible(true)}
                style={styles.linkBtn}
                accessibilityRole="button"
                accessibilityLabel="Drop exercise"
                testID="live-drop-exercise-btn"
              >
                <Text style={styles.linkText}>Drop exercise</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setDiscardConfirmVisible(true)}
              style={styles.linkBtn}
              accessibilityRole="button"
              accessibilityLabel="Discard workout"
              testID="live-discard-btn"
            >
              <Text style={styles.discardBtnText}>Discard workout</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>

        {capNotice.toast ? (
          <View style={styles.capNotice} pointerEvents="none" testID="live-exercise-cap-notice">
            <Text style={styles.capNoticeText} accessibilityLiveRegion="polite">
              A workout can have up to {MAX_SESSION_EXERCISES} exercises
            </Text>
          </View>
        ) : null}

        {undo.toast ? (
          <UndoToast
            message={undo.toast.entries.length > 1 ? 'Warm-ups removed' : 'Set removed'}
            bottomOffset={8}
            onUndo={() => {
              if (undo.toast) {
                const { exUid, entries } = undo.toast;
                // Last removed first, so each recorded index is valid again
                for (let i = entries.length - 1; i >= 0; i--) {
                  restoreDeletedSet(exUid, entries[i].set, entries[i].index);
                }
                undo.dismiss();
              }
            }}
          />
        ) : null}
      </View>

      {activeEx ? (
        <LiveActionBar
          completeLabel={completeLabel}
          completeA11yLabel={completeA11yLabel}
          disabled={finishing}
          canPrev={draft.activeExerciseIndex > 0}
          canNext={draft.activeExerciseIndex < draft.exercises.length - 1}
          onPrev={swipePrev}
          onNext={swipeNext}
          onComplete={handleComplete}
        />
      ) : null}

      {activeEx ? (
        <RestSheet
          visible={restSheetVisible}
          exerciseName={activeEx.name}
          currentSec={activeEx.restSec}
          onApplyForExercise={(sec, saveDefault) =>
            setExerciseRestSec(activeEx.uid, sec, saveDefault)
          }
          onStartTimerNow={sec => startRest(sec, activeEx.name)}
          onClose={() => setRestSheetVisible(false)}
        />
      ) : null}

      {keypadHeld ? (
        <LiveKeypad
          visible={Boolean(keypadTarget && keypadEx)}
          target={keypadHeld.target}
          exercise={keypadHeld.exercise}
          history={sessions}
          weightUnit={weightUnit}
          weightStepKg={settings.weightStepKg}
          weightStepLb={settings.weightStepLb}
          machineStepKg={machineStep}
          rpeMode={settings.rpeMode}
          onUpdateSet={updateSet}
          onChangeTarget={setKeypadTarget}
        />
      ) : null}

      <LiveExercisePicker
        mode={pickerMode}
        catalog={catalog}
        activeGym={activeGym}
        swapTarget={swapTargetEx}
        onAdd={handleAddExercise}
        onSwap={swapExercise}
        onClose={closePicker}
      />

      <ExerciseOrderSheet
        visible={orderSheetVisible}
        exercises={draft.exercises}
        activeIndex={draft.activeExerciseIndex}
        onJump={idx => {
          setActiveExerciseIndex(idx);
          setOrderSheetVisible(false);
        }}
        onMove={reorderExercise}
        onClose={() => setOrderSheetVisible(false)}
      />

      <PlateBreakdownSheet
        breakdown={plateBreakdown}
        weightUnit={weightUnit}
        gymName={activeGym.name}
        onClose={() => setPlateModalWeightKg(null)}
      />

      <SetActionsSheet
        visible={menuSet != null}
        setNumber={menuSetIdx + 1}
        kind={menuSet?.kind ?? 'N'}
        restOverrideSec={menuSet?.restOverrideSec}
        onSelectKind={pickKind}
        onDuplicate={() => {
          if (setMenuTarget) duplicateSet(setMenuTarget.exUid, setMenuTarget.setId);
          setSetMenuTarget(null);
        }}
        onRest={() => {
          if (menuEx && menuSet && setMenuTarget) {
            setSetRestTarget({
              exUid: setMenuTarget.exUid,
              setId: setMenuTarget.setId,
              setIndex: menuSetIdx,
              sec: menuSet.restOverrideSec ?? menuEx.restSec,
              hasOverride: menuSet.restOverrideSec != null,
            });
          }
          setSetMenuTarget(null);
        }}
        onDelete={() => {
          if (setMenuTarget) deleteSetWithUndo(setMenuTarget.exUid, setMenuTarget.setId);
          setSetMenuTarget(null);
        }}
        onClose={() => setSetMenuTarget(null)}
      />

      <SetRestSheet
        visible={setRestTarget != null}
        setNumber={(setRestTarget?.setIndex ?? 0) + 1}
        sec={setRestTarget?.sec ?? 90}
        hasOverride={Boolean(setRestTarget?.hasOverride)}
        onChangeSec={sec => setSetRestTarget(prev => (prev ? { ...prev, sec } : null))}
        onApply={() => {
          if (setRestTarget) {
            updateSet(setRestTarget.exUid, setRestTarget.setId, {
              restOverrideSec: setRestTarget.sec,
            });
          }
          setSetRestTarget(null);
        }}
        onClear={() => {
          if (setRestTarget) {
            updateSet(setRestTarget.exUid, setRestTarget.setId, { restOverrideSec: undefined });
          }
          setSetRestTarget(null);
        }}
        onClose={() => setSetRestTarget(null)}
      />

      <ConfirmSheet
        visible={finishConfirmVisible}
        title="Finish workout?"
        body={
          filledUnticked > 0
            ? `${filledUnticked} ${filledUnticked === 1 ? 'set has' : 'sets have'} numbers but ${filledUnticked === 1 ? 'was' : 'were'} not ticked. Empty sets are dropped.`
            : `${unfinishedCount} ${unfinishedCount === 1 ? 'set is' : 'sets are'} not completed. They won't be saved.`
        }
        confirmLabel={filledUnticked > 0 ? 'Mark filled sets done and finish' : 'Finish'}
        extraLabel={filledUnticked > 0 ? 'Finish without them' : undefined}
        onExtra={
          filledUnticked > 0
            ? () => {
                setFinishConfirmVisible(false);
                void runFinish();
              }
            : undefined
        }
        cancelLabel="Keep going"
        busy={finishing}
        onCancel={() => setFinishConfirmVisible(false)}
        onConfirm={() => {
          if (filledUnticked > 0) {
            finishWithFilledSets();
            return;
          }
          setFinishConfirmVisible(false);
          void runFinish();
        }}
        testID="finish-confirm"
      />

      <ConfirmSheet
        visible={emptyFinishVisible}
        title="Nothing to save yet"
        body="No sets are completed, so there is nothing to save. Keep going, or discard this workout."
        confirmLabel="Discard workout"
        cancelLabel="Keep going"
        destructive
        onCancel={() => setEmptyFinishVisible(false)}
        onConfirm={() => {
          setEmptyFinishVisible(false);
          void discardWorkout();
        }}
        testID="empty-finish-confirm"
      />

      <ConfirmSheet
        visible={dropConfirmVisible}
        title="Drop this exercise?"
        body={`"${activeEx?.name ?? 'This exercise'}" leaves this workout. Nothing logged in other exercises is lost.`}
        confirmLabel="Drop"
        cancelLabel="Cancel"
        destructive
        onCancel={() => setDropConfirmVisible(false)}
        onConfirm={() => {
          setDropConfirmVisible(false);
          removeActive();
        }}
        testID="drop-exercise-confirm"
      />

      <ConfirmSheet
        visible={discardConfirmVisible}
        title="Discard workout?"
        body="Everything logged in this session will be lost. Workouts you saved earlier are not affected."
        confirmLabel="Hold to discard"
        cancelLabel="Keep training"
        destructive
        holdToConfirm
        onCancel={() => setDiscardConfirmVisible(false)}
        onConfirm={() => {
          setDiscardConfirmVisible(false);
          void discardWorkout();
        }}
        testID="discard-confirm"
      />

      <WorkoutNoteSheet
        visible={noteSheetVisible}
        note={draft.sessionNote ?? ''}
        onSave={updateSessionNote}
        onClose={() => setNoteSheetVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  capNotice: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 8,
    padding: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    zIndex: 50,
  },
  capNoticeText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  bodyWrap: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 56,
  },
  addExerciseBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  addExerciseText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  sessionFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  linkBtn: {
    minHeight: 44,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13.5,
    color: Colors.textSecondary,
  },
  discardBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13.5,
    color: Colors.dangerDark,
  },
});
