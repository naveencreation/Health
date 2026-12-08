import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { useBackHandler } from '@/navigation/OverlayContext';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useStartWorkout } from '../hooks/useStartWorkout';
import {
  ExerciseDefinition,
  MuscleId,
  TrainingHubRoute,
  TrainingProgram,
} from '../types/training.types';
import { TrainingDashboardScreen, DashboardNavParams } from './TrainingDashboardScreen';
import { ExerciseLibraryScreen } from './ExerciseLibraryScreen';
import { ExerciseDetailScreen } from './ExerciseDetailScreen';
import { BodyMapExplorerScreen } from './BodyMapExplorerScreen';
import { CustomExerciseScreen } from './CustomExerciseScreen';
import { MuscleHeatmapScreen } from './MuscleHeatmapScreen';
import { RoutinesProgramsScreen } from './RoutinesProgramsScreen';
import { RoutineEditorScreen } from './RoutineEditorScreen';
import { ProgramDetailScreen } from './ProgramDetailScreen';
import { WorkoutHistoryScreen } from './WorkoutHistoryScreen';
import { SessionDetailScreen } from './SessionDetailScreen';
import { StrengthAnalyticsScreen } from './StrengthAnalyticsScreen';
import { ExerciseProgressScreen } from './ExerciseProgressScreen';
import { TrainingToolsScreen } from './TrainingToolsScreen';
import { TrainingSettingsScreen } from './TrainingSettingsScreen';
import { GymProfilesScreen } from './GymProfilesScreen';
import { GymProfileEditorScreen } from './GymProfileEditorScreen';
import { ExerciseLicencesScreen } from './ExerciseLicencesScreen';

interface HubStackEntry {
  route: TrainingHubRoute;
  exerciseId?: string;
  routineId?: string;
  sessionId?: string;
  gymId?: string;
  program?: TrainingProgram;
  muscles?: MuscleId[];
  myGymOnly?: boolean;
  beginnerFirst?: boolean;
  initialExerciseId?: string;
  initialSegment?: 'routines' | 'programs';
  initialCustomName?: string;
}

type TabRoute = 'dashboard' | 'library' | 'routines' | 'history' | 'progress' | 'tools';

const ROOT_TABS: {
  route: TabRoute;
  label: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { route: 'dashboard', label: 'Overview', title: 'Gym & Training', icon: 'grid-outline' },
  { route: 'library', label: 'Library', title: 'Exercise library', icon: 'library-outline' },
  { route: 'routines', label: 'Routines', title: 'Routines & programs', icon: 'clipboard-outline' },
  { route: 'history', label: 'History', title: 'Workout history', icon: 'calendar-outline' },
  { route: 'progress', label: 'Progress', title: 'Progress', icon: 'trending-up-outline' },
  { route: 'tools', label: 'Tools', title: 'Tools', icon: 'construct-outline' },
];

const isTabRoute = (route: TrainingHubRoute): route is TabRoute =>
  ROOT_TABS.some(t => t.route === route);

/** Back-button label for a screen opened from `parent` (a sub-screen's own header uses it). */
const BACK_LABELS: Partial<Record<TrainingHubRoute, string>> = {
  dashboard: 'Back to overview',
  library: 'Back to library',
  routines: 'Back to routines',
  history: 'Back to history',
  progress: 'Back to progress',
  tools: 'Back to tools',
  exerciseDetail: 'Back to exercise',
  bodyMap: 'Back to body map',
  muscleHeatmap: 'Back to heatmap',
  settings: 'Back to settings',
  routineEditor: 'Back to routine',
  programDetail: 'Back to program',
};

export interface TrainingHubScreenProps {
  onBack: () => void;
  initialScreen?: TrainingHubRoute;
  /** Session opened when `initialScreen` is `sessionDetail`. */
  initialSessionId?: string;
}

/**
 * Training module host. A tab route (Overview, Library, ...) is the base screen; every deeper
 * screen slides in over it (the base stays mounted, so Back keeps its search, filters and scroll).
 * Hardware Back closes the top layer, then returns a non-Overview tab to Overview, then exits.
 */
export const TrainingHubScreen: React.FC<TrainingHubScreenProps> = ({
  onBack,
  initialScreen,
  initialSessionId,
}) => {
  const { routines, saveRoutine, customExercises } = useTraining();
  const { draft, addExercise } = useTrainingSession();
  const { start } = useStartWorkout();
  const { width } = useWindowDimensions();
  const screenWidth = Math.min(width, 480);

  const [root, setRoot] = useState<HubStackEntry>(() => ({
    route: initialScreen ?? 'dashboard',
    sessionId: initialSessionId,
  }));
  const [entries, setEntries] = useState<Record<string, HubStackEntry>>({});
  const layerCounter = useRef(0);
  const layers = useSubScreenStack<string>();
  const openLayer = layers.open;
  // Opened straight onto a deep screen (a session, the heatmap, settings): Back leaves the hub
  const deepLinked = useRef(!isTabRoute(root.route)).current;
  const rootIsTab = isTabRoute(root.route);

  const push = useCallback(
    (entry: HubStackEntry) => {
      const key = `${entry.route}-${++layerCounter.current}`;
      setEntries(prev => ({ ...prev, [key]: entry }));
      openLayer(key, { nested: true });
    },
    [openLayer]
  );

  const switchRootTab = useCallback((route: TabRoute, initialSegment?: 'routines' | 'programs') => {
    setRoot({ route, initialSegment });
  }, []);

  /** Dashboard shortcuts: a tab route switches tab, anything else slides in. */
  const navigateTo = useCallback(
    (route: TrainingHubRoute, params?: DashboardNavParams) => {
      if (isTabRoute(route)) switchRootTab(route, params?.segment);
      else
        push({
          route,
          sessionId: params?.sessionId,
          program: params?.program,
          exerciseId: params?.exerciseId,
        });
    },
    [push, switchRootTab]
  );

  useBackHandler(true, () => {
    if (!deepLinked && rootIsTab && root.route !== 'dashboard') {
      setRoot({ route: 'dashboard' });
    } else {
      onBack();
    }
    return true;
  });

  // Keep the active section pill in view
  const navScrollRef = useRef<ScrollView>(null);
  const pillX = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = pillX.current[root.route];
    if (x !== undefined)
      navScrollRef.current?.scrollTo?.({ x: Math.max(0, x - 16), animated: true });
  }, [root.route]);

  // "Start with this exercise": the exercise rides along in the start request, so it is added
  // even when the start only goes through after the conflict sheet
  const startWithExercise = (ex: ExerciseDefinition) => {
    start({ kind: 'empty', initialExercises: [ex] });
  };

  const renderScreen = (
    entry: HubStackEntry,
    opts: { pop: () => void; hideHeader: boolean; backLabel: string }
  ) => {
    const { pop, hideHeader, backLabel } = opts;
    switch (entry.route) {
      case 'dashboard':
        return (
          <TrainingDashboardScreen hideHeader={hideHeader} onBack={pop} onNavigate={navigateTo} />
        );
      case 'library':
        return (
          <ExerciseLibraryScreen
            hideHeader={hideHeader}
            backLabel={backLabel}
            initialMuscles={entry.muscles}
            initialMyGymOnly={entry.myGymOnly}
            beginnerFirst={entry.beginnerFirst}
            onBack={pop}
            onSelectExercise={ex => push({ route: 'exerciseDetail', exerciseId: ex.id })}
            onOpenBodyMap={() => push({ route: 'bodyMap' })}
            onOpenCustomExercise={name =>
              push({ route: 'customExercise', initialCustomName: name })
            }
          />
        );
      case 'exerciseDetail':
        return (
          <ExerciseDetailScreen
            exerciseId={entry.exerciseId ?? 'bench-press'}
            hasLiveWorkout={Boolean(draft)}
            backLabel={backLabel}
            onBack={pop}
            onStartWithExercise={startWithExercise}
            onAddToWorkout={ex => {
              if (addExercise(ex)) pop();
            }}
            onAddToRoutine={(ex, routineId) => {
              const target = routineId
                ? routines.find(r => r.id === routineId && !r.deleted && !r.archived)
                : routines.find(r => !r.deleted && !r.archived);
              if (target) {
                saveRoutine({
                  ...target,
                  exercises: [
                    ...target.exercises,
                    {
                      exerciseId: ex.id,
                      sets: 3,
                      repMin: 8,
                      repMax: 12,
                      restSec: ex.defaultRestSec ?? (ex.isCompound ? 120 : 90),
                    },
                  ],
                });
              } else {
                push({ route: 'routineEditor', initialExerciseId: ex.id });
              }
            }}
            onCreateRoutineWithExercise={ex =>
              push({ route: 'routineEditor', initialExerciseId: ex.id })
            }
            onOpenProgressChart={exId => push({ route: 'exerciseProgress', exerciseId: exId })}
            onEditCustomExercise={ex => push({ route: 'customExercise', exerciseId: ex.id })}
          />
        );
      case 'bodyMap':
        return (
          <BodyMapExplorerScreen
            backLabel={backLabel}
            onBack={pop}
            onShowExercises={(
              muscles: MuscleId[],
              opts2?: { myGymOnly?: boolean; beginnerFirst?: boolean }
            ) =>
              push({
                route: 'library',
                muscles,
                myGymOnly: opts2?.myGymOnly,
                beginnerFirst: opts2?.beginnerFirst ?? true,
              })
            }
          />
        );
      case 'customExercise':
        return (
          <CustomExerciseScreen
            backLabel={backLabel}
            initialName={entry.initialCustomName}
            initialExercise={customExercises.find(ex => ex.id === entry.exerciseId)}
            onBack={pop}
          />
        );
      case 'muscleHeatmap':
        return (
          <MuscleHeatmapScreen
            onBack={pop}
            onBrowseMuscle={muscle => push({ route: 'library', muscles: [muscle] })}
          />
        );
      case 'routines':
        return (
          <RoutinesProgramsScreen
            key={entry.initialSegment ?? 'routines'}
            initialTab={entry.initialSegment}
            hideHeader={hideHeader}
            backLabel={backLabel}
            onBack={pop}
            onCreateRoutine={() => push({ route: 'routineEditor' })}
            onEditRoutine={routineId => push({ route: 'routineEditor', routineId })}
            onOpenProgram={program => push({ route: 'programDetail', program })}
          />
        );
      case 'routineEditor':
        return (
          <RoutineEditorScreen
            backLabel={backLabel}
            routineId={entry.routineId}
            initialExerciseId={entry.initialExerciseId}
            onBack={pop}
          />
        );
      case 'programDetail':
        return entry.program ? (
          <ProgramDetailScreen program={entry.program} backLabel={backLabel} onBack={pop} />
        ) : (
          <TrainingDashboardScreen hideHeader={hideHeader} onBack={pop} onNavigate={navigateTo} />
        );
      case 'history':
        return (
          <WorkoutHistoryScreen
            hideHeader={hideHeader}
            onBack={pop}
            onSelectSession={sessionId => push({ route: 'sessionDetail', sessionId })}
          />
        );
      case 'sessionDetail':
        return <SessionDetailScreen sessionId={entry.sessionId ?? ''} onBack={pop} />;
      case 'progress':
        return (
          <StrengthAnalyticsScreen
            hideHeader={hideHeader}
            onBack={pop}
            onSelectExerciseProgress={exId => push({ route: 'exerciseProgress', exerciseId: exId })}
            onOpenHeatmap={() => push({ route: 'muscleHeatmap' })}
          />
        );
      case 'exerciseProgress':
        return (
          <ExerciseProgressScreen exerciseId={entry.exerciseId ?? 'bench-press'} onBack={pop} />
        );
      case 'tools':
        return <TrainingToolsScreen hideHeader={hideHeader} onBack={pop} />;
      case 'settings':
        return (
          <TrainingSettingsScreen
            hideHeader={hideHeader}
            onBack={pop}
            onOpenGymProfiles={() => push({ route: 'gymProfiles' })}
            onOpenLicences={() => push({ route: 'licences' })}
          />
        );
      case 'gymProfiles':
        return (
          <GymProfilesScreen
            onBack={pop}
            onCreateGym={() => push({ route: 'gymEditor' })}
            onEditGym={gymId => push({ route: 'gymEditor', gymId })}
          />
        );
      case 'gymEditor':
        return <GymProfileEditorScreen gymId={entry.gymId} onBack={pop} />;
      case 'licences':
        return <ExerciseLicencesScreen onBack={pop} />;
    }
  };

  const activeTab = ROOT_TABS.find(t => t.route === root.route);
  const hasLayers = layers.stack.length > 0;

  return (
    <View style={styles.root} testID="training-hub-screen">
      {rootIsTab ? (
        <>
          <SubScreenHeader
            title={activeTab?.title ?? 'Training'}
            onBack={onBack}
            backLabel="Back to Today"
            right={
              <View style={styles.headerActions}>
                <HeaderIconButton
                  icon="calendar-outline"
                  label="Workout history"
                  onPress={() => switchRootTab('history')}
                />
                <HeaderIconButton
                  icon="settings-outline"
                  label="Training settings"
                  onPress={() => push({ route: 'settings' })}
                />
              </View>
            }
          />
          <View style={styles.internalNavWrap}>
            <ScrollView
              ref={navScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.internalNavRow}
              accessibilityRole="tablist"
            >
              {ROOT_TABS.map(tab => {
                const active = root.route === tab.route;
                return (
                  <PressableScale
                    key={tab.route}
                    onPress={() => switchRootTab(tab.route)}
                    onLayout={e => {
                      pillX.current[tab.route] = e.nativeEvent.layout.x;
                    }}
                    style={[styles.navPill, active && styles.navPillActive]}
                    accessibilityRole="tab"
                    accessibilityLabel={tab.label}
                    accessibilityState={{ selected: active }}
                    testID={`hub-tab-${tab.route}`}
                  >
                    <Ionicons
                      name={tab.icon}
                      size={18}
                      color={active ? Colors.onPrimary : Colors.textSecondary}
                    />
                    <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                      {tab.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </View>
        </>
      ) : null}

      <View
        style={styles.screenArea}
        importantForAccessibility={hasLayers ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={hasLayers}
      >
        {renderScreen(root, {
          pop: onBack,
          hideHeader: rootIsTab,
          backLabel: 'Back to Today',
        })}
      </View>

      {layers.stack.map((key, index) => {
        const entry = entries[key];
        if (!entry) return null;
        const parent = index === 0 ? root : entries[layers.stack[index - 1]];
        const isTop = index === layers.stack.length - 1;
        return (
          <SlideInSubScreen
            key={key}
            zIndex={10 + index}
            screenWidth={screenWidth}
            isClosing={layers.closing === key}
            onClosed={() => {
              layers.handleClosed(key);
              setEntries(prev => {
                const next = { ...prev };
                delete next[key];
                return next;
              });
            }}
          >
            <View
              style={styles.screenArea}
              importantForAccessibility={isTop ? 'auto' : 'no-hide-descendants'}
            >
              {renderScreen(entry, {
                pop: layers.close,
                hideHeader: false,
                backLabel: (parent && BACK_LABELS[parent.route]) ?? 'Back',
              })}
            </View>
          </SlideInSubScreen>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  screenArea: {
    flex: 1,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  internalNavWrap: {
    backgroundColor: Colors.background,
  },
  internalNavRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  navPillActive: {
    backgroundColor: Colors.training,
    borderColor: Colors.training,
  },
  navLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    color: Colors.textSecondary,
  },
  navLabelActive: {
    color: Colors.onPrimary,
  },
});
