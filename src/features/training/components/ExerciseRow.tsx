import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { ExerciseDefinition } from '../types/training.types';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { ExerciseArt } from './ExerciseArt';

const MUSCLE_LABELS = new Map(MUSCLE_METADATA.map(m => [m.id, m.label]));

export interface ExerciseRowProps {
  exercise: ExerciseDefinition;
  pickMode?: boolean;
  selected?: boolean;
  /** Receives the exercise, so a parent can pass one stable handler to every row. */
  onPress: (exercise: ExerciseDefinition) => void;
  testID?: string;
}

const ExerciseRowComponent: React.FC<ExerciseRowProps> = ({
  exercise,
  pickMode = false,
  selected = false,
  onPress,
  testID,
}) => {
  const handlePress = useCallback(() => onPress(exercise), [onPress, exercise]);
  const muscleLabel = MUSCLE_LABELS.get(exercise.primaryMuscle) ?? exercise.primaryMuscle;

  return (
    <PressableScale
      testID={testID}
      onPress={handlePress}
      accessibilityRole={pickMode ? 'checkbox' : 'button'}
      accessibilityState={pickMode ? { checked: selected } : undefined}
      accessibilityLabel={`${exercise.name}, ${muscleLabel}, ${exercise.equipment}, ${exercise.level}`}
      style={styles.row}
    >
      <ExerciseArt
        slug={exercise.slug}
        equipment={exercise.equipment}
        name={exercise.name}
        size={52}
      />
      <View style={styles.meta}>
        <Text style={styles.name} numberOfLines={1}>
          {exercise.name}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {muscleLabel} · {exercise.equipment} · {exercise.level}
        </Text>
      </View>
      {pickMode ? (
        <View style={[styles.checkCircle, selected && styles.checkSelected]}>
          {selected ? <Ionicons name="checkmark" size={14} color={Colors.onPrimary} /> : null}
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      )}
    </PressableScale>
  );
};

export const ExerciseRow = React.memo(ExerciseRowComponent);

const styles = StyleSheet.create({
  row: {
    height: 76,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  sub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: {
    backgroundColor: Colors.training,
    borderColor: Colors.training,
  },
});
