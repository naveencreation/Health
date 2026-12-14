import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import {
  coverageShade,
  type HabitDayCounts,
  type HabitFilter,
  type MonthCoverage,
} from '@/services/insights/habitConsistency';
import { MONTH_NAMES, SHORT_MONTHS } from '@/utils/dateUtils';
import { CardDivider } from './OverviewParts';
import { HabitFilterTabs, HabitLegend, habitShades } from './ConsistencyParts';
import { haptics } from '@/utils/haptics';
import { ControlRadii } from '@/theme/controls';

export interface YearConsistencyCardProps {
  coverage: Record<HabitFilter, MonthCoverage[]>;
  habitDays: HabitDayCounts;
  /** Index of the month in progress; null for a finished year */
  partialMonth: number | null;
  /** Opens the Month tab at this month (0-11) */
  onSelectMonth: (monthIndex: number) => void;
}

export const YearConsistencyCard: React.FC<YearConsistencyCardProps> = ({
  coverage,
  habitDays,
  partialMonth,
  onSelectMonth,
}) => {
  const [filter, setFilter] = useState<HabitFilter>('all');
  const months = coverage[filter];
  const shades = habitShades(filter);
  const total = habitDays.elapsed;
  return (
    <View style={styles.card} testID="insights-card-consistency">
      <View style={styles.head}>
        <Text style={styles.title}>Habit consistency</Text>
        <Text style={styles.days}>{`${total} elapsed days`}</Text>
      </View>
      <HabitFilterTabs value={filter} onChange={setFilter} />
      <View style={styles.grid}>
        {[0, 1, 2].map(r => (
          <View key={r} style={styles.tileRow}>
            {months.slice(r * 4, r * 4 + 4).map((m, c) => {
              const i = r * 4 + c;
              const name = SHORT_MONTHS[i];
              const started = m.ratio !== null;
              const shade = started ? coverageShade(m.ratio as number) : null;
              const pct = started ? `${Math.round((m.ratio as number) * 100)}%` : '–';
              const dark = shade === 2;
              // A month with nothing logged reads as empty, not as the lightest shade
              const empty = shade === null || m.ratio === 0;
              return (
                <Pressable
                  key={name}
                  testID={`insights-month-tile-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    started
                      ? `${MONTH_NAMES[i]} ${pct} logging coverage`
                      : `${MONTH_NAMES[i]} has not started`
                  }
                  disabled={!started}
                  onPress={() => {
                    haptics.selection();
                    onSelectMonth(i);
                  }}
                  style={[
                    styles.tile,
                    {
                      backgroundColor:
                        empty || shade === null
                          ? P.calDayNone
                          : [shades.low, shades.mid, shades.high][shade],
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileMonth,
                      { color: shade === null ? P.calWeekday : dark ? P.card : P.calStat },
                    ]}
                  >
                    {`${name}${i === partialMonth ? '*' : ''}`}
                  </Text>
                  <Text
                    style={[
                      styles.tilePct,
                      { color: shade === null ? P.calWeekday : dark ? P.card : P.calStat },
                    ]}
                  >
                    {pct}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <HabitLegend
        items={[
          { color: shades.low, label: 'Less recorded' },
          { color: shades.high, label: 'More recorded' },
        ]}
      />
      <Text style={styles.readout}>Tap a month to explore</Text>
      <CardDivider style={styles.divider} />
      <View style={styles.stats}>
        {[
          { value: habitDays.food, label: 'Nutrition days' },
          { value: habitDays.water, label: 'Hydration days' },
          { value: habitDays.steps, label: 'Movement days' },
        ].map(s => (
          <View key={s.label} style={styles.stat}>
            <Text style={styles.statValue}>{`${s.value}/${total}`}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>
        {partialMonth !== null
          ? `Logging coverage, not a health score. ${MONTH_NAMES[partialMonth]} is partial.`
          : 'Logging coverage, not a health score.'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: P.card,
    borderColor: P.cardBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 16,
    elevation: 0,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.textHead },
  days: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.muted },
  grid: { gap: 8 },
  tileRow: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minHeight: 51,
    paddingVertical: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 9,
    borderCurve: 'continuous',
    elevation: 0,
  },
  tileMonth: { fontFamily: Fonts.urbanist.bold, fontSize: 11 },
  tilePct: { fontFamily: Fonts.urbanist.regular, fontSize: 10 },
  readout: {
    minHeight: 17,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.positive,
  },
  divider: { marginVertical: 13 },
  stats: { flexDirection: 'row', gap: 6 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: P.calStat },
  statLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 10, lineHeight: 15, color: P.muted },
  note: {
    marginTop: 6,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: P.foot,
  },
});
