import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useHydration } from '../hooks/useHydration';
import { WaterLogEntry } from '@/types';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionDurations } from '@/theme/motion';
import { useFrozenWhileClosing } from '@/components/motion/usePresence';
import { waterRowsForDay } from '../services/waterHistory';
import { WaterTimelineRow, timelinePosition } from './WaterTimelineRow';
import { WaterEntryEditSheet } from './WaterEntryEditSheet';
import { fmtInt } from '@/utils/format';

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

  const [editingEntry, setEditingEntry] = useState<WaterLogEntry | null>(null);

  const [entryToDelete, setEntryToDelete] = useState<WaterLogEntry | null>(null);
  // The dialog keeps its amount while it fades out
  const { value: shownDelete } = useFrozenWhileClosing(
    entryToDelete,
    MotionDurations.emphasized + 80
  );

  const handleSaveEdit = (amountMl: number, beverageType: string) => {
    if (!editingEntry) return;
    updateWaterEntry(editingEntry.id, { amountMl, beverageType }, date);
    setEditingEntry(null);
  };

  const handleConfirmDelete = () => {
    if (!entryToDelete) return;
    removeWaterEntry(entryToDelete.id, date);
    setEntryToDelete(null);
  };

  const previewEntries = displayEntries.slice(0, 3);
  const hasEntries = displayEntries.length > 0;
  const hasMore = displayEntries.length > 3;

  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>History</Text>

        <Pressable
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.btnPressed]}
          onPress={onViewAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="View all water history logs"
        >
          <Text style={styles.viewAllText}>View all</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.water} />
        </Pressable>
      </View>

      {hasEntries ? (
        <Text style={styles.subtitle}>
          {`${fmtInt(totalWaterMl)} mL · ${displayEntries.length} ${
            displayEntries.length === 1 ? 'drink' : 'drinks'
          }`}
        </Text>
      ) : null}

      <View style={styles.cardContainer}>
        {!hasEntries ? (
          <EmptyClipboardIllustration title="No water logged this day" />
        ) : (
          <View style={styles.listArea}>
            {previewEntries.map((entry, index) => (
              <WaterTimelineRow
                key={entry.id || `entry_${index}`}
                entry={entry}
                position={timelinePosition(index, previewEntries.length, hasMore)}
                onPressEdit={() => setEditingEntry(entry)}
                onPressDelete={() => setEntryToDelete(entry)}
              />
            ))}

            {hasMore ? (
              <Pressable
                style={({ pressed }) => [styles.showAllBtn, pressed && styles.btnPressed]}
                onPress={onViewAll}
                accessibilityRole="button"
                accessibilityLabel={`View all ${displayEntries.length} water logs`}
              >
                <Text style={styles.showAllText}>{`Show all ${displayEntries.length}`}</Text>
                <Ionicons name="chevron-forward" size={14} color={Colors.water} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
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
                This will remove {fmtInt(shownDelete?.amountMl ?? 0)} mL from the selected day’s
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
  wrapper: {
    marginHorizontal: 16,
    marginTop: 10,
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
    color: Colors.water,
  },
  subtitle: {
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
  showAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingLeft: 122,
  },
  showAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.water,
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
