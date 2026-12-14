import React, { useState, useMemo, useCallback } from 'react';
import { useBackHandler } from '@/navigation/OverlayContext';
import { StyleSheet, View, Text, Pressable, Platform, GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { DeferUntilOpened } from '@/components/common/SlideInSubScreen';
import { Enter, Exit, Layout, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import Svg, { Rect, Circle, Path } from 'react-native-svg';
import { useDailyLog, useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { useUndoToast } from '@/hooks/useUndoToast';
import {
  groupWeightRowsByMonth,
  formatMonthKey,
  type WeightMonthGroup,
  weightHistoryRows,
  type WeightHistoryRow,
} from '../services/weightHistory';
import { LogWeightModal } from '../modals/LogWeightModal';
import { kgToDisplay } from '@/utils/units';
import { WeightHistoryMonthSection } from '../components/WeightHistoryMonthSection';

interface MonthItem extends WeightMonthGroup {
  label: string;
}

const keyExtractor = (m: MonthItem) => m.monthKey;

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface WeightHistoryScreenProps {
  onBack: () => void;
  onOpenReport: () => void;
}

const EmptyWeightHistoryIllustration: React.FC<{ onAdd?: () => void }> = ({ onAdd }) => (
  <View style={styles.emptyContainer}>
    <Svg width={96} height={80} viewBox="0 0 100 85" fill="none">
      <Rect x="16" y="16" width="68" height="58" rx="16" fill={Colors.weightLight} />
      <Rect
        x="18"
        y="14"
        width="64"
        height="56"
        rx="14"
        fill={Colors.card}
        stroke={Colors.weightBorder}
        strokeWidth="1.8"
      />
      <Rect x="36" y="22" width="28" height="12" rx="3" fill={Colors.textPrimary} />
      <Rect x="42" y="27" width="4" height="2" rx="0.5" fill={Colors.waterSecondary} />
      <Circle cx="49" cy="28" r="0.8" fill={Colors.waterSecondary} />
      <Rect x="52" y="27" width="4" height="2" rx="0.5" fill={Colors.waterSecondary} />
      <Path
        d="M 27 46 C 27 42 33 42 33 46 L 33 56 C 33 58 27 58 27 56 Z"
        fill={Colors.weightLight}
      />
      <Path
        d="M 67 46 C 67 42 73 42 73 46 L 73 56 C 73 58 67 58 67 56 Z"
        fill={Colors.weightLight}
      />
      <Circle cx="50" cy="18" r="1.5" fill={Colors.weight} />
    </Svg>
    <Text style={styles.emptyTitle}>No weight logs found</Text>
    <Text style={styles.emptySubtitle}>Weigh-in logs for previous days will appear here</Text>
    {onAdd && (
      <Pressable
        style={({ pressed }) => [styles.emptyAddBtn, pressed && styles.btnPressed]}
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Log weigh-in"
      >
        <Ionicons name="add" size={18} color={Colors.onPrimary} style={{ marginRight: 6 }} />
        <Text style={styles.emptyAddBtnText}>Log First Weigh-In</Text>
      </Pressable>
    )}
  </View>
);

export const WeightHistoryScreen: React.FC<WeightHistoryScreenProps> = ({
  onBack,
  onOpenReport,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useMotionPreference();
  const { dailyLogs, logWeight, deleteWeightEntry } = useDailyLog();
  const { userGoals } = useGoals();
  const unit = userGoals.weightUnit || 'kg';

  const toDisplay = useCallback((kg: number) => kgToDisplay(kg, unit), [unit]);

  const [activeMenu, setActiveMenu] = useState<{
    entry: WeightHistoryRow;
    positionY: number;
    positionX?: number;
  } | null>(null);

  const undo = useUndoToast<{ entry: WeightHistoryRow }>();
  const undoToast = undo.toast;

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WeightHistoryRow | null>(null);

  // Android back closes the add sheet, edit sheet or row menu; with none open it falls through to
  // the tracker's sub-screen stack, which slides this screen out
  useBackHandler(isAddModalVisible || !!editingEntry || !!activeMenu, () => {
    if (isAddModalVisible) setIsAddModalVisible(false);
    else if (editingEntry) setEditingEntry(null);
    else setActiveMenu(null);
    return true;
  });

  const monthGroups: MonthItem[] = useMemo(
    () =>
      groupWeightRowsByMonth(weightHistoryRows(dailyLogs, userGoals.startWeightKg)).map(group => ({
        ...group,
        label: formatMonthKey(group.monthKey),
      })),
    [dailyLogs, userGoals.startWeightKg]
  );

  const handleOpenMenu = useCallback((entry: WeightHistoryRow, event: GestureResponderEvent) => {
    const y = event?.nativeEvent?.pageY || 300;
    const x = event?.nativeEvent?.pageX;
    setActiveMenu({ entry, positionY: y, positionX: x });
  }, []);

  const handleEdit = useCallback((entry: WeightHistoryRow) => setEditingEntry(entry), []);

  const renderMonth = useCallback(
    ({ item }: { item: MonthItem }) => (
      <WeightHistoryMonthSection
        monthKey={item.monthKey}
        monthLabel={item.label}
        unit={unit}
        latestKg={item.latestKg}
        changeKg={item.changeKg}
        entries={item.entries}
        onEdit={handleEdit}
        onOpenMenu={handleOpenMenu}
      />
    ),
    [unit, handleEdit, handleOpenMenu]
  );

  const handleDelete = () => {
    if (!activeMenu) return;
    const { entry } = activeMenu;
    deleteWeightEntry(entry.id, entry.date);
    setActiveMenu(null);
    undo.show({ entry });
  };

  const handleUndoDelete = () => {
    if (!undoToast) return;
    logWeight(
      undoToast.entry.weightKg,
      undoToast.entry.date,
      undoToast.entry.note,
      undoToast.entry.loggedAt,
      undoToast.entry.id
    );
    undo.dismiss();
  };

  return (
    <View style={[styles.rootContainer, { paddingTop: 6 }]}>
      <View style={styles.headerContainer}>
        <View style={styles.headerMainRow}>
          <View style={styles.headerLeftWrapper}>
            <Pressable
              style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
              onPress={onBack}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="Back to Weight Tracker"
            >
              <Ionicons name={ActionIcons.back} size={IconSizes.standard} color={Colors.iconNavy} />
            </Pressable>
          </View>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Weight history
            </Text>
          </View>

          <View style={styles.headerRightActions}>
            <Pressable
              style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
              onPress={onOpenReport}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="View Weight Report"
            >
              <Ionicons
                name={ActionIcons.chart}
                size={IconSizes.standard}
                color={Colors.iconNavy}
              />
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.navAddBtn, pressed && styles.btnPressed]}
              onPress={() => setIsAddModalVisible(true)}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="Log weigh-in"
            >
              <Ionicons name="add" size={20} color={Colors.onPrimary} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* The list mounts once the slide-in has settled */}
      <DeferUntilOpened fallback={<View style={styles.scrollArea} />}>
        <Animated.FlatList
          itemLayoutAnimation={reducedMotion ? undefined : Layout.reflow()}
          style={styles.scrollArea}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          data={monthGroups}
          keyExtractor={keyExtractor}
          renderItem={renderMonth}
          ListEmptyComponent={
            <EmptyWeightHistoryIllustration onAdd={() => setIsAddModalVisible(true)} />
          }
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      </DeferUntilOpened>

      <EntryActionPopover
        look={ENTRY_POPOVER_LOOKS.weight}
        visible={!!activeMenu}
        positionY={activeMenu?.positionY || 300}
        positionX={activeMenu?.positionX}
        onDelete={handleDelete}
        onClose={() => setActiveMenu(null)}
      />

      {editingEntry && (
        <LogWeightModal
          visible={!!editingEntry}
          initialWeight={editingEntry.weightKg}
          initialNote={editingEntry.note}
          targetDate={editingEntry.date}
          targetEntryId={editingEntry.id}
          onDelete={() => {
            deleteWeightEntry(editingEntry.id, editingEntry.date);
            undo.show({ entry: editingEntry });
          }}
          onClose={() => setEditingEntry(null)}
        />
      )}

      {isAddModalVisible && (
        <LogWeightModal visible={true} onClose={() => setIsAddModalVisible(false)} />
      )}

      <View
        style={[
          styles.undoToastWrapper,
          { bottom: insets.bottom + 16, pointerEvents: 'box-none' as any },
        ]}
      >
        {undoToast && (
          <Animated.View
            entering={reducedMotion ? undefined : Enter.rise(MotionDurations.standard)}
            exiting={reducedMotion ? undefined : Exit.sink(MotionDurations.standard)}
            style={styles.undoToastCard}
          >
            <View style={styles.undoToastInfo}>
              <Ionicons name="trash-outline" size={16} color={Colors.danger} />
              <Text accessibilityLiveRegion="polite" style={styles.undoToastText} numberOfLines={1}>
                Deleted {toDisplay(undoToast.entry.weightKg).toFixed(1)} {unit} entry
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.undoBtn, pressed && styles.btnPressed]}
              onPress={handleUndoDelete}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Undo weight deletion"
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
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  headerLeftWrapper: {
    width: 88,
    alignItems: 'flex-start',
  },
  navCircleBtn: {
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
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  headerRightActions: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  navAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.weight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRightSpacer: {
    width: 40,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textSlate700,
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.weight,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderCurve: 'continuous',
    marginTop: 18,
    elevation: 0,
    shadowOpacity: 0,
  },
  emptyAddBtnText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
  undoToastWrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 999,
  },
  undoToastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.inverseSurface,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 8,
  },
  undoToastInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  undoToastText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.onPrimary,
    flex: 1,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 8,
  },
  undoBtnText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.waterSecondary,
  },
});
