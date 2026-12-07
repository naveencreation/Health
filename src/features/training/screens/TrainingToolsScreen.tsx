import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import {
  calculateE1rm,
  calculateTargetLoadFromRpe,
  rirToRpe,
  rpeToRir,
  roundToStep,
} from '@/services/domain/trainingMath';
import { displayToKg, kgToDisplay, WeightUnit } from '@/utils/units';
import { PlateStrip } from '../components/PlateStrip';
import { useTraining } from '../hooks/useTraining';
import { calculateBarbellPlates } from '../services/plateCalculator';
import { calculateWarmupRamp } from '../services/warmupCalculator';

type ToolTab = 'e1rm' | 'plates' | 'warmup' | 'rpe';

export interface TrainingToolsScreenProps {
  onBack: () => void;
  backLabel?: string;
  hideHeader?: boolean;
}

const TOOL_MODES: {
  id: ToolTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'plates', label: 'Plates', icon: 'disc-outline' },
  { id: 'warmup', label: 'Warm-up', icon: 'flame-outline' },
  { id: 'e1rm', label: '1RM', icon: 'calculator-outline' },
  { id: 'rpe', label: 'RPE load', icon: 'speedometer-outline' },
];

export const TrainingToolsScreen: React.FC<TrainingToolsScreenProps> = ({
  onBack,
  hideHeader = false,
  backLabel = 'Back to training',
}) => {
  const { userGoals } = useGoals();
  const { activeGym, settings } = useTraining();
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const weightStepInUnit =
    weightUnit === 'lbs' ? (settings?.weightStepLb ?? 5) : (settings?.weightStepKg ?? 2.5);

  const [tab, setTab] = useState<ToolTab>('plates');
  const [weightStr, setWeightStr] = useState(() => (weightUnit === 'lbs' ? '185' : '80'));
  const [weightDirty, setWeightDirty] = useState(false);

  useEffect(() => {
    if (!weightDirty) {
      setWeightStr(weightUnit === 'lbs' ? '185' : '80');
    }
  }, [weightDirty, weightUnit]);
  const [repsStr, setRepsStr] = useState('8');
  const [rpeStr, setRpeStr] = useState('8.5');
  const [optionalRpe, setOptionalRpe] = useState('');
  const [targetReps, setTargetReps] = useState('5');

  const weightNum = Math.max(0, parseFloat(weightStr) || 0);
  const weightKg = displayToKg(weightNum, weightUnit);
  const repsNum = Math.max(1, Math.min(30, parseInt(repsStr, 10) || 1));
  const rpeNum = Math.max(6, Math.min(10, parseFloat(rpeStr) || 8));

  const parsedOptionalRpe = Number(optionalRpe);
  const validOptionalRpe =
    optionalRpe.trim() === '' ||
    (Number.isFinite(parsedOptionalRpe) &&
      parsedOptionalRpe >= 6.5 &&
      parsedOptionalRpe <= 10 &&
      Number.isInteger(parsedOptionalRpe * 2));
  const parsedTargetRpe = Number(rpeStr);
  const validTargetRpe =
    rpeStr.trim() !== '' &&
    Number.isFinite(parsedTargetRpe) &&
    parsedTargetRpe >= 6.5 &&
    parsedTargetRpe <= 10 &&
    Number.isInteger(parsedTargetRpe * 2);
  const parsedTargetReps = Number(targetReps);
  const validTargetReps =
    targetReps.trim() !== '' &&
    Number.isInteger(parsedTargetReps) &&
    parsedTargetReps >= 1 &&
    parsedTargetReps <= 12;
  const e1rm = useMemo(
    () =>
      calculateE1rm(
        weightNum,
        repsNum,
        optionalRpe.trim() && validOptionalRpe ? parsedOptionalRpe : undefined
      ),
    [repsNum, weightNum, optionalRpe, parsedOptionalRpe, validOptionalRpe]
  );
  const targetLoad =
    validTargetRpe && validTargetReps
      ? calculateTargetLoadFromRpe(weightNum, parsedTargetReps, parsedTargetRpe, weightStepInUnit)
      : null;
  const plateResult = useMemo(
    () => calculateBarbellPlates(weightKg, activeGym),
    [activeGym, weightKg]
  );
  const warmupRamp = useMemo(() => calculateWarmupRamp(weightKg, activeGym), [activeGym, weightKg]);

  return (
    <View style={styles.container} testID="training-tools-screen">
      {!hideHeader ? (
        <SubScreenHeader title="Training tools" backLabel={backLabel} onBack={onBack} />
      ) : null}

      <View style={styles.modeWrap}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={TOOL_MODES.map(m => ({ value: m.id, label: m.label }))}
          testID="tools-mode"
        />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.label}>
            {tab === 'rpe' ? `Estimated 1RM (${weightUnit})` : `Working weight (${weightUnit})`}
          </Text>
          <TextInput
            keyboardType="decimal-pad"
            value={weightStr}
            onChangeText={t => {
              setWeightDirty(true);
              setWeightStr(t);
            }}
            style={styles.input}
            testID="tools-weight-input"
          />

          {tab === 'e1rm' ? (
            <>
              <Text style={styles.label}>Reps</Text>
              <TextInput
                keyboardType="number-pad"
                value={repsStr}
                onChangeText={setRepsStr}
                style={styles.input}
                testID="tools-reps-input"
              />
              <Text style={styles.label}>RPE (optional, 6.5–10 in 0.5 steps)</Text>
              <TextInput
                accessibilityLabel="Optional RPE"
                keyboardType="decimal-pad"
                value={optionalRpe}
                onChangeText={setOptionalRpe}
                style={styles.input}
                testID="tools-optional-rpe-input"
              />
              {!validOptionalRpe ? (
                <Text style={styles.errorText}>Enter an RPE from 6.5 to 10 in 0.5 steps.</Text>
              ) : null}
              {validOptionalRpe ? (
                <View style={styles.resultBox}>
                  <Text style={styles.resultBig}>
                    {e1rm} {weightUnit}
                  </Text>
                  <Text style={styles.resultSub}>
                    Estimated 1-Rep Max ({optionalRpe.trim() ? 'RPE-adjusted' : 'Epley'})
                  </Text>
                </View>
              ) : null}
              {validOptionalRpe &&
                [100, 90, 85, 80, 75, 70, 60].map(pct => (
                  <View key={pct} style={styles.tableRow}>
                    <Text style={styles.tableLeft}>{pct}% 1RM</Text>
                    <Text style={styles.tableRight}>
                      {roundToStep((e1rm * pct) / 100, weightStepInUnit)} {weightUnit}
                    </Text>
                  </View>
                ))}
            </>
          ) : null}

          {tab === 'plates' ? (
            <View style={styles.sectionStack}>
              <Text style={styles.resultSub}>
                Using active gym ({activeGym.name} ·{' '}
                {weightUnit === 'lbs'
                  ? `${kgToDisplay(plateResult.barKg, 'lbs')} lbs (${plateResult.barKg} kg)`
                  : `${plateResult.barKg} kg`}{' '}
                bar)
              </Text>
              <PlateStrip weightKg={weightKg} weightUnit={weightUnit} activeGym={activeGym} />
              <Text style={styles.resultSub}>
                Loaded total:{' '}
                {weightUnit === 'lbs'
                  ? `${kgToDisplay(plateResult.loadedKg, 'lbs')} lbs (${plateResult.loadedKg} kg)`
                  : `${plateResult.loadedKg} kg`}{' '}
                {plateResult.exact
                  ? '(Exact)'
                  : weightUnit === 'lbs'
                    ? `(Closest: ${kgToDisplay(plateResult.nearestLowerKg, 'lbs')} / ${kgToDisplay(plateResult.nearestHigherKg, 'lbs')} lbs)`
                    : `(Closest: ${plateResult.nearestLowerKg} / ${plateResult.nearestHigherKg} kg)`}
              </Text>
            </View>
          ) : null}

          {tab === 'warmup' ? (
            <View style={styles.sectionStack}>
              {warmupRamp.length === 0 ? (
                <Text style={styles.resultSub}>
                  Enter a working weight above bar weight (
                  {weightUnit === 'lbs'
                    ? `${kgToDisplay(activeGym.barKg, 'lbs')} lbs`
                    : `${activeGym.barKg} kg`}
                  ) to compute warm-ups.
                </Text>
              ) : (
                warmupRamp.map(step => (
                  <View key={step.pct} style={styles.tableRow}>
                    <Text style={styles.tableLeft}>{step.pct}% warm-up</Text>
                    <Text style={styles.tableRight}>
                      {weightUnit === 'lbs' ? kgToDisplay(step.weightKg, 'lbs') : step.weightKg}{' '}
                      {weightUnit} × {step.reps}
                    </Text>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {tab === 'rpe' ? (
            <View style={styles.sectionStack}>
              <Text style={styles.label}>Target reps (1–12)</Text>
              <TextInput
                accessibilityLabel="Target reps"
                keyboardType="number-pad"
                value={targetReps}
                onChangeText={setTargetReps}
                style={styles.input}
                testID="tools-target-reps-input"
              />
              {!validTargetReps ? (
                <Text style={styles.errorText}>Enter a whole number from 1 to 12.</Text>
              ) : null}
              <Text style={styles.label}>Target RPE (6.5–10 in 0.5 steps)</Text>
              <TextInput
                accessibilityLabel="Target RPE"
                keyboardType="decimal-pad"
                value={rpeStr}
                onChangeText={setRpeStr}
                style={styles.input}
                testID="tools-target-rpe-input"
              />
              {!validTargetRpe ? (
                <Text style={styles.errorText}>Enter an RPE from 6.5 to 10 in 0.5 steps.</Text>
              ) : null}
              {targetLoad !== null ? (
                <View style={styles.resultBox}>
                  <Text style={styles.resultBig} testID="tools-target-load">
                    {targetLoad}
                    {` ${weightUnit}`}
                  </Text>
                  <Text style={styles.resultSub}>Estimated target load</Text>
                  <Text style={styles.resultBig}>{rpeToRir(rpeNum)} RIR</Text>
                  <Text style={styles.resultSub}>
                    Reps in reserve · Back-convert: RPE {rirToRpe(rpeToRir(rpeNum))}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modeWrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  errorText: {
    ...Typography.bodySm,
    color: Colors.error,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 10,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  resultBox: {
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 14,
    alignItems: 'center',
    gap: 2,
    marginVertical: 4,
  },
  resultBig: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    color: Colors.trainingDark,
  },
  resultSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tableLeft: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  tableRight: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionStack: {
    gap: 10,
    marginTop: 4,
  },
});
