import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { TrainingOverview } from '@/services/insights/trainingOverview';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { SetGoalLink } from './StateParts';

const T = InsightsCategoryColors.training;

export interface TrainingCardProps {
  count: number;
  overview: TrainingOverview;
  /** No weekly workout goal: the sessions so far, one check per session, and a Set goal row */
  onSetGoal?: () => void;
  onPress: () => void;
}

const MAX_SLOTS = 7;

export const TrainingCard: React.FC<TrainingCardProps> = ({
  count,
  overview,
  onSetGoal,
  onPress,
}) => {
  const slots = onSetGoal
    ? count > 0
      ? { total: Math.min(count, MAX_SLOTS), done: Math.min(count, MAX_SLOTS) }
      : null
    : overview.slots;
  return (
    <OverviewCard
      onPress={onPress}
      label="Training details"
      testID="insights-card-training"
      style={styles.gap}
    >
      <CardHead
        title="Training"
        icon="barbell-outline"
        category="training"
        iconSize={onSetGoal ? 15 : 19}
        arrowSize={onSetGoal ? 13 : 15}
      />
      <View style={styles.main}>
        <View style={styles.grow}>
          {onSetGoal ? (
            <Metric value={String(count)} unit="sessions" />
          ) : (
            <Metric value={String(count)} suffix={`/ ${overview.target}`} />
          )}
          <Muted>{overview.label}</Muted>
        </View>
        {slots ? (
          <View
            style={styles.slots}
            accessibilityLabel={
              onSetGoal
                ? `${slots.done} logged workouts`
                : `${slots.done} of ${slots.total} workouts completed`
            }
          >
            {Array.from({ length: slots.total }, (_, i) => {
              const done = i < slots.done;
              return (
                <View key={i} style={[styles.slot, done && styles.slotDone]}>
                  {done ? (
                    <Ionicons name="checkmark" size={15} color={P.card} />
                  ) : (
                    <Text style={styles.dot}>•</Text>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
      {onSetGoal ? (
        <>
          <CardDivider style={styles.divider} />
          <View style={styles.goalRow}>
            <Text style={styles.goalText}>No weekly workout goal</Text>
            <SetGoalLink onPress={onSetGoal} testID="insights-set-goal-workouts" />
          </View>
        </>
      ) : (
        <Text style={styles.note}>{overview.note}</Text>
      )}
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  gap: { marginTop: 10 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  grow: { flex: 1, minWidth: 0 },
  slots: { flexDirection: 'row', gap: 5 },
  slot: {
    width: 23,
    height: 40,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: P.slotOff,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  slotDone: { backgroundColor: T.accent },
  dot: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.slotDot },
  divider: { marginVertical: 13 },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalText: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.muted },
  note: {
    marginTop: 11,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.trainingNote,
  },
});
