import React, { useState } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { WATER_GOAL_RANGE_ML } from '@/services/domain/goalsForm';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { Stepper } from '@/components/common/Stepper';
import { fireHaptic } from '@/components/motion/haptic';

const [MIN_WATER_GOAL_ML, MAX_WATER_GOAL_ML] = WATER_GOAL_RANGE_ML;
const GOAL_PRESETS = [1500, 2000, 2500, 3000, 3500];

export interface DailyWaterGoalModalProps {
  visible: boolean;
  initialGoal?: number;
  onClose: () => void;
  onSave?: (newGoal: number) => void;
}

export const DailyWaterGoalModal: React.FC<DailyWaterGoalModalProps> = ({
  visible,
  initialGoal,
  onClose,
  onSave,
}) => {
  const { userGoals, updateGoals } = useGoals();
  const currentGoal = initialGoal ?? resolveGoals(userGoals).waterGoalMl;

  const [editingGoal, setEditingGoal] = useState(currentGoal);

  // Reset while rendering when the editor opens (or the saved goal changes), not in an effect
  // after paint, so the first frame is already the saved value
  const syncKey = `${visible}|${initialGoal ?? ''}|${userGoals.waterGoalMl ?? ''}`;
  const [syncedKey, setSyncedKey] = useState(syncKey);
  if (syncedKey !== syncKey) {
    setSyncedKey(syncKey);
    if (visible) setEditingGoal(initialGoal ?? resolveGoals(userGoals).waterGoalMl);
  }

  const handleSave = () => {
    fireHaptic('success');
    updateGoals({ waterGoalMl: editingGoal });
    onSave?.(editingGoal);
    onClose();
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Daily Water Goal</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.btnPressed]}
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Close goal editor"
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </Pressable>
          </View>

          <Text style={styles.modalSubtitle}>
            Set your target daily hydration intake for healthy energy and metabolic balance.
          </Text>

          <View style={styles.stepperContainer}>
            <Stepper
              value={editingGoal}
              onChange={setEditingGoal}
              step={100}
              min={MIN_WATER_GOAL_ML}
              max={MAX_WATER_GOAL_ML}
              size="lg"
              accessibilityLabel="water goal by 100 mL"
            />
            <Text style={styles.stepperUnitText}>mL</Text>
          </View>

          <Text style={styles.presetsLabel}>Quick Presets</Text>
          <View style={styles.presetsRow}>
            {GOAL_PRESETS.map(preset => {
              const isSelected = editingGoal === preset;
              return (
                <Pressable
                  key={preset}
                  style={[styles.presetChip, isSelected && styles.presetChipActive]}
                  onPress={() => setEditingGoal(preset)}
                  accessibilityRole="button"
                  accessibilityLabel={`Set goal to ${preset} mL`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.presetChipText, isSelected && styles.presetChipTextActive]}>
                    {preset} mL
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={({ pressed }) => [styles.saveGoalBtn, pressed && styles.btnPressed]}
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="Save daily water goal"
          >
            <Text style={styles.saveGoalBtnText}>Save Daily Goal</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: '#0F172A',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: '#64748B',
    lineHeight: 19,
    marginBottom: 20,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceLow,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 8,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    marginBottom: 18,
  },
  stepperUnitText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: '#64748B',
  },
  presetsLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 22,
  },
  presetChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  presetChipActive: {
    backgroundColor: Colors.waterLight,
    borderColor: Colors.waterBorder,
  },
  presetChipText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#475569',
  },
  presetChipTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.waterDark,
  },
  saveGoalBtn: {
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.water,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  saveGoalBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
