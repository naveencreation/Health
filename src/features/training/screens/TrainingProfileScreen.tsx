import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { BottomSheet } from '@/components/common/BottomSheet';
import { CountUp, PressableScale } from '@/components/motion';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { SHORT_MONTHS, toDateString } from '@/utils/dateUtils';
import { BarcodeView } from '../components/BarcodeView';
import { NumberField, PfButton, PfGroup, PfLabel, PfPills, PfRow } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { useTraining } from '../hooks/useTraining';
import { useTrainingProfile, useUnitFmt } from '../hooks/useTrainingProfile';
import { computeTotals } from '../services/progressMath';
import { avatarInitial, yearMonths } from '../services/profileStats';
import { formatDurationMin, formatVolume } from '../services/trainingFormat';
import { gymPassStore, prefsStore } from '../services/trainingLocal';
import type { TrainingHubRoute } from '../types/training.types';

export interface TrainingProfileScreenProps {
  onBack: () => void;
  backLabel?: string;
  onOpenRoute: (route: TrainingHubRoute) => void;
}

const ACTIVITY = [
  { value: '1.2', label: 'Sedentary' },
  { value: '1.375', label: 'Light' },
  { value: '1.55', label: 'Moderate' },
  { value: '1.725', label: 'Active' },
];

/** Your Training profile: totals, gym pass, a year of workouts and the shortcuts to the extras. */
export const TrainingProfileScreen: React.FC<TrainingProfileScreenProps> = ({
  onBack,
  backLabel = 'Back',
  onOpenRoute,
}) => {
  const { userGoals } = useGoals();
  const { sessions, settings, updateSettings } = useTraining();
  const { profile, setProfile, unit } = useTrainingProfile();
  const f = useUnitFmt(unit);
  const prefs = useLocalStore(prefsStore).data;
  const passes = useLocalStore(gymPassStore).data.passes;
  const [edit, setEdit] = useState(false);

  const totals = useMemo(() => computeTotals(sessions), [sessions]);
  const year = Number(toDateString().slice(0, 4));
  const ym = useMemo(() => yearMonths(sessions, year), [sessions, year]);
  const maxMonth = Math.max(1, ...ym.counts);
  const name = userGoals.name?.trim() || 'You';

  const pills: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
    {
      icon: 'barbell-outline',
      text: `${totals.sessions} ${totals.sessions === 1 ? 'workout' : 'workouts'}`,
    },
    { icon: 'timer-outline', text: formatDurationMin(totals.seconds) },
    { icon: 'trending-up-outline', text: formatVolume(totals.volumeKg, unit) },
    { icon: 'scale-outline', text: f.fmtW(profile.weightKg) },
  ];

  return (
    <View style={styles.container} testID="training-profile-screen">
      <SubScreenHeader
        title="Training profile"
        backLabel={backLabel}
        onBack={onBack}
        right={
          <HeaderIconButton
            icon="settings-outline"
            label="Training settings"
            onPress={() => onOpenRoute('settings')}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.idRow}>
          <View style={styles.avatar} accessibilityLabel={`Avatar ${name}`}>
            <Text style={styles.avatarText}>{avatarInitial(userGoals.name)}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.sub}>{`${profile.age} years · ${f.fmtL(profile.heightCm)}`}</Text>
          </View>
          <PressableScale
            onPress={() => setEdit(true)}
            style={styles.editBtn}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            testID="edit-profile"
          >
            <Ionicons name="pencil" size={13} color={Colors.trainingDark} />
            <Text style={styles.editText}>Edit profile</Text>
          </PressableScale>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pills}
        >
          {pills.map(p => (
            <View key={p.text} style={styles.pill}>
              <Ionicons name={p.icon} size={14} color={Colors.trainingDark} />
              <Text style={styles.pillText}>{p.text}</Text>
            </View>
          ))}
        </ScrollView>

        {prefs.showGymPass ? (
          <>
            <PfLabel>GYM PASS</PfLabel>
            {passes.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pills}
              >
                {passes.map(p => (
                  <PressableScale
                    key={p.id}
                    onPress={() => onOpenRoute('gymPass')}
                    style={[styles.pass, { borderTopColor: p.color }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${p.gym} pass`}
                  >
                    <Text style={styles.passName} numberOfLines={1}>
                      {p.gym}
                    </Text>
                    {p.type !== 'Photo' ? (
                      <BarcodeView type={p.type} code={p.code} width={180} height={36} />
                    ) : (
                      <Ionicons name="image-outline" size={30} color={Colors.textSecondary} />
                    )}
                  </PressableScale>
                ))}
              </ScrollView>
            ) : (
              <PressableScale
                onPress={() => onOpenRoute('gymPass')}
                style={styles.dashed}
                accessibilityRole="button"
                accessibilityLabel="Add pass"
              >
                <Ionicons name="qr-code-outline" size={24} color={Colors.trainingDark} />
                <View style={styles.flex1}>
                  <Text style={styles.strong}>Add pass</Text>
                  <Text style={styles.sub}>
                    Keep your gym&apos;s code here and get in without the card
                  </Text>
                </View>
              </PressableScale>
            )}
          </>
        ) : null}

        <PfLabel>{`HISTORY ${ym.total ? ym.total : ''}`.trim()}</PfLabel>
        <View style={styles.year}>
          <View style={styles.yearStats}>
            <View style={styles.stat}>
              <CountUp to={ym.total} style={styles.statNum} />
              <Text style={styles.statKey}>WORKOUTS</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{formatVolume(ym.volumeKg, unit)}</Text>
              <Text style={styles.statKey}>LIFTED</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{`${ym.monthsActive}/12`}</Text>
              <Text style={styles.statKey}>MONTHS</Text>
            </View>
          </View>
          <View
            style={styles.bars}
            accessibilityRole="image"
            accessibilityLabel={`Workouts per month in ${year}`}
          >
            {ym.counts.map((c, i) => (
              <View key={i} style={styles.barCol}>
                <View
                  style={[
                    styles.bar,
                    { height: c ? 6 + Math.round((c / maxMonth) * 46) : 4 },
                    c ? styles.barOn : null,
                  ]}
                />
                <Text style={styles.barLabel}>{'JFMAMJJASOND'.charAt(i)}</Text>
              </View>
            ))}
          </View>
          {ym.bestMonth >= 0 ? (
            <Text style={styles.best}>{`Best month · ${SHORT_MONTHS[ym.bestMonth]}`}</Text>
          ) : null}
        </View>

        <PfLabel>MORE</PfLabel>
        <PfGroup>
          <PfRow
            icon="calculator-outline"
            label="Tools"
            hint="12 calculators"
            chevron
            onPress={() => onOpenRoute('tools')}
          />
          <PfRow
            icon="journal-outline"
            label="Journal"
            chevron
            onPress={() => onOpenRoute('notes')}
          />
          <PfRow
            icon="location-outline"
            label="My places"
            chevron
            onPress={() => onOpenRoute('gymProfiles')}
          />
          <PfRow
            icon="timer-outline"
            label="Timed circuits"
            chevron
            onPress={() => onOpenRoute('circuits')}
          />
          {prefs.recoveryEnabled ? (
            <PfRow
              icon="snow-outline"
              label="Recovery"
              chevron
              onPress={() => onOpenRoute('recovery')}
            />
          ) : null}
          <PfRow
            icon="settings-outline"
            label="Settings"
            chevron
            onPress={() => onOpenRoute('settings')}
          />
        </PfGroup>
      </ScrollView>

      <BottomSheet visible={edit} onClose={() => setEdit(false)} title="Your profile">
        <View style={styles.sheet}>
          <Text style={styles.sub}>Autofills the calculators. It stays on this phone.</Text>
          <PfPills
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
            ]}
            value={profile.sex}
            onChange={v => setProfile({ sex: v as 'male' | 'female' })}
          />
          <PfGroup>
            <NumberField
              label="Age"
              value={profile.age}
              min={10}
              max={90}
              step={1}
              format={v => `${v} years`}
              onChange={v => setProfile({ age: v })}
              testID="profile-age"
            />
            <NumberField
              label="Height"
              value={f.toL(profile.heightCm)}
              min={f.toL(100)}
              max={f.toL(250)}
              step={1}
              format={v => `${v} ${f.lLabel}`}
              onChange={v => setProfile({ heightCm: f.fromL(v) })}
            />
            <NumberField
              label="Weight"
              value={f.toW(profile.weightKg)}
              min={Math.round(f.toW(30))}
              max={Math.round(f.toW(250))}
              step={unit === 'lbs' ? 1 : 0.5}
              format={v => `${v} ${f.wLabel}`}
              onChange={v => setProfile({ weightKg: f.fromW(v) })}
            />
            <NumberField
              label="Weekly goal"
              value={settings.weeklyWorkoutGoal}
              min={1}
              max={7}
              step={1}
              format={v => `${v}x`}
              onChange={v => updateSettings({ weeklyWorkoutGoal: v })}
            />
          </PfGroup>
          <PfLabel>ACTIVITY</PfLabel>
          <PfPills
            options={ACTIVITY}
            value={String(profile.activity)}
            onChange={v => setProfile({ activity: Number(v) })}
          />
          <PfButton label="Done" onPress={() => setEdit(false)} style={styles.done} />
        </View>
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  flex1: { flex: 1 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.urbanist.extraBold, fontSize: 26, color: Colors.trainingDark },
  name: { fontFamily: Fonts.urbanist.extraBold, fontSize: 20, color: Colors.textPrimary },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  strong: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  editBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  editText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.trainingDark },
  pills: { gap: 8, paddingVertical: 12 },
  pill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pillText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textPrimary },
  pass: {
    width: 210,
    padding: 12,
    gap: 8,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 4,
    backgroundColor: Colors.card,
  },
  passName: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  dashed: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  year: {
    padding: 14,
    gap: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  yearStats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  statNum: { fontFamily: Fonts.urbanist.extraBold, fontSize: 20, color: Colors.textPrimary },
  statKey: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 74, gap: 4 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: '70%', borderRadius: 3, backgroundColor: Colors.trainingTrack },
  barOn: { backgroundColor: Colors.training },
  barLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 10, color: Colors.textMuted },
  best: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  sheet: { gap: 12, paddingBottom: 16 },
  done: { marginTop: 6 },
});
