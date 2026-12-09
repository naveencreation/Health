import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { ProgressFill } from '@/components/motion/ProgressRing';
import { WeightUnit, kgToDisplay } from '@/utils/units';
import { SessionExercise } from '../types/training.types';

export interface ExerciseStripProps {
  exercises: SessionExercise[];
  activeIndex: number;
  /** Live session volume in kg; hidden at 0. */
  volumeKg: number;
  weightUnit: WeightUnit;
  onSelect: (index: number) => void;
  /** Opens the "This workout" overview (order, jump). */
  onOpenOverview: () => void;
}

/**
 * "EXERCISE 2 OF 4 · 1,280 kg" with an "All" link, and one segment per exercise below it. Each
 * segment fills (M9) by the share of its sets done, the current one is taller; tapping a segment
 * jumps to that exercise.
 */
export const ExerciseStrip: React.FC<ExerciseStripProps> = ({
  exercises,
  activeIndex,
  volumeKg,
  weightUnit,
  onSelect,
  onOpenOverview,
}) => {
  const volume = Math.round(kgToDisplay(volumeKg, weightUnit));
  return (
    <View style={styles.wrap} testID="exercise-strip">
      <View style={styles.row}>
        <Pressable
          onPress={onOpenOverview}
          style={styles.titleBtn}
          accessibilityRole="button"
          accessibilityLabel={`Exercise ${activeIndex + 1} of ${exercises.length}. Open workout overview`}
          testID="strip-overview"
        >
          <Text style={styles.title}>
            EXERCISE {activeIndex + 1} OF {exercises.length}
            {volume > 0 ? ' · ' : ''}
          </Text>
          {volume > 0 ? (
            <>
              <NumberRoll value={volume} style={styles.volume} testID="strip-volume" />
              <Text style={styles.volume}> {weightUnit}</Text>
            </>
          ) : null}
        </Pressable>
        <Pressable
          onPress={onOpenOverview}
          style={styles.allBtn}
          accessibilityRole="button"
          accessibilityLabel="All exercises in this workout"
          testID="open-exercise-order-btn"
        >
          <Ionicons name="list" size={18} color={Colors.textSecondary} />
          <Text style={styles.allText}>All</Text>
        </Pressable>
      </View>
      <View style={styles.segs} accessibilityRole="tablist">
        {exercises.map((ex, idx) => {
          const done = ex.sets.filter(s => s.done).length;
          const fraction = ex.sets.length > 0 ? done / ex.sets.length : 0;
          const active = idx === activeIndex;
          return (
            <Pressable
              key={ex.uid}
              onPress={() => onSelect(idx)}
              style={styles.segHit}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${ex.name}, ${done} of ${ex.sets.length} sets done`}
              testID={`strip-pill-${idx}`}
            >
              <ProgressFill
                progress={fraction}
                height={active ? 6 : 4}
                testID={`strip-seg-${idx}`}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 2,
    backgroundColor: Colors.background,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12.5,
    letterSpacing: 0.3,
    color: Colors.textSecondary,
  },
  volume: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  allBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 12,
  },
  allText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  segs: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  segHit: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
  },
});
