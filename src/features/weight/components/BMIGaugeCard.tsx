import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import {
  BMI_CATEGORIES,
  BMI_GAUGE_MAX,
  BMI_SCALE_MIN,
  computeBmi,
  getBmiCategory,
} from '@/services/domain/bmi';

const BMI_SCALE_SPAN = BMI_GAUGE_MAX - BMI_SCALE_MIN;

const CANVAS_WIDTH = 280;
const CANVAS_HEIGHT = 224;
const CX = CANVAS_WIDTH / 2;
const CY = 116; // Pivot center for arc and needle
const RADIUS = 90; // Main gauge arc radius
const STROKE_WIDTH = 14; // Colored track thickness
const TOTAL_SWEEP = 240; // Total angular arc in degrees
const START_ANGLE = 150; // 7:30 bottom-left
const END_ANGLE = 390; // 4:30 bottom-right
const NEEDLE_BOX_SIZE = 180; // Size of rotating needle container
const NEEDLE_LENGTH = 64; // Distance from pivot to tip
const HUB_RADIUS = 16; // Center hollow hub radius

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const startRad = (startAngleDeg * Math.PI) / 180;
  const endRad = (endAngleDeg * Math.PI) / 180;

  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);

  const angleDiff = endAngleDeg - startAngleDeg;
  const largeArcFlag = angleDiff <= 180 ? '0' : '1';

  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export interface BMIGaugeCardProps {
  weightKg?: number | null;
  heightCm?: number | null;
  unit?: 'kg' | 'lbs';
  /** Sits straight on the screen background instead of in a card (the BMI screen) */
  embedded?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Dark or white pill text, whichever contrasts more with the category colour (WCAG luminance)
export const pillTextColor = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? Colors.textPrimary : Colors.onPrimary;
};

export const BMIGaugeCard: React.FC<BMIGaugeCardProps> = ({
  weightKg,
  heightCm,
  embedded = false,
  style,
}) => {
  const safeWeight =
    typeof weightKg === 'number' && weightKg > 0 ? weightKg : BIOMETRIC_DEFAULTS.currentWeightKg;
  // Callers render the gauge only when a height is on file; BMI is never computed from an invented one
  const calculatedBMI = computeBmi(safeWeight, heightCm) ?? 0;
  const activeCategory = getBmiCategory(calculatedBMI);

  const clampedBMI = Math.max(BMI_SCALE_MIN, Math.min(BMI_GAUGE_MAX, calculatedBMI));
  const progressRatio = (clampedBMI - BMI_SCALE_MIN) / BMI_SCALE_SPAN;
  const targetAngle = START_ANGLE + progressRatio * TOTAL_SWEEP;

  const needleAngle = useSharedValue(START_ANGLE);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    needleAngle.value = reducedMotion
      ? targetAngle
      : withTiming(targetAngle, {
          duration: MotionDurations.sheet,
          easing: MotionCurves.decelerate,
        });
  }, [targetAngle, reducedMotion, needleAngle]);

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${needleAngle.value - 270}deg` }],
  }));

  const arcSegments = useMemo(() => {
    let currentAngle = START_ANGLE;
    const totalSpan = BMI_SCALE_SPAN;

    return BMI_CATEGORIES.map((cat, index) => {
      const segSweep = (cat.span / totalSpan) * TOTAL_SWEEP;
      const start = currentAngle;
      const end = currentAngle + segSweep;
      currentAngle = end;

      const renderEnd = index === BMI_CATEGORIES.length - 1 ? end : end + 0.4;
      const pathD = describeArc(CX, CY, RADIUS, start, renderEnd);

      return {
        id: cat.id,
        color: cat.color,
        pathD,
      };
    });
  }, []);

  const startCapCoords = useMemo(() => {
    const rad = (START_ANGLE * Math.PI) / 180;
    return {
      cx: CX + RADIUS * Math.cos(rad),
      cy: CY + RADIUS * Math.sin(rad),
    };
  }, []);

  const endCapCoords = useMemo(() => {
    const rad = (END_ANGLE * Math.PI) / 180;
    return {
      cx: CX + RADIUS * Math.cos(rad),
      cy: CY + RADIUS * Math.sin(rad),
    };
  }, []);

  const ticks = useMemo(() => {
    const count = 17;
    const step = TOTAL_SWEEP / (count - 1);
    const rInner = 73;
    const rOuter = 80;

    return Array.from({ length: count }, (_, i) => {
      const angleDeg = START_ANGLE + i * step;
      const rad = (angleDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      return {
        id: `bmi_tick_${i}`,
        x1: CX + rInner * cos,
        y1: CY + rInner * sin,
        x2: CX + rOuter * cos,
        y2: CY + rOuter * sin,
      };
    });
  }, []);

  return (
    <View
      style={[embedded ? styles.embeddedContainer : styles.cardContainer, style]}
      accessible
      accessibilityLabel={`Body mass index ${calculatedBMI}, ${activeCategory.name}`}
    >
      <View style={styles.headerRow}>
        <Text style={embedded ? styles.embeddedTitle : styles.headerTitle}>
          {embedded ? 'Body mass index' : 'BMI (kg/m²)'}
        </Text>
        <View style={[styles.statusPill, { backgroundColor: activeCategory.color }]}>
          <Text style={[styles.statusPillText, { color: pillTextColor(activeCategory.color) }]}>
            {activeCategory.name}
          </Text>
        </View>
      </View>

      <View style={styles.gaugeArea}>
        <Svg width={CANVAS_WIDTH} height={CANVAS_HEIGHT} style={styles.svgCanvas}>
          {arcSegments.map(seg => (
            <Path
              key={seg.id}
              d={seg.pathD}
              stroke={seg.color}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeLinecap="butt"
            />
          ))}

          <Circle
            cx={startCapCoords.cx}
            cy={startCapCoords.cy}
            r={STROKE_WIDTH / 2}
            fill={BMI_CATEGORIES[0].color}
          />
          <Circle
            cx={endCapCoords.cx}
            cy={endCapCoords.cy}
            r={STROKE_WIDTH / 2}
            fill={BMI_CATEGORIES[BMI_CATEGORIES.length - 1].color}
          />

          {ticks.map(t => (
            <Line
              key={t.id}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={Colors.borderMedium}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          ))}
        </Svg>

        <Animated.View
          style={[
            styles.needleWrapper,
            {
              left: CX - NEEDLE_BOX_SIZE / 2,
              top: CY - NEEDLE_BOX_SIZE / 2,
              width: NEEDLE_BOX_SIZE,
              height: NEEDLE_BOX_SIZE,
            },
            needleStyle,
          ]}
          pointerEvents="none"
        >
          <Svg
            width={NEEDLE_BOX_SIZE}
            height={NEEDLE_BOX_SIZE}
            viewBox={`0 0 ${NEEDLE_BOX_SIZE} ${NEEDLE_BOX_SIZE}`}
          >
            <Defs>
              <LinearGradient id="bmiNeedleGrad" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={activeCategory.color} stopOpacity="0.25" />
                <Stop offset="0.6" stopColor={activeCategory.color} stopOpacity="0.85" />
                <Stop offset="1" stopColor={activeCategory.color} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Path
              d={`M ${NEEDLE_BOX_SIZE / 2 - 6.5} ${NEEDLE_BOX_SIZE / 2} L ${
                NEEDLE_BOX_SIZE / 2 - 2.5
              } ${NEEDLE_BOX_SIZE / 2 - NEEDLE_LENGTH + 3} A 2.5 2.5 0 0 1 ${
                NEEDLE_BOX_SIZE / 2 + 2.5
              } ${NEEDLE_BOX_SIZE / 2 - NEEDLE_LENGTH + 3} L ${
                NEEDLE_BOX_SIZE / 2 + 6.5
              } ${NEEDLE_BOX_SIZE / 2} Z`}
              fill="url(#bmiNeedleGrad)"
            />
          </Svg>
        </Animated.View>

        <View
          style={[
            styles.hubRing,
            {
              left: CX - HUB_RADIUS,
              top: CY - HUB_RADIUS,
              width: HUB_RADIUS * 2,
              height: HUB_RADIUS * 2,
              borderColor: activeCategory.color,
              // The hub's fill matches whatever it sits on
              ...(embedded ? { backgroundColor: Colors.background } : null),
            },
          ]}
          pointerEvents="none"
        />

        <View style={styles.centerReadoutContainer} pointerEvents="none">
          <Text style={styles.centerBMINumber}>{calculatedBMI.toFixed(1)}</Text>
          <Text style={styles.centerBMILabel}>BMI (kg/m²)</Text>
        </View>
      </View>

      <View style={styles.categoriesTable}>
        {BMI_CATEGORIES.map(cat => {
          const isActive = cat.id === activeCategory.id;
          return (
            <View key={cat.id} style={[styles.categoryRow, isActive && styles.categoryRowActive]}>
              <View style={styles.categoryLeftCol}>
                <View style={[styles.colorDot, { backgroundColor: cat.color }]} />
                <Text
                  style={[styles.categoryName, isActive && styles.categoryTextActive]}
                  numberOfLines={1}
                >
                  {cat.name}
                </Text>
              </View>

              <Text style={[styles.categoryRange, isActive && styles.categoryTextActive]}>
                {cat.rangeLabel}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  embeddedContainer: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 8,
  },
  embeddedTitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textInverse,
    letterSpacing: -0.1,
  },
  gaugeArea: {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    alignSelf: 'center',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 4,
  },
  svgCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  needleWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 4,
    backgroundColor: Colors.card,
  },
  centerReadoutContainer: {
    position: 'absolute',
    top: CY + 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBMINumber: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 38,
    color: Colors.textPrimary,
    lineHeight: 44,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  centerBMILabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 16,
    letterSpacing: -0.1,
    textAlign: 'center',
    marginTop: -2,
  },
  categoriesTable: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainer,
    paddingTop: 12,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5.5,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  categoryRowActive: {
    backgroundColor: Colors.chartGridDashed,
  },
  categoryLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  categoryName: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },
  categoryRange: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },
  categoryTextActive: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
});
