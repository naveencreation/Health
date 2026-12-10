import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { EmptyState } from '@/components/common/EmptyState';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { MUSCLE_ZONES } from '../data/muscleZones';
import {
  applyExerciseVisibility,
  countExercisesForMuscles,
  searchExercises,
} from '../services/exerciseSearch';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { ExerciseRow } from '../components/ExerciseRow';
import { useTraining } from '../hooks/useTraining';
import {
  EquipmentType,
  ExerciseDefinition,
  ExerciseLevel,
  MuscleId,
  TrackingType,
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

const LEVEL_LIST: ExerciseLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const TYPE_LABELS: { id: TrackingType; label: string }[] = [
  { id: 'weight_reps', label: 'Reps & weight' },
  { id: 'bodyweight_reps', label: 'Bodyweight reps' },
  { id: 'assisted', label: 'Assisted' },
  { id: 'duration', label: 'Time' },
  { id: 'distance_duration', label: 'Distance & time' },
];

const RECENT_LIMIT = 8;
const TOP_BUTTON_AFTER = 500;

const MUSCLE_LABELS = new Map(MUSCLE_METADATA.map(m => [m.id, m.label]));
const MUSCLE_ORDER = MUSCLE_METADATA.map(m => m.id);

interface ExerciseGroup {
  muscle: MuscleId;
  label: string;
  items: ExerciseDefinition[];
}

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

function toggleIn<T>(arr: T[], val: T): T[] {
  return arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val];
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
  const [types, setTypes] = useState<TrackingType[]>([]);
  const [equipment, setEquipment] = useState<EquipmentType[]>([]);
  const [noKit, setNoKit] = useState(false);
  const [levels, setLevels] = useState<ExerciseLevel[]>([]);
  const [myGymOnly, setMyGymOnly] = useState(initialMyGymOnly);
  const [sortBeginnerFirst, setSortBeginnerFirst] = useState(beginnerFirst);
  const [onlyMine, setOnlyMine] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sheet, setSheet] = useState<'area' | 'filters' | null>(null);
  const [showTop, setShowTop] = useState(false);
  const listRef = useRef<FlatList<ExerciseGroup>>(null);

  const allExercises = useMemo(
    () => applyExerciseVisibility([...customExercises, ...getExerciseCatalog()], exerciseOverrides),
    [customExercises, exerciseOverrides]
  );

  const results = useMemo(() => {
    const base = searchExercises({
      exercises: allExercises,
      query,
      muscles,
      equipment,
      levels,
      myGymOnly,
      gym: activeGym,
      includeArchived: showArchived,
      beginnerFirst: sortBeginnerFirst,
    });
    return base.filter(
      ex =>
        (!showArchived || ex.archived) &&
        (!noKit || ex.equipment === 'Bodyweight') &&
        (!onlyMine || ex.isCustom) &&
        (types.length === 0 || types.includes(ex.exerciseType))
    );
  }, [
    allExercises,
    query,
    muscles,
    equipment,
    levels,
    myGymOnly,
    activeGym,
    showArchived,
    sortBeginnerFirst,
    noKit,
    onlyMine,
    types,
  ]);

  const visibleTotal = useMemo(
    () => allExercises.filter(e => !e.deleted && !e.archived).length,
    [allExercises]
  );

  const sheetFilterCount =
    (types.length ? 1 : 0) +
    (equipment.length ? 1 : 0) +
    (levels.length ? 1 : 0) +
    (noKit ? 1 : 0) +
    (onlyMine ? 1 : 0) +
    (showArchived ? 1 : 0) +
    (myGymOnly ? 1 : 0);
  const anyFilter = sheetFilterCount > 0 || muscles.length > 0 || query.trim().length > 0;

  const groups = useMemo<ExerciseGroup[]>(() => {
    const by = new Map<MuscleId, ExerciseDefinition[]>();
    for (const ex of results) {
      const list = by.get(ex.primaryMuscle) ?? [];
      list.push(ex);
      by.set(ex.primaryMuscle, list);
    }
    return MUSCLE_ORDER.filter(m => by.has(m))
      .sort((a, b) => {
        const wa = muscles.includes(a) ? 0 : 1;
        const wb = muscles.includes(b) ? 0 : 1;
        return wa - wb || MUSCLE_ORDER.indexOf(a) - MUSCLE_ORDER.indexOf(b);
      })
      .map(m => ({ muscle: m, label: MUSCLE_LABELS.get(m) ?? m, items: by.get(m) ?? [] }));
  }, [results, muscles]);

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
    if (
      query ||
      muscles.length ||
      equipment.length ||
      levels.length ||
      types.length ||
      noKit ||
      onlyMine ||
      recentIds.length === 0
    ) {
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
    noKit,
    onlyMine,
    query,
    recentIds,
    showArchived,
    types.length,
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

  const clearFilters = () => {
    setQuery('');
    setMuscles([]);
    setTypes([]);
    setEquipment([]);
    setNoKit(false);
    setLevels([]);
    setMyGymOnly(false);
    setOnlyMine(false);
    setShowArchived(false);
    setSheet(null);
  };
  const clearSheetFilters = () => {
    setTypes([]);
    setEquipment([]);
    setNoKit(false);
    setLevels([]);
    setMyGymOnly(false);
    setOnlyMine(false);
    setShowArchived(false);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const past = e.nativeEvent.contentOffset.y > TOP_BUTTON_AFTER;
    setShowTop(prev => (prev === past ? prev : past));
  };

  // By area: a single muscle, a whole zone, or a custom multi-pick (from initialMuscles)
  const areaLabel = useMemo(() => {
    if (muscles.length === 0) return 'By area';
    if (muscles.length === 1) return MUSCLE_LABELS.get(muscles[0]) ?? 'By area';
    const zone = MUSCLE_ZONES.find(
      z => z.muscles.length === muscles.length && z.muscles.every(m => muscles.includes(m))
    );
    return zone ? zone.label : `Area (${muscles.length})`;
  }, [muscles]);

  // Same active filters as the list, so By area counts match what the list shows for that area
  const countFor = useCallback(
    (ms: MuscleId[]) =>
      countExercisesForMuscles(allExercises, ms, {
        query,
        equipment,
        levels,
        myGymOnly,
        gym: activeGym,
        showArchived,
        noKit,
        onlyMine,
        types,
      }),
    [
      allExercises,
      query,
      equipment,
      levels,
      myGymOnly,
      activeGym,
      showArchived,
      noKit,
      onlyMine,
      types,
    ]
  );

  const subtitle =
    results.length === visibleTotal
      ? `${visibleTotal} exercises in your library`
      : `${results.length} of ${visibleTotal} exercises`;

  const removable: { key: string; label: string; onRemove: () => void }[] = [];
  if (types.length)
    removable.push({
      key: 'type',
      label: types.map(t => TYPE_LABELS.find(x => x.id === t)?.label ?? t).join(', '),
      onRemove: () => setTypes([]),
    });
  if (noKit) removable.push({ key: 'nokit', label: 'No kit', onRemove: () => setNoKit(false) });
  if (equipment.length)
    removable.push({
      key: 'equip',
      label: equipment.join(', '),
      onRemove: () => setEquipment([]),
    });
  if (levels.length)
    removable.push({ key: 'level', label: levels.join(', '), onRemove: () => setLevels([]) });
  if (myGymOnly)
    removable.push({ key: 'gym', label: 'My gym', onRemove: () => setMyGymOnly(false) });
  if (onlyMine)
    removable.push({ key: 'mine', label: 'Created by you', onRemove: () => setOnlyMine(false) });
  if (showArchived)
    removable.push({ key: 'arch', label: 'Archived', onRemove: () => setShowArchived(false) });

  const createButton =
    mode === 'browse' && onOpenCustomExercise ? (
      <HeaderIconButton
        icon="add"
        label="Create custom exercise"
        onPress={() => onOpenCustomExercise(query)}
      />
    ) : null;

  const listHeader = (
    <View style={styles.listHeader}>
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
    </View>
  );

  return (
    <View style={styles.root} testID="exercise-library-screen">
      {!hideHeader ? (
        <SubScreenHeader
          title={mode === 'pick' ? 'Select exercises' : 'Exercises'}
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
                {createButton}
              </View>
            ) : null
          }
        />
      ) : null}

      {mode === 'browse' ? headerNav : null}

      <View style={styles.searchSection}>
        <Text style={styles.subtitle} testID="library-subtitle">
          {subtitle}
        </Text>
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search exercises"
              placeholderTextColor={Colors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search exercises"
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
            label={areaLabel}
            hitTarget
            selected={muscles.length > 0}
            tone={muscles.length > 0 ? 'trainingSolid' : 'neutral'}
            onPress={() => setSheet('area')}
            testID="library-area-chip"
          />
          <Chip
            label={sheetFilterCount ? `Filters · ${sheetFilterCount}` : 'Filters'}
            icon="options-outline"
            hitTarget
            selected={sheetFilterCount > 0}
            tone={sheetFilterCount > 0 ? 'trainingSolid' : 'neutral'}
            onPress={() => setSheet('filters')}
            testID="library-filters-chip"
          />
          {removable.map(r => (
            <Chip
              key={r.key}
              label={r.label}
              icon="close"
              hitTarget
              selected
              tone="training"
              onPress={r.onRemove}
            />
          ))}
          {anyFilter && !(query.trim() && sheetFilterCount === 0 && muscles.length === 0) ? (
            <Chip label="Clear filters" hitTarget onPress={clearFilters} />
          ) : null}
        </ScrollView>
      </View>

      {results.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="search-outline"
            title="No exercises found"
            body="Try a different search or clear your filters."
            actions={[
              ...(anyFilter
                ? [
                    {
                      label: 'Clear filters',
                      variant: 'secondary' as const,
                      onPress: clearFilters,
                    },
                  ]
                : []),
              ...(onOpenCustomExercise
                ? [
                    {
                      label: query.trim() ? `Create “${query.trim()}”` : 'Create custom exercise',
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
          ref={listRef}
          data={groups}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          keyExtractor={g => g.muscle}
          initialNumToRender={6}
          windowSize={7}
          onScroll={onScroll}
          scrollEventThrottle={64}
          contentContainerStyle={[
            styles.listContent,
            mode === 'pick' && selectedIds.length > 0 && styles.listWithStickyBar,
          ]}
          ListHeaderComponent={listHeader}
          renderItem={({ item }) => (
            <View style={styles.group} testID={`library-group-${item.muscle}`}>
              <View style={styles.groupHead}>
                <Text style={styles.sectionCap}>{item.label.toUpperCase()}</Text>
                <Text style={styles.groupCount}>{item.items.length}</Text>
              </View>
              <View style={styles.groupCard}>
                {item.items.map((ex, i) => (
                  <ExerciseRow
                    key={ex.id}
                    exercise={ex}
                    grouped
                    divider={i > 0}
                    pickMode={mode === 'pick'}
                    selected={selectedIds.includes(ex.id)}
                    onPress={handleRowPress}
                  />
                ))}
              </View>
            </View>
          )}
        />
      )}

      {showTop ? (
        <PressableScale
          onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Back to top"
          style={[styles.topBtn, mode === 'pick' && selectedIds.length > 0 && styles.topBtnPick]}
        >
          <Ionicons name="arrow-up" size={20} color={Colors.training} />
        </PressableScale>
      ) : null}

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

      <BottomSheet visible={sheet === 'area'} onClose={() => setSheet(null)} title="By area">
        {MUSCLE_ZONES.map(zone => {
          const zoneCount = countFor(zone.muscles);
          const zoneOn =
            muscles.length === zone.muscles.length && zone.muscles.every(m => muscles.includes(m));
          if (zone.muscles.length === 1) {
            const m = zone.muscles[0];
            return (
              <View key={zone.id} style={styles.areaGrid}>
                <AreaCard
                  label={MUSCLE_LABELS.get(m) ?? zone.label}
                  count={zoneCount}
                  on={zoneOn}
                  onPress={() => {
                    setMuscles([m]);
                    setSheet(null);
                  }}
                />
              </View>
            );
          }
          return (
            <View key={zone.id} style={styles.areaBlock}>
              <View style={styles.areaHead}>
                <Text style={styles.sectionCap}>{zone.label.toUpperCase()}</Text>
                <PressableScale
                  onPress={() => {
                    setMuscles([...zone.muscles]);
                    setSheet(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`All ${zone.label}, ${zoneCount} exercises`}
                  style={styles.areaAll}
                >
                  <Text style={styles.areaAllText}>All · {zoneCount}</Text>
                </PressableScale>
              </View>
              <View style={styles.areaGrid}>
                {zone.muscles.map(m => (
                  <AreaCard
                    key={m}
                    label={MUSCLE_LABELS.get(m) ?? m}
                    count={countFor([m])}
                    on={muscles.length === 1 && muscles[0] === m}
                    onPress={() => {
                      setMuscles([m]);
                      setSheet(null);
                    }}
                  />
                ))}
              </View>
            </View>
          );
        })}
        {muscles.length > 0 ? (
          <View style={styles.sheetActions}>
            <Button
              label="Clear area"
              variant="ghost"
              fullWidth
              onPress={() => {
                setMuscles([]);
                setSheet(null);
              }}
            />
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={sheet === 'filters'} onClose={() => setSheet(null)} title="Filters">
        <Text style={styles.sheetLabel}>Type</Text>
        <View style={styles.sheetChips}>
          {TYPE_LABELS.map(t => (
            <Chip
              key={t.id}
              label={t.label}
              hitTarget
              selected={types.includes(t.id)}
              tone={types.includes(t.id) ? 'trainingSolid' : 'neutral'}
              onPress={() => setTypes(prev => toggleIn(prev, t.id))}
            />
          ))}
        </View>
        <Text style={styles.sheetLabel}>Equipment</Text>
        <View style={styles.sheetChips}>
          <Chip
            label="No kit"
            hitTarget
            selected={noKit}
            tone={noKit ? 'trainingSolid' : 'neutral'}
            onPress={() => setNoKit(prev => !prev)}
          />
          {EQUIPMENT_LIST.map(eq => (
            <Chip
              key={eq}
              label={eq}
              hitTarget
              selected={equipment.includes(eq)}
              tone={equipment.includes(eq) ? 'trainingSolid' : 'neutral'}
              onPress={() => setEquipment(prev => toggleIn(prev, eq))}
            />
          ))}
        </View>
        <Text style={styles.sheetLabel}>Level</Text>
        <View style={styles.sheetChips}>
          {LEVEL_LIST.map(lvl => (
            <Chip
              key={lvl}
              label={lvl}
              hitTarget
              selected={levels.includes(lvl)}
              tone={levels.includes(lvl) ? 'trainingSolid' : 'neutral'}
              onPress={() => setLevels(prev => toggleIn(prev, lvl))}
            />
          ))}
        </View>
        <Text style={styles.sheetLabel}>Show</Text>
        <View style={styles.sheetChips}>
          <Chip
            label="My gym"
            hitTarget
            selected={myGymOnly}
            tone={myGymOnly ? 'trainingSolid' : 'neutral'}
            onPress={() => setMyGymOnly(prev => !prev)}
            testID="library-my-gym-chip"
          />
          <Chip
            label="Beginner first"
            hitTarget
            selected={sortBeginnerFirst}
            tone={sortBeginnerFirst ? 'trainingSolid' : 'neutral'}
            onPress={() => setSortBeginnerFirst(prev => !prev)}
            testID="library-beginner-first-chip"
          />
          <Chip
            label="Created by you"
            hitTarget
            selected={onlyMine}
            tone={onlyMine ? 'trainingSolid' : 'neutral'}
            onPress={() => setOnlyMine(prev => !prev)}
          />
          {mode === 'browse' ? (
            <Chip
              label="Archived"
              hitTarget
              selected={showArchived}
              tone={showArchived ? 'trainingSolid' : 'neutral'}
              onPress={() => setShowArchived(prev => !prev)}
            />
          ) : null}
        </View>
        <View style={styles.sheetActions}>
          <Button
            label={`${results.length} ${results.length === 1 ? 'exercise' : 'exercises'} in your library`}
            variant="training"
            fullWidth
            onPress={() => setSheet(null)}
            testID="library-filters-done"
          />
          <PressableScale
            onPress={clearSheetFilters}
            accessibilityRole="button"
            accessibilityLabel="Clear filters"
            style={styles.clearLink}
          >
            <Text style={styles.clearLinkText}>Clear filters</Text>
          </PressableScale>
        </View>
      </BottomSheet>
    </View>
  );
};

const AreaCard: React.FC<{
  label: string;
  count: number;
  on: boolean;
  onPress: () => void;
}> = ({ label, count, on, onPress }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected: on }}
    accessibilityLabel={`${label}, ${count} ${count === 1 ? 'exercise' : 'exercises'}`}
    style={[styles.areaCard, on && styles.areaCardOn]}
  >
    <Text style={[styles.areaCardTitle, on && styles.areaCardTitleOn]}>{label}</Text>
    <Text style={styles.areaCardSub}>
      {count} {count === 1 ? 'exercise' : 'exercises'}
    </Text>
  </PressableScale>
);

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
  subtitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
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
    gap: 12,
  },
  recentWrap: {
    gap: 8,
    paddingBottom: 4,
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
  group: {
    marginTop: 14,
    gap: 8,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  groupCount: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  groupCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  emptyWrap: {
    padding: 16,
  },
  topBtn: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  topBtnPick: {
    bottom: 96,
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
  sheetLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
    marginTop: 14,
    marginBottom: 8,
  },
  sheetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sheetActions: {
    marginTop: 18,
    gap: 4,
  },
  clearLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearLinkText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.danger,
  },
  areaBlock: {
    marginTop: 12,
  },
  areaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  areaAll: {
    minHeight: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  areaAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  areaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  areaCard: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    justifyContent: 'center',
  },
  areaCardOn: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.training,
  },
  areaCardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  areaCardTitleOn: {
    color: Colors.trainingDark,
  },
  areaCardSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
