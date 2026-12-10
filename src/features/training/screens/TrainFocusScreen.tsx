import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { HeadlineReveal, PressableScale, StaggerIn } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { haptics } from '@/utils/haptics';
import { BodyMap } from '../components/BodyMap';
import { useTraining } from '../hooks/useTraining';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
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
        <Text style={styles.eyebrow}>STEP 1 OF 2</Text>
        <HeadlineReveal lines={['CHOOSE YOUR FOCUS']} textStyle={styles.h1} />

        <StaggerIn style={styles.stack}>
          <View style={styles.mapCard}>
            {(['front', 'back'] as const).map(side => (
              <View key={side} style={styles.mapCol}>
                <BodyMap
                  sex={settings.bodyMapSex}
                  side={side}
                  mode="select"
                  selectedMuscles={selected}
                  height={300}
                  onToggleMuscle={toggle}
                  testID={`train-focus-map-${side}`}
                />
                <Text style={styles.sideLabel}>{side === 'front' ? 'FRONT' : 'BACK'}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.caption}>Tap the muscles you want to train, front and back.</Text>

          <View style={styles.chips} testID="train-focus-chips">
            {selected.map(m => (
              <Chip
                key={m}
                label={MUSCLE_LABELS.get(m) ?? m}
                tone="training"
                removable
                hitTarget
                accessibilityRole="button"
                onPress={() => toggle(m)}
                testID={`train-focus-chip-${m}`}
              />
            ))}
          </View>

          <Button
            label="Continue"
            variant="training"
            disabled={selected.length === 0}
            onPress={() => onContinue(selected)}
            testID="train-focus-continue"
          />

          <Text style={styles.eyebrow}>OR START WITH</Text>
          <PressableScale
            onPress={onCardio}
            style={styles.tile}
            size="large"
            accessibilityRole="button"
            accessibilityLabel="Cardio. Run, bike, row or skip, by distance and time"
            testID="train-focus-cardio"
          >
            <View style={styles.tileIcon}>
              <Ionicons name="heart-outline" size={20} color={Colors.trainingDark} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.tileTitle}>Cardio</Text>
              <Text style={styles.tileSub}>Run, bike, row or skip, by distance and time</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </PressableScale>
        </StaggerIn>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 6 },
  stack: { gap: 14, marginTop: 8 },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.textSecondary,
  },
  h1: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 28,
    lineHeight: 34,
    color: Colors.textPrimary,
  },
  mapCard: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 14,
  },
  mapCol: { alignItems: 'center', gap: 6 },
  sideLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  caption: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 44 },
  tile: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 64,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.trainingLight,
  },
  tileTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  tileSub: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
});
