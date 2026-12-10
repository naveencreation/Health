import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CountUp, PressableScale, StaggerIn } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { EmptyState } from '@/components/common/EmptyState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { calculateE1rm } from '@/services/domain/trainingMath';
import { fmtCompact } from '@/utils/format';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { MuscleId } from '../types/training.types';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { computeMuscleStats } from '../services/muscleAnalytics';
import { computeWeeklyTrainingStreak } from '../services/trainingAnalytics';
import { buildVolumeRangeBuckets, VOLUME_RANGES, VolumeRangeId } from '../services/volumeRanges';
import { TrainingBarChart } from '../components/TrainingBarChart';

export interface StrengthAnalyticsScreenProps {
  onBack: () => void;
  backLabel?: string;
  onSelectExerciseProgress: (exerciseId: string) => void;
  onOpenHeatmap: () => void;
  hideHeader?: boolean;
}

export const StrengthAnalyticsScreen: React.FC<StrengthAnalyticsScreenProps> = ({
  onBack,
  onSelectExerciseProgress,
  onOpenHeatmap,
  hideHeader = false,
  backLabel = 'Back to training',
}) => {
  const { userGoals } = useGoals();
  const { sessions, customExercises, settings } = useTraining();
  const [nowMs] = useState(() => Date.now());
  const [rangeId, setRangeId] = useState<VolumeRangeId>('3m');
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const activeRange = VOLUME_RANGES.find(r => r.id === rangeId) ?? VOLUME_RANGES[1];
  const activeSessions = useMemo(() => sessions.filter(s => !s.deleted), [sessions]);
  const buckets = useMemo(
    () => buildVolumeRangeBuckets(activeSessions, rangeId, new Date(nowMs)),
    [activeSessions, nowMs, rangeId]
  );
  const goalWorkouts = Math.max(1, settings.weeklyWorkoutGoal || 3);
  const volumeData = useMemo(
    () =>
      buckets.map(b => ({
        key: b.startDate,
        label: b.label,
        value: kgToDisplay(b.volumeKg, weightUnit),
      })),
    [buckets, weightUnit]
  );
  const freqData = useMemo(
    () =>
      buckets.map(b => ({
        key: b.startDate,
        label: b.label,
        value: b.avgPerWeek,
        reachedGoal: b.avgPerWeek >= goalWorkouts,
      })),
    [buckets, goalWorkouts]
  );
  const streakWeeks = useMemo(
    () => computeWeeklyTrainingStreak(activeSessions, Math.max(1, settings.weeklyWorkoutGoal || 3)),
    [activeSessions, settings.weeklyWorkoutGoal]
  );

  const catalog = useMemo(
    () => [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
    [customExercises]
  );

  const lookup = useMemo(() => {
    const out: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const c of catalog) {
      out[c.id] = { primaryMuscle: c.primaryMuscle, secondaryMuscles: c.secondaryMuscles };
    }
    return out;
  }, [catalog]);

  const muscleStats = useMemo(
    () => computeMuscleStats(activeSessions, lookup, 7, nowMs, settings.muscleSetTarget ?? 10),
    [activeSessions, lookup, nowMs, settings.muscleSetTarget]
  );
  // Only meaningful once there is a few sessions of data
  const underTrained = useMemo(
    () => (activeSessions.length >= 3 ? muscleStats.filter(m => m.underTrained) : []),
    [activeSessions.length, muscleStats]
  );
  const trainedMuscles = useMemo(
    () =>
      muscleStats
        .filter(m => m.sets > 0)
        .sort((a, b) => b.sets - a.sets)
        .slice(0, 6),
    [muscleStats]
  );

  const topExercises = useMemo(() => {
    const bestByEx = new Map<
      string,
      { id: string; name: string; bestE1rmKg: number; bestWeightKg: number }
    >();
    for (const s of activeSessions) {
      for (const ex of s.exercises) {
        if (ex.exerciseType !== 'weight_reps' && ex.exerciseType !== 'bodyweight_reps') continue;
        for (const st of ex.sets) {
          if (!st.done || st.kind === 'W') continue;
          const w = Number(st.weightKg) || 0;
          if (ex.exerciseType === 'bodyweight_reps' && w <= 0) continue;
          const r = Number(st.reps) || 0;
          const e1rm = calculateE1rm(w, r, st.rpe);
          const cur = bestByEx.get(ex.exerciseId);
          if (!cur || e1rm > cur.bestE1rmKg || w > cur.bestWeightKg) {
            bestByEx.set(ex.exerciseId, {
              id: ex.exerciseId,
              name: ex.name,
              bestE1rmKg: Math.max(cur?.bestE1rmKg ?? 0, e1rm),
              bestWeightKg: Math.max(cur?.bestWeightKg ?? 0, w),
            });
          }
        }
      }
    }
    return [...bestByEx.values()].sort((a, b) => b.bestE1rmKg - a.bestE1rmKg).slice(0, 8);
  }, [activeSessions]);

  return (
    <View style={styles.container} testID="strength-analytics-screen">
      {!hideHeader ? (
        <SubScreenHeader title="Strength progress" backLabel={backLabel} onBack={onBack} />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <StaggerIn style={styles.stack} testID="strength-stack">
          <SegmentedControl
            value={rangeId}
            onChange={setRangeId}
            options={VOLUME_RANGES.map(r => ({ value: r.id, label: r.label }))}
            testID="strength-range"
          />

          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <CountUp to={activeSessions.length} style={styles.kpiVal} />
              <Text style={styles.kpiLabel}>Total sessions</Text>
            </View>
            <View style={styles.kpiCard}>
              <CountUp to={streakWeeks} format={n => `${n} wk`} style={styles.kpiVal} />
              <Text style={styles.kpiLabel}>
                Week streak (goal {Math.max(1, settings.weeklyWorkoutGoal || 3)}/wk)
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{activeRange.title}</Text>
            <TrainingBarChart
              data={volumeData}
              formatValue={v => `${v >= 1000 ? fmtCompact(v) : Math.round(v)} ${weightUnit}`}
              accessibilityLabel={`${activeRange.title}, ${activeRange.granularity === 'week' ? 'weekly' : 'monthly'} totals in ${weightUnit}`}
              testID="strength-volume-chart"
            />
          </View>

          <View style={styles.card}>
            <View style={styles.distHeader}>
              <Text style={styles.cardTitle}>Sessions per week</Text>
              <Text style={styles.goalCaption}>Goal: {goalWorkouts}/wk</Text>
            </View>
            <TrainingBarChart
              data={freqData}
              goal={goalWorkouts}
              height={96}
              formatValue={v => String(+v.toFixed(1))}
              accessibilityLabel={`Sessions per week against a goal of ${goalWorkouts}`}
              testID="strength-frequency-chart"
            />
          </View>

          {trainedMuscles.length > 0 ? (
            <PressableScale
              onPress={onOpenHeatmap}
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel="Muscle groups, open heatmap"
              testID="strength-muscle-distribution"
            >
              <View style={styles.distHeader}>
                <Text style={styles.cardTitle}>Muscle groups (7 days)</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.training} />
              </View>
              <View style={styles.distList}>
                {trainedMuscles.map(m => (
                  <View key={m.id} style={styles.distRow}>
                    <Text style={styles.distLabel}>{m.label}</Text>
                    <View style={styles.distTrack}>
                      <View
                        style={[
                          styles.distFill,
                          { width: `${Math.min(100, Math.round(m.ratio * 100))}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.distVal}>
                      {m.sets}/{m.target}
                    </Text>
                  </View>
                ))}
              </View>
            </PressableScale>
          ) : null}

          {underTrained.length > 0 ? (
            <PressableScale
              onPress={onOpenHeatmap}
              style={styles.balanceBanner}
              accessibilityRole="button"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.balanceTitle}>Muscles to train more (7 days)</Text>
                <Text style={styles.balanceSub}>
                  {underTrained
                    .slice(0, 4)
                    .map(m => m.label)
                    .join(', ')}
                  {underTrained.length > 4 ? ` +${underTrained.length - 4}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.training} />
            </PressableScale>
          ) : null}

          <Text style={styles.sectionTitle}>Lift trends and best est. 1RM</Text>
          {topExercises.length === 0 ? (
            <EmptyState
              icon="trending-up-outline"
              title="No lift history yet"
              body="Log working sets in any workout to unlock estimated 1RM charts."
            />
          ) : (
            <View style={styles.list}>
              {topExercises.map(item => (
                <PressableScale
                  key={item.id}
                  onPress={() => onSelectExerciseProgress(item.id)}
                  style={styles.exRow}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, best est. 1RM ${kgToDisplay(item.bestE1rmKg, weightUnit)} ${weightUnit}`}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exTitle}>{item.name}</Text>
                    <Text style={styles.exSub}>
                      Best weight: {kgToDisplay(item.bestWeightKg, weightUnit)} {weightUnit}
                    </Text>
                  </View>
                  <View style={styles.e1rmPill}>
                    <Text style={styles.e1rmText}>
                      Est. 1RM {kgToDisplay(item.bestE1rmKg, weightUnit)} {weightUnit}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                </PressableScale>
              ))}
            </View>
          )}
        </StaggerIn>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  stack: { gap: 12 },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  goalCaption: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    alignItems: 'center',
  },
  kpiVal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.training,
  },
  kpiLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  balanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    padding: 14,
  },
  balanceTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.trainingDark,
  },
  balanceSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  distHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  distList: {
    gap: 8,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distLabel: {
    width: 84,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  distTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.trainingTrack,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.training,
  },
  distVal: {
    width: 44,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  list: {
    gap: 8,
  },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
  },
  exTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  exSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  e1rmPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  e1rmText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
});
