import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { PressableScale, StaggerIn } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { haptics } from '@/utils/haptics';
import { ExerciseArt } from '../components/ExerciseArt';
import { ExercisePick } from '../components/ExercisePick';
import { ExercisePickerSheet } from '../components/sheets/ExercisePickerSheet';
import { SheetRow } from '../components/sheets/SheetRow';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { useLocalStore } from '../hooks/useLocalStore';
import { isLiftingBeginner, prefsStore } from '../services/trainingLocal';
import { applyExerciseVisibility, searchExercises } from '../services/exerciseSearch';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import {
  buildCardioPool,
  buildFocusPool,
  defaultPicks,
  defaultTargetFor,
  doneExerciseIds,
  estimateSessionMinutes,
} from '../services/sessionBuilder';
import { ExerciseDefinition, MuscleId } from '../types/training.types';

const MUSCLE_LABELS = new Map<string, string>(MUSCLE_METADATA.map(m => [m.id, m.label]));
const labelOf = (m: string) => MUSCLE_LABELS.get(m) ?? m;

export type TrainBuildKind = 'focus' | 'cardio';

export interface TrainBuildScreenProps {
  /** Muscles chosen in step 1. Empty when opened from "Pick exercises". */
  muscles?: MuscleId[];
  kind?: TrainBuildKind;
  backLabel?: string;
  onBack: () => void;
  /** Runs once the workout really started (also after the conflict sheet resolves). */
  onStarted: () => void;
  /** Kept for the hub's wiring; creating an exercise is no longer offered on this screen. */
  onCreateExercise?: (name?: string) => void;
  /** Opens the exercise detail without touching the picks. The info button hides when absent. */
  onOpenExercise?: (id: string) => void;
}

type Sheet = { type: 'actions' | 'swap'; id: string } | { type: 'add' } | null;

/** "Chest, shoulders & triceps": sentence case, the last two joined with an ampersand. */
export function sessionNameFor(muscles: string[]): string {
  const names = muscles.map((m, i) => (i === 0 ? labelOf(m) : labelOf(m).toLowerCase()));
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Train step 2 of 2: a preview of the workout you are about to start. */
export const TrainBuildScreen: React.FC<TrainBuildScreenProps> = ({
  muscles = [],
  kind = 'focus',
  backLabel = 'Back',
  onBack,
  onStarted,
  onOpenExercise,
}) => {
  const { sessions, customExercises, exerciseOverrides, activeGym } = useTraining();
  const { start } = useStartWorkout();

  const [sheet, setSheet] = useState<Sheet>(null);
  const [query, setQuery] = useState('');
  const [sameMuscleOnly, setSameMuscleOnly] = useState(true);
  const [myGymOnly, setMyGymOnly] = useState(false);
  const localPrefs = useLocalStore(prefsStore);
  const beginnerMode = isLiftingBeginner(localPrefs.data.experience);

  const allExercises = useMemo(
    () =>
      applyExerciseVisibility(
        [...customExercises.filter(c => !c.deleted), ...getExerciseCatalog()],
        exerciseOverrides
      ),
    [customExercises, exerciseOverrides]
  );
  const byId = useMemo(() => new Map(allExercises.map(e => [e.id, e])), [allExercises]);
  const done = useMemo(() => doneExerciseIds(sessions), [sessions]);

  const suggested = useMemo(() => {
    if (kind === 'cardio') {
      const pool = buildCardioPool(allExercises);
      const hit = pool.find(e => done.has(e.id)) ?? pool[0];
      return hit ? [hit.id] : [];
    }
    const available = searchExercises({ exercises: allExercises, myGymOnly: true, gym: activeGym });
    const pool = buildFocusPool(available, muscles, done);
    return defaultPicks(pool, muscles, done, undefined, { beginnerMode });
  }, [activeGym, allExercises, beginnerMode, done, kind, muscles]);

  const [picks, setPicks] = useState<string[]>(() => suggested);

  const move = useCallback((id: string, delta: -1 | 1) => {
    haptics.selection();
    setPicks(prev => {
      const i = prev.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }, []);

  const closeSheet = useCallback(() => {
    setSheet(null);
    setQuery('');
    setSameMuscleOnly(true);
    setMyGymOnly(false);
  }, []);

  const remove = (id: string) => {
    haptics.selection();
    setPicks(prev => prev.filter(x => x !== id));
    closeSheet();
  };

  const addPick = (ex: ExerciseDefinition) => {
    haptics.selection();
    setPicks(prev => (prev.includes(ex.id) ? prev : [...prev, ex.id]));
    closeSheet();
  };

  const swapPick = (ex: ExerciseDefinition) => {
    if (sheet?.type !== 'swap') return;
    const target = sheet.id;
    haptics.selection();
    setPicks(prev => (prev.includes(ex.id) ? prev : prev.map(x => (x === target ? ex.id : x))));
    closeSheet();
  };

  const swapTarget = sheet?.type === 'swap' ? byId.get(sheet.id) : undefined;
  const swapResults = useMemo(() => {
    if (!swapTarget) return [];
    const base = searchExercises({
      exercises: allExercises,
      query,
      myGymOnly,
      gym: activeGym,
    }).filter(ex => ex.id === swapTarget.id || !picks.includes(ex.id));
    const candidates = base.filter(ex => ex.id !== swapTarget.id);
    const list = sameMuscleOnly
      ? candidates.filter(ex => ex.primaryMuscle === swapTarget.primaryMuscle)
      : [...candidates].sort(
          (a, b) =>
            (a.primaryMuscle === swapTarget.primaryMuscle ? 0 : 1) -
            (b.primaryMuscle === swapTarget.primaryMuscle ? 0 : 1)
        );
    return list.slice(0, 40);
  }, [activeGym, allExercises, myGymOnly, picks, query, sameMuscleOnly, swapTarget]);

  const defs = picks.map(id => byId.get(id)).filter((e): e is ExerciseDefinition => Boolean(e));
  const hasPicks = defs.length > 0;
  const displayName = kind === 'cardio' ? 'Cardio' : sessionNameFor(muscles) || 'Custom workout';

  const handleStart = () => {
    if (defs.length === 0) return;
    const name =
      kind === 'cardio' ? 'Cardio' : muscles.length > 0 ? sessionNameFor(muscles) : undefined;
    start({ kind: 'empty', name, initialExercises: defs, onStarted });
  };

  const actionIndex = sheet?.type === 'actions' ? picks.indexOf(sheet.id) : -1;
  const actionEx = sheet?.type === 'actions' ? byId.get(sheet.id) : undefined;

  const addRow = (
    <PressableScale
      onPress={() => setSheet({ type: 'add' })}
      style={styles.addRow}
      accessibilityRole="button"
      accessibilityLabel="Add exercise"
      testID="build-add"
    >
      <Ionicons name="add" size={20} color={Colors.trainingDark} />
      <Text style={styles.addText}>Add exercise</Text>
    </PressableScale>
  );

  return (
    <View style={styles.root} testID="train-build-screen">
      <SubScreenHeader
        title={kind === 'cardio' ? 'Your cardio' : 'Your workout'}
        subtitle="Step 2 of 2"
        onBack={onBack}
        backLabel={backLabel}
      />
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.summary} testID="build-summary">
          {displayName}
          {` · ~${estimateSessionMinutes(defs.length)} min`}
        </Text>

        {hasPicks ? (
          <StaggerIn style={styles.list}>
            {defs.map(ex => (
              <View key={ex.id} style={styles.card} testID={`build-card-${ex.id}`}>
                <ExerciseArt slug={ex.slug} equipment={ex.equipment} name={ex.name} size={52} />
                <View style={styles.flex1}>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {ex.name}
                  </Text>
                  <Text style={styles.cardTarget} numberOfLines={1}>
                    {defaultTargetFor(ex)}
                  </Text>
                </View>
                {onOpenExercise ? (
                  <PressableScale
                    onPress={() => onOpenExercise(ex.id)}
                    style={styles.iconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`How to do ${ex.name}`}
                    testID={`build-info-${ex.id}`}
                  >
                    <Ionicons
                      name="information-circle-outline"
                      size={22}
                      color={Colors.textSecondary}
                    />
                  </PressableScale>
                ) : null}
                <PressableScale
                  onPress={() => setSheet({ type: 'actions', id: ex.id })}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`More options for ${ex.name}`}
                  testID={`build-more-${ex.id}`}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={Colors.textSecondary} />
                </PressableScale>
              </View>
            ))}
          </StaggerIn>
        ) : (
          <View style={styles.empty} testID="build-empty">
            <Text style={styles.emptyTitle}>Add exercises to build your workout</Text>
          </View>
        )}
        {addRow}
      </ScrollView>

      <View style={styles.startBar}>
        <Button
          label="Start workout"
          onPress={handleStart}
          disabled={!hasPicks}
          fullWidth
          testID="build-start"
        />
      </View>

      <BottomSheet
        visible={sheet?.type === 'actions' && Boolean(actionEx)}
        onClose={closeSheet}
        title={actionEx?.name ?? ''}
        testID="build-actions-sheet"
      >
        <SheetRow
          icon="swap-horizontal"
          label="Swap exercise"
          onPress={() => sheet?.type === 'actions' && setSheet({ type: 'swap', id: sheet.id })}
          testID="build-action-swap"
        />
        {actionIndex > 0 ? (
          <SheetRow
            icon="arrow-up"
            label="Move up"
            onPress={() => {
              move(picks[actionIndex], -1);
              closeSheet();
            }}
            testID="build-action-up"
          />
        ) : null}
        {actionIndex >= 0 && actionIndex < picks.length - 1 ? (
          <SheetRow
            icon="arrow-down"
            label="Move down"
            onPress={() => {
              move(picks[actionIndex], 1);
              closeSheet();
            }}
            testID="build-action-down"
          />
        ) : null}
        <SheetRow
          icon="trash-outline"
          label="Remove"
          destructive
          onPress={() => sheet?.type === 'actions' && remove(sheet.id)}
          testID="build-action-remove"
        />
      </BottomSheet>

      <ExercisePickerSheet
        visible={sheet?.type === 'swap' && Boolean(swapTarget)}
        mode="swap"
        query={query}
        results={swapResults}
        sameMuscleOnly={sameMuscleOnly}
        myGymOnly={myGymOnly}
        onChangeQuery={setQuery}
        onToggleSameMuscle={() => setSameMuscleOnly(v => !v)}
        onToggleMyGym={() => setMyGymOnly(v => !v)}
        onPick={swapPick}
        onClose={closeSheet}
      />

      <ExercisePick visible={sheet?.type === 'add'} onClose={closeSheet} onPick={addPick} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  summary: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 76,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 10,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    elevation: 0,
  },
  cardName: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  cardTarget: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  addRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.trainingBorder,
    elevation: 0,
  },
  addText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.trainingDark },
  empty: { alignItems: 'center', paddingVertical: 28 },
  emptyTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  startBar: {
    padding: 12,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
