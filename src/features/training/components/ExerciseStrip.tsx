import React, { useCallback, useEffect, useRef } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { ProgressFill } from '@/components/motion/ProgressRing';
import { SessionExercise } from '../types/training.types';
import { getSupersetBadges } from '../services/supersetHelpers';

export interface ExerciseStripProps {
  exercises: SessionExercise[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onAddExercise: () => void;
}

export const ExerciseStrip: React.FC<ExerciseStripProps> = ({
  exercises,
  activeIndex,
  onSelect,
  onAddExercise,
}) => {
  const badges = getSupersetBadges(exercises);
  const scrollRef = useRef<ScrollView>(null);
  const pillX = useRef<Record<string, { x: number; width: number }>>({});
  const viewportW = useRef(0);

  const scrollToActive = useCallback(() => {
    const ex = exercises[activeIndex];
    const box = ex ? pillX.current[ex.uid] : undefined;
    if (!box) return;
    // Centre the active pill when there is room, otherwise keep its left edge in view.
    const target = Math.max(0, box.x - Math.max(16, (viewportW.current - box.width) / 2));
    scrollRef.current?.scrollTo({ x: target, animated: true });
  }, [activeIndex, exercises]);

  useEffect(() => {
    scrollToActive();
  }, [scrollToActive]);

  const totalSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const doneSets = exercises.reduce((sum, ex) => sum + ex.sets.filter(x => x.done).length, 0);

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onLayout={(e: LayoutChangeEvent) => {
          viewportW.current = e.nativeEvent.layout.width;
        }}
      >
        {exercises.map((ex, idx) => {
          const active = idx === activeIndex;
          const doneCount = ex.sets.filter(s => s.done).length;
          const allDone = ex.sets.length > 0 && doneCount === ex.sets.length;
          const ssBadge = badges[ex.uid];
          return (
            <Pressable
              key={ex.uid}
              onPress={() => onSelect(idx)}
              onLayout={e => {
                pillX.current[ex.uid] = {
                  x: e.nativeEvent.layout.x,
                  width: e.nativeEvent.layout.width,
                };
                if (active) scrollToActive();
              }}
              style={[
                styles.pill,
                active && styles.pillActive,
                !active && allDone && styles.pillComplete,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${ex.name}, ${doneCount} of ${ex.sets.length} sets done`}
              testID={`strip-pill-${idx}`}
            >
              {ssBadge ? (
                <View style={styles.ssTag}>
                  <Text style={styles.ssText}>{ssBadge}</Text>
                </View>
              ) : null}
              {allDone && !active ? (
                <Ionicons name="checkmark-circle" size={16} color={Colors.training} />
              ) : null}
              <Text
                style={[
                  styles.pillText,
                  active && styles.pillTextActive,
                  !active && allDone && styles.pillTextComplete,
                ]}
                numberOfLines={1}
              >
                {ex.name}
              </Text>
              <View style={styles.countRow}>
                <NumberRoll
                  value={doneCount}
                  style={[styles.countText, active && styles.countTextActive]}
                />
                <Text style={[styles.countText, active && styles.countTextActive]}>
                  /{ex.sets.length}
                </Text>
              </View>
            </Pressable>
          );
        })}

        <Pressable
          onPress={onAddExercise}
          style={styles.addBtn}
          accessibilityRole="button"
          accessibilityLabel="Add exercise"
          testID="strip-add-exercise"
        >
          <Ionicons name="add" size={18} color={Colors.trainingDark} />
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </ScrollView>
      {totalSets > 0 ? (
        <ProgressFill progress={doneSets / totalSets} height={3} testID="session-progress" />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInset,
    maxWidth: 200,
  },
  pillActive: {
    backgroundColor: Colors.training,
    borderColor: Colors.training,
  },
  pillComplete: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
  },
  ssTag: {
    backgroundColor: Colors.trainingLight,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  ssText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.trainingDark,
  },
  pillText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  pillTextActive: {
    color: Colors.onPrimary,
  },
  pillTextComplete: {
    color: Colors.trainingDark,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  countTextActive: {
    color: Colors.trainingLight,
  },
  addBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  addText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
});
