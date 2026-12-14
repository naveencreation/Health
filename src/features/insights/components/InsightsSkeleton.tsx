import React, { createContext, useContext, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { SectionTitle } from './OverviewParts';
import { ControlRadii } from '@/theme/controls';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tone = 'base' | 'hero' | 'tint' | 'ria';

const TONE_COLOR: Record<Tone, string> = {
  base: P.skBase,
  hero: P.skHero,
  tint: P.skTint,
  ria: P.skRia,
};

/** Lowest opacity of the pulse; 1 is the resting value, also used under reduced motion */
const PULSE_LOW = 0.5;

const PulseContext = createContext<SharedValue<number> | null>(null);

/** One shared opacity value drives every block, so the whole screen breathes together. */
const usePulseValue = (): SharedValue<number> => {
  const reduced = useMotionPreference();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(opacity);
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withTiming(PULSE_LOW, { duration: MotionDurations.count, easing: MotionCurves.easeInOut }),
      -1,
      true
    );
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);
  return opacity;
};

const Pulse: React.FC<{ style?: StyleProp<ViewStyle>; children?: React.ReactNode }> = ({
  style,
  children,
}) => {
  const opacity = useContext(PulseContext);
  const animated = useAnimatedStyle(() => ({ opacity: opacity ? opacity.value : 1 }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
};

interface SkProps {
  w?: DimensionValue;
  h: number;
  tone?: Tone;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** A placeholder block: hidden from screen readers, the region announces the loading instead. */
const Sk: React.FC<SkProps> = ({ w = '100%', h, tone = 'base', radius = 6, style, children }) => (
  <Pulse
    style={[
      { width: w, height: h, borderRadius: radius, backgroundColor: TONE_COLOR[tone] },
      styles.noShrink,
      style,
    ]}
  >
    {children}
  </Pulse>
);

const Stack: React.FC<{ style?: StyleProp<ViewStyle>; children: React.ReactNode }> = ({
  style,
  children,
}) => <View style={[styles.stack, style]}>{children}</View>;

const Head: React.FC<{ title: string; icon: IconName; tint?: boolean }> = ({
  title,
  icon,
  tint,
}) => (
  <View style={styles.head}>
    <View style={[styles.tile, { backgroundColor: tint ? P.quietTile : P.tile }]}>
      <Ionicons name={icon} size={15} color={P.tileIcon} />
    </View>
    <Text style={styles.headText}>{title}</Text>
  </View>
);

const Line: React.FC<{ color: string; style?: StyleProp<ViewStyle> }> = ({ color, style }) => (
  <View style={[styles.line, { backgroundColor: color }, style]} />
);

const BAR_COUNT = 7;

const NutritionSkeleton: React.FC = () => (
  <View style={[styles.card, styles.cardCompact, styles.flex]}>
    <Head title="Nutrition" icon="restaurant-outline" />
    <Stack style={styles.metricBlock}>
      <Sk w={75} h={30} />
      <Sk w="88%" h={10} />
    </Stack>
    <View style={styles.bars}>
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <Sk key={i} w="auto" h={48} radius={4} style={styles.bar} />
      ))}
    </View>
    <Line color={P.line} />
    <Sk w="81%" h={11} />
  </View>
);

const HydrationSkeleton: React.FC = () => (
  <View style={[styles.card, styles.cardCompact, styles.cardTint, styles.flex]}>
    <Head title="Hydration" icon="water-outline" tint />
    <Stack style={styles.metricBlock}>
      <Sk w={75} h={30} tone="tint" />
      <Sk w="88%" h={10} tone="tint" />
    </Stack>
    <View style={styles.glassRow}>
      <Sk w={42} h={66} tone="tint" />
      <Stack style={styles.grow}>
        <Sk w="90%" h={19} tone="tint" />
        <Sk w="78%" h={9} tone="tint" />
        <Sk w="64%" h={9} tone="tint" />
      </Stack>
    </View>
    <Line color={P.line} />
    <Sk w="81%" h={11} tone="tint" />
  </View>
);

const MovementSkeleton: React.FC = () => (
  <View style={[styles.card, styles.full]}>
    <Head title="Daily movement" icon="footsteps-outline" />
    <View style={styles.main}>
      <Stack style={styles.grow}>
        <Sk w={125} h={32} />
        <Sk w="88%" h={11} />
        <Sk w="73%" h={11} />
      </Stack>
      <View style={styles.ring}>
        <Sk w={39} h={17} />
      </View>
    </View>
    <Line color={P.line} />
    <View style={styles.between}>
      <Sk w={72} h={11} />
      <Sk w={80} h={11} />
    </View>
  </View>
);

const TrainingSkeleton: React.FC = () => (
  <View style={[styles.card, styles.full]}>
    <Head title="Training" icon="barbell-outline" />
    <View style={styles.main}>
      <Stack style={styles.grow}>
        <Sk w={90} h={31} />
        <Sk w="96%" h={11} />
      </Stack>
      <View style={styles.slots}>
        {Array.from({ length: 5 }, (_, i) => (
          <Sk key={i} w={23} h={40} radius={8} />
        ))}
      </View>
    </View>
    <Sk w="72%" h={11} style={styles.trainingNote} />
  </View>
);

const BodySkeleton: React.FC = () => (
  <View style={[styles.card, styles.cardBody]}>
    <Head title="Body weight" icon="scale-outline" />
    <View style={[styles.between, styles.bodyMain]}>
      <Stack>
        <Sk w={105} h={32} tone="tint" />
        <Sk w={116} h={10} tone="tint" />
      </Stack>
      <Stack style={styles.alignEnd}>
        <Sk w={76} h={23} tone="tint" />
        <Sk w={85} h={10} tone="tint" />
      </Stack>
    </View>
    <Sk h={88} radius={12} tone="tint" style={styles.plot}>
      <Svg viewBox="0 0 260 55" style={styles.plotSvg} preserveAspectRatio="none">
        <Path
          d="M10 21H250M10 40H250"
          stroke={P.skPlotLine}
          strokeWidth={1.5}
          strokeDasharray="4 5"
          fill="none"
        />
      </Svg>
    </Sk>
    <View style={[styles.between, styles.plotLabels]}>
      <Sk w={42} h={10} tone="tint" />
      <Sk w={42} h={10} tone="tint" />
      <Sk w={42} h={10} tone="tint" />
    </View>
    <Line color={P.line} />
    <Sk w="83%" h={11} tone="tint" />
  </View>
);

/** Month and Year open with a consistency card the Week view does not have. */
const ConsistencySkeleton: React.FC = () => (
  <View style={styles.card}>
    <Head title="Consistency" icon="calendar-outline" />
    <Sk h={112} radius={12} style={styles.plot} />
    <Line color={P.line} />
    <Sk w="70%" h={11} />
  </View>
);

const CoachSkeleton: React.FC = () => (
  <View style={styles.coach}>
    <View style={styles.coachRow}>
      <View style={styles.avatar}>
        <Ionicons name="sparkles-outline" size={19} color={P.riaText} />
      </View>
      <View style={styles.coachTitles}>
        <Text style={styles.coachTitle}>A moment with Nomzo</Text>
        <Text style={styles.coachSub}>Your personal wellness coach</Text>
      </View>
    </View>
    <Stack style={styles.coachBlocks}>
      <Sk w="91%" h={20} tone="ria" />
      <Sk w="66%" h={20} tone="ria" />
      <Sk w="94%" h={10} tone="ria" />
      <Sk w="71%" h={10} tone="ria" />
    </Stack>
    <View style={styles.coachAction}>
      <Sk w="50%" h={11} tone="ria" />
    </View>
  </View>
);

const SECTIONS: Record<
  ReportTimeframe,
  {
    consistency?: { title: string; subtitle: string };
    balance: string;
    moving: string;
    journey: string;
  }
> = {
  weekly: {
    balance: 'The little things that shape your health.',
    moving: 'Every movement adds up.',
    journey: 'Look beyond the everyday numbers.',
  },
  monthly: {
    consistency: { title: 'Your consistency', subtitle: 'Every day is another opportunity.' },
    balance: 'The little things that shape your health.',
    moving: 'Every movement adds up.',
    journey: 'Look beyond the everyday numbers.',
  },
  yearly: {
    consistency: {
      title: 'A year of showing up',
      subtitle: 'See how your logging habits evolved.',
    },
    balance: 'Your recorded daily habits across the year.',
    moving: 'The small efforts that add up.',
    journey: 'Change happens over time.',
  },
};

export interface InsightsSkeletonProps {
  timeframe: ReportTimeframe;
  /** The hero's eyebrow, which stays real while its body is a placeholder */
  eyebrow: string;
  /** The Training card exists only when the training module is available */
  showTraining: boolean;
  /** The coach card exists only when the screen can open the coach */
  showCoach: boolean;
}

/** What Insights shows while its data is not ready: real titles and icons over placeholder bars. */
export const InsightsSkeleton: React.FC<InsightsSkeletonProps> = ({
  timeframe,
  eyebrow,
  showTraining,
  showCoach,
}) => {
  const pulse = usePulseValue();
  const copy = SECTIONS[timeframe];
  return (
    <PulseContext.Provider value={pulse}>
      <View accessibilityLabel="Loading Insights" aria-busy testID="insights-skeleton">
        <View style={styles.hero}>
          <View style={styles.between}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Ionicons name="sparkles-outline" size={15} color={P.heroSparkIcon} />
          </View>
          <View style={styles.heroMain}>
            <Stack style={styles.grow}>
              <Sk w="96%" h={24} tone="hero" />
              <Sk w="80%" h={24} tone="hero" />
              <Sk w="63%" h={24} tone="hero" />
              <View style={styles.spacer} />
              <Sk w="100%" h={10} tone="hero" />
              <Sk w="92%" h={10} tone="hero" />
              <Sk w="66%" h={10} tone="hero" />
            </Stack>
            <Sk w={124} h={145} tone="hero" style={styles.heroArt} />
          </View>
          <View style={styles.heroLine} />
          <View style={styles.note} accessibilityLiveRegion="polite" testID="insights-loading-note">
            <Pulse style={styles.dot} />
            <Text style={styles.noteText}>Preparing your insights...</Text>
          </View>
        </View>

        {copy.consistency ? (
          <>
            <SectionTitle title={copy.consistency.title} subtitle={copy.consistency.subtitle} />
            <ConsistencySkeleton />
          </>
        ) : null}

        <SectionTitle title="Everyday balance" subtitle={copy.balance} />
        <View style={styles.grid}>
          <NutritionSkeleton />
          <HydrationSkeleton />
        </View>

        <SectionTitle title="Keep moving" subtitle={copy.moving} />
        <MovementSkeleton />
        {showTraining ? <TrainingSkeleton /> : null}

        <SectionTitle title="Your journey" subtitle={copy.journey} />
        <BodySkeleton />

        {showCoach ? <CoachSkeleton /> : null}
      </View>
    </PulseContext.Provider>
  );
};

const styles = StyleSheet.create({
  noShrink: { flexShrink: 0 },
  stack: { gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  alignEnd: { alignItems: 'flex-end' },
  spacer: { height: 2 },
  hero: {
    padding: 18,
    backgroundColor: P.hero,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: P.eyebrow,
  },
  heroMain: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14 },
  heroArt: {
    borderTopLeftRadius: 65,
    borderTopRightRadius: 65,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  heroLine: { height: 1, backgroundColor: P.heroLine, marginVertical: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: P.loadingDot },
  noteText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.loadingNote },
  grid: { flexDirection: 'row', gap: 10 },
  card: {
    padding: 16,
    minWidth: 0,
    backgroundColor: P.card,
    borderWidth: 1,
    borderColor: P.cardBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  cardCompact: { padding: 12 },
  cardTint: { backgroundColor: P.quiet, borderColor: P.quiet },
  cardBody: { backgroundColor: P.quiet, borderColor: P.quiet },
  full: { marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  headText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.textHead },
  metricBlock: { marginTop: 13 },
  bars: {
    height: 86,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginTop: 10,
    paddingTop: 12,
    paddingHorizontal: 4,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: P.skChartBase,
  },
  bar: { flex: 1 },
  glassRow: { height: 86, flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 10 },
  line: { height: 1, marginVertical: 13 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  ring: {
    width: 105,
    height: 105,
    borderRadius: 53,
    borderWidth: 10,
    borderColor: P.skRing,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  slots: { flexDirection: 'row', gap: 5 },
  trainingNote: { marginTop: 13 },
  bodyMain: { marginTop: 14 },
  plot: { marginTop: 14, justifyContent: 'center', overflow: 'hidden' },
  plotSvg: { width: '100%', height: 55 },
  plotLabels: { marginTop: 12 },
  coach: {
    marginTop: 16,
    padding: 18,
    backgroundColor: P.ria,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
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
  coachTitles: { flexShrink: 1 },
  coachTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: P.riaText },
  coachSub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.riaSubtle, marginTop: 3 },
  coachBlocks: { marginTop: 17 },
  coachAction: {
    marginTop: 15,
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: P.riaAction,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    justifyContent: 'center',
    elevation: 0,
  },
});
