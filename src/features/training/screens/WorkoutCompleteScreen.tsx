import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  InteractionManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Confetti } from '@/components/motion/Confetti';
import { CountUp } from '@/components/motion/CountUp';
import { HeadlineReveal } from '@/components/motion/HeadlineReveal';
import { StaggerIn } from '@/components/motion/StaggerIn';
import { fireHaptic } from '@/components/motion/haptic';
import Animated from 'react-native-reanimated';
import { Enter, MotionDurations } from '@/theme/motion';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { useOverlayActions } from '@/navigation/OverlayContext';
import { sumMeals } from '@/services/domain/nutritionMath';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { BODY_MAP_PATHS } from '../data/bodyMapPaths';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { computeMuscleStats } from '../services/muscleAnalytics';
import { KcalExplainerSheet } from '../components/KcalExplainerSheet';
import { BodyMap } from '../components/BodyMap';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import {
  buildWeeklyWorkoutBuckets,
  computeWeeklyTrainingStreak,
} from '../services/trainingAnalytics';
import { formatRestClock, formatVolume } from '../services/trainingFormat';
import { pickFinishHeadline } from '../services/finishHeadline';
import {
  MuscleId,
  PrRecordKind,
  Routine,
  SessionFeeling,
  WorkoutSession,
} from '../types/training.types';

const NOTE_SAVE_DEBOUNCE_MS = 800;
const BODY_MAP_HEIGHT = 92;

/** The width BodyMap will render at, so its placeholder holds the same space. */
function bodyMapWidth(sex: 'male' | 'female', side: 'front' | 'back'): number {
  const data = BODY_MAP_PATHS[sex]?.[side] ?? BODY_MAP_PATHS.male.front;
  const [, , vbW, vbH] = data.viewBox.split(/\s+/).map(Number);
  return vbW && vbH
    ? Math.round((BODY_MAP_HEIGHT * vbW) / vbH)
    : Math.round(BODY_MAP_HEIGHT * 0.52);
}

/** Pick the tile's font size from the final text so it never has to be re-fitted while counting. */
function tileFontSize(finalText: string): number {
  const n = finalText.length;
  return n <= 6 ? 22 : n === 7 ? 19 : n === 8 ? 17 : 15;
}

/** Turns a finished session into a reusable routine (working sets only; warm-ups skipped). */
function routineFromSession(session: WorkoutSession): Routine {
  return {
    id: `routine_${Date.now().toString(36)}`,
    name: session.name,
    archived: false,
    exercises: session.exercises.map(ex => {
      const working = ex.sets.filter(st => st.done && st.kind !== 'W');
      const reps = working.map(st => st.reps).filter((r): r is number => typeof r === 'number');
      const lastWeight = [...working]
        .reverse()
        .find(st => typeof st.weightKg === 'number')?.weightKg;
      return {
        exerciseId: ex.exerciseId,
        sets: Math.max(1, working.length),
        repMin: reps.length ? Math.min(...reps) : (ex.repMin ?? 8),
        repMax: reps.length ? Math.max(...reps) : (ex.repMax ?? 12),
        restSec: ex.restSec,
        targetWeightKg: lastWeight && lastWeight > 0 ? lastWeight : undefined,
        notes: ex.notes,
      };
    }),
    updatedAt: new Date().toISOString(),
  };
}

const FEELINGS: { id: SessionFeeling; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'okay', label: 'Solid' },
  { id: 'hard', label: 'Tough' },
];

const PR_LABELS: Record<PrRecordKind, string> = {
  weight: 'WEIGHT',
  e1rm: 'e1RM',
  volume: 'VOLUME',
  rep_ladder: 'REP LADDER',
  bw_reps: 'BW REPS',
};

export const WorkoutCompleteScreen: React.FC = () => {
  const { userGoals } = useGoals();
  const { dailyLogs, todayStr, isDailyLogHydrated, setSelectedDate } = useDailyLog();
  const { openModal } = useOverlayActions();
  const {
    saveSession,
    saveRoutine,
    settings,
    customExercises = [],
    sessions = [],
    updateSettings,
  } = useTraining();
  const { completedSummary, clearCompletedSummary } = useTrainingSession();

  const [feeling, setFeeling] = useState<SessionFeeling | undefined>(
    completedSummary?.session.feeling
  );
  const [note, setNote] = useState(completedSummary?.session.note ?? '');
  const [explainerVisible, setExplainerVisible] = useState(false);
  const [routineSaved, setRoutineSaved] = useState(false);
  const savedRef = useRef({
    feeling: completedSummary?.session.feeling,
    note: completedSummary?.session.note ?? '',
  });
  const [fallbackNowMs] = useState(() => Date.now());

  const exerciseLookup = useMemo(() => {
    const map: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const ex of [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)]) {
      map[ex.id] = { primaryMuscle: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles };
    }
    return map;
  }, [customExercises]);

  const session = completedSummary?.session;
  const musclesWorked = useMemo(() => {
    if (!session) return [];
    const nowMs = Date.parse(session.endedAt) || Date.parse(session.startedAt) || fallbackNowMs;
    return computeMuscleStats([session], exerciseLookup, 7, nowMs, settings.muscleSetTarget)
      .filter(m => m.sets > 0)
      .sort((a, b) => b.sets - a.sets);
  }, [exerciseLookup, fallbackNowMs, session, settings.muscleSetTarget]);

  const { prs } = completedSummary ?? { prs: [] };
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const heatTiers = useMemo(() => {
    const out: Partial<Record<MuscleId, 0 | 1 | 2 | 3 | 4>> = {};
    for (const m of musclesWorked) {
      out[m.id] = m.sets >= 4 ? 4 : m.sets >= 2 ? 3 : 2;
    }
    return out;
  }, [musclesWorked]);

  const persistRef = useRef<(f: SessionFeeling | undefined, n: string) => void>(() => {});
  const latestRef = useRef({ feeling, note });
  useEffect(() => {
    latestRef.current = { feeling, note };
  }, [feeling, note]);

  // Leaving the screen (Back, or starting a new workout) must not drop a pending note
  useEffect(() => () => persistRef.current(latestRef.current.feeling, latestRef.current.note), []);

  // Save the note shortly after typing stops; onBlur saves immediately
  useEffect(() => {
    const timer = setTimeout(() => persistRef.current(feeling, note), NOTE_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [feeling, note]);

  // Large celebration (M17): one confetti burst when the session set a PR or hit the weekly goal.
  const hitWeeklyGoal = useMemo(() => {
    if (!session) return false;
    const goal = Math.max(1, settings.weeklyWorkoutGoal || 3);
    const others = sessions.filter(s => s.id !== session.id);
    const without = buildWeeklyWorkoutBuckets(others, 1)[0]?.workouts ?? 0;
    const withThis = buildWeeklyWorkoutBuckets([...others, session], 1)[0]?.workouts ?? 0;
    return withThis > without && withThis === goal;
  }, [session, sessions, settings.weeklyWorkoutGoal]);
  const celebrate = prs.length > 0 || hitWeeklyGoal;
  const streakWeeks = useMemo(
    () =>
      session
        ? computeWeeklyTrainingStreak(
            [...sessions.filter(s => s.id !== session.id), session],
            Math.max(1, settings.weeklyWorkoutGoal || 3)
          )
        : 0,
    [session, sessions, settings.weeklyWorkoutGoal]
  );
  const headline = pickFinishHeadline({
    prCount: prs.length,
    weeklyGoalReached: hitWeeklyGoal,
    streakWeeks,
    isFirstWorkout: !!session && sessions.every(s => s.id === session.id || s.deleted),
  });
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const celebratedRef = useRef(false);
  // The count-ups, headline and stagger own the first frames, and the save + context updates from
  // finish() land in the same window. The body maps and the confetti wait until that has settled.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const handle = InteractionManager.runAfterInteractions(() => setSettled(true));
    return () => handle.cancel();
  }, []);
  useEffect(() => {
    if (!settled || !celebrate || celebratedRef.current) return;
    celebratedRef.current = true;
    fireHaptic('success');
    fireHaptic('heavy');
    setConfettiTrigger(1);
  }, [celebrate, settled]);

  if (!completedSummary || !session) return null;

  const proteinGoal = userGoals.targetProtein || BIOMETRIC_DEFAULTS.targetProtein;
  const proteinToday = sumMeals(dailyLogs[todayStr]?.meals ?? []).protein;
  const proteinRemaining = Math.max(0, Math.ceil(proteinGoal - proteinToday));

  const persist = (nextFeeling: SessionFeeling | undefined, nextNote: string) => {
    const trimmed = nextNote.trim();
    if (nextFeeling === savedRef.current.feeling && trimmed === savedRef.current.note) return;
    savedRef.current = { feeling: nextFeeling, note: trimmed };
    void saveSession({
      ...session,
      feeling: nextFeeling,
      note: trimmed || undefined,
      updatedAt: new Date().toISOString(),
    });
  };
  persistRef.current = persist;

  const handleDone = async () => {
    persist(feeling, note);
    clearCompletedSummary();
  };

  // The context applies the toggle from today onward (past days keep what they counted)
  const handleToggleAddBack = (enabled: boolean) => {
    updateSettings({ addWorkoutKcalToBudget: enabled });
  };

  const handleSaveRoutine = () => {
    saveRoutine(routineFromSession(session));
    setRoutineSaved(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex1} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.hero} testID="workout-complete-hero">
            <View style={styles.heroDeco} pointerEvents="none" />
            {headline.key === 'pr' ? (
              <View style={styles.trophyBadge}>
                <Ionicons name="trophy" size={34} color={Colors.training} />
              </View>
            ) : null}
            <View style={styles.eyebrowRow}>
              <Text style={styles.eyebrow}>WORKOUT LOGGED</Text>
              {headline.pill ? (
                <View style={styles.prPill} testID="workout-complete-pill">
                  <Ionicons name="trophy" size={12} color={Colors.warningDark} />
                  <Text style={styles.prPillText}>{headline.pill}</Text>
                </View>
              ) : null}
            </View>
            <HeadlineReveal
              lines={[headline.headline]}
              textStyle={styles.heroTitle}
              style={styles.heroTitleWrap}
              testID="workout-complete-headline"
            />
            <Text style={styles.heroSub}>{headline.body}</Text>
            <Text style={styles.heroName} numberOfLines={1}>
              {session.name}
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <StatTile label="Duration" to={session.durationSec} format={formatRestClock} />
            <StatTile label="Sets" to={session.completedSets} format={String} />
            <StatTile
              label="Volume"
              to={session.totalVolumeKg}
              format={n => formatVolume(n, weightUnit)}
            />
          </View>

          <StaggerIn style={styles.stack} testID="workout-complete-stack">
            {prs.length > 0 ? (
              <View style={styles.card} testID="workout-complete-prs">
                <Text style={styles.cardTitle}>New records</Text>
                {prs.slice(0, 5).map((pr, idx) => (
                  <View key={`${pr.exerciseId}-${pr.kind}-${idx}`} style={styles.prRow}>
                    <View style={styles.prIcon}>
                      <Ionicons name="trophy" size={16} color={Colors.warningDark} />
                    </View>
                    <Text style={styles.prText}>
                      {pr.exerciseName} · {PR_LABELS[pr.kind]} (
                      {pr.kind === 'bw_reps'
                        ? `BW × ${pr.reps}`
                        : `${kgToDisplay(pr.weightKg, weightUnit)} ${weightUnit} × ${pr.reps}`}
                      )
                    </Text>
                  </View>
                ))}
                {prs.length > 5 ? (
                  <Text style={styles.kcalMeta}>+{prs.length - 5} more</Text>
                ) : null}
              </View>
            ) : null}

            {musclesWorked.length > 0 ? (
              <View style={styles.card} testID="workout-complete-muscles-card">
                <Text style={styles.cardTitle}>Muscles worked</Text>
                <View style={styles.bodyMapRow}>
                  {(['front', 'back'] as const).map(side =>
                    settled ? (
                      <Animated.View key={side} entering={Enter.fade(MotionDurations.standard)}>
                        <BodyMap
                          sex={settings.bodyMapSex ?? 'male'}
                          side={side}
                          mode="heat"
                          heatTiers={heatTiers}
                          height={BODY_MAP_HEIGHT}
                        />
                      </Animated.View>
                    ) : (
                      <View
                        key={side}
                        style={{
                          width: bodyMapWidth(settings.bodyMapSex ?? 'male', side),
                          height: BODY_MAP_HEIGHT,
                        }}
                      />
                    )
                  )}
                </View>
                <View style={styles.muscleChips}>
                  {musclesWorked.map(m => (
                    <Chip
                      key={m.id}
                      label={`${m.label} · ${m.sets} ${m.sets === 1 ? 'set' : 'sets'}`}
                      tone="training"
                    />
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.card} testID="workout-complete-kcal-card">
              <View style={styles.kcalHeader}>
                <Text style={styles.cardTitle}>Energy estimate</Text>
                <Pressable
                  onPress={() => setExplainerVisible(true)}
                  style={styles.linkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="How the calories were estimated"
                >
                  <Text style={styles.linkText}>How estimated?</Text>
                </Pressable>
              </View>
              <View
                style={styles.kcalRow}
                testID="workout-complete-kcal-tile"
                accessible
                accessibilityLabel={`Calories: ~${session.estimatedNetKcal} kcal, Estimated`}
              >
                <CountUp
                  to={session.estimatedNetKcal}
                  format={n => `~${n}`}
                  style={[styles.statValue, { color: Colors.primary }]}
                  numberOfLines={1}
                  testID="workout-complete-kcal-tile-value"
                />
                <Text style={styles.statUnit}> kcal</Text>
                <Text style={styles.statTag}> Estimated</Text>
              </View>
              <Text style={styles.kcalMeta}>
                {session.overlapStepsKcal > 0
                  ? `${session.overlapStepsKcal} kcal removed because your step count already covers it · `
                  : ''}
                {settings.addWorkoutKcalToBudget
                  ? `${session.countedKcal} kcal added to daily budget`
                  : 'Not added to your daily budget'}
              </Text>
            </View>

            {isDailyLogHydrated ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Log food for today"
                testID="workout-protein-hint"
                style={[styles.card, styles.proteinCard]}
                onPress={() => {
                  void (async () => {
                    await handleDone();
                    setSelectedDate(todayStr);
                    openModal({ type: 'foodLog' });
                  })();
                }}
              >
                <Text style={[styles.cardTitle, styles.proteinText]}>Nutrition nudge</Text>
                <Text style={[Typography.bodyMd, styles.proteinText]}>
                  {proteinRemaining > 0
                    ? `You have ${proteinRemaining} g protein left today · Tap to log`
                    : 'Your protein goal is met today · Tap to log food'}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>How did it feel?</Text>
              <View style={styles.feelRow}>
                {FEELINGS.map(f => {
                  const active = feeling === f.id;
                  return (
                    <Chip
                      key={f.id}
                      label={f.label}
                      selected={active}
                      tone={active ? 'trainingSolid' : 'neutral'}
                      style={styles.feelChip}
                      testID={`feeling-${f.id}`}
                      onPress={() => {
                        setFeeling(f.id);
                        persist(f.id, note);
                      }}
                    />
                  );
                })}
              </View>
              <TextInput
                value={note}
                onChangeText={setNote}
                onBlur={() => persist(feeling, note)}
                placeholder="Optional note about this session"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Session note"
                style={styles.noteInput}
                multiline
                testID="workout-complete-note"
              />
            </View>

            <Button
              variant="secondary"
              icon={routineSaved ? 'checkmark' : 'bookmark-outline'}
              label={routineSaved ? 'Saved as routine' : 'Save as routine'}
              disabled={routineSaved}
              onPress={handleSaveRoutine}
              testID="workout-complete-save-routine"
            />
          </StaggerIn>
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Button
            variant="training"
            label="Done"
            fullWidth
            onPress={() => void handleDone()}
            testID="workout-complete-done-btn"
          />
        </SafeAreaView>
      </KeyboardAvoidingView>

      <KcalExplainerSheet
        visible={explainerVisible}
        session={session}
        addWorkoutKcalToBudget={settings.addWorkoutKcalToBudget}
        onToggleAddToBudget={handleToggleAddBack}
        onClose={() => setExplainerVisible(false)}
      />
      {settled ? <Confetti trigger={confettiTrigger} /> : null}
    </SafeAreaView>
  );
};

const StatTile: React.FC<{
  label: string;
  /** Numeric value counted up from 0 on first view (M3). */
  to: number;
  format: (n: number) => string;
  unit?: string;
  valueColor?: string;
  tag?: string;
  testID?: string;
}> = ({ label, to, format, unit, valueColor, tag, testID }) => (
  <View
    style={styles.statTile}
    testID={testID}
    accessible
    accessibilityLabel={`${label}: ${format(to)}${unit ? ` ${unit}` : ''}${tag ? `, ${tag}` : ''}`}
  >
    <Text style={styles.statLabel}>{label}</Text>
    <View style={styles.statValueRow}>
      <CountUp
        to={to}
        format={format}
        style={[
          styles.tileValue,
          { fontSize: tileFontSize(format(to)) },
          valueColor ? { color: valueColor } : null,
        ]}
        numberOfLines={1}
        testID={testID ? `${testID}-value` : undefined}
      />
      {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
    </View>
    {tag ? <Text style={styles.statTag}>{tag}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 24 },
  hero: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
    paddingRight: 16,
    gap: 6,
    overflow: 'hidden',
  },
  heroDeco: {
    position: 'absolute',
    left: -50,
    bottom: -70,
    width: 170,
    height: 170,
    borderRadius: 85,
    elevation: 0,
    backgroundColor: Colors.trainingLight,
  },
  trophyBadge: {
    position: 'absolute',
    right: 16,
    top: 16,
    width: 76,
    height: 76,
    borderRadius: 38,
    elevation: 0,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 1,
    color: Colors.textSecondary,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: Colors.warningLight,
  },
  prPillText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.warningDark },
  heroTitleWrap: { maxWidth: 230, marginTop: 4 },
  heroTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 28,
    lineHeight: 31,
    color: Colors.textPrimary,
  },
  heroSub: {
    maxWidth: 250,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  heroName: {
    marginTop: 4,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statTile: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 2,
  },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline' },
  statValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 32,
    lineHeight: 38,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  stack: { gap: 14 },
  tileValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statValueRow: { flexDirection: 'row', alignItems: 'baseline' },
  statUnit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  statLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  statTag: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: Colors.textMuted },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  cardTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  muscleChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bodyMapRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: 4,
  },
  proteinCard: { backgroundColor: Colors.proteinLight, borderColor: Colors.proteinBorder },
  proteinText: { color: Colors.proteinDark },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    elevation: 0,
    backgroundColor: Colors.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    flex: 1,
  },
  kcalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.training },
  kcalBig: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.primary },
  kcalMeta: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  feelRow: { flexDirection: 'row', gap: 8 },
  feelChip: { flex: 1, justifyContent: 'center' },
  noteInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 68,
    textAlignVertical: 'top',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
