import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Chip } from '@/components/common/Chip';
import { LabelMorph, PressableScale } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { haptics } from '@/utils/haptics';
import { WeightUnit } from '@/utils/units';
import { ExerciseArt } from '../components/ExerciseArt';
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
  doneExerciseIds,
  estimateSessionMinutes,
  lastSessionSummary,
} from '../services/sessionBuilder';
import { EquipmentType, ExerciseDefinition, MuscleId } from '../types/training.types';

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
  onCreateExercise: (name?: string) => void;
  /** Opens the exercise detail without touching the picks. The info button hides when absent. */
  onOpenExercise?: (id: string) => void;
}

type Row =
  | { type: 'header'; key: string; title: string }
  | { type: 'exercise'; key: string; ex: ExerciseDefinition }
  | { type: 'more'; key: string };

export const startLabelFor = (count: number): string =>
  count > 0 ? `START · ${count} ${count === 1 ? 'EXERCISE' : 'EXERCISES'}` : 'PICK AN EXERCISE';

/** Train step 2 of 2: an auto-picked session you can add to, drop from and reorder. */
export const TrainBuildScreen: React.FC<TrainBuildScreenProps> = ({
  muscles = [],
  kind = 'focus',
  backLabel = 'Back',
  onBack,
  onStarted,
  onCreateExercise,
  onOpenExercise,
}) => {
  const { sessions, customExercises, exerciseOverrides, activeGym } = useTraining();
  const { userGoals } = useGoals();
  const { start } = useStartWorkout();
  const unit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleId | null>(null);
  const [equipFilter, setEquipFilter] = useState<EquipmentType | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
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

  const pool = useMemo(() => {
    if (kind === 'cardio') return buildCardioPool(allExercises);
    const available = searchExercises({ exercises: allExercises, myGymOnly: true, gym: activeGym });
    return buildFocusPool(available, muscles, done);
  }, [activeGym, allExercises, done, kind, muscles]);

  const suggested = useMemo(() => {
    if (kind === 'cardio') {
      const hit = pool.find(e => done.has(e.id)) ?? pool[0];
      return hit ? [hit.id] : [];
    }
    return defaultPicks(pool, muscles, done, undefined, { beginnerMode });
  }, [beginnerMode, done, kind, muscles, pool]);

  const [picks, setPicks] = useState<string[]>(() => suggested);

  const togglePick = useCallback((id: string) => {
    haptics.selection();
    setPicks(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }, []);

  const move = (id: string, delta: -1 | 1) => {
    haptics.selection();
    setPicks(prev => {
      const i = prev.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const searching = query.trim().length > 0;

  const visible = useMemo(() => {
    let list = searching ? searchExercises({ exercises: allExercises, query }) : pool;
    if (muscleFilter)
      list = list.filter(
        e => e.primaryMuscle === muscleFilter || e.secondaryMuscles.includes(muscleFilter)
      );
    if (equipFilter) list = list.filter(e => e.equipment === equipFilter);
    return list;
  }, [allExercises, equipFilter, muscleFilter, pool, query, searching]);

  const equipmentOptions = useMemo(
    () => Array.from(new Set(pool.map(e => e.equipment))).sort(),
    [pool]
  );

  const rows = useMemo<Row[]>(() => {
    if (visible.length === 0) return [];
    const mk = (ex: ExerciseDefinition): Row => ({ type: 'exercise', key: ex.id, ex });
    if (searching) {
      return [{ type: 'header', key: 'h-results', title: 'Results' }, ...visible.map(mk)];
    }
    const sug = visible.filter(e => suggested.includes(e.id));
    const primary = visible.filter(
      e =>
        !suggested.includes(e.id) &&
        (muscles.length === 0 || kind !== 'focus' || muscles.includes(e.primaryMuscle))
    );
    const also = visible.filter(e => !suggested.includes(e.id) && !primary.includes(e));
    const out: Row[] = [];
    if (beginnerMode && kind === 'focus' && sug.length > 0 && !showMore) {
      return [
        { type: 'header', key: 'h-sug', title: 'Suggested for you' },
        ...sug.map(mk),
        { type: 'more', key: 'more' },
      ];
    }
    if (sug.length) {
      out.push({ type: 'header', key: 'h-sug', title: 'Suggested for you' }, ...sug.map(mk));
    }
    if (primary.length) {
      out.push(
        { type: 'header', key: 'h-more', title: sug.length ? 'More options' : 'All exercises' },
        ...primary.map(mk)
      );
    }
    if (also.length) {
      out.push(
        {
          type: 'header',
          key: 'h-also',
          title: `Also works ${muscles.map(m => labelOf(m).toLowerCase()).join(', ')}`,
        },
        ...also.map(mk)
      );
    }
    return out;
  }, [beginnerMode, kind, muscles, searching, showMore, suggested, visible]);

  const handleStart = () => {
    const defs = picks.map(id => byId.get(id)).filter((e): e is ExerciseDefinition => Boolean(e));
    if (defs.length === 0) return;
    const name =
      kind === 'cardio'
        ? 'Cardio'
        : muscles.length > 0
          ? muscles.slice(0, 2).map(labelOf).join(' & ')
          : undefined;
    start({ kind: 'empty', name, initialExercises: defs, onStarted });
  };

  const title = kind === 'cardio' ? 'Cardio' : 'Build your session';
  const hasPicks = picks.length > 0;

  const renderRow = ({ item }: { item: Row }) => {
    if (item.type === 'more') {
      return (
        <PressableScale
          onPress={() => setShowMore(true)}
          style={styles.moreBtn}
          accessibilityRole="button"
          accessibilityLabel="Show more exercises"
          testID="build-show-more"
        >
          <Text style={styles.moreText}>Show more exercises</Text>
          <Ionicons name="chevron-down" size={18} color={Colors.trainingDark} />
        </PressableScale>
      );
    }
    if (item.type === 'header') {
      return (
        <Text style={styles.sectionLabel} accessibilityRole="header">
          {item.title}
        </Text>
      );
    }
    const { ex } = item;
    const on = picks.includes(ex.id);
    const last = lastSessionSummary(ex.id, sessions, unit) ?? labelOf(ex.primaryMuscle);
    return (
      <PressableScale
        onPress={() => togglePick(ex.id)}
        style={[styles.row, on && styles.rowOn]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={`${ex.name}, ${last}`}
        testID={`build-row-${ex.id}`}
      >
        <ExerciseArt slug={ex.slug} equipment={ex.equipment} name={ex.name} size={44} />
        <View style={styles.flex1}>
          <Text style={styles.rowName} numberOfLines={1}>
            {ex.name}
          </Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            {last}
          </Text>
        </View>
        {onOpenExercise ? (
          <PressableScale
            onPress={() => onOpenExercise(ex.id)}
            style={styles.infoBtn}
            accessibilityRole="button"
            accessibilityLabel={`How to do ${ex.name}`}
            testID={`build-info-${ex.id}`}
          >
            <Ionicons name="information-circle-outline" size={22} color={Colors.textSecondary} />
          </PressableScale>
        ) : null}
        <View style={[styles.circle, on && styles.circleOn]}>
          {on ? <Ionicons name="checkmark" size={16} color={Colors.onPrimary} /> : null}
        </View>
      </PressableScale>
    );
  };

  const header = (
    <View style={styles.listHeader}>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={Colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search any exercise…"
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search exercises"
            returnKeyType="search"
            testID="build-search"
          />
          {query ? (
            <PressableScale
              onPress={() => setQuery('')}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </PressableScale>
          ) : null}
        </View>
        <PressableScale
          onPress={() => setPicks(hasPicks ? [] : suggested)}
          style={[styles.squareBtn, hasPicks && styles.squareBtnHot]}
          accessibilityRole="button"
          accessibilityLabel={hasPicks ? 'Clear picks' : 'Restore suggestions'}
          testID="build-reset"
        >
          <Ionicons
            name="refresh"
            size={22}
            color={hasPicks ? Colors.trainingDark : Colors.textSecondary}
          />
        </PressableScale>
        <PressableScale
          onPress={() => onCreateExercise(query.trim() || undefined)}
          style={styles.squareBtn}
          accessibilityRole="button"
          accessibilityLabel="Create your own exercise"
          testID="build-create"
        >
          <Ionicons name="add" size={24} color={Colors.textSecondary} />
        </PressableScale>
      </View>

      {muscles.length >= 2 && kind === 'focus' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {muscles.map(m => (
            <Chip
              key={m}
              label={labelOf(m)}
              hitTarget
              tone={muscleFilter === m ? 'training' : 'neutral'}
              selected={muscleFilter === m}
              onPress={() => setMuscleFilter(prev => (prev === m ? null : m))}
              testID={`build-muscle-${m}`}
            />
          ))}
        </ScrollView>
      ) : null}

      {equipmentOptions.length > 1 && !searching ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Chip
            label="All"
            hitTarget
            tone={equipFilter === null ? 'training' : 'neutral'}
            selected={equipFilter === null}
            onPress={() => setEquipFilter(null)}
            testID="build-equip-all"
          />
          {equipmentOptions.map(eq => (
            <Chip
              key={eq}
              label={eq}
              hitTarget
              tone={equipFilter === eq ? 'training' : 'neutral'}
              selected={equipFilter === eq}
              onPress={() => setEquipFilter(prev => (prev === eq ? null : eq))}
              testID={`build-equip-${eq}`}
            />
          ))}
        </ScrollView>
      ) : null}

      {!searching && suggested.length > 0 ? (
        <Text style={styles.hint}>
          We picked a session for you. Tap to add or drop any of the {suggested.length}.
        </Text>
      ) : null}

      {picks.length >= 2 ? (
        <View style={styles.orderCard} testID="build-order-card">
          <PressableScale
            onPress={() => setOrderOpen(v => !v)}
            style={styles.orderHead}
            accessibilityRole="button"
            accessibilityState={{ expanded: orderOpen }}
            accessibilityLabel={`Your session, ${picks.length} exercises. ${orderOpen ? 'Hide' : 'Show'} order`}
            testID="build-order-toggle"
          >
            <Text style={styles.orderTitle}>Your session · {picks.length}</Text>
            <Text style={styles.orderLink}>{orderOpen ? 'Done' : 'Reorder'}</Text>
          </PressableScale>
          {orderOpen
            ? picks.map((id, i) => {
                const ex = byId.get(id);
                if (!ex) return null;
                return (
                  <View key={id} style={styles.orderRow}>
                    <Text style={styles.orderNum}>{i + 1}</Text>
                    <Text style={styles.orderName} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <PressableScale
                      onPress={() => move(id, -1)}
                      disabled={i === 0}
                      style={[styles.orderBtn, i === 0 && styles.dim]}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${ex.name} up`}
                      testID={`build-up-${id}`}
                    >
                      <Ionicons name="chevron-up" size={20} color={Colors.textSecondary} />
                    </PressableScale>
                    <PressableScale
                      onPress={() => move(id, 1)}
                      disabled={i === picks.length - 1}
                      style={[styles.orderBtn, i === picks.length - 1 && styles.dim]}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${ex.name} down`}
                      testID={`build-down-${id}`}
                    >
                      <Ionicons name="chevron-down" size={20} color={Colors.textSecondary} />
                    </PressableScale>
                    <PressableScale
                      onPress={() => togglePick(id)}
                      style={styles.orderBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${ex.name}`}
                      testID={`build-remove-${id}`}
                    >
                      <Ionicons name="close" size={20} color={Colors.textSecondary} />
                    </PressableScale>
                  </View>
                );
              })
            : null}
        </View>
      ) : null}
    </View>
  );

  const empty = searching ? (
    <View style={styles.empty} testID="build-empty">
      <Text style={styles.emptyTitle}>No exercises match</Text>
      <PressableScale
        onPress={() => onCreateExercise(query.trim())}
        style={styles.emptyLink}
        accessibilityRole="button"
        accessibilityLabel="Create it as your own instead"
      >
        <Text style={styles.emptyLinkText}>Create it as your own instead</Text>
      </PressableScale>
    </View>
  ) : (
    <View style={styles.empty} testID="build-empty">
      <Text style={styles.emptyTitle}>Nothing for this focus yet</Text>
      <Text style={styles.emptyBody}>
        Go back and pick a muscle with exercises in your library.
      </Text>
    </View>
  );

  return (
    <View style={styles.root} testID="train-build-screen">
      <SubScreenHeader title={title} subtitle="Step 2 of 2" onBack={onBack} backLabel={backLabel} />
      <FlatList
        style={styles.flex1}
        data={rows}
        keyExtractor={r => r.key}
        renderItem={renderRow}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        initialNumToRender={14}
        windowSize={7}
      />
      <View style={styles.startBar}>
        {hasPicks ? (
          <Text style={styles.summary} testID="build-summary">
            {`${picks.length} ${picks.length === 1 ? 'exercise' : 'exercises'} · ~${estimateSessionMinutes(picks.length)} min`}
          </Text>
        ) : null}
        <PressableScale
          onPress={handleStart}
          disabled={!hasPicks}
          size="large"
          haptic="medium"
          style={[styles.startBtn, !hasPicks && styles.startBtnOff]}
          accessibilityRole="button"
          accessibilityState={{ disabled: !hasPicks }}
          accessibilityLabel={
            hasPicks
              ? `Start workout with ${picks.length} ${picks.length === 1 ? 'exercise' : 'exercises'}`
              : 'Pick an exercise'
          }
          testID="build-start"
        >
          <LabelMorph
            label={startLabelFor(picks.length)}
            style={[styles.startText, !hasPicks && styles.startTextOff]}
            testID="build-start-label"
          />
        </PressableScale>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  listHeader: { gap: 10, paddingBottom: 4 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  clearBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  squareBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    elevation: 0,
  },
  squareBtnHot: { backgroundColor: Colors.trainingLight, borderColor: Colors.trainingBorder },
  chipRow: { gap: 8, paddingVertical: 2 },
  hint: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  orderCard: {
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    paddingHorizontal: 12,
  },
  orderHead: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  orderLink: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
  orderRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 4 },
  orderNum: {
    width: 22,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  orderName: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  orderBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.3 },
  sectionLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 10,
  },
  infoBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  moreBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  moreText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.trainingDark },
  summary: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    textAlign: 'center',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  rowOn: { borderColor: Colors.training, backgroundColor: Colors.trainingLight },
  rowName: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
  rowSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: Colors.borderMedium,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  circleOn: { backgroundColor: Colors.training, borderColor: Colors.training },
  empty: { alignItems: 'center', paddingVertical: 32, gap: 6 },
  emptyTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  emptyBody: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  emptyLink: { minHeight: 44, justifyContent: 'center' },
  emptyLinkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.trainingDark },
  startBar: {
    padding: 12,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  startBtn: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
  },
  startBtnOff: { backgroundColor: Colors.surfaceContainer },
  startText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    letterSpacing: 0.5,
    color: Colors.onPrimary,
  },
  startTextOff: { color: Colors.textMuted },
});
