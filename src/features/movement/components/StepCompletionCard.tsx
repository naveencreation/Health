import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { Enter, MotionDurations } from '@/theme/motion';
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Line } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { toDateString } from '@/utils/dateUtils';
import { ChartTypeToggle, ChartType } from '@/components/report/ChartTypeToggle';
import { ChartTooltipPin } from '@/components/report/ChartTooltipPin';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import type { DayStepData } from '../services/movementAnalytics';

export interface StepCompletionCardProps {
  days: DayStepData[];
  selectedIndex: number;
  onSelectDay: (index: number) => void;
  stepGoal?: number;
  activeColor?: string;
  defaultChartType?: ChartType;
}

const CHART_HEIGHT = 185;
const Y_AXIS_WIDTH = 42;
const TOP_PAD = 14;
const BOTTOM_PAD = 10;
const USABLE_HEIGHT = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD;

export const StepCompletionCard: React.FC<StepCompletionCardProps> = ({
  days,
  selectedIndex,
  onSelectDay,
  stepGoal = BIOMETRIC_DEFAULTS.stepGoal,
  activeColor = Colors.steps,
  defaultChartType = 'bar',
}) => {
  const [chartType, setChartType] = useState<ChartType>(defaultChartType);
  // The fade-in plays for a toggle the user makes, not on the card's first paint
  const [toggled, setToggled] = useState(false);
  const handleChartType = (next: ChartType) => {
    setToggled(true);
    setChartType(next);
  };
  const [canvasWidth, setCanvasWidth] = useState<number>(0);

  const handleCanvasLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0 && width !== canvasWidth) {
      setCanvasWidth(width);
    }
  };

  const { maxY, yTicks, stepGoalDisplay } = useMemo(() => {
    const goal = stepGoal && stepGoal > 0 ? stepGoal : BIOMETRIC_DEFAULTS.stepGoal;
    const maxLogged = days.length > 0 ? Math.max(...days.map(d => d.steps || 0)) : 0;
    const highest = Math.max(goal, maxLogged);

    let ceiling = 7000;
    let step = 1000;

    if (highest <= 3500) {
      ceiling = 4000;
      step = 500;
    } else if (highest <= 7000) {
      ceiling = 7000;
      step = 1000;
    } else if (highest <= 12000) {
      ceiling = 12000;
      step = 2000;
    } else {
      ceiling = Math.ceil(highest / 6000) * 6000;
      step = ceiling / 6;
    }

    // Ticks always end at 0: bars are scaled from 0
    const ticks: number[] = [];
    for (let v = ceiling; v >= 0; v -= step) {
      ticks.push(Math.round(v));
    }

    return { maxY: ceiling, yTicks: ticks, stepGoalDisplay: goal };
  }, [days, stepGoal]);

  const numDays = Math.max(1, days.length);
  const colWidth = canvasWidth > 0 ? canvasWidth / numDays : 0;
  const barWidth = Math.min(34, Math.max(10, Math.round(colWidth * 0.62)));

  const selectedDay = days[selectedIndex] ?? days[0];
  const selectedSteps = selectedDay ? selectedDay.steps : 0;

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(maxY, val));
    return CHART_HEIGHT - BOTTOM_PAD - (clamped / maxY) * USABLE_HEIGHT;
  };

  const goalY = getY(stepGoalDisplay);

  const points = days.map((d, i) => {
    const x = (i + 0.5) * colWidth;
    const y = getY(d.steps);
    return { x, y, steps: d.steps };
  });

  // The line stops at today: future days have no data yet
  const todayStr = toDateString();
  const pastPoints = points.filter((_, i) => days[i].dateStr <= todayStr);

  const linePath =
    pastPoints.length > 0
      ? pastPoints.reduce(
          (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
          ''
        )
      : '';

  const areaPath =
    pastPoints.length > 0
      ? `${linePath} L ${pastPoints[pastPoints.length - 1].x} ${CHART_HEIGHT - BOTTOM_PAD} L ${pastPoints[0].x} ${CHART_HEIGHT - BOTTOM_PAD} Z`
      : '';

  const selectedPoint = points[selectedIndex];

  return (
    <View style={styles.cardContainer}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Steps</Text>
        <ChartTypeToggle
          chartType={chartType}
          onChange={handleChartType}
          activeColor={activeColor}
        />
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: activeColor }]} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
        <View style={styles.legendItem}>
          <Svg width={22} height={10} viewBox="0 0 22 10" style={styles.legendDashSvg}>
            <Line
              x1={0}
              y1={5}
              x2={22}
              y2={5}
              stroke={activeColor}
              strokeWidth={1.8}
              strokeDasharray="4, 3"
            />
          </Svg>
          <Text style={styles.legendText}>Step Goal</Text>
        </View>
      </View>

      <View style={styles.chartWrapper}>
        <View style={styles.yAxisColumn}>
          {yTicks.map(tick => (
            <Text key={`tick_${tick}`} style={styles.yTickText}>
              {tick}
            </Text>
          ))}
        </View>

        <View style={styles.canvasContainer} onLayout={handleCanvasLayout}>
          {canvasWidth > 0 && (
            <Svg
              width={canvasWidth}
              height={CHART_HEIGHT}
              style={[StyleSheet.absoluteFill, { zIndex: 5 }]}
              pointerEvents="none"
            >
              <Line
                x1={0}
                y1={goalY}
                x2={canvasWidth}
                y2={goalY}
                stroke={activeColor}
                strokeWidth={1.5}
                strokeDasharray="6, 5"
              />
            </Svg>
          )}

          {chartType === 'bar' ? (
            <Animated.View
              entering={toggled ? Enter.fade(MotionDurations.micro) : undefined}
              style={styles.barColumnsRow}
            >
              {days.map((day, idx) => {
                const isSelected = idx === selectedIndex;
                const barHeight =
                  day.steps <= 0
                    ? 0
                    : Math.max(12, (Math.min(day.steps, maxY) / maxY) * USABLE_HEIGHT);

                const pinBottom = Math.min(CHART_HEIGHT - 38, barHeight + BOTTOM_PAD + 2);

                return (
                  <Pressable
                    key={`bar_day_${day.dateStr}_${idx}`}
                    style={styles.dayColTouchable}
                    onPress={() => onSelectDay(idx)}
                    accessibilityState={{ selected: idx === selectedIndex }}
                    accessibilityRole="button"
                    accessibilityLabel={`${day.dayName}: ${day.steps.toLocaleString()} steps`}
                  >
                    {isSelected && (
                      <View style={[styles.barPinContainer, { bottom: pinBottom }]}>
                        <ChartTooltipPin
                          valueText={selectedSteps.toLocaleString()}
                          unitText="steps"
                          activeColor={activeColor}
                        />
                      </View>
                    )}

                    <View
                      style={[
                        styles.barPill,
                        {
                          width: barWidth,
                          height: barHeight,
                          backgroundColor: isSelected ? activeColor : Colors.stepsTrack,
                          borderTopLeftRadius: barWidth / 2,
                          borderTopRightRadius: barWidth / 2,
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </Animated.View>
          ) : (
            <Animated.View
              entering={toggled ? Enter.fade(MotionDurations.micro) : undefined}
              style={styles.lineAreaContainer}
            >
              {canvasWidth > 0 && points.length > 0 && (
                <Svg width={canvasWidth} height={CHART_HEIGHT} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient id="stepAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={activeColor} stopOpacity="0.22" />
                      <Stop offset="0.65" stopColor={activeColor} stopOpacity="0.08" />
                      <Stop offset="1" stopColor={activeColor} stopOpacity="0" />
                    </LinearGradient>
                  </Defs>

                  <Path d={areaPath} fill="url(#stepAreaGrad)" />

                  <Path
                    d={linePath}
                    stroke={activeColor}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />

                  {points.map((p, i) =>
                    days[i].dateStr > todayStr ? null : (
                      <Circle
                        key={`node_${i}`}
                        cx={p.x}
                        cy={p.y}
                        r={i === selectedIndex ? 6.5 : 5}
                        fill={i === selectedIndex ? activeColor : '#FFFFFF'}
                        stroke={activeColor}
                        strokeWidth={i === selectedIndex ? 0 : 3.5}
                      />
                    )
                  )}
                </Svg>
              )}

              {selectedPoint && (
                <View
                  style={[
                    styles.linePinContainer,
                    {
                      left: Math.max(0, Math.min(canvasWidth - 42, selectedPoint.x - 21)),
                      top: Math.max(0, selectedPoint.y - 44),
                    },
                  ]}
                >
                  <ChartTooltipPin
                    valueText={selectedSteps.toLocaleString()}
                    unitText="steps"
                    activeColor={activeColor}
                  />
                </View>
              )}

              <View style={styles.touchOverlayRow}>
                {days.map((day, idx) => (
                  <Pressable
                    key={`line_touch_${day.dateStr}_${idx}`}
                    style={styles.lineColTouch}
                    onPress={() => onSelectDay(idx)}
                    accessibilityState={{ selected: idx === selectedIndex }}
                    accessibilityRole="button"
                    accessibilityLabel={`${day.dayName}: ${day.steps.toLocaleString()} steps`}
                  />
                ))}
              </View>
            </Animated.View>
          )}
        </View>
      </View>

      <View style={styles.xAxisRow}>
        <View style={{ width: Y_AXIS_WIDTH }} />
        <View style={styles.xAxisLabelsContainer}>
          {days.map((day, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <Pressable
                key={`x_label_${day.dateStr}_${idx}`}
                style={styles.xLabelCol}
                onPress={() => onSelectDay(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Select ${day.dayName}`}
                hitSlop={{ top: 6, bottom: 8, left: 4, right: 4 }}
              >
                <Text
                  style={[
                    styles.xLabelText,
                    days.length > 7 && { fontSize: 10 },
                    isSelected && styles.xLabelTextSelected,
                  ]}
                >
                  {day.dayNum}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    shadowOpacity: 0,
    elevation: 0,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 19,
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 14,
    paddingLeft: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendDashSvg: {
    marginTop: 1,
  },
  legendText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#64748B',
  },
  chartWrapper: {
    flexDirection: 'row',
    height: CHART_HEIGHT,
  },
  yAxisColumn: {
    width: Y_AXIS_WIDTH,
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
    paddingTop: TOP_PAD - 7,
    paddingBottom: BOTTOM_PAD - 7,
    alignItems: 'flex-start',
  },
  yTickText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'left',
  },
  canvasContainer: {
    flex: 1,
    height: CHART_HEIGHT,
    position: 'relative',
  },
  barColumnsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_HEIGHT,
    paddingBottom: BOTTOM_PAD,
    zIndex: 10,
  },
  dayColTouchable: {
    flex: 1,
    height: CHART_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  barPinContainer: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 30,
  },
  barPill: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  lineAreaContainer: {
    flex: 1,
    height: CHART_HEIGHT,
    position: 'relative',
    zIndex: 10,
  },
  linePinContainer: {
    position: 'absolute',
    zIndex: 30,
  },
  touchOverlayRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 20,
  },
  lineColTouch: {
    flex: 1,
    height: CHART_HEIGHT,
  },
  xAxisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  xAxisLabelsContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  xLabelCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xLabelText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#64748B',
  },
  xLabelTextSelected: {
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
  },
});

export default StepCompletionCard;
