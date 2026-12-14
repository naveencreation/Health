import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { JourneyTrack } from '@/features/weight/services/journeyTrack';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
const B = InsightsCategoryColors.body;

export interface BodyWeightCardProps {
  /** Null when no weigh-in was ever logged */
  current: { text: string; unit: string; lastLabel: string | null } | null;
  /** "−8.0 kg"; null hides the right column */
  change: string | null;
  track: JourneyTrack | null;
  formatValue: (v: number) => string;
  onPress: () => void;
}

const X0 = 12;
const SPAN = 286;
const Y = 25;
const CAPTION: Record<string, string> = { start: 'Start', goal: 'Goal', latest: 'Latest' };

export const BodyWeightCard: React.FC<BodyWeightCardProps> = ({
  current,
  change,
  track,
  formatValue,
  onPress,
}) => {
  const x = (f: number) => X0 + f * SPAN;
  return (
    <OverviewCard tone="body" onPress={onPress} label="Body details" testID="insights-card-body">
      <CardHead title="Body weight" icon="scale-outline" tone="body" bare arrowSize={15} />
      {current ? (
        <>
          <View style={styles.main}>
            <View>
              <Metric value={current.text} unit={current.unit} />
              <Muted>
                {current.lastLabel ? `Last recorded · ${current.lastLabel}` : 'Last recorded'}
              </Muted>
            </View>
            {change ? (
              <View style={styles.right}>
                <Text style={styles.delta}>{change}</Text>
                <Muted>Since starting</Muted>
              </View>
            ) : null}
          </View>
          {track ? (
            <Svg
              viewBox="0 0 310 79"
              style={styles.journey}
              accessibilityLabel={track.points
                .map(p => `${CAPTION[p.key]} ${formatValue(p.value)}`)
                .join(', ')}
            >
              <Path
                d={`M${x(0)} ${Y}H${x(1)}`}
                stroke={B.line}
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d={`M${x(0)} ${Y}H${x(track.solidEnd)}`}
                stroke={B.accent}
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
              />
              {track.solidEnd < 1 ? (
                <Path
                  d={`M${x(track.solidEnd)} ${Y}H${x(1)}`}
                  stroke={P.bodyDash}
                  strokeWidth={3}
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : null}
              {track.points.map(p =>
                p.key === 'start' ? (
                  <Circle key={p.key} cx={x(p.fraction)} cy={Y} r={5} fill={B.accent} />
                ) : p.key === 'goal' ? (
                  <Circle
                    key={p.key}
                    cx={x(p.fraction)}
                    cy={Y}
                    r={7}
                    fill={P.card}
                    stroke={B.strong}
                    strokeWidth={2}
                  />
                ) : (
                  <Circle
                    key={p.key}
                    cx={x(p.fraction)}
                    cy={Y}
                    r={7}
                    fill={B.strong}
                    stroke={B.tint}
                    strokeWidth={2}
                  />
                )
              )}
              <G>
                {track.points.map(p => (
                  <SvgText
                    key={`v-${p.key}`}
                    x={x(p.fraction)}
                    y={49}
                    textAnchor={p.anchor}
                    fontSize={12}
                    fontFamily={Fonts.urbanist.semiBold}
                    fill={B.strong}
                  >
                    {formatValue(p.value)}
                  </SvgText>
                ))}
                {track.points.map(p => (
                  <SvgText
                    key={`c-${p.key}`}
                    x={x(p.fraction)}
                    y={64}
                    textAnchor={p.anchor}
                    fontSize={10}
                    fontFamily={Fonts.urbanist.regular}
                    fill={P.chartCaption}
                  >
                    {CAPTION[p.key]}
                  </SvgText>
                ))}
              </G>
            </Svg>
          ) : null}
          <CardDivider tone="body" style={styles.divider} />
          <View style={styles.note}>
            <Ionicons name="time-outline" size={15} color={P.muted} />
            <Text style={styles.noteText}>A new weigh-in will refresh your journey.</Text>
          </View>
        </>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No weigh-ins yet</Text>
          <Muted>Log your weight to see how far you have come.</Muted>
        </View>
      )}
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  right: { alignItems: 'flex-end' },
  delta: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 24,
    letterSpacing: -0.6,
    color: P.delta,
  },
  journey: { width: '100%', aspectRatio: 310 / 79, marginTop: 14 },
  divider: { marginTop: 3, marginBottom: 13 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.muted, flexShrink: 1 },
  empty: { marginTop: 14, gap: 4 },
  emptyTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    letterSpacing: -0.6,
    color: P.textStrong,
  },
});
