import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useBackHandler } from '@/navigation/OverlayContext';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Platform,
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  AccessibilityInfo,
} from 'react-native';
import { KeyboardAvoidingView as ControlledKeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useGoals, useDailyLog } from '@/context';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import {
  toGoalsForm,
  validateGoalsForm,
  parseDecimal,
  type GoalsField,
  type GoalsFormValues,
} from '@/services/domain/goalsForm';
import {
  planFor,
  toGoalType,
  isTeen as isTeenAge,
  ACTIVITY_LABELS,
  type GoalType,
} from '@/services/domain/plan';
import type { UserGoals } from '@/types';
import { displayToKg, kgToDisplay } from '@/utils/units';
import { latestWeighIn, weighInDiffersFromProfile } from '@/services/domain/weight';
import { ATWATER, balancedCarbsG, macroKcal } from '@/services/domain/nutritionMath';
import { CrossFade, LabelMorph, PressableScale, fireHaptic, useShake } from '@/components/motion';

type ActivityLevelKey = NonNullable<UserGoals['activityLevel']>;
// Keyboard-controller moves the footer with the keyboard on Android; RN's padding mode elsewhere
const GoalsKeyboardAvoidingView =
  Platform.OS === 'android' ? ControlledKeyboardAvoidingView : NativeKeyboardAvoidingView;

const FIELD_ORDER: GoalsField[] = [
  'budget',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'water',
  'steps',
  'weight',
  'target',
  'height',
];
const ACTIVITY_OPTIONS = Object.keys(ACTIVITY_LABELS) as ActivityLevelKey[];
const ACTIVITY_DESCRIPTIONS: Record<ActivityLevelKey, string> = {
  sedentary: 'Mostly sitting, with little exercise.',
  lightly_active: 'Some movement or light exercise.',
  moderately_active: 'Regular movement or exercise.',
  very_active: 'Lots of movement or frequent intense exercise.',
};

interface GoalsScreenProps {
  onBack: () => void;
}

export const GoalsScreen: React.FC<GoalsScreenProps> = ({ onBack }) => {
  const { userGoals, updateGoals } = useGoals();
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    []
  );

  const { logWeight, todayStr, dailyLogs } = useDailyLog();
  const lastWeighIn = useMemo(() => latestWeighIn(dailyLogs), [dailyLogs]);
  const unit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const [form, setForm] = useState<GoalsFormValues>(() => toGoalsForm(userGoals, unit));
  const typedWeight = parseDecimal(form.weight);
  const formWeightKg = typedWeight ? displayToKg(typedWeight, unit) : userGoals.currentWeightKg;
  const [dirty, setDirty] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [activePreset, setActivePreset] = useState<GoalType>(() => toGoalType(userGoals.goal));
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [activity, setActivity] = useState<ActivityLevelKey>(
    userGoals.activityLevel ?? 'moderately_active'
  );
  const isTeen = isTeenAge(userGoals.age);
  const [teenNotice, setTeenNotice] = useState<string | null>(null);

  // Pick up outside changes (sync, weigh-ins) only while there are no unsaved edits
  useEffect(() => {
    if (!dirty) {
      setForm(toGoalsForm(userGoals, unit));
      setActivity(userGoals.activityLevel ?? 'moderately_active');
    }
  }, [userGoals, unit, dirty]);

  const edit = (key: GoalsField) => (text: string) => {
    setForm(f => ({ ...f, [key]: text }));
    setDirty(true);
  };

  // Presets come from the user's own biometrics, so their macros add up to their budget
  // and follow the activity level picked in this form, not only the saved one
  const presets = useMemo(() => {
    const basis = { ...userGoals, activityLevel: activity };
    return {
      lose_weight: planFor(basis, 'lose_weight'),
      maintain: planFor(basis, 'maintain'),
      gain_muscle: planFor(basis, 'gain_muscle'),
    };
  }, [userGoals, activity]);

  const { errors, goals: validGoals } = validateGoalsForm(form, {
    unit,
    gender: userGoals.gender,
    age: userGoals.age,
  });

  const pGrams = parseDecimal(form.protein) || 0;
  const cGrams = parseDecimal(form.carbs) || 0;
  const fGrams = parseDecimal(form.fat) || 0;
  const computedMacroCals = Math.round(macroKcal({ protein: pGrams, carbs: cGrams, fat: fGrams }));
  const proteinPct = computedMacroCals
    ? Math.round(((pGrams * ATWATER.protein) / computedMacroCals) * 100)
    : 0;
  const carbsPct = computedMacroCals
    ? Math.round(((cGrams * ATWATER.carbs) / computedMacroCals) * 100)
    : 0;
  const fatPct = computedMacroCals ? Math.max(0, 100 - proteinPct - carbsPct) : 0;

  const applyPreset = (preset: GoalType) => {
    if (isTeen && preset === 'lose_weight') {
      setTeenNotice('Caloric deficits are disabled for ages 13-17 to support healthy development.');
      return;
    }
    setTeenNotice(null);
    setActivityHint(false);
    if (preset !== activePreset) fireHaptic('selection');
    setActivePreset(preset);
    const plan = presets[preset];
    setForm(f => ({
      ...f,
      budget: String(plan.dailyCalorieBudget),
      protein: String(plan.targetProteinG),
      carbs: String(plan.targetCarbsG),
      fat: String(plan.targetFatG),
      fiber: String(plan.targetFiberG),
    }));
    setDirty(true);
  };

  // The plan follows the activity level while a preset's numbers are still in the form;
  // a hand-edited budget is left alone and the user is told so
  const [activityHint, setActivityHint] = useState(false);
  const selectActivity = (level: ActivityLevelKey) => {
    if (level === activity) return;
    fireHaptic('selection');
    const basis = { ...userGoals, activityLevel: level };
    const current = presets[activePreset];
    const presetInForm =
      form.budget === String(current.dailyCalorieBudget) &&
      form.protein === String(current.targetProteinG) &&
      form.carbs === String(current.targetCarbsG) &&
      form.fat === String(current.targetFatG);
    setActivity(level);
    setDirty(true);
    if (presetInForm) {
      const plan = planFor(basis, activePreset);
      setActivityHint(false);
      setForm(f => ({
        ...f,
        budget: String(plan.dailyCalorieBudget),
        protein: String(plan.targetProteinG),
        carbs: String(plan.targetCarbsG),
        fat: String(plan.targetFatG),
        fiber: String(plan.targetFiberG),
      }));
    } else {
      setActivityHint(true);
    }
  };

  const balanceCarbs = () => {
    setForm(f => ({
      ...f,
      carbs: String(
        balancedCarbsG(
          parseDecimal(f.budget) || 0,
          parseDecimal(f.protein) || 0,
          parseDecimal(f.fat) || 0
        )
      ),
    }));
    setDirty(true);
  };

  // First invalid field's row shakes (warning haptic included) once the request counter changes
  const rowShake = useShake();
  const [shakeReq, setShakeReq] = useState<{ key: string | null; n: number }>({ key: null, n: 0 });
  const { shake } = rowShake;
  useEffect(() => {
    if (shakeReq.n > 0) shake();
  }, [shakeReq, shake]);
  const shakeStyle = (key: string) => (shakeReq.key === key ? rowShake.style : undefined);

  const handleSave = () => {
    if (!validGoals) {
      setShowErrors(true);
      setShakeReq(n => ({
        key: FIELD_ORDER.find(k => errors[k]) ?? (errors.macros ? 'macros' : null),
        n: n.n + 1,
      }));
      AccessibilityInfo.announceForAccessibility('Some goals need fixing before saving');
      return;
    }
    const { currentWeightKg, ...rest } = validGoals;
    const weightChanged = Math.abs(currentWeightKg - userGoals.currentWeightKg) >= 0.05;
    // Taking the last weigh-in as the plan weight needs no second entry for the same value
    const matchesLastWeighIn = lastWeighIn && Math.abs(lastWeighIn.kg - currentWeightKg) < 0.05;
    // The success visuals start first; the whole-store update (sync, every consumer re-rendering)
    // lands on the next frame so it does not stall the morph
    requestAnimationFrame(() => {
      updateGoals({
        ...rest,
        ...(weightChanged && matchesLastWeighIn ? { currentWeightKg: lastWeighIn.kg } : {}),
        goal: activePreset,
        activityLevel: activity,
      });
      // Any other new weight goes through the weight log so it gets an entry like any weigh-in
      if (weightChanged && !matchesLastWeighIn) {
        logWeight(currentWeightKg, todayStr);
      }
    });
    fireHaptic('success');
    setDirty(false);
    setShowErrors(false);
    setSavedSuccess(true);
    AccessibilityInfo.announceForAccessibility('Goals saved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    // savedSuccess stays set: the screen unmounts when the slide-out ends, so the button must not
    // morph back to "Save goals" mid-exit
    saveTimerRef.current = setTimeout(onBack, 800);
  };

  const handleBack = () => (dirty ? setConfirmDiscard(true) : onBack());

  // Android back asks before discarding edits; it sits above the sub-screen's own entry, so runs first
  useBackHandler(dirty, () => {
    setConfirmDiscard(true);
    return true;
  });

  const fieldError = (key: GoalsField) =>
    showErrors && errors[key] ? <Text style={styles.fieldError}>{errors[key]}</Text> : null;

  return (
    <GoalsKeyboardAvoidingView style={styles.rootContainer} behavior="padding">
      <ConfirmationModal
        visible={confirmDiscard}
        title="Discard changes?"
        message="Your edits to these goals haven't been saved."
        confirmText="Discard"
        cancelText="Keep Editing"
        confirmStyle="destructive"
        iconName="alert-circle-outline"
        onConfirm={() => {
          setConfirmDiscard(false);
          setDirty(false);
          onBack();
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
      <SubScreenHeader
        title="My goals"
        subtitle={dirty ? 'Unsaved changes' : 'Calories, macros, activity, body'}
        onBack={handleBack}
      />

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.goalHeading}>
          <Text style={[styles.sectionHeader, styles.goalTitle]}>Choose your goal</Text>
          <Text style={styles.goalHint}>We’ll suggest calorie and nutrition targets.</Text>
        </View>
        {teenNotice && (
          <View style={styles.teenNoticeContainer}>
            <Ionicons name="information-circle" size={16} color={Colors.textSecondary} />
            <Text style={styles.teenNoticeText}>{teenNotice}</Text>
          </View>
        )}
        <View style={styles.presetsRow} accessibilityRole="radiogroup">
          <PressableScale
            size="small"
            style={[
              styles.presetCard,
              activePreset === 'lose_weight' ? styles.presetCardActive : null,
              isTeen ? styles.presetCardDisabled : null,
            ]}
            onPress={() => applyPreset('lose_weight')}
            accessibilityRole="radio"
            accessibilityState={{ checked: activePreset === 'lose_weight', disabled: isTeen }}
            accessibilityLabel={
              isTeen
                ? 'Fat loss preset disabled for teen users'
                : `Fat loss preset, ${presets.lose_weight.dailyCalorieBudget} kilocalories`
            }
          >
            {activePreset === 'lose_weight' && (
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={Colors.primaryDark}
                style={styles.presetCheck}
              />
            )}
            <View style={styles.presetHeading}>
              <View style={[styles.presetIconBox, styles.presetIconFatLoss]}>
                <Ionicons
                  name={isTeen ? 'lock-closed' : 'flame'}
                  size={16}
                  color={isTeen ? Colors.textDisabled : Colors.primary}
                />
              </View>
              <Text style={[styles.presetName, isTeen ? styles.presetTextDisabled : null]}>
                Lose weight
              </Text>
            </View>
            <Text style={styles.presetMeta}>
              {isTeen
                ? 'Locked'
                : `${presets.lose_weight.dailyCalorieBudget.toLocaleString()} kcal`}
            </Text>
          </PressableScale>

          <PressableScale
            size="small"
            style={[
              styles.presetCard,
              activePreset === 'gain_muscle' ? styles.presetCardActive : null,
            ]}
            onPress={() => applyPreset('gain_muscle')}
            accessibilityRole="radio"
            accessibilityState={{ checked: activePreset === 'gain_muscle' }}
            accessibilityLabel={`Muscle gain preset, ${presets.gain_muscle.dailyCalorieBudget} kilocalories`}
          >
            {activePreset === 'gain_muscle' && (
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={Colors.primaryDark}
                style={styles.presetCheck}
              />
            )}
            <View style={styles.presetHeading}>
              <View style={[styles.presetIconBox, styles.presetIconMuscle]}>
                <Ionicons name="barbell" size={16} color={Colors.primaryDark} />
              </View>
              <Text style={styles.presetName}>Build muscle</Text>
            </View>
            <Text style={styles.presetMeta}>
              {`${presets.gain_muscle.dailyCalorieBudget.toLocaleString()} kcal`}
            </Text>
          </PressableScale>

          <PressableScale
            size="small"
            style={[
              styles.presetCard,
              activePreset === 'maintain' ? styles.presetCardActive : null,
            ]}
            onPress={() => applyPreset('maintain')}
            accessibilityRole="radio"
            accessibilityState={{ checked: activePreset === 'maintain' }}
            accessibilityLabel={`Maintenance preset, ${presets.maintain.dailyCalorieBudget} kilocalories`}
          >
            {activePreset === 'maintain' && (
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={Colors.primaryDark}
                style={styles.presetCheck}
              />
            )}
            <View style={styles.presetHeading}>
              <View style={[styles.presetIconBox, styles.presetIconMaintain]}>
                <Ionicons name="shield-checkmark" size={16} color={Colors.textSlate700} />
              </View>
              <Text style={styles.presetName}>Maintain</Text>
            </View>
            <Text style={styles.presetMeta}>
              {`${presets.maintain.dailyCalorieBudget.toLocaleString()} kcal`}
            </Text>
          </PressableScale>
        </View>

        <View style={styles.macroSplitCard}>
          <View style={styles.macroSplitTop}>
            <Text style={styles.macroSplitTitle}>Calories from your macros</Text>
            <Text style={styles.macroSplitSum}>≈ {computedMacroCals.toLocaleString()} kcal</Text>
          </View>

          <View style={styles.macroBar}>
            <View
              style={[
                styles.macroBarSeg,
                styles.macroBarProtein,
                { flex: Math.max(1, proteinPct) },
              ]}
            />
            <View
              style={[styles.macroBarSeg, styles.macroBarCarbs, { flex: Math.max(1, carbsPct) }]}
            />
            <View style={[styles.macroBarSeg, styles.macroBarFat, { flex: Math.max(1, fatPct) }]} />
          </View>

          <View style={styles.macroLegendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendDotProtein]} />
              <Text style={styles.legendText}>Protein ({proteinPct}%)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendDotCarbs]} />
              <Text style={styles.legendText}>Carbs ({carbsPct}%)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendDotFat]} />
              <Text style={styles.legendText}>Fat ({fatPct}%)</Text>
            </View>
          </View>

          {errors.macros ? (
            <Animated.View style={[styles.diffWarning, shakeStyle('macros')]}>
              <Ionicons name="information-circle-outline" size={14} color={Colors.warningDark} />
              <Text style={styles.diffWarningText}>{errors.macros}</Text>
              <PressableScale
                size="small"
                haptic="light"
                onPress={balanceCarbs}
                style={styles.balanceBtn}
                accessibilityRole="button"
                accessibilityLabel="Adjust carbs to match the calorie budget"
              >
                <Text style={styles.balanceBtnText}>Fit carbs</Text>
              </PressableScale>
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.goalHeading}>
          <Text style={[styles.sectionHeader, styles.goalTitle]}>Daily nutrition</Text>
          <Text style={styles.goalHint}>Your nutrition targets for each day.</Text>
        </View>
        <View style={styles.inputCard}>
          <Animated.View style={[styles.fieldRow, shakeStyle('budget')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="flame-outline" size={18} color={Colors.primary} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Daily calories</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.budget}
              onChangeText={edit('budget')}
              editable={!savedSuccess}
              placeholder="2000"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Daily calorie budget in kilocalories"
            />
            <Text style={styles.fieldUnit}>kcal</Text>
          </Animated.View>
          {fieldError('budget')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('protein')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="fitness-outline" size={18} color={Colors.protein} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Protein</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.protein}
              onChangeText={edit('protein')}
              editable={!savedSuccess}
              placeholder="90"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Target protein in grams"
            />
            <Text style={styles.fieldUnit}>g</Text>
          </Animated.View>
          {fieldError('protein')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('carbs')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="nutrition-outline" size={18} color={Colors.carbsDark} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Carbohydrates</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.carbs}
              onChangeText={edit('carbs')}
              editable={!savedSuccess}
              placeholder="150"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Target carbohydrates in grams"
            />
            <Text style={styles.fieldUnit}>g</Text>
          </Animated.View>
          {fieldError('carbs')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('fat')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="leaf-outline" size={18} color={Colors.fat} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Fat</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.fat}
              onChangeText={edit('fat')}
              editable={!savedSuccess}
              placeholder="50"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Target dietary fat in grams"
            />
            <Text style={styles.fieldUnit}>g</Text>
          </Animated.View>
          {fieldError('fat')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('fiber')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="sparkles-outline" size={18} color={Colors.fiber} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Fibre</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.fiber}
              onChangeText={edit('fiber')}
              editable={!savedSuccess}
              placeholder="30"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Target fibre in grams"
            />
            <Text style={styles.fieldUnit}>g</Text>
          </Animated.View>
          {fieldError('fiber')}
        </View>

        <Text style={[styles.sectionHeader, styles.sectionBreak]}>Activity</Text>
        <View style={styles.inputCard}>
          <View style={styles.activityBlock} accessibilityRole="radiogroup">
            <Text style={styles.fieldLabel}>Activity level</Text>
            <Text style={styles.fieldSub}>Helps estimate your suggested calories.</Text>
            <View style={styles.activityOptions}>
              {ACTIVITY_OPTIONS.map(level => (
                <Pressable
                  key={level}
                  style={[
                    styles.activityOption,
                    activity === level ? styles.activityOptionActive : null,
                  ]}
                  onPress={() => selectActivity(level)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activity === level }}
                  accessibilityLabel={ACTIVITY_LABELS[level]}
                >
                  <Text
                    style={[
                      styles.activityOptionText,
                      activity === level ? styles.activityOptionTextActive : null,
                    ]}
                  >
                    {ACTIVITY_LABELS[level]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.activityDescription}>{ACTIVITY_DESCRIPTIONS[activity]}</Text>
            {activityHint ? (
              <Text style={styles.fieldSub}>
                Your calorie budget didn&apos;t change. Tap a plan above to update it.
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('water')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="water-outline" size={18} color={Colors.water} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Water Intake</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.water}
              onChangeText={edit('water')}
              editable={!savedSuccess}
              placeholder="2500"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Target water intake in milliliters"
            />
            <Text style={styles.fieldUnit}>ml</Text>
          </Animated.View>
          {fieldError('water')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('steps')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="footsteps-outline" size={18} color={Colors.steps} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Daily Steps</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.steps}
              onChangeText={edit('steps')}
              editable={!savedSuccess}
              placeholder="10000"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Daily step target"
            />
            <Text style={styles.fieldUnit}>steps</Text>
          </Animated.View>
          {fieldError('steps')}
        </View>

        <Text style={[styles.sectionHeader, styles.sectionBreak]}>Body</Text>
        <View style={styles.inputCard}>
          <Animated.View style={[styles.fieldRow, shakeStyle('weight')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="scale-outline" size={18} color={Colors.weight} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Current Weight</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="decimal-pad"
              value={form.weight}
              onChangeText={edit('weight')}
              editable={!savedSuccess}
              placeholder="74.2"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel={`Current weight in ${unit === 'lbs' ? 'pounds' : 'kilograms'}`}
            />
            <Text style={styles.fieldUnit}>{unit}</Text>
          </Animated.View>
          {fieldError('weight')}
          {lastWeighIn && weighInDiffersFromProfile(lastWeighIn, formWeightKg) ? (
            <Pressable
              style={styles.weighInHint}
              onPress={() => {
                setForm(f => ({ ...f, weight: kgToDisplay(lastWeighIn.kg, unit).toFixed(1) }));
                setDirty(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Last weigh-in ${kgToDisplay(lastWeighIn.kg, unit).toFixed(1)} ${unit}. Use this as your plan weight`}
            >
              <Text style={styles.weighInHintText}>
                Last weigh-in {kgToDisplay(lastWeighIn.kg, unit).toFixed(1)} {unit} ·{' '}
                <Text style={styles.weighInHintAction}>Use this</Text>
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('target')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="flag-outline" size={18} color={Colors.warningDark} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Target Goal Weight</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="decimal-pad"
              value={form.target}
              onChangeText={edit('target')}
              editable={!savedSuccess}
              placeholder="68.0"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel={`Target weight in ${unit === 'lbs' ? 'pounds' : 'kilograms'}`}
            />
            <Text style={styles.fieldUnit}>{unit}</Text>
          </Animated.View>
          {fieldError('target')}

          <View style={styles.fieldDivider} />

          <Animated.View style={[styles.fieldRow, shakeStyle('height')]}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="body-outline" size={18} color={Colors.textSlate600} />
            </View>
            <View style={styles.fieldLabelContainer}>
              <Text style={styles.fieldLabel}>Height</Text>
            </View>
            <TextInput
              style={styles.fieldInput}
              keyboardType="numeric"
              value={form.height}
              onChangeText={edit('height')}
              editable={!savedSuccess}
              placeholder="175"
              autoComplete="off"
              importantForAutofill="no"
              underlineColorAndroid="transparent"
              accessibilityLabel="Height in centimeters"
            />
            <Text style={styles.fieldUnit}>cm</Text>
          </Animated.View>
          {fieldError('height')}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PressableScale
          size="large"
          style={[
            styles.saveBtn,
            savedSuccess ? styles.saveBtnSuccess : null,
            !dirty && !savedSuccess ? styles.saveBtnDisabled : null,
          ]}
          onPress={handleSave}
          disabled={!dirty && !savedSuccess}
          accessibilityRole="button"
          accessibilityLabel="Save nutrition and activity goals"
          accessibilityState={{ disabled: !dirty && !savedSuccess }}
        >
          <CrossFade transitionKey={savedSuccess ? 1 : 0}>
            <Ionicons
              name={savedSuccess ? 'checkmark-circle' : 'checkmark'}
              size={18}
              color={Colors.onPrimary}
            />
          </CrossFade>
          <LabelMorph
            label={savedSuccess ? 'Goals saved' : 'Save goals'}
            style={styles.saveBtnText}
          />
        </PressableScale>
      </View>
    </GoalsKeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  activityBlock: { gap: 2, paddingVertical: 4 },
  activityOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  activityOption: {
    minHeight: 44,
    flexBasis: '48%',
    flexGrow: 1,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  activityOptionActive: { backgroundColor: Colors.burnLight, borderColor: Colors.primary },
  activityOptionText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSlate700,
  },
  activityOptionTextActive: { color: Colors.primaryDark },
  activityDescription: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 48,
    gap: 16,
  },
  sectionBreak: { marginTop: 12 },
  goalHeading: { gap: 4 },
  goalTitle: { marginBottom: 0 },
  goalHint: {
    paddingHorizontal: 4,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  sectionHeader: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    paddingHorizontal: 4,
    marginBottom: -8,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  presetCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    minHeight: 76,
    paddingHorizontal: 5,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
  },
  presetCheck: { position: 'absolute', top: 5, right: 5 },
  presetHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    width: '100%',
  },
  presetCardActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  presetIconBox: {
    width: 20,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetIconFatLoss: {
    backgroundColor: Colors.fatLight,
  },
  presetIconMuscle: {
    backgroundColor: Colors.burnLight,
  },
  presetIconMaintain: {
    backgroundColor: Colors.surfaceContainer,
  },
  presetName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    flexShrink: 1,
    textAlign: 'center',
  },
  presetMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  macroSplitCard: {
    paddingHorizontal: 4,
    paddingVertical: 8,
    gap: 12,
  },
  macroSplitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  macroSplitTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  macroSplitSum: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.primary,
  },
  macroBar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceInset,
  },
  macroBarSeg: {
    height: '100%',
  },
  macroBarProtein: {
    backgroundColor: Colors.protein,
  },
  macroBarCarbs: {
    backgroundColor: Colors.carbs,
  },
  macroBarFat: {
    backgroundColor: Colors.fat,
  },
  macroLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendDotProtein: {
    backgroundColor: Colors.protein,
  },
  legendDotCarbs: {
    backgroundColor: Colors.carbs,
  },
  legendDotFat: {
    backgroundColor: Colors.fat,
  },
  legendText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  diffWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.carbsLight,
    padding: 8,
    borderRadius: 8,
  },
  diffWarningText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.carbsDark,
    flex: 1,
  },
  balanceBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4 },
  balanceBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.carbsDark,
    textDecorationLine: 'underline',
  },
  fieldError: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.dangerDark,
    marginTop: -4,
    marginBottom: 8,
    marginLeft: 48,
  },
  inputCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  fieldIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  fieldLabelContainer: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  weighInHint: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: 46,
    marginTop: -8,
  },
  weighInHintText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  weighInHintAction: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.primaryDark,
  },
  fieldSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  fieldInput: {
    width: 84,
    height: 44,
    backgroundColor: Colors.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    includeFontPadding: false,
  },
  fieldUnit: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginLeft: 8,
    width: 34,
  },
  fieldDivider: {
    height: 1,
    backgroundColor: Colors.borderWhisper,
    marginVertical: 6,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 8,
    shadowOpacity: 0,
    elevation: 0,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
  },
  saveBtnSuccess: {
    backgroundColor: Colors.primaryDark,
  },
  saveBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.onPrimary,
  },
  presetCardDisabled: {
    opacity: 0.5,
    backgroundColor: Colors.surfaceContainer,
  },
  presetTextDisabled: {
    color: Colors.textDisabled,
  },
  teenNoticeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    marginBottom: 8,
  },
  teenNoticeText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    flex: 1,
  },
});
