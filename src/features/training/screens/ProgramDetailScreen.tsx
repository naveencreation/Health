import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { toDateString } from '@/utils/dateUtils';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { ExerciseDefinition, Routine, TrainingProgram } from '../types/training.types';

const DAY_LABELS = [
  { idx: 1, short: 'Mon' },
  { idx: 2, short: 'Tue' },
  { idx: 3, short: 'Wed' },
  { idx: 4, short: 'Thu' },
  { idx: 5, short: 'Fri' },
  { idx: 6, short: 'Sat' },
  { idx: 0, short: 'Sun' },
];

export interface ProgramDetailScreenProps {
  program: TrainingProgram;
  backLabel?: string;
  onBack: () => void;
}

/** Sets and rep range every exercise of a program day is prescribed (also used when converting). */
export function programPrescription(program: TrainingProgram): {
  sets: number;
  repMin: number;
  repMax: number;
} {
  return program.progressionMode === 'linear'
    ? { sets: 5, repMin: 5, repMax: 5 }
    : { sets: 3, repMin: 8, repMax: 12 };
}

export function convertProgramDaysToRoutines(
  program: TrainingProgram,
  existingRoutines: Routine[],
  customExercises: ExerciseDefinition[],
  saveRoutine: (routine: Routine) => void
): number {
  let savedCount = 0;
  const now = new Date().toISOString();
  program.days.forEach((day, idx) => {
    const routineName = `${program.name} · ${day.label}`;
    const alreadyExists = existingRoutines.some(
      r => !r.deleted && (r.id === day.routineId || r.name === routineName)
    );
    if (alreadyExists) return;

    const { sets, repMin, repMax } = programPrescription(program);
    const routine: Routine = {
      id: `rtn_${program.id}_${idx}_${Date.now().toString(36)}`,
      name: routineName,
      archived: false,
      exercises: day.exercises.map(exId => {
        const def = getCatalogExerciseById(exId, customExercises);
        return {
          exerciseId: exId,
          sets,
          repMin,
          repMax,
          restSec: def?.defaultRestSec ?? (def?.isCompound ? 120 : 90),
          supersetGroup: null,
        };
      }),
      updatedAt: now,
    };
    saveRoutine(routine);
    savedCount++;
  });
  return savedCount;
}

export const ProgramDetailScreen: React.FC<ProgramDetailScreenProps> = ({
  program,
  backLabel = 'Back',
  onBack,
}) => {
  const {
    programs,
    routines,
    activeProgram,
    customExercises,
    activateProgram,
    skipTodayProgramDay,
    saveRoutine,
  } = useTraining();
  const { start } = useStartWorkout();

  const isActive = activeProgram?.programId === program.id;
  const otherActiveProgram = useMemo(
    () =>
      !isActive && activeProgram
        ? (programs ?? []).find(p => p.id === activeProgram.programId)
        : undefined,
    [activeProgram, isActive, programs]
  );

  const [scheduleKind, setScheduleKind] = useState<'weekdays' | 'rotation'>(
    isActive && activeProgram ? activeProgram.scheduleKind : 'weekdays'
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    isActive && activeProgram && activeProgram.weekdays.length > 0
      ? activeProgram.weekdays
      : program.daysPerWeek === 4
        ? [1, 2, 4, 5]
        : [1, 3, 5]
  );
  const [switchSheetOpen, setSwitchSheetOpen] = useState(false);
  const [deactivateSheetOpen, setDeactivateSheetOpen] = useState(false);
  const [convertFeedback, setConvertFeedback] = useState<string | null>(null);

  const toggleDay = (dayIdx: number) => {
    setWeekdays(prev => {
      if (prev.includes(dayIdx)) {
        return prev.length > 1 ? prev.filter(d => d !== dayIdx) : prev;
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const todayStr = toDateString();
  const prescription = programPrescription(program);
  const prescriptionText = `${prescription.sets} × ${
    prescription.repMin === prescription.repMax
      ? prescription.repMin
      : `${prescription.repMin}–${prescription.repMax}`
  }`;
  const dayNames = useMemo(
    () =>
      program.days.map(d => ({
        ...d,
        resolvedNames: d.exercises.map(
          id => getCatalogExerciseById(id, customExercises)?.name ?? id
        ),
      })),
    [customExercises, program.days]
  );

  const commitActivate = () => {
    activateProgram({
      programId: program.id,
      scheduleKind,
      weekdays,
      routineWeekdays: isActive && activeProgram ? activeProgram.routineWeekdays : undefined,
      rotationIndex: isActive && activeProgram ? activeProgram.rotationIndex : 0,
      weekNumber: isActive && activeProgram ? activeProgram.weekNumber : 1,
      startedAt: new Date().toISOString(),
    });
  };

  const handleActivate = () => {
    if (otherActiveProgram) {
      setSwitchSheetOpen(true);
      return;
    }
    commitActivate();
  };

  const handleConvertDays = () => {
    const count = convertProgramDaysToRoutines(
      program,
      routines ?? [],
      customExercises,
      saveRoutine
    );
    setConvertFeedback(
      count > 0
        ? `Saved ${count} split day${count === 1 ? '' : 's'} into My routines.`
        : 'All split days are already saved in My routines.'
    );
  };

  return (
    <View style={styles.container}>
      <SubScreenHeader title={program.name} onBack={onBack} backLabel={backLabel} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summaryCard}>
          <Text style={styles.goalText}>{program.goal}</Text>
          <Text style={styles.metaText}>
            {program.daysPerWeek} days/week · {program.weeks} weeks · {program.level} ·{' '}
            {program.progressionMode === 'linear' ? 'Linear 5×5' : 'Double progression'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule</Text>
          <SegmentedControl
            value={scheduleKind}
            onChange={v => setScheduleKind(v as 'weekdays' | 'rotation')}
            options={[
              { value: 'weekdays', label: 'Fixed days' },
              { value: 'rotation', label: 'Rotation' },
            ]}
          />

          {scheduleKind === 'weekdays' ? (
            <View style={styles.dayChipRow}>
              {DAY_LABELS.map(d => (
                <Chip
                  key={d.idx}
                  label={d.short}
                  selected={weekdays.includes(d.idx)}
                  tone="training"
                  onPress={() => toggleDay(d.idx)}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.hintText}>
              Moves to the next split day each time you finish a workout, whatever day it is.
            </Text>
          )}

          <View style={styles.actActions}>
            <Button
              variant="training"
              label={isActive ? 'Save schedule changes' : 'Activate program'}
              onPress={handleActivate}
              testID="activate-program-btn"
            />
            {isActive ? (
              <View style={styles.secondaryRow}>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="secondary"
                    label="Skip today"
                    onPress={() => skipTodayProgramDay(todayStr)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="danger"
                    label="Deactivate"
                    onPress={() => setDeactivateSheetOpen(true)}
                    testID="deactivate-program-btn"
                  />
                </View>
              </View>
            ) : null}
            <Button
              variant="trainingTint"
              label="Save split days as routines"
              onPress={handleConvertDays}
              testID="convert-program-routines-btn"
            />
            {convertFeedback ? (
              <Text style={styles.feedbackText} testID="convert-program-feedback">
                {convertFeedback}
              </Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Split days</Text>
        {dayNames.map((day, idx) => (
          <View key={day.label} style={styles.dayCard}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayTitle}>
                Day {idx + 1}: {day.label}
              </Text>
              <Button
                variant="trainingTint"
                size="sm"
                label="Start day"
                accessibilityLabel={`Start ${day.label}`}
                onPress={() => start({ kind: 'todayPlan', day: program.days[idx] })}
              />
            </View>
            <View style={styles.dayExerciseList}>
              {day.resolvedNames.map((exName, exIdx) => (
                <View key={`${day.label}-${exIdx}`} style={styles.dayExerciseRow}>
                  <Text style={styles.dayExercises} numberOfLines={1}>
                    {exName}
                  </Text>
                  <Text style={styles.dayPrescription}>{prescriptionText}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      {switchSheetOpen && otherActiveProgram ? (
        <BottomSheet
          visible
          onClose={() => setSwitchSheetOpen(false)}
          title="Switch active program?"
          testID="switch-program-sheet"
        >
          <View style={styles.sheetBody}>
            <Text style={styles.hintText}>
              Activating {program.name} will replace {otherActiveProgram.name}. Save{' '}
              {otherActiveProgram.name}&apos;s split days into editable routines so you don&apos;t
              lose them?
            </Text>
            <Button
              variant="training"
              label="Save split days as routines and switch"
              onPress={() => {
                convertProgramDaysToRoutines(
                  otherActiveProgram,
                  routines ?? [],
                  customExercises,
                  saveRoutine
                );
                setSwitchSheetOpen(false);
                commitActivate();
              }}
              testID="convert-and-switch-btn"
            />
            <Button
              variant="secondary"
              label="Switch without saving"
              onPress={() => {
                setSwitchSheetOpen(false);
                commitActivate();
              }}
              testID="switch-only-btn"
            />
          </View>
        </BottomSheet>
      ) : null}

      {deactivateSheetOpen ? (
        <BottomSheet
          visible
          onClose={() => setDeactivateSheetOpen(false)}
          title="Deactivate program?"
          testID="deactivate-program-sheet"
        >
          <View style={styles.sheetBody}>
            <Text style={styles.hintText}>
              Save {program.name}&apos;s split days into editable routines before deactivating?
            </Text>
            <Button
              variant="training"
              label="Save split days as routines and deactivate"
              onPress={() => {
                convertProgramDaysToRoutines(program, routines ?? [], customExercises, saveRoutine);
                setDeactivateSheetOpen(false);
                activateProgram(null);
              }}
              testID="convert-and-deactivate-btn"
            />
            <Button
              variant="danger"
              label="Deactivate only"
              onPress={() => {
                setDeactivateSheetOpen(false);
                activateProgram(null);
              }}
              testID="deactivate-only-btn"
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
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
    borderWidth: 1,
    borderRadius: ControlRadii.card,
    padding: 14,
    gap: 4,
  },
  goalText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.trainingDark,
  },
  metaText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  hintText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  actActions: {
    gap: 8,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayExerciseList: { gap: 4, marginTop: 4 },
  dayExerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayPrescription: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  dayExercises: {
    flex: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  feedbackText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.trainingDark,
  },
  sheetBody: {
    gap: 10,
    paddingBottom: 8,
  },
});
