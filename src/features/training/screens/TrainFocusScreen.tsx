import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { HeadlineReveal, PressableScale } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { haptics } from '@/utils/haptics';
import { BodyMap } from '../components/BodyMap';
import { useTraining } from '../hooks/useTraining';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { ALL_MUSCLES, MUSCLE_GROUPS } from '../services/sessionBuilder';
import { MuscleId } from '../types/training.types';

const MUSCLE_LABELS = new Map<string, string>(MUSCLE_METADATA.map(m => [m.id, m.label]));

export interface TrainFocusScreenProps {
  /** Muscles that arrive selected (the hero's suggested focus). */
  initialMuscles?: MuscleId[];
  backLabel?: string;
  onBack: () => void;
  onContinue: (muscles: MuscleId[]) => void;
  onCardio: () => void;
}

/** Train step 1 of 2: tap the muscles to train on a front and back body map. */
export const TrainFocusScreen: React.FC<TrainFocusScreenProps> = ({
  initialMuscles,
  backLabel = 'Back',
  onBack,
  onContinue,
  onCardio,
}) => {
  const { settings } = useTraining();
  const [selected, setSelected] = useState<MuscleId[]>(() => initialMuscles ?? []);

  const canContinue = selected.length > 0;
  const allOn = ALL_MUSCLES.every(m => selected.includes(m));

  const toggleGroup = (muscles: MuscleId[]) => {
    haptics.selection();
    setSelected(prev =>
      muscles.every(m => prev.includes(m))
        ? prev.filter(m => !muscles.includes(m))
        : [...prev, ...muscles.filter(m => !prev.includes(m))]
    );
  };
  const toggleAll = () => {
    haptics.selection();
    setSelected(allOn ? [] : [...ALL_MUSCLES]);
  };

  const toggle = (m: MuscleId) => {
    haptics.selection();
    setSelected(prev => (prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]));
  };

  return (
    <View style={styles.root} testID="train-focus-screen">
      <SubScreenHeader title="Train" onBack={onBack} backLabel={backLabel} />
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mapWrap}>
          <Text style={styles.eyebrow}>Step 1 of 2</Text>
          <HeadlineReveal lines={['What do you want to train?']} textStyle={styles.h1} />
          <View style={styles.mapCard}>
            {(['front', 'back'] as const).map(side => (
              <View key={side} style={styles.mapCol}>
                <BodyMap
                  sex={settings.bodyMapSex}
                  side={side}
                  mode="select"
                  selectedMuscles={selected}
                  height={200}
                  onToggleMuscle={toggle}
                  testID={`train-focus-map-${side}`}
                />
              </View>
            ))}
          </View>
          <Text style={styles.caption} testID="train-focus-count">
            {selected.length > 0
              ? `${selected.length} ${selected.length === 1 ? 'muscle' : 'muscles'} selected`
              : 'Tap a group or muscle below'}
          </Text>
        </View>
        <Chip
          label="Full body"
          style={styles.fullWidth}
          tone="training"
          hitTarget
          selected={allOn}
          onPress={toggleAll}
          testID="train-focus-full-body"
        />
        {MUSCLE_GROUPS.map(g => {
          const groupOn = g.muscles.every(m => selected.includes(m));
          return (
            <View key={g.id} style={styles.group} testID={`train-focus-group-${g.id}`}>
              <View style={styles.groupHead}>
                <Text style={styles.groupTitle} accessibilityRole="header">
                  {g.label}
                </Text>
                <PressableScale
                  onPress={() => toggleGroup(g.muscles)}
                  style={styles.groupBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`${groupOn ? 'Clear' : 'Select all'} ${g.label}`}
                  testID={`train-focus-group-toggle-${g.id}`}
                >
                  <Text style={styles.groupBtnText}>{groupOn ? 'Clear' : 'Select all'}</Text>
                </PressableScale>
              </View>
              <View style={styles.chips}>
                {g.muscles.map(m => (
                  <Chip
                    key={m}
                    label={MUSCLE_LABELS.get(m) ?? m}
                    tone="training"
                    hitTarget
                    selected={selected.includes(m)}
                    onPress={() => toggle(m)}
                    testID={`train-focus-chip-${m}`}
                  />
                ))}
              </View>
            </View>
          );
        })}
        <PressableScale
          onPress={onCardio}
          style={styles.cardio}
          accessibilityRole="button"
          accessibilityLabel="Cardio. Run, bike, row or skip"
          testID="train-focus-cardio"
        >
          <Ionicons name="heart-outline" size={22} color={Colors.trainingDark} />
          <Text style={styles.cardioText}>
            Cardio <Text style={styles.cardioSub}>· Run, bike, row or skip</Text>
          </Text>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </PressableScale>
        <PressableScale
          onPress={() => onContinue([])}
          style={styles.skipBtn}
          accessibilityRole="button"
          accessibilityLabel="Skip and browse all exercises"
          testID="train-focus-skip"
        >
          <Text style={styles.skipText}>Skip and browse all exercises</Text>
        </PressableScale>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={canContinue ? 'Continue' : 'Choose an area to continue'}
          variant="training"
          disabled={!canContinue}
          onPress={() => onContinue(selected)}
          testID="train-focus-continue"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1 },
  content: { padding: 16, paddingBottom: 24, gap: 12, alignItems: 'stretch' },
  eyebrow: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  h1: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.textPrimary,
  },
  mapCard: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  mapCol: { alignItems: 'center', gap: 6 },
  caption: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 44 },
  fullWidth: { alignSelf: 'stretch', justifyContent: 'center' },
  mapWrap: { gap: 6 },
  group: { gap: 4 },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  groupBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  groupBtnText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.trainingDark },
  cardio: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    elevation: 0,
  },
  cardioText: { flex: 1, fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  cardioSub: { fontFamily: Fonts.urbanist.medium, color: Colors.textSecondary },
  footer: {
    padding: 12,
    gap: 8,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  skipBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  skipText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
});
