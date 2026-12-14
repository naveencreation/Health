import React, { useState } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { startWeightKg as resolveStartWeightKg } from '@/services/domain/weight';
import { WEIGHT_KG_RANGE } from '@/services/domain/plan';
import { View, Text, TextInput, StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';
import { PressableScale } from '@/components/motion/PressableScale';
import { SegmentThumb } from '@/components/motion/SegmentThumb';
import { fireHaptic } from '@/components/motion/haptic';
import { useShake } from '@/components/motion/useShake';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { displayToKg, kgToDisplay } from '@/utils/units';

const STEP_HIT_SLOP = { top: 3, bottom: 3, left: 3, right: 3 };

interface StepButtonProps {
  label: string;
  accessibilityLabel: string;
  atLimit: boolean;
  onStep: () => void;
}

/** A -1.0 / -0.1 / +0.1 / +1.0 button: light haptic per step, a shake and warning at the limit. */
const StepButton: React.FC<StepButtonProps> = ({ label, accessibilityLabel, atLimit, onStep }) => {
  const { style: shakeStyle, shake } = useShake();
  return (
    <Animated.View style={shakeStyle}>
      <PressableScale
        size="small"
        style={[styles.stepperBtn, atLimit && styles.stepperBtnLimit]}
        hitSlop={STEP_HIT_SLOP}
        onPress={() => {
          if (atLimit) {
            shake();
            return;
          }
          fireHaptic('light');
          onStep();
        }}
        accessibilityState={{ disabled: atLimit }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <Text style={styles.stepperBtnText}>{label}</Text>
      </PressableScale>
    </Animated.View>
  );
};

export interface WeightGoalSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSave?: (updated: {
    startWeightKg: number;
    targetWeightKg: number;
    weightUnit: 'kg' | 'lbs';
  }) => void;
}

export const WeightGoalSettingsModal: React.FC<WeightGoalSettingsModalProps> = ({
  visible,
  onClose,
  onSave,
}) => {
  const insets = useSafeAreaInsets();
  const { userGoals, updateGoals } = useGoals();
  const { dailyLogs } = useDailyLog();

  const [unit, setUnit] = useState<'kg' | 'lbs'>(userGoals.weightUnit || 'kg');
  const [startKg, setStartKg] = useState<number>(resolveStartWeightKg(dailyLogs, userGoals));
  const [goalKg, setGoalKg] = useState<number>(resolveGoals(userGoals).targetWeightKg);

  // Each opening (or changed saved goals) starts from the saved values. Worked out while
  // rendering, so the first frame of an opening is already fresh (no stale values, no thumb slide).
  const syncKey = [
    visible,
    userGoals.weightUnit,
    userGoals.startWeightKg,
    userGoals.currentWeightKg,
    userGoals.targetWeightKg,
  ].join('|');
  const [syncedKey, setSyncedKey] = useState(syncKey);
  if (syncedKey !== syncKey) {
    setSyncedKey(syncKey);
    if (visible) {
      setUnit(userGoals.weightUnit || 'kg');
      setStartKg(resolveStartWeightKg(dailyLogs, userGoals));
      setGoalKg(resolveGoals(userGoals).targetWeightKg);
    }
  }

  const toDisplay = (valKg: number) => kgToDisplay(valKg, unit);

  // Tapping a number swaps it for a keypad field; steppers stay for small nudges
  const [editing, setEditing] = useState<'start' | 'goal' | null>(null);
  const [editText, setEditText] = useState('');

  const beginEdit = (which: 'start' | 'goal') => {
    setEditText(toDisplay(which === 'start' ? startKg : goalKg).toFixed(1));
    setEditing(which);
  };

  const commitEdit = () => {
    if (!editing) return;
    const value = Number(editText.replace(',', '.'));
    if (Number.isFinite(value) && value > 0) {
      const kg = unit === 'kg' ? value : displayToKg(value, 'lbs');
      const clamped = Math.max(WEIGHT_KG_RANGE.min, Math.min(WEIGHT_KG_RANGE.max, kg));
      const rounded =
        unit === 'kg' ? Math.round(clamped * 10) / 10 : Math.round(clamped * 100) / 100;
      if (editing === 'start') setStartKg(rounded);
      else setGoalKg(rounded);
    }
    setEditing(null);
  };

  const renderValue = (which: 'start' | 'goal', kg: number) =>
    editing === which ? (
      <View style={styles.valueDisplay}>
        <TextInput
          style={[styles.valueText, styles.valueInput]}
          value={editText}
          onChangeText={setEditText}
          onBlur={commitEdit}
          onSubmitEditing={commitEdit}
          keyboardType="decimal-pad"
          autoFocus
          selectTextOnFocus
          returnKeyType="done"
          accessibilityLabel={`${which === 'start' ? 'Starting' : 'Goal'} weight in ${unit}`}
        />
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    ) : (
      <Pressable
        style={styles.valueDisplay}
        onPress={() => beginEdit(which)}
        accessibilityRole="button"
        accessibilityLabel={`${which === 'start' ? 'Starting' : 'Goal'} weight ${toDisplay(kg).toFixed(1)} ${unit}. Tap to type`}
      >
        <Text style={styles.valueText}>{toDisplay(kg).toFixed(1)}</Text>
        <Text style={styles.unitText}>{unit}</Text>
      </Pressable>
    );

  const handleStepStart = (deltaCurrentUnit: number) => {
    if (unit === 'kg') {
      setStartKg(prev =>
        Math.max(
          WEIGHT_KG_RANGE.min,
          Math.min(WEIGHT_KG_RANGE.max, Math.round((prev + deltaCurrentUnit) * 10) / 10)
        )
      );
    } else {
      const currentLbs = kgToDisplay(startKg, 'lbs');
      const nextLbs = Math.max(66, Math.min(660, currentLbs + deltaCurrentUnit));
      // 2-decimal kg precision ensures +/- 0.1 lbs changes register cleanly
      setStartKg(displayToKg(nextLbs, 'lbs'));
    }
  };

  const handleStepGoal = (deltaCurrentUnit: number) => {
    if (unit === 'kg') {
      setGoalKg(prev =>
        Math.max(
          WEIGHT_KG_RANGE.min,
          Math.min(WEIGHT_KG_RANGE.max, Math.round((prev + deltaCurrentUnit) * 10) / 10)
        )
      );
    } else {
      const currentLbs = kgToDisplay(goalKg, 'lbs');
      const nextLbs = Math.max(66, Math.min(660, currentLbs + deltaCurrentUnit));
      // 2-decimal kg precision ensures +/- 0.1 lbs changes register cleanly
      setGoalKg(displayToKg(nextLbs, 'lbs'));
    }
  };

  const changeUnit = (next: 'kg' | 'lbs') => {
    if (next === unit) return;
    fireHaptic('selection');
    setUnit(next);
  };

  const handleSave = () => {
    fireHaptic('success');
    const payload = {
      startWeightKg:
        unit === 'lbs' ? Math.round(startKg * 100) / 100 : Math.round(startKg * 10) / 10,
      targetWeightKg:
        unit === 'lbs' ? Math.round(goalKg * 100) / 100 : Math.round(goalKg * 10) / 10,
      weightUnit: unit,
    };
    updateGoals(payload);
    onSave?.(payload);
    onClose();
  };

  const totalDeltaKg = Math.round((goalKg - startKg) * 10) / 10;
  const isLoss = totalDeltaKg < 0;
  const atMin = (kg: number) =>
    unit === 'kg' ? kg <= WEIGHT_KG_RANGE.min : kgToDisplay(kg, 'lbs') <= 66;
  const atMax = (kg: number) =>
    unit === 'kg' ? kg >= WEIGHT_KG_RANGE.max : kgToDisplay(kg, 'lbs') >= 660;

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 24) }]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Weight Settings</Text>
              <Text style={styles.modalSubtitle}>Configure your baseline and target journey</Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.btnPressed]}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <Text style={styles.fieldLabel}>Preferred Unit</Text>
            <View style={styles.unitPillContainer}>
              <SegmentThumb index={unit === 'kg' ? 0 : 1} count={2} style={styles.unitThumb} />
              <Pressable
                style={styles.unitTab}
                onPress={() => changeUnit('kg')}
                accessibilityRole="tab"
                accessibilityLabel="Kilograms"
                accessibilityState={{ selected: unit === 'kg' }}
              >
                <Text style={[styles.unitTabText, unit === 'kg' && styles.unitTabTextActive]}>
                  Kilograms (kg)
                </Text>
              </Pressable>
              <Pressable
                style={styles.unitTab}
                onPress={() => changeUnit('lbs')}
                accessibilityRole="tab"
                accessibilityLabel="Pounds"
                accessibilityState={{ selected: unit === 'lbs' }}
              >
                <Text style={[styles.unitTabText, unit === 'lbs' && styles.unitTabTextActive]}>
                  Pounds (lbs)
                </Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Starting Weight</Text>
            <View style={styles.stepperCard}>
              <View style={styles.stepperRow}>
                <StepButton
                  label="-1.0"
                  accessibilityLabel={`Decrease starting weight by 1 ${unit}`}
                  atLimit={atMin(startKg)}
                  onStep={() => handleStepStart(-1.0)}
                />
                <StepButton
                  label="-0.1"
                  accessibilityLabel={`Decrease starting weight by 0.1 ${unit}`}
                  atLimit={atMin(startKg)}
                  onStep={() => handleStepStart(-0.1)}
                />

                {renderValue('start', startKg)}

                <StepButton
                  label="+0.1"
                  accessibilityLabel={`Increase starting weight by 0.1 ${unit}`}
                  atLimit={atMax(startKg)}
                  onStep={() => handleStepStart(0.1)}
                />
                <StepButton
                  label="+1.0"
                  accessibilityLabel={`Increase starting weight by 1 ${unit}`}
                  atLimit={atMax(startKg)}
                  onStep={() => handleStepStart(1.0)}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Target Goal Weight</Text>
            <View style={styles.stepperCard}>
              <View style={styles.stepperRow}>
                <StepButton
                  label="-1.0"
                  accessibilityLabel={`Decrease goal weight by 1 ${unit}`}
                  atLimit={atMin(goalKg)}
                  onStep={() => handleStepGoal(-1.0)}
                />
                <StepButton
                  label="-0.1"
                  accessibilityLabel={`Decrease goal weight by 0.1 ${unit}`}
                  atLimit={atMin(goalKg)}
                  onStep={() => handleStepGoal(-0.1)}
                />

                {renderValue('goal', goalKg)}

                <StepButton
                  label="+0.1"
                  accessibilityLabel={`Increase goal weight by 0.1 ${unit}`}
                  atLimit={atMax(goalKg)}
                  onStep={() => handleStepGoal(0.1)}
                />
                <StepButton
                  label="+1.0"
                  accessibilityLabel={`Increase goal weight by 1 ${unit}`}
                  atLimit={atMax(goalKg)}
                  onStep={() => handleStepGoal(1.0)}
                />
              </View>
            </View>

            <View style={styles.summaryBox}>
              <Ionicons
                name={isLoss ? 'trending-down-outline' : 'trending-up-outline'}
                size={18}
                color={Colors.textSecondary}
              />
              <Text style={styles.summaryText}>
                Plan: {totalDeltaKg === 0 ? 'Maintain' : isLoss ? 'Lose' : 'Gain'}{' '}
                <Text style={styles.summaryBold}>
                  {toDisplay(Math.abs(totalDeltaKg)).toFixed(1)} {unit}
                </Text>{' '}
                from baseline
              </Text>
            </View>

            <PressableScale
              size="large"
              style={styles.saveBtn}
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save goals"
            >
              <Text style={styles.saveBtnText}>Save Settings</Text>
            </PressableScale>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 24,
    maxHeight: '90%',
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  scrollBody: {
    paddingBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.semiBold,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 10,
  },
  unitPillContainer: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 3,
    marginBottom: 14,
  },
  unitTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitThumb: {
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
    shadowOpacity: 0,
  },
  unitTabText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
  },
  unitTabTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: '#0F172A',
  },
  stepperCard: {
    backgroundColor: Colors.surfaceLow,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderInset,
    padding: 12,
    marginBottom: 12,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  stepperBtnLimit: {
    opacity: 0.5,
  },
  stepperBtnText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: '#334155',
  },
  valueDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  valueInput: {
    minWidth: 80,
    padding: 0,
    textAlign: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.weight,
  },
  valueText: {
    fontSize: 26,
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
  },
  unitText: {
    fontSize: 14,
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
    marginLeft: 4,
  },
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLow,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 8,
    marginTop: 6,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  summaryText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  summaryBold: {
    fontFamily: Fonts.urbanist.bold,
  },
  saveBtn: {
    backgroundColor: Colors.weight,
    height: 52,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.bold,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
