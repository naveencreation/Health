import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { EmptyState } from '@/components/common/EmptyState';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { applyExerciseVisibility, searchExercises } from '../services/exerciseSearch';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { ExerciseRow } from '../components/ExerciseRow';
import { useTraining } from '../hooks/useTraining';
import {
  EquipmentType,
  ExerciseDefinition,
  ExerciseLevel,
  MuscleId,
} from '../types/training.types';

const EQUIPMENT_LIST: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Kettlebell',
  'Band',
  'Bodyweight',
  'Cardio',
];

/** Recent section size, and the fixed row geometry (row 76 + 8 gap) getItemLayout relies on. */
const RECENT_LIMIT = 8;
const ROW_STRIDE = 84;

const LEVEL_LIST: ExerciseLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export interface ExerciseLibraryScreenProps {
  mode?: 'browse' | 'pick';
  initialMuscles?: MuscleId[];
  initialMyGymOnly?: boolean;
  beginnerFirst?: boolean;
  /** Overrides the recent exercises derived from the workout history. */
  recentIds?: string[];
  backLabel?: string;
  onBack: () => void;
  onSelectExercise?: (ex: ExerciseDefinition) => void;
  onConfirmPick?: (exerciseIds: string[]) => void;
  onOpenBodyMap?: () => void;
  onOpenCustomExercise?: (initialName?: string) => void;
  headerNav?: React.ReactNode;
  hideHeader?: boolean;
}

export const ExerciseLibraryScreen: React.FC<ExerciseLibraryScreenProps> = ({
  mode = 'browse',
  initialMuscles = [],
  initialMyGymOnly = true,
  beginnerFirst = false,
  recentIds: recentIdsProp,
  backLabel = 'Back',
  onBack,
  onSelectExercise,
  onConfirmPick,
  onOpenBodyMap,
  onOpenCustomExercise,
  headerNav,
  hideHeader = false,
}) => {
  const { customExercises, activeGym, exerciseOverrides, sessions } = useTraining();
  const [query, setQuery] = useState('');
  const [muscles, setMuscles] = useState<MuscleId[]>(initialMuscles);
  const [equipment, setEquipment] = useState<EquipmentType[]>([]);
  const [levels, setLevels] = useState<ExerciseLevel[]>([]);
  const [myGymOnly, setMyGymOnly] = useState(initialMyGymOnly);
  const [sortBeginnerFirst, setSortBeginnerFirst] = useState(beginnerFirst);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterKind, setFilterKind] = useState<'muscle' | 'equipment' | 'level' | null>(null);

  const allExercises = useMemo(
    () => applyExerciseVisibility([...customExercises, ...getExerciseCatalog()], exerciseOverrides),
    [customExercises, exerciseOverrides]
  );

  const results = useMemo(
    () =>
      searchExercises({
        exercises: allExercises,
        query,
        muscles,
        equipment,
        levels,
        myGymOnly,
        gym: activeGym,
        includeArchived: showArchived,
        beginnerFirst: sortBeginnerFirst,
      }),
    [
      allExercises,
      query,
      muscles,
      equipment,
      levels,
      myGymOnly,
      activeGym,
      showArchived,
      sortBeginnerFirst,
    ]
  );

  // The last distinct exercises done, newest first
  const recentIds = useMemo(() => {
    if (recentIdsProp) return recentIdsProp;
    const ids: string[] = [];
    const ordered = sessions
      .filter(s => !s.deleted)
      .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
    for (const session of ordered) {
      for (const ex of session.exercises) {
        if (!ids.includes(ex.exerciseId)) ids.push(ex.exerciseId);
        if (ids.length >= RECENT_LIMIT) return ids;
      }
    }
    return ids;
  }, [recentIdsProp, sessions]);

  const recentExercises = useMemo(() => {
    if (query || muscles.length || equipment.length || levels.length || recentIds.length === 0) {
      return [];
    }
    return recentIds
      .map(id => allExercises.find(e => e.id === id))
      .filter((e): e is ExerciseDefinition => !!e && !e.deleted && (showArchived || !e.archived));
  }, [
    allExercises,
    equipment.length,
    levels.length,
    muscles.length,
    query,
    recentIds,
    showArchived,
  ]);

  const togglePick = useCallback((id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }, []);

  // One stable handler for every row, so React.memo(ExerciseRow) holds while typing or filtering
  const onSelectRef = useRef(onSelectExercise);
  useEffect(() => {
    onSelectRef.current = onSelectExercise;
  }, [onSelectExercise]);
  const handleRowPress = useCallback(
    (ex: ExerciseDefinition) => {
      if (mode === 'pick') togglePick(ex.id);
      else onSelectRef.current?.(ex);
    },
    [mode, togglePick]
  );

  // getItemLayout needs the list header's height (it varies with the Recent section)
  const [headerHeight, setHeaderHeight] = useState(0);
  const getItemLayout = useCallback(
    (_data: ArrayLike<ExerciseDefinition> | null | undefined, index: number) => ({
      length: ROW_STRIDE,
      offset: headerHeight + ROW_STRIDE * index,
      index,
    }),
    [headerHeight]
  );

  const toggleItem = <T,>(arr: T[], val: T, setter: React.Dispatch<React.SetStateAction<T[]>>) => {
    setter(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);
  };

  return (
    <View style={styles.root} testID="exercise-library-screen">
      {!hideHeader ? (
        <SubScreenHeader
          title={mode === 'pick' ? 'Select exercises' : 'Exercise library'}
          onBack={onBack}
          backLabel={backLabel}
          right={
            mode === 'browse' ? (
              <View style={styles.headerActions}>
                {onOpenBodyMap ? (
                  <HeaderIconButton
                    icon="body-outline"
                    label="Pick by body map"
                    onPress={onOpenBodyMap}
                  />
                ) : null}
                {onOpenCustomExercise ? (
                  <HeaderIconButton
                    icon="add"
                    label="Create custom exercise"
                    onPress={() => onOpenCustomExercise(query)}
                  />
                ) : null}
              </View>
            ) : null
          }
        />
      ) : null}

      {mode === 'browse' ? headerNav : null}

      <View style={styles.searchSection}>
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search (e.g. bench, rdl, inc db)…"
              placeholderTextColor={Colors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
              testID="library-search-input"
            />
            {query ? (
              <PressableScale
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearHit}
              >
                <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
              </PressableScale>
            ) : null}
          </View>
          {hideHeader && mode === 'browse' ? (
            <View style={styles.inlineQuickActions}>
              {onOpenBodyMap ? (
                <PressableScale
                  onPress={onOpenBodyMap}
                  style={styles.inlineActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Pick by body map"
                >
                  <Ionicons name="body-outline" size={19} color={Colors.training} />
                </PressableScale>
              ) : null}
              {onOpenCustomExercise ? (
                <PressableScale
                  onPress={() => onOpenCustomExercise(query)}
                  style={styles.inlineActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Create custom exercise"
                >
                  <Ionicons name="add" size={20} color={Colors.training} />
                </PressableScale>
              ) : null}
            </View>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterRow}
        >
          <Chip
            label="My gym"
            hitTarget
            selected={myGymOnly}
            tone={myGymOnly ? 'training' : 'neutral'}
            onPress={() => setMyGymOnly(prev => !prev)}
            testID="library-my-gym-chip"
          />
          <Chip
            label="Beginner first"
            hitTarget
            selected={sortBeginnerFirst}
            tone={sortBeginnerFirst ? 'training' : 'neutral'}
            onPress={() => setSortBeginnerFirst(prev => !prev)}
            testID="library-beginner-first-chip"
          />
          {mode === 'browse' ? (
            <Chip
              label="Show archived"
              hitTarget
              selected={showArchived}
              onPress={() => setShowArchived(prev => !prev)}
            />
          ) : null}
          <Chip
            label={muscles.length ? `Muscle (${muscles.length})` : 'Muscle'}
            hitTarget
            selected={muscles.length > 0}
            onPress={() => setFilterKind('muscle')}
          />
          <Chip
            label={equipment.length ? `Equipment (${equipment.length})` : 'Equipment'}
            hitTarget
            selected={equipment.length > 0}
            onPress={() => setFilterKind('equipment')}
          />
          <Chip
            label={levels.length ? `Level (${levels.length})` : 'Level'}
            hitTarget
            selected={levels.length > 0}
            onPress={() => setFilterKind('level')}
          />
          {muscles.length || equipment.length || levels.length ? (
            <Chip
              label="Clear"
              icon="close"
              hitTarget
              onPress={() => {
                setMuscles([]);
                setEquipment([]);
                setLevels([]);
              }}
            />
          ) : null}
        </ScrollView>
      </View>

      {results.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="search-outline"
            title={query ? `No exercise called “${query}”` : 'No matching exercises'}
            body="Try clearing equipment filters or create your own custom exercise."
            actions={[
              ...(myGymOnly
                ? [
                    {
                      label: 'Show all equipment',
                      variant: 'secondary' as const,
                      onPress: () => setMyGymOnly(false),
                    },
                  ]
                : []),
              ...(onOpenCustomExercise
                ? [
                    {
                      label: 'Create custom exercise',
                      variant: 'training' as const,
                      onPress: () => onOpenCustomExercise(query),
                    },
                  ]
                : []),
            ]}
          />
        </View>
      ) : (
        <FlatList
          data={results}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          getItemLayout={getItemLayout}
          keyExtractor={item => item.id}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews
          contentContainerStyle={[
            styles.listContent,
            mode === 'pick' && selectedIds.length > 0 && styles.listWithStickyBar,
          ]}
          ListHeaderComponent={
            <View
              style={styles.listHeader}
              onLayout={e => setHeaderHeight(e.nativeEvent.layout.height)}
            >
              {recentExercises.length > 0 ? (
                <View style={styles.recentWrap}>
                  <Text style={styles.sectionCap}>Recent</Text>
                  <View style={styles.recentList}>
                    {recentExercises.map(ex => (
                      <ExerciseRow
                        key={`rec_${ex.id}`}
                        exercise={ex}
                        pickMode={mode === 'pick'}
                        selected={selectedIds.includes(ex.id)}
                        onPress={handleRowPress}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
              <Text style={styles.sectionCap}>All exercises ({results.length})</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.rowWrap}>
              <ExerciseRow
                exercise={item}
                pickMode={mode === 'pick'}
                selected={selectedIds.includes(item.id)}
                onPress={handleRowPress}
              />
            </View>
          )}
        />
      )}

      {mode === 'pick' && selectedIds.length > 0 ? (
        <View style={styles.pickFooter}>
          <Button
            label={`Add ${selectedIds.length} exercise${selectedIds.length === 1 ? '' : 's'}`}
            variant="training"
            fullWidth
            onPress={() => onConfirmPick?.(selectedIds)}
            testID="library-confirm-pick-btn"
          />
        </View>
      ) : null}

      <BottomSheet
        visible={filterKind !== null}
        onClose={() => setFilterKind(null)}
        title={
          filterKind === 'muscle'
            ? 'Filter by muscle'
            : filterKind === 'equipment'
              ? 'Filter by equipment'
              : 'Filter by level'
        }
      >
        <View style={styles.sheetChips}>
          {filterKind === 'muscle'
            ? MUSCLE_METADATA.map(m => (
                <Chip
                  key={m.id}
                  label={m.label}
                  hitTarget
                  selected={muscles.includes(m.id)}
                  tone={muscles.includes(m.id) ? 'trainingSolid' : 'neutral'}
                  onPress={() => toggleItem(muscles, m.id, setMuscles)}
                />
              ))
            : null}
          {filterKind === 'equipment'
            ? EQUIPMENT_LIST.map(eq => (
                <Chip
                  key={eq}
                  label={eq}
                  hitTarget
                  selected={equipment.includes(eq)}
                  tone={equipment.includes(eq) ? 'trainingSolid' : 'neutral'}
                  onPress={() => toggleItem(equipment, eq, setEquipment)}
                />
              ))
            : null}
          {filterKind === 'level'
            ? LEVEL_LIST.map(lvl => (
                <Chip
                  key={lvl}
                  label={lvl}
                  hitTarget
                  selected={levels.includes(lvl)}
                  tone={levels.includes(lvl) ? 'trainingSolid' : 'neutral'}
                  onPress={() => toggleItem(levels, lvl, setLevels)}
                />
              ))
            : null}
        </View>
        <View style={styles.sheetActions}>
          <Button
            label="Apply filters"
            variant="training"
            fullWidth
            onPress={() => setFilterKind(null)}
          />
        </View>
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchWrap: {
    flex: 1,
    height: 48,
    backgroundColor: Colors.surfaceLow,
    borderRadius: ControlRadii.input,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingLeft: 14,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inlineQuickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineActionBtn: {
    width: 44,
    height: 48,
    borderRadius: ControlRadii.input,
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  clearHit: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: 8,
    paddingBottom: 6,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  listWithStickyBar: {
    paddingBottom: 96,
  },
  listHeader: {
    paddingTop: 8,
    paddingBottom: 8,
    gap: 12,
  },
  recentWrap: {
    gap: 8,
  },
  recentList: {
    gap: 8,
  },
  sectionCap: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
  },
  rowWrap: {
    paddingBottom: 8,
  },
  emptyWrap: {
    padding: 16,
  },
  pickFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
  },
  sheetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sheetActions: {
    marginTop: 18,
  },
  _typeDummy: {
    ...Typography.bodyMd,
  },
});
