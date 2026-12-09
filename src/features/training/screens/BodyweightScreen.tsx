import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, RulerPicker, StaggerIn } from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { displayToKg, kgToDisplay } from '@/utils/units';
import { useProgressData } from '../hooks/useProgressData';
import {
  BW_RANGES,
  BwAim,
  BwRange,
  computePace,
  goalGap,
  inRange,
  roundTo,
  weeklyAverages,
} from '../services/bodyweightStats';
import { setPrefs } from '../services/progressStore';
import { formatSessionDate } from '../services/trainingFormat';
import { ConfirmSheet } from '../components/sheets/ConfirmSheet';
import { TrainingBarChart } from '../components/TrainingBarChart';
import {
  BigNumber,
  ChipRow,
  Hint,
  ProgressCard,
  Sparkline,
  kit,
} from '../components/progress/ProgressKit';

export interface BodyweightScreenProps {
  onBack: () => void;
  onOpenTrend: () => void;
}

const AIMS: { value: BwAim; label: string; hint: string }[] = [
  { value: 'lose', label: 'Lose', hint: '0.5 to 1% of your weight a week' },
  { value: 'hold', label: 'Hold', hint: 'Within 0.25% a week' },
  { value: 'gain', label: 'Gain', hint: '0.25 to 0.5% a week' },
  { value: 'auto', label: 'Automatic', hint: 'From your weight goal' },
];
const PACE_TONE: Record<string, string> = {
  good: Colors.success,
  warn: Colors.warning,
  bad: Colors.danger,
  muted: Colors.textSecondary,
};

/** Bodyweight: reads and writes the app's own weight log (no second store). */
export const BodyweightScreen: React.FC<BodyweightScreenProps> = ({ onBack, onOpenTrend }) => {
  const d = useProgressData();
  const { weighIns, todayKey, unit, unitLabel, store } = d;
  const [range, setRange] = useState<BwRange>('90D');
  const [sheet, setSheet] = useState<null | 'log' | 'goal' | 'aim'>(null);
  const [draft, setDraft] = useState(0);
  const [note, setNote] = useState('');
  const [toDelete, setToDelete] = useState<{ id: string; date: string } | null>(null);

  const last = weighIns[weighIns.length - 1];
  const list = useMemo(() => inRange(weighIns, range, todayKey), [weighIns, range, todayKey]);
  const change = list.length > 1 ? list[list.length - 1].kg - list[0].kg : 0;
  const goalKg = d.goalWeightKg;
  const gap = last && goalKg ? goalGap(last.kg, goalKg) : null;
  const pace = useMemo(
    () => computePace(weighIns, todayKey, goalKg, store.prefs.bwAim),
    [weighIns, todayKey, goalKg, store.prefs.bwAim]
  );
  const weekly = useMemo(() => weeklyAverages(weighIns, todayKey, 8), [weighIns, todayKey]);
  const weeklyVals = weekly.filter(w => w.kg !== null).map(w => w.kg as number);
  const floor = weeklyVals.length ? Math.min(...weeklyVals) - 1 : 0;
  const disp = (kg: number) => kgToDisplay(kg, unit);
  const rows = d.weightRows.slice(0, 30);

  const openLog = () => {
    setDraft(disp(last?.kg ?? d.goalWeightKg ?? 70));
    setNote('');
    setSheet('log');
  };
  const save = () => {
    d.logWeight(displayToKg(draft, unit), todayKey, note.trim() || undefined);
    setSheet(null);
  };
  const lo = Math.max(unit === 'lbs' ? 66 : 30, Math.floor(draft) - 15);
  const hi = Math.min(unit === 'lbs' ? 440 : 200, Math.ceil(draft) + 15);

  return (
    <View style={kit.screen} testID="bodyweight-screen">
      <SubScreenHeader
        title="Bodyweight"
        subtitle={last ? formatSessionDate(last.date) : 'Track your weight over time'}
        backLabel="Back to progress"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={styles.stack}>
          <View>
            <BigNumber
              value={last ? String(disp(last.kg)) : '-'}
              unit={last ? unitLabel : undefined}
              color={Colors.weight}
              size={36}
            />
            <Hint>
              {list.length > 1
                ? `${change > 0 ? '+' : ''}${roundTo(disp(change), 1)} ${unitLabel} in this period`
                : 'No change to show yet'}
            </Hint>
          </View>
          <ChipRow
            options={BW_RANGES.map(r => ({ value: r, label: r }))}
            value={range}
            onChange={v => setRange(v as BwRange)}
          />
          <ProgressCard
            onPress={onOpenTrend}
            accessibilityLabel="Open weight trend"
            testID="bodyweight-chart"
          >
            <Sparkline
              values={list.map(x => x.kg)}
              width={300}
              height={90}
              color={Colors.weight}
              accessibilityLabel="Weight over this period"
            />
          </ProgressCard>

          <ProgressCard
            onPress={() => setSheet('goal')}
            accessibilityLabel="Goal weight"
            testID="bodyweight-goal"
          >
            <View style={kit.rowBtn}>
              <View style={[kit.iconBox, { backgroundColor: Colors.weightLight }]}>
                <Ionicons name="flag-outline" size={20} color={Colors.weight} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>Goal weight</Text>
                <Text style={kit.rowSub}>
                  {!gap
                    ? 'Log a weigh-in to compare'
                    : gap.kind === 'reached'
                      ? 'Goal reached'
                      : `${roundTo(disp(gap.kg), 1)} ${unitLabel} to ${gap.kind}`}
                </Text>
              </View>
              <Text style={kit.listValue}>{goalKg ? `${disp(goalKg)} ${unitLabel}` : '-'}</Text>
            </View>
          </ProgressCard>

          <ProgressCard
            onPress={() => setSheet('aim')}
            accessibilityLabel="Pace, set what you aim for"
            testID="bodyweight-pace"
          >
            <Text style={kit.sectionTitle}>Pace</Text>
            {pace ? (
              <>
                <View style={kit.bigRow}>
                  <BigNumber
                    value={`${pace.perWeekKg > 0 ? '+' : ''}${roundTo(disp(pace.perWeekKg), 2)}`}
                    unit={`${unitLabel}/wk`}
                    size={22}
                  />
                  <Text style={[kit.rowTitle, { color: PACE_TONE[pace.tone] }]}>{pace.text}</Text>
                </View>
                <Hint>
                  Trend of your weigh-ins from the last 3 weeks, so one salty dinner can not fool
                  it.
                </Hint>
              </>
            ) : (
              <Hint>Weigh in a few times over a week to see your pace</Hint>
            )}
          </ProgressCard>

          <Text style={kit.sectionTitle}>Weekly average</Text>
          <ProgressCard>
            <TrainingBarChart
              data={weekly.map(w => ({
                key: w.date,
                label: formatSessionDate(w.date).split(' ').slice(1, 3).join(' '),
                value: w.kg === null ? 0 : w.kg - floor,
              }))}
              height={120}
              formatValue={v => (v > 0 ? String(roundTo(disp(v + floor), 1)) : '')}
              accessibilityLabel="Weekly average weight, last 8 weeks"
            />
          </ProgressCard>

          <Text style={kit.sectionTitle}>History</Text>
          <ProgressCard>
            {rows.length ? (
              rows.map(r => (
                <View key={`${r.date}-${r.id}`} style={kit.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={kit.rowTitle}>{formatSessionDate(r.date)}</Text>
                    {r.note ? (
                      <Text style={kit.rowSub} numberOfLines={1}>
                        {r.note}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={kit.listValue}>
                    {disp(r.weightKg)} {unitLabel}
                  </Text>
                  <PressableScale
                    onPress={() => setToDelete({ id: r.id, date: r.date })}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete entry ${formatSessionDate(r.date)}`}
                    style={kit.iconBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color={Colors.textSecondary} />
                  </PressableScale>
                </View>
              ))
            ) : (
              <Hint>Nothing logged yet.</Hint>
            )}
          </ProgressCard>
          <Button
            label="Log bodyweight"
            icon="add"
            onPress={openLog}
            fullWidth
            testID="bodyweight-log"
          />
        </StaggerIn>
      </ScrollView>

      <BottomSheet
        visible={sheet === 'log'}
        onClose={() => setSheet(null)}
        title="Log bodyweight"
        testID="bodyweight-log-sheet"
      >
        <View style={{ gap: 12 }}>
          <RulerPicker
            min={lo}
            max={hi}
            step={0.1}
            value={Math.min(hi, Math.max(lo, draft))}
            onChange={v => setDraft(roundTo(v, 1))}
            unit={unitLabel}
            format={n => n.toFixed(1)}
            accentColor={Colors.weight}
            accessibilityLabel={`Weight in ${unitLabel}`}
            testID="bodyweight-ruler"
          />
          <View style={styles.stepRow}>
            <PressableScale
              onPress={() => setDraft(v => roundTo(v - 0.1, 1))}
              accessibilityRole="button"
              accessibilityLabel="Lighter by 0.1"
              style={styles.stepBtn}
            >
              <Ionicons name="remove" size={20} color={Colors.textPrimary} />
            </PressableScale>
            <PressableScale
              onPress={() => setDraft(v => roundTo(v + 0.1, 1))}
              accessibilityRole="button"
              accessibilityLabel="Heavier by 0.1"
              style={styles.stepBtn}
            >
              <Ionicons name="add" size={20} color={Colors.textPrimary} />
            </PressableScale>
          </View>
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder="Add a note: how you feel (optional)"
            placeholderTextColor={Colors.textMuted}
            maxLength={120}
            accessibilityLabel="Note"
          />
          <Button label="Save" onPress={save} fullWidth testID="bodyweight-save" />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'goal'}
        onClose={() => setSheet(null)}
        title="Goal weight"
        testID="bodyweight-goal-sheet"
      >
        <Hint>The pace card and the progress line use it.</Hint>
        <View style={styles.goalRow}>
          <PressableScale
            onPress={() =>
              goalKg &&
              d.updateGoals({
                targetWeightKg: Math.max(30, roundTo(goalKg - displayToKg(0.5, unit), 1)),
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Lower goal"
            style={styles.stepBtn}
          >
            <Ionicons name="remove" size={22} color={Colors.textPrimary} />
          </PressableScale>
          <BigNumber value={goalKg ? String(disp(goalKg)) : '-'} unit={unitLabel} size={32} />
          <PressableScale
            onPress={() =>
              goalKg &&
              d.updateGoals({
                targetWeightKg: Math.min(250, roundTo(goalKg + displayToKg(0.5, unit), 1)),
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Raise goal"
            style={styles.stepBtn}
          >
            <Ionicons name="add" size={22} color={Colors.textPrimary} />
          </PressableScale>
        </View>
        <Button label="Done" onPress={() => setSheet(null)} fullWidth />
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'aim'}
        onClose={() => setSheet(null)}
        title="What are you aiming for?"
        testID="bodyweight-aim-sheet"
      >
        <Hint>The card tells you if your weekly rate fits it.</Hint>
        {AIMS.map(a => (
          <PressableScale
            key={a.value}
            onPress={() => {
              setPrefs(store.uid, { bwAim: a.value });
              setSheet(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: store.prefs.bwAim === a.value }}
            accessibilityLabel={`${a.label}. ${a.hint}`}
            style={kit.rowBtn}
          >
            <View style={{ flex: 1 }}>
              <Text style={kit.rowTitle}>{a.label}</Text>
              <Text style={kit.rowSub}>{a.hint}</Text>
            </View>
            {store.prefs.bwAim === a.value ? (
              <Ionicons name="checkmark" size={20} color={Colors.training} />
            ) : null}
          </PressableScale>
        ))}
      </BottomSheet>

      <ConfirmSheet
        visible={toDelete !== null}
        title="Delete this entry?"
        body="It is removed from your weight history everywhere in the app."
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) d.deleteWeightEntry(toDelete.id, toDelete.date);
          setToDelete(null);
        }}
        testID="bodyweight-delete-sheet"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  stepRow: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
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
