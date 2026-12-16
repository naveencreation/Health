import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { svgPressProps } from '@/components/common/svgPress';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { BMI_CATEGORIES } from '@/services/domain/bmi';
import { TileIcon } from './DetailParts';
import { PressableScale } from '@/components/motion';
import type {
  BodyAxis,
  BodyAxisLabel,
  BodyChartPoint,
  BodyJourneyPoint,
} from '@/features/insights/services/bodyDetail';

const B = InsightsCategoryColors.body;

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants' as const,
};

/** The hero illustration: a bathroom scale on a soft hill, with a sprig. Decorative. */
export const ScaleArt: React.FC<{ size?: number }> = ({ size = 106 }) => (
  // Hidden through a View: on web the <svg> element does not know the screen-reader props
  <View {...HIDDEN}>
    <Svg viewBox="0 0 120 120" width={size} height={size} testID="body-scale-art">
      <Circle cx={60} cy={59} r={53} fill={P.bodyArtDisc} />
      <Circle cx={87} cy={23} r={11} fill={P.bodyArtSun} />
      <Path d="M6 91Q35 62 66 88T114 78V107Q60 125 6 107Z" fill={P.bodyArtHill} />
      {/* An SVG transform string: `origin` becomes an invalid DOM attribute on web */}
      <G transform="rotate(-7 59 66)">
        <Rect
          x={25}
          y={39}
          width={70}
          height={65}
          rx={16}
          fill={P.bodyArtScale}
          stroke={P.bodyArtScaleEdge}
          strokeWidth={1.5}
        />
        <Path d="M44 60a16 16 0 0 1 32 0v7H44Z" fill={P.bodyArtDial} stroke={P.bodyArtDialEdge} />
        <Path
          d="M60 64l9-12"
          stroke={P.bodyArtNeedle}
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
        <Circle cx={60} cy={64} r={2.5} fill={P.bodyArtNeedle} />
        <Path
          d="M37 87h46"
          stroke={P.bodyArtFoot}
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
        />
      </G>
      <Path
        d="M103 101Q101 81 109 66M104 90q-13-1-16-12 13 1 16 12Z M105 84q10-5 11-14-10 2-11 14Z"
        fill={P.bodyArtPlant}
        stroke={P.bodyArtPlant}
        strokeWidth={1}
      />
    </Svg>
  </View>
);

/** The clock line under the hero weight: '1 Oct · 11:39 PM'. */
export const HeroTimeLine: React.FC<{ text: string }> = ({ text }) => (
  <View style={styles.timeRow} testID="body-hero-date">
    <Ionicons name="time-outline" size={13} color={B.strong} />
    <Text style={styles.timeText}>{text}</Text>
  </View>
);

// ---- Weight line chart ----

const VB = { width: 326, height: 208, left: 34, right: 316, top: 22, bottom: 182, labelY: 201 };

export interface WeightLineChartProps {
  points: BodyChartPoint[];
  axis: BodyAxis;
  goal: { value: number; label: string } | null;
  axisLabels: BodyAxisLabel[];
  sparse: boolean;
  showValues: boolean;
  selected: number | null;
  onSelect: (index: number) => void;
  testID: string;
  accessibilityLabel: string;
}

/**
 * Recorded weigh-ins as points, joined by a line through real readings only (dashed when sparse),
 * with a dashed goal line. Each point is a button; a single reading is a point with no line.
 */
export const WeightLineChart: React.FC<WeightLineChartProps> = ({
  points,
  axis,
  goal,
  axisLabels,
  sparse,
  showValues,
  selected,
  onSelect,
  testID,
  accessibilityLabel,
}) => {
  const span = axis.top - axis.bottom || 1;
  const xOf = (pos: number) => VB.left + pos * (VB.right - VB.left);
  const yOf = (v: number) => VB.bottom - ((v - axis.bottom) / span) * (VB.bottom - VB.top);
  const font = Fonts.urbanist.regular;
  const xy = points.map(p => ({ x: xOf(p.pos), y: yOf(p.value) }));
  const gap = xy.length > 1 ? Math.min(...xy.slice(1).map((c, i) => c.x - xy[i].x)) : 44;
  const hit = Math.max(11, Math.min(22, gap / 2));
  const line = xy
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join('');
  const goalY = goal ? yOf(goal.value) : null;

  return (
    <Svg
      viewBox={`0 0 ${VB.width} ${VB.height}`}
      style={[styles.chart, { aspectRatio: VB.width / VB.height }]}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {axis.ticks.map(t => (
        <React.Fragment key={t.value}>
          <Path
            d={`M${VB.left} ${yOf(t.value).toFixed(1)}H${VB.right}`}
            stroke={P.gridLine}
            fill="none"
          />
          <SvgText
            x={VB.left - 7}
            y={yOf(t.value) + 3}
            textAnchor="end"
            fontSize={9}
            fontFamily={font}
            fill={P.chartCaption}
          >
            {t.label}
          </SvgText>
        </React.Fragment>
      ))}
      {goalY !== null && goal ? (
        <>
          <Path
            d={`M${VB.left} ${goalY.toFixed(1)}H${VB.right}`}
            stroke={B.strong}
            strokeDasharray="4 4"
            fill="none"
          />
          <SvgText
            x={VB.right - 1}
            y={goalY - 6}
            textAnchor="end"
            fontSize={10}
            fontFamily={font}
            fill={B.strong}
          >
            {goal.label}
          </SvgText>
        </>
      ) : null}
      {points.length >= 2 ? (
        <Path
          d={line}
          fill="none"
          stroke={B.accent}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={sparse ? '4 4' : undefined}
        />
      ) : null}
      {points.map((p, i) => {
        const on = selected === i;
        return (
          <React.Fragment key={p.key}>
            {on ? <Circle cx={xy[i].x} cy={xy[i].y} r={9} fill={B.soft} /> : null}
            <Circle
              cx={xy[i].x}
              cy={xy[i].y}
              r={5}
              fill={on ? B.strong : B.accent}
              stroke={P.card}
              strokeWidth={on ? 1.5 : 2}
            />
            {showValues || on ? (
              <SvgText
                x={xy[i].x}
                y={xy[i].y - (on ? 14 : 9)}
                textAnchor="middle"
                fontSize={10}
                fontFamily={on ? Fonts.urbanist.semiBold : font}
                fill={on ? P.textHeroHeadline : B.strong}
              >
                {p.valueText}
              </SvgText>
            ) : null}
          </React.Fragment>
        );
      })}
      {axisLabels.map(a => (
        <SvgText
          key={`ax-${a.pos}`}
          x={xOf(a.pos)}
          y={VB.labelY}
          textAnchor={a.pos === 0 ? 'start' : a.pos === 1 ? 'end' : 'middle'}
          fontSize={9}
          fontFamily={font}
          fill={P.chartCaption}
        >
          {a.text}
        </SvgText>
      ))}
      {points.map((p, i) => (
        <Circle
          key={`hit-${p.key}`}
          testID={`${testID}-point-${i}`}
          cx={xy[i].x}
          cy={xy[i].y}
          r={hit}
          fill="transparent"
          {...svgPressProps(() => onSelect(i), {
            label: selected === i ? `${p.label}, selected` : p.label,
          })}
        />
      ))}
    </Svg>
  );
};

// ---- Journey track ----

const TRACK = { width: 320, height: 91, left: 18, right: 302, y: 34 };

export const JourneyTrackView: React.FC<{
  points: BodyJourneyPoint[];
  solidEnd: number;
  accessibilityLabel: string;
  testID?: string;
}> = ({ points, solidEnd, accessibilityLabel, testID }) => {
  const xOf = (f: number) => TRACK.left + f * (TRACK.right - TRACK.left);
  // Points that land on the same spot (a reached goal) share one label
  const groups: {
    fraction: number;
    anchor: BodyJourneyPoint['anchor'];
    items: BodyJourneyPoint[];
  }[] = [];
  for (const p of points) {
    const g = groups.find(x => Math.abs(x.fraction - p.fraction) < 0.001);
    if (g) g.items.push(p);
    else groups.push({ fraction: p.fraction, anchor: p.anchor, items: [p] });
  }
  const start = points.find(p => p.key === 'start');
  const goal = points.find(p => p.key === 'goal');
  const latest = points.find(p => p.key === 'latest');
  const startX = xOf(start?.fraction ?? 0);
  const solidX = xOf(solidEnd);
  return (
    <Svg
      viewBox={`0 0 ${TRACK.width} ${TRACK.height}`}
      style={[styles.journey, { aspectRatio: TRACK.width / TRACK.height }]}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Path
        d={`M${TRACK.left} ${TRACK.y}H${TRACK.right}`}
        stroke={B.line}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={`M${startX} ${TRACK.y}H${solidX}`}
        stroke={B.accent}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      {solidEnd < 0.999 ? (
        <Path
          d={`M${solidX} ${TRACK.y}H${TRACK.right}`}
          stroke={P.bodyDash}
          strokeWidth={3}
          strokeDasharray="4 5"
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
      {start ? <Circle cx={startX} cy={TRACK.y} r={5} fill={B.accent} /> : null}
      {goal ? (
        <Circle
          cx={xOf(goal.fraction)}
          cy={TRACK.y}
          r={7}
          fill={P.card}
          stroke={B.strong}
          strokeWidth={2}
        />
      ) : null}
      {latest ? (
        <Circle
          cx={xOf(latest.fraction)}
          cy={TRACK.y}
          r={7}
          fill={B.strong}
          stroke={B.tint}
          strokeWidth={2}
        />
      ) : null}
      {groups.map(g => {
        const x = g.anchor === 'start' ? 8 : g.anchor === 'end' ? 312 : xOf(g.fraction);
        const anchor = g.anchor === 'middle' ? 'middle' : g.anchor;
        return (
          <React.Fragment key={g.items.map(i => i.key).join('-')}>
            <SvgText
              x={x}
              y={59}
              textAnchor={anchor}
              fontSize={13}
              fontFamily={Fonts.urbanist.semiBold}
              fill={B.strong}
            >
              {g.items[0].label}
            </SvgText>
            <SvgText
              x={x}
              y={74}
              textAnchor={anchor}
              fontSize={10}
              fontFamily={Fonts.urbanist.regular}
              fill={P.muted}
            >
              {g.items.map(i => i.caption).join(' · ')}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
};

// ---- BMI band bar ----

// The standard BMI colours (blue, green, yellow, orange); the labels and the marker carry the meaning
const BAND_COLORS = (['underweight', 'normal', 'overweight', 'obese_1'] as const).map(
  id => BMI_CATEGORIES.find(c => c.id === id)!.color
);

export const BmiBand: React.FC<{
  markerFraction: number;
  bandLabels: string[];
  accessibilityLabel: string;
}> = ({ markerFraction, bandLabels, accessibilityLabel }) => (
  <View>
    <View
      style={styles.bmiScale}
      accessible
      accessibilityLabel={accessibilityLabel}
      testID="body-bmi-scale"
    >
      {BAND_COLORS.map((c, i) => (
        <View key={i} style={[styles.bmiBand, { backgroundColor: c }]} />
      ))}
      <View
        style={[styles.bmiPointer, { left: `${Math.max(0, Math.min(1, markerFraction)) * 100}%` }]}
        {...HIDDEN}
      />
    </View>
    <View style={styles.bmiLabels} {...HIDDEN}>
      {bandLabels.map(l => (
        <Text key={l} style={styles.bmiLabel}>
          {l}
        </Text>
      ))}
    </View>
  </View>
);

// ---- Links and journal ----

const LINK_HIT = { top: 14, bottom: 14, left: 10, right: 10 };

/** A small text link with a chevron, e.g. 'Review goal'. */
export const BodyLink: React.FC<{ label: string; onPress: () => void; testID: string }> = ({
  label,
  onPress,
  testID,
}) => (
  <PressableScale
    size="small"
    onPress={onPress}
    hitSlop={LINK_HIT}
    accessibilityRole="button"
    accessibilityLabel={label}
    testID={testID}
    style={styles.link}
  >
    <Text style={styles.linkText}>{label}</Text>
    <Ionicons name="chevron-forward" size={13} color={B.strong} />
  </PressableScale>
);

export const JournalRow: React.FC<{
  title: string;
  time: string;
  value: string;
  unit: string;
  delta: string | null;
  last?: boolean;
}> = ({ title, time, value, unit, delta, last }) => (
  <View
    style={[styles.journalRow, last && styles.journalRowLast]}
    accessible
    accessibilityLabel={`${title}, ${time}, ${value} ${unit}${delta ? `, ${delta} since the previous weigh-in` : ''}`}
    testID="body-journal-row"
  >
    <TileIcon name="scale-outline" />
    <View style={styles.flex}>
      <Text style={styles.journalTitle}>{title}</Text>
      <Text style={styles.journalSub}>{time}</Text>
    </View>
    <View style={styles.journalEnd}>
      <View style={styles.journalValueRow}>
        <Text style={styles.journalValue}>{value}</Text>
        <Text style={styles.journalUnit}>{unit}</Text>
      </View>
      {delta ? <Text style={styles.journalSub}>{delta}</Text> : null}
    </View>
  </View>
);

/** The small outlined pill beside card titles: 'Selected week', '2 entries'. */
export const DatePill: React.FC<{ text: string; testID?: string }> = ({ text, testID }) => (
  <View style={styles.pill} testID={testID}>
    <Text style={styles.pillText}>{text}</Text>
  </View>
);

/** The small outlined range badge: 'Goal passed', 'Overweight range'. */
export const RangeBadge: React.FC<{ text: string; onBody?: boolean; testID?: string }> = ({
  text,
  onBody,
  testID,
}) => (
  <View
    style={[styles.badge, { borderColor: onBody ? P.goalBadgeBodyBorder : P.noticeBorder }]}
    testID={testID}
  >
    <Text style={styles.badgeText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 7 },
  timeText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: B.strong },
  chart: { width: '100%', marginTop: 16, marginBottom: 2 },
  journey: { width: '100%', marginTop: 14 },
  bmiScale: {
    flexDirection: 'row',
    gap: 3,
    height: 10,
    marginTop: 25,
    marginBottom: 6,
  },
  bmiBand: { flex: 1, borderRadius: 3, elevation: 0 },
  bmiPointer: {
    position: 'absolute',
    top: -10,
    marginLeft: -5,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: P.bodyBmiPointer,
  },
  bmiLabels: { flexDirection: 'row', gap: 3 },
  bmiLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: P.muted,
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: B.strong },
  journalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: P.line,
  },
  journalRowLast: { borderBottomWidth: 0 },
  journalTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: P.textStrong },
  journalSub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.muted },
  journalEnd: { alignItems: 'flex-end' },
  journalValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  journalValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 19,
    letterSpacing: -0.6,
    color: P.textStrong,
    fontVariant: ['tabular-nums'],
  },
  journalUnit: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.unit },
  pill: {
    backgroundColor: P.dotOff,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  pillText: { fontFamily: Fonts.urbanist.regular, fontSize: 10, color: B.strong },
  badge: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 9,
  },
  badgeText: { fontFamily: Fonts.urbanist.regular, fontSize: 10, color: B.strong },
});
