import React, { useState, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  LayoutAnimation,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { DailyLog, StepLogEntry } from '@/types';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { StepReportScreen } from '../screens/StepReportScreen';
import { isDeletableStepEntry, stepHistoryDays } from '../services/stepHistory';
import {
  FootstepsOutlineSvg,
  ClockOutlineSvg,
  FlameOutlineSvg,
  LocationPinOutlineSvg,
  EmptyShoesOutlineSvg,
} from './StepOutlineIcons';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { formatDayHeader } from '@/utils/format';
import { toDateString } from '@/utils/dateUtils';
import { useMotionPreference } from '@/hooks/useMotionPreference';

export interface StepHistoryModalProps {
  visible: boolean;
  dateStr?: string;
  dailyLogs?: Record<string, DailyLog>;
  onClose: () => void;
  onDeleteEntry?: (entry: StepLogEntry, dateStr: string) => void;
}

const NO_LOGS: Record<string, DailyLog> = {};

const StepHistoryModalContent: React.FC<Omit<StepHistoryModalProps, 'visible'>> = ({
  dateStr: propDateStr,
  dailyLogs = NO_LOGS,
  onClose,
  onDeleteEntry,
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

  const toggleDateExpanded = useCallback(
    (date: string) => {
      if (!reducedMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExpandedDates(prev => ({
        ...prev,
        [date]: !prev[date],
      }));
    },
    [reducedMotion]
  );

  const handleOpenPopover = useCallback((entry: StepLogEntry, date: string, event: any) => {
    const pageY = event.nativeEvent.pageY || 200;
    const pageX = event.nativeEvent.pageX || 300;
    setPopoverState({
      visible: true,
      entry,
      dateStr: date,
      positionY: pageY,
      positionX: pageX,
    });
  }, []);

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

  return (
    <Modal
      visible={true}
      animationType={reducedMotion ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent={true}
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
                Step Counter History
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

          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 36 }]}
            showsVerticalScrollIndicator={false}
          >
            {activeDays.length === 0 ? (
              <View style={styles.emptyContainer}>
                <EmptyShoesOutlineSvg size={90} color={Colors.textLight} />
                <Text style={styles.emptyTitle}>No step records recorded</Text>
                <Text style={styles.emptySub}>
                  Walking sessions logged through Health Connect or manually will appear here.
                </Text>
              </View>
            ) : (
              activeDays.map(dayGroup => {
                const {
                  dateStr,
                  entries,
                  totalSteps: dayTotalSteps,
                  totalTime: dayTotalTime,
                  totalCalories: dayTotalCalories,
                  totalDistance: dayTotalDistance,
                } = dayGroup;

                const hasMoreThan5 = entries.length > 5;
                const isExpanded = expandedDates[dateStr] === true;
                const visibleEntries = hasMoreThan5 && !isExpanded ? entries.slice(0, 5) : entries;

                return (
                  <View key={dateStr} style={styles.daySection}>
                    <View style={styles.dateHeaderRow}>
                      <Text style={styles.dateHeaderText}>
                        {formatDayHeader(dateStr, { weekday: true })}
                      </Text>
                      <View style={styles.dateHeaderHairline} />
                    </View>

                    <View style={styles.dayCard}>
                      {entries.length === 0 ? (
                        <View style={styles.dayEmptyRow}>
                          <Text style={styles.dayEmptyText}>No step sessions for this date</Text>
                        </View>
                      ) : (
                        <>
                          {entries.some(entry => entry.source === 'synthetic') ? (
                            <Text style={styles.estimateNote} accessibilityRole="text">
                              ~ marks an estimated breakdown of the daily total, not recorded
                              sessions.
                            </Text>
                          ) : null}
                          {visibleEntries.map((entry, index) => {
                            const isLastInList = index === visibleEntries.length - 1;

                            return (
                              <View
                                key={entry.id || `session_${index}`}
                                style={[
                                  styles.sessionRow,
                                  (!isLastInList || hasMoreThan5) && styles.rowBorderBottom,
                                ]}
                              >
                                <View style={[styles.col, styles.colSteps]}>
                                  <View style={styles.iconCell}>
                                    <FootstepsOutlineSvg size={20} color={Colors.steps} />
                                  </View>
                                  <Text
                                    style={styles.valueText}
                                    numberOfLines={1}
                                    accessibilityLabel={`${entry.steps.toLocaleString()} steps${entry.source === 'synthetic' ? ' (estimated breakdown)' : ''}`}
                                  >
                                    {entry.source === 'synthetic' ? '~' : ''}
                                    {entry.steps.toLocaleString()}
                                  </Text>
                                </View>

                                <View style={[styles.col, styles.colTime]}>
                                  <View style={styles.iconCell}>
                                    <ClockOutlineSvg size={20} color={Colors.success} />
                                  </View>
                                  <Text style={styles.valueText} numberOfLines={1}>
                                    {entry.durationMinutes}m
                                  </Text>
                                </View>

                                <View style={[styles.col, styles.colCalories]}>
                                  <View style={styles.iconCell}>
                                    <FlameOutlineSvg size={20} color={Colors.danger} />
                                  </View>
                                  <Text style={styles.valueText} numberOfLines={1}>
                                    {entry.caloriesBurned}
                                  </Text>
                                </View>

                                <View style={[styles.col, styles.colDistance]}>
                                  <View style={styles.iconCell}>
                                    <LocationPinOutlineSvg size={20} color={Colors.water} />
                                  </View>
                                  <Text style={styles.valueText} numberOfLines={1}>
                                    {entry.distanceKm}
                                  </Text>
                                </View>

                                <Pressable
                                  style={({ pressed }) => [
                                    styles.kebabBtn,
                                    pressed && styles.btnPressed,
                                  ]}
                                  onPress={e => handleOpenPopover(entry, dateStr, e)}
                                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                                  accessibilityRole="button"
                                  accessibilityLabel="More options"
                                >
                                  <Ionicons
                                    name="ellipsis-vertical"
                                    size={18}
                                    color={Colors.textPrimary}
                                  />
                                </Pressable>
                              </View>
                            );
                          })}

                          {hasMoreThan5 && (
                            <Pressable
                              style={({ pressed }) => [
                                styles.expandToggleBtn,
                                pressed && styles.btnPressed,
                              ]}
                              onPress={() => toggleDateExpanded(dateStr)}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isExpanded
                                  ? 'Show less sessions'
                                  : `Show ${entries.length - 5} more sessions`
                              }
                            >
                              <Text style={styles.expandToggleText}>
                                {isExpanded
                                  ? 'Show less'
                                  : `+ Show ${entries.length - 5} more sessions`}
                              </Text>
                              <Ionicons
                                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                size={14}
                                color={Colors.textSecondary}
                              />
                            </Pressable>
                          )}
                        </>
                      )}

                      <View style={styles.totalDividerRow}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <View style={styles.totalHairline} />
                      </View>

                      <View style={styles.totalRow}>
                        <View style={[styles.col, styles.colSteps]}>
                          <View style={styles.iconCell}>
                            <FootstepsOutlineSvg size={20} color={Colors.steps} />
                          </View>
                          <Text style={styles.valueText} numberOfLines={1}>
                            {dayTotalSteps.toLocaleString()}
                          </Text>
                        </View>

                        <View style={[styles.col, styles.colTime]}>
                          <View style={styles.iconCell}>
                            <ClockOutlineSvg size={20} color={Colors.success} />
                          </View>
                          <Text style={styles.valueText} numberOfLines={1}>
                            {dayTotalTime}m
                          </Text>
                        </View>

                        <View style={[styles.col, styles.colCalories]}>
                          <View style={styles.iconCell}>
                            <FlameOutlineSvg size={20} color={Colors.danger} />
                          </View>
                          <Text style={styles.valueText} numberOfLines={1}>
                            {dayTotalCalories}
                          </Text>
                        </View>

                        <View style={[styles.col, styles.colDistance]}>
                          <View style={styles.iconCell}>
                            <LocationPinOutlineSvg size={20} color={Colors.water} />
                          </View>
                          <Text style={styles.valueText} numberOfLines={1}>
                            {dayTotalDistance.toFixed(1)}
                          </Text>
                        </View>

                        <View style={styles.kebabPlaceholder} />
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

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
    </Modal>
  );
};

export const StepHistoryModal: React.FC<StepHistoryModalProps> = props => {
  if (!props.visible) return null;
  return <StepHistoryModalContent {...props} />;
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
  daySection: {
    marginBottom: 24,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  dateHeaderText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginRight: 12,
  },
  dateHeaderHairline: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.borderSubtle,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
    overflow: 'hidden',
  },
  estimateNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  rowBorderBottom: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderWhisper,
  },
  col: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconCell: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colSteps: {
    flex: 1.35,
  },
  colTime: {
    flex: 1.0,
  },
  colCalories: {
    flex: 1.0,
  },
  colDistance: {
    flex: 1.0,
  },
  valueText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  kebabBtn: {
    width: 24,
    height: 24,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  kebabPlaceholder: {
    width: 24,
  },
  expandToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: Colors.surfaceLow,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderWhisper,
    gap: 6,
  },
  expandToggleText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  totalDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  totalLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
    marginRight: 10,
  },
  totalHairline: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.borderSubtle,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 46,
  },
  dayEmptyRow: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayEmptyText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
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
