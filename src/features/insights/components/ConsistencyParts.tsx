import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  InsightsPalette as P,
  InsightsCategoryColors as K,
  type InsightsCategory,
} from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { HabitFilter } from '@/services/insights/habitConsistency';
import { haptics } from '@/utils/haptics';
import { ControlRadii } from '@/theme/controls';
import { SegmentThumb } from '@/components/motion';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Each filter shows its own habit's colour; All habits uses nutrition terracotta. */
export const HABIT_CATEGORY: Record<HabitFilter, InsightsCategory> = {
  all: 'nutrition',
  food: 'nutrition',
  water: 'hydration',
  steps: 'movement',
};

const MID_SHADE: Record<'nutrition' | 'hydration' | 'movement', string> = {
  nutrition: Colors.primaryMuted,
  hydration: Colors.waterSecondary,
  movement: Colors.stepsSecondary,
};

export interface HabitShades {
  /** Lightest level (dark text) */
  low: string;
  /** Middle level (dark text) */
  mid: string;
  /** Top level (white text) */
  high: string;
}

/** The fill levels of the calendar for a filter: soft, mid, strong of the filtered habit. */
export const habitShades = (filter: HabitFilter): HabitShades => {
  const category = HABIT_CATEGORY[filter];
  const theme = K[category];
  const mid = MID_SHADE[category as keyof typeof MID_SHADE] ?? theme.accent;
  return { low: theme.soft, mid, high: theme.strong };
};

const FILTERS: { id: HabitFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
  { id: 'steps', label: 'Steps' },
];

/** The filter chips are 30 tall in a single row: grow the tap area to 46 */
const CHIP_HIT = { top: 8, bottom: 8 };

/** The All / Food / Water / Steps segmented control above the calendar and the month grid. */
export const HabitFilterTabs: React.FC<{
  value: HabitFilter;
  onChange: (f: HabitFilter) => void;
}> = ({ value, onChange }) => (
  <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel="Habit filter">
    <SegmentThumb
      index={Math.max(
        0,
        FILTERS.findIndex(f => f.id === value)
      )}
      count={FILTERS.length}
      inset={4}
      gap={4}
      style={styles.tabThumb}
    />
    {FILTERS.map(f => {
      const selected = f.id === value;
      return (
        <Pressable
          key={f.id}
          testID={`insights-habit-filter-${f.id}`}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          accessibilityLabel={`${f.label} habits`}
          onPress={() => {
            if (selected) return;
            haptics.selection();
            onChange(f.id);
          }}
          hitSlop={CHIP_HIT}
          style={styles.tab}
        >
          <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{f.label}</Text>
        </Pressable>
      );
    })}
  </View>
);

export interface LegendItem {
  color: string;
  label: string;
}

export const HabitLegend: React.FC<{ items: LegendItem[] }> = ({ items }) => (
  <View style={styles.legend}>
    {items.map(item => (
      <View key={item.label} style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: item.color }]} />
        <Text style={styles.legendText}>{item.label}</Text>
      </View>
    ))}
  </View>
);

export interface HabitStat {
  icon: IconName;
  category: InsightsCategory;
  value: string;
  label: string;
}

/** Three centred stats under a divider: icon, number, caption. */
export const HabitStats: React.FC<{ stats: HabitStat[] }> = ({ stats }) => (
  <View style={styles.stats}>
    {stats.map(s => (
      <View key={s.label} style={styles.stat}>
        <Ionicons name={s.icon} size={15} color={K[s.category].accent} />
        <Text style={styles.statValue}>{s.value}</Text>
        <Text style={styles.statLabel}>{s.label}</Text>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: P.calTrack,
    padding: 4,
    borderRadius: ControlRadii.segmentedTrack,
    borderCurve: 'continuous',
    marginVertical: 13,
    position: 'relative',
    elevation: 0,
  },
  tab: {
    flex: 1,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderCurve: 'continuous',
    elevation: 0,
  },
  tabThumb: { backgroundColor: P.card, borderRadius: 8, borderCurve: 'continuous' },
  tabText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.foot },
  tabTextSelected: { fontFamily: Fonts.urbanist.bold, color: P.tabActiveText },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 13,
    marginTop: 12,
    marginBottom: 7,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 9, height: 9, borderRadius: 3, elevation: 0 },
  legendText: { fontFamily: Fonts.urbanist.regular, fontSize: 10, color: P.foot },
  stats: { flexDirection: 'row', gap: 6 },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: P.calStat },
  statLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 10, lineHeight: 15, color: P.muted },
});
