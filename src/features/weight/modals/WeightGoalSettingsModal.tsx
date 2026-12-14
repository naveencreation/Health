import React, { useState, useEffect } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { startWeightKg as resolveStartWeightKg } from '@/services/domain/weight';
import { WEIGHT_KG_RANGE } from '@/services/domain/plan';
import { View, Text, TextInput, StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { displayToKg, kgToDisplay } from '@/utils/units';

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

  useEffect(() => {
    if (visible) {
      setUnit(userGoals.weightUnit || 'kg');
      setStartKg(resolveStartWeightKg(dailyLogs, userGoals));
      setGoalKg(resolveGoals(userGoals).targetWeightKg);
    }
  }, [
    visible,
    userGoals.weightUnit,
    userGoals.startWeightKg,
    userGoals.currentWeightKg,
    userGoals.targetWeightKg,
  ]);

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

  const handleSave = () => {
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
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <Text style={styles.fieldLabel}>Preferred Unit</Text>
            <View style={styles.unitPillContainer}>
              <Pressable
                style={[styles.unitTab, unit === 'kg' && styles.unitTabActive]}
                onPress={() => setUnit('kg')}
                accessibilityRole="tab"
                accessibilityLabel="Kilograms"
                accessibilityState={{ selected: unit === 'kg' }}
              >
                <Text style={[styles.unitTabText, unit === 'kg' && styles.unitTabTextActive]}>
                  Kilograms (kg)
                </Text>
              </Pressable>
              <Pressable
                style={[styles.unitTab, unit === 'lbs' && styles.unitTabActive]}
                onPress={() => setUnit('lbs')}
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
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepStart(-1.0)}
                  disabled={atMin(startKg)}
                  accessibilityState={{ disabled: atMin(startKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease starting weight by 1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>-1.0</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepStart(-0.1)}
                  disabled={atMin(startKg)}
                  accessibilityState={{ disabled: atMin(startKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease starting weight by 0.1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>-0.1</Text>
                </Pressable>

                {renderValue('start', startKg)}

                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepStart(0.1)}
                  disabled={atMax(startKg)}
                  accessibilityState={{ disabled: atMax(startKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase starting weight by 0.1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>+0.1</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepStart(1.0)}
                  disabled={atMax(startKg)}
                  accessibilityState={{ disabled: atMax(startKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase starting weight by 1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>+1.0</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.fieldLabel}>Target Goal Weight</Text>
            <View style={styles.stepperCard}>
              <View style={styles.stepperRow}>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepGoal(-1.0)}
                  disabled={atMin(goalKg)}
                  accessibilityState={{ disabled: atMin(goalKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease goal weight by 1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>-1.0</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepGoal(-0.1)}
                  disabled={atMin(goalKg)}
                  accessibilityState={{ disabled: atMin(goalKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease goal weight by 0.1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>-0.1</Text>
                </Pressable>

                {renderValue('goal', goalKg)}

                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepGoal(0.1)}
                  disabled={atMax(goalKg)}
                  accessibilityState={{ disabled: atMax(goalKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase goal weight by 0.1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>+0.1</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.btnPressed]}
                  hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                  onPress={() => handleStepGoal(1.0)}
                  disabled={atMax(goalKg)}
                  accessibilityState={{ disabled: atMax(goalKg) }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase goal weight by 1 ${unit}`}
                >
                  <Text style={styles.stepperBtnText}>+1.0</Text>
                </Pressable>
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

            <Pressable
              style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save goals"
            >
              <Text style={styles.saveBtnText}>Save Settings</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: Colors.card,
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
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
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
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 10,
  },
  unitPillContainer: {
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
  unitTabActive: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
    shadowOpacity: 0,
  },
  unitTabText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  unitTabTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textPrimary,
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
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  stepperBtnText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textSlate700,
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
    color: Colors.textPrimary,
  },
  unitText: {
    fontSize: 14,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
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
  saveBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textInverse,
    letterSpacing: 0.2,
  },
});
