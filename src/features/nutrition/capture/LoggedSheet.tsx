import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { mealLabel } from '@/services/domain/meals';
import { success as hapticSuccess } from '@/utils/haptics';
import { ImmersiveBackdrop } from './ImmersiveBackdrop';
import { Immersive } from './immersiveStyles';
import type { LoggedSheetProps } from './types';

const RISE = 420;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

/** State F: the finished card, on a light sheet over the dimmed photo. */
export function LoggedSheet({
  photoUri,
  title,
  mealSlot,
  totals,
  itemCount,
  caloriesLeftAfter,
  onDone,
  onUndo,
}: LoggedSheetProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const p = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    hapticSuccess();
    if (!reduced) {
      p.value = withTiming(1, { duration: MotionDurations.sheet, easing: MotionCurves.decelerate });
    }
    // Plays once, on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sheet = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * RISE }],
  }));
  const now = new Date();
  const slot = mealLabel(mealSlot);
  const date = `${now.getDate()} ${MONTHS[now.getMonth()]}`;
  const foods = `${itemCount} ${itemCount === 1 ? 'food' : 'foods'}`;

  return (
    <View style={styles.root}>
      <ImmersiveBackdrop photoUri={photoUri} dim="logged" />
      <Animated.View
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 12 }, sheet]}
      >
        <View style={styles.ok} accessibilityRole="header">
          <View style={styles.okIcon}>
            <Ionicons name="checkmark" size={16} color={Immersive.white} />
          </View>
          <Text style={styles.okText}>{`Logged to ${slot}`}</Text>
        </View>
        <Text
          style={styles.sub}
        >{`${foods} · ${Math.round(caloriesLeftAfter).toLocaleString('en-US')} kcal left today`}</Text>
        <View style={styles.card}>
          <Image
            source={{ uri: photoUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessible={false}
          />
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id="cardShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.35" stopColor={Immersive.base} stopOpacity={0} />
                <Stop offset="1" stopColor={Immersive.base} stopOpacity={0.85} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#cardShade)" />
          </Svg>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{`${slot} · ${date}`}</Text>
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {title}
            </Text>
            <View style={styles.stats}>
              <Stat label="Calories" value={String(totals.calories)} />
              <Stat label="Protein" value={`${totals.protein} g`} />
              <Stat label="Carbs" value={`${totals.carbs} g`} />
              <Stat label="Fat" value={`${totals.fat} g`} />
            </View>
          </View>
        </View>
        <PressableScale
          onPress={onDone}
          size="large"
          style={styles.done}
          accessibilityRole="button"
          accessibilityLabel="Done"
        >
          <Text style={styles.doneText}>Done</Text>
        </PressableScale>
        <PressableScale
          onPress={onUndo}
          style={styles.undo}
          accessibilityRole="button"
          accessibilityLabel="Undo logging this meal"
          hitSlop={8}
        >
          <Text style={styles.undoText}>Undo</Text>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Immersive.base, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    paddingTop: 22,
    paddingHorizontal: 22,
    elevation: 0,
  },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  okIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.protein,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: Immersive.ink,
  },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 14, color: Immersive.grey, marginTop: 4 },
  card: {
    marginTop: 16,
    height: 230,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: Immersive.base,
  },
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: 'rgba(11,15,23,0.55)',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Immersive.white },
  cardText: { position: 'absolute', left: 18, right: 18, bottom: 16 },
  cardTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: Immersive.white,
  },
  stats: { flexDirection: 'row', gap: 18, marginTop: 8 },
  statLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: 'rgba(255,255,255,0.7)' },
  statValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    letterSpacing: -0.2,
    color: Immersive.white,
  },
  done: {
    marginTop: 16,
    height: 52,
    borderRadius: 26,
    backgroundColor: Immersive.ink,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  doneText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Immersive.white },
  undo: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 6 },
  undoText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Immersive.grey },
});
