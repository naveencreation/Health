import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Platform,
  useWindowDimensions,
  AppState,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { KeyboardProvider, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { HealthProvider } from '@/context/HealthContext';
import { useAuth, useGoals, useDailyLog } from '@/context';
import {
  OverlayProvider,
  OverlayCoverView,
  useOverlayActions,
  useOverlayState,
  useBackHandler,
  OverlayHost,
  FoodDetailLayer,
} from '@/navigation';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import {
  NotificationService,
  NotificationScheduler,
  buildSyncOptions,
  resolveNotificationTarget,
} from '@/services/notifications';
import { Monitoring } from '@/services/monitoring';
import type { NotificationResponse } from '@/services/notifications/expoNotifications';
import { FirstMealWalkthrough } from '@/features/onboarding';
import {
  TrainingProvider,
  TrainingSessionProvider,
  useTrainingSession,
  ActiveWorkoutPill,
  LiveSessionLayer,
  StartConflictHost,
} from '@/features/training';
import { useTraining } from '@/features/training/hooks/useTraining';
import { trainingReminderWeekdays } from '@/features/training/services/schedule';

import { WelcomeScreen, TodayScreen, AnalyticsScreen, ProfileScreen } from '@/screens';

import { BottomNavBar, TabType, ErrorBoundary, AppLoadingScreen, RiaChatModal } from '@/components';
import { BASE_BAR_HEIGHT } from '@/components/navigation/BottomNavBar';

SplashScreen.preventAutoHideAsync();

/**
 * Web only: register the weighted family names used by src/theme/typography.ts from the bundled
 * TTFs. Native gets them from the expo-font config plugin. Poppins names intentionally alias the
 * matching Urbanist weight. Non-blocking: text renders in the fallback stack until loaded.
 */
function loadWebFonts() {
  Font.loadAsync({
    Urbanist_400Regular: require('./assets/fonts/Urbanist_400Regular.ttf'),
    Urbanist_500Medium: require('./assets/fonts/Urbanist_500Medium.ttf'),
    Urbanist_600SemiBold: require('./assets/fonts/Urbanist_600SemiBold.ttf'),
    Urbanist_700Bold: require('./assets/fonts/Urbanist_700Bold.ttf'),
    Urbanist_800ExtraBold: require('./assets/fonts/Urbanist_800ExtraBold.ttf'),
    Poppins_400Regular: require('./assets/fonts/Urbanist_400Regular.ttf'),
    Poppins_500Medium: require('./assets/fonts/Urbanist_500Medium.ttf'),
    Poppins_600SemiBold: require('./assets/fonts/Urbanist_600SemiBold.ttf'),
    Poppins_700Bold: require('./assets/fonts/Urbanist_700Bold.ttf'),
    Kurale_400Regular: require('./assets/fonts/Kurale_400Regular.ttf'),
  }).catch(() => {});
}

/**
 * Plans the OS reminders from today's log, goals and the training schedule. It owns those
 * subscriptions so a water tap or an overlay opening does not re-render MainApp and the active tab.
 */
const NotificationSyncer: React.FC = () => {
  const { userGoals } = useGoals();
  const { dailyLogs, todayStr } = useDailyLog();
  const { isAuthenticated, currentUser } = useAuth();
  const { activeProgram, isHydrated } = useTraining();
  const scheduledTrainingWeekdays = useMemo(
    () => trainingReminderWeekdays(activeProgram),
    [activeProgram]
  );
  const skippedTrainingDate = activeProgram?.skippedDate;

  // Plan reminders from today's log, not the date being browsed
  const todayLog = dailyLogs[todayStr];
  const { streakDays, waterGoalMl, stepGoal } = userGoals;
  const syncNotifications = useCallback(
    (reason: string) => {
      if (!isAuthenticated || !isHydrated) return;
      NotificationScheduler.syncSchedules({
        ...buildSyncOptions(
          todayLog,
          { streakDays, waterGoalMl, stepGoal },
          currentUser?.id,
          scheduledTrainingWeekdays,
          skippedTrainingDate
        ),
        reason,
      }).catch(() => {});
    },
    [
      isAuthenticated,
      isHydrated,
      todayLog,
      streakDays,
      waterGoalMl,
      stepGoal,
      currentUser?.id,
      scheduledTrainingWeekdays,
      skippedTrainingDate,
    ]
  );

  // Trigger on data changes, login status change, or initial load
  // Debounced so rapid edits (water taps) don't reschedule the OS alarms each time
  const lastAuthKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const authKey = `${isAuthenticated}:${currentUser?.id ?? ''}`;
    const authChanged = lastAuthKeyRef.current !== authKey;
    lastAuthKeyRef.current = authKey;
    if (authChanged) {
      syncNotifications('data_or_auth_change');
      return;
    }
    const t = setTimeout(() => syncNotifications('data_or_auth_change'), 2000);
    return () => clearTimeout(t);
  }, [syncNotifications, isAuthenticated, currentUser?.id]);

  // Trigger on AppState change to active (cold start, foregrounding, timezone/date rollover)
  useEffect(() => {
    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        syncNotifications('app_state_active');
      }
    });
    return () => {
      appStateSub.remove();
    };
  }, [syncNotifications]);

  return null;
};

interface NotificationRouterProps {
  /** Cold start from a reminder tap: route once the main app (not Welcome/loading) is showing */
  canRouteLaunch: boolean;
  onShowToday: () => void;
}

/**
 * Routes notification taps. It owns the training-draft subscription, so draft edits during a
 * workout do not re-render MainApp.
 */
const NotificationRouter: React.FC<NotificationRouterProps> = ({ canRouteLaunch, onShowToday }) => {
  const { openModal } = useOverlayActions();
  const { draft, draftHydrated, expand, minimize } = useTrainingSession();

  // Read through a ref so the notification listener is not re-subscribed on every draft change
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const draftHydratedRef = useRef(draftHydrated);
  useEffect(() => {
    draftHydratedRef.current = draftHydrated;
  }, [draftHydrated]);
  // A rest_done tap that arrived before the saved draft was read (cold start)
  const deferredRestDoneRef = useRef<NotificationResponse | null>(null);

  // Identifier of the last routed tap; stops the launch response being routed twice
  const lastRoutedIdRef = useRef<string | null>(null);
  const routeNotification = useCallback(
    (response: NotificationResponse) => {
      lastRoutedIdRef.current = response.notification.request.identifier;
      const target = resolveNotificationTarget(response.notification.request.content.data);
      if (!target) return;
      if (
        target.screen === 'training' &&
        target.mode === 'rest_done' &&
        !draftHydratedRef.current
      ) {
        deferredRestDoneRef.current = response;
        return;
      }
      const resumesLiveWorkout =
        target.screen === 'training' && target.mode === 'rest_done' && Boolean(draftRef.current);
      // The expanded live layer covers everything below it: get it out of the way first
      if (!resumesLiveWorkout && draftRef.current) minimize();
      switch (target.screen) {
        case 'foodVision':
          openModal({ type: 'foodVision', initialMeal: target.mealSlot });
          break;
        case 'water':
          openModal({ type: 'waterTracker' });
          break;
        case 'weight':
          openModal({ type: 'weightTracker' });
          break;
        case 'today':
          onShowToday();
          break;
        case 'training':
          if (resumesLiveWorkout) {
            expand();
          } else {
            openModal({ type: 'trainingHub' });
          }
          break;
      }
    },
    [expand, minimize, openModal, onShowToday]
  );

  useEffect(() => {
    if (!draftHydrated || !deferredRestDoneRef.current) return;
    const deferred = deferredRestDoneRef.current;
    deferredRestDoneRef.current = null;
    // draftRef is synced in an effect that runs before this one (declared earlier)
    routeNotification(deferred);
  }, [draftHydrated, routeNotification]);

  // Initialize native notifications & listen for user notification interactions (Tap Routing)
  useEffect(() => {
    NotificationService.initialize();

    const subscription = NotificationService.addResponseListener(routeNotification);

    return () => {
      subscription.remove();
    };
  }, [routeNotification]);

  useEffect(() => {
    if (!canRouteLaunch) return;
    NotificationService.getLaunchResponse().then(r => {
      if (r && r.notification.request.identifier !== lastRoutedIdRef.current) routeNotification(r);
    });
  }, [canRouteLaunch, routeNotification]);

  return null;
};

/** Hides the floating workout pill while a full-screen camera or detail overlay is open. */
const WorkoutPillGate: React.FC = () => {
  const { activeModal } = useOverlayState();
  return (
    <ActiveWorkoutPill
      hidden={
        activeModal?.type === 'foodVision' ||
        activeModal?.type === 'barcodeScanner' ||
        activeModal?.type === 'foodDetail'
      }
    />
  );
};

/** Dims the tab bar with the Ria sheet's own timing, and swallows its taps while the sheet is up. */
const TabBarScrim: React.FC<{ open: boolean }> = ({ open }) => {
  const progress = useSharedValue(0);
  const [mounted, setMounted] = useState(open);
  // Adjusted while rendering so the first frame already has the scrim in the tree
  if (open && !mounted) setMounted(true);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const finishExit = useCallback(() => {
    if (!openRef.current) setMounted(false);
  }, []);
  useEffect(() => {
    if (open) {
      progress.set(
        withTiming(1, { duration: MotionDurations.sheet, easing: MotionCurves.decelerate })
      );
      return;
    }
    progress.set(
      withTiming(
        0,
        { duration: MotionDurations.emphasized, easing: MotionCurves.easeIn },
        finished => {
          if (finished) runOnJS(finishExit)();
        }
      )
    );
  }, [open, progress, finishExit]);
  const style = useAnimatedStyle(() => ({ opacity: progress.value }));
  if (!mounted) return null;
  return (
    <Animated.View
      style={[styles.tabBarScrim, style]}
      pointerEvents={open ? 'auto' : 'none'}
      accessible={false}
    />
  );
};

interface TabBarHostProps {
  activeTab: TabType;
  isRiaSheetOpen: boolean;
  onTabChange: (tab: TabType) => void;
}

/**
 * The bottom bar. It stays mounted for the whole session (food detail slides over it), and on
 * the Nomzo tab it slides away in step with the keyboard so the composer settles on the keyboard.
 */
const TabBarHost: React.FC<TabBarHostProps> = ({ activeTab, isRiaSheetOpen, onTabChange }) => {
  const { openModal } = useOverlayActions();
  const { draft, minimize } = useTrainingSession();
  const insets = useSafeAreaInsets();
  const { progress } = useReanimatedKeyboardAnimation();
  const fullHeight = BASE_BAR_HEIGHT + insets.bottom;
  const collapsesWithKeyboard = activeTab === 'ria';

  const handleOpenFoodVision = useCallback(() => {
    if (draft) minimize();
    openModal({ type: 'foodVision' });
  }, [draft, minimize, openModal]);

  // The bar's top edge rides the shrinking container, so it slides down with the keyboard
  const shellStyle = useAnimatedStyle(() => {
    const p = collapsesWithKeyboard ? progress.value : 0;
    return {
      height: fullHeight * (1 - p),
      pointerEvents: p > 0.5 ? 'none' : 'auto',
    };
  });

  return (
    <OverlayCoverView coveredBy={modal => modal.type === 'foodDetail'}>
      <Animated.View style={[styles.tabBarShell, shellStyle]}>
        <View>
          <BottomNavBar
            activeTab={activeTab}
            onTabChange={onTabChange}
            onOpenFoodVision={handleOpenFoodVision}
          />
          {/* Nomzo's history and confirm sheets dim the tab bar too and swallow its taps */}
          {activeTab === 'ria' ? <TabBarScrim open={isRiaSheetOpen} /> : null}
        </View>
      </Animated.View>
    </OverlayCoverView>
  );
};

// The tabs mount once the brand reveal has finished (the flame glide ends at about 680 ms), so
// their first render does not stutter it; the loading screen then shows until 950 ms.
const LOADER_REVEAL_MS = 700;
const LOADER_MIN_DISPLAY_MS = 950;

function MainApp() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const { closeModal } = useOverlayActions();
  const [activeTab, setActiveTab] = useState<TabType>('today');
  // Insights asks Profile to open My goals as it mounts
  const [openGoalsInProfile, setOpenGoalsInProfile] = useState(false);

  // Ref mirrors activeTab so callbacks never need activeTab in deps
  const activeTabRef = useRef<TabType>('today');
  const scrollOffsetsRef = useRef<Record<'today' | 'analytics' | 'profile', number>>({
    today: 0,
    analytics: 0,
    profile: 0,
  });
  const todayScrollRef = useRef<ScrollView>(null);
  const analyticsScrollRef = useRef<ScrollView>(null);
  const profileScrollRef = useRef<ScrollView>(null);

  // Keep refs in sync with state & log screen view
  useEffect(() => {
    activeTabRef.current = activeTab;
    Monitoring.logScreenView(activeTab);
  }, [activeTab]);

  const [isRiaSheetOpen, setIsRiaSheetOpen] = useState(false);

  const handleShowToday = useCallback(() => setActiveTab('today'), []);

  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'welcome' | 'signin'>('signin');
  const [isOnboardingActive, setIsOnboardingActive] = useState(false);
  const { width: screenWidth } = useWindowDimensions();

  useEffect(() => {
    // Fonts are natively bundled into APK/app binary assets (0ms load time)
    requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      loadWebFonts();
      // 1. Google Fonts CDN links with preconnect for optimal speed
      const linkId = 'calori-google-fonts';
      if (!document.getElementById(linkId)) {
        const preconnect1 = document.createElement('link');
        preconnect1.rel = 'preconnect';
        preconnect1.href = 'https://fonts.googleapis.com';
        document.head.appendChild(preconnect1);

        const preconnect2 = document.createElement('link');
        preconnect2.rel = 'preconnect';
        preconnect2.href = 'https://fonts.gstatic.com';
        preconnect2.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect2);

        const fontLink = document.createElement('link');
        fontLink.id = linkId;
        fontLink.rel = 'stylesheet';
        fontLink.href =
          'https://fonts.googleapis.com/css2?family=Kurale&family=Poppins:wght@400;500;600;700&family=Urbanist:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600;1,700&display=swap';
        document.head.appendChild(fontLink);
      }

      // 2. Web styles & explicit @font-face aliases for native font names
      const styleId = 'calori-web-typography-and-scrollbars';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          /* Import modern Google Fonts dynamically on Web */
          @import url('https://fonts.googleapis.com/css2?family=Kurale&family=Urbanist:wght@400;500;600;700;800&display=swap');

          /* Weighted Urbanist_*, Poppins_* and Kurale_* families are registered from the bundled
             TTFs by Font.loadAsync (see loadWebFonts). */

          /* Default modern sans-serif fallback (Urbanist first) */
          html, body, #root, div, span, text, input, button, textarea {
            font-family: Urbanist, Poppins, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }

          /* Pure warm neutral backdrop for web desktop view */
          html, body, #root {
            background-color: #F4F1EA !important;
          }
          /* Hide scrollbars across Chrome, Safari, Edge, Firefox for pure mobile app feel */
          ::-webkit-scrollbar {
            display: none !important;
            width: 0px !important;
            height: 0px !important;
          }
          * {
            -ms-overflow-style: none !important;
            scrollbar-width: none !important;
          }
          /* Eliminate default browser square focus ring on all text inputs */
          input, textarea, select {
            outline: none !important;
            outline-style: none !important;
            outline-width: 0 !important;
            box-shadow: none !important;
          }
          input:focus, textarea:focus, select:focus {
            outline: none !important;
            outline-style: none !important;
            outline-width: 0 !important;
            box-shadow: none !important;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  const handleOpenGoalsHandled = useCallback(() => setOpenGoalsInProfile(false), []);

  const handleTabChange = useCallback(
    (tab: TabType) => {
      closeModal();
      if (tab === 'today' && activeTabRef.current === 'today') {
        todayScrollRef.current?.scrollTo({ y: 0, animated: true });
      } else if (tab === 'analytics' && activeTabRef.current === 'analytics') {
        analyticsScrollRef.current?.scrollTo({ y: 0, animated: true });
      } else if (tab === 'profile' && activeTabRef.current === 'profile') {
        profileScrollRef.current?.scrollTo({ y: 0, animated: true });
      }
      setActiveTab(tab);
    },
    [closeModal]
  );

  const saveScrollOffset = useCallback((tab: 'today' | 'analytics' | 'profile', offset: number) => {
    scrollOffsetsRef.current[tab] = Math.max(0, offset);
  }, []);
  const saveTodayScrollOffset = useCallback(
    (offset: number) => saveScrollOffset('today', offset),
    [saveScrollOffset]
  );
  const saveAnalyticsScrollOffset = useCallback(
    (offset: number) => saveScrollOffset('analytics', offset),
    [saveScrollOffset]
  );
  const saveProfileScrollOffset = useCallback(
    (offset: number) => saveScrollOffset('profile', offset),
    [saveScrollOffset]
  );

  // Bottom of the back stack: with nothing else open, back returns to Today; on Today the OS
  // default (leave the app) applies.
  useBackHandler(true, () => {
    if (activeTabRef.current === 'today') return false;
    setActiveTab('today');
    return true;
  });

  const handleOpenSignIn = useCallback(() => {
    setAuthInitialMode('signin');
    setAuthModalVisible(true);
  }, []);

  const handleSignOutCompleted = useCallback(() => {
    setActiveTab('today');
    setAuthModalVisible(false);
  }, []);

  const handleOpenProfile = useCallback(() => handleTabChange('profile'), [handleTabChange]);
  const handleOpenToday = useCallback(() => handleTabChange('today'), [handleTabChange]);
  const handleOpenGoals = useCallback(() => {
    setOpenGoalsInProfile(true);
    handleTabChange('profile');
  }, [handleTabChange]);

  const handleCloseAuthModal = useCallback(() => setAuthModalVisible(false), []);
  const handleOnboardingStart = useCallback(() => setIsOnboardingActive(true), []);
  const handleOnboardingEnd = useCallback(() => setIsOnboardingActive(false), []);

  const isDataReady = !isAuthLoading;

  const [isContentMounted, setIsContentMounted] = useState(false);
  const [minDisplayElapsed, setMinDisplayElapsed] = useState(false);

  useEffect(() => {
    const mountTimer = setTimeout(() => {
      setIsContentMounted(true);
    }, LOADER_REVEAL_MS);

    const displayTimer = setTimeout(() => {
      setMinDisplayElapsed(true);
    }, LOADER_MIN_DISPLAY_MS);

    return () => {
      clearTimeout(mountTimer);
      clearTimeout(displayTimer);
    };
  }, []);

  const isAppReady = isDataReady && minDisplayElapsed;

  // Cold start from a reminder tap: route once the main app (not Welcome/loading) is showing
  const canRouteLaunch =
    Platform.OS !== 'web' &&
    isAppReady &&
    isAuthenticated &&
    !authModalVisible &&
    !isOnboardingActive;

  const loaderOpacity = useSharedValue(1);
  const [isOverlayMounted, setIsOverlayMounted] = useState(true);

  useEffect(() => {
    if (isAppReady && isOverlayMounted) {
      loaderOpacity.value = withTiming(
        0,
        { duration: MotionDurations.sheet, easing: MotionCurves.easeOut },
        finished => {
          if (finished) {
            runOnJS(setIsOverlayMounted)(false);
          }
        }
      );
    }
  }, [isAppReady, isOverlayMounted, loaderOpacity]);

  const renderContent = () => {
    if (!isAuthenticated || authModalVisible || isOnboardingActive) {
      return (
        <View style={styles.phoneContainer}>
          <WelcomeScreen
            key={authModalVisible ? `auth_modal_${authInitialMode}` : 'welcome_landing'}
            initialMode={authModalVisible ? authInitialMode : 'welcome'}
            onLoginSuccess={() => {
              setIsOnboardingActive(false);
              handleCloseAuthModal();
            }}
            onOnboardingStart={handleOnboardingStart}
            onOnboardingEnd={handleOnboardingEnd}
            onClose={isAuthenticated ? handleCloseAuthModal : undefined}
          />
        </View>
      );
    }

    return (
      <View style={styles.phoneContainer}>
        {/* Main tabs wrapped with top safe area; bottom handled by BottomNavBar */}
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
          {/* Only the active tab is mounted; scroll offsets are retained in refs. */}
          <View style={styles.contentArea}>
            {activeTab === 'today' && (
              <TodayScreen
                scrollRef={todayScrollRef}
                initialScrollOffset={scrollOffsetsRef.current.today}
                onScrollPositionChange={saveTodayScrollOffset}
                onSignInPress={handleOpenSignIn}
                onOpenProfile={handleOpenProfile}
              />
            )}

            {activeTab === 'ria' && <RiaChatModal onSheetOpenChange={setIsRiaSheetOpen} />}

            {activeTab === 'analytics' && (
              <AnalyticsScreen
                scrollRef={analyticsScrollRef}
                initialScrollOffset={scrollOffsetsRef.current.analytics}
                onScrollPositionChange={saveAnalyticsScrollOffset}
                onLogFirstEntry={handleOpenToday}
                onOpenToday={handleOpenToday}
                onOpenGoals={handleOpenGoals}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileScreen
                scrollRef={profileScrollRef}
                initialScrollOffset={scrollOffsetsRef.current.profile}
                onScrollPositionChange={saveProfileScrollOffset}
                onSignIn={handleOpenSignIn}
                onSignOut={handleSignOutCompleted}
                openGoalsOnMount={openGoalsInProfile}
                onOpenGoalsHandled={handleOpenGoalsHandled}
              />
            )}

            <OverlayHost screenWidth={screenWidth} />
          </View>

          <WorkoutPillGate />

          {/* Bottom navigation: stays mounted; food detail covers it, and it follows the keyboard on the Nomzo tab */}
          <TabBarHost
            activeTab={activeTab}
            isRiaSheetOpen={isRiaSheetOpen}
            onTabChange={handleTabChange}
          />
        </SafeAreaView>
        <FoodDetailLayer screenWidth={screenWidth} />
        <FirstMealWalkthrough activeTab={activeTab} onOpenRia={() => handleTabChange('ria')} />
        <LiveSessionLayer />
        <StartConflictHost />
      </View>
    );
  };

  return (
    <View style={styles.rootContainer}>
      <NotificationSyncer />
      <NotificationRouter canRouteLaunch={canRouteLaunch} onShowToday={handleShowToday} />
      {isContentMounted && renderContent()}
      {isOverlayMounted && (
        <AppLoadingScreen fadeAnim={loaderOpacity} pointerEvents={isAppReady ? 'none' : 'auto'} />
      )}
    </View>
  );
}

function HydratedTrainingApp() {
  return (
    <TrainingSessionProvider>
      <OverlayProvider>
        <StatusBar style="dark" />
        <NavigationBar style="dark" />
        <MainApp />
      </OverlayProvider>
    </TrainingSessionProvider>
  );
}

function UserTrainingProviders() {
  return (
    <TrainingProvider>
      <HydratedTrainingApp />
    </TrainingProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
          <HealthProvider>
            <UserTrainingProviders />
          </HealthProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  tabBarScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlayScrim,
  },
  // Not clipped: the camera button rises above the bar's top edge. While the bar slides away
  // with the keyboard, the part below the shrinking shell runs off the bottom of the screen.
  tabBarShell: {
    justifyContent: 'flex-start',
  },
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    backgroundColor: Colors.background,
  },
  phoneContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: Colors.background,
    position: 'relative',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.08,
          shadowRadius: 24,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: Colors.border,
        }
      : {}),
  },
  contentArea: {
    flex: 1,
    position: 'relative',
    backgroundColor: Colors.background,
  },
});
