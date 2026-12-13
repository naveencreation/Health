import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves } from '@/theme/motion';

const MASCOT = require('../../../assets/ria_avatar.webp');

export interface InsightHeroCardProps {
  eyebrow: string;
  headline: string;
  body: string;
  /** 'cheer' shows the celebrating mascot; 'none' leaves it out (poor or thin result) */
  mood?: 'cheer' | 'none';
}

const MASCOT_ENTRANCE_MS = 420;

/** Coral gradient verdict card with the mascot leaning in from the corner. */
export const InsightHeroCard: React.FC<InsightHeroCardProps> = ({
  eyebrow,
  headline,
  body,
  mood = 'cheer',
}) => {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withTiming(1, { duration: MASCOT_ENTRANCE_MS, easing: MotionCurves.easeOut });
  }, [reduced, progress]);
  const mascotStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: 8 * (1 - progress.value) }],
  }));

  return (
    <View
      style={styles.card}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${headline.replace('\n', ', ')}. ${body}`}
    >
      <View style={mood === 'cheer' ? styles.textColumn : undefined}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.headline}>{headline}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>

      {mood === 'cheer' ? (
        <Animated.View style={[styles.mascotWrap, mascotStyle]} pointerEvents="none">
          <Image source={MASCOT} style={styles.mascot} contentFit="contain" />
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    minHeight: 132,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    overflow: 'hidden',
    elevation: 0,
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: Colors.primaryLight,
  },
  textColumn: {
    maxWidth: '68%',
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 12,
    letterSpacing: 0.72,
    color: Colors.primaryDeep,
  },
  headline: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: Colors.textPrimary,
  },
  body: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textSlate700,
  },
  mascotWrap: {
    position: 'absolute',
    right: -14,
    bottom: -10,
    width: 110,
    height: 110,
  },
  mascot: {
    width: 110,
    height: 110,
  },
});
