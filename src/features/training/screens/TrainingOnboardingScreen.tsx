import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { TrainingWelcomeArt } from '../components/TrainingWelcomeArt';
import { useLocalStore } from '../hooks/useLocalStore';
import { useTraining } from '../hooks/useTraining';
import { prefsStore } from '../services/trainingLocal';

export interface TrainingOnboardingScreenProps {
  /** Called when the intro is finished or skipped (the flag is already saved). */
  onDone: () => void;
}

/** New step: fade in while sliding 16 px from the right. */
const stepDuration = MotionDurations.screen;
const stepEasing = MotionCurves.easeOut;
const stepSlideIn = () => {
  'worklet';
  const config = { duration: stepDuration, easing: stepEasing };
  return {
    initialValues: { opacity: 0, transform: [{ translateX: 16 }] },
    animations: {
      opacity: withTiming(1, config),
      transform: [{ translateX: withTiming(0, config) }],
    },
  };
};

const STEPS = ['welcome', 'places', 'goal'] as const;
type StepId = (typeof STEPS)[number];

const PRESET_META: Record<string, { icon: keyof typeof Ionicons.glyphMap; sub: string }> = {
  'Commercial gym': { icon: 'barbell-outline', sub: 'Barbells, machines, cables' },
  'Home: dumbbells': { icon: 'home-outline', sub: 'A pair of dumbbells and your body' },
  'Bodyweight only': { icon: 'body-outline', sub: 'No equipment at all' },
  Custom: { icon: 'fitness-outline', sub: 'Your own setup' },
};

/** First run inside Training: welcome, place, weekly goal. Full screen, skippable, shown once. */
export const TrainingOnboardingScreen: React.FC<TrainingOnboardingScreenProps> = ({ onDone }) => {
  const { settings, updateSettings, gymProfiles, setActiveGymId, activeGym } = useTraining();
  const places = gymProfiles.filter(g => !g.deleted);
  // Choices stay local until the final CTA; Skip and back discard them.
  const [placeId, setPlaceId] = useState(activeGym.id);
  const [goal, setGoal] = useState(settings.weeklyWorkoutGoal);
  const prefs = useLocalStore(prefsStore);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const [i, setI] = useState(0);
  const step: StepId = STEPS[i];
  const last = i === STEPS.length - 1;

  const art = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    art.value = reduced
      ? 1
      : withTiming(1, { duration: MotionDurations.reveal, easing: MotionCurves.easeOut });
  }, [art, reduced]);

  // A step change is a keyed remount with a layout-animation entrance, so the new step's first
  // painted frame is already the start of its slide (no frame at the final position first).
  const [seenI, setSeenI] = useState(0);
  const [moved, setMoved] = useState(false);
  if (seenI !== i) {
    setSeenI(i);
    setMoved(true);
  }
  const stepEntering = moved && !reduced ? stepSlideIn : undefined;
  const artStyle = useAnimatedStyle(() => ({ opacity: art.value }));

  const finish = (commit = false) => {
    if (commit) {
      if (placeId !== activeGym.id && places.some(g => g.id === placeId)) setActiveGymId(placeId);
      if (goal !== settings.weeklyWorkoutGoal) updateSettings({ weeklyWorkoutGoal: goal });
    }
    prefs.update(cur => ({ ...cur, onboardingDone: true }));
    onDone();
  };
  const back = () => setI(cur => Math.max(0, cur - 1));
  const onBack = () => (i > 0 ? back() : finish(false));

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onBack}>
      <View
        style={[
          styles.root,
          { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
        testID="training-onboarding"
      >
        <View style={styles.top}>
          <PressableScale
            onPress={back}
            disabled={i === 0}
            style={[styles.back, i === 0 && styles.hidden]}
            accessibilityRole="button"
            accessibilityLabel="Back"
            testID="onb-back"
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </PressableScale>
          <View
            style={styles.segs}
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${i + 1} of ${STEPS.length}`}
          >
            {STEPS.map((s, k) => (
              <View key={s} style={[styles.seg, k <= i && styles.segOn]} />
            ))}
          </View>
          <PressableScale
            onPress={() => finish(false)}
            style={styles.skip}
            accessibilityRole="button"
            accessibilityLabel="Skip"
            testID="onb-skip"
          >
            <Text style={styles.skipText}>Skip</Text>
          </PressableScale>
        </View>

        <Animated.View key={step} entering={stepEntering} style={styles.flex1}>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {step === 'welcome' ? (
              <View style={styles.center}>
                <Animated.View style={artStyle}>
                  <TrainingWelcomeArt height={260} />
                </Animated.View>
                <Text style={styles.h1}>Your training log</Text>
                <Text style={styles.p}>Log sets in seconds and watch your strength grow.</Text>
                <Text style={styles.caption}>Takes 20 seconds</Text>
              </View>
            ) : null}

            {step === 'places' ? (
              <View style={styles.gap}>
                <Text style={styles.h1}>Where do you train?</Text>
                <Text style={styles.p}>
                  Your equipment decides which exercises you see. You can add more places later.
                </Text>
                {places.map(g => {
                  const on = placeId === g.id;
                  const meta = PRESET_META[g.preset] ?? PRESET_META.Custom;
                  return (
                    <PressableScale
                      key={g.id}
                      size="large"
                      onPress={() => setPlaceId(g.id)}
                      style={[styles.place, on && styles.placeOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={g.name}
                      testID={`onb-place-${g.id}`}
                    >
                      <Ionicons name={meta.icon} size={24} color={Colors.trainingDark} />
                      <View style={styles.flex1}>
                        <Text style={styles.placeName}>{g.name}</Text>
                        <Text style={styles.placeSub}>{meta.sub}</Text>
                      </View>
                      <Ionicons
                        name={on ? 'radio-button-on' : 'radio-button-off'}
                        size={22}
                        color={on ? Colors.training : Colors.textMuted}
                      />
                    </PressableScale>
                  );
                })}
              </View>
            ) : null}

            {step === 'goal' ? (
              <View style={styles.center}>
                <Text style={styles.h1}>How often will you train?</Text>
                <View style={styles.goalCircle}>
                  <Text style={styles.big}>{goal}</Text>
                  <Text style={styles.p}>{goal === 1 ? 'day a week' : 'days a week'}</Text>
                </View>
                <Text style={styles.caption}>Most people start with 2 to 3 days.</Text>
                <View style={styles.days}>
                  {[1, 2, 3, 4, 5, 6, 7].map(d => (
                    <PressableScale
                      key={d}
                      onPress={() => setGoal(d)}
                      style={[styles.day, d === goal && styles.dayOn]}
                      accessibilityRole="button"
                      accessibilityLabel={`${d} days a week`}
                      accessibilityState={{ selected: d === goal }}
                      testID={`onb-goal-${d}`}
                    >
                      <Text style={[styles.dayText, d === goal && styles.dayTextOn]}>{d}</Text>
                    </PressableScale>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>

        <PressableScale
          size="large"
          onPress={() => (last ? finish(true) : setI(i + 1))}
          style={styles.next}
          accessibilityRole="button"
          accessibilityLabel={last ? 'Go to Training' : 'Continue'}
          testID="onb-next"
        >
          <Text style={styles.nextText}>{last ? 'Go to Training' : 'Continue'}</Text>
          <Ionicons name="arrow-forward" size={18} color={Colors.textInverse} />
        </PressableScale>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 16 },
  flex1: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  segs: { flex: 1, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: Colors.trainingTrack },
  segOn: { backgroundColor: Colors.training },
  skip: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  skipText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textSecondary },
  body: { flexGrow: 1, paddingVertical: 16, justifyContent: 'center' },
  center: { alignItems: 'center', gap: 16 },
  gap: { gap: 14 },
  h1: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  p: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  big: { fontFamily: Fonts.urbanist.extraBold, fontSize: 52, color: Colors.textPrimary },
  goalCircle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textMuted },
  days: { flexDirection: 'row', gap: 6 },
  day: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: Colors.training, borderColor: Colors.training },
  dayText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  dayTextOn: { color: Colors.onPrimary },
  place: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  placeOn: { borderColor: Colors.training, backgroundColor: Colors.trainingLight },
  placeName: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  placeSub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  next: {
    height: ControlHeights.button + 4,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 0,
  },
  nextText: { fontFamily: Fonts.urbanist.bold, fontSize: 17, color: Colors.textInverse },
});
