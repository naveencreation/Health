import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { EmptyState } from '@/components/common/EmptyState';
import { useUndoToast } from '@/hooks/useUndoToast';
import { haptics } from '@/utils/haptics';
import { calculateSessionVolumeKg } from '@/services/domain/trainingMath';
import { displayToKg, WeightUnit } from '@/utils/units';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { applyExerciseVisibility } from '../services/exerciseSearch';
import { calculateBarbellPlates } from '../services/plateCalculator';
import { getSupersetBadges } from '../services/supersetHelpers';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { ExerciseStrip } from '../components/ExerciseStrip';
import { ExerciseSessionCard } from '../components/ExerciseSessionCard';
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
import { ExerciseDefinition, SetKind, WorkoutSet } from '../types/training.types';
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
    suggestedTargets,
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
    copyPreviousSet,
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

  const undo = useUndoToast<{ exUid: string; set: WorkoutSet; index: number }>();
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
  const [noteSheetVisible, setNoteSheetVisible] = useState(false);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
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
    const y = setRowYRef.current[setId];
    if (y == null) return;
    scrollRef.current?.scrollTo({
      y: Math.max(0, cardYRef.current + y - SCROLL_LEAD),
      animated: true,
    });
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

  const copyPrev = useCallback(
    (setId: string) => {
      const ex = latest.current.activeEx;
      if (ex) copyPreviousSet(ex.uid, setId);
    },
    [copyPreviousSet]
  );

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
      showUndo({ exUid, set: removed.set, index: removed.index });
      return true;
    },
    [deleteSet, showUndo]
  );
  // The card passes the exercise uid captured at swipe time, not whichever is active ~380 ms later
  const swipeDeleteSet = deleteSetWithUndo;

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
  const applyProgression = useCallback(
    (w: number, r: number) => {
      const ex = latest.current.activeEx;
      if (ex) applyProgressionTarget(ex.uid, w, r);
    },
    [applyProgressionTarget]
  );

  const openAddPicker = useCallback(() => setPickerMode({ type: 'add' }), []);
  const closePicker = useCallback(() => setPickerMode(null), []);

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

  const requestFinish = () => {
    if (finishing) return;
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
  const hasMoreEx = draft.activeExerciseIndex < draft.exercises.length - 1;
  const completeLabel = nextUndone
    ? `Complete set ${nextUndoneIdx + 1}`
    : hasMoreEx
      ? 'Next exercise'
      : 'Finish workout';

  const handleComplete = () => {
    if (nextUndone) toggleDone(nextUndone.id);
    else if (hasMoreEx) setActiveExerciseIndex(draft.activeExerciseIndex + 1);
    else requestFinish();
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
        showOrder={draft.exercises.length > 0}
        hasNote={Boolean(draft.sessionNote)}
        finishing={finishing}
        getElapsedSec={getElapsedSec}
        onMinimize={minimize}
        onTogglePause={togglePause}
        onOpenNote={() => setNoteSheetVisible(true)}
        onOpenOrder={() => setOrderSheetVisible(true)}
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
        onSelect={setActiveExerciseIndex}
        onAddExercise={openAddPicker}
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
                  progressionHint={
                    machineStep == null ? suggestedTargets?.[activeEx.uid] : undefined
                  }
                  activeGym={activeGym}
                  savedNote={exerciseOverrides[activeEx.exerciseId]?.note}
                  highlightedSetId={nextUndone?.id ?? null}
                  canLinkSuperset={hasMoreEx}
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
                  onCopyPrev={copyPrev}
                  onCopyAllPrev={copyAllPrev}
                  onApplyProgression={applyProgression}
                  onOpenKeypad={openKeypad}
                  onOpenSetMenu={openSetMenu}
                  onDeleteSet={swipeDeleteSet}
                  onPressPlates={setPlateModalWeightKg}
                  onSetRowLayout={handleSetRowLayout}
                  onToggleDone={toggleDone}
                />
              </View>

              {draft.exercises.length > 1 ? (
                <View style={styles.upcomingList}>
                  <Text style={styles.upcomingEyebrow}>Session exercises</Text>
                  {draft.exercises.map((ex, idx) => {
                    if (idx === draft.activeExerciseIndex) return null;
                    const doneSets = ex.sets.filter(s => s.done).length;
                    return (
                      <Pressable
                        key={ex.uid}
                        onPress={() => setActiveExerciseIndex(idx)}
                        style={styles.collapsedExCard}
                        accessibilityRole="button"
                        accessibilityLabel={`Switch to ${ex.name}, ${doneSets} of ${ex.sets.length} sets completed`}
                        testID={`collapsed-ex-${ex.uid}`}
                      >
                        <Text style={styles.collapsedExIndex}>{idx + 1}</Text>
                        <View style={styles.collapsedExCopy}>
                          <Text style={styles.collapsedExName} numberOfLines={1}>
                            {ex.name}
                          </Text>
                          <Text style={styles.collapsedExMeta}>
                            {doneSets}/{ex.sets.length} sets completed
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </>
          )}

          <View style={styles.sessionFooterActions}>
            <Text style={styles.footerSummary}>{completedCount} completed sets logged</Text>
            <Pressable
              onPress={() => setDiscardConfirmVisible(true)}
              style={styles.discardBtn}
              accessibilityRole="button"
              accessibilityLabel="Discard workout"
              testID="live-discard-btn"
            >
              <Text style={styles.discardBtnText}>Discard workout</Text>
            </Pressable>
          </View>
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
            message="Set removed"
            bottomOffset={8}
            onUndo={() => {
              if (undo.toast) {
                restoreDeletedSet(undo.toast.exUid, undo.toast.set, undo.toast.index);
                undo.dismiss();
              }
            }}
          />
        ) : null}
      </View>

      <RestDock
        restEndsAtMs={draft.restEndsAtMs ?? null}
        restDurationSec={draft.restDurationSec ?? settings.defaultRestCompoundSec}
        restDoneAtMs={draft.restDoneAtMs ?? null}
        exerciseName={draft.restExerciseName}
        nextSetLabel={nextUndone ? `Set ${nextUndoneIdx + 1}` : undefined}
        onExpired={onRestExpired}
        onAdjust={adjustRest}
        onSkip={skipRest}
        onOpenSettings={openRestSheet}
        vibrate={settings.vibrateAtRestEnd}
      />

      {activeEx ? (
        <LiveActionBar
          completeLabel={completeLabel}
          disabled={finishing}
          onAddSet={() => addSet(activeEx.uid)}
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

      {keypadTarget && keypadEx ? (
        <LiveKeypad
          target={keypadTarget}
          exercise={keypadEx}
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
        body={`${unfinishedCount} ${unfinishedCount === 1 ? 'set is' : 'sets are'} not completed. They won't be saved.`}
        confirmLabel="Finish"
        cancelLabel="Keep going"
        busy={finishing}
        onCancel={() => setFinishConfirmVisible(false)}
        onConfirm={() => {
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
  upcomingList: {
    gap: 8,
  },
  upcomingEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  collapsedExCard: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  collapsedExIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.trainingLight,
    color: Colors.trainingDark,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 24,
  },
  collapsedExCopy: {
    flex: 1,
  },
  collapsedExName: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  collapsedExMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  sessionFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerSummary: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  discardBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  discardBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.dangerDark,
  },
});
