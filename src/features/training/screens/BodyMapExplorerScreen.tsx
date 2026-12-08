import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { applyExerciseVisibility, searchExercises } from '../services/exerciseSearch';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { BodyMap } from '../components/BodyMap';
import { useTraining } from '../hooks/useTraining';
import { MuscleId } from '../types/training.types';

const MUSCLE_LABELS = new Map(MUSCLE_METADATA.map(m => [m.id, m.label]));

export interface BodyMapExplorerScreenProps {
  backLabel?: string;
  onBack: () => void;
  onShowExercises?: (selectedMuscles: MuscleId[], opts?: { myGymOnly?: boolean }) => void;
}

export const BodyMapExplorerScreen: React.FC<BodyMapExplorerScreenProps> = ({
  backLabel = 'Back',
  onBack,
  onShowExercises,
}) => {
  const { customExercises, activeGym, settings, updateSettings, exerciseOverrides } = useTraining();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [viewMode, setViewMode] = useState<'svg' | 'list'>('svg');
  const [selected, setSelected] = useState<MuscleId[]>([]);
  const [myGymOnly, setMyGymOnly] = useState(true);

  const toggleMuscle = (m: MuscleId) => {
    setSelected(prev => (prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]));
  };

  const matchingCount = useMemo(() => {
    const all = applyExerciseVisibility(
      [...customExercises, ...getExerciseCatalog()],
      exerciseOverrides
    );
    return searchExercises({
      exercises: all,
      muscles: selected,
      myGymOnly,
      gym: activeGym,
    }).length;
  }, [activeGym, customExercises, selected, exerciseOverrides, myGymOnly]);

  return (
    <View style={styles.root} testID="bodymap-explorer-screen">
      <SubScreenHeader
        title="Pick by muscle"
        onBack={onBack}
        backLabel={backLabel}
        right={
          <Chip
            label={viewMode === 'svg' ? 'List' : 'Body'}
            hitTarget
            icon={viewMode === 'svg' ? 'list-outline' : 'body-outline'}
            onPress={() => setViewMode(prev => (prev === 'svg' ? 'list' : 'svg'))}
          />
        }
      />

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topControls}>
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
          <Chip
            label="Male"
            hitTarget
            selected={settings.bodyMapSex === 'male'}
            tone={settings.bodyMapSex === 'male' ? 'training' : 'neutral'}
            onPress={() => updateSettings({ bodyMapSex: 'male' })}
            testID="bodymap-sex-male"
          />
          <Chip
            label="Female"
            hitTarget
            selected={settings.bodyMapSex === 'female'}
            tone={settings.bodyMapSex === 'female' ? 'training' : 'neutral'}
            onPress={() => updateSettings({ bodyMapSex: 'female' })}
            testID="bodymap-sex-female"
          />
        </View>

        {viewMode === 'svg' ? (
          <View style={styles.mapCard}>
            <BodyMap
              sex={settings.bodyMapSex}
              side={side}
              mode="select"
              selectedMuscles={selected}
              height={320}
              onToggleMuscle={toggleMuscle}
            />
          </View>
        ) : (
          <View style={styles.listStack}>
            {MUSCLE_METADATA.map(m => {
              const isSel = selected.includes(m.id);
              return (
                <PressableScale
                  key={m.id}
                  onPress={() => toggleMuscle(m.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSel }}
                  accessibilityLabel={m.label}
                  style={styles.listRow}
                >
                  <Text style={styles.listLabel}>{m.label}</Text>
                  <View style={[styles.checkCircle, isSel && styles.checkSelected]}>
                    {isSel ? (
                      <Ionicons name="checkmark" size={14} color={Colors.onPrimary} />
                    ) : null}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}

        <View style={styles.selectedChips}>
          <Chip
            label="My gym"
            hitTarget
            selected={myGymOnly}
            tone={myGymOnly ? 'training' : 'neutral'}
            onPress={() => setMyGymOnly(prev => !prev)}
            testID="bodymap-my-gym-chip"
          />
          {selected.map(m => (
            <Chip
              key={m}
              label={MUSCLE_LABELS.get(m) ?? m}
              tone="training"
              removable
              onPress={() => toggleMuscle(m)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.ctaBar}>
        <View style={styles.ctaCard}>
          <View style={styles.flex1}>
            <Text style={Typography.headlineSm}>
              {selected.length === 0
                ? 'Pick one or more muscles'
                : `${selected.length} muscle${selected.length === 1 ? '' : 's'} · ${matchingCount} exercises`}
            </Text>
            <Text style={[Typography.bodySm, styles.muted]}>
              {myGymOnly ? `Filtered by ${activeGym.name}` : 'All equipment'}
            </Text>
          </View>
          <Button
            label="Show exercises"
            variant="training"
            size="md"
            disabled={selected.length === 0}
            onPress={() => onShowExercises?.(selected, { myGymOnly })}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  topControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex1: { flex: 1 },
  mapCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    alignItems: 'center',
  },
  listStack: { gap: 8 },
  listRow: {
    minHeight: 48,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listLabel: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.borderMedium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: Colors.training, borderColor: Colors.training },
  selectedChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ctaBar: {
    padding: 12,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  ctaCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  muted: { color: Colors.textSecondary },
});
