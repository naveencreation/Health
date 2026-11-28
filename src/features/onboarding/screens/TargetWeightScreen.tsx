import React, { useMemo, useState } from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';
import { OnboardingHeader } from '../components/OnboardingHeader';
import { RiaReplyBubble } from '../components/RiaReplyBubble';
import { WheelPicker } from '../components/WheelPicker';
import { GoalType, minSafeTargetKg } from '@/services/domain/plan';
import { type WeightUnit } from '@/utils/units';
import { riaTargetMessage } from '../services/onboardingCopy';
import { healthyRange, targetRange, toKg, toUnit } from '../services/targetWeight';

interface TargetWeightScreenProps {
  onBack?: () => void;
  onContinue: (targetWeightKg: number) => void;
  onSkip?: () => void;
  currentWeightKg: number;
  heightCm: number;
  goal: GoalType;
  initialTargetWeightKg?: number;
  weightUnit?: WeightUnit;
  sectionIndex?: number;
  totalSections?: number;
  sectionProgress?: number;
}

export const TargetWeightScreen: React.FC<TargetWeightScreenProps> = ({
  onBack,
  onContinue,
  onSkip,
  currentWeightKg,
  heightCm,
  goal,
  initialTargetWeightKg,
  weightUnit = 'kg',
  sectionIndex = 1,
  totalSections = 4,
  sectionProgress = 0.75,
}) => {
  const unit = weightUnit;
  const unitLabel = unit === 'kg' ? 'kg' : 'lb';
  const range = useMemo(
    () => targetRange(currentWeightKg, heightCm, goal, unit),
    [currentWeightKg, heightCm, goal, unit]
  );
  const minSafe = minSafeTargetKg(heightCm);
  const currentDisplay = toUnit(currentWeightKg, unit);

  const [value, setValue] = useState<number>(() => {
    if (!range) return 0;
    const raw =
      initialTargetWeightKg !== undefined
        ? toUnit(initialTargetWeightKg, unit)
        : goal === 'lose_weight'
          ? toUnit(Math.max(minSafe, currentWeightKg - 5), unit)
          : toUnit(currentWeightKg + 3, unit);
    return Math.min(range.max, Math.max(range.min, Math.round(raw)));
  });

  const handleContinue = () => {
    haptics.selection();
    onContinue(range ? toKg(value, unit) : currentWeightKg);
  };

  const diff = Math.round(Math.abs(value - currentDisplay));
  const healthy = healthyRange(heightCm, unit);
  const message = range ? riaTargetMessage(goal, currentWeightKg, toKg(value, unit)) : '';

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.phoneFrame}>
        <OnboardingHeader
          onBack={onBack}
          onSkip={onSkip}
          sectionIndex={sectionIndex}
          totalSections={totalSections}
          sectionProgress={sectionProgress}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.question} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
            What’s your goal weight?
          </Text>
          <Text style={styles.subtitle}>
            {`You’re at ${currentDisplay.toFixed(1)} ${unitLabel} today.`}
          </Text>

          {range ? (
            <>
              <View style={styles.wheel}>
                <WheelPicker
                  min={range.min}
                  max={range.max}
                  value={value}
                  onChange={setValue}
                  unit={unitLabel}
                  accessibilityLabel="Goal weight"
                  testID="target-weight-wheel"
                />
              </View>

              <View style={styles.pill} testID="target-weight-delta">
                <Ionicons
                  name={goal === 'lose_weight' ? 'arrow-down' : 'arrow-up'}
                  size={13}
                  color={Colors.primaryDeep}
                />
                <Text style={styles.pillText}>
                  {`${diff} ${unitLabel} ${goal === 'lose_weight' ? 'less' : 'more'} than today`}
                </Text>
              </View>

              <Text style={styles.hint} testID="target-weight-healthy-range">
                {`Healthy range for your height: ${healthy.lo}–${healthy.hi} ${unitLabel}`}
              </Text>

              <RiaReplyBubble testID="target-weight-ria-reply">{message}</RiaReplyBubble>
            </>
          ) : (
            <>
              <View style={styles.leanCard} testID="target-weight-lean-card">
                <Text style={styles.leanText}>
                  {`You’re already at the lowest healthy weight for your height (${Math.round(toUnit(minSafe, unit))} ${unitLabel}), so I won’t set a lower goal.`}
                </Text>
              </View>
              <RiaReplyBubble testID="target-weight-ria-reply">
                {`Let’s keep you at ${Math.round(currentDisplay)} ${unitLabel} and focus on eating well. You can change this later in Goals.`}
              </RiaReplyBubble>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.continueButton,
              pressed && styles.continueButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Continue"
            testID="target-weight-continue-button"
          >
            <Text style={styles.continueText}>Continue</Text>
            <Ionicons name="arrow-forward" size={18} color={Colors.textInverse} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 22, paddingBottom: 20 },
  question: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
  },
  wheel: { marginTop: 18 },
  pill: {
    marginTop: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: Colors.primaryLight,
  },
  pillText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 14,
    color: Colors.primaryDeep,
  },
  hint: {
    marginTop: 10,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  leanCard: {
    marginTop: 22,
    padding: 14,
    backgroundColor: Colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    borderCurve: 'continuous',
    elevation: 0,
  },
  leanText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14.5,
    lineHeight: 21,
    color: Colors.textPrimary,
  },
  footer: { paddingTop: 12, paddingBottom: 16 },
  continueButton: {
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
  continueButtonPressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  continueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textInverse,
  },
});
