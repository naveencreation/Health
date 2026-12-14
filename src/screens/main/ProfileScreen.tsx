import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useAuth, useDailyLog, useGoals } from '@/context';
import { useOverlayActions } from '@/navigation/OverlayContext';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { useScrollRestoreProps } from '@/hooks/useScrollRestore';
import { SlideInSubScreen, DeferUntilOpened } from '@/components/common/SlideInSubScreen';
import { UserAvatar } from '@/components/common/UserAvatar';
import { SettingsSection, SettingsRow, profileCard } from '@/components/profile/ProfileUI';
import {
  MetabolicSummaryScreen,
  GoalsScreen,
  RiaCoachScreen,
  RemindersScreen,
  AccountScreen,
  RIA_TONE_LABELS,
} from '@/screens/profile';
import { AchievementCenterScreen } from '@/features/gamification';
import {
  ExerciseLicencesScreen,
  GymProfileEditorScreen,
  GymProfilesScreen,
  TrainingSettingsScreen,
} from '@/features/training';
import { usePro, ProMembershipCard, ProPaywallModal } from '@/features/subscription';
import { DEFAULT_AVATAR_URL } from '@/data/avatars';
import { planFor } from '@/services/domain/plan';
import { DEFAULT_RIA_TONE } from '@/services/ai/types/ai.types';
import { kgToDisplay } from '@/utils/units';
import { fmtInt } from '@/utils/format';
import { computeBmi, getBmiCategory } from '@/services/domain/bmi';
import { latestWeighIn, startWeightKg as resolveStartWeightKg } from '@/services/domain/weight';

export type ProfileSubView =
  | 'main'
  | 'awards'
  | 'summary'
  | 'goals'
  | 'ria'
  | 'reminders'
  | 'account'
  | 'trainingSettings'
  | 'gymProfiles'
  | 'gymEditor'
  | 'licences';
type SubView = Exclude<ProfileSubView, 'main'>;

interface ProfileScreenProps {
  onSignIn?: () => void;
  onSignOut?: () => void;
  scrollRef?: React.RefObject<ScrollView | null>;
  initialScrollOffset?: number;
  onScrollPositionChange?: (offset: number) => void;
  /** Opens My goals as soon as the tab shows (the Insights Set goal links ask for it) */
  openGoalsOnMount?: boolean;
  onOpenGoalsHandled?: () => void;
}

const ProfileScreenComponent: React.FC<ProfileScreenProps> = ({
  onSignIn,
  onSignOut,
  scrollRef,
  initialScrollOffset = 0,
  onScrollPositionChange,
  openGoalsOnMount,
  onOpenGoalsHandled,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const { userGoals } = useGoals();
  const { dailyLogs } = useDailyLog();
  const { openModal } = useOverlayActions();
  const { currentUser } = useAuth();
  const { isPro, isEarlyAccess } = usePro();

  const subScreens = useSubScreenStack<SubView>();
  const navStack = subScreens.stack;
  const [paywallVisible, setPaywallVisible] = useState(false);
  const [editingGymId, setEditingGymId] = useState<string | undefined>(undefined);

  const handleOpenSubView = subScreens.open;
  const handleBack = subScreens.close;
  useEffect(() => {
    if (!openGoalsOnMount) return;
    handleOpenSubView('goals');
    onOpenGoalsHandled?.();
  }, [openGoalsOnMount, handleOpenSubView, onOpenGoalsHandled]);
  const scrollRestoreProps = useScrollRestoreProps(
    scrollRef,
    initialScrollOffset,
    onScrollPositionChange
  );

  const renderSubScreenContent = (view: SubView) => {
    switch (view) {
      case 'awards':
        return <AchievementCenterScreen onBack={handleBack} />;
      case 'summary':
        return (
          <MetabolicSummaryScreen
            onBack={handleBack}
            onOpenGoals={() => handleOpenSubView('goals', { nested: true })}
          />
        );
      case 'goals':
        return <GoalsScreen onBack={handleBack} />;
      case 'ria':
        return <RiaCoachScreen onBack={handleBack} />;
      case 'reminders':
        return <RemindersScreen onBack={handleBack} />;
      case 'account':
        return <AccountScreen onBack={handleBack} onSignIn={onSignIn} onSignOut={onSignOut} />;
      case 'trainingSettings':
        return (
          <TrainingSettingsScreen
            onBack={handleBack}
            onOpenGymProfiles={() => handleOpenSubView('gymProfiles', { nested: true })}
            onOpenLicences={() => handleOpenSubView('licences', { nested: true })}
          />
        );
      case 'gymProfiles':
        return (
          <GymProfilesScreen
            onBack={handleBack}
            onCreateGym={() => {
              setEditingGymId(undefined);
              handleOpenSubView('gymEditor', { nested: true });
            }}
            onEditGym={gymId => {
              setEditingGymId(gymId);
              handleOpenSubView('gymEditor', { nested: true });
            }}
          />
        );
      case 'gymEditor':
        return <GymProfileEditorScreen gymId={editingGymId} onBack={handleBack} />;
      case 'licences':
        return <ExerciseLicencesScreen onBack={handleBack} />;
    }
  };

  const isGuest = !currentUser || Boolean(currentUser.isGuest);
  const name = currentUser?.name || userGoals.name || (isGuest ? 'Guest' : 'Nomzo member');
  const email = currentUser?.email && currentUser.email !== name ? currentUser.email : '';
  const streakDays = userGoals.streakDays ?? 0;

  const isLbs = userGoals.weightUnit === 'lbs';
  const unit = isLbs ? 'lbs' : 'kg';
  const fmtW = (kg: number) => kgToDisplay(kg, isLbs ? 'lbs' : 'kg').toFixed(1);
  // "Now" is the latest weigh-in; the plan itself still runs on the profile weight
  const lastWeighIn = latestWeighIn(dailyLogs);
  const weightKg = lastWeighIn?.kg ?? userGoals.currentWeightKg;
  const targetKg = userGoals.targetWeightKg || weightKg;
  const startKg = resolveStartWeightKg(dailyLogs, userGoals) || weightKg;
  const totalChange = Math.abs(targetKg - startKg);
  const doneChange = Math.min(totalChange, Math.max(0, Math.abs(weightKg - startKg)));
  // Moving away from the target (gaining on a loss plan) counts as no progress
  const movingRight = Math.sign(targetKg - startKg) === Math.sign(weightKg - startKg);
  const progress = totalChange > 0 && movingRight ? doneChange / totalChange : 0;
  const hasWeightGoal = userGoals.targetWeightKg > 0;
  const goalReached =
    hasWeightGoal &&
    (targetKg < startKg
      ? weightKg <= targetKg
      : targetKg > startKg
        ? weightKg >= targetKg
        : Math.abs(weightKg - targetKg) < 0.05);
  const weightGoalMessage = !hasWeightGoal
    ? 'Set a weight goal in My goals'
    : goalReached
      ? 'You reached your weight goal'
      : `${fmtW(Math.abs(weightKg - targetKg))} ${unit} away from your goal`;

  // BMI only when a height is on file (no invented 175 cm)
  const heightCm = userGoals.heightCm;
  const bmi = computeBmi(weightKg, heightCm);
  const bmiCategory = bmi ? getBmiCategory(bmi) : null;
  const bmiLabel = bmiCategory?.name === 'Normal' ? 'Healthy weight' : bmiCategory?.name;

  const plan = planFor(userGoals);
  const budget = userGoals.dailyCalorieBudget;
  const balance = budget ? plan.tdee - budget : 0;
  const summarySubtitle = budget
    ? balance === 0
      ? `Maintenance ${plan.tdee.toLocaleString()} kcal · eating at maintenance`
      : `Maintenance ${plan.tdee.toLocaleString()} kcal · eating ${Math.abs(balance).toLocaleString()} ${balance > 0 ? 'less' : 'more'}`
    : `Maintenance ${plan.tdee.toLocaleString()} kcal a day`;
  const orDash = (n?: number) => (n ? fmtInt(n) : '—');

  // The base screen stays mounted under sub-screens; keep screen readers out of it
  const baseA11y = navStack.length
    ? {
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : {};

  return (
    <View style={styles.root}>
      <View style={styles.header} {...baseA11y}>
        <Text style={styles.title} accessibilityRole="header">
          Profile
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        {...scrollRestoreProps}
        {...baseA11y}
      >
        <View style={styles.identity}>
          <PressableScale
            size="small"
            style={styles.avatarBtn}
            onPress={() => openModal({ type: 'avatarPicker' })}
            accessibilityRole="button"
            accessibilityLabel="Change avatar"
          >
            <UserAvatar avatarUrl={userGoals.avatarUrl || DEFAULT_AVATAR_URL} size={64} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={12} color={Colors.textInverse} />
            </View>
          </PressableScale>
          <View style={styles.flex1}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {email ? (
              <Text style={styles.email} numberOfLines={1}>
                {email}
              </Text>
            ) : null}
            <View style={styles.chips}>
              <View
                style={[styles.chip, styles.chipStreak]}
                accessible
                accessibilityLabel={`${streakDays} day streak`}
              >
                <Ionicons name="flame" size={12} color={Colors.steps} />
                <Text style={[styles.chipText, styles.chipStreakText]}>
                  {streakDays}-day streak
                </Text>
              </View>
              <View style={styles.chip}>
                <Text style={styles.chipText}>
                  {isGuest
                    ? 'Guest'
                    : isEarlyAccess
                      ? 'Early access'
                      : isPro
                        ? 'Pro member'
                        : 'Free plan'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <PressableScale
          size="large"
          style={[profileCard, styles.plan]}
          onPress={() => handleOpenSubView('goals')}
          accessibilityRole="button"
          accessibilityLabel={`Your plan: ${orDash(budget)} kilocalories a day, weight ${fmtW(weightKg)} ${unit}, goal ${fmtW(targetKg)} ${unit}. Open My goals`}
        >
          <View style={styles.planHead}>
            <Text style={styles.planTitle}>Your plan</Text>
            <Text style={styles.planEdit}>My goals</Text>
          </View>
          <View>
            <View style={styles.planWeightRow}>
              <Text style={styles.planMeta}>
                {fmtW(weightKg)} {unit} now
              </Text>
              <Text style={styles.planMeta}>
                Goal {fmtW(targetKg)} {unit}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text style={[styles.planMeta, styles.mt6]}>{weightGoalMessage}</Text>
          </View>
          <View style={styles.statRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, styles.statCalories]}>{orDash(budget)}</Text>
              <Text style={styles.statLabel}>kcal / day</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {userGoals.targetProtein ? `${userGoals.targetProtein} g` : '—'}
              </Text>
              <Text style={styles.statLabel}>protein</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{orDash(userGoals.stepGoal)}</Text>
              <Text style={styles.statLabel}>steps</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {userGoals.waterGoalMl ? `${(userGoals.waterGoalMl / 1000).toFixed(1)} L` : '—'}
              </Text>
              <Text style={styles.statLabel}>water</Text>
            </View>
          </View>
          <View style={styles.bmiRow}>
            <View
              style={[styles.bmiDot, { backgroundColor: bmiCategory?.color ?? Colors.textMuted }]}
            />
            <Text style={styles.planMeta}>
              {bmi ? `BMI ${bmi.toFixed(1)} · ${bmiLabel}` : 'Add your height to see BMI'}
            </Text>
          </View>
        </PressableScale>

        <ProMembershipCard
          onUpgradePress={() => setPaywallVisible(true)}
          onManagePress={() => setPaywallVisible(true)}
        />

        <SettingsSection title="Health">
          <SettingsRow
            icon="locate-outline"
            iconColor={Colors.primaryDark}
            iconBackground={Colors.burnLight}
            title="My goals"
            subtitle="Calories, macros, activity, body"
            onPress={() => handleOpenSubView('goals')}
          />
          <SettingsRow
            icon="pulse-outline"
            title="Metabolic summary"
            subtitle={summarySubtitle}
            onPress={() => handleOpenSubView('summary')}
          />
          <SettingsRow
            icon="trophy-outline"
            iconColor={Colors.warningDark}
            iconBackground={Colors.warningLight}
            title="Achievements"
            subtitle="Badges and milestones"
            onPress={() => handleOpenSubView('awards')}
          />
        </SettingsSection>

        <SettingsSection title="App">
          <SettingsRow
            icon="sparkles-outline"
            iconColor={Colors.primaryDark}
            iconBackground={Colors.burnLight}
            title="Nomzo coach"
            subtitle={RIA_TONE_LABELS[userGoals.riaTone || DEFAULT_RIA_TONE]}
            onPress={() => handleOpenSubView('ria')}
          />
          <SettingsRow
            icon="notifications-outline"
            iconColor={Colors.primaryDark}
            iconBackground={Colors.burnLight}
            title="Reminders"
            subtitle="Meals, water, steps, quiet hours"
            onPress={() => handleOpenSubView('reminders')}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            title="Account"
            subtitle={isGuest ? 'Guest · not backed up' : 'Backup, sign out, delete account'}
            onPress={() => handleOpenSubView('account')}
          />
          <SettingsRow
            icon="barbell-outline"
            iconColor={Colors.trainingDark}
            iconBackground={Colors.trainingLight}
            title="Training settings"
            subtitle="Rest timers, places, workout calories"
            onPress={() => handleOpenSubView('trainingSettings')}
          />
        </SettingsSection>

        <PressableScale
          size="small"
          style={styles.aboutLink}
          onPress={() => handleOpenSubView('licences')}
          accessibilityRole="button"
          accessibilityLabel="About: exercise art and licences"
        >
          <Text style={styles.aboutText}>About · Exercise art & licences</Text>
        </PressableScale>
      </ScrollView>

      <ProPaywallModal visible={paywallVisible} onClose={() => setPaywallVisible(false)} />

      {navStack.map((view, index) => (
        <SlideInSubScreen
          key={view}
          zIndex={10 + index}
          screenWidth={screenWidth}
          isClosing={subScreens.closing === view}
          onClosed={() => subScreens.handleClosed(view)}
        >
          <DeferUntilOpened fallback={<View style={styles.subShell} />}>
            {renderSubScreenContent(view)}
          </DeferUntilOpened>
        </SlideInSubScreen>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: Colors.background,
    zIndex: 10,
  },
  title: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    letterSpacing: -0.4,
    color: Colors.textPrimary,
  },
  scroll: { flex: 1 },
  subShell: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120, gap: 24 },
  flex1: { flex: 1, minWidth: 0 },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  avatarBtn: { width: 64, height: 64, borderRadius: 32 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.textPrimary,
    borderWidth: 2,
    borderColor: Colors.card,
  },
  name: { fontFamily: Fonts.urbanist.bold, fontSize: 20, color: Colors.textPrimary },
  email: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: Colors.surfaceContainer,
  },
  chipText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.textSlate600 },
  chipStreak: { backgroundColor: Colors.stepsLight },
  chipStreakText: { color: Colors.stepsDark },
  plan: { padding: 16, gap: 14 },
  planHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  planTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  planEdit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.primaryDark },
  planWeightRow: { flexDirection: 'row', justifyContent: 'space-between' },
  planMeta: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  mt6: { marginTop: 6 },
  aboutLink: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  aboutText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.weightLight,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: Colors.weight },
  statRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    paddingTop: 12,
  },
  stat: { flex: 1 },
  statValue: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  statCalories: { color: Colors.primaryDark },
  statLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  bmiRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bmiDot: { width: 8, height: 8, borderRadius: 4 },
});

export const ProfileScreen = React.memo(ProfileScreenComponent);
