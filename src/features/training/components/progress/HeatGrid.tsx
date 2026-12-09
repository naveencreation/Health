import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { formatSessionDate } from '../../services/trainingFormat';
import { HeatColumn } from '../../services/progressMath';

const LEVEL_FILL = [
  Colors.trainingHeat0,
  Colors.trainingBorder,
  Colors.trainingHeat2,
  Colors.trainingSecondary,
  Colors.training,
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** 12-week weekday grid. Cells are tappable (day sheet); the level is the volume rank of the day. */
export const HeatGrid: React.FC<{
  columns: HeatColumn[];
  onPressDay?: (date: string) => void;
  testID?: string;
}> = ({ columns, onPressDay, testID }) => (
  <View testID={testID}>
    <View style={styles.monthRow}>
      <View style={styles.dayCol} />
      {columns.map((c, i) => (
        <Text key={i} style={styles.month} numberOfLines={1}>
          {c.label}
        </Text>
      ))}
    </View>
    <View style={styles.grid}>
      <View style={styles.dayCol}>
        {WEEKDAYS.map((d, i) => (
          <Text key={i} style={styles.dayLabel}>
            {d}
          </Text>
        ))}
      </View>
      {columns.map((c, i) => (
        <View key={i} style={styles.col}>
          {c.cells.map(cell => (
            <Pressable
              key={cell.date}
              disabled={cell.future}
              onPress={() => onPressDay?.(cell.date)}
              hitSlop={2}
              accessibilityRole="button"
              accessibilityLabel={`${formatSessionDate(cell.date)}${cell.level ? ', trained' : ''}`}
              style={[
                styles.cell,
                { backgroundColor: LEVEL_FILL[cell.level] },
                cell.future && styles.future,
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', gap: 3, marginBottom: 4 },
  month: { flex: 1, fontFamily: Fonts.urbanist.medium, fontSize: 9, color: Colors.textSecondary },
  grid: { flexDirection: 'row', gap: 3 },
  dayCol: { width: 12, justifyContent: 'space-between', gap: 3 },
  dayLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 8,
    height: 20,
    lineHeight: 20,
    color: Colors.textMuted,
  },
  col: { flex: 1, gap: 3 },
  cell: { height: 20, borderRadius: 4, borderCurve: 'continuous' },
  future: { opacity: 0.35 },
});
