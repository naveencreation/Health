import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useHydration } from '../hooks/useHydration';
import { WaterLogEntry } from '@/types';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { getBeverageName, getBeverageBg, countsTowardWater } from '../services/beverages';
import { waterRowsForDay } from '../services/waterHistory';
import { renderBeverageIconElement } from './beverageIcons';
import { WaterEntryEditSheet } from './WaterEntryEditSheet';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { formatTime12h, fmtInt } from '@/utils/format';

const EmptyClipboardIllustration: React.FC<{ title: string }> = ({ title }) => (
  <View style={styles.emptyContainer}>
    <Svg width={100} height={85} viewBox="0 0 100 85" fill="none">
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
        <Rect x="29" y="5" width="12" height="4" rx="1.5" fill="#38BDF8" opacity={0.6} />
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
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      </G>
    </Svg>
    <Text style={styles.emptyTitle}>{title}</Text>
  </View>
);

export interface WaterHistoryCardProps {
  onViewAll: () => void;
  style?: StyleProp<ViewStyle>;
}

export const WaterHistoryCard: React.FC<WaterHistoryCardProps> = ({ onViewAll, style }) => {
  const {
    date,
    loggedTotalMl: totalWaterMl,
    waterEntries,
    removeWaterEntry,
    updateWaterEntry,
  } = useHydration();

  // Entries plus a row for any water they do not cover, so the list always matches the total
  const displayEntries: WaterLogEntry[] = React.useMemo(
    () => waterRowsForDay(date, { waterMl: totalWaterMl, waterEntries }),
    [waterEntries, totalWaterMl, date]
  );

  const [actionMenu, setActionMenu] = useState<{
    entry: WaterLogEntry;
    positionY: number;
    positionX?: number;
  } | null>(null);

  const [editingEntry, setEditingEntry] = useState<WaterLogEntry | null>(null);

  const [entryToDelete, setEntryToDelete] = useState<WaterLogEntry | null>(null);

  const handleOpenActionMenu = (entry: WaterLogEntry, event?: any) => {
    const y = event?.nativeEvent?.pageY || 350;
    const x = event?.nativeEvent?.pageX;
    setActionMenu({ entry, positionY: y, positionX: x });
  };

  const handleStartEdit = () => {
    if (!actionMenu) return;
    const entryToEdit = actionMenu.entry;
    setActionMenu(null);
    setEditingEntry(entryToEdit);
  };

  const handleSaveEdit = (amountMl: number, beverageType: string) => {
    if (!editingEntry) return;
    updateWaterEntry(editingEntry.id, { amountMl, beverageType }, date);
    setEditingEntry(null);
  };

  const handlePromptDelete = () => {
    if (!actionMenu) return;
    const toDelete = actionMenu.entry;
    setActionMenu(null);
    setEntryToDelete(toDelete);
  };

  const handleConfirmDelete = () => {
    if (!entryToDelete) return;
    removeWaterEntry(entryToDelete.id, date);
    setEntryToDelete(null);
  };

  const previewEntries = displayEntries.slice(0, 3);
  const hasEntries = displayEntries.length > 0;

  return (
    <View style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeftRow}>
          <Text style={styles.headerTitle}>History</Text>
          {displayEntries.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{displayEntries.length}</Text>
            </View>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.btnPressed]}
          onPress={onViewAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="View all water history logs"
        >
          <Text style={styles.viewAllText}>View All</Text>
          <Ionicons name={ActionIcons.arrowForward} size={IconSizes.compact} color={Colors.water} />
        </Pressable>
      </View>
      <View style={styles.headerDivider} />
      {!hasEntries ? (
        <EmptyClipboardIllustration title="No water logged this day" />
      ) : (
        <View style={styles.listContainer}>
          {previewEntries.map((entry, index) => {
            const isFirst = index === 0;
            return (
              <View
                key={entry.id || `entry_${index}`}
                style={[styles.historyRow, !isFirst && styles.rowBorderTop]}
              >
                <View
                  style={[
                    styles.beverageIconBox,
                    { backgroundColor: getBeverageBg(entry.beverageType) },
                  ]}
                >
                  {renderBeverageIconElement(entry.beverageType, 18)}
                </View>

                <View style={styles.beverageInfo}>
                  <Text style={styles.beverageName}>{getBeverageName(entry.beverageType)}</Text>
                  <Text style={styles.beverageTime}>
                    {formatTime12h(entry.loggedAt ?? new Date(), '08:00 AM')}
                    {countsTowardWater(entry.beverageType) ? '' : " · Doesn't count toward water"}
                  </Text>
                </View>

                <Text style={styles.beverageAmount}>{fmtInt(entry.amountMl)} mL</Text>

                <Pressable
                  style={({ pressed }) => [styles.menuTriggerBtn, pressed && styles.btnPressed]}
                  onPress={e => handleOpenActionMenu(entry, e)}
                  accessibilityRole="button"
                  accessibilityLabel={`Options for ${entry.amountMl} mL entry`}
                >
                  <Ionicons name="ellipsis-vertical" size={16} color={Colors.textSecondary} />
                </Pressable>
              </View>
            );
          })}

          {displayEntries.length > 3 && (
            <Pressable
              style={({ pressed }) => [styles.moreFooterBtn, pressed && styles.btnPressed]}
              onPress={onViewAll}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`View all ${displayEntries.length} water logs`}
            >
              <Text style={styles.moreFooterText}>
                +{displayEntries.length - 3} more{' '}
                {displayEntries.length - 3 === 1 ? 'record' : 'records'}
              </Text>
            </Pressable>
          )}
        </View>
      )}
      <EntryActionPopover
        look={ENTRY_POPOVER_LOOKS.water}
        visible={!!actionMenu}
        positionY={actionMenu?.positionY || 350}
        positionX={actionMenu?.positionX}
        onEdit={handleStartEdit}
        onDelete={handlePromptDelete}
        onClose={() => setActionMenu(null)}
      />
      <WaterEntryEditSheet
        entry={editingEntry}
        variant="card"
        onSave={handleSaveEdit}
        onClose={() => setEditingEntry(null)}
      />
      <Modal
        visible={!!entryToDelete}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setEntryToDelete(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setEntryToDelete(null)}>
          <Pressable style={styles.actionSheetContent} onPress={e => e.stopPropagation()}>
            <View style={styles.deleteConfirmHeader}>
              <View style={styles.deleteConfirmIconBox}>
                <Ionicons name="trash-outline" size={24} color={Colors.danger} />
              </View>
              <Text style={styles.deleteConfirmTitle}>Delete Hydration Entry?</Text>
              <Text style={styles.deleteConfirmSubtitle}>
                This will remove {fmtInt(entryToDelete?.amountMl ?? 0)} mL from the selected day’s
                logged total.
              </Text>
            </View>

            <View style={styles.actionButtonsCol}>
              <Pressable
                style={({ pressed }) => [styles.deleteConfirmBtn, pressed && styles.btnPressed]}
                onPress={handleConfirmDelete}
                accessibilityRole="button"
                accessibilityLabel="Confirm delete entry"
              >
                <Text style={styles.deleteConfirmBtnText}>Delete Entry</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.btnPressed]}
                onPress={() => setEntryToDelete(null)}
                accessibilityRole="button"
                accessibilityLabel="Cancel delete"
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 20,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: Colors.waterTrack,
  },
  countBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.water,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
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
    color: Colors.water,
  },
  headerDivider: {
    height: 1,
    backgroundColor: Colors.surfaceInset,
    marginTop: 12,
    marginBottom: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 8,
  },
  listContainer: {
    marginTop: 2,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  rowBorderTop: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceLow,
  },
  beverageIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  beverageInfo: {
    flex: 1,
  },
  beverageName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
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
    fontSize: 14,
    color: Colors.textPrimary,
    marginRight: 8,
  },
  menuTriggerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  moreFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceLow,
    gap: 4,
  },
  moreFooterText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  actionSheetContent: {
    backgroundColor: Colors.card,
    borderRadius: 22,
    borderCurve: 'continuous',
    width: '100%',
    maxWidth: 340,
    padding: 20,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  actionSheetHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  actionEntryIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionSheetTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
  },
  actionSheetSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  actionMenuRowsContainer: {
    backgroundColor: Colors.surfaceLow,
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingVertical: 2,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.surfaceInset,
  },
  actionMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  actionMenuDivider: {
    height: 1,
    backgroundColor: Colors.surfaceInset,
    marginHorizontal: 12,
  },
  editActionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.waterTrack,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  deleteActionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionMenuTextContainer: {
    flex: 1,
  },
  actionMenuPrimaryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  deleteActionPrimaryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.danger,
  },
  actionMenuSecondaryText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  deleteConfirmHeader: {
    alignItems: 'center',
    marginBottom: 18,
  },
  deleteConfirmIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  deleteConfirmTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  deleteConfirmSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  actionButtonsCol: {
    gap: 10,
  },
  deleteConfirmBtn: {
    backgroundColor: Colors.danger,
    height: 46,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textInverse,
  },
  cancelBtn: {
    backgroundColor: Colors.surfaceInset,
    height: 46,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textSlate600,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
