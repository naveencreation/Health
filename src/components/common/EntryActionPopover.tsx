import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';

/** What differs between the lists that use the popover; the layout and behaviour are shared. */
export interface EntryPopoverLook {
  /** Distance from the right edge when the tap position is unknown (on top of the phone frame) */
  rightOffset: number;
  /** Height used to decide whether the menu opens upwards; defaults to the two-row menu */
  cardHeight?: number;
  /** Width of the note-only menu shown when delete is not allowed */
  disabledCardWidth?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
  closeLabel?: string;
  editLabel: string;
  deleteLabel: string;
  overlay: StyleProp<ViewStyle>;
  card: StyleProp<ViewStyle>;
  row: StyleProp<ViewStyle>;
  divider: StyleProp<ViewStyle>;
  text: StyleProp<TextStyle>;
  deleteRowPressed: StyleProp<ViewStyle>;
}

export interface EntryActionPopoverProps {
  visible: boolean;
  positionY: number;
  positionX?: number;
  look: EntryPopoverLook;
  /** Omit for lists that only allow delete: the Edit row and divider are not drawn */
  onEdit?: () => void;
  /** When set, the menu shows this note instead of Delete (the entry cannot be removed) */
  deleteDisabledNote?: string;
  onDelete: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 136;
const CARD_HEIGHT = 88;
const DEFAULT_CLOSE_LABEL = 'Close options menu';

const TEXT_COLOR = Colors.textPrimary;
const DELETE_COLOR = Colors.danger;

/** The floating Edit / Delete menu next to a row's three-dot button. */
export const EntryActionPopover: React.FC<EntryActionPopoverProps> = ({
  visible,
  positionY,
  positionX,
  look,
  onEdit,
  deleteDisabledNote,
  onDelete,
  onClose,
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  if (!visible) return null;

  // Auto-flip: if the anchor is close to the bottom of the screen, open upwards
  const cardHeight = look.cardHeight ?? CARD_HEIGHT;
  const isNearBottom = positionY + cardHeight > screenHeight - 90;
  const top = isNearBottom
    ? Math.max(50, positionY - cardHeight - 6)
    : Math.max(50, positionY - 14);

  const contentMaxOffset = (screenWidth - Math.min(screenWidth, 480)) / 2;
  const right = positionX
    ? Math.max(20, screenWidth - positionX + 10)
    : contentMaxOffset + look.rightOffset;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <View style={look.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={look.closeLabel ?? DEFAULT_CLOSE_LABEL}
        />

        <Animated.View
          entering={FadeIn.duration(look.fadeInMs ?? 130)}
          exiting={FadeOut.duration(look.fadeOutMs ?? 90)}
          style={[
            styles.popoverCard,
            look.card,
            deleteDisabledNote !== undefined &&
              look.disabledCardWidth !== undefined && { width: look.disabledCardWidth },
            { top, right },
          ]}
        >
          {onEdit ? (
            <>
              <Pressable
                style={({ pressed }) => [styles.menuRow, look.row, pressed && styles.rowPressed]}
                onPress={() => {
                  onClose();
                  onEdit();
                }}
                accessibilityRole="button"
                accessibilityLabel={look.editLabel}
              >
                <Ionicons name="pencil-outline" size={18} color={TEXT_COLOR} />
                <Text style={[styles.actionText, look.text, { color: TEXT_COLOR }]}>Edit</Text>
              </Pressable>

              <View style={look.divider} />
            </>
          ) : null}

          {deleteDisabledNote !== undefined ? (
            <View style={[styles.menuRow, look.row]}>
              <Ionicons name="sync-outline" size={18} color={Colors.textSecondary} />
              <Text
                style={[styles.actionText, look.text, { flex: 1, color: Colors.textSecondary }]}
              >
                {deleteDisabledNote}
              </Text>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.menuRow, look.row, pressed && look.deleteRowPressed]}
              onPress={() => {
                onClose();
                onDelete();
              }}
              accessibilityRole="button"
              accessibilityLabel={look.deleteLabel}
            >
              <Ionicons name="trash-outline" size={18} color={DELETE_COLOR} />
              <Text style={[styles.actionText, look.text, { color: DELETE_COLOR }]}>Delete</Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  popoverCard: {
    position: 'absolute',
    width: CARD_WIDTH,
    backgroundColor: Colors.card,
    borderRadius: 14,
    paddingVertical: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    elevation: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceLow,
  },
  actionText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
  },
});

const waterLook = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.border,
  },
  card: {
    borderCurve: 'continuous',
    shadowColor: Colors.textPrimary,
    shadowRadius: 16,
  },
  row: { paddingHorizontal: 14, gap: 10, borderRadius: 10, marginHorizontal: 2 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.surfaceContainer,
    marginHorizontal: 8,
    marginVertical: 1,
  },
  text: { letterSpacing: -0.2 },
  deleteRowPressed: { backgroundColor: Colors.errorLight },
});

const weightLook = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'transparent' },
  card: { shadowColor: Colors.shadowColor, shadowRadius: 10 },
  row: { paddingHorizontal: 12, gap: 9 },
  divider: { height: 1, backgroundColor: Colors.surfaceContainer, marginHorizontal: 8 },
  text: {},
  deleteRowPressed: { backgroundColor: Colors.surfaceLow },
});

const stepLook = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(30, 36, 27, 0.15)' },
  card: {
    width: 118,
    shadowColor: Colors.textPrimary,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 9999,
  },
  row: { paddingVertical: 10, paddingHorizontal: 14, gap: 10 },
  divider: {},
  text: { fontSize: 13 },
  deleteRowPressed: { backgroundColor: Colors.surfaceLow },
});

export const ENTRY_POPOVER_LOOKS: Record<'water' | 'weight' | 'step', EntryPopoverLook> = {
  water: {
    rightOffset: 26,
    editLabel: 'Edit entry',
    deleteLabel: 'Delete entry',
    ...waterLook,
  },
  weight: {
    rightOffset: 26,
    editLabel: 'Edit weigh-in',
    deleteLabel: 'Delete weigh-in',
    ...weightLook,
  },
  step: {
    rightOffset: 24,
    cardHeight: 46,
    disabledCardWidth: 220,
    fadeInMs: 120,
    fadeOutMs: 80,
    closeLabel: 'Close action options menu',
    editLabel: 'Edit entry',
    deleteLabel: 'Delete entry',
    ...stepLook,
  },
};
