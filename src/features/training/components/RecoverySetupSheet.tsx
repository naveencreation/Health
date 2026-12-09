import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import {
  DEFAULT_SETUP,
  FEEL_LABELS,
  RECOVERY_KINDS,
  RecoverySetup,
  minutesLabel,
  tempLabel,
} from '../services/recoveryMath';
import { RecoveryEntry, RecoveryKind } from '../services/trainingLocal';
import { NumberField, PfButton, PfGroup, PfInput, PfLabel, PfPills, PfRow } from './ProfileKit';

export interface RecoverySetupSheetProps {
  /** null = closed */
  kind: Exclude<RecoveryKind, 'breath'> | null;
  /** Edit an existing entry (opens on the form) */
  entry?: RecoveryEntry | null;
  tipSeen: boolean;
  fahrenheit: boolean;
  onTipSeen: () => void;
  onClose: () => void;
  onStart: (setup: RecoverySetup) => void;
  onSave: (entry: Omit<RecoveryEntry, 'id'> & { id?: string }) => void;
}

const min = (v: number) => `${v} min`;

/** Plan a session (then start the timer) or log one by hand. */
export const RecoverySetupSheet: React.FC<RecoverySetupSheetProps> = ({
  kind,
  entry,
  tipSeen,
  fahrenheit,
  onTipSeen,
  onClose,
  onStart,
  onSave,
}) => {
  const [setup, setSetup] = useState<RecoverySetup | null>(null);
  const [form, setForm] = useState(Boolean(entry));
  const [feel, setFeel] = useState(entry?.feel ?? 3);
  const [note, setNote] = useState(entry?.note ?? '');
  const [temp, setTemp] = useState<number | null>(entry?.tempC ?? null);
  const [seen, setSeen] = useState<string | null>(null);

  const key = kind ? `${kind}:${entry?.id ?? ''}` : null;
  if (key !== seen) {
    setSeen(key);
    if (kind) {
      const base = DEFAULT_SETUP[kind];
      setSetup(
        entry
          ? {
              ...base,
              heat: entry.heat ?? base.heat,
              rest: entry.rest ?? base.rest,
              cold: entry.cold ?? base.cold,
              rounds: entry.rounds ?? base.rounds,
            }
          : base
      );
      setForm(Boolean(entry));
      setFeel(entry?.feel ?? 3);
      setNote(entry?.note ?? '');
      setTemp(entry?.tempC ?? null);
    }
  }
  if (!kind || !setup)
    return (
      <BottomSheet visible={false} onClose={onClose}>
        {null}
      </BottomSheet>
    );

  const k = RECOVERY_KINDS[kind];
  const p = (patch: Partial<RecoverySetup>) => setSetup(s => (s ? { ...s, ...patch } : s));
  const tempRange =
    kind === 'sauna' ? { min: 40, max: 110, def: 80 } : { min: 0, max: 20, def: 10 };

  const rows = (isForm: boolean) => (
    <PfGroup>
      {kind === 'cold' ? (
        <NumberField
          label={isForm ? 'Time' : 'Goal'}
          value={setup.cold}
          min={0.5}
          max={isForm ? 60 : 15}
          step={0.5}
          format={minutesLabel}
          onChange={v => p({ cold: v })}
          testID="rec-cold"
        />
      ) : (
        <NumberField
          label={kind === 'contrast' ? 'Heat' : 'Minutes'}
          value={setup.heat}
          min={1}
          max={60}
          step={1}
          format={min}
          onChange={v => p({ heat: v })}
          testID="rec-heat"
        />
      )}
      {kind === 'contrast' ? (
        <NumberField
          label="Cold"
          value={setup.cold}
          min={0.5}
          max={15}
          step={0.5}
          format={minutesLabel}
          onChange={v => p({ cold: v })}
        />
      ) : null}
      {kind !== 'cold' ? (
        <NumberField
          label="Rounds"
          value={setup.rounds}
          min={1}
          max={10}
          step={1}
          onChange={v => p({ rounds: v })}
          testID="rec-rounds"
        />
      ) : null}
      {kind === 'sauna' && setup.rounds > 1 ? (
        <NumberField
          label="Rest between rounds"
          value={setup.rest}
          min={0}
          max={30}
          step={1}
          format={min}
          onChange={v => p({ rest: v })}
        />
      ) : null}
      {kind !== 'contrast' ? (
        temp == null ? (
          <PfRow
            label="Temperature"
            hint="Optional"
            value="Add"
            chevron
            onPress={() => setTemp(tempRange.def)}
          />
        ) : (
          <NumberField
            label="Temperature"
            value={temp}
            min={tempRange.min}
            max={tempRange.max}
            step={1}
            format={v => tempLabel(v, fahrenheit)}
            onChange={setTemp}
          />
        )
      ) : null}
    </PfGroup>
  );

  const save = () =>
    onSave({
      id: entry?.id,
      kind,
      date: entry?.date ?? toDateString(),
      feel,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(kind !== 'cold' ? { heat: setup.heat, rounds: setup.rounds } : {}),
      ...(kind !== 'sauna' ? { cold: setup.cold } : {}),
      ...(kind === 'sauna' && setup.rounds > 1 && setup.rest > 0 ? { rest: setup.rest } : {}),
      ...(temp != null && kind !== 'contrast' ? { tempC: temp } : {}),
    });

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={form ? `${entry ? 'Edit' : 'Log'} ${k.name.toLowerCase()}` : k.name}
    >
      <View style={styles.wrap} testID="recovery-setup">
        {!form ? (
          <>
            <Text style={styles.sub}>{k.sub}</Text>
            {!tipSeen ? (
              <View style={styles.tip}>
                <Ionicons name="shield-checkmark-outline" size={20} color={Colors.warningDark} />
                <View style={styles.flex1}>
                  <Text style={styles.tipTitle}>Before you start</Text>
                  <Text style={styles.tipText}>
                    Drink water, get out if you feel dizzy and never do intense cold alone. If you
                    have a heart or blood pressure condition, ask your doctor first.
                  </Text>
                </View>
                <PfButton
                  label="Got it"
                  variant="ghost"
                  onPress={onTipSeen}
                  style={styles.tipBtn}
                  testID="rec-tip-ok"
                />
              </View>
            ) : null}
            {rows(false)}
            <PfButton label="Start timer" onPress={() => onStart(setup)} testID="rec-start" />
            <PfButton
              label="Log without the timer"
              variant="ghost"
              onPress={() => setForm(true)}
              testID="rec-log-manual"
            />
          </>
        ) : (
          <>
            {rows(true)}
            <PfLabel>HOW DID IT FEEL?</PfLabel>
            <FeelPicker value={feel} onChange={setFeel} />
            <PfInput
              label="Note"
              placeholder="Note (optional)"
              value={note}
              onChangeText={setNote}
              maxLength={200}
            />
            <PfButton label="Save" onPress={save} testID="rec-save" />
          </>
        )}
      </View>
    </BottomSheet>
  );
};

export const FeelPicker: React.FC<{ value: number; onChange: (n: number) => void }> = ({
  value,
  onChange,
}) => (
  <PfPills
    options={FEEL_LABELS.map((l, i) => ({ value: String(i + 1), label: `${i + 1} ${l}` }))}
    value={String(value)}
    onChange={v => onChange(Number(v))}
  />
);

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingBottom: 20 },
  flex1: { flex: 1 },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 14, color: Colors.textSecondary },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    backgroundColor: Colors.warningLight,
  },
  tipTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.warningDark },
  tipText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.warningDark,
  },
  tipBtn: { minHeight: 44, paddingHorizontal: 10 },
});
