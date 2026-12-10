import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface BalanceBar {
  label: string;
  /** 0-1 */
  value: number;
}

/**
 * Labelled progress bars for the week balance when too few axes are filled for a radar to read
 * as a shape (a radar with two points is just a line).
 */
export const BalanceBars: React.FC<{ axes: BalanceBar[] }> = ({ axes }) => (
  <View style={styles.list}>
    {axes.map(a => {
      const pct = Math.round(a.value * 100);
      return (
        <View
          key={a.label}
          style={styles.row}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${a.label} ${pct}%`}
          accessibilityValue={{ min: 0, max: 100, now: pct }}
        >
          <Text style={styles.label}>{a.label}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.pct}>{`${pct}%`}</Text>
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  list: {
    gap: 12,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 24,
  },
  label: {
    width: 78,
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primaryLight,
    overflow: 'hidden',
  },
  fill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  pct: {
    width: 40,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
