import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import {
  layoutWeighIns,
  WEIGH_VIEW,
  type WeighInInput,
} from '@/features/insights/services/noGoalCharts';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { SetGoalLink } from './StateParts';
import { ControlRadii } from '@/theme/controls';
const B = InsightsCategoryColors.body;

export interface LastKnownWeightCardProps {
  /** 'week' | 'month' | 'year' */
  periodWord: string;
  /** The last weigh-in before the period, in the display unit */
  value: string;
  unit: string;
  /** '1 Oct 2026' */
  dateLabel: string;
  /** 'Goal · 90 kg'; null without a weight goal */
  goalLabel: string | null;
  onPress: () => void;
}

/** Partial data: the period has no weigh-in, so the card shows the last earlier one and says so. */
export const LastKnownWeightCard: React.FC<LastKnownWeightCardProps> = ({
  periodWord,
  value,
  unit,
  dateLabel,
  goalLabel,
  onPress,
}) => (
  <OverviewCard tone="body" onPress={onPress} label="Body details" testID="insights-card-body">
    <CardHead title="Body weight" icon="scale-outline" tone="body" bare arrowSize={15} />
    <View style={styles.main}>
      <View style={styles.grow}>
        <Text style={styles.noWeighIn}>No weigh-in</Text>
        <Muted>{`In this selected ${periodWord}`}</Muted>
      </View>
      <Text style={styles.badge}>Last known</Text>
    </View>
    <View style={styles.lastRow}>
      <View>
        <Muted>Last recorded weight</Muted>
        <View style={styles.lastValue}>
          <Text style={styles.lastNumber}>{value}</Text>
          <Text style={styles.unit}>{unit}</Text>
        </View>
      </View>
      <View style={styles.lastRight}>
        <Muted>{dateLabel}</Muted>
        {goalLabel ? <Text style={styles.goalLabel}>{goalLabel}</Text> : null}
      </View>
    </View>
    <CardDivider tone="body" style={styles.divider} />
    <View style={styles.note}>
      <Ionicons name="time-outline" size={15} color={P.muted} />
      <Text style={styles.noteText}>{`Earlier record · not part of this ${periodWord}`}</Text>
    </View>
  </OverviewCard>
);

export interface NoGoalWeightCardProps {
  /** Latest weigh-in, display unit; null when none was ever logged */
  current: { text: string; unit: string; lastLabel: string | null } | null;
  /** The period's weigh-ins, oldest first, in the display unit */
  points: WeighInInput[];
  onSetGoal: () => void;
  onPress: () => void;
}

const fmt = (v: number) => String(+v.toFixed(1));

/** No target weight: the weigh-ins of the period as a line, and an optional-goal footer. */
export const NoGoalWeightCard: React.FC<NoGoalWeightCardProps> = ({
  current,
  points,
  onSetGoal,
  onPress,
}) => {
  const plot = layoutWeighIns(points);
  return (
    <OverviewCard tone="body" onPress={onPress} label="Body details" testID="insights-card-body">
      <CardHead title="Body weight" icon="scale-outline" tone="body" bare arrowSize={13} />
      <View style={styles.main}>
        <View style={styles.grow}>
          {current ? (
            <>
              <Metric value={current.text} unit={current.unit} />
              <Muted>
                {current.lastLabel ? `Last recorded · ${current.lastLabel}` : 'Last recorded'}
              </Muted>
            </>
          ) : (
            <>
              <Text style={styles.noWeighIn}>No weigh-ins yet</Text>
              <Muted>Log your weight to see how far you have come.</Muted>
            </>
          )}
        </View>
        <Text style={styles.goalBadge}>No weight goal</Text>
      </View>
      {plot ? (
        <Svg
          viewBox="0 0 310 100"
          style={styles.chart}
          accessibilityLabel={`Weigh-ins: ${plot.labels.map(l => fmt(l.value)).join(', ')}`}
          testID="insights-weighin-chart"
        >
          <Path d={`M8 ${WEIGH_VIEW.baseline}H302`} stroke={B.line} fill="none" />
          {plot.areaPath ? <Path d={plot.areaPath} fill={B.soft} /> : null}
          {plot.dots.length > 1 ? (
            <Path
              d={plot.linePath}
              fill="none"
              stroke={B.accent}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          <G fill={B.strong}>
            {plot.dots.map((d, i) => (
              <Circle key={i} cx={d.x} cy={d.y} r={4} />
            ))}
          </G>
          <G fill={P.goalMuted} fontSize={10} fontFamily={Fonts.urbanist.regular}>
            {plot.labels.map(l => (
              <SvgText key={`v-${l.key}`} x={l.x} y={l.valueY} textAnchor={l.anchor}>
                {fmt(l.value)}
              </SvgText>
            ))}
            {plot.labels.map(l => (
              <SvgText key={`d-${l.key}`} x={l.x} y={WEIGH_VIEW.dateY} textAnchor={l.anchor}>
                {l.date}
              </SvgText>
            ))}
          </G>
        </Svg>
      ) : null}
      <CardDivider tone="body" style={styles.dividerGoal} />
      <View style={styles.footRow}>
        <Text style={styles.footText}>Weight goal is optional</Text>
        <SetGoalLink onPress={onSetGoal} testID="insights-set-goal-weight" />
      </View>
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 14,
  },
  grow: { flex: 1, minWidth: 0 },
  noWeighIn: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 25,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: P.textStrong,
  },
  badge: {
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: P.badgeBorder,
    borderRadius: 20,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: P.muted,
  },
  goalBadge: {
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: P.goalBadgeBodyBorder,
    borderRadius: 20,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: P.muted,
  },
  lastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 15,
    padding: 12,
    backgroundColor: P.lastKnownBg,
    borderWidth: 1,
    borderColor: P.lastKnownBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  lastValue: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  lastNumber: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.8,
    color: P.lastKnownValue,
  },
  unit: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.unit },
  lastRight: { alignItems: 'flex-end' },
  goalLabel: {
    marginTop: 5,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.muted,
  },
  divider: { marginTop: 3, marginBottom: 13 },
  dividerGoal: { marginVertical: 13 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.muted,
    flexShrink: 1,
  },
  chart: { width: '100%', aspectRatio: 310 / 100, marginTop: 14 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footText: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.muted },
});
