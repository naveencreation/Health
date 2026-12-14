import React, { useEffect, useState, useCallback, useRef } from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { useDailyLog } from '@/context';
import { StepLogEntry } from '@/types';
import { TopDateStrip } from '@/components/dashboard/TopDateStrip';
import { HeroStepCard } from '../components/HeroStepCard';
import { StepHistoryCard } from '../components/StepHistoryCard';
import { MovementTrackerCard } from '../components/MovementTrackerCard';
import { HealthConnectSyncCard } from '../components/HealthConnectSyncCard';
import { StepSettingsModal } from '../modals/StepSettingsModal';
import {
  openHealthSettings,
  syncSteps,
  syncStepsForDay,
  type StepSyncMode,
  type StepSyncOutcome,
} from '@/features/health';
import { Colors } from '@/theme/colors';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface StepTrackerScreenProps {
  onBack: () => void;
}

const formatSteps = (n: number): string => n.toLocaleString();

/** The line under the connect button for a finished sync; null when there is nothing to say. */
function syncMessage(mode: StepSyncMode, outcome: StepSyncOutcome): string | null {
  switch (outcome.status) {
    case 'unsupported':
      return mode === 'connect' ? 'Health Connect is only supported on Android devices.' : null;
    case 'unavailable':
      return 'Health Connect is not available on this device.';
    case 'no_permission':
      return mode === 'connect' ? 'Steps permission was not granted.' : null;
    case 'error':
      return 'Failed to read step records. Try syncing again.';
    case 'synced': {
      const { todaySteps, backfilledDays } = outcome;
      if (mode === 'resume') {
        return todaySteps > 0
          ? `✓ Synced ${formatSteps(todaySteps)} steps`
          : '✓ Connected to Health Connect';
      }
      if (todaySteps > 0) {
        return backfilledDays > 0
          ? `✓ Connected! Backfilled past ${backfilledDays} days & synced ${formatSteps(todaySteps)} steps`
          : `✓ Synced ${formatSteps(todaySteps)} steps from Health Connect`;
      }
      return backfilledDays > 0
        ? `✓ Connected! Backfilled past ${backfilledDays} days`
        : '✓ Connected! 0 steps found in Health Connect today.';
    }
  }
}

/** Whether the sync left Health Connect connected (permission confirmed). */
const isConnectedAfter = (outcome: StepSyncOutcome): boolean =>
  outcome.status === 'synced' || (outcome.status === 'error' && outcome.connected);

export const StepTrackerScreen: React.FC<StepTrackerScreenProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const { dailyLogs, selectedDate, removeStepEntry, batchUpdateDailySteps, todayStr } =
    useDailyLog();

  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [syncedSteps, setSyncedSteps] = useState(0);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const fetchedDatesRef = useRef<Set<string>>(new Set());
  const initialCheckDoneRef = useRef(false);
  const dailyLogsRef = useRef(dailyLogs);
  dailyLogsRef.current = dailyLogs;

  const runSync = useCallback(
    async (mode: StepSyncMode) => {
      const outcome = await syncSteps(mode, {
        getLogs: () => dailyLogsRef.current,
        applyUpdates: batchUpdateDailySteps,
      });
      setIsConnected(isConnectedAfter(outcome));
      if (outcome.status === 'synced') setSyncedSteps(outcome.todaySteps);
      setMessage(syncMessage(mode, outcome) || '');
    },
    [batchUpdateDailySteps]
  );

  // On open: pick up where the last sync left off if permission is already granted
  useEffect(() => {
    if (initialCheckDoneRef.current) return;
    initialCheckDoneRef.current = true;
    runSync('resume');
  }, [runSync]);

  // Browsing a past day with no steps: read just that day from Health Connect, once
  useEffect(() => {
    if (!isConnected || selectedDate === todayStr) return;
    if ((dailyLogs[selectedDate]?.steps ?? 0) > 0 || fetchedDatesRef.current.has(selectedDate)) {
      return;
    }
    fetchedDatesRef.current.add(selectedDate);
    syncStepsForDay(selectedDate, { applyUpdates: batchUpdateDailySteps });
  }, [selectedDate, isConnected, todayStr, dailyLogs, batchUpdateDailySteps]);

  const handleConnectHealth = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      await runSync('connect');
    } finally {
      setLoading(false);
    }
  }, [runSync]);

  return (
    <View style={styles.container}>
      <View style={styles.mobileContainer}>
        <View style={[styles.header, { paddingTop: 6 }]}>
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed ? styles.btnPressed : null]}
            onPress={onBack}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>

          <Text style={styles.headerTitle}>Step Tracker</Text>

          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed ? styles.btnPressed : null]}
            onPress={() => setSettingsVisible(true)}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Step settings"
          >
            <Ionicons name="settings-outline" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.contentContainer,
            { paddingBottom: Math.max(insets.bottom + 16, 90) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <TopDateStrip metric="steps" />

          <HeroStepCard onOpenGoalModal={() => setSettingsVisible(true)} />

          <MovementTrackerCard />

          <StepHistoryCard
            dateStr={selectedDate}
            dailyLogs={dailyLogs}
            onDeleteEntry={(entry: StepLogEntry, dateStr?: string) =>
              removeStepEntry(entry.id, dateStr ?? selectedDate)
            }
          />

          {/* Health Connect exists only on Android */}
          {Platform.OS === 'android' && (
            <HealthConnectSyncCard
              isConnected={isConnected}
              loading={loading}
              syncedCount={syncedSteps}
              feedbackMessage={message}
              onConnect={handleConnectHealth}
              onOpenSettings={openHealthSettings}
            />
          )}
        </ScrollView>

        <StepSettingsModal visible={settingsVisible} onClose={() => setSettingsVisible(false)} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  mobileContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.background,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  btnDisabled: {
    opacity: 0.6,
  },
  scrollArea: {
    flex: 1,
  },
  contentContainer: {
    paddingTop: 6,
    paddingBottom: 90,
  },
});

export default StepTrackerScreen;
