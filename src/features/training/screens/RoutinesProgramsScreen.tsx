import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, StaggerIn } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { SheetRow } from '../components/sheets/SheetRow';
import { ProgramCard } from '../components/ProgramCard';
import { sortProgramsForPlace } from '../data/programTemplates';
import { RoutineCard } from '../components/RoutineCard';
import { useTraining } from '../hooks/useTraining';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { Routine, TrainingProgram } from '../types/training.types';

const WEEKDAY_ROWS = [
  { idx: 1, short: 'Mon', full: 'Monday' },
  { idx: 2, short: 'Tue', full: 'Tuesday' },
  { idx: 3, short: 'Wed', full: 'Wednesday' },
  { idx: 4, short: 'Thu', full: 'Thursday' },
  { idx: 5, short: 'Fri', full: 'Friday' },
  { idx: 6, short: 'Sat', full: 'Saturday' },
  { idx: 0, short: 'Sun', full: 'Sunday' },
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
    activeGym,
    customExercises,
    saveRoutine,
    deleteRoutine,
    activateProgram,
  } = useTraining();
  const { start } = useStartWorkout();
  const sortedPrograms = useMemo(
    () => (activeGym ? sortProgramsForPlace(programs, activeGym.equipment) : programs),
    [activeGym, programs]
  );

  const [mode, setMode] = useState<'fixed' | 'rotation'>(
    activeProgram?.scheduleKind === 'rotation' ? 'rotation' : 'fixed'
  );
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(initialTab === 'programs');
  const [dayEditing, setDayEditing] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    kind: 'archive' | 'delete';
    routine: Routine;
  } | null>(null);

  const activeRoutines = useMemo(() => routines.filter(r => !r.deleted && !r.archived), [routines]);
  const archivedRoutines = useMemo(
    () => routines.filter(r => !r.deleted && r.archived),
    [routines]
  );

  const activeTemplate = useMemo(
    () => (activeProgram ? (programs.find(p => p.id === activeProgram.programId) ?? null) : null),
    [activeProgram, programs]
  );

  /** Writes one weekday's routine (null = rest day) into the active plan, as before. */
  const assignDay = (dayIdx: number, routineId: string | null) => {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(activeProgram?.routineWeekdays ?? {})) {
      if (v && activeRoutines.some(r => r.id === v)) cleaned[k] = v;
    }
    if (routineId) cleaned[String(dayIdx)] = routineId;
    else delete cleaned[String(dayIdx)];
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
    setDayEditing(null);
  };

  const toggleArchive = (r: Routine) => {
    saveRoutine({ ...r, archived: !r.archived });
  };

  const handleDuplicate = (r: Routine) => {
    saveRoutine(createRoutineCopy(r));
  };

  const todayIdx = new Date().getDay();
  const weekdaySet = [...(activeProgram?.weekdays ?? [])].sort((a, b) => a - b);

  const dayLabel = (idx: number): { text: string; rest: boolean } => {
    const rid = activeProgram?.routineWeekdays?.[String(idx)];
    if (rid) {
      const r = routines.find(x => x.id === rid && !x.deleted);
      if (r) return { text: r.name, rest: false };
    }
    if (activeProgram?.scheduleKind === 'weekdays' && activeTemplate && weekdaySet.includes(idx)) {
      const day = activeTemplate.days[weekdaySet.indexOf(idx) % activeTemplate.days.length];
      if (day) return { text: day.label, rest: false };
    }
    return { text: 'Rest day', rest: true };
  };

  const rotationLength = activeTemplate?.days.length ?? 0;
  const rotationNext =
    activeProgram && rotationLength > 0 ? activeProgram.rotationIndex % rotationLength : -1;

  const renderRoutine = (r: Routine) => (
    <RoutineCard
      key={r.id}
      routine={r}
      customExercises={customExercises}
      onStart={() => start({ kind: 'routine', routine: r })}
      onEdit={() => onEditRoutine(r.id)}
      onDuplicate={() => handleDuplicate(r)}
      onToggleArchive={() =>
        // Restoring is harmless; archiving hides the routine, so it asks first
        r.archived ? toggleArchive(r) : setPendingAction({ kind: 'archive', routine: r })
      }
      onDelete={() => setPendingAction({ kind: 'delete', routine: r })}
    />
  );

  // First use: nothing to schedule yet, so lead with the two ways to get started
  const isFirstUse = activeRoutines.length === 0 && !activeProgram;
  const actionButtons = (
    <View style={styles.actions}>
      <Button
        variant="training"
        icon="add"
        label="New routine"
        onPress={onCreateRoutine}
        testID="new-routine-btn"
      />
      <Button
        variant="secondary"
        icon="layers-outline"
        label="Ready-made plans"
        onPress={() => setPlansOpen(true)}
        testID="ready-made-plans-btn"
      />
    </View>
  );

  return (
    <View style={styles.container}>
      {!hideHeader ? <SubScreenHeader title="Plans" onBack={onBack} backLabel={backLabel} /> : null}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {activeProgram ? (
          <PressableScale
            onPress={() => {
              if (activeTemplate) onOpenProgram(activeTemplate);
              else setMode('fixed');
            }}
            style={styles.activeBanner}
            accessibilityRole="button"
            testID="active-program-banner"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.activeBannerEyebrow}>Active plan</Text>
              <Text style={styles.activeBannerTitle}>
                {activeTemplate?.name ?? 'Custom weekly plan'} · Week {activeProgram.weekNumber}
              </Text>
              <Text style={styles.activeBannerSub}>
                {activeProgram.scheduleKind === 'weekdays'
                  ? `${activeProgram.weekdays.length} scheduled day${activeProgram.weekdays.length === 1 ? '' : 's'} / week`
                  : `Rotation · Next day #${(activeProgram.rotationIndex % Math.max(1, activeTemplate?.days.length ?? 1)) + 1}`}
              </Text>
            </View>
            {activeTemplate ? <Text style={styles.activeBannerAction}>Details</Text> : null}
          </PressableScale>
        ) : null}

        {isFirstUse ? (
          <View style={styles.firstUse} testID="routines-first-use">
            <Text style={styles.firstUseTitle}>Pick a ready-made plan</Text>
            <Text style={styles.planHint}>
              A plan schedules your week for you. Or build your own routine from scratch.
            </Text>
            <Button
              variant="training"
              icon="layers-outline"
              label="Pick a ready-made plan"
              onPress={() => setPlansOpen(true)}
              testID="first-use-plans-btn"
            />
            <Button
              variant="secondary"
              icon="add"
              label="New routine"
              onPress={onCreateRoutine}
              testID="first-use-new-routine-btn"
            />
          </View>
        ) : null}

        {!isFirstUse ? (
          <>
            <View style={styles.planHead}>
              <Text style={styles.eyebrow}>{mode === 'rotation' ? 'Rotation' : 'This week'}</Text>
              <SegmentedControl
                value={mode}
                onChange={v => setMode(v as 'fixed' | 'rotation')}
                options={[
                  { value: 'fixed', label: 'Fixed week' },
                  { value: 'rotation', label: 'Rotation' },
                ]}
              />
            </View>

            {mode === 'fixed' ? (
              <View style={styles.planCard} testID="plan-fixed">
                {WEEKDAY_ROWS.map(day => {
                  const label = dayLabel(day.idx);
                  const today = day.idx === todayIdx;
                  return (
                    <PressableScale
                      key={day.idx}
                      onPress={() => setDayEditing(day.idx)}
                      style={[styles.planRow, today && styles.planRowToday]}
                      accessibilityRole="button"
                      accessibilityLabel={`${day.full}, ${label.text}`}
                      testID={`plan-day-${day.idx}`}
                    >
                      <Text style={[styles.dayName, today && styles.dayNameToday]}>
                        {day.short}
                      </Text>
                      <Text
                        style={[styles.dayRoutine, label.rest && styles.dayRest]}
                        numberOfLines={1}
                      >
                        {label.text}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                    </PressableScale>
                  );
                })}
              </View>
            ) : (
              <View style={styles.planCard} testID="plan-rotation">
                {activeProgram?.scheduleKind === 'rotation' && activeTemplate ? (
                  <>
                    <Text style={styles.planHint}>
                      Next up is whatever follows your last workout, whatever the day.
                    </Text>
                    <View style={styles.rotStrip}>
                      {activeTemplate.days.map((d, i) => (
                        <View
                          key={`${d.label}-${i}`}
                          style={[
                            styles.rotSeg,
                            i < rotationNext && styles.rotSegDone,
                            i === rotationNext && styles.rotSegNext,
                          ]}
                        />
                      ))}
                    </View>
                    {activeTemplate.days.map((d, i) => (
                      <PressableScale
                        key={`${d.label}-${i}`}
                        onPress={() => onOpenProgram(activeTemplate)}
                        style={styles.planRow}
                        accessibilityRole="button"
                        accessibilityLabel={`${d.label}${i === rotationNext ? ', next' : ''}`}
                        testID={`rotation-step-${i}`}
                      >
                        <View style={[styles.badge, i < rotationNext && styles.badgeDone]}>
                          {i < rotationNext ? (
                            <Ionicons name="checkmark" size={16} color={Colors.onPrimary} />
                          ) : (
                            <Text style={styles.badgeText}>
                              {String.fromCharCode(65 + (i % 26))}
                            </Text>
                          )}
                        </View>
                        <View style={styles.flex1}>
                          <Text style={styles.dayRoutine}>{d.label}</Text>
                          <Text style={styles.rotSub}>
                            {i === rotationNext ? 'Next · ' : ''}
                            {d.exercises.length} exercises
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                      </PressableScale>
                    ))}
                  </>
                ) : (
                  <View style={styles.rotEmpty}>
                    <Text style={styles.planHint}>
                      A rotation moves to the next day each time you finish a workout. Pick a
                      ready-made plan and set it to Rotation.
                    </Text>
                    <Button
                      variant="trainingTint"
                      icon="layers-outline"
                      label="Ready-made plans"
                      onPress={() => setPlansOpen(true)}
                      testID="rotation-browse-plans-btn"
                    />
                  </View>
                )}
              </View>
            )}
          </>
        ) : null}

        {!isFirstUse ? (
          <Text style={[styles.eyebrow, styles.sectionGap]}>Your routines</Text>
        ) : null}
        {isFirstUse ? null : activeRoutines.length === 0 ? (
          <Text style={styles.planHint}>
            No routines yet. Create one and add your exercises, or start from a ready-made plan.
          </Text>
        ) : (
          <StaggerIn style={styles.list}>{activeRoutines.map(renderRoutine)}</StaggerIn>
        )}

        {archivedRoutines.length > 0 ? (
          <View style={styles.archCard}>
            <PressableScale
              onPress={() => setArchivedOpen(v => !v)}
              style={styles.archHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: archivedOpen }}
              accessibilityLabel="Archived routines"
              testID="archived-toggle"
            >
              <Ionicons name="archive-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.archTitle}>Archived</Text>
              <Text style={styles.archCount}>{archivedRoutines.length}</Text>
              <Ionicons
                name={archivedOpen ? 'chevron-down' : 'chevron-forward'}
                size={16}
                color={Colors.textMuted}
              />
            </PressableScale>
            {archivedOpen ? (
              <View style={styles.archList}>{archivedRoutines.map(renderRoutine)}</View>
            ) : null}
          </View>
        ) : null}

        {isFirstUse ? null : actionButtons}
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

      {dayEditing !== null ? (
        <BottomSheet
          visible
          onClose={() => setDayEditing(null)}
          title={`Set ${WEEKDAY_ROWS.find(d => d.idx === dayEditing)?.full ?? 'day'}`}
          testID="weekly-schedule-sheet"
        >
          <View style={styles.sheetList}>
            <Text style={styles.planHint}>
              Pick the routine for this day, or leave it as a rest day.
            </Text>
            <SheetRow
              icon="moon-outline"
              label="Rest day"
              selected={!activeProgram?.routineWeekdays?.[String(dayEditing)]}
              onPress={() => assignDay(dayEditing, null)}
              testID={`schedule-day-${dayEditing}-rest`}
            />
            {activeRoutines.map(r => (
              <SheetRow
                key={r.id}
                icon="albums-outline"
                label={r.name}
                detail={`${r.exercises.length} exercises`}
                selected={activeProgram?.routineWeekdays?.[String(dayEditing)] === r.id}
                onPress={() => assignDay(dayEditing, r.id)}
                testID={`schedule-day-${dayEditing}-${r.id}`}
              />
            ))}
          </View>
        </BottomSheet>
      ) : null}

      {plansOpen ? (
        <BottomSheet
          visible
          onClose={() => setPlansOpen(false)}
          title="Ready-made plans"
          testID="ready-made-plans-sheet"
        >
          <View style={styles.sheetList}>
            <Text style={styles.planHint}>
              Open a plan to schedule it or save its days as routines. Plans that suit your place
              come first.
            </Text>
            {sortedPrograms.map(prog => (
              <ProgramCard
                key={prog.id}
                program={prog}
                isActive={activeProgram?.programId === prog.id}
                onPress={() => {
                  setPlansOpen(false);
                  onOpenProgram(prog);
                }}
              />
            ))}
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
  flex1: { flex: 1 },
  firstUse: {
    gap: 10,
    padding: 16,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  firstUseTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  activeBanner: {
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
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
  planHead: {
    gap: 8,
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  sectionGap: {
    marginTop: 12,
  },
  planCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  planRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  planRowToday: {
    backgroundColor: Colors.trainingLight,
  },
  dayName: {
    width: 36,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  dayNameToday: {
    color: Colors.training,
  },
  dayRoutine: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayRest: {
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textMuted,
  },
  planHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  rotEmpty: {
    padding: 14,
    gap: 12,
  },
  rotStrip: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  rotSeg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surfaceContainer,
  },
  rotSegDone: {
    backgroundColor: Colors.training,
  },
  rotSegNext: {
    backgroundColor: Colors.trainingBorder,
  },
  rotSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: {
    backgroundColor: Colors.training,
  },
  badgeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.training,
  },
  list: {
    gap: 10,
  },
  archCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  archHead: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  archTitle: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  archCount: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  archList: {
    gap: 10,
    padding: 10,
  },
  actions: {
    gap: 10,
    marginTop: 8,
  },
  sheetList: {
    gap: 8,
    paddingBottom: 8,
  },
});
