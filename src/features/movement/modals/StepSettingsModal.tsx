import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtInt } from '@/utils/format';
import { openHealthSettings } from '@/features/health';
import { Stepper } from '@/components/common/Stepper';
import { fireHaptic } from '@/components/motion/haptic';

// Same bounds as the step field in My goals (services/domain/goalsForm)
export const STEP_GOAL_MIN = 500;
export const STEP_GOAL_MAX = 50000;
export const STEP_GOAL_STEP = 500;
const GOAL_PRESETS = [6000, 8000, 10000, 12000];

/** Keeps a step goal inside the allowed range. */
export const clampStepGoal = (goal: number): number =>
  Math.min(STEP_GOAL_MAX, Math.max(STEP_GOAL_MIN, goal));

export interface StepSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

/** Step settings: the daily step goal on every platform, plus Health Connect on Android. */
export const StepSettingsModal: React.FC<StepSettingsModalProps> = ({ visible, onClose }) => {
  const { userGoals, updateGoals } = useGoals();
  const savedGoal = resolveGoals(userGoals).stepGoal;
  const [editingGoal, setEditingGoal] = useState(savedGoal);

  useEffect(() => {
    if (visible) setEditingGoal(savedGoal);
  }, [visible, savedGoal]);

  const handleSave = () => {
    fireHaptic('success');
    updateGoals({ stepGoal: editingGoal });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.content} onPress={e => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>Step Settings</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.btnPressed]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close step settings"
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>Daily step goal</Text>
          <View style={styles.stepper}>
            <Stepper
              value={editingGoal}
              onChange={v => setEditingGoal(clampStepGoal(v))}
              step={STEP_GOAL_STEP}
              min={STEP_GOAL_MIN}
              max={STEP_GOAL_MAX}
              format={fmtInt}
              size="lg"
              accessibilityLabel={`step goal by ${STEP_GOAL_STEP} steps`}
            />
            <Text style={styles.unitText}>steps</Text>
          </View>

          <View style={styles.presetsRow}>
            {GOAL_PRESETS.map(preset => {
              const isSelected = editingGoal === preset;
              return (
                <Pressable
                  key={preset}
                  style={[styles.presetChip, isSelected && styles.presetChipActive]}
                  onPress={() => setEditingGoal(preset)}
                  accessibilityRole="button"
                  accessibilityLabel={`Set goal to ${fmtInt(preset)} steps`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.presetText, isSelected && styles.presetTextActive]}>
                    {fmtInt(preset)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={({ pressed }) => [styles.saveBtn, pressed && styles.btnPressed]}
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="Save daily step goal"
          >
            <Text style={styles.saveBtnText}>Save Step Goal</Text>
          </Pressable>

          {Platform.OS === 'android' && (
            <Pressable
              style={({ pressed }) => [styles.healthRow, pressed && styles.btnPressed]}
              onPress={openHealthSettings}
              accessibilityRole="button"
              accessibilityLabel="Health Connect settings"
            >
              <Ionicons name="heart-circle-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.healthRowText}>Health Connect settings</Text>
              <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
            </Pressable>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 24,
    elevation: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSlate600,
    marginBottom: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceLow,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 8,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    marginBottom: 14,
  },
  unitText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textSecondary,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  presetChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  presetChipActive: {
    backgroundColor: Colors.stepsLight,
    borderColor: Colors.stepsBorder,
  },
  presetText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSlate600,
  },
  presetTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.steps,
  },
  saveBtn: {
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.steps,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  saveBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.onPrimary,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    marginTop: 12,
  },
  healthRowText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSlate600,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
