import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { useTraining } from '../hooks/useTraining';
import { MUSCLE_ZONES, zoneOfMuscle } from '../data/muscleZones';
import {
  EquipmentType,
  ExerciseDefinition,
  ExerciseLevel,
  MuscleId,
  TrackingType,
} from '../types/training.types';
import { haptics } from '@/utils/haptics';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { formatRestClock } from '../services/trainingFormat';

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
const EQUIPMENT_SHOWN = 6;

const LEVELS: ExerciseLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const LOG_BY: {
  id: TrackingType;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub: string;
}[] = [
  { id: 'weight_reps', icon: 'barbell-outline', title: 'Reps & weight', sub: 'Sets of reps' },
  { id: 'bodyweight_reps', icon: 'body-outline', title: 'Bodyweight', sub: 'Pull-ups, dips' },
  { id: 'duration', icon: 'timer-outline', title: 'Time', sub: 'Holds, planks' },
  { id: 'distance_duration', icon: 'walk-outline', title: 'Distance & time', sub: 'Runs, rows' },
  { id: 'assisted', icon: 'remove-circle-outline', title: 'Assisted', sub: 'Machine assist' },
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
  // A new exercise starts with no muscle or equipment picked; saving falls back to a neutral value
  const [pickedMuscle, setPrimaryMuscle] = useState<MuscleId | null>(
    initialExercise?.primaryMuscle ?? null
  );
  const [pickedEquipment, setEquipment] = useState<EquipmentType | null>(
    initialExercise?.equipment ?? null
  );
  const primaryMuscle: MuscleId = pickedMuscle ?? 'chest';
  const equipment: EquipmentType = pickedEquipment ?? 'Other';
  const [isCompound, setIsCompound] = useState<boolean>(initialExercise?.isCompound ?? true);
  const [stepsText, setStepsText] = useState<string>(initialExercise?.steps?.join('\n') ?? '');
  const [aliasText, setAliasText] = useState<string>(initialExercise?.aliases?.join(', ') ?? '');
  const [secondary, setSecondary] = useState<MuscleId[]>(initialExercise?.secondaryMuscles ?? []);
  const [level, setLevel] = useState<ExerciseLevel>(initialExercise?.level ?? 'Beginner');
  const [zoneId, setZoneId] = useState<string>(
    zoneOfMuscle(initialExercise?.primaryMuscle ?? 'chest').id
  );
  const [moreEquip, setMoreEquip] = useState(false);
  const [advanced, setAdvanced] = useState(
    !!initialExercise &&
      (initialExercise.secondaryMuscles.length > 0 || initialExercise.steps.length > 0)
  );

  const [nameError, setNameError] = useState<string | null>(null);

  const guard = useDiscardGuard(
    JSON.stringify([
      name,
      trackingType,
      pickedMuscle,
      pickedEquipment,
      isCompound,
      stepsText,
      aliasText,
      [...secondary].sort(),
      level,
      zoneId,
    ]),
    onBack,
    'exercise'
  );

  const handleSave = () => {
    const cleanName = name.trim().slice(0, 150);
    if (!cleanName) {
      haptics.error().catch(() => {});
      setNameError('Give it a name');
      return;
    }
    haptics.success().catch(() => {});
    const stepLines = stepsText
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean);
    const now = new Date().toISOString();
    const exercise: ExerciseDefinition = {
      id: initialExercise?.id ?? `cex_${Date.now()}`,
      slug: 'custom',
      name: cleanName,
      exerciseType: trackingType,
      equipment,
      primaryMuscle,
      secondaryMuscles: secondary.filter(m => m !== primaryMuscle),
      level,
      isCompound,
      defaultRestSec:
        initialExercise?.isCompound === isCompound
          ? initialExercise.defaultRestSec
          : isCompound
            ? settings.defaultRestCompoundSec
            : settings.defaultRestIsolationSec,
      met: initialExercise?.met ?? (isCompound ? 5.0 : 3.8),
      aliases: aliasText
        .split(',')
        .map(x => x.trim())
        .filter(Boolean),
      steps: stepLines.length
        ? stepLines
        : ['Move cleanly with controlled tempo through your comfortable range of motion.'],
      cues: initialExercise?.cues ?? ['Keep your trunk stable throughout every repetition.'],
      bwFactor: initialExercise?.bwFactor,
      isCustom: true,
      archived: initialExercise?.archived ?? false,
      updatedAt: now,
    };
    saveCustomExercise(exercise);
    onSaved?.(exercise);
    guard.markSaved();
    onBack();
  };

  return (
    <View style={styles.root} testID="custom-exercise-screen">
      <SubScreenHeader
        title={initialExercise ? 'Edit custom exercise' : 'New custom exercise'}
        onBack={guard.requestBack}
        backLabel={backLabel}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.group}>
          <Text style={styles.label}>Exercise name</Text>
          <Text style={styles.hint}>
            Only the name is required. The rest helps, but you can add it later.
          </Text>
          <TextInput
            value={name}
            maxLength={150}
            onChangeText={text => {
              setName(text);
              if (nameError) setNameError(null);
            }}
            placeholder="Name, like Cable crossover"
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
          <Text style={styles.label}>Log by</Text>
          <View style={styles.logByRow}>
            {LOG_BY.map(o => {
              const on = trackingType === o.id;
              return (
                <PressableScale
                  key={o.id}
                  onPress={() => setTrackingType(o.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${o.title}, ${o.sub}`}
                  style={[styles.logBy, on && styles.logByOn]}
                >
                  <Ionicons
                    name={o.icon}
                    size={20}
                    color={on ? Colors.training : Colors.textSecondary}
                  />
                  <Text style={[styles.logByTitle, on && styles.logByTitleOn]}>{o.title}</Text>
                  <Text style={styles.logBySub}>{o.sub}</Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Muscle</Text>
          <Text style={styles.hint}>Body area</Text>
          <View style={styles.chipWrap}>
            {MUSCLE_ZONES.map(z => (
              <Chip
                key={z.id}
                label={z.label}
                hitTarget
                selected={zoneId === z.id}
                tone={zoneId === z.id ? 'trainingSolid' : 'neutral'}
                onPress={() => setZoneId(z.id)}
              />
            ))}
          </View>
          <Text style={styles.hint}>Main muscle</Text>
          <View style={styles.chipWrap}>
            {(MUSCLE_ZONES.find(z => z.id === zoneId) ?? MUSCLE_ZONES[0]).muscles.map(id => (
              <Chip
                key={id}
                label={MUSCLE_METADATA.find(m => m.id === id)?.label ?? id}
                hitTarget
                selected={pickedMuscle === id}
                tone={pickedMuscle === id ? 'trainingSolid' : 'neutral'}
                onPress={() => {
                  setPrimaryMuscle(id);
                  setSecondary(prev => prev.filter(m => m !== id));
                }}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Equipment</Text>
          <View style={styles.chipWrap}>
            {(moreEquip ||
            (pickedEquipment !== null &&
              EQUIPMENT_CHOICES.indexOf(pickedEquipment) >= EQUIPMENT_SHOWN)
              ? EQUIPMENT_CHOICES
              : EQUIPMENT_CHOICES.slice(0, EQUIPMENT_SHOWN)
            ).map(eq => (
              <Chip
                key={eq}
                label={eq}
                hitTarget
                selected={pickedEquipment === eq}
                tone={pickedEquipment === eq ? 'trainingSolid' : 'neutral'}
                onPress={() => setEquipment(eq)}
              />
            ))}
            {!moreEquip &&
            (pickedEquipment === null ||
              EQUIPMENT_CHOICES.indexOf(pickedEquipment) < EQUIPMENT_SHOWN) ? (
              <Chip
                label={`+${EQUIPMENT_CHOICES.length - EQUIPMENT_SHOWN} more`}
                hitTarget
                onPress={() => setMoreEquip(true)}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Rest time</Text>
          <SegmentedControl
            value={isCompound ? 'compound' : 'isolation'}
            onChange={val => setIsCompound(val === 'compound')}
            options={[
              {
                label: `Big lifts (${formatRestClock(settings.defaultRestCompoundSec)})`,
                value: 'compound',
              },
              {
                label: `Small lifts (${formatRestClock(settings.defaultRestIsolationSec)})`,
                value: 'isolation',
              },
            ]}
          />
        </View>

        <PressableScale
          onPress={() => setAdvanced(v => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: advanced }}
          accessibilityLabel="Advanced"
          style={styles.advToggle}
        >
          <Text style={styles.advText}>ADVANCED</Text>
          <Ionicons
            name={advanced ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={Colors.textSecondary}
          />
        </PressableScale>

        {advanced ? (
          <>
            <View style={styles.group}>
              <Text style={styles.label}>Secondary muscles</Text>
              <View style={styles.chipWrap}>
                {MUSCLE_METADATA.filter(m => m.id !== primaryMuscle).map(m => (
                  <Chip
                    key={m.id}
                    label={m.label}
                    hitTarget
                    selected={secondary.includes(m.id)}
                    tone={secondary.includes(m.id) ? 'trainingSolid' : 'neutral'}
                    onPress={() =>
                      setSecondary(prev =>
                        prev.includes(m.id) ? prev.filter(x => x !== m.id) : [...prev, m.id]
                      )
                    }
                  />
                ))}
              </View>
            </View>
            <View style={styles.group}>
              <Text style={styles.label}>Level</Text>
              <SegmentedControl
                value={level}
                onChange={setLevel}
                options={LEVELS.map(l => ({ label: l, value: l }))}
              />
            </View>
            <View style={styles.group}>
              <Text style={styles.label}>How to (optional)</Text>
              <TextInput
                value={stepsText}
                onChangeText={setStepsText}
                placeholder="One step per line"
                placeholderTextColor={Colors.textMuted}
                style={[styles.input, styles.notesInput]}
                accessibilityLabel="How to"
                multiline
              />
            </View>
            <View style={styles.group}>
              <Text style={styles.label}>Also called (optional)</Text>
              <TextInput
                value={aliasText}
                onChangeText={setAliasText}
                placeholder="Separate names with commas"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
                accessibilityLabel="Also called"
              />
            </View>
          </>
        ) : null}

        <Button
          label={initialExercise ? 'Save changes' : 'Save custom exercise'}
          variant="training"
          fullWidth
          onPress={handleSave}
          testID="custom-ex-save-btn"
        />
      </ScrollView>
      {guard.modal}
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
  hint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  logByRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  logBy: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 84,
    padding: 10,
    gap: 2,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    elevation: 0,
  },
  logByOn: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.training,
  },
  logByTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  logByTitleOn: {
    color: Colors.trainingDark,
  },
  logBySub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  advToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  advText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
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
