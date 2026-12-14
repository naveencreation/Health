import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import type { DrinkTypeBreakdown } from '../services/hydrationAnalytics';

interface DrinkTypesCardProps {
  breakdown: DrinkTypeBreakdown[];
  totalIntakeMl: number;
  centerPct: number;
  centerLabel?: string;
}

const DONUT_SIZE = 126;
const STROKE_WIDTH = 13;
const RADIUS = (DONUT_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const DrinkTypesCard: React.FC<DrinkTypesCardProps> = ({
  breakdown,
  totalIntakeMl,
  centerPct,
  centerLabel = 'of daily goal',
}) => {
  const activeBreakdown = useMemo(
    () => (totalIntakeMl > 0 && breakdown ? breakdown : []),
    [breakdown, totalIntakeMl]
  );

  const arcSegments = useMemo(() => {
    let accumulatedAngle = 0;
    return activeBreakdown.map(item => {
      const share = item.amountMl / totalIntakeMl;
      const segmentLength = Math.max(0.5, share * CIRCUMFERENCE + 0.2);
      const rotationAngle = accumulatedAngle - 90;
      accumulatedAngle += share * 360;
      return {
        ...item,
        segmentLength,
        rotationAngle,
      };
    });
  }, [activeBreakdown, totalIntakeMl]);

  const half = Math.ceil(activeBreakdown.length / 2);
  const leftColItems = activeBreakdown.slice(0, half);
  const rightColItems = activeBreakdown.slice(half);

  return (
    <View style={styles.cardContainer}>
      <Text style={styles.cardTitle}>Drink Types</Text>
      <View style={styles.headerDivider} />

      {activeBreakdown.length === 0 ? (
        <Text style={styles.emptyText}>No drinks logged in this period.</Text>
      ) : (
        <View style={styles.contentRow}>
          <View style={styles.donutContainer}>
            <Svg width={DONUT_SIZE} height={DONUT_SIZE} viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}>
              <Circle
                cx={DONUT_SIZE / 2}
                cy={DONUT_SIZE / 2}
                r={RADIUS}
                stroke={Colors.surfaceContainer}
                strokeWidth={STROKE_WIDTH}
                fill="none"
              />

              {arcSegments.map(segment => (
                <Circle
                  key={`arc_${segment.id}`}
                  cx={DONUT_SIZE / 2}
                  cy={DONUT_SIZE / 2}
                  r={RADIUS}
                  stroke={segment.color}
                  strokeWidth={STROKE_WIDTH}
                  strokeDasharray={`${segment.segmentLength.toFixed(1)} ${CIRCUMFERENCE.toFixed(1)}`}
                  strokeDashoffset={0}
                  strokeLinecap="butt"
                  fill="none"
                  transform={`rotate(${segment.rotationAngle} ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}
                />
              ))}
            </Svg>

            <View style={styles.donutCenterContent} pointerEvents="none">
              <Text style={styles.donutCenterPct}>{centerPct}%</Text>
              <Text style={styles.donutCenterLabel}>{centerLabel}</Text>
            </View>
          </View>

          <View style={styles.legendContainer}>
            <View style={styles.legendColumn}>
              {leftColItems.map(item => (
                <View key={`legend_left_${item.id}`} style={styles.legendItemRow}>
                  <View style={[styles.colorSwatch, { backgroundColor: item.color }]} />
                  <Text style={styles.legendItemText} numberOfLines={1}>
                    {item.name} <Text style={styles.legendItemPct}>({item.pct}%)</Text>
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.legendColumn}>
              {rightColItems.map(item => (
                <View key={`legend_right_${item.id}`} style={styles.legendItemRow}>
                  <View style={[styles.colorSwatch, { backgroundColor: item.color }]} />
                  <Text style={styles.legendItemText} numberOfLines={1}>
                    {item.name} <Text style={styles.legendItemPct}>({item.pct}%)</Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 18,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  emptyText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 24,
  },
  headerDivider: {
    height: 1,
    backgroundColor: Colors.surfaceContainer,
    marginBottom: 16,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  donutContainer: {
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenterContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterPct: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  donutCenterLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 10,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 13,
    marginTop: 1,
  },
  legendContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  legendColumn: {
    flex: 1,
    gap: 10,
  },
  legendItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  colorSwatch: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
  legendItemText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSlate700,
    flexShrink: 1,
  },
  legendItemPct: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
