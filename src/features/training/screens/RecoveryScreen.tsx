import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { BottomSheet } from '@/components/common/BottomSheet';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { PressableScale, ProgressFill } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { BreathingSheet } from '../components/BreathingSheet';
import { NumberField, PfButton, PfEmpty, PfGroup, PfLabel, PfRow } from '../components/ProfileKit';
import { RecoveryPlayer } from '../components/RecoveryPlayer';
import { RecoverySetupSheet } from '../components/RecoverySetupSheet';
import { useLocalStore } from '../hooks/useLocalStore';
import { shortDate } from '../services/journal';
import {
  RECOVERY_KINDS,
  RecoverySetup,
  entryDetail,
  minutesLabel,
  recoveryWeek,
} from '../services/recoveryMath';
import { RecoveryEntry, RecoveryKind, newLocalId, recoveryStore } from '../services/trainingLocal';

export interface RecoveryScreenProps {
  onBack: () => void;
  backLabel?: string;
}

type SetupKind = Exclude<RecoveryKind, 'breath'>;

/** Sauna, cold, contrast and breathing, kept apart from lifting: never touches streaks or volume. */
export const RecoveryScreen: React.FC<RecoveryScreenProps> = ({ onBack, backLabel = 'Back' }) => {
  const { userGoals } = useGoals();
  const { data, update } = useLocalStore(recoveryStore);
  const fahrenheit = userGoals.weightUnit === 'lbs';
  const today = toDateString();
  const week = recoveryWeek(data.log, today);
  const todayIdx = (new Date().getDay() + 6) % 7;
  const maxDay = Math.max(10, ...week.days);

  const [setupKind, setSetupKind] = useState<SetupKind | null>(null);
  const [editing, setEditing] = useState<RecoveryEntry | null>(null);
  const [running, setRunning] = useState<RecoverySetup | null>(null);
  const [breath, setBreath] = useState(false);
  const [goalFor, setGoalFor] = useState<'heat' | 'cold' | null>(null);
  const [delId, setDelId] = useState<string | null>(null);

  const addEntry = (e: RecoveryEntry) =>
    update(cur => ({ ...cur, log: [e, ...cur.log.filter(x => x.id !== e.id)] }));
  const setFeel = (id: string, feel: number) =>
    update(cur => ({ ...cur, log: cur.log.map(e => (e.id === id ? { ...e, feel } : e)) }));

  const latest = [...data.log]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 30);
  const extras = [
    week.breath ? `Breathing: ${Math.round(week.breath)} min` : null,
    week.longestColdMin ? `Longest cold: ${minutesLabel(week.longestColdMin)}` : null,
  ].filter(Boolean);

  const goal = (
    kind: 'heat' | 'cold',
    label: string,
    value: number,
    target: number,
    color: string
  ) => (
    <PressableScale
      onPress={() => setGoalFor(kind)}
      style={styles.goal}
      accessibilityRole="button"
      accessibilityLabel={`${label} goal, ${Math.round(value)} of ${target} minutes`}
      testID={`goal-${kind}`}
    >
      <Text style={styles.goalLabel}>{label}</Text>
      <Text style={styles.goalValue}>
        {Math.round(value)}
        <Text style={styles.goalUnit}> min</Text>
      </Text>
      <ProgressFill
        progress={target > 0 ? Math.min(1, value / target) : 0}
        height={6}
        color={color}
      />
      <Text style={styles.goalSub}>{`of ${target} min this week`}</Text>
    </PressableScale>
  );

  return (
    <View style={styles.container} testID="recovery-screen">
      <SubScreenHeader
        title="Recovery"
        backLabel={backLabel}
        onBack={onBack}
        right={
          <View style={styles.beta}>
            <Text style={styles.betaText}>BETA</Text>
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.week}>
          <View style={styles.goals}>
            {goal('heat', 'HEAT', week.heat, data.goalHeat, Colors.primary)}
            {goal('cold', 'COLD', week.cold, data.goalCold, Colors.water)}
          </View>
          <View style={styles.wbars}>
            {week.days.map((m, i) => (
              <View key={i} style={styles.wcol}>
                <View
                  style={[
                    styles.wbar,
                    { height: m ? 6 + Math.round((m / maxDay) * 40) : 3 },
                    m ? styles.wbarOn : null,
                    i === todayIdx && styles.wbarToday,
                  ]}
                />
                <Text style={styles.wlabel}>{'MTWTFSS'.charAt(i)}</Text>
              </View>
            ))}
          </View>
          {extras.length ? <Text style={styles.extras}>{extras.join(' · ')}</Text> : null}
        </View>

        <PfLabel>LOG</PfLabel>
        <View style={styles.kinds}>
          {(Object.keys(RECOVERY_KINDS) as RecoveryKind[]).map(k => {
            const x = RECOVERY_KINDS[k];
            return (
              <PressableScale
                key={k}
                onPress={() => (k === 'breath' ? setBreath(true) : setSetupKind(k))}
                size="large"
                style={styles.kind}
                accessibilityRole="button"
                accessibilityLabel={`${x.name}, ${x.sub}`}
                testID={`kind-${k}`}
              >
                <View style={[styles.kindIcon, x.tone === 'cold' && styles.kindCold]}>
                  <Ionicons
                    name={x.icon}
                    size={22}
                    color={x.tone === 'cold' ? Colors.water : Colors.trainingDark}
                  />
                </View>
                <Text style={styles.kindName}>{x.name}</Text>
                <Text style={styles.kindSub}>{x.sub}</Text>
              </PressableScale>
            );
          })}
        </View>

        <PfLabel>LATEST</PfLabel>
        {latest.length ? (
          <PfGroup>
            {latest.map(e => (
              <PfRow
                key={e.id}
                icon={RECOVERY_KINDS[e.kind].icon}
                label={RECOVERY_KINDS[e.kind].name}
                hint={entryDetail(e, fahrenheit)}
                value={shortDate(e.date)}
                onPress={() =>
                  e.kind === 'breath'
                    ? setBreath(true)
                    : (setEditing(e), setSetupKind(e.kind as SetupKind))
                }
                right={
                  <PressableScale
                    onPress={() => setDelId(e.id)}
                    style={styles.del}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${RECOVERY_KINDS[e.kind].name} entry`}
                    testID={`del-${e.id}`}
                  >
                    <Ionicons name="trash-outline" size={16} color={Colors.textSecondary} />
                  </PressableScale>
                }
              />
            ))}
          </PfGroup>
        ) : (
          <PfEmpty
            icon="snow-outline"
            title="Nothing yet"
            body="Log a sauna, a cold plunge or a few minutes of breathing: it stays apart from your workouts."
          />
        )}
      </ScrollView>

      <RecoverySetupSheet
        kind={setupKind}
        entry={editing}
        tipSeen={data.tipSeen}
        fahrenheit={fahrenheit}
        onTipSeen={() => update(cur => ({ ...cur, tipSeen: true }))}
        onClose={() => {
          setSetupKind(null);
          setEditing(null);
        }}
        onStart={s => {
          setSetupKind(null);
          setEditing(null);
          setRunning(s);
        }}
        onSave={e => {
          addEntry({ ...e, id: e.id ?? newLocalId('rc') } as RecoveryEntry);
          setSetupKind(null);
          setEditing(null);
        }}
      />

      {running ? (
        <RecoveryPlayer
          setup={running}
          onClose={() => setRunning(null)}
          onSaved={addEntry}
          onFeel={setFeel}
        />
      ) : null}
      <BreathingSheet
        visible={breath}
        onClose={() => setBreath(false)}
        onSaved={addEntry}
        onFeel={setFeel}
      />

      <BottomSheet
        visible={Boolean(goalFor)}
        onClose={() => setGoalFor(null)}
        title={`${goalFor === 'heat' ? 'Heat' : 'Cold'} goal`}
      >
        {goalFor ? (
          <View style={styles.sheet}>
            <NumberField
              label="Minutes a week"
              value={goalFor === 'heat' ? data.goalHeat : data.goalCold}
              min={0}
              max={600}
              step={5}
              format={v => `${v} min`}
              onChange={v =>
                update(cur =>
                  goalFor === 'heat' ? { ...cur, goalHeat: v } : { ...cur, goalCold: v }
                )
              }
              testID="goal-field"
            />
            <PfButton label="Done" onPress={() => setGoalFor(null)} />
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationModal
        visible={Boolean(delId)}
        title="Delete this entry?"
        message="It was only on this phone, so it cannot be restored."
        confirmText="Delete"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setDelId(null)}
        onConfirm={() => {
          const id = delId;
          setDelId(null);
          if (id) update(cur => ({ ...cur, log: cur.log.filter(e => e.id !== id) }));
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  beta: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.trainingLight,
  },
  betaText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.trainingDark },
  week: {
    padding: 14,
    gap: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  goals: { flexDirection: 'row', gap: 12 },
  goal: { flex: 1, minHeight: 44, gap: 4 },
  goalLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  goalValue: { fontFamily: Fonts.urbanist.extraBold, fontSize: 24, color: Colors.textPrimary },
  goalUnit: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  goalSub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: Colors.textSecondary },
  wbars: { flexDirection: 'row', alignItems: 'flex-end', height: 66, gap: 6 },
  wcol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  wbar: { width: '60%', borderRadius: 3, backgroundColor: Colors.trainingTrack },
  wbarOn: { backgroundColor: Colors.training },
  wbarToday: { borderWidth: 1, borderColor: Colors.trainingDark },
  wlabel: { fontFamily: Fonts.urbanist.medium, fontSize: 10, color: Colors.textMuted },
  extras: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textSecondary },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kind: {
    width: '48%',
    flexGrow: 1,
    padding: 14,
    gap: 4,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  kindIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  kindCold: { backgroundColor: Colors.waterLight },
  kindName: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  kindSub: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  del: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: { gap: 12, paddingBottom: 16 },
});
