import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, RulerPicker, StaggerIn } from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useProgressData } from '../hooks/useProgressData';
import {
  allMeasureDefs,
  cmToDisplay,
  displayToCm,
  formatReading,
  latestReading,
  lengthUnitFor,
  unitOf,
} from '../services/measurementFormat';
import { diffDays } from '../services/progressMath';
import {
  addCustomMeasure,
  deleteReading,
  MeasurementDef,
  removeCustomMeasure,
  saveReading,
  setPrefs,
} from '../services/progressStore';
import { roundTo } from '../services/bodyweightStats';
import { formatSessionDate } from '../services/trainingFormat';
import { ConfirmSheet } from '../components/sheets/ConfirmSheet';
import { ChipRow, Hint, ProgressCard, Sparkline, kit } from '../components/progress/ProgressKit';

const REMIND = [
  { value: '0', label: 'Never' },
  { value: '7', label: '7' },
  { value: '14', label: '14' },
  { value: '30', label: '30' },
];

/** Neck to calf, plus anything custom. Values live on the phone only. */
export const MeasurementsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { store, todayKey, heightUnit } = useProgressData();
  const u = lengthUnitFor(heightUnit);
  const defs = allMeasureDefs(store.measurements);
  const [open, setOpen] = useState<MeasurementDef | null>(null);
  const [draft, setDraft] = useState(0);
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<'length' | 'other'>('length');
  const [newUnit, setNewUnit] = useState('');
  const [rmKey, setRmKey] = useState<string | null>(null);

  const total = Object.values(store.measurements.readings).reduce((n, l) => n + l.length, 0);
  const lastDate = Object.values(store.measurements.readings)
    .flat()
    .map(r => r.date)
    .sort()
    .pop();
  const remind = store.prefs.measureRemindDays;
  const left = remind && lastDate ? remind - diffDays(todayKey, lastDate) : null;

  const openDef = (def: MeasurementDef) => {
    const last = latestReading(store.measurements, def.key);
    setDraft(def.kind === 'length' ? cmToDisplay(last?.value ?? 30, u) : (last?.value ?? 0));
    setNote('');
    setOpen(def);
  };
  const save = () => {
    if (!open) return;
    saveReading(
      store.uid,
      open.key,
      todayKey,
      open.kind === 'length' ? displayToCm(draft, u) : draft,
      note.trim() || undefined
    );
    setOpen(null);
  };
  const lenMin = u === 'in' ? 2 : 5;
  const lenMax = u === 'in' ? 80 : 200;
  const history = open ? [...(store.measurements.readings[open.key] ?? [])].reverse() : [];

  return (
    <View style={kit.screen} testID="measurements-screen">
      <SubScreenHeader
        title="Measurements"
        subtitle={total ? `${total} readings` : 'Nothing logged'}
        backLabel="Back to progress"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={{ gap: 12 }}>
          <Hint>
            Neck to calf: watch your body change, not just the bar. Saved on this phone only.
          </Hint>
          <ProgressCard>
            <Text style={kit.rowTitle}>Remind me to measure (days)</Text>
            <ChipRow
              options={REMIND}
              value={String(remind)}
              onChange={v => setPrefs(store.uid, { measureRemindDays: Number(v) })}
            />
            {left !== null ? (
              <Text style={[kit.rowSub, left <= 0 && { color: Colors.trainingDark }]}>
                {left < 0 ? 'Time to measure' : left === 0 ? 'Today' : `In ${left} days`}
              </Text>
            ) : null}
          </ProgressCard>
          {defs.map(def => {
            const list = store.measurements.readings[def.key] ?? [];
            const last = list[list.length - 1];
            const prev = list[list.length - 2];
            const delta =
              last && prev
                ? roundTo(
                    def.kind === 'length'
                      ? cmToDisplay(last.value, u) - cmToDisplay(prev.value, u)
                      : last.value - prev.value,
                    1
                  )
                : 0;
            return (
              <ProgressCard
                key={def.key}
                onPress={() => openDef(def)}
                accessibilityLabel={`${def.label}, ${last ? formatReading(def, last.value, u) : 'not logged yet'}`}
              >
                <View style={kit.rowBtn}>
                  <View style={{ flex: 1 }}>
                    <Text style={kit.rowTitle}>{def.label}</Text>
                    <Text style={kit.rowSub}>
                      {last ? formatReading(def, last.value, u) : 'Not logged yet'}
                      {delta ? `  ${delta > 0 ? '+' : ''}${delta}` : ''}
                    </Text>
                  </View>
                  <Sparkline
                    values={list.map(r => r.value)}
                    width={64}
                    height={28}
                    color={Colors.weight}
                  />
                </View>
              </ProgressCard>
            );
          })}
          <Button
            label="New measurement"
            icon="add"
            onPress={() => {
              setNewName('');
              setNewKind('length');
              setNewUnit('');
              setCreating(true);
            }}
            fullWidth
            testID="measurements-new"
          />
        </StaggerIn>
      </ScrollView>

      <BottomSheet
        visible={open !== null}
        onClose={() => setOpen(null)}
        title={open?.label ?? ''}
        testID="measurement-sheet"
      >
        {open ? (
          <View style={{ gap: 12 }}>
            <RulerPicker
              min={open.kind === 'length' ? lenMin : 0}
              max={open.kind === 'length' ? lenMax : Math.max(100, Math.ceil(draft) + 50)}
              step={open.kind === 'length' ? 0.5 : 1}
              value={Math.max(
                open.kind === 'length' ? lenMin : 0,
                Math.min(
                  open.kind === 'length' ? lenMax : Math.max(100, Math.ceil(draft) + 50),
                  draft
                )
              )}
              onChange={setDraft}
              unit={unitOf(open, u)}
              format={n => String(roundTo(n, 1))}
              accentColor={Colors.weight}
              accessibilityLabel={`${open.label} in ${unitOf(open, u) || 'units'}`}
            />
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder="Note (optional)"
              placeholderTextColor={Colors.textMuted}
              maxLength={80}
              accessibilityLabel="Note"
            />
            <Button label="Save" onPress={save} fullWidth />
            {history.length ? (
              <View>
                <Text style={kit.sectionTitle}>History</Text>
                {history.map(h => (
                  <View key={h.id} style={kit.listRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={kit.rowTitle}>{formatReading(open, h.value, u)}</Text>
                      <Text style={kit.rowSub}>
                        {formatSessionDate(h.date)}
                        {h.note ? ` · ${h.note}` : ''}
                      </Text>
                    </View>
                    <PressableScale
                      onPress={() => deleteReading(store.uid, open.key, h.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete reading ${formatSessionDate(h.date)}`}
                      style={kit.iconBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.textSecondary} />
                    </PressableScale>
                  </View>
                ))}
              </View>
            ) : null}
            {open.custom ? (
              <Button
                variant="danger"
                label="Delete this measurement"
                onPress={() => {
                  setRmKey(open.key);
                  setOpen(null);
                }}
                fullWidth
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={creating}
        onClose={() => setCreating(false)}
        title="New measurement"
        testID="measurement-new-sheet"
      >
        <Hint>Anything you want to follow: wrist, resting pulse, body water.</Hint>
        <TextInput
          style={styles.input}
          value={newName}
          onChangeText={setNewName}
          placeholder="Wrist, resting pulse..."
          placeholderTextColor={Colors.textMuted}
          maxLength={40}
          accessibilityLabel="Name"
        />
        <ChipRow
          options={[
            { value: 'length', label: 'Length' },
            { value: 'other', label: 'Other' },
          ]}
          value={newKind}
          onChange={v => setNewKind(v as 'length' | 'other')}
        />
        {newKind === 'other' ? (
          <TextInput
            style={styles.input}
            value={newUnit}
            onChangeText={setNewUnit}
            placeholder="Unit: mm, bpm, kg..."
            placeholderTextColor={Colors.textMuted}
            maxLength={8}
            accessibilityLabel="Unit"
          />
        ) : null}
        <Button
          label="Save"
          disabled={!newName.trim()}
          onPress={() => {
            const key = addCustomMeasure(store.uid, newName, newKind, newUnit);
            setCreating(false);
            const def: MeasurementDef = {
              key,
              label: newName.trim(),
              kind: newKind,
              custom: true,
              unit: newKind === 'other' ? newUnit.trim() : undefined,
            };
            openDef(def);
          }}
          fullWidth
        />
      </BottomSheet>

      <ConfirmSheet
        visible={rmKey !== null}
        title="Delete this measurement?"
        body="Every value you logged for it goes too."
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onCancel={() => setRmKey(null)}
        onConfirm={() => {
          if (rmKey) removeCustomMeasure(store.uid, rmKey);
          setRmKey(null);
        }}
        testID="measurement-delete-sheet"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInset,
    paddingHorizontal: 12,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
});
