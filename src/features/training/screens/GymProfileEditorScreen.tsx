import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Stepper } from '@/components/common/Stepper';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { displayToKg, kgToDisplay, LBS_PER_KG, WeightUnit } from '@/utils/units';
import { useTraining } from '../hooks/useTraining';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { EquipmentType, GymProfile } from '../types/training.types';

const EQUIPMENT_CHOICES: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Kettlebell',
  'Band',
  'Bodyweight',
  'Cardio',
];

const PLATE_SIZES = ['25', '20', '15', '10', '5', '2.5', '1.25'];
const MAX_MACHINE_TYPES = 30;
const STANDARD_BARS = [20, 15, 10];

export interface GymProfileEditorScreenProps {
  gymId?: string;
  onBack: () => void;
  backLabel?: string;
}

export const GymProfileEditorScreen: React.FC<GymProfileEditorScreenProps> = ({
  gymId,
  onBack,
  backLabel = 'Back to places',
}) => {
  const { userGoals } = useGoals();
  const { gymProfiles, saveGymProfile, setActiveGymId, deleteGymProfile, activeGym } =
    useTraining();
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Storage stays in kg; everything the user reads or types here is in their unit
  const unit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const unitLabel = unit === 'lbs' ? 'lb' : 'kg';
  const fmt = (kg: number) => `${kgToDisplay(kg, unit)} ${unitLabel}`;
  // Plates keep their real size (1.25, not 1.3)
  const fmtPlate = (kg: number) =>
    unit === 'kg' ? `${kg} kg` : `${+(kg * LBS_PER_KG).toFixed(2)} lb`;
  const existing = useMemo(
    () => (gymId ? gymProfiles.find(g => g.id === gymId) : undefined),
    [gymId, gymProfiles]
  );

  const [name, setName] = useState(existing?.name ?? 'My home gym');
  const [equipment, setEquipment] = useState<EquipmentType[]>(
    existing?.equipment ?? ['Dumbbell', 'Barbell', 'Bodyweight']
  );
  const [barKg, setBarKg] = useState<number>(existing?.barKg ?? 20);
  const [availableBarsKg, setAvailableBarsKg] = useState<number[]>(
    existing?.availableBarsKg ?? [20, 15, 10]
  );
  const [customBarInput, setCustomBarInput] = useState('');
  const [customBarError, setCustomBarError] = useState<string | null>(null);
  // Display strings round kg (2.5 kg -> 5.5 lb), so an untouched field keeps its exact kg value
  const initialMinKg = existing?.dumbbellMinKg ?? 2;
  const initialMaxKg = existing?.dumbbellMaxKg ?? 40;
  const initialStepKg = existing?.dumbbellStepKg ?? 2;
  const [initialDisplay] = useState(() => ({
    min: String(kgToDisplay(initialMinKg, unit)),
    max: String(kgToDisplay(initialMaxKg, unit)),
    step: String(kgToDisplay(initialStepKg, unit)),
  }));
  const [dumbbellMin, setDumbbellMin] = useState(initialDisplay.min);
  const [dumbbellMax, setDumbbellMax] = useState(initialDisplay.max);
  const [dumbbellStep, setDumbbellStep] = useState(initialDisplay.step);
  const [machineStepKg, setMachineStepKg] = useState<number>(existing?.machineStepKg ?? 5);
  const [machineRows, setMachineRows] = useState<
    { name: string; step: string; initialStep?: string; stepKg?: number }[]
  >(
    Object.entries(existing?.machineStepsKg ?? {}).map(([name, step]) => ({
      name,
      step: String(kgToDisplay(step, unit)),
      initialStep: String(kgToDisplay(step, unit)),
      stepKg: step,
    }))
  );
  const [platesPairs, setPlatesPairs] = useState<Record<string, number>>(
    existing?.platesPairs ?? {
      '25': 2,
      '20': 2,
      '15': 2,
      '10': 4,
      '5': 4,
      '2.5': 4,
      '1.25': 4,
    }
  );

  const toggleEquipment = (eq: EquipmentType) => {
    setEquipment(prev =>
      prev.includes(eq) ? (prev.length > 1 ? prev.filter(e => e !== eq) : prev) : [...prev, eq]
    );
  };

  const handleAddCustomBar = () => {
    const trimmed = customBarInput.trim();
    const parsed = displayToKg(Number(trimmed), unit);
    if (!trimmed || !Number.isFinite(parsed) || parsed <= 0 || parsed > 100) {
      setCustomBarError(`Enter a bar weight between ${kgToDisplay(0.5, unit)} and ${fmt(100)}.`);
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    setCustomBarError(null);
    const next = availableBarsKg.includes(rounded)
      ? availableBarsKg
      : [...availableBarsKg, rounded];
    setAvailableBarsKg(next);
    if (!next.includes(barKg)) {
      setBarKg(rounded);
    }
    setCustomBarInput('');
  };

  const guard = useDiscardGuard(
    JSON.stringify([
      name,
      [...equipment].sort(),
      barKg,
      availableBarsKg,
      platesPairs,
      dumbbellMin,
      dumbbellMax,
      dumbbellStep,
      machineStepKg,
      machineRows.map(r => [r.name, r.step]),
    ]),
    onBack,
    'gym'
  );

  const handleSave = () => {
    const min =
      dumbbellMin === initialDisplay.min ? initialMinKg : displayToKg(Number(dumbbellMin), unit);
    const max =
      dumbbellMax === initialDisplay.max ? initialMaxKg : displayToKg(Number(dumbbellMax), unit);
    const step =
      dumbbellStep === initialDisplay.step
        ? initialStepKg
        : displayToKg(Number(dumbbellStep), unit);
    const machineStepsKg = Object.fromEntries(
      machineRows.map(row => [
        row.name.trim(),
        row.stepKg !== undefined && row.step === row.initialStep
          ? row.stepKg
          : displayToKg(Number(row.step), unit),
      ])
    );
    const id = existing?.id ?? `gym_${Date.now().toString(36)}`;
    const next: GymProfile = {
      id,
      name: name.trim().slice(0, 120) || 'My place',
      preset: existing?.preset ?? 'Custom',
      equipment,
      barKg,
      availableBarsKg,
      platesPairs,
      dumbbellMinKg: min,
      dumbbellMaxKg: max,
      dumbbellStepKg: step,
      machineStepKg,
      machineStepsKg,
      updatedAt: new Date().toISOString(),
    };
    saveGymProfile(next);
    if (!existing) setActiveGymId(id);
    guard.markSaved();
    onBack();
  };

  const normalizedNames = machineRows.map(row => row.name.trim().toLowerCase());
  const invalidMachine =
    machineRows.some(
      row =>
        !row.name.trim() ||
        !row.step.trim() ||
        !Number.isFinite(Number(row.step)) ||
        Number(row.step) <= 0
    ) || new Set(normalizedNames).size !== normalizedNames.length;
  const invalidDumbbells =
    !dumbbellMin.trim() ||
    !dumbbellMax.trim() ||
    !dumbbellStep.trim() ||
    ![dumbbellMin, dumbbellMax, dumbbellStep].every(value => Number.isFinite(Number(value))) ||
    Number(dumbbellMin) < 0 ||
    Number(dumbbellMax) < Number(dumbbellMin) ||
    Number(dumbbellStep) <= 0;

  const saveDisabled =
    invalidMachine ||
    invalidDumbbells ||
    (equipment.includes('Barbell') && availableBarsKg.length === 0);

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <SubScreenHeader
        title={existing ? 'Edit place' : 'New place'}
        backLabel={backLabel}
        onBack={guard.requestBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.label}>Place name</Text>
        <TextInput
          value={name}
          maxLength={120}
          onChangeText={setName}
          style={styles.input}
          placeholder="Big gym, garage rack..."
          placeholderTextColor={Colors.textMuted}
        />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Available equipment</Text>
          <View style={styles.chips}>
            {EQUIPMENT_CHOICES.map(eq => (
              <Chip
                key={eq}
                label={eq}
                selected={equipment.includes(eq)}
                tone={equipment.includes(eq) ? 'trainingSolid' : 'neutral'}
                onPress={() => toggleEquipment(eq)}
              />
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Available bars</Text>
          <View style={styles.chips}>
            {Array.from(new Set([...STANDARD_BARS, ...availableBarsKg])).map(weight => {
              const selected = availableBarsKg.includes(weight);
              const isCustom = !STANDARD_BARS.includes(weight);
              return (
                <Chip
                  key={weight}
                  label={fmt(weight)}
                  selected={selected}
                  removable={selected && isCustom}
                  tone={selected ? 'trainingSolid' : 'neutral'}
                  testID={`gym-bar-${weight}`}
                  onPress={() => {
                    const next = selected
                      ? availableBarsKg.filter(value => value !== weight)
                      : [...availableBarsKg, weight];
                    setAvailableBarsKg(next);
                    if (!next.includes(barKg) && next.length) setBarKg(next[0]);
                  }}
                />
              );
            })}
          </View>
          <View style={styles.customBarRow}>
            <TextInput
              accessibilityLabel="Custom bar weight"
              placeholder={`Custom bar (${unitLabel})`}
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              style={[styles.input, styles.flex]}
              value={customBarInput}
              onChangeText={val => {
                setCustomBarInput(val);
                if (customBarError) setCustomBarError(null);
              }}
              testID="custom-bar-input"
            />
            <Chip
              label="Add bar"
              icon="add"
              tone="training"
              hitTarget
              onPress={handleAddCustomBar}
              testID="add-bar-pill"
            />
          </View>
          {customBarError ? <Text style={styles.errorText}>{customBarError}</Text> : null}
          {availableBarsKg.length > 0 ? (
            <>
              <Text style={styles.label}>Default bar</Text>
              <SegmentedControl
                value={String(barKg)}
                onChange={v => setBarKg(Number(v))}
                options={availableBarsKg.map(weight => ({
                  value: String(weight),
                  label: fmt(weight),
                }))}
              />
            </>
          ) : null}
          {equipment.includes('Barbell') && availableBarsKg.length === 0 ? (
            <Text style={styles.errorText}>Choose at least one available bar.</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dumbbell range ({unitLabel})</Text>
          {[
            { label: 'Minimum dumbbell weight', value: dumbbellMin, set: setDumbbellMin },
            { label: 'Maximum dumbbell weight', value: dumbbellMax, set: setDumbbellMax },
            { label: 'Dumbbell increment', value: dumbbellStep, set: setDumbbellStep },
          ].map(field => (
            <View key={field.label}>
              <Text style={styles.label}>{field.label}</Text>
              <TextInput
                accessibilityLabel={field.label}
                keyboardType="decimal-pad"
                style={styles.input}
                value={field.value}
                onChangeText={field.set}
              />
            </View>
          ))}
          {invalidDumbbells ? (
            <Text style={styles.errorText}>Enter a valid range and a positive increment.</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Machine weight increments</Text>
          <Text style={styles.label}>Default increment</Text>
          <SegmentedControl
            value={String(machineStepKg)}
            onChange={v => setMachineStepKg(Number(v) || 5)}
            options={[
              { value: '2.5', label: `Stack ${fmt(2.5)}` },
              { value: '5', label: `Stack ${fmt(5)}` },
            ]}
          />
          {machineRows.map((row, index) => (
            <View key={index} style={styles.machineRow}>
              <TextInput
                accessibilityLabel={`Machine type ${index + 1}`}
                placeholder="Machine type"
                placeholderTextColor={Colors.textMuted}
                style={[styles.input, styles.flex]}
                value={row.name}
                onChangeText={name =>
                  setMachineRows(rows =>
                    rows.map((item, i) => (i === index ? { ...item, name } : item))
                  )
                }
              />
              <TextInput
                accessibilityLabel={`Machine increment ${index + 1}`}
                placeholder={unitLabel}
                placeholderTextColor={Colors.textMuted}
                keyboardType="decimal-pad"
                style={[styles.input, styles.machineStep]}
                value={row.step}
                onChangeText={step =>
                  setMachineRows(rows =>
                    rows.map((item, i) => (i === index ? { ...item, step } : item))
                  )
                }
              />
              <Button
                label="Remove"
                size="sm"
                variant="secondary"
                accessibilityLabel={`Remove machine type ${index + 1}`}
                onPress={() => setMachineRows(rows => rows.filter((_, i) => i !== index))}
              />
            </View>
          ))}
          {invalidMachine ? (
            <Text style={styles.errorText}>
              Enter unique machine types and positive increments.
            </Text>
          ) : null}
          {machineRows.length >= MAX_MACHINE_TYPES ? (
            <Text style={styles.errorText}>
              A gym can have up to {MAX_MACHINE_TYPES} machine types.
            </Text>
          ) : (
            <Button
              label="Add machine type"
              variant="secondary"
              onPress={() =>
                setMachineRows(rows =>
                  rows.length >= MAX_MACHINE_TYPES
                    ? rows
                    : [...rows, { name: '', step: String(machineStepKg) }]
                )
              }
            />
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Barbell plate pairs available</Text>
          {PLATE_SIZES.map(sz => (
            <View key={sz} style={styles.plateRow}>
              <Text style={styles.plateLabel}>{fmtPlate(Number(sz))} pairs</Text>
              <Stepper
                value={platesPairs[sz] ?? 0}
                min={0}
                max={12}
                step={1}
                accessibilityLabel={`${fmtPlate(Number(sz))} plate pairs`}
                onChange={v => setPlatesPairs(prev => ({ ...prev, [sz]: v }))}
              />
            </View>
          ))}
        </View>

        {existing && gymProfiles.filter(g => !g.deleted).length > 1 ? (
          <Button
            variant="ghost"
            label="Delete this place"
            fullWidth
            onPress={() => setConfirmDelete(true)}
            testID="gym-delete-btn"
          />
        ) : null}
      </ScrollView>

      <ConfirmationModal
        visible={confirmDelete}
        title="Delete this place?"
        message={`"${existing?.name ?? ''}" and its plate and bar setup will be removed. Your logged workouts stay.`}
        confirmText="Delete place"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (existing) {
            if (activeGym?.id === existing.id) {
              const other = gymProfiles.find(g => !g.deleted && g.id !== existing.id);
              if (other) setActiveGymId(other.id);
            }
            deleteGymProfile(existing.id);
          }
          guard.markSaved();
          onBack();
        }}
      />

      <SafeAreaView edges={['bottom']} style={styles.footer}>
        <Button
          variant="training"
          label="Save place"
          fullWidth
          disabled={saveDisabled}
          onPress={handleSave}
        />
      </SafeAreaView>
      {guard.modal}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    paddingHorizontal: 12,
    minHeight: 44,
    paddingVertical: 10,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  plateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plateLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  machineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  customBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.errorDark,
  },
  flex: { flex: 1 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  machineStep: { width: 70 },
});
