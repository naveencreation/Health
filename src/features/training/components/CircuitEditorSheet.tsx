import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { circuitTotalSec, clock } from '../services/circuitMath';
import { Circuit, CircuitStep, newLocalId } from '../services/trainingLocal';
import { ExerciseArt } from './ExerciseArt';
import { ExercisePick } from './ExercisePick';
import { NumberField, PfButton, PfGroup, PfInput } from './ProfileKit';

export interface CircuitEditorSheetProps {
  /** null = closed; an object with an empty `id` is a new circuit */
  circuit: Circuit | null;
  onClose: () => void;
  onSave: (c: Circuit) => void;
  onDelete: (id: string) => void;
}

export const blankCircuit = (): Circuit => ({
  id: '',
  name: '',
  rounds: 3,
  roundRestSec: 60,
  steps: [],
});

const secLabel = (v: number) => (v ? `${v} s` : 'No timer');

/** Name, rounds, round rest, and the ordered exercises with their own work and rest. */
export const CircuitEditorSheet: React.FC<CircuitEditorSheetProps> = ({
  circuit,
  onClose,
  onSave,
  onDelete,
}) => {
  const [draft, setDraft] = useState<Circuit | null>(circuit);
  const [seenId, setSeenId] = useState<string | null | undefined>(circuit?.id);
  const [pick, setPick] = useState(false);
  const [err, setErr] = useState(false);

  // Reset the draft whenever the sheet opens on a different circuit
  const key = circuit ? circuit.id || '__new' : null;
  if (key !== seenId) {
    setSeenId(key);
    setDraft(circuit);
    setErr(false);
  }

  const patch = (p: Partial<Circuit>) => setDraft(d => (d ? { ...d, ...p } : d));
  const setStep = (i: number, p: Partial<CircuitStep>) =>
    setDraft(d => (d ? { ...d, steps: d.steps.map((s, j) => (j === i ? { ...s, ...p } : s)) } : d));
  const move = (i: number, dir: number) =>
    setDraft(d => {
      if (!d) return d;
      const j = i + dir;
      if (j < 0 || j >= d.steps.length) return d;
      const steps = [...d.steps];
      [steps[i], steps[j]] = [steps[j], steps[i]];
      return { ...d, steps };
    });

  const save = () => {
    if (!draft) return;
    if (!draft.steps.length) return setErr(true);
    onSave({ ...draft, id: draft.id || newLocalId('ci'), name: draft.name.trim() || 'Circuit' });
  };

  return (
    <BottomSheet
      visible={Boolean(circuit)}
      onClose={onClose}
      title={draft?.id ? 'Edit circuit' : 'New circuit'}
    >
      {draft ? (
        <View style={styles.wrap} testID="circuit-editor">
          <PfInput
            label="Circuit name"
            placeholder="Name, like Core finisher"
            maxLength={60}
            value={draft.name}
            onChangeText={t => patch({ name: t })}
            testID="circuit-name"
          />
          <PfGroup>
            <NumberField
              label="Rounds"
              value={draft.rounds}
              min={1}
              max={50}
              step={1}
              onChange={v => patch({ rounds: v })}
              testID="circuit-rounds"
            />
            {draft.rounds > 1 ? (
              <NumberField
                label="Rest between rounds"
                value={draft.roundRestSec}
                min={0}
                max={600}
                step={15}
                format={secLabel}
                onChange={v => patch({ roundRestSec: v })}
              />
            ) : null}
          </PfGroup>
          {!draft.steps.length ? (
            <Text style={styles.hint}>
              Add the exercises in the order you will do them. One can go twice, like a side plank
              for each side.
            </Text>
          ) : null}
          {draft.steps.map((s, i) => (
            <View key={i} style={styles.step} testID={`circuit-step-${i}`}>
              <View style={styles.stepHead}>
                <ExerciseArt slug={undefined} size={40} name={s.name} />
                <Text style={styles.stepName} numberOfLines={2}>
                  {s.name}
                </Text>
                <IconBtn
                  icon="chevron-up"
                  label={`Move ${s.name} up`}
                  disabled={i === 0}
                  onPress={() => move(i, -1)}
                />
                <IconBtn
                  icon="chevron-down"
                  label={`Move ${s.name} down`}
                  disabled={i === draft.steps.length - 1}
                  onPress={() => move(i, 1)}
                />
                <IconBtn
                  icon="copy-outline"
                  label={`Duplicate ${s.name}`}
                  onPress={() =>
                    setDraft(d =>
                      d
                        ? {
                            ...d,
                            steps: [...d.steps.slice(0, i + 1), { ...s }, ...d.steps.slice(i + 1)],
                          }
                        : d
                    )
                  }
                />
                <IconBtn
                  icon="close"
                  label={`Remove ${s.name}`}
                  onPress={() =>
                    setDraft(d => (d ? { ...d, steps: d.steps.filter((_, j) => j !== i) } : d))
                  }
                />
              </View>
              <NumberField
                label="Work"
                value={s.workSec}
                min={5}
                max={600}
                step={5}
                format={v => `${v} s`}
                onChange={v => setStep(i, { workSec: v })}
              />
              {i < draft.steps.length - 1 ? (
                <NumberField
                  label="Rest"
                  value={s.restSec}
                  min={0}
                  max={600}
                  step={5}
                  format={v => `${v} s`}
                  onChange={v => setStep(i, { restSec: v })}
                />
              ) : null}
            </View>
          ))}
          <PfButton
            label="Add exercise"
            icon="add"
            variant="ghost"
            onPress={() => setPick(true)}
            testID="circuit-add-exercise"
          />
          {err ? <Text style={styles.err}>Add at least one exercise</Text> : null}
          <Text
            style={styles.total}
          >{`${draft.steps.length} exercises · ${draft.rounds} rounds · ${clock(circuitTotalSec(draft))}`}</Text>
          <PfButton label="Save" onPress={save} testID="circuit-save" />
          {draft.id ? (
            <PfButton
              label="Delete"
              variant="danger"
              onPress={() => onDelete(draft.id)}
              testID="circuit-delete"
            />
          ) : null}
          <ExercisePick
            visible={pick}
            onClose={() => setPick(false)}
            onPick={ex => {
              setPick(false);
              setErr(false);
              setDraft(d => {
                if (!d) return d;
                const prev = d.steps[d.steps.length - 1];
                return {
                  ...d,
                  steps: [
                    ...d.steps,
                    {
                      exerciseId: ex.id,
                      name: ex.name,
                      workSec: prev?.workSec ?? 40,
                      restSec: prev?.restSec ?? 15,
                    },
                  ],
                };
              });
            }}
          />
        </View>
      ) : null}
    </BottomSheet>
  );
};

const IconBtn: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}> = ({ icon, label, onPress, disabled }) => (
  <PressableScale
    onPress={onPress}
    disabled={disabled}
    style={[styles.icon, disabled && styles.off]}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: Boolean(disabled) }}
  >
    <Ionicons name={icon} size={18} color={Colors.textSecondary} />
  </PressableScale>
);

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingBottom: 20 },
  hint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  step: {
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 10, paddingTop: 6 },
  stepName: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingLeft: 6,
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  total: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  err: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.error },
});
