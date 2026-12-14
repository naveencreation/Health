import React from 'react';
import { ATWATER } from '@/services/domain/nutritionMath';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';
import { OnboardingHeader } from '../components/OnboardingHeader';
import { RiaReplyBubble } from '../components/RiaReplyBubble';
import { CalculatedHealthPlan } from '@/services/domain/plan';
import type { GoalIntent, Struggle } from '../services/onboarding.types';
import {
  NBSP,
  PLAN_BASIS,
  planFraming,
  planRiaLine,
  planGoalLine,
} from '../services/onboardingCopy';

/**
 * The hero calories. The Building plan screen just counted this total up, so it appears at its
 * final value rather than counting a second time. Kept local so the Text can carry
 * maxFontSizeMultiplier.
 */
const HeroKcal: React.FC<{ value: number }> = ({ value }) => (
  <Text style={styles.heroNumber} maxFontSizeMultiplier={1.2} testID="plan-hero-kcal">
    {Math.round(value).toLocaleString('en-US')}
  </Text>
);

interface PlanRevealScreenProps {
  plan: CalculatedHealthPlan;
  name?: string;
  firstStruggle?: Struggle;
  targetWeightKg?: number;
  weightUnit?: 'kg' | 'lbs';
  weightKg?: number;
  goalIntent?: GoalIntent;
  sectionIndex?: number;
  totalSections?: number;
  sectionProgress?: number;
  onContinue: () => void;
  onBack?: () => void;
}

export const PlanRevealScreen: React.FC<PlanRevealScreenProps> = ({
  plan,
  name,
  firstStruggle,
  targetWeightKg,
  weightUnit = 'kg',
  weightKg,
  goalIntent,
  sectionIndex,
  totalSections,
  sectionProgress,
  onContinue,
  onBack,
}) => {
  const framing = planFraming(goalIntent);
  const displayName = name?.trim();
  const goalLine = planGoalLine(plan, { weightUnit, targetWeightKg, weightKg });
  const kcal = plan.dailyCalorieBudget.toLocaleString('en-US');
  const water = (plan.targetWaterMl / 1000).toFixed(1);
  const steps = plan.stepGoal.toLocaleString('en-US');

  const macros = [
    {
      label: 'Protein',
      g: plan.targetProteinG,
      color: Colors.protein,
      share: plan.targetProteinG * ATWATER.protein,
    },
    {
      label: 'Carbs',
      g: plan.targetCarbsG,
      color: Colors.carbs,
      share: plan.targetCarbsG * ATWATER.carbs,
    },
    { label: 'Fat', g: plan.targetFatG, color: Colors.fat, share: plan.targetFatG * ATWATER.fat },
  ];
  const totalShare = macros.reduce((s, m) => s + m.share, 0);

  const handleLogPress = () => {
    haptics.impactMedium();
    onContinue();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.phoneFrame}>
        <OnboardingHeader
          onBack={onBack}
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
            {displayName ? `${framing.title}, ${displayName}` : framing.title}
          </Text>

          {goalLine ? (
            <View style={styles.goalPill} testID="plan-goal-pill">
              <Ionicons name="flag-outline" size={14} color={Colors.primaryDeep} />
              <Text style={styles.goalPillText} maxFontSizeMultiplier={1.3}>
                {goalLine}
              </Text>
            </View>
          ) : null}

          <View
            style={styles.hero}
            accessible
            accessibilityLabel={`${kcal} calories a day. Protein ${plan.targetProteinG} grams, carbs ${plan.targetCarbsG} grams, fat ${plan.targetFatG} grams.`}
            testID="plan-hero"
          >
            <Text style={styles.heroLabel} maxFontSizeMultiplier={1.3}>
              {framing.heroLabel}
            </Text>
            <View style={styles.heroRow}>
              <HeroKcal value={plan.dailyCalorieBudget} />
              <Text style={styles.heroUnit} maxFontSizeMultiplier={1.3}>
                {framing.kcalUnit}
              </Text>
            </View>
            {framing.note ? (
              <Text style={styles.heroNote} maxFontSizeMultiplier={1.3} testID="plan-estimate-note">
                {framing.note}
              </Text>
            ) : null}

            <View style={styles.macroBar}>
              {macros.map(m => (
                <View
                  key={m.label}
                  style={[
                    styles.macroSegment,
                    { backgroundColor: m.color, flex: totalShare > 0 ? m.share : 1 },
                  ]}
                />
              ))}
            </View>

            <View style={styles.macroCols}>
              {macros.map(m => (
                <View key={m.label} style={styles.macroCol}>
                  <Text style={styles.macroValue} maxFontSizeMultiplier={1.3}>
                    {`${m.g}${NBSP}g`}
                  </Text>
                  <View style={styles.macroLabelRow}>
                    <View style={[styles.macroDot, { backgroundColor: m.color }]} />
                    <Text style={styles.macroLabel} maxFontSizeMultiplier={1.3}>
                      {m.label}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.tiles}>
            <View
              style={styles.tile}
              accessible
              accessibilityLabel={`${water} litres of water a day`}
              testID="plan-water-tile"
            >
              <View style={[styles.tileIcon, { backgroundColor: Colors.waterLight }]}>
                <Ionicons name="water-outline" size={16} color={Colors.water} />
              </View>
              <View style={styles.tileText}>
                <Text style={styles.tileValue} maxFontSizeMultiplier={1.3}>
                  {`${water}${NBSP}L`}
                </Text>
                <Text style={styles.tileCaption} maxFontSizeMultiplier={1.3}>
                  water a day
                </Text>
              </View>
            </View>
            <View
              style={styles.tile}
              accessible
              accessibilityLabel={`${steps} steps a day`}
              testID="plan-steps-tile"
            >
              <View style={[styles.tileIcon, { backgroundColor: Colors.stepsLight }]}>
                <Ionicons name="footsteps-outline" size={16} color={Colors.steps} />
              </View>
              <View style={styles.tileText}>
                <Text style={styles.tileValue} maxFontSizeMultiplier={1.3}>
                  {steps}
                </Text>
                <Text style={styles.tileCaption} maxFontSizeMultiplier={1.3}>
                  steps a day
                </Text>
              </View>
            </View>
          </View>

          <RiaReplyBubble animated={false} topGap={14} testID="plan-ria-line">
            {planRiaLine(firstStruggle, plan)}
          </RiaReplyBubble>

          <Text style={styles.finePrint} maxFontSizeMultiplier={1.3}>
            {PLAN_BASIS}
          </Text>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleLogPress}
            style={({ pressed }) => [
              styles.continueButton,
              pressed && styles.continueButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={framing.cta}
            testID="btn-plan-continue"
          >
            <Text style={styles.continueText}>{framing.cta}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

const cardBase = {
  backgroundColor: Colors.card,
  borderWidth: 1,
  borderColor: Colors.borderSubtle,
  borderRadius: 10,
  borderCurve: 'continuous',
  elevation: 0,
} as const;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 22,
    paddingBottom: 20,
  },
  question: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  heroNote: {
    marginTop: 10,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  goalPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.primaryLight,
  },
  goalPillText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13.5,
    color: Colors.primaryDeep,
  },
  hero: {
    ...cardBase,
    marginTop: 18,
    padding: 16,
  },
  heroLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Colors.textMuted,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
  },
  heroNumber: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
    color: Colors.textPrimary,
  },
  heroUnit: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textMuted,
  },
  macroBar: {
    flexDirection: 'row',
    height: 8,
    gap: 3,
    marginTop: 14,
  },
  macroSegment: {
    height: 8,
    borderRadius: 4,
  },
  macroCols: {
    flexDirection: 'row',
    marginTop: 14,
  },
  macroCol: {
    flex: 1,
  },
  macroValue: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  macroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  macroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12.5,
    color: Colors.textMuted,
  },
  tiles: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  tile: {
    ...cardBase,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  tileIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    flexShrink: 1,
  },
  tileValue: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  tileCaption: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12.5,
    color: Colors.textMuted,
  },
  finePrint: {
    marginTop: 12,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 16,
  },
  continueButton: {
    height: ControlHeights.button + 4,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 0,
  },
  continueButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  continueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textInverse,
  },
});
