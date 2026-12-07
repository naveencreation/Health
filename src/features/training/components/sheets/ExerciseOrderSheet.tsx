import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { SessionExercise } from '../../types/training.types';

export interface ExerciseOrderSheetProps {
  visible: boolean;
  exercises: SessionExercise[];
  activeIndex: number;
  onJump: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onClose: () => void;
}

export const ExerciseOrderSheet: React.FC<ExerciseOrderSheetProps> = ({
  visible,
  exercises,
  activeIndex,
  onJump,
  onMove,
  onClose,
}) => (
  <BottomSheet
    visible={visible}
    onClose={onClose}
    title="Exercise order"
    testID="exercise-order-sheet"
  >
    {exercises.map((ex, idx) => {
      const doneCount = ex.sets.filter(s => s.done).length;
      const isLast = idx >= exercises.length - 1;
      return (
        <View key={ex.uid} style={[styles.row, idx === activeIndex && styles.rowActive]}>
          <Pressable
            onPress={() => onJump(idx)}
            style={styles.jump}
            accessibilityRole="button"
            accessibilityLabel={`Jump to ${ex.name}, ${doneCount} of ${ex.sets.length} sets done`}
            testID={`order-jump-${idx}`}
          >
            <Text style={styles.title} numberOfLines={1}>
              {idx + 1}. {ex.name}
            </Text>
            <Text style={styles.meta}>
              {doneCount}/{ex.sets.length} sets done
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onMove(idx, idx - 1)}
            disabled={idx === 0}
            style={[styles.iconBtn, idx === 0 && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Move ${ex.name} up`}
            accessibilityState={{ disabled: idx === 0 }}
            testID={`order-up-${idx}`}
          >
            <Ionicons name="arrow-up" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => onMove(idx, idx + 1)}
            disabled={isLast}
            style={[styles.iconBtn, isLast && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Move ${ex.name} down`}
            accessibilityState={{ disabled: isLast }}
            testID={`order-down-${idx}`}
          >
            <Ionicons name="arrow-down" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>
      );
    })}
  </BottomSheet>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 56,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
    backgroundColor: Colors.card,
  },
  rowActive: {
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  jump: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
  meta: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
});
