import React, { useState, useMemo } from 'react';
import { StyleSheet, View, Text, Pressable, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { StepLogEntry, DailyLog } from '@/types';
import { isDeletableStepEntry, stepRowsForDay, unitemisedSteps } from '../services/stepHistory';
import { EmptyShoesOutlineSvg } from './StepOutlineIcons';
import { StepTimelineRow } from './StepTimelineRow';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { StepHistoryModal } from './StepHistoryModal';
import { fmtInt, formatDayHeader } from '@/utils/format';

export interface StepHistoryCardProps {
  dateStr: string;
  dailyLogs: Record<string, DailyLog>;
  onDeleteEntry?: (entry: StepLogEntry, dateStr?: string) => void;
  style?: StyleProp<ViewStyle>;
}

export const StepHistoryCard: React.FC<StepHistoryCardProps> = ({
  dateStr,
  dailyLogs,
  onDeleteEntry,
  style,
}) => {
  const [popoverState, setPopoverState] = useState<{
    visible: boolean;
    entry: StepLogEntry | null;
    positionY: number;
    positionX?: number;
  }>({
    visible: false,
    entry: null,
    positionY: 300,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);

  const displayEntries = useMemo(
    () => stepRowsForDay(dateStr, dailyLogs[dateStr]),
    [dailyLogs, dateStr]
  );

  const extraSteps = unitemisedSteps(dailyLogs[dateStr]);
  const previewEntries = displayEntries.slice(0, 4);
  const hasEntries = displayEntries.length > 0;
  const totalSteps = dailyLogs[dateStr]?.steps ?? 0;

  const handleOpenMenu = (entry: StepLogEntry, event?: any) => {
    const y = event?.nativeEvent?.pageY || 320;
    const x = event?.nativeEvent?.pageX;
    setPopoverState({
      visible: true,
      entry,
      positionY: y,
      positionX: x,
    });
  };

  const handleClosePopover = () => {
    setPopoverState(prev => ({ ...prev, visible: false }));
  };

  const handleDelete = (entry: StepLogEntry) => {
    if (onDeleteEntry) {
      onDeleteEntry(entry, dateStr);
    }
  };

  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>History</Text>

        <Pressable
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.btnPressed]}
          onPress={() => setIsModalOpen(true)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="View all step history"
        >
          <Text style={styles.viewAllText}>View all</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.steps} />
        </Pressable>
      </View>

      <Text style={styles.dateSubtitle}>
        {formatDayHeader(dateStr, { weekday: true })}
        {hasEntries
          ? ` · ${fmtInt(totalSteps)} steps · ${displayEntries.length} ${
              displayEntries.length === 1 ? 'session' : 'sessions'
            }`
          : ''}
      </Text>

      <View style={styles.cardContainer}>
        {!hasEntries ? (
          <View style={styles.emptyContainer}>
            <EmptyShoesOutlineSvg size={70} color={Colors.stepsTrack} />
            <Text style={styles.emptyTitle}>No step records yet</Text>
            <Text style={styles.emptySubtitle}>
              Take a walk or sync with Health Connect to see your session history.
            </Text>
          </View>
        ) : (
          <View style={styles.listArea}>
            {displayEntries.some(entry => entry.source === 'synthetic') ? (
              <Text style={styles.estimateNote} accessibilityRole="text">
                ~ marks an estimated breakdown of the daily total, not recorded sessions.
              </Text>
            ) : null}
            {previewEntries.map((entry, index) => (
              <StepTimelineRow
                key={entry.id || `step_row_${index}`}
                entry={entry}
                position={
                  previewEntries.length === 1
                    ? 'single'
                    : index === 0
                      ? 'first'
                      : index === previewEntries.length - 1
                        ? 'last'
                        : 'middle'
                }
                onPressMenu={e => handleOpenMenu(entry, e)}
              />
            ))}
            {extraSteps > 0 ? (
              <Text style={styles.estimateNote} accessibilityRole="text">
                The day&apos;s total also includes {fmtInt(extraSteps)} steps not listed here.
              </Text>
            ) : null}
          </View>
        )}
      </View>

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
          if (popoverState.entry) handleDelete(popoverState.entry);
        }}
        onClose={handleClosePopover}
      />

      <StepHistoryModal
        visible={isModalOpen}
        dateStr={dateStr}
        dailyLogs={dailyLogs}
        onClose={() => setIsModalOpen(false)}
        onDeleteEntry={onDeleteEntry}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginTop: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  viewAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.steps,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  dateSubtitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 10,
  },
  cardContainer: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    overflow: 'hidden',
  },
  listArea: {
    paddingVertical: 6,
  },
  estimateNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
