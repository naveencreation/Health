import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useDetailTheme } from './DetailTheme';
import type { GoalDayCell } from '@/features/insights/services/movementDetail';

/** The hero path winding between trees. */
export const TrailArt: React.FC = () => (
  <Svg viewBox="0 0 104 108" width={96} height={100} accessibilityLabel="Path with trees">
    <Circle cx={52} cy={53} r={47} fill={P.artTrailDisc} />
    <Path d="M7 69Q30 35 55 65T99 52V92Q52 116 7 90Z" fill={P.artTrailHill} />
    <Path
      d="M28 99Q68 83 51 66T67 39"
      fill="none"
      stroke={P.artTrailPath}
      strokeWidth={10}
      strokeLinecap="round"
    />
    <Circle cx={72} cy={23} r={11} fill={P.artTrailSun} />
    <Path
      d="M15 77V42M5 60L15 46L25 60M7 70L15 58L23 70M83 90V57M74 74L83 61L92 74"
      fill="none"
      stroke={P.artTrailTree}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <G fill={P.artTrailSteps} transform="translate(0 -1)">
      <Ellipse cx={45} cy={82} rx={3} ry={5} transform="rotate(25 45 82)" />
      <Ellipse cx={54} cy={74} rx={3} ry={5} transform="rotate(-22 54 74)" />
      <Ellipse cx={49} cy={64} rx={3} ry={5} />
      <Ellipse cx={56} cy={54} rx={3} ry={5} transform="rotate(25 56 54)" />
    </G>
  </Svg>
);

const R = 46;
const C = 2 * Math.PI * R;

/** The goal-days ring: a rounded arc from 12 o'clock around a percentage. */
export const GoalRing: React.FC<{
  fraction: number;
  percent: number;
  caption: string;
  label: string;
}> = ({ fraction, percent, caption, label }) => {
  const theme = useDetailTheme();
  const len = C * Math.max(0, Math.min(1, fraction));
  return (
    <Svg viewBox="0 0 120 120" style={styles.ring} accessibilityLabel={label} testID="goal-ring">
      <Circle cx={60} cy={60} r={R} fill="none" stroke={P.line} strokeWidth={10} />
      {len > 0 ? (
        <Circle
          cx={60}
          cy={60}
          r={R}
          fill="none"
          stroke={theme.accent}
          strokeWidth={10}
          strokeDasharray={`${len} ${C}`}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
      ) : null}
      <SvgText
        x={60}
        y={57}
        textAnchor="middle"
        fontSize={23}
        fontFamily={Fonts.urbanist.bold}
        fill={P.ringText}
      >
        {`${percent}%`}
      </SvgText>
      <SvgText
        x={60}
        y={74}
        textAnchor="middle"
        fontSize={10}
        fontFamily={Fonts.urbanist.regular}
        fill={P.muted}
      >
        {caption}
      </SvgText>
    </Svg>
  );
};

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Which days reached the goal: a check or a dash per weekday for a week, a compact calendar for a
 * month. A year has no strip.
 */
export const GoalDays: React.FC<{
  kind: 'row' | 'calendar';
  cells: GoalDayCell[];
  leadingBlanks: number;
}> = ({ kind, cells, leadingBlanks }) => {
  const theme = useDetailTheme();
  const hit = { backgroundColor: theme.strong };
  if (kind === 'row') {
    return (
      <View style={styles.weekRow} testID="goal-days">
        {cells.map((c, i) => (
          <View key={i} style={styles.weekCol}>
            <View style={[styles.weekBox, c.status === 'hit' && hit]}>
              {c.status === 'hit' ? (
                <Ionicons name="checkmark" size={15} color={P.card} />
              ) : (
                <Text style={styles.dash}>–</Text>
              )}
            </View>
            <Text style={styles.weekLabel}>{c.label}</Text>
          </View>
        ))}
      </View>
    );
  }
  const slots: (GoalDayCell | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...cells,
  ];
  while (slots.length % 7 !== 0) slots.push(null);
  const rows = Array.from({ length: slots.length / 7 }, (_, r) => slots.slice(r * 7, r * 7 + 7));
  return (
    <View style={styles.calendar} testID="goal-days">
      <View style={styles.calRow}>
        {WEEKDAY_LETTERS.map((l, i) => (
          <Text key={i} style={styles.calWeekday}>
            {l}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.calRow}>
          {row.map((c, i) =>
            c ? (
              <View
                key={i}
                style={[styles.calCell, c.status === 'hit' && hit]}
                accessibilityLabel={`Day ${c.label}${c.status === 'hit' ? ', goal reached' : ''}`}
              >
                <Text style={[styles.calNum, c.status === 'hit' && styles.calNumHit]}>
                  {c.label}
                </Text>
              </View>
            ) : (
              <View key={i} style={styles.calBlank} />
            )
          )}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  ring: { width: 118, height: 118, flexShrink: 0 },
  weekRow: { flexDirection: 'row', gap: 5, marginTop: 14 },
  weekCol: { flex: 1, alignItems: 'center' },
  weekBox: {
    alignSelf: 'stretch',
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: P.calTrack,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
    elevation: 0,
  },
  dash: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.dayDash },
  weekLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 10, color: P.muted },
  calendar: { marginTop: 14, gap: 5 },
  calRow: { flexDirection: 'row', gap: 5 },
  calWeekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: P.calWeekday,
  },
  calCell: {
    flex: 1,
    height: 26,
    borderRadius: 7,
    borderCurve: 'continuous',
    backgroundColor: P.calTrack,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  calBlank: { flex: 1, height: 26 },
  calNum: { fontFamily: Fonts.urbanist.semiBold, fontSize: 10, color: P.dayDash },
  calNumHit: { color: P.card },
});
