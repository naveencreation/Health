import React from 'react';
import { View, Text, StyleSheet, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useDetailTheme } from './DetailTheme';
import { ControlRadii } from '@/theme/controls';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** The tinted hero panel of a detail page, in the page's habit colour. */
export const DetailHero: React.FC<{
  testID?: string;
  children: React.ReactNode;
}> = ({ testID, children }) => {
  const theme = useDetailTheme();
  return (
    <View style={[styles.hero, { backgroundColor: theme.tint }]} testID={testID}>
      {children}
    </View>
  );
};

export const HeroTop: React.FC<{ eyebrow: string; tag?: string | null }> = ({ eyebrow, tag }) => {
  const theme = useDetailTheme();
  return (
    <View style={styles.between}>
      <Text style={[styles.eyebrow, { color: theme.strong }]}>{eyebrow}</Text>
      {tag ? (
        <View style={[styles.dataTag, { borderColor: theme.line }]}>
          <Text style={[styles.dataTagText, { color: theme.strong }]}>{tag}</Text>
        </View>
      ) : null}
    </View>
  );
};

/** The big hero number with a small unit beside it. */
export const BigMetric: React.FC<{
  value: string;
  unit?: string;
  size?: number;
  unitSize?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ value, unit, size = 49, unitSize = 12, style }) => (
  <View style={[styles.metricRow, style]}>
    <Text
      style={[
        styles.metric,
        { fontSize: size, lineHeight: Math.round(size * 1.12), letterSpacing: -size * 0.049 },
      ]}
      numberOfLines={1}
    >
      {value}
    </Text>
    {unit && value !== '–' ? (
      <Text style={[styles.unit, { fontSize: unitSize }]}>{unit}</Text>
    ) : null}
  </View>
);

export const MutedText: React.FC<{ small?: boolean; children: React.ReactNode }> = ({
  small,
  children,
}) => <Text style={small ? styles.mutedSmall : styles.muted}>{children}</Text>;

export const Chip: React.FC<{ text: string }> = ({ text }) => {
  const theme = useDetailTheme();
  return (
    <View style={styles.chip}>
      <Text style={[styles.chipText, { color: theme.strong }]}>{text}</Text>
    </View>
  );
};

export const HeroDivider: React.FC = () => {
  const theme = useDetailTheme();
  return <View style={[styles.heroLine, { backgroundColor: theme.line }]} />;
};

export const HeroHeadline: React.FC<{ headline: string; body: string }> = ({ headline, body }) => (
  <>
    <Text style={styles.headline} accessibilityRole="header">
      {headline}
    </Text>
    <Text style={styles.headBody}>{body}</Text>
  </>
);

/** A row of equal segments, filled where the bucket has a record. */
export const CoverageSegments: React.FC<{ flags: boolean[] }> = ({ flags }) => {
  const theme = useDetailTheme();
  return (
    <View
      style={[styles.dots, { gap: flags.length > 12 ? 2 : 5 }]}
      accessible
      accessibilityLabel={`${flags.filter(Boolean).length} of ${flags.length} recorded`}
      testID="detail-coverage"
    >
      {flags.map((on, i) => (
        <View key={i} style={[styles.dot, on && { backgroundColor: theme.accent }]} />
      ))}
    </View>
  );
};

export const SpaceBetween: React.FC<{
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ style, children }) => <View style={[styles.between, style]}>{children}</View>;

export const StrongSmall: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Text style={styles.strongSmall}>{children}</Text>
);

/** A white (or tinted) static card. */
export const DetailCard: React.FC<{
  tint?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: React.ReactNode;
}> = ({ tint, style, testID, children }) => {
  const theme = useDetailTheme();
  return (
    <View
      style={[styles.card, tint && { backgroundColor: theme.tint, borderColor: theme.line }, style]}
      testID={testID}
    >
      {children}
    </View>
  );
};

export const CardTitleRow: React.FC<{ title: string; unit?: string }> = ({ title, unit }) => (
  <View style={styles.between}>
    <Text style={styles.cardTitle}>{title}</Text>
    {unit ? <Text style={styles.unitSmall}>{unit}</Text> : null}
  </View>
);

export type LegendKind = 'solid' | 'dashedLine' | 'dashedBox' | 'outlined';

export const Legend: React.FC<{
  items: { label: string; kind: LegendKind; color?: string }[];
}> = ({ items }) => {
  const theme = useDetailTheme();
  return (
    <View style={styles.legend}>
      {items.map(item => (
        <View key={item.label} style={styles.legendItem}>
          {item.kind === 'dashedLine' ? (
            <View style={[styles.keyLine, { borderColor: theme.strong }]} />
          ) : (
            <View
              style={[
                styles.key,
                item.kind === 'solid' && { backgroundColor: item.color },
                item.kind === 'dashedBox' && [styles.keyDashed, { borderColor: theme.accent }],
                item.kind === 'outlined' && {
                  backgroundColor: item.color,
                  borderWidth: 1,
                  borderColor: P.noticeBorder,
                },
              ]}
            />
          )}
          <Text style={styles.legendText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
};

export const SelectionBar: React.FC<{ text: string; testID?: string }> = ({ text, testID }) => (
  <View style={styles.selection} testID={testID} accessibilityLiveRegion="polite">
    <Text style={styles.selectionText}>{text}</Text>
  </View>
);

export const SoftNote: React.FC<{ text: string }> = ({ text }) => (
  <View style={styles.soft}>
    <Text style={styles.softText}>{text}</Text>
  </View>
);

export const TileIcon: React.FC<{ name: IconName; tint?: boolean; size?: number }> = ({
  name,
  tint,
  size = 15,
}) => {
  const theme = useDetailTheme();
  return (
    <View style={[styles.tile, { backgroundColor: tint ? theme.soft : P.tile }]}>
      <Ionicons name={name} size={size} color={tint ? theme.strong : P.tileIcon} />
    </View>
  );
};

/** One of the two "closer look" tiles: a label, a value and the date it happened. */
export const FactTile: React.FC<{
  label: string;
  value: string;
  unit?: string;
  caption: string;
  tint?: boolean;
  testID?: string;
}> = ({ label, value, unit, caption, tint, testID }) => (
  <DetailCard tint={tint} style={[styles.factCard, styles.flex]} testID={testID}>
    <Text style={styles.mutedSmall}>{label}</Text>
    <BigMetric value={value} unit={unit} size={27} style={styles.factMetric} />
    <Text style={styles.mutedSmall}>{caption}</Text>
  </DetailCard>
);

export const InsightRow: React.FC<{
  icon: IconName;
  title: string;
  caption: string;
  value: string;
  last?: boolean;
  testID?: string;
}> = ({ icon, title, caption, value, last, testID }) => (
  <View style={[styles.insightRow, last && styles.insightRowLast]} testID={testID}>
    <TileIcon name={icon} />
    <View style={styles.flex}>
      <Text style={styles.insightTitle}>{title}</Text>
      <Text style={styles.mutedSmall}>{caption}</Text>
    </View>
    {value === '—' ? (
      <Text style={styles.muted}>{value}</Text>
    ) : (
      <Text style={styles.insightValue}>{value}</Text>
    )}
  </View>
);

/** The dark "A moment with Nomzo" card; without `onPress` the button is not drawn. */
export const ReflectionCard: React.FC<{
  subtitle: string;
  headline: string;
  body: string;
  onPress?: () => void;
}> = ({ subtitle, headline, body, onPress }) => (
  <View style={styles.coach} testID="detail-coach">
    <View style={styles.coachRow}>
      <View style={styles.avatar}>
        <Svg viewBox="0 0 48 48" width={38} height={38}>
          <Path d="M24 6 Q25 21 42 24 Q25 27 24 42 Q21 27 6 24 Q21 21 24 6Z" fill={P.riaSpark} />
          <Circle cx={36} cy={10} r={3} fill={P.riaSparkDot} />
          <Circle cx={11} cy={37} r={2} fill={P.riaSparkDot} />
        </Svg>
      </View>
      <View style={styles.flexShrink}>
        <Text style={styles.coachTitle}>A moment with Nomzo</Text>
        <Text style={styles.coachSub}>{subtitle}</Text>
      </View>
    </View>
    <Text style={styles.coachHeadline}>{headline}</Text>
    <Text style={styles.coachBody}>{body}</Text>
    {onPress ? (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Reflect with Nomzo"
        testID="detail-coach-action"
        style={styles.coachAction}
      >
        <Text style={styles.coachActionText}>Reflect with Nomzo</Text>
        <Ionicons name="arrow-forward" size={15} color={P.riaActionText} />
      </Pressable>
    ) : null}
  </View>
);

export const SectionHead: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {title}
    </Text>
    <Text style={styles.sectionSub}>{subtitle}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hero: { marginTop: 10, borderRadius: ControlRadii.card, borderCurve: 'continuous', padding: 18, elevation: 0 },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  dataTag: {
    borderWidth: 1,
    borderRadius: 100,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  dataTagText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 10 },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 10,
    marginBottom: 3,
  },
  metric: {
    fontFamily: Fonts.urbanist.bold,
    color: P.textStrong,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  unit: { fontFamily: Fonts.urbanist.regular, color: P.unit },
  unitSmall: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.unit },
  muted: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.muted },
  mutedSmall: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.muted },
  strongSmall: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    lineHeight: 16,
    color: P.textStrong,
  },
  chip: {
    backgroundColor: P.card,
    borderRadius: 100,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  chipText: { fontFamily: Fonts.urbanist.regular, fontSize: 11 },
  heroLine: { height: 1, marginVertical: 13 },
  headline: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.3,
    color: P.textHeroHeadline,
    marginTop: 15,
    marginBottom: 5,
  },
  headBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18,
    color: P.detailBody,
  },
  dots: { flexDirection: 'row', marginTop: 12 },
  dot: { flex: 1, height: 7, borderRadius: 5, backgroundColor: P.dotOff },
  card: {
    backgroundColor: P.card,
    borderColor: P.cardBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 16,
    minWidth: 0,
    elevation: 0,
  },
  cardTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: P.textStrong },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  legendText: { fontFamily: Fonts.urbanist.regular, fontSize: 10, color: P.legendText },
  key: { width: 9, height: 9, borderRadius: 2, marginRight: 5 },
  keyDashed: { borderWidth: 1, borderStyle: 'dashed' },
  keyLine: {
    width: 12,
    height: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    marginRight: 5,
  },
  selection: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: P.selectionBg,
    borderRadius: 10,
    borderCurve: 'continuous',
    marginTop: 10,
    paddingHorizontal: 10,
    elevation: 0,
  },
  selectionText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.selectionText,
    textAlign: 'center',
  },
  soft: {
    backgroundColor: P.calTrack,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 12,
    marginTop: 13,
    elevation: 0,
  },
  softText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.softText },
  tile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  factCard: { padding: 14 },
  factMetric: { marginTop: 8, marginBottom: 3 },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: P.line,
  },
  insightRowLast: { borderBottomWidth: 0, paddingBottom: 0 },
  insightTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: P.textStrong },
  insightValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 19,
    letterSpacing: -0.6,
    color: P.textStrong,
    fontVariant: ['tabular-nums'],
  },
  section: { marginTop: 24, marginBottom: 11 },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    letterSpacing: -0.5,
    color: P.textSection,
    marginBottom: 3,
  },
  sectionSub: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.textSectionSub },
  coach: {
    marginTop: 16,
    backgroundColor: P.ria,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 18,
    elevation: 0,
  },
  coachRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: P.riaAvatar,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  coachTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: P.riaText },
  coachSub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.riaSubtle, marginTop: 3 },
  coachHeadline: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 23,
    lineHeight: 27,
    letterSpacing: -0.3,
    color: P.riaText,
    marginTop: 15,
    marginBottom: 8,
  },
  coachBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18,
    color: P.riaMuted,
  },
  coachAction: {
    marginTop: 15,
    minHeight: 44,
    backgroundColor: P.riaAction,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 0,
  },
  coachActionText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.riaActionText },
});
