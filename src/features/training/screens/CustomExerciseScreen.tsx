import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { useTraining } from '../hooks/useTraining';
import { EquipmentType, ExerciseDefinition, MuscleId, TrackingType } from '../types/training.types';
import { haptics } from '@/utils/haptics';

const EQUIPMENT_CHOICES: EquipmentType[] = [
  'Dumbbell',
  'Barbell',
  'Cable',
  'Machine',
  'Kettlebell',
  'Band',
  'Bodyweight',
  'Cardio',
];

export interface CustomExerciseScreenProps {
  initialName?: string;
  initialExercise?: ExerciseDefinition;
  backLabel?: string;
  onBack: () => void;
  onSaved?: (ex: ExerciseDefinition) => void;
}

export const CustomExerciseScreen: React.FC<CustomExerciseScreenProps> = ({
  initialName = '',
  initialExercise,
  backLabel = 'Back',
  onBack,
  onSaved,
}) => {
  const { saveCustomExercise, settings } = useTraining();
  const [name, setName] = useState(initialExercise?.name ?? initialName);
  const [trackingType, setTrackingType] = useState<TrackingType>(
    initialExercise?.exerciseType ?? 'weight_reps'
  );
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleId>(
    initialExercise?.primaryMuscle ?? 'chest'
  );
  const [equipment, setEquipment] = useState<EquipmentType>(
    initialExercise?.equipment ?? 'Dumbbell'
  );
  const [isCompound, setIsCompound] = useState<boolean>(initialExercise?.isCompound ?? true);
  const [notes, setNotes] = useState<string>(initialExercise?.steps?.[0] ?? '');

  const [nameError, setNameError] = useState<string | null>(null);

  const handleSave = () => {
    const cleanName = name.trim().slice(0, 150);
    if (!cleanName) {
      haptics.error().catch(() => {});
      setNameError('Enter a name for this exercise.');
      return;
    }
    haptics.success().catch(() => {});
    const now = new Date().toISOString();
    const exercise: ExerciseDefinition = {
      id: initialExercise?.id ?? `cex_${Date.now()}`,
      slug: 'custom',
      name: cleanName,
      exerciseType: trackingType,
      equipment,
      primaryMuscle,
      secondaryMuscles: initialExercise?.secondaryMuscles ?? [],
      level: initialExercise?.level ?? 'Beginner',
      isCompound,
      defaultRestSec:
        initialExercise?.isCompound === isCompound
          ? initialExercise.defaultRestSec
          : isCompound
            ? settings.defaultRestCompoundSec
            : settings.defaultRestIsolationSec,
      met: initialExercise?.met ?? (isCompound ? 5.0 : 3.8),
      aliases: initialExercise?.aliases ?? [],
      steps: notes.trim()
        ? [notes.trim(), ...(initialExercise?.steps.slice(1) ?? [])]
        : ['Move cleanly with controlled tempo through your comfortable range of motion.'],
      cues: initialExercise?.cues ?? ['Keep your trunk stable throughout every repetition.'],
      bwFactor: initialExercise?.bwFactor,
      isCustom: true,
      archived: initialExercise?.archived ?? false,
      updatedAt: now,
    };
    saveCustomExercise(exercise);
    onSaved?.(exercise);
    onBack();
  };

  return (
    <View style={styles.root} testID="custom-exercise-screen">
      <SubScreenHeader
        title={initialExercise ? 'Edit custom exercise' : 'New custom exercise'}
        onBack={onBack}
        backLabel={backLabel}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.group}>
          <Text style={styles.label}>Exercise name</Text>
          <TextInput
            value={name}
            maxLength={150}
            onChangeText={text => {
              setName(text);
              if (nameError) setNameError(null);
            }}
            placeholder="e.g. Cable lateral raise"
            placeholderTextColor={Colors.textMuted}
            style={[styles.input, nameError ? styles.inputError : null]}
            accessibilityLabel="Exercise name"
            testID="custom-ex-name-input"
          />
          {nameError ? (
            <Text
              style={styles.errorText}
              accessibilityLiveRegion="polite"
              testID="custom-ex-name-error"
            >
              {nameError}
            </Text>
          ) : null}
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Tracking mode</Text>
          <SegmentedControl
            value={trackingType}
            onChange={setTrackingType}
            options={[
              { label: 'Weight × reps', value: 'weight_reps' },
              { label: 'Bodyweight', value: 'bodyweight_reps' },
              { label: 'Time', value: 'duration' },
            ]}
          />
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Primary muscle</Text>
          <View style={styles.chipWrap}>
            {MUSCLE_METADATA.map(m => (
              <Chip
                key={m.id}
                label={m.label}
                hitTarget
                selected={primaryMuscle === m.id}
                tone={primaryMuscle === m.id ? 'trainingSolid' : 'neutral'}
                onPress={() => setPrimaryMuscle(m.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Equipment</Text>
          <View style={styles.chipWrap}>
            {EQUIPMENT_CHOICES.map(eq => (
              <Chip
                key={eq}
                label={eq}
                hitTarget
                selected={equipment === eq}
                tone={equipment === eq ? 'trainingSolid' : 'neutral'}
                onPress={() => setEquipment(eq)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Rest category</Text>
          <SegmentedControl
            value={isCompound ? 'compound' : 'isolation'}
            onChange={val => setIsCompound(val === 'compound')}
            options={[
              { label: `Compound (${settings.defaultRestCompoundSec}s)`, value: 'compound' },
              { label: `Isolation (${settings.defaultRestIsolationSec}s)`, value: 'isolation' },
            ]}
          />
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Optional setup cue</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Set pulley at wrist height, pause 1s at top"
            placeholderTextColor={Colors.textMuted}
            style={[styles.input, styles.notesInput]}
            multiline
          />
        </View>

        <Button
          label={initialExercise ? 'Save changes' : 'Save custom exercise'}
          variant="training"
          fullWidth
          onPress={handleSave}
          testID="custom-ex-save-btn"
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  group: {
    gap: 8,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  input: {
    minHeight: 48,
    backgroundColor: Colors.surfaceLow,
    borderRadius: ControlRadii.input,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 14,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputError: {
    borderColor: Colors.danger,
  },
  errorText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.danger,
  },
  notesInput: {
    minHeight: 80,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  _typeDummy: {
    ...Typography.bodyMd,
  },
});
