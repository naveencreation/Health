import React, { useState, useMemo, useCallback } from 'react';
import { StyleSheet, View, Text, Pressable, Platform, GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { DeferUntilOpened } from '@/components/common/SlideInSubScreen';
import { Enter, Exit, Layout, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useDailyLog } from '@/context';
import { WaterLogEntry } from '@/types';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { getBeverageName, effectiveWaterMl } from '../services/beverages';
import { waterHistoryGroups } from '../services/waterHistory';
import { WaterHistoryDaySection } from '../components/WaterHistoryDaySection';
import { WaterEntryEditSheet } from '../components/WaterEntryEditSheet';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { useUndoToast } from '@/hooks/useUndoToast';
import { formatDayHeader } from '@/utils/format';

/** "Today, Dec 13, 2026": the same day header as the step history */
const dayLabel = (dateStr: string): string => formatDayHeader(dateStr, { weekday: true });

interface DayItem {
  dateStr: string;
  entries: WaterLogEntry[];
  label: string;
  countedMl: number;
}

const keyExtractor = (d: DayItem) => d.dateStr;

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface WaterIntakeHistoryScreenProps {
  onBack: () => void;
  onOpenReport?: () => void;
}

export const WaterIntakeHistoryScreen: React.FC<WaterIntakeHistoryScreenProps> = ({
  onBack,
  onOpenReport,
}) => {
  const reducedMotion = useMotionPreference();
  const { dailyLogs, selectedDate, removeWaterEntry, updateWaterEntry, addWater } = useDailyLog();

  const [activeMenu, setActiveMenu] = useState<{
    entry: WaterLogEntry;
    date: string;
    positionY: number;
    positionX?: number;
  } | null>(null);

  const undo = useUndoToast<{ entry: WaterLogEntry; date: string }>();
  const undoToast = undo.toast;

  const [editingEntry, setEditingEntry] = useState<{
    entry: WaterLogEntry;
    date: string;
  } | null>(null);

  const dateGroups: DayItem[] = useMemo(
    () =>
      waterHistoryGroups(dailyLogs, selectedDate).map(group => ({
        ...group,
        label: dayLabel(group.dateStr),
        countedMl: effectiveWaterMl(dailyLogs[group.dateStr]),
      })),
    [dailyLogs, selectedDate]
  );

  const handleOpenMenu = useCallback(
    (entry: WaterLogEntry, date: string, event: GestureResponderEvent) => {
      const y = event?.nativeEvent?.pageY || 300;
      const x = event?.nativeEvent?.pageX;
      setActiveMenu({ entry, date, positionY: y, positionX: x });
    },
    []
  );

  const handleEdit = useCallback((entry: WaterLogEntry, date: string) => {
    setEditingEntry({ entry, date });
  }, []);

  const renderDay = useCallback(
    ({ item }: { item: DayItem }) => (
      <WaterHistoryDaySection
        dateStr={item.dateStr}
        dayLabel={item.label}
        totalMl={item.countedMl}
        entries={item.entries}
        onEdit={handleEdit}
        onOpenMenu={handleOpenMenu}
      />
    ),
    [handleEdit, handleOpenMenu]
  );

  const handleDelete = () => {
    if (!activeMenu) return;
    const { entry, date } = activeMenu;
    removeWaterEntry(entry.id, date);
    setActiveMenu(null);
    undo.show({ entry, date });
  };

  const handleUndoDelete = () => {
    if (!undoToast) return;
    addWater(
      undoToast.entry.amountMl,
      undoToast.entry.beverageType,
      undoToast.date,
      undoToast.entry.id.startsWith('synth_') || undoToast.entry.id === 'legacy_balance'
        ? undefined
        : undoToast.entry.id,
      undoToast.entry.loggedAt
    );
    undo.dismiss();
  };

  const handleSaveEdit = (amountMl: number, beverageType: string) => {
    if (!editingEntry) return;
    updateWaterEntry(editingEntry.entry.id, { amountMl, beverageType }, editingEntry.date);
    setEditingEntry(null);
  };

  return (
    <View style={[styles.rootContainer, { paddingTop: 6 }]}>
      <View style={styles.headerContainer}>
        <View style={styles.headerMainRow}>
          <Pressable
            style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
            onPress={onBack}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Back to Water Tracker"
          >
            <Ionicons name={ActionIcons.back} size={IconSizes.standard} color={Colors.iconNavy} />
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Water history
            </Text>
          </View>

          {onOpenReport ? (
            <Pressable
              style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
              onPress={onOpenReport}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="View Hydration Report"
            >
              <Ionicons
                name={ActionIcons.chart}
                size={IconSizes.standard}
                color={Colors.iconNavy}
              />
            </Pressable>
          ) : (
            <View style={styles.headerRightSpacer} />
          )}
        </View>
      </View>

      {/* The list mounts once the slide-in has settled */}
      <DeferUntilOpened fallback={<View style={styles.scrollArea} />}>
        <Animated.FlatList
          itemLayoutAnimation={reducedMotion ? undefined : Layout.reflow()}
          style={styles.scrollArea}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 20 }]}
          showsVerticalScrollIndicator={false}
          data={dateGroups}
          keyExtractor={keyExtractor}
          renderItem={renderDay}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      </DeferUntilOpened>

      <EntryActionPopover
        look={ENTRY_POPOVER_LOOKS.water}
        visible={!!activeMenu}
        positionY={activeMenu?.positionY || 300}
        positionX={activeMenu?.positionX}
        onDelete={handleDelete}
        onClose={() => setActiveMenu(null)}
      />

      <WaterEntryEditSheet
        entry={editingEntry?.entry ?? null}
        variant="screen"
        onSave={handleSaveEdit}
        onClose={() => setEditingEntry(null)}
      />

      <View style={[styles.undoToastWrapper, { pointerEvents: 'box-none' as any }]}>
        {undoToast && (
          <Animated.View
            entering={reducedMotion ? undefined : Enter.rise(MotionDurations.standard)}
            exiting={reducedMotion ? undefined : Exit.sink(MotionDurations.standard)}
            style={styles.undoToastCard}
          >
            <View style={styles.undoToastInfo}>
              <Ionicons name="trash-outline" size={16} color={Colors.danger} />
              <Text style={styles.undoToastText} numberOfLines={1}>
                Deleted {undoToast.entry.amountMl} mL{' '}
                {getBeverageName(undoToast.entry.beverageType)}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.undoBtn, pressed && styles.btnPressed]}
              onPress={handleUndoDelete}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Undo deleting ${undoToast.entry.amountMl} mL ${getBeverageName(undoToast.entry.beverageType)}`}
            >
              <Ionicons name="arrow-undo" size={IconSizes.compact} color={Colors.waterSecondary} />
              <Text style={styles.undoBtnText}>Undo</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: Colors.background,
  },
  headerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  headerRightSpacer: {
    width: 38,
    height: 38,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  undoToastWrapper: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 100,
  },
  undoToastCard: {
    backgroundColor: Colors.inverseSurface,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 420,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  undoToastInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  undoToastText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textInverse,
    letterSpacing: -0.2,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  undoBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.waterSecondary,
  },
});
