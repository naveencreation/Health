import React, { useState, useMemo, useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { withTiming } from 'react-native-reanimated';
import { Exit, MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { useBackHandler } from '@/navigation/OverlayContext';
import { NameInputScreen } from './NameInputScreen';
import { GoalSelectionScreen } from './GoalSelectionScreen';
import { StrugglesScreen } from './StrugglesScreen';
import { AboutYouScreen } from './AboutYouScreen';
import { HeightSelectionScreen } from './HeightSelectionScreen';
import { WeightSelectionScreen } from './WeightSelectionScreen';
import { TargetWeightScreen } from './TargetWeightScreen';
import { ActivityLevelScreen } from './ActivityLevelScreen';
import { PaceSelectionScreen } from './PaceSelectionScreen';
import { FoodStyleScreen } from './FoodStyleScreen';
import { BuildingPlanScreen } from './BuildingPlanScreen';
import { PlanRevealScreen } from './PlanRevealScreen';
import { SavePlanScreen } from './SavePlanScreen';
import { EarlyAccessScreen } from './EarlyAccessScreen';
import { RemindersStepScreen } from './RemindersStepScreen';
import { calculateHealthPlan, type CalculatedHealthPlan } from '@/services/domain/plan';
import {
  loadOnboardingDraft,
  saveOnboardingDraft,
  clearOnboardingDraft,
  buildDraft,
  restoreDraft,
} from '../services/onboardingDraft';
import {
  buildCompleteData,
  defaultHeightCm,
  defaultWeightKg,
  initialAnswers,
  toBiometricsInput,
  toStepContext,
  type InitialBiometrics,
  type OnboardingAnswers,
  type OnboardingCompleteData,
} from '../services/onboardingAnswers';
import {
  getStep,
  headerProgressProps,
  historyAfterPush,
  historyTo,
  nextStep,
} from '../services/onboardingSteps';
import type { OnboardingStep } from '../services/onboarding.types';
import { ACTIVITY_TITLES } from '../services/onboardingCopy';
import { NotificationService, NotificationScheduler } from '@/services/notifications';
import { useAuth } from '@/context';
import { Colors } from '@/theme/colors';

/** A step slides in 24 px from the side it came from (forward from the right) while fading in. */
const stepEnter = (direction: 1 | -1) => () => {
  'worklet';
  const config = { duration: MotionDurations.screen, easing: MotionCurves.easeOut };
  return {
    initialValues: { opacity: 0, transform: [{ translateX: 24 * direction }] },
    animations: {
      opacity: withTiming(1, config),
      transform: [{ translateX: withTiming(0, config) }],
    },
  };
};

export interface OnboardingWizardScreenProps {
  onComplete: (data: OnboardingCompleteData) => void | Promise<void>;
  onBackToWelcome?: () => void;
  initialBiometrics?: InitialBiometrics;
  initialStep?: OnboardingStep;
}

export const OnboardingWizardScreen: React.FC<OnboardingWizardScreenProps> = ({
  onComplete,
  onBackToWelcome,
  initialBiometrics,
  initialStep = 'name',
}) => {
  const [stepHistory, setStepHistory] = useState<OnboardingStep[]>([initialStep]);
  const currentStep = stepHistory[stepHistory.length - 1];
  const reducedMotion = useReducedMotionPref();
  // Direction of the last move, derived during render so the new step's first frame already slides
  const [travel, setTravel] = useState<{
    step: OnboardingStep;
    length: number;
    direction: 1 | -1;
    moved: boolean;
  }>({ step: currentStep, length: 1, direction: 1, moved: false });
  if (travel.step !== currentStep) {
    setTravel({
      step: currentStep,
      length: stepHistory.length,
      direction: stepHistory.length >= travel.length ? 1 : -1,
      moved: true,
    });
  }
  const [answers, setAnswers] = useState<OnboardingAnswers>(() =>
    initialAnswers(initialBiometrics)
  );
  // Steps the user has answered, so a screen shows a choice only after they made it.
  const [answered, setAnswered] = useState<ReadonlySet<OnboardingStep>>(() => new Set());
  const { applyOnboardingPlan, currentUser } = useAuth();
  const startingBiometrics = useRef(initialBiometrics);

  // Resume the saved draft on mount
  useEffect(() => {
    let isMounted = true;
    loadOnboardingDraft().then(draft => {
      if (!isMounted || !draft) return;
      const restored = restoreDraft(draft, initialAnswers(startingBiometrics.current));
      setAnswers(restored.answers);
      if (restored.step && restored.step !== 'name') {
        const history = historyTo(restored.step, toStepContext(restored.answers));
        setStepHistory(history);
        setAnswered(new Set(history.slice(0, -1)));
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const goBack = () => {
    if (stepHistory.length > 1) {
      setStepHistory(prev => prev.slice(0, -1));
    } else if (onBackToWelcome) {
      onBackToWelcome();
    }
  };

  const canGoBack = getStep(currentStep).canGoBack;
  useBackHandler(true, () => {
    if (canGoBack) goBack();
    return true;
  });

  const plan: CalculatedHealthPlan = useMemo(
    () => calculateHealthPlan(toBiometricsInput(answers)),
    [answers]
  );

  /** Records the answers `from` collected and moves to the step that follows. */
  const submit = (
    from: OnboardingStep,
    patch: Partial<OnboardingAnswers> = {},
    markAnswered = true
  ) => {
    const next = { ...answers, ...patch };
    const to = nextStep(from, toStepContext(next));
    if (!to) return;
    setAnswers(next);
    if (markAnswered) setAnswered(prev => new Set(prev).add(from));
    setStepHistory(prev => historyAfterPush(prev, to));
    const draftStep = getStep(to).draftStep;
    if (draftStep) saveOnboardingDraft(buildDraft(draftStep, next));
  };

  /** Header "Skip": moves on with this step's defaults; it never leaves onboarding. */
  const skip = (from: OnboardingStep) => submit(from, {}, false);

  const saveMealReminders = async () => {
    const { mealTimes, skipsBreakfast } = answers;
    try {
      await NotificationScheduler.updateSettings(
        {
          meals: {
            enabled: true,
            ...(mealTimes.breakfast ? { breakfast: mealTimes.breakfast } : {}),
            ...(mealTimes.lunch ? { lunch: mealTimes.lunch } : {}),
            ...(mealTimes.dinner ? { dinner: mealTimes.dinner } : {}),
            skipsBreakfast,
          },
        },
        currentUser?.id
      );
    } catch {
      // Reminders are optional; onboarding goes on without them
    }
  };

  // The account exists after Save plan, so apply the plan now; quitting on a later step must not lose it.
  const handleSavePlanSuccess = async () => {
    await saveMealReminders();
    await applyOnboardingPlan(buildCompleteData(answers, plan));
    submit('save_plan');
  };

  const handleFinish = async () => {
    await saveMealReminders();
    await clearOnboardingDraft();
    // Applied again here: signing in to an existing account at Save plan hydrates its goals over the plan.
    const completeData = buildCompleteData(answers, plan);
    await applyOnboardingPlan(completeData);
    await onComplete(completeData);
  };

  const handleEnablePermissions = async () => {
    try {
      await NotificationService.requestPermission();
    } catch {
      // Denied or unavailable: reminders stay off and onboarding goes on
    }
    await handleFinish();
  };

  // Reminders stay on in settings otherwise (older Android needs no permission), so switch
  // them off before completing; saveMealReminders inside handleFinish would turn meals back on.
  const handleNotNow = async () => {
    await saveMealReminders();
    try {
      await NotificationScheduler.updateSettings(
        {
          meals: { enabled: false },
          water: { enabled: false },
          steps: { enabled: false },
          streak: { enabled: false },
        },
        currentUser?.id
      );
    } catch {
      // Reminders are optional; onboarding goes on without them
    }
    await clearOnboardingDraft();
    // Applied again here: signing in to an existing account at Save plan hydrates its goals over the plan.
    const completeData = buildCompleteData(answers, plan);
    await applyOnboardingPlan(completeData);
    await onComplete(completeData);
  };

  const progress = headerProgressProps(currentStep, toStepContext(answers));
  const isAnswered = (step: OnboardingStep) => answered.has(step);

  const views: Record<OnboardingStep, () => React.ReactElement> = {
    name: () => (
      <NameInputScreen
        initialName={answers.name}
        onBack={goBack}
        onContinue={name => submit('name', { name })}
        {...progress}
      />
    ),
    goal: () => (
      <GoalSelectionScreen
        name={answers.name}
        initialIntent={isAnswered('goal') ? answers.goalIntent : undefined}
        onBack={goBack}
        onContinue={(goal, goalIntent) => submit('goal', { goal, goalIntent })}
        onSkip={() => skip('goal')}
        {...progress}
      />
    ),
    struggles: () => (
      <StrugglesScreen
        initialStruggles={answers.struggles}
        onBack={goBack}
        onContinue={struggles => submit('struggles', { struggles })}
        onSkip={() => skip('struggles')}
        {...progress}
      />
    ),
    about_you: () => (
      <AboutYouScreen
        initialSex={isAnswered('about_you') ? answers.sex : undefined}
        initialAge={answers.age}
        onBack={goBack}
        onContinue={(sex, age) => submit('about_you', { sex, age })}
        onSkip={() => skip('about_you')}
        {...progress}
      />
    ),
    height: () => (
      <HeightSelectionScreen
        initialHeightCm={isAnswered('height') ? answers.heightCm : defaultHeightCm(answers.sex)}
        initialUnit={answers.heightUnit}
        onBack={goBack}
        onContinue={(heightCm, heightUnit) => submit('height', { heightCm, heightUnit })}
        onSkip={() => skip('height')}
        {...progress}
      />
    ),
    weight: () => (
      <WeightSelectionScreen
        initialWeightKg={
          isAnswered('weight') ? answers.weightKg : defaultWeightKg(answers.heightCm)
        }
        initialUnit={answers.weightUnit}
        onBack={goBack}
        onContinue={(weightKg, weightUnit) => submit('weight', { weightKg, weightUnit })}
        onSkip={() => skip('weight')}
        {...progress}
      />
    ),
    target_weight: () => (
      <TargetWeightScreen
        currentWeightKg={answers.weightKg}
        heightCm={answers.heightCm}
        goal={answers.goal}
        initialTargetWeightKg={answers.targetWeightKg}
        weightUnit={answers.weightUnit}
        onBack={goBack}
        onContinue={targetWeightKg => submit('target_weight', { targetWeightKg })}
        onSkip={() => skip('target_weight')}
        {...progress}
      />
    ),
    activity: () => (
      <ActivityLevelScreen
        initialActivityLevel={isAnswered('activity') ? answers.activityLevel : undefined}
        onBack={goBack}
        onContinue={activityLevel => submit('activity', { activityLevel })}
        onSkip={() => skip('activity')}
        {...progress}
      />
    ),
    pace: () => (
      <PaceSelectionScreen
        biometrics={toBiometricsInput(answers)}
        initialPace={isAnswered('pace') ? answers.pace : undefined}
        weightUnit={answers.weightUnit}
        onBack={goBack}
        onContinue={pace => submit('pace', { pace })}
        onSkip={() => skip('pace')}
        {...progress}
      />
    ),
    food_style: () => (
      <FoodStyleScreen
        initialFoodStyle={isAnswered('food_style') ? answers.foodStyle : undefined}
        initialMealTimes={answers.mealTimes}
        initialSkipsBreakfast={isAnswered('food_style') ? answers.skipsBreakfast : undefined}
        initialSnacks={answers.snacks}
        onBack={goBack}
        onContinue={data => submit('food_style', data)}
        onSkip={() => skip('food_style')}
        {...progress}
      />
    ),
    building_plan: () => (
      <BuildingPlanScreen
        name={answers.name}
        plan={plan}
        activityLabel={ACTIVITY_TITLES[answers.activityLevel]}
        pace={answers.pace}
        weightUnit={answers.weightUnit}
        targetWeightKg={answers.targetWeightKg}
        onComplete={() => submit('building_plan')}
      />
    ),
    plan: () => (
      <PlanRevealScreen
        plan={plan}
        name={answers.name}
        firstStruggle={answers.struggles[0]}
        targetWeightKg={answers.targetWeightKg}
        weightUnit={answers.weightUnit}
        weightKg={answers.weightKg}
        goalIntent={answers.goalIntent}
        onBack={goBack}
        onContinue={() => submit('plan')}
        {...progress}
      />
    ),
    save_plan: () => (
      <SavePlanScreen
        name={answers.name}
        plan={plan}
        draft={buildDraft('save_plan', answers)}
        targetWeightKg={answers.targetWeightKg}
        weightUnit={answers.weightUnit}
        goalIntent={answers.goalIntent}
        onBack={goBack}
        onSuccess={handleSavePlanSuccess}
        {...progress}
      />
    ),
    // The step id stays 'paywall' so drafts saved before the rename still resume
    paywall: () => (
      <EarlyAccessScreen name={answers.name} onContinue={() => submit('paywall')} {...progress} />
    ),
    permissions: () => (
      <RemindersStepScreen
        name={answers.name}
        skipsBreakfast={answers.skipsBreakfast}
        mealTimes={answers.mealTimes}
        stepGoal={plan.stepGoal}
        onEnable={handleEnablePermissions}
        onNotNow={handleNotNow}
        onBack={goBack}
        {...progress}
      />
    ),
  };

  return (
    <View style={styles.container}>
      <Animated.View
        key={currentStep}
        style={styles.page}
        entering={travel.moved && !reducedMotion ? stepEnter(travel.direction) : undefined}
        exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.micro)}
      >
        {views[currentStep]()}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: Colors.background,
  },
  page: { flex: 1 },
});

export default OnboardingWizardScreen;
