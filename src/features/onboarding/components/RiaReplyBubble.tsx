import React, { useLayoutEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';

const RIA_AVATAR = require('../../../../assets/ria_avatar.webp');

const DEFAULT_TOP_GAP = 18;
const REVEAL_RISE = 8;
/** A replay dips to at most this, so quick successive taps never flash to empty. */
const REPLAY_DIP = 0.35;

interface RiaReplyBubbleProps {
  children: React.ReactNode;
  testID?: string;
  /** The reveal replays when this changes, e.g. the picked option. */
  replayKey?: string | number;
  /** Show at once on first render instead of fading in (a restored answer). */
  startVisible?: boolean;
  /** False for a bubble that is simply there. */
  animated?: boolean;
  topGap?: number;
}

/** Ria's reply under an onboarding question: her avatar beside a speech bubble. */
export const RiaReplyBubble: React.FC<RiaReplyBubbleProps> = ({
  children,
  testID,
  replayKey,
  startVisible = false,
  animated = true,
  topGap = DEFAULT_TOP_GAP,
}) => {
  const reduceMotion = useReducedMotion();
  const reveal = useSharedValue(animated && !startVisible && !reduceMotion ? 0 : 1);
  const isFirstRun = useRef(true);

  // Layout effect: the replay starts before the new text paints, and a replay mid-fade continues
  // from the current value instead of resetting to 0
  useLayoutEffect(() => {
    const first = isFirstRun.current;
    isFirstRun.current = false;
    if (!animated || reduceMotion || (first && startVisible)) {
      reveal.value = 1;
      return;
    }
    reveal.value = Math.min(reveal.value, REPLAY_DIP);
    reveal.value = withTiming(1, {
      duration: MotionDurations.sheet,
      easing: MotionCurves.decelerate,
    });
  }, [replayKey, animated, startVisible, reduceMotion, reveal]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * REVEAL_RISE }],
  }));

  return (
    <Animated.View style={[styles.row, { marginTop: topGap }, revealStyle]}>
      <Image source={RIA_AVATAR} style={styles.avatar} contentFit="contain" />
      <View style={styles.bubble} accessibilityLiveRegion="polite" testID={testID}>
        <Text style={styles.text}>{children}</Text>
      </View>
    </Animated.View>
  );
};

/** The user's name inside a reply. */
export const RiaReplyName: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Text style={styles.name}>{children}</Text>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  avatar: {
    width: 30,
    height: 30,
  },
  bubble: {
    flexShrink: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
  },
  text: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.textPrimary,
  },
  name: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.primaryDeep,
  },
});
