import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip } from '@/components/common/Chip';
import { Colors } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { LBS_PER_KG, WeightUnit } from '@/utils/units';
import { GymProfile } from '../types/training.types';

/** Returns an increment only for an explicitly selected machine in the active gym. */
export function selectedMachineIncrement(
  gym: GymProfile,
  selectedName?: string
): number | undefined {
  if (
    !selectedName ||
    !gym.machineStepsKg ||
    !Object.prototype.hasOwnProperty.call(gym.machineStepsKg, selectedName)
  )
    return undefined;
  const value = gym.machineStepsKg[selectedName];
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** Machine increments are stored in kg; the keypad accepts the current display unit. */
export function machineIncrementForDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'lbs' ? Math.round(kg * LBS_PER_KG * 100) / 100 : kg;
}

export const MachineIncrementPicker: React.FC<{
  gym: GymProfile;
  selectedName?: string;
  /** Display unit; steps are stored in kg and shown in this unit. Defaults to kg. */
  weightUnit?: WeightUnit;
  onChange: (name?: string) => void;
}> = ({ gym, selectedName, weightUnit = 'kg', onChange }) => {
  const entries = Object.entries(gym.machineStepsKg ?? {}).filter(
    ([, value]) => Number.isFinite(value) && value > 0
  );
  if (!entries.length) return null;
  const active =
    selectedMachineIncrement(gym, selectedName) === undefined ? undefined : selectedName;
  const unitLabel = weightUnit === 'lbs' ? 'lb' : 'kg';
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Machine increment · {gym.name}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="Global step"
          selected={!active}
          tone="training"
          onPress={() => onChange(undefined)}
        />
        {entries.map(([name, step]) => (
          <Chip
            key={name}
            label={`${name} · ${machineIncrementForDisplay(step, weightUnit)} ${unitLabel}`}
            selected={active === name}
            tone="training"
            onPress={() => onChange(name)}
          />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { ...Typography.bodySm, color: Colors.textSecondary },
  chips: { gap: 8 },
});
