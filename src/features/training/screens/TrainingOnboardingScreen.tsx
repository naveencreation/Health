import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { PressableScale, ProgressRing, RulerPicker, WheelPicker } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { PfPills } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { useTraining } from '../hooks/useTraining';
import { useTrainingProfile, useUnitFmt } from '../hooks/useTrainingProfile';
import { prefsStore } from '../services/trainingLocal';

export interface TrainingOnboardingScreenProps {
  /** Called when the intro is finished or skipped (the flag is already saved). */
  onDone: () => void;
}

const STEPS = ['welcome', 'units', 'body', 'goal', 'places'] as const;
type StepId = (typeof STEPS)[number];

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

/** First run inside Training: welcome, units, body, weekly goal, place. Skippable, shown once. */
export const TrainingOnboardingScreen: React.FC<TrainingOnboardingScreenProps> = ({ onDone }) => {
  const { updateGoals } = useGoals();
  const { settings, updateSettings, gymProfiles, setActiveGymId, activeGym } = useTraining();
  const { profile, setProfile, unit } = useTrainingProfile();
  const f = useUnitFmt(unit);
  const prefs = useLocalStore(prefsStore);
  const [i, setI] = useState(0);
  const step: StepId = STEPS[i];
  const goal = settings.weeklyWorkoutGoal;
  const last = i === STEPS.length - 1;

  const finish = () => {
    prefs.update(cur => ({ ...cur, onboardingDone: true }));
    onDone();
  };

  return (
    <View style={styles.root} testID="training-onboarding">
      <View style={styles.top}>
        <PressableScale
          onPress={() => setI(Math.max(0, i - 1))}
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

      <ScrollView contentContainerStyle={styles.body}>
        {step === 'welcome' ? (
          <View style={styles.center}>
            <View style={styles.badge}>
              <Ionicons name="barbell" size={46} color={Colors.trainingDark} />
            </View>
            <Text style={styles.h1}>Your training log</Text>
            <Text style={styles.p}>
              Log sets in seconds, see what you lift over time, and let rest timers and routines do
              the bookkeeping. A minute of setup makes it yours.
            </Text>
          </View>
        ) : null}

        {step === 'units' ? (
          <View style={styles.gap}>
            <Text style={styles.h1}>How do you measure weight?</Text>
            <Text style={styles.p}>
              Loads, bodyweight and plates use this. You can change it later.
            </Text>
            <PfPills
              options={[
                { value: 'kg', label: 'Kilograms (kg)' },
                { value: 'lbs', label: 'Pounds (lb)' },
              ]}
              value={unit}
              onChange={v => updateGoals({ weightUnit: v as 'kg' | 'lbs' })}
            />
          </View>
        ) : null}

        {step === 'body' ? (
          <View style={styles.gap}>
            <Text style={styles.h1}>About you</Text>
            <Text style={styles.p}>
              Used for calculators like body fat and strength level. It stays on this phone.
            </Text>
            <PfPills
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
              value={profile.sex}
              onChange={v => setProfile({ sex: v as 'male' | 'female' })}
            />
            <View style={styles.wheels}>
              <View style={styles.wheelCol}>
                <Text style={styles.wl}>AGE</Text>
                <WheelPicker
                  min={12}
                  max={90}
                  value={profile.age}
                  onChange={v => setProfile({ age: v })}
                  format={v => String(v)}
                  accessibilityLabel="Age"
                  testID="onb-age"
                />
              </View>
              <View style={styles.wheelCol}>
                <Text style={styles.wl}>{`HEIGHT (${f.lLabel.toUpperCase()})`}</Text>
                <WheelPicker
                  min={Math.round(f.toL(120))}
                  max={Math.round(f.toL(230))}
                  value={Math.round(f.toL(profile.heightCm))}
                  onChange={v => setProfile({ heightCm: f.fromL(v) })}
                  format={v => String(v)}
                  accessibilityLabel="Height"
                  testID="onb-height"
                />
              </View>
            </View>
            <Text style={styles.wl}>{`BODYWEIGHT (${f.wLabel.toUpperCase()})`}</Text>
            <RulerPicker
              min={Math.round(f.toW(30))}
              max={Math.round(f.toW(200))}
              step={unit === 'lbs' ? 1 : 0.5}
              value={Number(f.toW(profile.weightKg).toFixed(1))}
              onChange={v => setProfile({ weightKg: f.fromW(v) })}
              unit={f.wLabel}
              accessibilityLabel="Bodyweight"
              testID="onb-weight"
            />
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

        {step === 'places' ? (
          <View style={styles.gap}>
            <Text style={styles.h1}>Where do you train?</Text>
            <Text style={styles.p}>
              Your equipment decides which exercises and plates you see. Add more places later.
            </Text>
            {PLACES.filter(p => gymProfiles.some(g => g.id === p.id)).map(p => {
              const on = activeGym.id === p.id;
              return (
                <PressableScale
                  key={p.id}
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
      </ScrollView>

      <PressableScale
        onPress={() => (last ? finish() : setI(i + 1))}
        style={styles.next}
        accessibilityRole="button"
        accessibilityLabel={last ? 'Get started' : 'Next'}
        testID="onb-next"
      >
        <Text style={styles.nextText}>{last ? 'GET STARTED' : 'NEXT'}</Text>
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.background,
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 24,
    zIndex: 100,
  },
  flex1: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  segs: { flex: 1, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: Colors.trainingTrack },
  segOn: { backgroundColor: Colors.training },
  skip: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  skipText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textSecondary },
  body: { flexGrow: 1, paddingVertical: 20, justifyContent: 'center' },
  center: { alignItems: 'center', gap: 16 },
  gap: { gap: 14 },
  badge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  h1: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 26,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  p: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  big: { fontFamily: Fonts.urbanist.extraBold, fontSize: 52, color: Colors.textPrimary },
  wheels: { flexDirection: 'row', gap: 12 },
  wheelCol: { flex: 1, gap: 4 },
  wl: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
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
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  placeOn: { borderColor: Colors.training, backgroundColor: Colors.trainingLight },
  placeName: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  placeSub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  next: {
    minHeight: 52,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.training,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 15,
    letterSpacing: 0.8,
    color: Colors.onPrimary,
  },
});
