import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  InsightsPalette as P,
  InsightsCategoryColors as K,
  type InsightsCategory,
} from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { PressableScale } from '@/components/motion';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type CardTone = 'plain' | 'tint' | 'body';

const TONE: Record<CardTone, { bg: string; border: string; line: string; tile: string }> = {
  plain: { bg: P.card, border: P.cardBorder, line: P.line, tile: P.tile },
  tint: {
    bg: K.hydration.tint,
    border: P.cardBorder,
    line: K.hydration.line,
    tile: K.hydration.soft,
  },
  body: { bg: K.body.tint, border: P.cardBorder, line: K.body.line, tile: K.body.soft },
};

interface OverviewCardProps {
  tone?: CardTone;
  compact?: boolean;
  onPress: () => void;
  label: string;
  testID: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** A whole-card button in the Insights design: white, tint or body-tint surface with a hairline. */
export const OverviewCard: React.FC<OverviewCardProps> = ({
  tone = 'plain',
  compact,
  onPress,
  label,
  testID,
  style,
  children,
}) => (
  <PressableScale
    size="large"
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    testID={testID}
    style={[
      styles.card,
      compact && styles.cardCompact,
      { backgroundColor: TONE[tone].bg, borderColor: TONE[tone].border },
      style,
    ]}
  >
    {children}
  </PressableScale>
);

interface CardHeadProps {
  title: string;
  icon: IconName;
  iconSize?: number;
  tone?: CardTone;
  /** The habit whose colours the icon tile takes; defaults from the tone */
  category?: InsightsCategory;
  /** Body card shows a bare icon instead of a tile */
  bare?: boolean;
  arrowSize?: number;
}

export const CardHead: React.FC<CardHeadProps> = ({
  title,
  icon,
  iconSize = 15,
  tone = 'plain',
  category,
  bare,
  arrowSize = 13,
}) => {
  const theme = category
    ? K[category]
    : tone === 'plain'
      ? null
      : K[tone === 'tint' ? 'hydration' : 'body'];
  return (
    <View style={styles.head}>
      {bare ? (
        <Ionicons name={icon} size={iconSize} color={K.body.strong} />
      ) : (
        <View style={[styles.tile, { backgroundColor: theme ? theme.soft : TONE[tone].tile }]}>
          <Ionicons name={icon} size={iconSize} color={theme ? theme.strong : P.tileIcon} />
        </View>
      )}
      <Text style={styles.headText}>{title}</Text>
      <View style={styles.arrow}>
        <Ionicons name="arrow-up-outline" size={arrowSize} color={P.arrow} />
      </View>
    </View>
  );
};

export const CardDivider: React.FC<{ tone?: CardTone; style?: StyleProp<ViewStyle> }> = ({
  tone = 'plain',
  style,
}) => <View style={[styles.line, { backgroundColor: TONE[tone].line }, style]} />;

interface MetricProps {
  value: string;
  unit?: string;
  suffix?: string;
}

/** The big number with its small unit, as in the design's `.metric`. */
export const Metric: React.FC<MetricProps> = ({ value, unit, suffix }) => (
  // A baseline row, not nested Text: mixed font sizes inside one Text grow the line box
  <View style={styles.metricRow}>
    <Text style={styles.metric} numberOfLines={1}>
      {value}
    </Text>
    {unit && value !== '–' ? <Text style={styles.unit}>{unit}</Text> : null}
    {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
  </View>
);

export const Muted: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Text style={styles.muted}>{children}</Text>
);

export const SectionTitle: React.FC<{
  title: string;
  subtitle: string;
  /** The empty states print a slightly tighter heading: spacing above, spacing below, text size */
  tight?: { top: number; bottom: number; size: number };
}> = ({ title, subtitle, tight }) => (
  <View style={[styles.section, tight && { marginTop: tight.top, marginBottom: tight.bottom }]}>
    <Text
      style={[styles.sectionTitle, tight && { fontSize: tight.size }]}
      accessibilityRole="header"
    >
      {title}
    </Text>
    <Text style={styles.sectionSub}>{subtitle}</Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    minWidth: 0,
    elevation: 0,
  },
  cardCompact: { padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  headText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: P.textHead,
    flexShrink: 1,
  },
  arrow: { marginLeft: 'auto', transform: [{ rotate: '45deg' }] },
  line: { height: 1 },
  metricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  metric: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 33,
    lineHeight: 35,
    letterSpacing: -1.3,
    color: P.textStrong,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  unit: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    letterSpacing: 0,
    color: P.unit,
  },
  suffix: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 23,
    letterSpacing: 0,
    color: P.slotUnit,
  },
  muted: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.muted },
  section: { marginTop: 25, marginBottom: 11 },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    letterSpacing: -0.5,
    color: P.textSection,
    marginBottom: 3,
  },
  sectionSub: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.textSectionSub },
});
