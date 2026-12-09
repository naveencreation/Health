import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NumberRoll, PressableScale, StaggerIn } from '@/components/motion';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Chip } from '@/components/common/Chip';
import { EmptyState } from '@/components/common/EmptyState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { parseDateString, toDateString } from '@/utils/dateUtils';
import { TrainingLineChart } from '../components/TrainingLineChart';
import { formatSessionDate } from '../services/trainingFormat';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import {
  buildExerciseSessionStats,
  ExerciseSessionStat,
  filterByRange,
  linearSlope,
  TREND_RANGES,
  TrendRange,
} from '../services/exerciseSessionStats';

export interface ExerciseProgressScreenProps {
  exerciseId: string;
  onBack: () => void;
  backLabel?: string;
}

type SeriesKey = 'e1rm' | 'heaviest' | 'reps' | 'volume' | 'sets';

interface SeriesDef {
  key: SeriesKey;
  label: string;
  unit: string;
  /** Weight series are stored in kg and converted for display. */
  isWeight: boolean;
  get: (s: ExerciseSessionStat) => number;
}

const DAY_MS = 86400000;
const MIN_POINTS = 3;

const roundTo = (v: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

export const ExerciseProgressScreen: React.FC<ExerciseProgressScreenProps> = ({
  exerciseId,
  onBack,
  backLabel = 'Back to strength progress',
}) => {
  const { userGoals } = useGoals();
  const { sessions, customExercises } = useTraining();
  const [range, setRange] = useState<TrendRange>('90D');
  const [seriesKey, setSeriesKey] = useState<SeriesKey | null>(null);
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);

  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const def = getCatalogExerciseById(exerciseId, customExercises);
  const bodyWeightKg = resolveGoals(userGoals).currentWeightKg;
  const type = def?.exerciseType ?? 'weight_reps';

  const allStats = useMemo(
    () =>
      buildExerciseSessionStats(
        { id: exerciseId, exerciseType: type, bwFactor: def?.bwFactor },
        sessions,
        bodyWeightKg
      ),
    [bodyWeightKg, def?.bwFactor, exerciseId, sessions, type]
  );

  const seriesDefs = useMemo<SeriesDef[]>(() => {
    const defs: SeriesDef[] = [];
    if (type === 'weight_reps') {
      defs.push(
        {
          key: 'e1rm',
          label: 'Est. 1RM',
          unit: weightUnit,
          isWeight: true,
          get: s => s.bestE1rmKg,
        },
        {
          key: 'heaviest',
          label: 'Heaviest set',
          unit: weightUnit,
          isWeight: true,
          get: s => s.heaviestKg,
        }
      );
    }
    defs.push({
      key: 'reps',
      label: 'Most reps',
      unit: 'reps',
      isWeight: false,
      get: s => s.bestReps,
    });
    defs.push({
      key: 'volume',
      label: type === 'weight_reps' ? 'Volume' : 'Total reps',
      unit: type === 'weight_reps' ? weightUnit : 'reps',
      isWeight: type === 'weight_reps',
      get: s => (type === 'weight_reps' ? s.volumeKg : s.totalReps),
    });
    defs.push({
      key: 'sets',
      label: 'Sets',
      unit: 'sets',
      isWeight: false,
      get: s => s.sets.length,
    });
    // Only series with at least two real values are worth charting
    return defs.filter(d => allStats.filter(s => d.get(s) > 0).length >= 2);
  }, [allStats, type, weightUnit]);

  const series = seriesDefs.find(d => d.key === seriesKey) ?? seriesDefs[0];

  // Fall back to wider ranges until at least three points exist
  const view = useMemo(() => {
    if (!series) return null;
    const all = allStats
      .map(s => ({ stat: s, date: s.date, v: series.get(s) }))
      .filter(p => p.v > 0);
    let idx = TREND_RANGES.indexOf(range);
    let list = filterByRange(all, TREND_RANGES[idx]);
    while (list.length < MIN_POINTS && idx < TREND_RANGES.length - 1) {
      idx += 1;
      list = filterByRange(all, TREND_RANGES[idx]);
    }
    const display = (v: number) => (series.isWeight ? kgToDisplay(v, weightUnit) : v);
    return {
      usedRange: TREND_RANGES[idx],
      pts: list.map((p, i) => ({
        key: `${p.stat.sessionId}_${i}`,
        date: p.date,
        label: formatSessionDate(p.date).replace(/ \d{4}$/, ''),
        value: roundTo(display(p.v), series.isWeight ? 1 : 0),
        raw: display(p.v),
        stat: p.stat,
      })),
    };
  }, [allStats, range, series, weightUnit]);

  const pts = view?.pts ?? [];
  const focus = Math.min(pickedIdx ?? pts.length - 1, pts.length - 1);
  const focusPt = pts[focus];
  const first = pts[0];
  const last = pts[pts.length - 1];

  const fmt = (v: number) => String(series?.isWeight ? roundTo(v, 1) : Math.round(v));

  const summary = useMemo(() => {
    if (pts.length === 0) return null;
    const ys = pts.map(p => p.raw);
    const t0 = parseDateString(pts[0].date).getTime();
    const xs = pts.map(p => Math.round((parseDateString(p.date).getTime() - t0) / DAY_MS));
    const days = Math.max(1, xs[xs.length - 1]);
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const slope = linearSlope(xs, ys);
    const monthly = days > 45;
    const per = monthly ? 30 : 7;
    const change = slope * per;
    const steady = pts.length < 3 || Math.abs(slope * days) < 0.02 * mean;
    return {
      mean,
      best: Math.max(...ys),
      delta: ys[ys.length - 1] - ys[0],
      change,
      monthly,
      steady,
      sentence:
        pts.length < 3
          ? 'Log it a couple more times in this period to see a trend.'
          : steady
            ? 'Steady over this period'
            : `${change > 0 ? 'Up' : 'Down'} about ${fmt(Math.abs(change))} ${series?.unit} a ${monthly ? 'month' : 'week'}`,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, series]);

  const when = (date: string) => {
    const diff = Math.round(
      (parseDateString(toDateString(new Date())).getTime() - parseDateString(date).getTime()) /
        DAY_MS
    );
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return formatSessionDate(date);
  };

  return (
    <View style={styles.container} testID="exercise-progress-screen">
      <SubScreenHeader title={def?.name ?? exerciseId} backLabel={backLabel} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content}>
        {!series || !view || pts.length === 0 || !focusPt || !first || !last || !summary ? (
          <EmptyState
            icon="analytics-outline"
            title="Not enough data yet"
            body="Log this exercise a couple more times to see a trend."
          />
        ) : (
          <StaggerIn style={styles.stack}>
            {seriesDefs.length > 1 ? (
              <ScrollView
                key="series"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {seriesDefs.map(d => (
                  <Chip
                    key={d.key}
                    label={d.label}
                    hitTarget
                    selected={d.key === series.key}
                    tone={d.key === series.key ? 'trainingSolid' : 'neutral'}
                    onPress={() => {
                      setSeriesKey(d.key);
                      setPickedIdx(null);
                    }}
                  />
                ))}
              </ScrollView>
            ) : null}

            <View key="read" style={styles.readout}>
              <View style={styles.bigRow}>
                <NumberRoll
                  value={focusPt.value}
                  format={n => fmt(n)}
                  style={[Typography.headlineLg, styles.tnum]}
                />
                <Text style={styles.unit}>{series.unit}</Text>
              </View>
              <Text style={styles.deltaLine} testID="progress-readout">
                <Text style={summary.delta > 0 ? styles.good : styles.muted}>
                  {summary.delta > 0 ? '+' : ''}
                  {fmt(summary.delta)} {series.unit}
                </Text>
                <Text style={styles.muted}>
                  {' · '}
                  {pickedIdx != null ? when(focusPt.date) : view.usedRange}
                </Text>
              </Text>
            </View>

            <View key="chart" style={styles.card}>
              <TrainingLineChart
                points={pts.map(p => ({ key: p.key, label: p.label, value: p.value }))}
                selectedIndex={focus}
                onSelect={setPickedIdx}
                formatValue={v => String(v)}
                height={210}
                accessibilityLabel={`${series.label} over time in ${series.unit}. Tap a point to read it.`}
                testID="progress-chart"
              />
            </View>

            <SegmentedControl
              key="range"
              value={range}
              onChange={r => {
                setRange(r);
                setPickedIdx(null);
              }}
              options={TREND_RANGES.map(r => ({ label: r, value: r }))}
            />

            <Text key="sentence" style={styles.sentence}>
              {summary.sentence}
            </Text>

            <View key="summary" style={[styles.card, styles.noGap]}>
              <SummaryRow
                label="Trend"
                value={
                  summary.steady
                    ? 'Steady'
                    : `${summary.change > 0 ? '+' : '-'}${fmt(Math.abs(summary.change))}/${summary.monthly ? 'mo' : 'wk'}`
                }
              />
              <SummaryRow
                label="Change in this period"
                value={`${summary.delta > 0 ? '+' : ''}${fmt(summary.delta)} ${series.unit}`}
              />
              <SummaryRow label="Best" value={`${fmt(summary.best)} ${series.unit}`} />
              <SummaryRow label="Average" value={`${fmt(summary.mean)} ${series.unit}`} />
              <SummaryRow label="Entries" value={String(pts.length)} last />
            </View>

            <Text key="hint" style={styles.hint}>
              Tap a point or a row to see each day.
            </Text>

            <View key="history" style={styles.historyBlock}>
              <Text style={styles.eyebrow}>HISTORY</Text>
              <View style={[styles.card, styles.noGap]}>
                {[...pts].reverse().map((p, i) => {
                  const idx = pts.length - 1 - i;
                  const prev = pts[idx - 1];
                  const d = prev ? p.raw - prev.raw : null;
                  return (
                    <PressableScale
                      key={p.key}
                      onPress={() => setPickedIdx(idx)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: idx === focus }}
                      accessibilityLabel={`${formatSessionDate(p.date)}, ${fmt(p.raw)} ${series.unit}`}
                      style={[styles.histRow, idx === focus && styles.histRowOn]}
                      testID={`progress-row-${idx}`}
                    >
                      <Text style={styles.histDate}>{formatSessionDate(p.date)}</Text>
                      <Text style={[styles.histVal, styles.tnum]}>
                        {fmt(p.raw)} {series.unit}
                      </Text>
                      <Text
                        style={[styles.histDelta, styles.tnum, d != null && d > 0 && styles.good]}
                      >
                        {d == null ? '' : `${d > 0 ? '+' : ''}${fmt(d)}`}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          </StaggerIn>
        )}
      </ScrollView>
    </View>
  );
};

const SummaryRow: React.FC<{ label: string; value: string; last?: boolean }> = ({
  label,
  value,
  last,
}) => (
  <View style={[styles.sumRow, last && styles.sumRowLast]}>
    <Text style={styles.sumLabel}>{label}</Text>
    <Text style={[styles.sumValue, styles.tnum]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  stack: { gap: 12 },
  chipRow: { gap: 8 },
  readout: { gap: 2 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  unit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textSecondary },
  deltaLine: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, fontVariant: ['tabular-nums'] },
  good: { color: Colors.success },
  muted: { color: Colors.textSecondary },
  tnum: { fontVariant: ['tabular-nums'] },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    elevation: 0,
  },
  noGap: { paddingVertical: 4 },
  sentence: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  hint: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
  },
  historyBlock: { gap: 8 },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  sumRowLast: { borderBottomWidth: 0 },
  sumLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.textSecondary },
  sumValue: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  histRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  histRowOn: { backgroundColor: Colors.trainingLight },
  histDate: {
    width: 96,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  histVal: { flex: 1, fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  histDelta: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
});
