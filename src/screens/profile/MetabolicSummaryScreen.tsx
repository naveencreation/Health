import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View, Text, ScrollView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useGoals } from '@/context';
import { planFor, ACTIVITY_LABELS, KCAL_PER_KG } from '@/services/domain/plan';
import {
  SubScreenHeader,
  SettingsSection,
  SettingsRow,
  ProfileButton,
  profileCard,
  profileScreenStyles,
} from '@/components/profile/ProfileUI';
import { kgFactor, kgToDisplay } from '@/utils/units';
import { CalorieTargetPreview } from './CalorieTargetPreview';

interface MetabolicSummaryScreenProps {
  onBack: () => void;
  onOpenGoals?: () => void;
}

export const MetabolicSummaryScreen: React.FC<MetabolicSummaryScreenProps> = ({
  onBack,
  onOpenGoals,
}) => {
  const { userGoals } = useGoals();
  const [showCalculation, setShowCalculation] = useState(false);
  // Locking the scroll while the slider is dragged must not re-render this screen
  const scrollRef = useRef<ScrollView>(null);
  const setDraggingPreview = useCallback((dragging: boolean) => {
    scrollRef.current?.setNativeProps({ scrollEnabled: !dragging });
  }, []);

  // Same formula and activity level as the onboarding plan
  const plan = planFor(userGoals);
  const budget = userGoals.dailyCalorieBudget || 0;
  const balance = plan.tdee - budget; // > 0 deficit, < 0 surplus
  const dailyGap = Math.abs(balance);
  const isLbs = userGoals.weightUnit === 'lbs';
  const unit = isLbs ? 'lbs' : 'kg';
  const weeklyChange = ((dailyGap * 7) / KCAL_PER_KG) * kgFactor(isLbs ? 'lbs' : 'kg');
  const fmtWeight = (kg?: number) =>
    kg ? `${kgToDisplay(kg, isLbs ? 'lbs' : 'kg').toFixed(1)} ${unit}` : 'Not set';
  const sexLabel =
    userGoals.gender === 'female'
      ? 'Female'
      : userGoals.gender === 'male'
        ? 'Male'
        : 'Not specified';
  const activityLabel = userGoals.activityLevel
    ? ACTIVITY_LABELS[userGoals.activityLevel]
    : 'Moderately active (assumed)';

  const balanceText = !budget
    ? 'Set a daily calorie target in My goals.'
    : dailyGap === 0
      ? 'Your target matches your estimated maintenance.'
      : balance > 0
        ? `Your target is ${dailyGap.toLocaleString()} kcal below your estimated daily burn, which may support weight loss over time.`
        : `Your target is ${dailyGap.toLocaleString()} kcal above your estimated daily burn, which may support weight gain over time.`;

  return (
    <View style={profileScreenStyles.root}>
      <SubScreenHeader
        title="Metabolic summary"
        subtitle="Understand your daily calorie target"
        onBack={onBack}
      />
      <ScrollView
        ref={scrollRef}
        style={profileScreenStyles.scroll}
        contentContainerStyle={profileScreenStyles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[profileCard, styles.card]}>
          <Text style={styles.summaryTitle}>Your calorie plan</Text>
          <Text style={styles.summaryIntro}>To maintain your weight, you may need</Text>
          <View style={styles.summaryValueRow}>
            <Text style={styles.summaryValue}>{plan.tdee.toLocaleString()}</Text>
            <Text style={styles.summaryUnit}>kcal / day</Text>
          </View>

          <View style={styles.divider} />
          <Text style={styles.summaryIntro}>Your daily calorie target</Text>
          {budget ? (
            <View style={styles.summaryValueRow}>
              <Text style={[styles.summaryValue, styles.targetValue]}>
                {budget.toLocaleString()}
              </Text>
              <Text style={styles.summaryUnit}>kcal / day</Text>
            </View>
          ) : (
            <Text style={styles.summaryCaption}>Not set</Text>
          )}

          <View style={styles.balance} accessible accessibilityLabel={balanceText}>
            <Ionicons
              name={
                !budget || dailyGap === 0 ? 'remove' : balance > 0 ? 'trending-down' : 'trending-up'
              }
              size={18}
              color={Colors.textSlate700}
            />
            <Text style={styles.balanceText}>{balanceText}</Text>
          </View>
          {budget && dailyGap > 0 ? (
            <Text style={styles.estimateNote}>
              Rough estimate: about {weeklyChange.toFixed(1)} {unit}{' '}
              {balance > 0 ? 'lost' : 'gained'} per week. Actual results vary.
            </Text>
          ) : null}
        </View>

        <SettingsSection title="Based on">
          <SettingsRow
            title="Weight"
            trailing={<Text style={styles.value}>{fmtWeight(userGoals.currentWeightKg)}</Text>}
          />
          <SettingsRow
            title="Target"
            trailing={<Text style={styles.value}>{fmtWeight(userGoals.targetWeightKg)}</Text>}
          />
          <SettingsRow
            title="Height"
            trailing={
              <Text style={styles.value}>
                {userGoals.heightCm ? `${Math.round(userGoals.heightCm)} cm` : 'Not set'}
              </Text>
            }
          />
          <SettingsRow
            title="Age"
            trailing={<Text style={styles.value}>{userGoals.age ?? 'Not set'}</Text>}
          />
          <SettingsRow title="Sex" trailing={<Text style={styles.value}>{sexLabel}</Text>} />
          <SettingsRow
            title="Activity"
            onPress={onOpenGoals}
            accessibilityLabel={`Activity, ${activityLabel}. Change in My goals`}
            trailing={
              <View style={styles.activityTrail}>
                <Text style={styles.value}>{activityLabel}</Text>
                {onOpenGoals ? (
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                ) : null}
              </View>
            }
          />
          <SettingsRow
            title="Formula"
            trailing={<Text style={styles.value}>Mifflin-St Jeor</Text>}
          />
        </SettingsSection>

        {onOpenGoals ? <ProfileButton label="Adjust goals" onPress={onOpenGoals} /> : null}

        <View style={styles.calculationSection}>
          <Text style={styles.faqHeading} accessibilityRole="header">
            FAQ
          </Text>
          <Pressable
            style={styles.calculationToggle}
            onPress={() => setShowCalculation(open => !open)}
            accessibilityRole="button"
            accessibilityLabel="How is this calculated?"
            accessibilityState={{ expanded: showCalculation }}
          >
            <Text style={styles.calculationTitle}>How is this calculated?</Text>
            <Ionicons
              name={showCalculation ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={Colors.textSecondary}
            />
          </Pressable>
          {showCalculation ? (
            <View style={styles.calculationDetails}>
              <CalorieTargetPreview
                maintenance={plan.tdee}
                savedTarget={budget}
                gender={userGoals.gender}
                age={userGoals.age}
                unit={unit}
                onDraggingChange={setDraggingPreview}
              />
              <Text style={styles.calculationText}>
                Your body uses an estimated {plan.bmr.toLocaleString()} kcal per day at rest. This
                is called your resting energy, or BMR.
              </Text>
              <Text style={styles.calculationText}>
                We use the Mifflin-St Jeor formula and your profile details to estimate resting
                energy, then account for your activity to estimate maintenance.
              </Text>
              <Text style={styles.calculationText}>
                Your daily target is compared with that estimate. Actual energy needs can vary.
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.note}>
          Estimates only. Real burn varies with sleep, stress and muscle mass.
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { padding: 20, gap: 8 },
  summaryTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  summaryIntro: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  summaryValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  summaryValue: { fontFamily: Fonts.urbanist.extraBold, fontSize: 30, color: Colors.textPrimary },
  targetValue: { color: Colors.primaryDark },
  summaryUnit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  summaryCaption: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  divider: { height: 1, backgroundColor: Colors.borderWhisper, marginVertical: 8 },
  estimateNote: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  calculationSection: { marginHorizontal: 4, marginTop: 16 },
  faqHeading: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  calculationToggle: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  calculationTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  calculationDetails: { gap: 10, paddingBottom: 8 },
  calculationText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  activityTrail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
  },
  balanceText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  value: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  note: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    marginHorizontal: 4,
  },
});
