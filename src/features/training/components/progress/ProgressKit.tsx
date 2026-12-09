import React from 'react';
import { StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Polyline } from 'react-native-svg';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';

/** Small shared pieces of the Progress screens (cards, eyebrows, chips, sparkline). */

export const ProgressCard: React.FC<{
  children: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({ children, onPress, accessibilityLabel, style, testID }) =>
  onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[kit.card, style]}
      testID={testID}
    >
      {children}
    </PressableScale>
  ) : (
    <View style={[kit.card, style]} testID={testID}>
      {children}
    </View>
  );

export const Eyebrow: React.FC<{
  children: React.ReactNode;
  icon?: keyof typeof Ionicons.glyphMap;
}> = ({ children, icon }) => (
  <View style={kit.eyebrowRow}>
    {icon ? <Ionicons name={icon} size={14} color={Colors.textSecondary} /> : null}
    <Text style={kit.eyebrow}>{children}</Text>
  </View>
);

export const BigNumber: React.FC<{
  value: string;
  unit?: string;
  color?: string;
  size?: number;
}> = ({ value, unit, color = Colors.textPrimary, size = 28 }) => (
  <Text
    style={[kit.big, { color, fontSize: size }]}
    accessibilityLabel={`${value} ${unit ?? ''}`.trim()}
  >
    {value}
    {unit ? <Text style={kit.bigUnit}> {unit}</Text> : null}
  </Text>
);

export const DeltaBadge: React.FC<{ text: string; tone?: 'up' | 'down' | 'flat' }> = ({
  text,
  tone = 'flat',
}) => (
  <View
    style={[
      kit.badge,
      tone === 'up' && { backgroundColor: Colors.trainingLight },
      tone === 'down' && { backgroundColor: Colors.surfaceInset },
    ]}
  >
    <Ionicons
      name={tone === 'up' ? 'trending-up' : tone === 'down' ? 'trending-down' : 'remove'}
      size={13}
      color={tone === 'up' ? Colors.trainingDark : Colors.textSecondary}
    />
    <Text style={[kit.badgeText, tone === 'up' && { color: Colors.trainingDark }]}>{text}</Text>
  </View>
);

export const ChipRow: React.FC<{
  options: { value: string; label: string }[];
  value: string | null;
  onChange: (v: string) => void;
  testID?: string;
}> = ({ options, value, onChange, testID }) => (
  <View style={kit.chipRow} accessibilityRole="tablist" testID={testID}>
    {options.map(o => {
      const on = o.value === value;
      return (
        <PressableScale
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: on }}
          accessibilityLabel={o.label}
          style={[kit.chip, on && kit.chipOn]}
        >
          <Text style={[kit.chipText, on && kit.chipTextOn]}>{o.label}</Text>
        </PressableScale>
      );
    })}
  </View>
);

export const Hint: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  children,
  style,
}) => <Text style={[kit.hint, style as object]}>{children}</Text>;

/** Tiny line chart: no axes, an end dot. Empty input draws a flat dashed baseline. */
export const Sparkline: React.FC<{
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  accessibilityLabel?: string;
}> = ({ values, width = 150, height = 48, color = Colors.training, accessibilityLabel }) => {
  const pad = 4;
  let pts = '';
  if (values.length >= 2) {
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const range = hi - lo || 1;
    pts = values
      .map((v, i) => {
        const x = pad + (i * (width - pad * 2)) / (values.length - 1);
        const y = height - pad - ((v - lo) / range) * (height - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }
  return (
    <Svg
      width={width}
      height={height}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? 'Trend line'}
    >
      {pts ? (
        <Polyline
          points={pts}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <Polyline
          points={`${pad},${height / 2} ${width - pad},${height / 2}`}
          fill="none"
          stroke={Colors.trainingBorder}
          strokeWidth={2}
          strokeDasharray="4,4"
        />
      )}
    </Svg>
  );
};

export const kit = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
    elevation: 0,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  big: { fontFamily: Fonts.urbanist.bold, fontVariant: ['tabular-nums'] },
  bigUnit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.surfaceInset,
  },
  badgeText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  chipOn: { backgroundColor: Colors.trainingLight, borderColor: Colors.trainingBorder },
  chipText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  chipTextOn: { color: Colors.trainingDark },
  hint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  rowBtn: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  rowSub: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  headline: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  listRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  listLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  listValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
