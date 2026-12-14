import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { InsightsPalette as P, type InsightsCategory } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { CardDivider, CardHead, Metric, Muted, OverviewCard, type CardTone } from './OverviewParts';
import { GroupedBarChart, type GroupedBarChartProps } from './GroupedBarChart';

export interface PeriodBarsCardProps {
  tone?: CardTone;
  category: InsightsCategory;
  icon: React.ComponentProps<typeof CardHead>['icon'];
  title: string;
  /** Big number; '–' when nothing is logged */
  value: string;
  unit: string;
  caption: string;
  chart: Omit<GroupedBarChartProps, 'category'>;
  footer: string;
  testID: string;
  label: string;
  onPress: () => void;
}

/** A half-width Everyday-balance card whose chart is a row of bars (Month nutrition, Year nutrition and hydration). */
export const PeriodBarsCard: React.FC<PeriodBarsCardProps> = ({
  tone = 'plain',
  category,
  icon,
  title,
  value,
  unit,
  caption,
  chart,
  footer,
  testID,
  label,
  onPress,
}) => (
  <OverviewCard
    compact
    tone={tone}
    onPress={onPress}
    label={label}
    testID={testID}
    style={styles.flex}
  >
    <CardHead title={title} icon={icon} tone={tone} category={category} />
    <View style={styles.block}>
      <Metric value={value} unit={unit} />
      <Muted>{caption}</Muted>
    </View>
    <View style={styles.chart}>
      <GroupedBarChart {...chart} category={category} />
    </View>
    <CardDivider tone={tone} style={styles.divider} />
    <Text style={styles.foot}>{footer}</Text>
  </OverviewCard>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  block: { marginTop: 13 },
  chart: { marginTop: 10 },
  divider: { marginTop: 5, marginBottom: 9 },
  foot: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 15, color: P.foot },
});
