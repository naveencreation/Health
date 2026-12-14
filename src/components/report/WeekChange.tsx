import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

/** Week-on-week change from `buildMetricComparison`; null when there is nothing to compare. */
export type WeekChangeValue = { direction: 'up' | 'down' | 'same'; text: string } | null;

/** "Up 12% vs last week" -> 12 */
function changePercent(text: string): number | null {
  const m = /(\d+)%/.exec(text);
  return m ? Number(m[1]) : null;
}

/** "↓ 10% vs last week" beside a section's big number. Renders nothing for no or flat change. */
export const WeekChange: React.FC<{ change: WeekChangeValue }> = ({ change }) => {
  const pct = change && change.direction !== 'same' ? changePercent(change.text) : null;
  if (pct === null || !change) return null;
  return (
    <View style={styles.wrap}>
      <Ionicons
        name={change.direction === 'up' ? 'arrow-up' : 'arrow-down'}
        size={12}
        color={Colors.textSecondary}
      />
      <Text style={styles.text}>{`${pct}% vs last week`}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  text: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
});
