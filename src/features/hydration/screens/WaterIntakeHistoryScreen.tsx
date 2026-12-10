import React, { useState, useMemo } from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { useDailyLog } from '@/context';
import { WaterLogEntry } from '@/types';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import {
  getBeverageName,
  getBeverageBg,
  countsTowardWater,
  effectiveWaterMl,
} from '../services/beverages';
import { waterHistoryGroups } from '../services/waterHistory';
import { renderBeverageIconElement } from '../components/beverageIcons';
import { WaterEntryEditSheet } from '../components/WaterEntryEditSheet';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { useUndoToast } from '@/hooks/useUndoToast';
import { parseDateString } from '@/utils/dateUtils';
import { fmtInt, fmtShortDate, formatTime12h } from '@/utils/format';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Wed, 2 Dec · 300 mL": the day and the water that counted toward its goal. */
const dayHeader = (dateStr: string, countedMl: number): string => {
  const d = parseDateString(dateStr);
  const day = isNaN(d.getTime()) ? dateStr : `${WEEKDAYS[d.getDay()]}, ${fmtShortDate(dateStr)}`;
  return `${day} · ${fmtInt(countedMl)} mL`;
};

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

const EmptyClipboardIllustration: React.FC = () => (
  <View style={styles.emptyContainer}>
    <Svg width={90} height={75} viewBox="0 0 100 85" fill="none">
      <G transform="rotate(-9 35 42)">
        <Rect
          x="12"
          y="14"
          width="46"
          height="58"
          rx="6"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <Rect x="25" y="8" width="20" height="9" rx="2" fill="#0284C7" />
      </G>
      <G>
        <Rect
          x="38"
          y="16"
          width="48"
          height="62"
          rx="6"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <Rect x="48" y="36" width="28" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="48" y="45" width="22" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="48" y="54" width="16" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="52" y="10" width="20" height="9" rx="2.5" fill="#0284C7" />
        <Path
          d="M 57 10 L 57 6 C 57 4.8 58.5 3.8 62 3.8 C 65.5 3.8 67 4.8 67 6 L 67 10"
          stroke="#38BDF8"
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
      </G>
    </Svg>
    <Text style={styles.emptyTitle}>No records logged</Text>
  </View>
);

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

  const dateGroups = useMemo(
    () =>
      waterHistoryGroups(dailyLogs, selectedDate).map(group => ({
        ...group,
        headerTitle: dayHeader(group.dateStr, effectiveWaterMl(dailyLogs[group.dateStr])),
      })),
    [dailyLogs, selectedDate]
  );

  const handleOpenMenu = (entry: WaterLogEntry, date: string, event: any) => {
    const y = event?.nativeEvent?.pageY || 300;
    const x = event?.nativeEvent?.pageX;
    setActiveMenu({ entry, date, positionY: y, positionX: x });
  };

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

  const handleStartEdit = () => {
    if (!activeMenu) return;
    setEditingEntry({ entry: activeMenu.entry, date: activeMenu.date });
    setActiveMenu(null);
  };

  const handleSaveEdit = (amountMl: number, beverageType: string) => {
    if (!editingEntry) return;
    updateWaterEntry(editingEntry.entry.id, { amountMl, beverageType }, editingEntry.date);
    setEditingEntry(null);
  };

  const renderBeverageIcon = (entry: WaterLogEntry) => {
    return renderBeverageIconElement(entry.beverageType, 20);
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
              Water Intake History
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

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {dateGroups.map(group => (
          <View key={`group_${group.dateStr}`} style={styles.groupSection}>
            <Text style={styles.groupHeaderTitle}>{group.headerTitle}</Text>

            <View style={styles.groupCard}>
              {group.entries.length === 0 ? (
                <EmptyClipboardIllustration />
              ) : (
                group.entries.map((entry, idx) => {
                  const isFirst = idx === 0;
                  return (
                    <View
                      key={entry.id || `entry_${group.dateStr}_${idx}`}
                      style={[styles.entryRow, !isFirst && styles.rowBorderTop]}
                    >
                      <View
                        style={[
                          styles.beverageIconCol,
                          { backgroundColor: getBeverageBg(entry.beverageType) },
                        ]}
                      >
                        {renderBeverageIcon(entry)}
                      </View>

                      <View style={styles.beverageInfoCol}>
                        <Text style={styles.beverageName}>
                          {getBeverageName(entry.beverageType)}
                        </Text>
                        <Text style={styles.beverageTime}>
                          {formatTime12h(entry.loggedAt, '08:00 AM')}
                          {countsTowardWater(entry.beverageType)
                            ? ''
                            : " · Doesn't count toward water"}
                        </Text>
                      </View>

                      <Text style={styles.beverageAmount}>{fmtInt(entry.amountMl)} mL</Text>

                      <Pressable
                        style={({ pressed }) => [
                          styles.menuTriggerBtn,
                          pressed && styles.btnPressed,
                        ]}
                        onPress={e => handleOpenMenu(entry, group.dateStr, e)}
                        accessibilityRole="button"
                        accessibilityLabel={`Options for ${entry.amountMl} mL entry`}
                      >
                        <Ionicons name="ellipsis-vertical" size={16} color={Colors.textSecondary} />
                      </Pressable>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      <EntryActionPopover
        look={ENTRY_POPOVER_LOOKS.water}
        visible={!!activeMenu}
        positionY={activeMenu?.positionY || 300}
        positionX={activeMenu?.positionX}
        onEdit={handleStartEdit}
        onDelete={handleDelete}
        onClose={() => setActiveMenu(null)}
      />

      <WaterEntryEditSheet
        entry={editingEntry?.entry ?? null}
        variant="screen"
        onSave={handleSaveEdit}
        onClose={() => setEditingEntry(null)}
      />

      {undoToast && (
        <View style={[styles.undoToastWrapper, { pointerEvents: 'box-none' as any }]}>
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(200)}
            exiting={reducedMotion ? undefined : FadeOutDown.duration(180)}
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
        </View>
      )}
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
  },
  groupSection: {
    marginBottom: 16,
  },
  groupHeaderTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textMuted,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  groupCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    marginHorizontal: 16,
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    shadowOpacity: 0,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  rowBorderTop: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceLow,
  },
  beverageIconCol: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  beverageInfoCol: {
    flex: 1,
  },
  beverageName: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  beverageTime: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  beverageAmount: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginRight: 12,
  },
  menuTriggerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  popoverOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingRight: 32,
  },
  popoverCard: {
    position: 'absolute',
    right: 28,
    width: 140,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 4,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  popoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 10,
  },
  popoverRowPressed: {
    backgroundColor: Colors.surfaceLow,
  },
  popoverEditText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  popoverDeleteText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.danger,
  },
  popoverDivider: {
    height: 1,
    backgroundColor: Colors.surfaceInset,
    marginHorizontal: 10,
  },
  headerRightSpacer: {
    width: 38,
    height: 38,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 8,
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
