import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { pad2, parseDateString, shiftDateClamped, toDateString } from '@/utils/dateUtils';
import { defaultBackdatedTime } from '../services/backdate';
import { formatTime12h } from '@/utils/format';
import { formatSessionDate } from '../services/trainingFormat';
import { formatLongDate, relativeDayLabel } from '../services/sessionBuilder';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { resolveScheduledProgramDay, resolveTomorrowProgramDay } from '../services/schedule';
import { Routine } from '../types/training.types';

export interface StartWorkoutSheetProps {
  visible: boolean;
  onClose: () => void;
  onManageRoutines?: () => void;
  /** "Choose a focus": the body-map step of the Train flow. */
  onPickByMuscle?: () => void;
  /** "Pick exercises": the build-a-session step of the Train flow. */
  onPickExercises?: () => void;
  /** Opens with the past-workout panel on this local day (YYYY-MM-DD). */
  presetPastDate?: string;
  /** Highlights the suggested start (the Overview "Train again" opens the sheet this way). */
  suggestion?: { kind: 'todayPlan' } | { kind: 'routine'; routineId: string };
}

const TIME_PRESETS = ['07:00', '12:30', '18:00', '20:00'];

export { resolveScheduledProgramDay, resolveTomorrowProgramDay };

/** "6:00 PM" for an "HH:mm" value. */
function formatClock(timeStr: string): string {
  const [h, m] = timeStr.split(':').map(Number);
  return formatTime12h(
    new Date(2000, 0, 1, Number.isFinite(h) ? h : 18, Number.isFinite(m) ? m : 0)
  );
}

function stepTime(timeStr: string, deltaMinutes: number): string {
  const [hRaw, mRaw] = timeStr.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 17;
  const m = Number.isFinite(mRaw) ? mRaw : 30;
  const total = (((h * 60 + m + deltaMinutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

const OptionRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub: string;
  onPress: () => void;
  testID?: string;
}> = ({ icon, title, sub, onPress, testID }) => (
  <PressableScale
    onPress={onPress}
    style={styles.optionRow}
    accessibilityRole="button"
    accessibilityLabel={`${title}. ${sub}`}
    testID={testID}
  >
    <View style={styles.optionIcon}>
      <Ionicons name={icon} size={20} color={Colors.trainingDark} />
    </View>
    <View style={styles.flex1}>
      <Text style={styles.optionTitle}>{title}</Text>
      <Text style={styles.optionSub}>{sub}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
  </PressableScale>
);

export const StartWorkoutSheet: React.FC<StartWorkoutSheetProps> = ({
  visible,
  onClose,
  onManageRoutines,
  onPickByMuscle,
  onPickExercises,
  presetPastDate,
  suggestion,
}) => {
  const {
    programs,
    activeProgram,
    routines,
    gymProfiles = [],
    activeGym,
    setActiveGymId,
  } = useTraining();
  const { draft, expand } = useTrainingSession();
  const { start } = useStartWorkout();

  const todayStr = toDateString();
  const yesterdayStr = useMemo(() => shiftDateClamped(todayStr, -1, todayStr), [todayStr]);
  const [backdateMode, setBackdateMode] = useState(false);
  const [gymPickerOpen, setGymPickerOpen] = useState(false);
  const [pastDate, setPastDate] = useState(todayStr);
  const [pastTime, setPastTime] = useState(() => defaultBackdatedTime());
  const scrollRef = useRef<ScrollView>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [selectedPastRoutineId, setSelectedPastRoutineId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setPastDate(presetPastDate ?? toDateString());
      setBackdateMode(Boolean(presetPastDate));
    }
  }, [visible, presetPastDate]);

  const visibleGyms = useMemo(() => gymProfiles.filter(g => !g.deleted), [gymProfiles]);

  const scheduledDay = useMemo(
    () => resolveScheduledProgramDay(programs, activeProgram, todayStr, routines),
    [activeProgram, programs, routines, todayStr]
  );

  const activeRoutines = useMemo(() => routines.filter(r => !r.archived && !r.deleted), [routines]);

  const selectedPastRoutine: Routine | null = useMemo(
    () => activeRoutines.find(r => r.id === selectedPastRoutineId) ?? null,
    [activeRoutines, selectedPastRoutineId]
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={backdateMode ? 'Log a workout' : 'Start workout'}
      scrollable={false}
      testID="start-workout-sheet"
    >
      <ScrollView
        ref={scrollRef}
        style={{ maxHeight: windowHeight * 0.7 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {activeGym ? (
          <View style={styles.activeGymBar}>
            <Text style={styles.activeGymLabel}>Place</Text>
            <PressableScale
              onPress={() => setGymPickerOpen(v => !v)}
              style={styles.activeGymPill}
              accessibilityRole="button"
              accessibilityLabel={`Place: ${activeGym.name}. Change place`}
              testID="start-active-gym-btn"
            >
              <Ionicons name="location-outline" size={16} color={Colors.trainingDark} />
              <Text style={styles.activeGymText}>{activeGym.name}</Text>
              <Ionicons
                name={gymPickerOpen ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.trainingDark}
              />
            </PressableScale>
          </View>
        ) : null}

        {gymPickerOpen && visibleGyms.length > 0 ? (
          <View style={styles.gymChipRow}>
            {visibleGyms.map(g => (
              <Chip
                key={g.id}
                label={g.name}
                hitTarget
                tone="training"
                selected={g.id === activeGym?.id}
                onPress={() => {
                  setActiveGymId(g.id);
                  setGymPickerOpen(false);
                }}
              />
            ))}
          </View>
        ) : null}

        {draft ? (
          <View style={styles.activeWarning}>
            <Text style={styles.activeWarnTitle}>Workout in progress: {draft.name}</Text>
            <Button
              variant="training"
              label="Resume active workout"
              onPress={() => {
                onClose();
                expand();
              }}
            />
          </View>
        ) : null}

        <Text style={styles.dateLine} testID="start-date-line">
          {formatLongDate(backdateMode ? parseDateString(pastDate) : new Date())}
        </Text>

        {backdateMode ? (
          <Text style={styles.logHint}>No timer, just fill in what you did.</Text>
        ) : null}

        {!backdateMode && scheduledDay ? (
          <PressableScale
            onPress={() => {
              onClose();
              start({ kind: 'todayPlan', day: scheduledDay });
            }}
            style={styles.planCard}
            accessibilityRole="button"
            accessibilityLabel={`Start today's plan, ${scheduledDay.label}`}
            testID="start-todays-plan"
          >
            <View style={styles.flex1}>
              <Text style={styles.planEyebrow}>
                {suggestion?.kind === 'todayPlan'
                  ? 'SUGGESTED · TODAY’S ROUTINE'
                  : 'TODAY’S ROUTINE'}
              </Text>
              <Text style={styles.planTitle}>{scheduledDay.label}</Text>
              <Text style={styles.planMeta}>{scheduledDay.exercises.length} exercises queued</Text>
            </View>
            <View style={styles.planPlay}>
              <Ionicons name="play" size={18} color={Colors.onPrimary} />
            </View>
          </PressableScale>
        ) : null}

        {!backdateMode ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionEyebrow}>YOUR ROUTINES</Text>
              {onManageRoutines ? (
                <PressableScale
                  onPress={() => {
                    onClose();
                    onManageRoutines();
                  }}
                  style={styles.sectionLinkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Manage routines"
                >
                  <Text style={styles.sectionLink}>Manage</Text>
                </PressableScale>
              ) : null}
            </View>

            {activeRoutines.length === 0 ? (
              <Text style={styles.emptyHint}>
                No saved routines yet. Start an empty workout
                {onManageRoutines ? (
                  <>
                    {' or '}
                    <Text
                      style={styles.sectionLink}
                      accessibilityRole="link"
                      onPress={() => {
                        onClose();
                        onManageRoutines();
                      }}
                      testID="start-build-routine-link"
                    >
                      build a routine
                    </Text>
                  </>
                ) : null}
                .
              </Text>
            ) : (
              <View style={styles.routineList}>
                {activeRoutines.map(r => {
                  const last = r.lastDoneAt ? relativeDayLabel(r.lastDoneAt) : '';
                  const suggested = suggestion?.kind === 'routine' && suggestion.routineId === r.id;
                  return (
                    <PressableScale
                      key={r.id}
                      onPress={() => {
                        onClose();
                        start({ kind: 'routine', routine: r });
                      }}
                      style={[styles.routineRow, suggested && styles.routineRowSuggested]}
                      accessibilityRole="button"
                      accessibilityLabel={`Start ${r.name}`}
                    >
                      <View style={styles.flex1}>
                        <Text style={styles.routineName}>{r.name}</Text>
                        <Text style={styles.routineMeta}>
                          {suggested ? 'Suggested · ' : ''}
                          {r.exercises.length} exercises{last ? ` · ${last}` : ''}
                        </Text>
                      </View>
                      <Ionicons name="play-outline" size={20} color={Colors.textMuted} />
                    </PressableScale>
                  );
                })}
              </View>
            )}
          </>
        ) : null}

        {!backdateMode ? (
          <Text style={[styles.sectionEyebrow, styles.fromLabel]}>OR START FROM</Text>
        ) : null}
        <View style={styles.actionsStack}>
          {!backdateMode && onPickExercises ? (
            <OptionRow
              icon="add-circle-outline"
              title="Pick exercises"
              sub="Build the session one exercise at a time"
              onPress={() => {
                onClose();
                onPickExercises();
              }}
              testID="pick-exercises-btn"
            />
          ) : null}
          {!backdateMode && onPickByMuscle ? (
            <OptionRow
              icon="body-outline"
              title="Choose a focus"
              sub="Tap the muscles you want to train"
              onPress={() => {
                onClose();
                onPickByMuscle();
              }}
              testID="pick-by-muscle-btn"
            />
          ) : null}
          {!backdateMode ? (
            <OptionRow
              icon="flash-outline"
              title="Empty workout"
              sub="Start the clock and add exercises as you go"
              onPress={() => {
                onClose();
                start({ kind: 'empty' });
              }}
              testID="start-empty-btn"
            />
          ) : null}
        </View>
        <PressableScale
          onPress={() => setBackdateMode(v => !v)}
          style={styles.pastLink}
          accessibilityRole="button"
          accessibilityLabel={backdateMode ? 'Back to starting now' : 'Log a past workout'}
          testID="log-past-toggle"
        >
          <Text style={styles.sectionLink}>
            {backdateMode ? 'Back to starting now' : 'Log a past workout'}
          </Text>
        </PressableScale>

        {backdateMode ? (
          <View
            style={styles.backdateCard}
            onLayout={() => scrollRef.current?.scrollToEnd({ animated: true })}
            testID="backdate-panel"
          >
            <Text style={styles.backdateLabel}>When was it?</Text>

            <View style={styles.pickerSection}>
              <View style={styles.quickPresetsRow}>
                <Chip
                  label="Today"
                  tone="training"
                  hitTarget
                  selected={pastDate === todayStr}
                  onPress={() => setPastDate(todayStr)}
                  testID="backdate-today"
                />
                <Chip
                  label="Yesterday"
                  tone="training"
                  hitTarget
                  selected={pastDate === yesterdayStr}
                  onPress={() => setPastDate(yesterdayStr)}
                  testID="backdate-yesterday"
                />
              </View>
              <View style={styles.stepperBar}>
                <PressableScale
                  onPress={() => setPastDate(d => shiftDateClamped(d, -1, todayStr))}
                  style={styles.stepperBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Previous day"
                  testID="backdate-prev-day"
                >
                  <Ionicons name="chevron-back" size={20} color={Colors.training} />
                </PressableScale>
                <Text style={styles.pickerReadout} testID="backdate-date-display">
                  {formatSessionDate(pastDate)}
                </Text>
                <PressableScale
                  onPress={() => setPastDate(d => shiftDateClamped(d, 1, todayStr))}
                  disabled={pastDate >= todayStr}
                  style={[styles.stepperBtn, pastDate >= todayStr && styles.stepperBtnDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Next day"
                  testID="backdate-next-day"
                >
                  <Ionicons name="chevron-forward" size={20} color={Colors.training} />
                </PressableScale>
              </View>
            </View>

            <View style={styles.pickerSection}>
              <View style={styles.quickPresetsRow}>
                {TIME_PRESETS.map(preset => (
                  <Chip
                    key={preset}
                    label={formatClock(preset)}
                    tone="training"
                    hitTarget
                    selected={pastTime === preset}
                    onPress={() => setPastTime(preset)}
                    testID={`backdate-preset-${preset}`}
                  />
                ))}
              </View>
              <View style={styles.stepperBar}>
                <View style={styles.timeMiniRow}>
                  <PressableScale
                    onPress={() => setPastTime(t => stepTime(t, -60))}
                    style={styles.stepperBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Decrease hour"
                    testID="backdate-hour-minus"
                  >
                    <Text style={styles.stepperBtnText}>−1h</Text>
                  </PressableScale>
                  <PressableScale
                    onPress={() => setPastTime(t => stepTime(t, -15))}
                    style={styles.stepperBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Decrease 15 minutes"
                    testID="backdate-min-minus"
                  >
                    <Text style={styles.stepperBtnText}>−15m</Text>
                  </PressableScale>
                </View>
                <Text style={styles.pickerReadout} testID="backdate-time-display">
                  {formatClock(pastTime)}
                </Text>
                <View style={styles.timeMiniRow}>
                  <PressableScale
                    onPress={() => setPastTime(t => stepTime(t, 15))}
                    style={styles.stepperBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Increase 15 minutes"
                    testID="backdate-min-plus"
                  >
                    <Text style={styles.stepperBtnText}>+15m</Text>
                  </PressableScale>
                  <PressableScale
                    onPress={() => setPastTime(t => stepTime(t, 60))}
                    style={styles.stepperBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Increase hour"
                    testID="backdate-hour-plus"
                  >
                    <Text style={styles.stepperBtnText}>+1h</Text>
                  </PressableScale>
                </View>
              </View>
            </View>
            {activeRoutines.length > 0 ? (
              <View style={styles.pastRoutineChips}>
                {activeRoutines.map(r => {
                  const picked = r.id === selectedPastRoutineId;
                  return (
                    <PressableScale
                      key={r.id}
                      onPress={() => setSelectedPastRoutineId(picked ? null : r.id)}
                      style={[styles.smallChip, picked && styles.smallChipActive]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: picked }}
                      accessibilityLabel={r.name}
                    >
                      <Text style={[styles.smallChipText, picked && styles.smallChipTextActive]}>
                        {r.name}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            ) : null}
            <Button
              variant="training"
              label="Log past session"
              onPress={() => {
                onClose();
                start({
                  kind: 'backdated',
                  dateStr: pastDate,
                  timeStr: pastTime,
                  routine: selectedPastRoutine,
                });
              }}
            />
          </View>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  activeWarning: {
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    padding: 12,
    gap: 8,
    marginBottom: 14,
  },
  activeWarnTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  flex1: { flex: 1 },
  dateLine: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: -4,
    marginBottom: 12,
  },
  logHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 14,
    marginBottom: 14,
  },
  planEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.trainingDark,
  },
  planTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  planMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  planPlay: {
    width: 44,
    height: 44,
    borderRadius: 22,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.training,
  },
  sectionEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.textSecondary,
  },
  pastLink: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  fromLabel: { marginTop: 14, marginBottom: 8 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.trainingLight,
  },
  optionTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  optionSub: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLinkBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  sectionLink: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  emptyHint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 12,
  },
  routineList: {
    gap: 8,
    marginBottom: 14,
  },
  routineRowSuggested: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.training,
  },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderCurve: 'continuous',
    borderRadius: ControlRadii.card,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  routineName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  routineMeta: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  actionsStack: {
    gap: 10,
  },
  backdateCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  backdateLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  pickerSection: {
    gap: 8,
  },
  quickPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: ControlRadii.card,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  timeMiniRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepperBtn: {
    minWidth: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stepperBtnDisabled: {
    opacity: 0.35,
  },
  stepperBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.training,
  },
  pickerReadout: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pastRoutineChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  smallChip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.surfaceContainer,
  },
  smallChipActive: {
    backgroundColor: Colors.training,
  },
  smallChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  smallChipTextActive: {
    color: Colors.onPrimary,
  },
  activeGymBar: {
    marginBottom: 12,
    gap: 6,
  },
  activeGymLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  gymChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  activeGymPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.surfaceContainer,
  },
  activeGymText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
});
