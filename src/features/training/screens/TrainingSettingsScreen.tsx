import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Stepper } from '@/components/common/Stepper';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { formatRestClock } from '../components/RestDock';
import { useTraining } from '../hooks/useTraining';

export interface TrainingSettingsScreenProps {
  onBack: () => void;
  backLabel?: string;
  onOpenGymProfiles?: () => void;
  onOpenLicences?: () => void;
  hideHeader?: boolean;
}

export const TrainingSettingsScreen: React.FC<TrainingSettingsScreenProps> = ({
  onBack,
  onOpenGymProfiles,
  onOpenLicences,
  hideHeader = false,
  backLabel = 'Back to profile',
}) => {
  const { userGoals } = useGoals();
  const { settings, activeGym, updateSettings } = useTraining();
  const isLbs = userGoals.weightUnit === 'lbs';

  return (
    <View style={styles.container} testID="training-settings-screen">
      {!hideHeader ? (
        <SubScreenHeader title="Training settings" backLabel={backLabel} onBack={onBack} />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Default rest timers</Text>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Compound lifts</Text>
              <Text style={styles.sub}>Bench, squat, deadlift, rows (default 2:00)</Text>
            </View>
            <Stepper
              value={settings.defaultRestCompoundSec}
              min={30}
              max={600}
              step={15}
              format={formatRestClock}
              accessibilityLabel="Compound rest default"
              onChange={v => updateSettings({ defaultRestCompoundSec: v })}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Isolation lifts</Text>
              <Text style={styles.sub}>Curls, raises, triceps, calves (default 1:30)</Text>
            </View>
            <Stepper
              value={settings.defaultRestIsolationSec}
              min={15}
              max={480}
              step={15}
              format={formatRestClock}
              accessibilityLabel="Isolation rest default"
              onChange={v => updateSettings({ defaultRestIsolationSec: v })}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Live workout and alerts</Text>
          <ToggleLine
            title="Rest timer notification"
            subtitle="Fires background alert when rest finishes"
            value={settings.restNotificationEnabled}
            onValueChange={v => updateSettings({ restNotificationEnabled: v })}
          />
          <ToggleLine
            title="Vibrate at rest end"
            subtitle="Haptic cue when timer hits 0:00"
            value={settings.vibrateAtRestEnd}
            onValueChange={v => updateSettings({ vibrateAtRestEnd: v })}
          />
          <ToggleLine
            title="Keep screen awake"
            subtitle="Active only while expanded live session is open"
            value={settings.keepScreenOn}
            onValueChange={v => updateSettings({ keepScreenOn: v })}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Logging and preferences</Text>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Weekly workout goal</Text>
              <Text style={styles.sub}>Target sessions per week</Text>
            </View>
            <Stepper
              value={settings.weeklyWorkoutGoal}
              min={1}
              max={7}
              step={1}
              accessibilityLabel="Weekly workout goal"
              onChange={v => updateSettings({ weeklyWorkoutGoal: v })}
            />
          </View>

          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Weekly muscle set target</Text>
              <Text style={styles.sub}>Working sets per muscle per week (default 10)</Text>
            </View>
            <Stepper
              value={settings.muscleSetTarget ?? 10}
              min={6}
              max={20}
              step={1}
              format={v => `${v} sets`}
              accessibilityLabel="Weekly muscle set target"
              onChange={v => updateSettings({ muscleSetTarget: v })}
            />
          </View>

          <Text style={styles.fieldHeader}>Weight increment step</Text>
          {isLbs ? (
            <SegmentedControl
              value={String(settings.weightStepLb ?? 5)}
              onChange={v => updateSettings({ weightStepLb: parseFloat(v) || 5 })}
              options={[
                { value: '2.5', label: '2.5 lb' },
                { value: '5', label: '5 lb' },
                { value: '10', label: '10 lb' },
              ]}
            />
          ) : (
            <SegmentedControl
              value={String(settings.weightStepKg)}
              onChange={v => updateSettings({ weightStepKg: parseFloat(v) || 2.5 })}
              options={[
                { value: '1.25', label: '1.25 kg' },
                { value: '2.5', label: '2.5 kg' },
                { value: '5', label: '5 kg' },
              ]}
            />
          )}

          <Text style={styles.fieldHeader}>Effort scale</Text>
          <SegmentedControl
            value={settings.rpeMode}
            onChange={v => updateSettings({ rpeMode: v as 'off' | 'rpe' | 'rir' })}
            options={[
              { value: 'off', label: 'Off' },
              { value: 'rpe', label: 'RPE (6–10)' },
              { value: 'rir', label: 'RIR (0–4)' },
            ]}
          />

          <Text style={styles.fieldHeader}>Body map silhouette</Text>
          <SegmentedControl
            value={settings.bodyMapSex}
            onChange={v => updateSettings({ bodyMapSex: v as 'male' | 'female' })}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
            ]}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Calories</Text>
          <ToggleLine
            title="Add workout burn to Today's budget"
            subtitle="Adds the calories a workout burns to that day's food budget. Leave off if your activity level already counts regular training."
            value={settings.addWorkoutKcalToBudget}
            onValueChange={v => updateSettings({ addWorkoutKcalToBudget: v })}
            testID="c2-addback-switch"
          />
          <Text style={styles.sub}>
            Changes apply from today. Past days keep what they counted.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Units</Text>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Weight unit</Text>
              <Text style={styles.sub}>Change in Profile</Text>
            </View>
            <Text style={styles.valueText} testID="training-units-value">
              {isLbs ? 'lb' : 'kg'}
            </Text>
          </View>
        </View>

        {onOpenGymProfiles ? (
          <PressableScale
            onPress={onOpenGymProfiles}
            style={styles.navRow}
            accessibilityRole="button"
            accessibilityLabel={`Gym equipment profiles, active ${activeGym.name}`}
            testID="open-gyms-btn"
          >
            <View style={styles.flex1}>
              <Text style={styles.label}>Gym equipment profiles</Text>
              <Text style={styles.sub}>Active: {activeGym.name}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </PressableScale>
        ) : null}

        {onOpenLicences ? (
          <PressableScale
            onPress={onOpenLicences}
            style={styles.navRow}
            accessibilityRole="button"
            accessibilityLabel="Exercise art and licences"
          >
            <View style={styles.flex1}>
              <Text style={styles.label}>Exercise art and licences</Text>
              <Text style={styles.sub}>Workout Guide (CC BY-SA 4.0) and body map (MIT)</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </PressableScale>
        ) : null}
      </ScrollView>
    </View>
  );
};

const ToggleLine: React.FC<{
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  testID?: string;
}> = ({ title, subtitle, value, onValueChange, testID }) => (
  <View style={styles.toggleRow}>
    <View style={styles.flex1}>
      <Text style={styles.label}>{title}</Text>
      <Text style={styles.sub}>{subtitle}</Text>
    </View>
    <Switch
      accessibilityLabel={title}
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: Colors.borderSubtle, true: Colors.training }}
      thumbColor={Colors.onPrimary}
      testID={testID}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  flex1: { flex: 1 },
  valueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  rowBetween: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  sub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  fieldHeader: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  toggleRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  navRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
});
