import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { haptics } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useMovement } from '../hooks/useMovement';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import { WorkoutActivity } from '@/types';
import { fmtInt, formatTime12h } from '@/utils/format';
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

const HIT_SLOP_8 = { top: 8, bottom: 8, left: 8, right: 8 };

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
  const overlay = useOptionalOverlay();

  const [workoutModalVisible, setWorkoutModalVisible] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [workoutError, setWorkoutError] = useState('');
  const [customDuration, setCustomDuration] = useState('30');
  const [customCalories, setCustomCalories] = useState('150');
  const [activePresetCpm, setActivePresetCpm] = useState<number>(5.0);

  const reducedMotion = useMotionPreference();
  const undoRemoval = useUndoToast<{ steps: number }>();
  const progressSV = useSharedValue(0);

  useEffect(() => {
    progressSV.value = reducedMotion
      ? barPercent
      : withTiming(barPercent, {
          duration: MotionDurations.standard,
          easing: MotionCurves.easeOut,
        });
  }, [barPercent, progressSV, reducedMotion]);

  const animatedBarStyle = useAnimatedStyle(() => ({
    width: `${progressSV.value}%`,
  }));

  const handleMinusSteps = useCallback(() => {
    if (manualSteps > 0) {
      haptics.impactLight();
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
    haptics.impactLight();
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
        setWorkoutModalVisible(false);
      }
    },
    [addWorkout, editingActivityId, overlay]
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
      return;
    }
    setWorkoutError('');
    haptics.impactMedium();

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
  }, [customName, customDuration, customCalories, editingActivityId, updateWorkout, addWorkout]);

  const handleRemoveWorkout = useCallback(
    (id: string) => {
      haptics.impactLight();
      removeWorkout(id);
    },
    [removeWorkout]
  );

  const hasActivities = activities.length > 0;

  return (
    <View style={[styles.card, style]} testID={testID}>
      <View style={styles.topRow}>
        <Pressable
          style={({ pressed }) => [styles.leftColumn, pressed && styles.leftColumnPressed]}
          onPress={onPressHeader || handleOpenAddWorkoutModal}
          accessibilityRole="button"
          accessibilityLabel="Open Movement details"
          hitSlop={HIT_SLOP_8}
        >
          <View style={styles.titleRow}>
            <View style={styles.iconBadge}>
              <Ionicons name="footsteps-outline" size={IconSizes.compact} color={Colors.steps} />
            </View>
            <Text style={styles.title}>Movement</Text>
            <Ionicons
              name={ActionIcons.chevronRight}
              size={IconSizes.compact}
              color="#94A3B8"
              style={styles.titleChevron}
            />
          </View>

          <View style={styles.mainStatRow}>
            <Text style={styles.mainStatText}>{fmtInt(steps)}</Text>
            <Text style={styles.unitText}>steps</Text>
          </View>
          <Text style={styles.subStatText}>
            / {stepGoal.toLocaleString()} steps • ~{distanceKm} km • ~{stepBurnKcal} kcal
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.workoutButton, pressed && styles.workoutButtonPressed]}
          onPress={handleOpenAddWorkoutModal}
          accessibilityRole="button"
          accessibilityLabel="Log workout"
        >
          <Ionicons name="barbell-outline" size={IconSizes.compact} color={Colors.steps} />
          <Text style={styles.workoutButtonText}>+ Workout</Text>
        </Pressable>
      </View>

      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            isGoalReached ? styles.progressFillCelebration : null,
            animatedBarStyle,
          ]}
        />
      </View>

      <View style={styles.footerRow}>
        {isGoalReached ? (
          <View style={styles.goalReachedBadge}>
            <Ionicons name="sparkles" size={IconSizes.compact} color="#D97706" />
            <Text style={styles.goalReachedText}>Goal Smashed! ({actualStepPercent}%)</Text>
          </View>
        ) : (
          <Text style={styles.percentText}>
            {actualStepPercent}% <Text style={styles.percentSubText}>of daily goal</Text>
          </Text>
        )}

        <View style={styles.stepperActionRow}>
          <Pressable
            style={({ pressed }) => [
              styles.stepMinusBtn,
              pressed && styles.stepperPressed,
              manualSteps <= 0 && styles.stepperDisabled,
            ]}
            onPress={handleMinusSteps}
            disabled={manualSteps <= 0}
            accessibilityRole="button"
            accessibilityLabel="Decrease steps by 1,000"
          >
            <Ionicons
              name={ActionIcons.minus}
              size={IconSizes.compact}
              color={manualSteps <= 0 ? Colors.textMuted : Colors.steps}
            />
            <Text style={[styles.stepAddBtnText, manualSteps <= 0 && styles.stepMinusTextDisabled]}>
              1k
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.stepAddBtn, pressed && styles.stepperPressed]}
            onPress={handlePlusSteps}
            accessibilityRole="button"
            accessibilityLabel="Add 1,000 steps"
          >
            <Ionicons name={ActionIcons.plus} size={IconSizes.compact} color={Colors.steps} />
            <Text style={styles.stepAddBtnText}>1k steps</Text>
          </Pressable>
        </View>
      </View>

      {undoRemoval.toast ? (
        <View style={styles.undoRow}>
          <Text style={styles.undoText}>Removed {fmtInt(undoRemoval.toast.steps)} steps</Text>
          <Pressable
            onPress={handleUndoMinus}
            style={({ pressed }) => [styles.undoBtn, pressed && styles.stepperPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Undo removing ${fmtInt(undoRemoval.toast.steps)} steps`}
          >
            <Text style={styles.undoBtnText}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {hasActivities && (
        <View style={styles.activitiesSection}>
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
                  onPress={() => handleRemoveWorkout(act.id)}
                  hitSlop={HIT_SLOP_8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove workout ${act.name}`}
                  style={({ pressed }) => [
                    styles.activityRemoveBtn,
                    pressed && styles.activityRemovePressed,
                  ]}
                >
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      <Modal
        visible={workoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setWorkoutModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleGroup}>
                <Ionicons name="barbell-outline" size={20} color={Colors.steps} />
                <Text style={styles.modalTitle}>
                  {editingActivityId ? 'Edit Activity' : 'Log Activity / Workout'}
                </Text>
              </View>
              <Pressable
                onPress={() => setWorkoutModalVisible(false)}
                hitSlop={HIT_SLOP_8}
                accessibilityRole="button"
                accessibilityLabel="Close workout modal"
                style={({ pressed }) => [pressed && styles.stepperPressed]}
              >
                <Ionicons name={ActionIcons.close} size={IconSizes.standard} color="#0F172A" />
              </Pressable>
            </View>

            <Text style={styles.modalSubtitle}>Quick select an exercise:</Text>
            <View style={styles.quickGrid}>
              {QUICK_WORKOUTS.map((item, idx) => (
                <Pressable
                  key={idx}
                  style={({ pressed }) => [styles.quickCard, pressed && styles.quickCardPressed]}
                  onPress={() => handleSelectQuickWorkout(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${editingActivityId ? 'Select' : 'Log'} ${item.name} workout`}
                >
                  <Ionicons name={item.icon} size={20} color={Colors.steps} />
                  <Text style={styles.quickName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.quickMeta}>
                    {item.mins}m • {item.cals} kcal
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.modalSubtitleMt14}>Or custom activity details:</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Badminton, Swimming, HIIT"
              value={customName}
              onChangeText={setCustomName}
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.rowInputs}>
              <View style={styles.flex1}>
                <Text style={styles.inputLabel}>Duration (mins)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={customDuration}
                  onChangeText={handleDurationChange}
                  placeholder="30"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.inputLabel}>Calories Burned</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={customCalories}
                  onChangeText={setCustomCalories}
                  placeholder="150"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            {workoutError ? (
              <Text accessibilityLiveRegion="polite" style={{ color: Colors.danger, marginTop: 8 }}>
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
                {editingActivityId ? 'Update Workout' : 'Save Workout'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  leftColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  leftColumnPressed: {
    opacity: 0.94,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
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
  mainStatRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  mainStatText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 32,
    lineHeight: 38,
    color: Colors.textPrimary,
    letterSpacing: -0.6,
  },
  unitText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginLeft: 4,
    lineHeight: 18,
  },
  subStatText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  workoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.stepsLight,
    borderWidth: 1,
    borderColor: Colors.stepsBorder,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 4,
  },
  workoutButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  workoutButtonText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.steps,
  },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.stepsTrack,
    overflow: 'hidden',
    marginTop: 14,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.steps,
    borderRadius: 6,
  },
  progressFillCelebration: {
    backgroundColor: Colors.steps,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  percentText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.steps,
  },
  percentSubText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  goalReachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.carbsLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderCurve: 'continuous',
    gap: 4,
  },
  goalReachedText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.carbsDark,
  },
  stepperActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  stepperDisabled: {
    borderColor: Colors.borderInset,
    opacity: 0.45,
  },
  stepMinusBtn: {
    flexDirection: 'row',
    gap: 3,
    minWidth: 44,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.stepsBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.stepsLight,
    borderWidth: 1,
    borderColor: Colors.stepsBorder,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 3,
  },
  stepMinusTextDisabled: {
    color: Colors.textMuted,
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
  stepAddBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 20,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  modalSubtitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  modalSubtitleMt14: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
    marginTop: 14,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickCard: {
    width: '48%',
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  quickCardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.97 }],
  },
  quickName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.inverseSurface,
    marginTop: 4,
  },
  quickMeta: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  flex1: {
    flex: 1,
  },
  inputLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  saveWorkoutBtn: {
    backgroundColor: Colors.steps,
    borderRadius: 10,
    borderCurve: 'continuous',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  saveBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  saveWorkoutBtnText: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textInverse,
    fontSize: 14,
  },
});

export const MovementTrackerCard = React.memo(MovementTrackerCardComponent);
export default MovementTrackerCard;
