import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { formatSessionDate } from '../services/trainingFormat';
import { OverflowAction, OverflowMenu } from './OverflowMenu';
import { ExerciseDefinition, Routine } from '../types/training.types';

export interface RoutineCardProps {
  routine: Routine;
  customExercises: ExerciseDefinition[];
  onStart: () => void;
  onEdit: () => void;
  onDuplicate?: () => void;
  onToggleArchive: () => void;
  onDelete?: () => void;
}

export const RoutineCard: React.FC<RoutineCardProps> = ({
  routine,
  customExercises,
  onStart,
  onEdit,
  onDuplicate,
  onToggleArchive,
  onDelete,
}) => {
  const previewNames = routine.exercises
    .slice(0, 3)
    .map(ex => getCatalogExerciseById(ex.exerciseId, customExercises)?.name ?? ex.exerciseId);

  const menuActions: OverflowAction[] = [
    {
      label: 'Edit',
      icon: 'create-outline',
      onPress: onEdit,
      testID: `edit-routine-${routine.id}`,
    },
  ];
  if (onDuplicate) {
    menuActions.push({
      label: 'Duplicate',
      icon: 'copy-outline',
      onPress: onDuplicate,
      testID: `duplicate-routine-${routine.id}`,
    });
  }
  menuActions.push({
    label: routine.archived ? 'Restore' : 'Archive',
    icon: routine.archived ? 'refresh-outline' : 'archive-outline',
    onPress: onToggleArchive,
    testID: `archive-routine-${routine.id}`,
  });
  if (onDelete) {
    menuActions.push({
      label: 'Delete',
      icon: 'trash-outline',
      onPress: onDelete,
      destructive: true,
      testID: `delete-routine-${routine.id}`,
    });
  }

  const count = routine.exercises.length;
  const caption = `${count} exercise${count === 1 ? '' : 's'}${
    routine.lastDoneAt ? ` · Last done ${formatSessionDate(routine.lastDoneAt)}` : ''
  }`;

  return (
    <View style={[styles.card, routine.archived && styles.cardArchived]}>
      <View style={styles.topRow}>
        <PressableScale
          onPress={onEdit}
          style={styles.openArea}
          accessibilityRole="button"
          accessibilityLabel={`Open ${routine.name}`}
          testID={`open-routine-${routine.id}`}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {routine.name}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.textMuted} />
            {routine.archived ? (
              <View style={styles.archiveBadge}>
                <Text style={styles.archiveText}>Archived</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.meta}>{caption}</Text>
        </PressableScale>
        <OverflowMenu
          variant="inline"
          label={`More actions for ${routine.name}`}
          title={routine.name}
          actions={menuActions}
          testID={`routine-menu-${routine.id}`}
        />
      </View>

      {previewNames.length > 0 ? (
        <Text style={styles.preview} numberOfLines={2}>
          {previewNames.join(' · ')}
          {count > 3 ? ` +${count - 3} more` : ''}
        </Text>
      ) : null}

      {!routine.archived ? (
        count > 0 ? (
          <PressableScale
            onPress={onStart}
            style={styles.startBtn}
            accessibilityRole="button"
            accessibilityLabel={`Start ${routine.name}`}
            testID={`start-routine-${routine.id}`}
          >
            <Ionicons name="play" size={14} color={Colors.onPrimary} />
            <Text style={styles.startText}>Start workout</Text>
          </PressableScale>
        ) : (
          <PressableScale
            onPress={onEdit}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel={`Add exercises to ${routine.name}`}
            testID={`add-exercises-routine-${routine.id}`}
          >
            <Ionicons name="add" size={16} color={Colors.training} />
            <Text style={styles.addText}>Add exercises</Text>
          </PressableScale>
        )
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  cardArchived: {
    opacity: 0.72,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  archiveBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: Colors.surfaceContainer,
  },
  archiveText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  meta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  openArea: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.training,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  addText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.training,
  },
  startText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  preview: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});
