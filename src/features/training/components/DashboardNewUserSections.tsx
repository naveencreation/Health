import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { haptics } from '@/utils/haptics';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { ExerciseDefinition, TrainingProgram } from '../types/training.types';
import { ExerciseArt } from './ExerciseArt';

const POPULAR_EXERCISE_IDS = [
  'bench-press',
  'squat',
  'deadlift',
  'overhead-press',
  'barbell-row',
  'lat-pulldown',
];

export interface ProgramStartersProps {
  programs: TrainingProgram[];
  customExercises: ExerciseDefinition[];
  onOpenProgram: (program: TrainingProgram) => void;
  onSeeAll: () => void;
}

/** New-user section: 2-3 compact program cards with a strip of exercise art from day one. */
export const ProgramStarters: React.FC<ProgramStartersProps> = ({
  programs,
  customExercises,
  onOpenProgram,
  onSeeAll,
}) => {
  const items = useMemo(
    () =>
      programs.slice(0, 3).map(program => ({
        program,
        art: (program.days[0]?.exercises ?? [])
          .map(id => getCatalogExerciseById(id, customExercises))
          .filter((ex): ex is ExerciseDefinition => Boolean(ex))
          .slice(0, 3),
      })),
    [programs, customExercises]
  );
  if (items.length === 0) return null;

  return (
    <View style={styles.section} testID="dashboard-programs">
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Start with a program</Text>
        <PressableScale
          onPress={onSeeAll}
          style={styles.linkBtn}
          accessibilityRole="button"
          accessibilityLabel="See all programs"
        >
          <Text style={styles.linkText}>See all</Text>
        </PressableScale>
      </View>
      {items.map(({ program, art }) => (
        <PressableScale
          key={program.id}
          onPress={() => onOpenProgram(program)}
          style={styles.programCard}
          size="large"
          accessibilityRole="button"
          accessibilityLabel={`${program.name} program. Open details`}
          testID={`dashboard-program-${program.id}`}
        >
          <View style={styles.flex1}>
            <Text style={styles.programName} numberOfLines={1}>
              {program.name}
            </Text>
            <Text style={styles.programMeta}>
              {program.daysPerWeek ?? program.days.length} days/week ·{' '}
              {program.level ?? 'Any level'}
            </Text>
          </View>
          <View style={styles.artRow}>
            {art.map(ex => (
              <View key={ex.id} style={styles.artThumb} testID="dashboard-program-art">
                <ExerciseArt slug={ex.slug} equipment={ex.equipment} name={ex.name} size={48} />
              </View>
            ))}
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </PressableScale>
      ))}
    </View>
  );
};

export interface ExploreExercisesProps {
  customExercises: ExerciseDefinition[];
  /** Tiles to show; defaults to a popular-lifts list. */
  exercises?: ExerciseDefinition[];
  /** Section heading. Default "Explore exercises". */
  title?: string;
  onOpenExercise: (exerciseId: string) => void;
  onSeeAll: () => void;
}

/** A horizontal row of exercise tiles: popular lifts, or the picks for today's focus. */
export const ExploreExercises: React.FC<ExploreExercisesProps> = ({
  customExercises,
  exercises,
  title = 'Explore exercises',
  onOpenExercise,
  onSeeAll,
}) => {
  const tiles = useMemo(
    () =>
      exercises ??
      POPULAR_EXERCISE_IDS.map(id => getCatalogExerciseById(id, customExercises)).filter(
        (ex): ex is ExerciseDefinition => Boolean(ex)
      ),
    [customExercises, exercises]
  );
  if (tiles.length === 0) return null;

  return (
    <View style={styles.section} testID="dashboard-explore">
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <PressableScale
          onPress={onSeeAll}
          style={styles.linkBtn}
          accessibilityRole="button"
          accessibilityLabel="See all exercises"
        >
          <Text style={styles.linkText}>See all</Text>
        </PressableScale>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.tileRow}
      >
        {tiles.map(ex => (
          <PressableScale
            key={ex.id}
            onPress={() => {
              haptics.selection();
              onOpenExercise(ex.id);
            }}
            style={styles.tile}
            accessibilityRole="button"
            accessibilityLabel={`${ex.name}. Open exercise`}
            testID={`dashboard-explore-${ex.id}`}
          >
            <ExerciseArt slug={ex.slug} equipment={ex.equipment} name={ex.name} size={64} />
            <Text style={styles.tileName} numberOfLines={2}>
              {ex.name}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  section: { gap: 8 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.trainingDark },
  programCard: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    minHeight: 72,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  programName: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  programMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  artRow: { flexDirection: 'row', gap: 4 },
  artThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    overflow: 'hidden',
  },
  bleed: { marginHorizontal: -16 },
  tileRow: { paddingHorizontal: 16, gap: 10 },
  tile: {
    ...ArchitecturalSurfaces.card,
    backgroundColor: Colors.card,
    borderColor: Colors.border,
    width: 96,
    padding: 8,
    alignItems: 'center',
    gap: 6,
  },
  tileName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    textAlign: 'center',
    minHeight: 30,
  },
});
