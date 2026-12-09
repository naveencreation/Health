import React, { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, ProgressRing, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { TrainingWelcomeArt } from '../components/TrainingWelcomeArt';
import { useLocalStore } from '../hooks/useLocalStore';
import { useTraining } from '../hooks/useTraining';
import { prefsStore, TrainingExperience } from '../services/trainingLocal';

export interface TrainingOnboardingScreenProps {
  /** Called when the intro is finished or skipped (the flag is already saved). */
  onDone: () => void;
}

const STEPS = ['welcome', 'experience', 'places', 'goal'] as const;
type StepId = (typeof STEPS)[number];

const EXPERIENCE = [
  {
    id: 'new',
    icon: 'leaf-outline',
    label: "I'm new to this",
    sub: 'Show me simple exercises and a starter plan',
  },
  {
    id: 'some',
    icon: 'barbell-outline',
    label: 'Some experience',
    sub: 'I know the main lifts',
  },
  {
    id: 'experienced',
    icon: 'trophy-outline',
    label: 'Experienced',
    sub: 'I train regularly and know what I want',
  },
] as const;

const PLACES = [
  {
    id: 'gym_commercial',
    icon: 'barbell-outline',
    label: 'Commercial gym',
    sub: 'Barbells, machines, cables',
  },
  {
    id: 'gym_home_db',
    icon: 'home-outline',
    label: 'Home with dumbbells',
    sub: 'A pair of dumbbells and your body',
  },
  {
    id: 'gym_bodyweight',
    icon: 'body-outline',
    label: 'Bodyweight only',
    sub: 'No equipment at all',
  },
] as const;

/** First run inside Training: welcome, experience, place, weekly goal. Full screen, skippable, shown once. */
export const TrainingOnboardingScreen: React.FC<TrainingOnboardingScreenProps> = ({ onDone }) => {
  const { settings, updateSettings, gymProfiles, setActiveGymId, activeGym } = useTraining();
  const prefs = useLocalStore(prefsStore);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const [i, setI] = useState(0);
  const step: StepId = STEPS[i];
  const experience: TrainingExperience | null = prefs.data.experience;
  const goal = settings.weeklyWorkoutGoal;
  const last = i === STEPS.length - 1;

  const prevI = useRef(0);
  const enter = useSharedValue(1);
  const art = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    art.value = reduced
      ? 1
      : withTiming(1, { duration: MotionDurations.reveal, easing: MotionCurves.easeOut });
  }, [art, reduced]);

  useEffect(() => {
    if (prevI.current === i) return;
    prevI.current = i;
    if (reduced) {
      enter.value = 1;
      return;
    }
    enter.value = 0;
    enter.value = withTiming(1, {
      duration: MotionDurations.screen,
      easing: MotionCurves.easeOut,
    });
  }, [i, enter, reduced]);

  const stepStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: (1 - enter.value) * 16 }],
  }));
  const artStyle = useAnimatedStyle(() => ({ opacity: art.value }));

  const finish = () => {
    prefs.update(cur => ({ ...cur, onboardingDone: true }));
    onDone();
  };
  const back = () => setI(cur => Math.max(0, cur - 1));
  const onBack = () => (i > 0 ? back() : finish());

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
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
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
            onPress={finish}
            style={styles.skip}
            accessibilityRole="button"
            accessibilityLabel="Skip"
            testID="onb-skip"
          >
            <Text style={styles.skipText}>Skip</Text>
          </PressableScale>
        </View>

        <Animated.View style={[styles.flex1, stepStyle]}>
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

            {step === 'experience' ? (
              <View style={styles.gap}>
                <Text style={styles.h1}>How much have you lifted before?</Text>
                <Text style={styles.p}>
                  This shapes the exercises we suggest. Change it any time.
                </Text>
                {EXPERIENCE.map(e => {
                  const on = experience === e.id;
                  return (
                    <PressableScale
                      key={e.id}
                      size="large"
                      onPress={() => prefs.update(cur => ({ ...cur, experience: e.id }))}
                      style={[styles.place, on && styles.placeOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${e.label}. ${e.sub}`}
                      testID={`onb-exp-${e.id}`}
                    >
                      <Ionicons name={e.icon} size={24} color={Colors.trainingDark} />
                      <View style={styles.flex1}>
                        <Text style={styles.placeName}>{e.label}</Text>
                        <Text style={styles.placeSub}>{e.sub}</Text>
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

            {step === 'places' ? (
              <View style={styles.gap}>
                <Text style={styles.h1}>Where do you train?</Text>
                <Text style={styles.p}>
                  Your equipment decides which exercises you see. Add more places later.
                </Text>
                {PLACES.filter(p => gymProfiles.some(g => g.id === p.id)).map(p => {
                  const on = activeGym.id === p.id;
                  return (
                    <PressableScale
                      key={p.id}
                      size="large"
                      onPress={() => setActiveGymId(p.id)}
                      style={[styles.place, on && styles.placeOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={p.label}
                      testID={`onb-place-${p.id}`}
                    >
                      <Ionicons name={p.icon} size={24} color={Colors.trainingDark} />
                      <View style={styles.flex1}>
                        <Text style={styles.placeName}>{p.label}</Text>
                        <Text style={styles.placeSub}>{p.sub}</Text>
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
                <ProgressRing
                  progress={goal / 7}
                  size={170}
                  strokeWidth={12}
                  color={Colors.training}
                  trackColor={Colors.trainingTrack}
                >
                  <Text style={styles.big}>{goal}</Text>
                  <Text style={styles.p}>days a week</Text>
                </ProgressRing>
                <View style={styles.days}>
                  {[1, 2, 3, 4, 5, 6, 7].map(d => (
                    <PressableScale
                      key={d}
                      onPress={() => updateSettings({ weeklyWorkoutGoal: d })}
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
          onPress={() => (last ? finish() : setI(i + 1))}
          style={styles.next}
          accessibilityRole="button"
          accessibilityLabel={last ? 'Start training' : 'Continue'}
          testID="onb-next"
        >
          <Text style={styles.nextText}>{last ? 'Start training' : 'Continue'}</Text>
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
    backgroundColor: Colors.textPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 0,
  },
  nextText: { fontFamily: Fonts.urbanist.bold, fontSize: 17, color: Colors.textInverse },
});
