import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { PressableScale } from '@/components/motion';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type InsightCardId =
  'nutrition' | 'hydration' | 'movement' | 'training' | 'body' | 'consistency';

const CARD: Record<InsightCardId, { title: string; noun: string; icon: IconName }> = {
  nutrition: { title: 'Nutrition', noun: 'nutrition', icon: 'restaurant-outline' },
  hydration: { title: 'Hydration', noun: 'hydration', icon: 'water-outline' },
  movement: { title: 'Daily movement', noun: 'movement', icon: 'footsteps-outline' },
  training: { title: 'Training', noun: 'training', icon: 'barbell-outline' },
  body: { title: 'Body weight', noun: 'body weight', icon: 'scale-outline' },
  consistency: { title: 'Consistency', noun: 'consistency', icon: 'calendar-outline' },
};

/** The droplet of the Hydration error, as drawn in the design. */
const DROPLET = 'M42 14C31 29 23 36 23 47a19 19 0 0 0 38 0c0-11-8-18-19-33Z';

const ErrorArt: React.FC<{ card: InsightCardId; icon: IconName }> = ({ card, icon }) => (
  <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no">
    <Svg width={70} height={66} viewBox="0 0 84 78">
      <Circle cx={42} cy={38} r={34} fill={P.errorArtBg} />
      {card === 'hydration' ? (
        <Path
          d={DROPLET}
          fill={P.errorArtFill}
          stroke={P.errorArtStroke}
          strokeWidth={1.7}
          strokeDasharray="4 3"
        />
      ) : (
        <Circle
          cx={42}
          cy={40}
          r={21}
          fill={P.errorArtFill}
          stroke={P.errorArtStroke}
          strokeWidth={1.7}
          strokeDasharray="4 3"
        />
      )}
      <Path
        d="M36 46h12M42 40v12"
        stroke={P.errorArtMark}
        strokeWidth={1.8}
        strokeLinecap="round"
        transform="rotate(45 42 46)"
      />
      <Circle cx={67} cy={16} r={3} fill={P.errorArtDot} />
    </Svg>
    {card === 'hydration' ? null : (
      <View style={styles.artIcon} pointerEvents="none">
        <Ionicons name={icon} size={17} color={P.errorArtMark} />
      </View>
    )}
  </View>
);

/** The design's "Couldn't load" card: same shell, the card's own icon, and a Try again button. */
export const CardErrorState: React.FC<{
  card: InsightCardId;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  onRetry: () => void;
}> = ({ card, compact, style, onRetry }) => {
  const { title, noun, icon } = CARD[card];
  return (
    <View
      style={[styles.card, compact && styles.cardCompact, style]}
      testID={`insights-card-error-${card}`}
    >
      <View style={styles.head}>
        <View style={styles.tile}>
          <Ionicons name={icon} size={15} color={P.tileIcon} />
        </View>
        <Text style={styles.headText} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <ErrorArt card={card} icon={icon} />
      <Text style={styles.title} accessibilityRole="header">
        {"Couldn't load"}
      </Text>
      <Text style={styles.copy}>{`Your ${noun} summary is temporarily unavailable.`}</Text>
      <PressableScale
        size="small"
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={`Try again, ${noun}`}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        testID={`insights-card-retry-${card}`}
        style={styles.retry}
      >
        <Ionicons name="refresh" size={15} color={P.retryText} />
        <Text style={styles.retryText}>Try again</Text>
      </PressableScale>
    </View>
  );
};

interface BoundaryProps {
  card: InsightCardId;
  /** A grid cell uses the tighter 12 px padding */
  compact?: boolean;
  /** Layout of the card in its parent, kept by the error card (for example flex: 1) */
  style?: StyleProp<ViewStyle>;
  /** When this changes (another period) the card gets a fresh try */
  resetKey?: string | number;
  children: React.ReactNode;
}

interface BoundaryState {
  failed: boolean;
}

/**
 * Keeps one card's failure to itself: the rest of Insights still renders. Nothing but the card
 * name is logged, and only in development, so no health value reaches a log.
 */
export class InsightCardBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    if (__DEV__) {
      console.warn(`[Insights] ${this.props.card} card failed to render: ${error.name}`);
    }
  }

  componentDidUpdate(prev: BoundaryProps) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  private retry = () => this.setState({ failed: false });

  render() {
    if (this.state.failed) {
      return (
        <CardErrorState
          card={this.props.card}
          compact={this.props.compact}
          style={this.props.style}
          onRetry={this.retry}
        />
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    minWidth: 0,
    backgroundColor: P.card,
    borderWidth: 1,
    borderColor: P.errorBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  cardCompact: { padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: P.tile,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  headText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: P.textHead,
    flexShrink: 1,
  },
  art: { width: 70, height: 66, alignSelf: 'center', marginTop: 10, marginBottom: 7 },
  artIcon: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: -0.35,
    color: P.errorTitle,
    marginTop: 2,
    marginBottom: 5,
  },
  copy: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.errorCopy,
    marginBottom: 10,
  },
  retry: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: P.retryBorder,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: P.retryBg,
    elevation: 0,
  },
  retryText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: P.retryText },
});
