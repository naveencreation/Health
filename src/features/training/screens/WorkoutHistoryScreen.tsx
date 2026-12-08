import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { WeightUnit } from '@/utils/units';
import { MonthCalendar } from '../components/MonthCalendar';
import { useTraining } from '../hooks/useTraining';
import { useOptionalStartWorkout } from '../hooks/useStartWorkout';
import { groupSessionsByWeek } from '../services/historyGrouping';
import { formatDurationMin, formatSessionDate, formatVolume } from '../services/trainingFormat';
import { WorkoutSession } from '../types/training.types';

export interface WorkoutHistoryScreenProps {
  onBack: () => void;
  onSelectSession: (sessionId: string) => void;
  hideHeader?: boolean;
  backLabel?: string;
}

export const WorkoutHistoryScreen: React.FC<WorkoutHistoryScreenProps> = ({
  onBack,
  onSelectSession,
  hideHeader = false,
  backLabel = 'Back to training',
}) => {
  const { userGoals } = useGoals();
  const { sessions } = useTraining();
  const { start } = useOptionalStartWorkout();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const activeSessions = useMemo(() => sessions.filter(s => !s.deleted), [sessions]);

  const filtered = useMemo(
    () => (selectedDate ? activeSessions.filter(s => s.date === selectedDate) : activeSessions),
    [activeSessions, selectedDate]
  );
  const sections = useMemo(() => groupSessionsByWeek(filtered, new Date(nowMs)), [filtered, nowMs]);

  const renderRow = (s: WorkoutSession) => {
    const meta = `${formatSessionDate(s.date)} · ${formatDurationMin(s.durationSec)} · ${formatVolume(
      s.totalVolumeKg,
      weightUnit
    )}`;
    return (
      <PressableScale
        key={s.id}
        onPress={() => onSelectSession(s.id)}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`${s.name}, ${meta}${
          s.prCount > 0 ? `, ${s.prCount} personal ${s.prCount === 1 ? 'record' : 'records'}` : ''
        }${s.backdated ? ', backdated' : ''}`}
        testID={`history-item-${s.id}`}
      >
        <View style={styles.flex1}>
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {s.name}
          </Text>
        </View>
        {s.backdated ? <Text style={styles.tag}>Backdated</Text> : null}
        {s.prCount > 0 ? (
          <View style={styles.prBadge}>
            <Ionicons name="trophy" size={16} color={Colors.warningDark} />
            <Text style={styles.prText}>{s.prCount}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
      </PressableScale>
    );
  };

  const empty = (
    <EmptyState
      icon="calendar-outline"
      title={selectedDate ? 'No workouts on this day' : 'No workouts yet'}
      body={
        selectedDate
          ? 'Pick another highlighted day, or show every workout.'
          : 'Finish a workout and it will show up here with your totals.'
      }
      actions={
        selectedDate
          ? [
              {
                label: 'Show all workouts',
                variant: 'secondary',
                onPress: () => setSelectedDate(null),
              },
            ]
          : [{ label: 'Start a workout', onPress: () => start({ kind: 'empty' }) }]
      }
      testID="history-empty"
    />
  );

  return (
    <View style={styles.container} testID="workout-history-screen">
      {!hideHeader ? (
        <SubScreenHeader title="Workout history" backLabel={backLabel} onBack={onBack} />
      ) : null}

      <SectionList
        sections={sections}
        keyExtractor={s => s.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <MonthCalendar
              sessions={activeSessions}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
            {selectedDate ? (
              <View style={styles.filterHeader}>
                <Text style={styles.sectionTitle}>
                  Workouts on {formatSessionDate(selectedDate)}
                </Text>
                <PressableScale
                  onPress={() => setSelectedDate(null)}
                  style={styles.clearBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Show all workouts"
                >
                  <Text style={styles.clearText}>Show all</Text>
                </PressableScale>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={empty}
        renderSectionHeader={({ section }) => (
          <View style={styles.weekHeader} accessibilityRole="header">
            <Text style={styles.weekTitle}>{section.title}</Text>
            <Text style={styles.weekTotals}>
              {section.workouts} {section.workouts === 1 ? 'workout' : 'workouts'} ·{' '}
              {formatVolume(section.volumeKg, weightUnit)}
            </Text>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.rowWrap,
              index === 0 && styles.rowWrapFirst,
              index === section.data.length - 1 && styles.rowWrapLast,
            ]}
          >
            {index > 0 ? <View style={styles.divider} /> : null}
            {renderRow(item)}
          </View>
        )}
        SectionSeparatorComponent={() => <View style={styles.sectionGap} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  headerStack: { gap: 12, marginBottom: 6 },
  flex1: { flex: 1 },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  clearBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  clearText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.training },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 14,
    paddingBottom: 8,
  },
  weekTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  weekTotals: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  sectionGap: { height: 2 },
  rowWrap: {
    backgroundColor: Colors.card,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Colors.border,
  },
  rowWrapFirst: {
    borderTopWidth: 1,
    borderTopLeftRadius: ControlRadii.card,
    borderTopRightRadius: ControlRadii.card,
    borderCurve: 'continuous',
  },
  rowWrapLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: ControlRadii.card,
    borderBottomRightRadius: ControlRadii.card,
    borderCurve: 'continuous',
  },
  divider: { height: 1, backgroundColor: Colors.border, marginHorizontal: 14 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowPressed: { backgroundColor: Colors.surfaceInset },
  meta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  name: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary, marginTop: 1 },
  tag: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: Colors.textMuted },
  prBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: ControlRadii.pill,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  prText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
});
