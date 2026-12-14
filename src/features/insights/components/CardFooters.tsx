import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { SetGoalLink } from './StateParts';

export interface CardFooterProps {
  /** "3 of 7 days logged" */
  logged: string;
  /** Partial data: a second, quieter line under the count */
  limited?: boolean;
  /** Without a goal: the sentence beside the link, e.g. "No calorie goal yet" */
  noGoal?: { text: string; onSetGoal: () => void; testID: string };
}

/**
 * The foot of a half-width card. Normally the count of logged days; with partial data a bold count
 * over "Limited data"; without a goal the "No ... goal yet" sentence over a Set goal link.
 */
export const CardFooter: React.FC<CardFooterProps> = ({ logged, limited, noGoal }) => {
  if (noGoal && !limited) {
    return (
      <View style={styles.goalFoot}>
        <Text style={styles.small}>{noGoal.text}</Text>
        <SetGoalLink onPress={noGoal.onSetGoal} testID={noGoal.testID} />
      </View>
    );
  }
  return (
    <View>
      {limited ? (
        <>
          <Text style={[styles.foot, styles.strong]}>{logged}</Text>
          <Text style={styles.small}>Limited data</Text>
        </>
      ) : (
        <Text style={styles.foot}>{logged}</Text>
      )}
      {noGoal ? (
        <View style={styles.linkRow}>
          <Text style={styles.small}>{noGoal.text}</Text>
          <SetGoalLink onPress={noGoal.onSetGoal} testID={noGoal.testID} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  foot: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 15, color: P.foot },
  strong: { fontFamily: Fonts.urbanist.semiBold },
  small: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.muted },
  goalFoot: { minHeight: 36, justifyContent: 'center', gap: 4 },
  linkRow: { marginTop: 4, gap: 4 },
});
