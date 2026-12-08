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
import { pad2, shiftDateClamped, toDateString } from '@/utils/dateUtils';
import { defaultBackdatedTime } from '../services/backdate';
import { formatTime12h } from '@/utils/format';
import { formatSessionDate } from '../services/trainingFormat';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { resolveScheduledProgramDay, resolveTomorrowProgramDay } from '../services/schedule';
import { Routine } from '../types/training.types';

export interface StartWorkoutSheetProps {
  visible: boolean;
  onClose: () => void;
  onManageRoutines?: () => void;
  onPickByMuscle?: () => void;
  /** Opens with the past-workout panel on this local day (YYYY-MM-DD). */
  presetPastDate?: string;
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

export const StartWorkoutSheet: React.FC<StartWorkoutSheetProps> = ({
  visible,
  onClose,
  onManageRoutines,
  onPickByMuscle,
  presetPastDate,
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
      title="Start workout"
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
            <Text style={styles.activeGymLabel}>Active gym</Text>
            <PressableScale
              onPress={() => setGymPickerOpen(v => !v)}
              style={styles.activeGymPill}
              accessibilityRole="button"
              accessibilityLabel={`Active gym ${activeGym.name}. Change gym`}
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

        {scheduledDay ? (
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
            <View style={styles.planBadge}>
              <Text style={styles.planBadgeText}>Today’s plan</Text>
            </View>
            <Text style={styles.planTitle}>{scheduledDay.label}</Text>
            <Text style={styles.planMeta}>{scheduledDay.exercises.length} exercises queued</Text>
          </PressableScale>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My routines</Text>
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
            No saved routines yet. Start an empty workout or build one.
          </Text>
        ) : (
          <View style={styles.routineList}>
            {activeRoutines.slice(0, 4).map(r => (
              <PressableScale
                key={r.id}
                onPress={() => {
                  onClose();
                  start({ kind: 'routine', routine: r });
                }}
                style={styles.routineRow}
                accessibilityRole="button"
                accessibilityLabel={`Start ${r.name}`}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.routineName}>{r.name}</Text>
                  <Text style={styles.routineMeta}>{r.exercises.length} exercises</Text>
                </View>
                <Ionicons name="play-circle" size={24} color={Colors.training} />
              </PressableScale>
            ))}
          </View>
        )}

        <View style={styles.actionsStack}>
          <Button
            variant="training"
            label="Start empty workout"
            onPress={() => {
              onClose();
              start({ kind: 'empty' });
            }}
          />
          {onPickByMuscle ? (
            <Button
              variant="trainingTint"
              icon="body-outline"
              label="Pick by muscle"
              onPress={() => {
                onClose();
                onPickByMuscle();
              }}
              testID="pick-by-muscle-btn"
            />
          ) : null}
          <Button
            variant="secondary"
            label={backdateMode ? 'Hide past date options' : 'Log a past workout'}
            onPress={() => setBackdateMode(v => !v)}
          />
        </View>

        {backdateMode ? (
          <View
            style={styles.backdateCard}
            onLayout={() => scrollRef.current?.scrollToEnd({ animated: true })}
            testID="backdate-panel"
          >
            <Text style={styles.backdateLabel}>Date and start time</Text>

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
                {activeRoutines.slice(0, 3).map(r => {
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
  planCard: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    padding: 14,
    marginBottom: 14,
  },
  planBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.training,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 6,
  },
  planBadgeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.onPrimary,
  },
  planTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  planMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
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
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: ControlRadii.card,
    minHeight: 48,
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
