import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WorkoutCardData } from '@/services/ai/types/ai.types';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { fireHaptic } from '@/components/motion';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { useOptionalStartWorkout } from '@/features/training/hooks/useStartWorkout';
import { CardHeader, CardShell, CardText as Text } from './RiaCardUI';

export interface RiaWorkoutCardViewProps {
  data: WorkoutCardData;
  testID?: string;
}

/** Card ids whose workout was started this app session; survives the card remounting. */
const startedCardIds = new Set<string>();

export const RiaWorkoutCardView: React.FC<RiaWorkoutCardViewProps> = ({
  data,
  testID = 'ria-workout-card',
}) => {
  const training = useOptionalTraining();
  const { start } = useOptionalStartWorkout();
  const [started, setStarted] = useState(data.state === 'started' || startedCardIds.has(data.id));
  const [savedRoutine, setSavedRoutine] = useState(false);

  const isStarted = started;
  const isRoutineSaved =
    savedRoutine ||
    Boolean(
      training?.routines?.some(
        r => !r.deleted && r.name.trim().toLowerCase() === data.title.trim().toLowerCase()
      )
    );

  const handleStart = () => {
    if (isStarted) return;
    // On a conflict the user picks in StartConflictSheet; the card stays startable until a start succeeds
    // onStarted also fires when the start goes through the conflict sheet
    start({
      kind: 'proposal',
      proposal: data,
      onStarted: () => {
        startedCardIds.add(data.id);
        setStarted(true);
      },
    });
  };

  const handleSaveRoutine = () => {
    if (isRoutineSaved || !training) return;
    training.saveRoutine({
      id: `rtn_ai_${Date.now().toString(36)}`,
      name: data.title.trim().slice(0, 150),
      archived: false,
      exercises: data.exercises.map(ex => ({
        exerciseId: ex.exerciseId,
        sets: ex.sets,
        repMin: parseInt(String(ex.reps).split('-')[0] || '8', 10) || 8,
        repMax: parseInt(String(ex.reps).split('-')[1] || String(ex.reps) || '12', 10) || 12,
        restSec: ex.restSec,
      })),
      updatedAt: new Date().toISOString(),
    });
    setSavedRoutine(true);
    fireHaptic('success');
  };

  return (
    <CardShell testID={testID}>
      <CardHeader
        icon="barbell"
        tone="training"
        title={data.title}
        subtitle={`${data.exercises.length} ${data.exercises.length === 1 ? 'exercise' : 'exercises'}`}
        subtitleDone={isStarted}
        right={
          <View style={styles.durationChip}>
            <Text style={styles.durationText}>~{data.estMinutes} min</Text>
          </View>
        }
      />
      <View style={styles.list}>
        {data.exercises.slice(0, 6).map((ex, i) => (
          <View key={`${ex.exerciseId}-${i}`} style={styles.row}>
            <Text style={styles.exName}>{ex.name}</Text>
            <Text style={styles.exMeta}>
              {ex.sets} {ex.sets === 1 ? 'set' : 'sets'} × {ex.reps}
              {/s$/i.test(String(ex.reps).trim()) ? '' : ' reps'} · {ex.restSec} sec rest
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <View style={styles.actionCol}>
          <Button
            variant="primary"
            style={{ backgroundColor: Colors.primaryDeep }}
            size="sm"
            label={isStarted ? 'Opened' : 'Start now'}
            onPress={handleStart}
            disabled={isStarted}
            accessibilityLabel={`Start workout ${data.title}`}
            testID={`${testID}-start`}
          />
        </View>
        <View style={styles.actionCol}>
          <Button
            variant="secondary"
            size="sm"
            label={isRoutineSaved ? 'Saved' : 'Save routine'}
            onPress={handleSaveRoutine}
            disabled={isRoutineSaved}
            accessibilityLabel={`Save ${data.title} as routine`}
            testID={`${testID}-save-routine`}
          />
        </View>
      </View>
    </CardShell>
  );
};

const styles = StyleSheet.create({
  durationChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  durationText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  list: {
    marginTop: 12,
    gap: 10,
  },
  row: {
    gap: 2,
  },
  exName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  exMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSlate600,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  actionCol: {
    flex: 1,
  },
});
