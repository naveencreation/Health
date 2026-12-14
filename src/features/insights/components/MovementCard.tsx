import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ringArc, ringSegments } from '@/services/insights/overviewChart';
import { goalDelta } from '@/services/insights/goalDelta';
import { fmtInt } from '@/utils/format';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { SetGoalLink } from './StateParts';

const M = InsightsCategoryColors.movement;

export interface MovementCardProps {
  /** Average steps per logged bucket; null when nothing is logged */
  avg: number | null;
  goal: number;
  /** Per bucket: did it meet the goal */
  hitFlags: boolean[];
  loggedBuckets: number;
  /** 'week' draws one segment per day; month and year draw one arc */
  mode: 'segments' | 'arc';
  /** 'Goal days' or 'Goal months' */
  ringCaption: string;
  /** Ring denominator in 'arc' mode (default: logged buckets) */
  ringTotal?: number;
  /** Footer row: the daily target by default, or e.g. the period's total steps */
  footer?: { label: string; value: string };
  /** Replaces 'Daily average' (partial data counts the days with steps) */
  caption?: string;
  /**
   * No step goal: no 'above your goal' line; the ring counts the days with steps (the flags) and
   * the foot links to the goals instead of showing a target.
   */
  onSetGoal?: () => void;
  onPress: () => void;
}

export const MovementCard: React.FC<MovementCardProps> = ({
  avg,
  goal,
  hitFlags,
  loggedBuckets,
  mode,
  ringCaption,
  ringTotal,
  footer,
  caption = 'Daily average',
  onSetGoal,
  onPress,
}) => {
  const hits = hitFlags.filter(Boolean).length;
  const delta = avg === null || onSetGoal ? null : goalDelta(avg, goal);
  const center =
    mode === 'segments' ? `${hits}/${hitFlags.length}` : `${hits}/${ringTotal ?? loggedBuckets}`;
  const arc = mode === 'arc' ? ringArc(hits, ringTotal ?? loggedBuckets) : null;
  return (
    <OverviewCard onPress={onPress} label="Movement details" testID="insights-card-movement">
      <CardHead
        title="Daily movement"
        icon="footsteps-outline"
        category="movement"
        iconSize={19}
        arrowSize={15}
      />
      <View style={styles.main}>
        <View style={styles.grow}>
          <Metric value={avg === null ? '–' : fmtInt(avg)} unit="steps" />
          <Muted>{caption}</Muted>
          {delta ? (
            <View style={styles.positive}>
              <Ionicons
                name={delta.direction === 'below' ? 'trending-down-outline' : 'trending-up-outline'}
                size={15}
                color={P.positive}
              />
              <Text style={styles.positiveText}>{delta.text}</Text>
            </View>
          ) : null}
        </View>
        <Svg
          viewBox="0 0 116 116"
          style={styles.ring}
          accessibilityLabel={`${center} ${(onSetGoal ? 'Days logged' : ringCaption).toLowerCase()}`}
        >
          <Circle cx={58} cy={58} r={46} stroke={M.soft} strokeWidth={9} fill="none" />
          {mode === 'segments'
            ? ringSegments(hitFlags).map((s, i) => (
                <Path
                  key={i}
                  d={s.d}
                  stroke={s.on ? M.accent : M.soft}
                  strokeWidth={9}
                  strokeLinecap="round"
                  fill="none"
                />
              ))
            : arc && (
                <Path d={arc} stroke={M.accent} strokeWidth={9} strokeLinecap="round" fill="none" />
              )}
          <SvgText
            x={58}
            y={57}
            textAnchor="middle"
            fontSize={mode === 'arc' ? 23 : 25}
            fontFamily={Fonts.urbanist.semiBold}
            fill={P.ringText}
          >
            {center}
          </SvgText>
          <SvgText
            x={58}
            y={73}
            textAnchor="middle"
            fontSize={9}
            fontFamily={Fonts.urbanist.regular}
            fill={P.ringCaption}
          >
            {onSetGoal ? 'Days logged' : ringCaption}
          </SvgText>
        </Svg>
      </View>
      <CardDivider style={styles.divider} />
      <View style={styles.targetRow}>
        <Text style={styles.targetLabel}>
          {onSetGoal ? 'No daily step goal' : (footer?.label ?? 'Daily target')}
        </Text>
        {onSetGoal ? (
          <SetGoalLink onPress={onSetGoal} testID="insights-set-goal-steps" />
        ) : (
          <Text style={styles.target}>{footer?.value ?? `${fmtInt(goal)} steps`}</Text>
        )}
      </View>
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  grow: { flex: 1, minWidth: 0 },
  positive: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 7 },
  positiveText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.positive },
  ring: { width: 105, height: 105 },
  divider: { marginVertical: 13 },
  targetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  targetLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.muted },
  target: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.target },
});
