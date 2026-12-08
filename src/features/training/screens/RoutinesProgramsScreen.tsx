import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { EmptyState } from '@/components/common/EmptyState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { ProgramCard } from '../components/ProgramCard';
import { RoutineCard } from '../components/RoutineCard';
import { useTraining } from '../hooks/useTraining';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { Routine, TrainingProgram } from '../types/training.types';

const WEEKDAY_ROWS = [
  { idx: 1, short: 'Mon' },
  { idx: 2, short: 'Tue' },
  { idx: 3, short: 'Wed' },
  { idx: 4, short: 'Thu' },
  { idx: 5, short: 'Fri' },
  { idx: 6, short: 'Sat' },
  { idx: 0, short: 'Sun' },
];

const createRoutineCopy = (r: Routine): Routine => ({
  ...r,
  id: `rtn_${Date.now().toString(36)}`,
  name: `${r.name} (Copy)`.slice(0, 150),
  archived: false,
  lastDoneAt: undefined,
  updatedAt: new Date().toISOString(),
});

export interface RoutinesProgramsScreenProps {
  backLabel?: string;
  onBack: () => void;
  onCreateRoutine: () => void;
  onEditRoutine: (routineId: string) => void;
  onOpenProgram: (program: TrainingProgram) => void;
  hideHeader?: boolean;
  initialTab?: 'routines' | 'programs';
}

export const RoutinesProgramsScreen: React.FC<RoutinesProgramsScreenProps> = ({
  backLabel = 'Back',
  onBack,
  onCreateRoutine,
  onEditRoutine,
  onOpenProgram,
  hideHeader = false,
  initialTab = 'routines',
}) => {
  const {
    routines,
    programs,
    activeProgram,
    customExercises,
    saveRoutine,
    deleteRoutine,
    activateProgram,
  } = useTraining();
  const { start } = useStartWorkout();

  const [tab, setTab] = useState<'routines' | 'programs'>(initialTab);
  const [showArchived, setShowArchived] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    kind: 'archive' | 'delete';
    routine: Routine;
  } | null>(null);
  const [weekdayDraft, setWeekdayDraft] = useState<Record<string, string>>({});

  const activeRoutines = useMemo(() => routines.filter(r => !r.deleted && !r.archived), [routines]);

  const visibleRoutines = useMemo(
    () => routines.filter(r => !r.deleted && (showArchived ? true : !r.archived)),
    [routines, showArchived]
  );
  const hasArchived = useMemo(() => routines.some(r => !r.deleted && r.archived), [routines]);

  const assignedCount = useMemo(
    () => Object.values(activeProgram?.routineWeekdays ?? {}).filter(Boolean).length,
    [activeProgram?.routineWeekdays]
  );

  const openScheduleModal = () => {
    setWeekdayDraft({ ...(activeProgram?.routineWeekdays ?? {}) });
    setScheduleOpen(true);
  };

  const handleSaveSchedule = () => {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(weekdayDraft)) {
      if (v && activeRoutines.some(r => r.id === v)) {
        cleaned[k] = v;
      }
    }
    const assignedDays = Object.keys(cleaned)
      .map(Number)
      .filter(n => !isNaN(n))
      .sort((a, b) => a - b);

    if (activeProgram) {
      activateProgram?.({
        ...activeProgram,
        routineWeekdays: assignedDays.length > 0 ? cleaned : undefined,
      });
    } else if (assignedDays.length > 0) {
      activateProgram?.({
        programId: 'custom_weekdays',
        scheduleKind: 'weekdays',
        weekdays: assignedDays,
        routineWeekdays: cleaned,
        rotationIndex: 0,
        weekNumber: 1,
        startedAt: new Date().toISOString(),
      });
    }
    setScheduleOpen(false);
  };

  const toggleArchive = (r: Routine) => {
    saveRoutine({ ...r, archived: !r.archived });
  };

  const activeTemplate = useMemo(
    () => (activeProgram ? (programs.find(p => p.id === activeProgram.programId) ?? null) : null),
    [activeProgram, programs]
  );

  const handleDuplicate = (r: Routine) => {
    saveRoutine(createRoutineCopy(r));
  };

  return (
    <View style={styles.container}>
      {!hideHeader ? (
        <SubScreenHeader title="Routines & programs" onBack={onBack} backLabel={backLabel} />
      ) : null}

      {activeProgram ? (
        <PressableScale
          onPress={() => {
            if (activeTemplate) {
              onOpenProgram(activeTemplate);
            } else {
              openScheduleModal();
            }
          }}
          style={[styles.activeBanner, hideHeader && { marginTop: 12 }]}
          accessibilityRole="button"
          testID="active-program-banner"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.activeBannerEyebrow}>Active program</Text>
            <Text style={styles.activeBannerTitle}>
              {activeTemplate?.name ?? 'Custom weekday split'} · Week {activeProgram.weekNumber}
            </Text>
            <Text style={styles.activeBannerSub}>
              {activeProgram.scheduleKind === 'weekdays'
                ? `${activeProgram.weekdays.length} scheduled day${activeProgram.weekdays.length === 1 ? '' : 's'} / week`
                : `Rotation · Next day #${(activeProgram.rotationIndex % Math.max(1, activeTemplate?.days.length ?? 1)) + 1}`}
            </Text>
          </View>
          <Text style={styles.activeBannerAction}>{activeTemplate ? 'Details' : 'Edit'}</Text>
        </PressableScale>
      ) : null}

      <View style={[styles.segmentWrap, !activeProgram && hideHeader && { paddingTop: 10 }]}>
        <SegmentedControl
          value={tab}
          onChange={val => setTab(val as 'routines' | 'programs')}
          options={[
            { value: 'routines', label: 'My routines' },
            { value: 'programs', label: 'Programs (6)' },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {tab === 'routines' ? (
          <>
            <View style={styles.actionRow}>
              <View style={{ flex: 1 }}>
                <Button
                  variant="training"
                  icon="add"
                  label="New routine"
                  onPress={onCreateRoutine}
                  testID="new-routine-btn"
                />
              </View>
              {hasArchived ? (
                <PressableScale
                  onPress={() => setShowArchived(v => !v)}
                  style={styles.archiveToggle}
                  accessibilityRole="button"
                >
                  <Text style={styles.archiveToggleText}>
                    {showArchived ? 'Hide archived' : 'Show archived'}
                  </Text>
                </PressableScale>
              ) : null}
            </View>

            {activeRoutines.length > 0 ? (
              <Button
                variant="trainingTint"
                icon="calendar-outline"
                label={
                  assignedCount > 0
                    ? `Weekly schedule (${assignedCount} day${assignedCount === 1 ? '' : 's'})`
                    : 'Assign routines to weekdays'
                }
                onPress={openScheduleModal}
                testID="weekly-schedule-btn"
              />
            ) : null}

            {visibleRoutines.length === 0 ? (
              <EmptyState
                icon="list-outline"
                title="No custom routines yet"
                body="Create a custom split or activate one of our 6 built-in training programs."
                actions={[
                  {
                    label: 'Browse programs',
                    variant: 'secondary',
                    onPress: () => setTab('programs'),
                  },
                ]}
              />
            ) : (
              <View style={styles.list}>
                {visibleRoutines.map(r => (
                  <RoutineCard
                    key={r.id}
                    routine={r}
                    customExercises={customExercises}
                    onStart={() => start({ kind: 'routine', routine: r })}
                    onEdit={() => onEditRoutine(r.id)}
                    onDuplicate={() => handleDuplicate(r)}
                    onToggleArchive={() =>
                      // Restoring is harmless; archiving hides the routine, so it asks first
                      r.archived
                        ? toggleArchive(r)
                        : setPendingAction({ kind: 'archive', routine: r })
                    }
                    onDelete={() => setPendingAction({ kind: 'delete', routine: r })}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={styles.list}>
            {programs.map(prog => (
              <ProgramCard
                key={prog.id}
                program={prog}
                isActive={activeProgram?.programId === prog.id}
                onPress={() => onOpenProgram(prog)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmationModal
        visible={pendingAction !== null}
        title={pendingAction?.kind === 'delete' ? 'Delete routine?' : 'Archive routine?'}
        message={
          pendingAction?.kind === 'delete'
            ? `${pendingAction.routine.name} will be removed. Past workouts stay in your history.`
            : `${pendingAction?.routine.name ?? 'This routine'} moves to Archived. You can restore it later.`
        }
        confirmText={pendingAction?.kind === 'delete' ? 'Delete' : 'Archive'}
        confirmStyle={pendingAction?.kind === 'delete' ? 'destructive' : 'primary'}
        iconName={pendingAction?.kind === 'delete' ? 'trash-outline' : 'archive-outline'}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (pendingAction?.kind === 'delete') deleteRoutine(pendingAction.routine.id);
          else if (pendingAction) toggleArchive(pendingAction.routine);
          setPendingAction(null);
        }}
      />

      {scheduleOpen ? (
        <BottomSheet
          visible
          onClose={() => setScheduleOpen(false)}
          title="Weekly routine schedule"
          testID="weekly-schedule-sheet"
        >
          <View style={styles.scheduleList}>
            {WEEKDAY_ROWS.map(day => {
              const selectedRoutineId = weekdayDraft[String(day.idx)] ?? '';
              return (
                <View key={day.idx} style={styles.scheduleDayCard}>
                  <Text style={styles.scheduleDayLabel}>{day.short}</Text>
                  <View style={styles.scheduleChipRow}>
                    <Chip
                      label="Rest"
                      tone="training"
                      selected={!selectedRoutineId}
                      onPress={() =>
                        setWeekdayDraft(prev => {
                          const next = { ...prev };
                          delete next[String(day.idx)];
                          return next;
                        })
                      }
                      testID={`schedule-day-${day.idx}-rest`}
                    />
                    {activeRoutines.map(r => (
                      <Chip
                        key={r.id}
                        label={r.name}
                        tone="training"
                        selected={selectedRoutineId === r.id}
                        onPress={() =>
                          setWeekdayDraft(prev => ({
                            ...prev,
                            [String(day.idx)]: r.id,
                          }))
                        }
                        testID={`schedule-day-${day.idx}-${r.id}`}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
            <Button
              variant="training"
              label="Save weekday schedule"
              onPress={handleSaveSchedule}
              testID="save-weekly-schedule-btn"
            />
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  segmentWrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  activeBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  activeBannerEyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.training,
    letterSpacing: 0.4,
  },
  activeBannerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  activeBannerSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  activeBannerAction: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.trainingDark,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  archiveToggle: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  archiveToggleText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  list: {
    gap: 10,
  },
  scheduleList: {
    gap: 10,
    paddingBottom: 8,
  },
  scheduleDayCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: ControlRadii.card,
    padding: 10,
    gap: 8,
  },
  scheduleDayLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  scheduleChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
