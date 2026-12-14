import React, { useState, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  Pressable,
  Platform,
  GestureResponderEvent,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { DailyLog, StepLogEntry } from '@/types';

import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { StepReportScreen } from '../screens/StepReportScreen';
import {
  isDeletableStepEntry,
  stepHistoryDays,
  unitemisedSteps,
  StepDayGroup,
} from '../services/stepHistory';
import { EmptyShoesOutlineSvg } from './StepOutlineIcons';
import { StepHistoryDaySection } from './StepHistoryDaySection';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { toDateString } from '@/utils/dateUtils';
import { useMotionPreference } from '@/hooks/useMotionPreference';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface StepHistoryModalProps {
  visible: boolean;
  dateStr?: string;
  dailyLogs?: Record<string, DailyLog>;
  onClose: () => void;
  onDeleteEntry?: (entry: StepLogEntry, dateStr: string) => void;
}

const NO_LOGS: Record<string, DailyLog> = {};

const keyExtractor = (d: StepDayGroup) => d.dateStr;

const StepHistoryModalContent: React.FC<
  Omit<StepHistoryModalProps, 'visible'> & { isClosing: boolean; onClosed: () => void }
> = ({
  dateStr: propDateStr,
  dailyLogs = NO_LOGS,
  onClose,
  onDeleteEntry,
  isClosing,
  onClosed,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useMotionPreference();
  const { width: screenWidth } = useWindowDimensions();

  const [isReportVisible, setIsReportVisible] = useState(false);
  const [isClosingReport, setIsClosingReport] = useState(false);

  const handleOpenReport = useCallback(() => {
    setIsReportVisible(true);
  }, []);

  const anchorDate = useMemo(() => {
    if (propDateStr) return propDateStr;
    return toDateString();
  }, [propDateStr]);

  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});

  const [popoverState, setPopoverState] = useState<{
    visible: boolean;
    entry: StepLogEntry | null;
    dateStr: string;
    positionY: number;
    positionX?: number;
  }>({
    visible: false,
    entry: null,
    dateStr: '',
    positionY: 200,
  });

  const toggleDateExpanded = useCallback((date: string) => {
    setExpandedDates(prev => ({
      ...prev,
      [date]: !prev[date],
    }));
  }, []);

  const handleOpenPopover = useCallback(
    (entry: StepLogEntry, date: string, event: GestureResponderEvent) => {
      const pageY = event.nativeEvent.pageY || 200;
      const pageX = event.nativeEvent.pageX || 300;
      setPopoverState({
        visible: true,
        entry,
        dateStr: date,
        positionY: pageY,
        positionX: pageX,
      });
    },
    []
  );

  const handleClosePopover = useCallback(() => {
    setPopoverState(prev => ({ ...prev, visible: false }));
  }, []);

  // Delete entry action: the owner removes it from the logs, so the list updates from there
  const handleDeleteEntry = useCallback(
    (entry: StepLogEntry) => {
      onDeleteEntry?.(entry, popoverState.dateStr || anchorDate);
      handleClosePopover();
    },
    [popoverState.dateStr, anchorDate, onDeleteEntry, handleClosePopover]
  );

  const activeDays = useMemo(() => stepHistoryDays(dailyLogs, anchorDate), [dailyLogs, anchorDate]);

  // Per-day numbers computed once so each memoized section receives primitives, not the logs map
  const dayNumbers = useMemo(() => {
    const map: Record<string, { daySteps: number; unlistedSteps: number }> = {};
    for (const day of activeDays) {
      map[day.dateStr] = {
        daySteps: dailyLogs[day.dateStr]?.steps || day.totalSteps,
        unlistedSteps: unitemisedSteps(dailyLogs[day.dateStr]),
      };
    }
    return map;
  }, [activeDays, dailyLogs]);

  const renderDay = useCallback(
    ({ item }: { item: StepDayGroup }) => (
      <StepHistoryDaySection
        day={item}
        daySteps={dayNumbers[item.dateStr].daySteps}
        unlistedSteps={dayNumbers[item.dateStr].unlistedSteps}
        isExpanded={expandedDates[item.dateStr] === true}
        onToggle={toggleDateExpanded}
        onOpenMenu={handleOpenPopover}
      />
    ),
    [dayNumbers, expandedDates, toggleDateExpanded, handleOpenPopover]
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* Slides in sideways like the water and weight history, and slides out before it unmounts */}
      <SlideInSubScreen
        screenWidth={Math.min(screenWidth, 480)}
        isClosing={isClosing}
        onClosed={onClosed}
        zIndex={1}
      >
        <View style={[styles.screenContainer, { paddingTop: Math.max(insets.top, 14) }]}>
          <View style={styles.mobileContainer}>
            <View style={styles.topHeader}>
              <View style={styles.headerSideWrapper}>
                <Pressable
                  style={({ pressed }) => [styles.iconBtn, pressed && styles.btnPressed]}
                  onPress={onClose}
                  hitSlop={HIT_SLOP_10}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <Ionicons name="chevron-back" size={20} color={Colors.iconNavy} />
                </Pressable>
              </View>

              <View style={styles.headerTitleContainer}>
                <Text style={styles.screenTitle} numberOfLines={1}>
                  Step history
                </Text>
              </View>

              <View style={[styles.headerSideWrapper, styles.headerRightWrapper]}>
                <Pressable
                  style={({ pressed }) => [styles.iconBtn, pressed && styles.btnPressed]}
                  onPress={handleOpenReport}
                  hitSlop={HIT_SLOP_10}
                  accessibilityRole="button"
                  accessibilityLabel="View Step Report"
                >
                  <Ionicons name="stats-chart-outline" size={20} color={Colors.iconNavy} />
                </Pressable>
              </View>
            </View>

            <Animated.FlatList
              itemLayoutAnimation={reducedMotion ? undefined : Layout.reflow()}
              style={styles.scrollArea}
              contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
              showsVerticalScrollIndicator={false}
              data={activeDays}
              keyExtractor={keyExtractor}
              renderItem={renderDay}
              extraData={expandedDates}
              initialNumToRender={4}
              maxToRenderPerBatch={4}
              windowSize={7}
              removeClippedSubviews={Platform.OS === 'android'}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <EmptyShoesOutlineSvg size={90} color={Colors.textLight} />
                  <Text style={styles.emptyTitle}>No step records recorded</Text>
                  <Text style={styles.emptySub}>
                    Walking sessions logged through Health Connect or manually will appear here.
                  </Text>
                </View>
              }
            />

            <EntryActionPopover
              look={ENTRY_POPOVER_LOOKS.step}
              visible={popoverState.visible && !!popoverState.entry}
              positionY={popoverState.positionY}
              positionX={popoverState.positionX}
              deleteDisabledNote={
                popoverState.entry && !isDeletableStepEntry(popoverState.entry)
                  ? 'Synced from Health Connect'
                  : undefined
              }
              onDelete={() => {
                if (popoverState.entry) handleDeleteEntry(popoverState.entry);
              }}
              onClose={handleClosePopover}
            />

            {isReportVisible && (
              <SlideInSubScreen
                isClosing={isClosingReport}
                onClosed={() => {
                  setIsReportVisible(false);
                  setIsClosingReport(false);
                }}
                screenWidth={Math.min(screenWidth, 480)}
                zIndex={300}
              >
                <StepReportScreen onBack={() => setIsClosingReport(true)} />
              </SlideInSubScreen>
            )}
          </View>
        </View>
      </SlideInSubScreen>
    </Modal>
  );
};

export const StepHistoryModal: React.FC<StepHistoryModalProps> = props => {
  const { visible } = props;
  // Stays mounted through the slide-out (it used to return null at once, so the screen popped away)
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  if (!visible && !mounted) return null;
  return (
    <StepHistoryModalContent {...props} isClosing={!visible} onClosed={() => setMounted(false)} />
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  mobileContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    position: 'relative',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    backgroundColor: Colors.background,
    minHeight: 44,
  },
  headerSideWrapper: {
    width: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerRightWrapper: {
    alignItems: 'flex-end',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  screenTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginTop: 16,
  },
  emptySub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});
