import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import {
  computeMuscleStats,
  HeatmapIntensityTier,
  MuscleVolumeStat,
} from '../services/muscleAnalytics';
import { BodyMap } from '../components/BodyMap';
import { useTraining } from '../hooks/useTraining';
import { MuscleId } from '../types/training.types';

export interface MuscleHeatmapScreenProps {
  onBack: () => void;
  backLabel?: string;
  onBrowseMuscle: (muscle: MuscleId) => void;
}

export const MuscleHeatmapScreen: React.FC<MuscleHeatmapScreenProps> = ({
  onBack,
  onBrowseMuscle,
  backLabel = 'Back to training',
}) => {
  const { sessions, customExercises, settings, updateSettings } = useTraining();
  const [windowDays, setWindowDays] = useState<'7' | '30'>('7');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [inspectedMuscle, setInspectedMuscle] = useState<MuscleVolumeStat | null>(null);
  const [referenceMs] = useState(() => Date.now());

  const exerciseLookup = useMemo(() => {
    const map: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const ex of [...getExerciseCatalog(), ...customExercises]) {
      map[ex.id] = { primaryMuscle: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles };
    }
    return map;
  }, [customExercises]);

  const effectiveNowMs = useMemo(
    () => Math.max(referenceMs, ...sessions.map(s => Date.parse(s.endedAt ?? s.startedAt) || 0)),
    [referenceMs, sessions]
  );

  const stats = useMemo(
    () =>
      computeMuscleStats(
        sessions,
        exerciseLookup,
        Number(windowDays),
        effectiveNowMs,
        settings.muscleSetTarget
      ),
    [effectiveNowMs, exerciseLookup, sessions, settings.muscleSetTarget, windowDays]
  );

  const heatTiers = useMemo(() => {
    const tiers: Partial<Record<MuscleId, HeatmapIntensityTier>> = {};
    for (const s of stats) tiers[s.id] = s.tier;
    return tiers;
  }, [stats]);

  const underTrained = useMemo(() => stats.filter(s => s.underTrained).slice(0, 4), [stats]);

  const handleMusclePress = (id: MuscleId) => {
    const found = stats.find(s => s.id === id) ?? null;
    setInspectedMuscle(found);
  };

  return (
    <View style={styles.root} testID="muscle-heatmap-screen">
      <SubScreenHeader title="Muscle heatmap" backLabel={backLabel} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.controlsRow}>
          <View style={styles.flex1}>
            <SegmentedControl
              value={windowDays}
              onChange={setWindowDays}
              options={[
                { label: '7 days', value: '7' },
                { label: '30 days', value: '30' },
              ]}
            />
          </View>
          <View style={styles.flex1}>
            <SegmentedControl
              value={side}
              onChange={setSide}
              options={[
                { label: 'Front', value: 'front' },
                { label: 'Back', value: 'back' },
              ]}
            />
          </View>
        </View>

        <View style={styles.mapCard}>
          <View style={styles.sexChipRow}>
            {(['male', 'female'] as const).map(sex => (
              <Chip
                key={sex}
                label={sex === 'male' ? 'Male' : 'Female'}
                selected={settings.bodyMapSex === sex}
                onPress={() => updateSettings({ bodyMapSex: sex })}
                testID={`heatmap-sex-${sex}`}
              />
            ))}
          </View>
          <BodyMap
            sex={settings.bodyMapSex}
            side={side}
            mode="heat"
            heatTiers={heatTiers}
            height={280}
            onToggleMuscle={handleMusclePress}
          />
          <View style={styles.legendRow} testID="heatmap-legend">
            {[
              { label: '0', color: Colors.trainingHeat0 },
              { label: '1–4', color: Colors.trainingBorder },
              { label: '5–9', color: Colors.trainingHeat2 },
              { label: '10–14', color: Colors.trainingSecondary },
              { label: '15+ sets', color: Colors.training },
            ].map(step => (
              <View key={step.label} style={styles.legendItem}>
                <Text style={styles.legendLabel}>{step.label}</Text>
                <View style={[styles.legendBar, { backgroundColor: step.color }]} />
              </View>
            ))}
          </View>
          <Text style={[Typography.bodySm, styles.muted]}>
            Tap a muscle to see its working sets and recovery
          </Text>
        </View>

        {underTrained.length > 0 ? (
          <View style={styles.card}>
            <Text style={Typography.headlineSm}>Needs focus ({windowDays}d)</Text>
            <View style={styles.chipRow}>
              {underTrained.map(u => (
                <Chip
                  key={u.id}
                  label={`${u.label} (${u.sets}/${u.target})`}
                  tone="warn"
                  onPress={() => setInspectedMuscle(u)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={Typography.headlineSm}>Volume breakdown ({windowDays}d)</Text>
          <View style={styles.barsList}>
            {stats.map(m => (
              <PressableScale
                key={m.id}
                onPress={() => setInspectedMuscle(m)}
                style={styles.barRow}
                accessibilityRole="button"
                accessibilityLabel={`${m.label}, ${m.sets} of ${m.target} sets`}
              >
                <View style={styles.barLabels}>
                  <Text style={Typography.bodyMd}>{m.label}</Text>
                  <Text style={[Typography.bodySm, styles.muted, styles.tnum]}>
                    {m.sets} / {m.target} sets ·{' '}
                    {m.lastTrainedDaysAgo === null
                      ? 'Not logged'
                      : m.lastTrainedDaysAgo === 0
                        ? 'Today'
                        : `${m.lastTrainedDaysAgo}d ago`}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.round(m.ratio * 100)}%` }]} />
                </View>
              </PressableScale>
            ))}
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={inspectedMuscle !== null}
        onClose={() => setInspectedMuscle(null)}
        title={inspectedMuscle?.label ?? ''}
      >
        {inspectedMuscle ? (
          <View style={styles.sheetStack}>
            <View style={styles.rowBetween}>
              <Text style={Typography.bodyMd}>Effective working sets ({windowDays}d)</Text>
              <Text style={[Typography.headlineSm, styles.tnum]}>
                {inspectedMuscle.sets} / {inspectedMuscle.target}
              </Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={Typography.bodyMd}>Last trained</Text>
              <Text style={styles.labelBold}>
                {inspectedMuscle.lastTrainedDaysAgo === null
                  ? 'Not trained yet'
                  : inspectedMuscle.lastTrainedDaysAgo === 0
                    ? 'Today'
                    : `${inspectedMuscle.lastTrainedDaysAgo} days ago`}
              </Text>
            </View>
            {inspectedMuscle.topExercises.length > 0 ? (
              <Text style={[Typography.bodySm, styles.muted]}>
                Top lifts: {inspectedMuscle.topExercises.join(', ')}
              </Text>
            ) : null}
            <Button
              label={`Browse ${inspectedMuscle.label} exercises`}
              variant="training"
              fullWidth
              onPress={() => {
                const targetId = inspectedMuscle.id;
                setInspectedMuscle(null);
                onBrowseMuscle(targetId);
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  controlsRow: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  mapCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  sexChipRow: { alignSelf: 'flex-end', flexDirection: 'row', gap: 8 },
  legendRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 4,
    marginTop: 6,
    marginBottom: 4,
  },
  legendItem: {
    flex: 1,
    gap: 4,
  },
  legendLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 10,
    color: Colors.textMuted,
  },
  legendBar: {
    height: 6,
    borderRadius: 3,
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  barsList: { gap: 10 },
  barRow: { gap: 4 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.trainingTrack,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: Colors.training, borderRadius: 3 },
  muted: { color: Colors.textSecondary },
  tnum: { fontVariant: ['tabular-nums'] },
  sheetStack: { gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  labelBold: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
});
