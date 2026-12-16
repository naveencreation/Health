import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NumberRoll } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { Immersive } from './immersiveStyles';
import type { DayImpact, MealTotals } from './types';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

function Metric({
  label,
  value,
  unit,
  dot,
  testID,
}: {
  label: string;
  value: number;
  unit: string;
  dot?: string;
  testID: string;
}) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label} ${value} ${unit}`}>
      <View style={styles.labelRow}>
        {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
        <Text style={styles.label}>{label}</Text>
      </View>
      <View style={styles.valueRow}>
        <NumberRoll value={value} format={fmt} style={styles.value} testID={testID} />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

/** Big calories number, then the four-column macro grid. */
export function ResultMetrics({
  totals,
  approximate,
}: {
  totals: MealTotals;
  approximate?: boolean;
}) {
  return (
    <View style={styles.grid}>
      <View
        style={styles.big}
        accessible
        accessibilityLabel={`Calories ${totals.calories} kilocalories`}
      >
        <Text style={styles.label}>Calories</Text>
        <View style={styles.valueRow}>
          {approximate ? <Text style={styles.bigValue}>~</Text> : null}
          <NumberRoll
            value={totals.calories}
            format={fmt}
            style={styles.bigValue}
            testID="total-calories"
          />
          <Text style={styles.bigUnit}>kcal</Text>
        </View>
      </View>
      <Metric
        label="Protein"
        value={totals.protein}
        unit="g"
        dot={Colors.protein}
        testID="total-protein"
      />
      <Metric label="Carbs" value={totals.carbs} unit="g" dot={Colors.carbs} testID="total-carbs" />
      <Metric label="Fat" value={totals.fat} unit="g" dot={Colors.fat} testID="total-fat" />
      <Metric label="Fiber" value={totals.fiber} unit="g" testID="total-fiber" />
    </View>
  );
}

function Track({ before, meal, color }: { before: number; meal: number; color: string }) {
  const b = Math.max(0, Math.min(1, before));
  const m = Math.max(0, Math.min(1 - b, meal));
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { left: 0, width: `${b * 100}%`, backgroundColor: color }]} />
      <View
        style={[
          styles.fill,
          { left: `${b * 100}%`, width: `${m * 100}%`, backgroundColor: color, opacity: 0.45 },
        ]}
      />
    </View>
  );
}

/** Glass panel: what this meal does to the day. */
export function DayImpactPanel({
  impact,
  totals,
  notes,
}: {
  impact: DayImpact;
  totals: MealTotals;
  notes?: string;
}) {
  const allowance = Math.max(1, impact.allowance);
  const left = Math.round(impact.allowance - impact.consumedBefore - totals.calories);
  const proteinAfter = Math.round(impact.proteinBefore + totals.protein);
  const target = Math.max(1, impact.proteinTarget);
  return (
    <View style={styles.panel}>
      <View style={styles.panelHead}>
        <Text style={styles.panelTitle}>Your day after this</Text>
      </View>
      <View style={styles.dayRow}>
        <View style={styles.dayText}>
          <Text style={styles.dayLabel}>Calories</Text>
          <Text style={styles.dayLabel}>
            <Text style={styles.dayStrong}>{fmt(left)}</Text>
            {` left of ${fmt(impact.allowance)}`}
          </Text>
        </View>
        <Track
          before={impact.consumedBefore / allowance}
          meal={totals.calories / allowance}
          color={Colors.primary}
        />
      </View>
      <View style={styles.dayRow}>
        <View style={styles.dayText}>
          <Text style={styles.dayLabel}>Protein</Text>
          <Text style={styles.dayLabel}>
            <Text style={styles.dayStrong}>{fmt(proteinAfter)}</Text>
            {` of ${fmt(impact.proteinTarget)} g`}
          </Text>
        </View>
        <Track
          before={impact.proteinBefore / target}
          meal={totals.protein / target}
          color={Colors.protein}
        />
      </View>
      {notes ? <Text style={styles.notes}>{notes}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { marginTop: 26, flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 },
  big: { width: '100%' },
  metric: { width: '25%' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Immersive.white72 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  value: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: Immersive.white,
  },
  unit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Immersive.white72,
    marginLeft: 1,
  },
  bigValue: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -1.6,
    color: Immersive.white,
  },
  bigUnit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 18,
    color: Immersive.white72,
    marginLeft: 4,
  },
  panel: { marginTop: 22, borderRadius: 18, backgroundColor: Immersive.glass2, padding: 16 },
  panelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Immersive.white },
  dayRow: { marginTop: 12 },
  dayText: { flexDirection: 'row', justifyContent: 'space-between' },
  dayLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Immersive.white72 },
  dayStrong: { fontFamily: Fonts.urbanist.bold, color: Immersive.white },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Immersive.track,
    marginTop: 6,
    overflow: 'hidden',
  },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3 },
  notes: {
    marginTop: 10,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    lineHeight: 21,
    color: Immersive.white72,
  },
});
