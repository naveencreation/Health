import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptics } from '@/utils/haptics';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { useShake } from '@/components/motion/useShake';
import { UndoToast } from '@/features/training/components/UndoToast';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Enter, Exit, Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useMovement } from '../hooks/useMovement';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';
import { WorkoutActivity } from '@/types';
import { fmtInt, formatTime12h } from '@/utils/format';
import { BottomSheet } from '@/components/common/BottomSheet';
import { AnimatedProgressBar } from '@/components/common/AnimatedProgressBar';
import { useUndoToast } from '@/hooks/useUndoToast';

const QUICK_WORKOUTS = [
  { name: 'Brisk Walk', mins: 30, cals: 130, cpm: 4.33, icon: 'walk-outline' as const },
  { name: 'Gym / Weights', mins: 45, cals: 220, cpm: 4.88, icon: 'barbell-outline' as const },
  { name: 'Running', mins: 25, cals: 240, cpm: 9.6, icon: 'speedometer-outline' as const },
  { name: 'Yoga & Stretch', mins: 35, cals: 110, cpm: 3.14, icon: 'body-outline' as const },
  { name: 'Cycling', mins: 30, cals: 190, cpm: 6.33, icon: 'bicycle-outline' as const },
  { name: 'Swimming', mins: 30, cals: 240, cpm: 8.0, icon: 'water-outline' as const },
  { name: 'HIIT & Cardio', mins: 20, cals: 180, cpm: 9.0, icon: 'flash-outline' as const },
  { name: 'Badminton', mins: 40, cals: 220, cpm: 5.5, icon: 'tennisball-outline' as const },
];

type WorkoutToast =
  { kind: 'removed'; activity: WorkoutActivity } | { kind: 'logged'; name: string };

const percentFormat = (n: number) => `${n}%`;

const HIT_SLOP_8 = { top: 8, bottom: 8, left: 8, right: 8 };
const CHIP_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };
const STEPPER_HIT_SLOP = { top: 4, bottom: 4 };

const getWorkoutIcon = (name: string): string => {
  const lower = name.toLowerCase();
  if (lower.includes('walk')) return '🚶';
  if (
    lower.includes('gym') ||
    lower.includes('weight') ||
    lower.includes('lift') ||
    lower.includes('strength')
  )
    return '🏋️';
  if (lower.includes('run') || lower.includes('jog') || lower.includes('sprint')) return '🏃';
  if (lower.includes('yoga') || lower.includes('stretch') || lower.includes('pilates')) return '🧘';
  if (lower.includes('cycl') || lower.includes('bike') || lower.includes('spin')) return '🚴';
  if (lower.includes('swim')) return '🏊';
  if (lower.includes('hiit') || lower.includes('crossfit') || lower.includes('cardio')) return '⚡';
  if (lower.includes('badminton') || lower.includes('tennis')) return '🏸';
  return '🔥';
};

export interface MovementTrackerCardProps {
  onPressHeader?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const MovementTrackerCardComponent: React.FC<MovementTrackerCardProps> = ({
  onPressHeader,
  style,
  testID = 'daily-habits-card',
}) => {
  const {
    steps,
    manualSteps,
    stepGoal,
    barPercent,
    actualStepPercent,
    isGoalReached,
    distanceKm,
    stepBurnKcal,
    workoutBurnKcal,
    activities,
    addSteps,
    addWorkout,
    updateWorkout,
    removeWorkout,
  } = useMovement();
  // Actions only: opening an overlay must not re-render this card
  const overlay = useOptionalOverlayActions();

  const [workoutModalVisible, setWorkoutModalVisible] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [workoutError, setWorkoutError] = useState('');
  const [customDuration, setCustomDuration] = useState('30');
  const [customCalories, setCustomCalories] = useState('150');
  const [activePresetCpm, setActivePresetCpm] = useState<number>(5.0);

  const reducedMotion = useMotionPreference();
  const undoRemoval = useUndoToast<{ steps: number }>();
  const workoutToast = useUndoToast<WorkoutToast>();
  const { style: shakeStyle, shake } = useShake();

  const handleMinusSteps = useCallback(() => {
    if (manualSteps > 0) {
      const deduct = Math.min(1000, manualSteps);
      addSteps(-deduct);
      // Taps while the toast is still up add to it, so one Undo restores them all
      undoRemoval.show({ steps: (undoRemoval.toast?.steps ?? 0) + deduct });
    }
  }, [addSteps, manualSteps, undoRemoval]);

  const handleUndoMinus = useCallback(() => {
    const removed = undoRemoval.toast;
    if (!removed) return;
    haptics.impactLight();
    addSteps(removed.steps);
    undoRemoval.dismiss();
  }, [addSteps, undoRemoval]);

  const handlePlusSteps = useCallback(() => {
    addSteps(1000);
    undoRemoval.dismiss();
  }, [addSteps, undoRemoval]);

  const handleOpenAddWorkoutModal = useCallback(() => {
    haptics.impactLight();
    setEditingActivityId(null);
    setWorkoutError('');
    setCustomName('');
    setCustomDuration('30');
    setCustomCalories('150');
    setActivePresetCpm(5.0);
    setWorkoutModalVisible(true);
  }, []);

  const handleEditWorkout = useCallback((act: WorkoutActivity) => {
    haptics.impactLight();
    setEditingActivityId(act.id);
    setWorkoutError('');
    setCustomName(act.name);
    setCustomDuration(String(act.durationMinutes));
    setCustomCalories(String(act.caloriesBurned));
    const matchingPreset = QUICK_WORKOUTS.find(
      p => p.name.toLowerCase() === act.name.toLowerCase()
    );
    setActivePresetCpm(matchingPreset ? matchingPreset.cpm : 5.0);
    setWorkoutModalVisible(true);
  }, []);

  const handleSelectQuickWorkout = useCallback(
    (item: (typeof QUICK_WORKOUTS)[number]) => {
      haptics.impactMedium();
      if (!editingActivityId && overlay && item.name === 'Gym / Weights') {
        setWorkoutModalVisible(false);
        overlay.openModal({ type: 'trainingHub' });
        return;
      }
      if (editingActivityId) {
        setCustomName(item.name);
        setCustomDuration(String(item.mins));
        setCustomCalories(String(item.cals));
        setActivePresetCpm(item.cpm);
        setWorkoutError('');
      } else {
        addWorkout(item.name, item.mins, item.cals);
        workoutToast.show({ kind: 'logged', name: item.name });
        setWorkoutModalVisible(false);
      }
    },
    [addWorkout, editingActivityId, overlay, workoutToast]
  );

  // Proportional calorie calculation when duration changes
  const handleDurationChange = useCallback(
    (text: string) => {
      setCustomDuration(text);
      const parsedMins = parseInt(text, 10);
      if (!isNaN(parsedMins) && parsedMins > 0) {
        const autoCal = Math.round(parsedMins * activePresetCpm);
        setCustomCalories(String(autoCal));
      }
    },
    [activePresetCpm]
  );

  const handleSaveWorkout = useCallback(() => {
    const name = customName.trim();
    const duration = Number(customDuration);
    const calories = Number(customCalories);
    if (
      !name ||
      !/^\d+$/.test(customDuration) ||
      duration <= 0 ||
      !/^\d+$/.test(customCalories) ||
      calories < 0
    ) {
      setWorkoutError(
        'Enter a workout name, a positive whole-number duration, and calories of 0 or more.'
      );
      shake();
      return;
    }
    setWorkoutError('');
    fireHaptic('success');

    if (editingActivityId) {
      updateWorkout(editingActivityId, {
        name,
        durationMinutes: duration,
        caloriesBurned: calories,
      });
    } else {
      addWorkout(name, duration, calories);
    }

    setEditingActivityId(null);
    setCustomName('');
    setWorkoutModalVisible(false);
  }, [
    customName,
    customDuration,
    customCalories,
    editingActivityId,
    updateWorkout,
    addWorkout,
    shake,
  ]);

  const handleRemoveWorkout = useCallback(
    (act: WorkoutActivity) => {
      haptics.impactLight();
      removeWorkout(act.id);
      workoutToast.show({ kind: 'removed', activity: act });
    },
    [removeWorkout, workoutToast]
  );

  const handleUndoWorkout = useCallback(() => {
    const entry = workoutToast.toast;
    if (!entry) return;
    if (entry.kind === 'removed') {
      addWorkout(
        entry.activity.name,
        entry.activity.durationMinutes,
        entry.activity.caloriesBurned
      );
    } else {
      // The new workout is the newest one with this name (activities are appended)
      const logged = [...activities].reverse().find(a => a.name === entry.name);
      if (logged) removeWorkout(logged.id);
    }
    workoutToast.dismiss();
  }, [activities, addWorkout, removeWorkout, workoutToast]);

  const workoutToastMessage = workoutToast.toast
    ? workoutToast.toast.kind === 'removed'
      ? `Removed ${workoutToast.toast.activity.name}`
      : `Logged ${workoutToast.toast.name}`
    : '';

  const hasActivities = activities.length > 0;

  return (
    <Animated.View
      style={[styles.card, style]}
      testID={testID}
      layout={reducedMotion ? undefined : Layout.reflow()}
    >
      <View style={styles.topRow}>
        <Pressable
          style={({ pressed }) => [styles.titleRow, pressed && styles.leftColumnPressed]}
          onPress={onPressHeader || handleOpenAddWorkoutModal}
          accessibilityRole="button"
          accessibilityLabel="Open Movement details"
          hitSlop={HIT_SLOP_8}
        >
          <View style={styles.iconBadge}>
            <Ionicons name="footsteps-outline" size={IconSizes.compact} color={Colors.steps} />
          </View>
          <Text style={styles.title}>Movement</Text>
          <Ionicons
            name={ActionIcons.chevronRight}
            size={IconSizes.compact}
            color={Colors.textMuted}
            style={styles.titleChevron}
          />
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.workoutChip, pressed && styles.workoutChipPressed]}
          onPress={handleOpenAddWorkoutModal}
          accessibilityRole="button"
          accessibilityLabel="Log workout"
          hitSlop={CHIP_HIT_SLOP}
        >
          <Ionicons name="add" size={14} color={Colors.steps} />
          <Text style={styles.workoutChipText}>Workout</Text>
        </Pressable>
      </View>

      <View style={styles.heroRow}>
        <View
          style={styles.heroLeft}
          accessible
          accessibilityLabel={`${fmtInt(steps)} of ${fmtInt(stepGoal)} steps, ${actualStepPercent}% of daily goal`}
        >
          <NumberRoll value={steps} format={fmtInt} style={styles.mainStatText} />
          <Text style={styles.goalText}>/ {fmtInt(stepGoal)} steps</Text>
        </View>
        {isGoalReached ? (
          <View style={styles.goalReachedBadge}>
            <Ionicons name="sparkles" size={12} color={Colors.stepsDark} />
            <Text style={styles.goalReachedText}>Goal Smashed! ({actualStepPercent}%)</Text>
          </View>
        ) : (
          <NumberRoll value={actualStepPercent} format={percentFormat} style={styles.percentText} />
        )}
      </View>

      <AnimatedProgressBar
        progress={barPercent / 100}
        height={8}
        trackColor={Colors.stepsTrack}
        fillColor={Colors.steps}
        style={styles.progressTrack}
      />

      <View style={styles.footerRow}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="navigate-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.statText}>{distanceKm} km</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="flame-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.statText}>{fmtInt(stepBurnKcal)} kcal</Text>
          </View>
        </View>

        <View style={styles.stepper}>
          <PressableScale
            size="small"
            haptic="light"
            style={[styles.stepMinusBtn, manualSteps <= 0 && styles.stepperDisabled]}
            onPress={handleMinusSteps}
            disabled={manualSteps <= 0}
            accessibilityRole="button"
            accessibilityLabel="Decrease steps by 1,000"
            hitSlop={STEPPER_HIT_SLOP}
          >
            <Ionicons
              name={ActionIcons.minus}
              size={16}
              color={manualSteps <= 0 ? Colors.textMuted : Colors.steps}
            />
          </PressableScale>
          <View style={styles.stepperDivider} />
          <PressableScale
            size="small"
            haptic="light"
            style={styles.stepAddBtn}
            onPress={handlePlusSteps}
            accessibilityRole="button"
            accessibilityLabel="Add 1,000 steps"
            hitSlop={STEPPER_HIT_SLOP}
          >
            <Ionicons name={ActionIcons.plus} size={14} color={Colors.steps} />
            <Text style={styles.stepAddBtnText}>1k</Text>
          </PressableScale>
        </View>
      </View>

      {undoRemoval.toast ? (
        <Animated.View
          style={styles.undoRow}
          entering={reducedMotion ? undefined : Enter.fade()}
          exiting={reducedMotion ? undefined : Exit.fade()}
        >
          <Text style={styles.undoText}>Removed {fmtInt(undoRemoval.toast.steps)} steps</Text>
          <Pressable
            onPress={handleUndoMinus}
            style={({ pressed }) => [styles.undoBtn, pressed && styles.stepperPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Undo removing ${fmtInt(undoRemoval.toast.steps)} steps`}
          >
            <Text style={styles.undoBtnText}>Undo</Text>
          </Pressable>
        </Animated.View>
      ) : null}

      {hasActivities && (
        <Animated.View
          style={styles.activitiesSection}
          layout={reducedMotion ? undefined : Layout.reflow()}
        >
          <View style={styles.activitiesHeaderRow}>
            <Text style={styles.activitiesSectionTitle}>Workouts ({activities.length})</Text>
            {workoutBurnKcal > 0 ? (
              <Text style={styles.activitiesTotalBurn}>+{fmtInt(workoutBurnKcal)} kcal total</Text>
            ) : null}
          </View>

          {activities.map(act => {
            const timeStr = formatTime12h(act.loggedAt);
            // Rows generated from Training sessions are read-only here: edits or deletes would
            // be restored by the Training reconcile, so they open the Training session instead.
            if (act.id.startsWith('training_')) {
              return (
                <View key={act.id} style={styles.activityChip}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.activityChipLeft,
                      pressed && styles.activityChipPressed,
                    ]}
                    onPress={() => {
                      haptics.impactLight();
                      overlay?.openModal({
                        type: 'trainingHub',
                        initialScreen: 'sessionDetail',
                        sessionId: act.id.slice('training_'.length),
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Open training session ${act.name}`}
                  >
                    <Text style={styles.activityEmoji}>{getWorkoutIcon(act.name)}</Text>
                    <Text style={styles.activityChipName} numberOfLines={1}>
                      {act.name}
                    </Text>
                    <Text style={styles.activityMetaText}>• {act.durationMinutes}m</Text>
                    <Text style={styles.activityBurnText}>
                      {act.caloriesBurned > 0 ? `+${fmtInt(act.caloriesBurned)} kcal` : '—'}
                    </Text>
                    <Text style={styles.activityTimeText}>• From Training</Text>
                  </Pressable>
                </View>
              );
            }
            return (
              <View key={act.id} style={styles.activityChip}>
                <Pressable
                  style={({ pressed }) => [
                    styles.activityChipLeft,
                    pressed && styles.activityChipPressed,
                  ]}
                  onPress={() => handleEditWorkout(act)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit workout ${act.name}`}
                >
                  <Text style={styles.activityEmoji}>{getWorkoutIcon(act.name)}</Text>
                  <Text style={styles.activityChipName} numberOfLines={1}>
                    {act.name}
                  </Text>
                  <Text style={styles.activityMetaText}>• {act.durationMinutes}m</Text>
                  <Text style={styles.activityBurnText}>
                    {act.caloriesBurned > 0 ? `+${fmtInt(act.caloriesBurned)} kcal` : '—'}
                  </Text>
                  {timeStr ? <Text style={styles.activityTimeText}>• {timeStr}</Text> : null}
                </Pressable>

                <Pressable
                  onPress={() => handleRemoveWorkout(act)}
                  hitSlop={HIT_SLOP_8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove workout ${act.name}`}
                  style={({ pressed }) => [
                    styles.activityRemoveBtn,
                    pressed && styles.activityRemovePressed,
                  ]}
                >
                  <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </Animated.View>
      )}

      <BottomSheet
        visible={workoutModalVisible}
        onClose={() => setWorkoutModalVisible(false)}
        title={editingActivityId ? 'Edit workout' : 'Log workout'}
        testID="workout-sheet"
      >
        <Text style={styles.sheetHint}>
          {editingActivityId ? 'Pick a preset to fill the form' : 'Tap one to log it instantly'}
        </Text>
        <View style={styles.presetGrid}>
          {QUICK_WORKOUTS.map(item => (
            <Pressable
              key={item.name}
              style={({ pressed }) => [styles.presetItem, pressed && styles.presetItemPressed]}
              onPress={() => handleSelectQuickWorkout(item)}
              accessibilityRole="button"
              accessibilityLabel={`${editingActivityId ? 'Select' : 'Log'} ${item.name} workout`}
            >
              <View style={styles.presetIcon}>
                <Ionicons name={item.icon} size={18} color={Colors.steps} />
              </View>
              <View style={styles.presetText}>
                <Text style={styles.presetName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.presetMeta}>
                  {item.mins} min · {item.cals} kcal
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or add your own</Text>
          <View style={styles.dividerLine} />
        </View>

        <Animated.View style={shakeStyle}>
          <Text style={styles.fieldLabel}>Activity</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.inputText}
              placeholder="e.g. Badminton, Swimming, HIIT"
              value={customName}
              onChangeText={setCustomName}
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Workout name"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={styles.flex1}>
              <Text style={styles.fieldLabel}>Duration</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.inputText}
                  keyboardType="numeric"
                  value={customDuration}
                  onChangeText={handleDurationChange}
                  placeholder="30"
                  placeholderTextColor={Colors.textMuted}
                  accessibilityLabel="Duration in minutes"
                />
                <Text style={styles.inputSuffix}>min</Text>
              </View>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.fieldLabel}>Calories</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.inputText}
                  keyboardType="numeric"
                  value={customCalories}
                  onChangeText={setCustomCalories}
                  placeholder="150"
                  placeholderTextColor={Colors.textMuted}
                  accessibilityLabel="Calories burned"
                />
                <Text style={styles.inputSuffix}>kcal</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {workoutError ? (
          <Text accessibilityLiveRegion="polite" style={styles.errorText}>
            {workoutError}
          </Text>
        ) : null}
        <Pressable
          style={({ pressed }) => [styles.saveWorkoutBtn, pressed && styles.saveBtnPressed]}
          onPress={handleSaveWorkout}
          accessibilityRole="button"
          accessibilityLabel="Save custom workout"
        >
          <Text style={styles.saveWorkoutBtnText}>
            {editingActivityId ? 'Save changes' : 'Log workout'}
          </Text>
        </Pressable>
      </BottomSheet>

      {workoutToast.toast ? (
        <UndoToast message={workoutToastMessage} onUndo={handleUndoWorkout} bottomOffset={8} />
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    shadowOpacity: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftColumnPressed: {
    opacity: 0.94,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderCurve: 'continuous',
    backgroundColor: Colors.stepsLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  titleChevron: {
    marginLeft: 1,
  },
  workoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 4,
    gap: 4,
  },
  workoutChipPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  workoutChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.steps,
  },
  heroRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  mainStatText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  goalText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 6,
  },
  percentText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.steps,
  },
  goalReachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.stepsLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderCurve: 'continuous',
    gap: 4,
  },
  goalReachedText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.stepsDark,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.stepsTrack,
    overflow: 'hidden',
    marginTop: 10,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.steps,
    borderRadius: 4,
  },
  progressFillCelebration: {
    backgroundColor: Colors.steps,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  stepper: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.stepsLight,
  },
  stepperDivider: {
    width: 1,
    marginVertical: 8,
    backgroundColor: Colors.stepsBorder,
  },
  stepperPressed: {
    opacity: 0.75,
  },
  stepperDisabled: {
    opacity: 0.45,
  },
  stepMinusBtn: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 3,
  },
  stepAddBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.steps,
  },
  undoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingLeft: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.stepsLight,
  },
  undoText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSlate600,
  },
  undoBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.steps,
  },
  activitiesSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
  },
  activitiesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  activitiesSectionTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSlate600,
  },
  activitiesTotalBurn: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.steps,
  },
  activityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderCurve: 'continuous',
    marginBottom: 5,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
  },
  activityChipPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  activityChipLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    flexWrap: 'wrap',
  },
  activityEmoji: {
    fontSize: 14,
  },
  activityChipName: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.inverseSurface,
    maxWidth: 120,
  },
  activityMetaText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  activityBurnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.steps,
  },
  activityTimeText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  activityRemoveBtn: {
    width: 44,
    height: 44,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityRemovePressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  sheetHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 8,
    rowGap: 2,
  },
  presetItem: {
    width: '48.8%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  presetItemPressed: {
    backgroundColor: Colors.surfaceLow,
    transform: [{ scale: 0.98 }],
  },
  presetIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.stepsLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    flex: 1,
  },
  presetName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  presetMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.borderInset,
  },
  dividerText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  fieldLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  inputWrap: {
    height: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputText: {
    flex: 1,
    padding: 0,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputSuffix: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
    marginLeft: 6,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  flex1: {
    flex: 1,
  },
  errorText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.danger,
    marginTop: 10,
  },
  saveWorkoutBtn: {
    height: 52,
    backgroundColor: Colors.steps,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    marginBottom: 4,
  },
  saveBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  saveWorkoutBtnText: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textInverse,
    fontSize: 16,
  },
});

export const MovementTrackerCard = React.memo(MovementTrackerCardComponent);
export default MovementTrackerCard;
