import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Platform,
  useWindowDimensions,
  AppState,
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';

import { useSharedValue, withTiming, runOnJS } from 'react-native-reanimated';
import { HealthProvider } from '@/context/HealthContext';
import { useAuth, useGoals, useDailyLog } from '@/context';
import {
  OverlayProvider,
  CoachLauncherProvider,
  useOverlay,
  useBackHandler,
  OverlayHost,
} from '@/navigation';
import { Colors } from '@/theme/colors';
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

function MainApp() {
  const { userGoals } = useGoals();
  const { dailyLogs, todayStr } = useDailyLog();
  const { isAuthenticated, isAuthLoading, currentUser } = useAuth();
  const { activeModal, openModal, closeModal } = useOverlay();
  const { draft, draftHydrated, expand, minimize } = useTrainingSession();
  const { activeProgram, isHydrated } = useTraining();
  const scheduledTrainingWeekdays = useMemo(
    () => trainingReminderWeekdays(activeProgram),
    [activeProgram]
  );
  const skippedTrainingDate = activeProgram?.skippedDate;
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

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const [isRiaSheetOpen, setIsRiaSheetOpen] = useState(false);
  useEffect(() => {
    if (activeTab !== 'ria') setIsComposerFocused(false);
  }, [activeTab]);
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setIsKeyboardVisible(false);
        setIsComposerFocused(false);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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
          setActiveTab('today');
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
    [expand, minimize, openModal]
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

  const handleOpenFoodVision = useCallback(() => {
    if (draft) minimize();
    openModal({ type: 'foodVision' });
  }, [draft, minimize, openModal]);

  const handleCloseAuthModal = useCallback(() => setAuthModalVisible(false), []);
  const handleOnboardingStart = useCallback(() => setIsOnboardingActive(true), []);
  const handleOnboardingEnd = useCallback(() => setIsOnboardingActive(false), []);

  const isDataReady = !isAuthLoading;

  // The tabs mount only after the brand reveal (600 ms) so their first render does not stutter it;
  // the loading screen shows for at least 950 ms before it dissolves.
  const [isContentMounted, setIsContentMounted] = useState(false);
  const [minDisplayElapsed, setMinDisplayElapsed] = useState(false);

  useEffect(() => {
    const mountTimer = setTimeout(() => {
      setIsContentMounted(true);
    }, 600);

    const displayTimer = setTimeout(() => {
      setMinDisplayElapsed(true);
    }, 950);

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
  useEffect(() => {
    if (!canRouteLaunch) return;
    NotificationService.getLaunchResponse().then(r => {
      if (r && r.notification.request.identifier !== lastRoutedIdRef.current) routeNotification(r);
    });
  }, [canRouteLaunch, routeNotification]);

  const loaderOpacity = useSharedValue(1);
  const [isOverlayMounted, setIsOverlayMounted] = useState(true);

  useEffect(() => {
    if (isAppReady && isOverlayMounted) {
      loaderOpacity.value = withTiming(0, { duration: 300 }, finished => {
        if (finished) {
          runOnJS(setIsOverlayMounted)(false);
        }
      });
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
                onOpenProfile={() => handleTabChange('profile')}
              />
            )}

            {activeTab === 'ria' && (
              <RiaChatModal
                onComposerFocusChange={setIsComposerFocused}
                onSheetOpenChange={setIsRiaSheetOpen}
              />
            )}

            {activeTab === 'analytics' && (
              <CoachLauncherProvider onOpenCoach={() => handleTabChange('ria')}>
                <AnalyticsScreen
                  scrollRef={analyticsScrollRef}
                  initialScrollOffset={scrollOffsetsRef.current.analytics}
                  onScrollPositionChange={saveAnalyticsScrollOffset}
                  onOpenCoach={() => handleTabChange('ria')}
                  onLogFirstEntry={() => handleTabChange('today')}
                  onOpenToday={() => handleTabChange('today')}
                  onOpenGoals={() => {
                    setOpenGoalsInProfile(true);
                    handleTabChange('profile');
                  }}
                />
              </CoachLauncherProvider>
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

          <ActiveWorkoutPill
            hidden={
              activeModal?.type === 'foodVision' ||
              activeModal?.type === 'barcodeScanner' ||
              activeModal?.type === 'foodDetail'
            }
          />

          {/* Bottom Navigation: hidden while typing to Ria so the composer sits on the keyboard */}
          {activeModal?.type === 'foodDetail' ||
          (activeTab === 'ria' && (isKeyboardVisible || isComposerFocused)) ? null : (
            <View>
              <BottomNavBar
                activeTab={activeTab}
                onTabChange={handleTabChange}
                onOpenFoodVision={handleOpenFoodVision}
              />
              {/* Nomzo's history and confirm sheets dim the tab bar too and swallow its taps */}
              {activeTab === 'ria' && isRiaSheetOpen ? (
                <View style={styles.tabBarScrim} accessible={false} />
              ) : null}
            </View>
          )}
        </SafeAreaView>
        <FirstMealWalkthrough activeTab={activeTab} onOpenRia={() => handleTabChange('ria')} />
        <LiveSessionLayer />
        <StartConflictHost />
      </View>
    );
  };

  return (
    <View style={styles.rootContainer}>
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
