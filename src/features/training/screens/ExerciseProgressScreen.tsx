import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { EmptyState } from '@/components/common/EmptyState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { TrainingLineChart } from '../components/TrainingLineChart';
import { formatSessionDate } from '../services/trainingFormat';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { buildExerciseTrendPoints } from '../services/trainingAnalytics';

export interface ExerciseProgressScreenProps {
  exerciseId: string;
  onBack: () => void;
  backLabel?: string;
}

export const ExerciseProgressScreen: React.FC<ExerciseProgressScreenProps> = ({
  exerciseId,
  onBack,
  backLabel = 'Back to strength progress',
}) => {
  const { userGoals } = useGoals();
  const { sessions, customExercises } = useTraining();
  const [monthsStr, setMonthsStr] = useState<'3' | '6' | '12'>('6');
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);

  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const def = getCatalogExerciseById(exerciseId, customExercises);
  const activeSessions = useMemo(() => sessions.filter(s => !s.deleted), [sessions]);
  const points = useMemo(
    () => buildExerciseTrendPoints(exerciseId, activeSessions, Number(monthsStr)),
    [activeSessions, exerciseId, monthsStr]
  );

  const linePoints = useMemo(
    () =>
      points.map(p => ({
        key: p.date,
        label: formatSessionDate(p.date).replace(/ \d{4}$/, ''),
        value: kgToDisplay(p.bestE1rmKg, weightUnit),
      })),
    [points, weightUnit]
  );
  const selectedIdx = Math.min(pickedIdx ?? linePoints.length - 1, linePoints.length - 1);
  const selectedPoint = linePoints[selectedIdx];

  return (
    <View style={styles.container}>
      <SubScreenHeader title={def?.name ?? exerciseId} backLabel={backLabel} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content}>
        <SegmentedControl
          value={monthsStr}
          onChange={v => {
            setMonthsStr(v as '3' | '6' | '12');
            setPickedIdx(null);
          }}
          options={[
            { value: '3', label: '3 months' },
            { value: '6', label: '6 months' },
            { value: '12', label: '12 months' },
          ]}
        />

        {points.length === 0 ? (
          <EmptyState
            icon="analytics-outline"
            title="No data in window"
            body="Log working sets for this exercise to chart estimated 1RM progress."
          />
        ) : (
          <>
            <View style={styles.chartCard}>
              <Text style={styles.cardTitle}>Estimated 1RM ({weightUnit})</Text>
              {selectedPoint ? (
                <Text style={styles.readout} testID="progress-readout">
                  {selectedPoint.label} · {selectedPoint.value} {weightUnit}
                </Text>
              ) : null}
              <TrainingLineChart
                points={linePoints}
                selectedIndex={selectedIdx}
                onSelect={setPickedIdx}
                formatValue={v => String(v)}
                accessibilityLabel={`Estimated 1RM over time in ${weightUnit}. Tap a point to read it.`}
                testID="progress-chart"
              />
            </View>

            <View style={styles.listCard}>
              <Text style={styles.cardTitle}>Session history</Text>
              {[...points].reverse().map(pt => (
                <View key={pt.date} style={styles.row}>
                  <Text style={styles.rowDate}>{formatSessionDate(pt.date)}</Text>
                  <Text style={styles.rowVal}>
                    e1RM {kgToDisplay(pt.bestE1rmKg, weightUnit)} {weightUnit} · Peak{' '}
                    {kgToDisplay(pt.bestWeightKg, weightUnit)} {weightUnit}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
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
    gap: 14,
    paddingBottom: 40,
  },
  chartCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  readout: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  listCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowDate: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  rowVal: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
