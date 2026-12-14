import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';

/** What differs between the lists that use the popover; the layout and behaviour are shared. */
export interface EntryPopoverLook {
  /** Distance from the right edge when the tap position is unknown (on top of the phone frame) */
  rightOffset: number;
  /** Height used to decide whether the menu opens upwards; defaults to the two-row menu */
  cardHeight?: number;
  /** Width of the note-only menu shown when delete is not allowed */
  disabledCardWidth?: number;
  /** Override for the fade-in (defaults to MotionDurations.micro) */
  fadeInMs?: number;
  /** Override for the fade-out (defaults to MotionDurations.instant) */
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

const TEXT_COLOR = '#0F172A';
const DELETE_COLOR = '#EF4444';

/**
 * The floating Edit / Delete menu next to a row's three-dot button. It stays mounted, with the
 * props it last had while open, until its fade-out finishes.
 */
export const EntryActionPopover: React.FC<EntryActionPopoverProps> = props => {
  const { visible, look } = props;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  // Everything the menu draws, kept from the last open render so the exit shows the same menu
  // (state, adjusted while rendering: a props object is stable within one render pass)
  const [lastOpenProps, setLastOpenProps] = useState(props);
  if (visible && lastOpenProps !== props) setLastOpenProps(props);
  const shownProps = visible ? props : lastOpenProps;
  const { positionY, positionX, onEdit, deleteDisabledNote, onDelete, onClose } = shownProps;
  const shownLook = visible ? look : lastOpenProps.look;

  const [mounted, setMounted] = useState(visible);
  // Adjusted while rendering so the open's first frame already has the Modal mounted
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);

  const finishExit = useCallback(() => setMounted(false), []);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);
  const finishExitIfClosed = useCallback(() => {
    if (!visibleRef.current) finishExit();
  }, [finishExit]);

  useLayoutEffect(() => {
    if (visible) {
      progress.value = withTiming(1, {
        duration: shownLook.fadeInMs ?? MotionDurations.micro,
        easing: MotionCurves.easeOut,
      });
      return;
    }
    progress.value = withTiming(
      0,
      {
        duration: shownLook.fadeOutMs ?? MotionDurations.instant,
        easing: MotionCurves.easeIn,
      },
      finished => {
        if (finished) runOnJS(finishExitIfClosed)();
      }
    );
  }, [visible, progress, shownLook.fadeInMs, shownLook.fadeOutMs, finishExitIfClosed]);

  // The scrim and the card fade as one layer
  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  if (!mounted) return null;

  // Auto-flip: if the anchor is close to the bottom of the screen, open upwards
  const cardHeight = shownLook.cardHeight ?? CARD_HEIGHT;
  const isNearBottom = positionY + cardHeight > screenHeight - 90;
  const top = isNearBottom
    ? Math.max(50, positionY - cardHeight - 6)
    : Math.max(50, positionY - 14);

  const contentMaxOffset = (screenWidth - Math.min(screenWidth, 480)) / 2;
  const right = positionX
    ? Math.max(20, screenWidth - positionX + 10)
    : contentMaxOffset + shownLook.rightOffset;

  return (
    <Modal
      visible
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <Animated.View
        style={[shownLook.overlay, fadeStyle]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={shownLook.closeLabel ?? DEFAULT_CLOSE_LABEL}
        />

        <View
          style={[
            styles.popoverCard,
            shownLook.card,
            deleteDisabledNote !== undefined &&
              shownLook.disabledCardWidth !== undefined && { width: shownLook.disabledCardWidth },
            { top, right },
          ]}
        >
          {onEdit ? (
            <>
              <Pressable
                style={({ pressed }) => [
                  styles.menuRow,
                  shownLook.row,
                  pressed && styles.rowPressed,
                ]}
                onPress={() => {
                  onClose();
                  onEdit();
                }}
                accessibilityRole="button"
                accessibilityLabel={shownLook.editLabel}
              >
                <Ionicons name="pencil-outline" size={18} color={TEXT_COLOR} />
                <Text style={[styles.actionText, shownLook.text, { color: TEXT_COLOR }]}>Edit</Text>
              </Pressable>

              <View style={shownLook.divider} />
            </>
          ) : null}

          {deleteDisabledNote !== undefined ? (
            <View style={[styles.menuRow, shownLook.row]}>
              <Ionicons name="sync-outline" size={18} color={Colors.textSecondary} />
              <Text
                style={[
                  styles.actionText,
                  shownLook.text,
                  { flex: 1, color: Colors.textSecondary },
                ]}
              >
                {deleteDisabledNote}
              </Text>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.menuRow,
                shownLook.row,
                pressed && shownLook.deleteRowPressed,
              ]}
              onPress={() => {
                onClose();
                onDelete();
              }}
              accessibilityRole="button"
              accessibilityLabel={shownLook.deleteLabel}
            >
              <Ionicons name="trash-outline" size={18} color={DELETE_COLOR} />
              <Text style={[styles.actionText, shownLook.text, { color: DELETE_COLOR }]}>
                Delete
              </Text>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  popoverCard: {
    position: 'absolute',
    width: CARD_WIDTH,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    // No Android elevation: it squares off the rounded card and pops while it fades
    elevation: 0,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  rowPressed: {
    backgroundColor: '#F8FAFC',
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
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
  },
  card: {
    borderCurve: 'continuous',
    shadowColor: '#0F172A',
    shadowRadius: 16,
  },
  row: { paddingHorizontal: 14, gap: 10, borderRadius: 10, marginHorizontal: 2 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 8,
    marginVertical: 1,
  },
  text: { letterSpacing: -0.2 },
  deleteRowPressed: { backgroundColor: '#FEF2F2' },
});

const weightLook = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'transparent' },
  card: { shadowColor: Colors.shadowColor, shadowRadius: 10 },
  row: { paddingHorizontal: 12, gap: 9 },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginHorizontal: 8 },
  text: {},
  deleteRowPressed: { backgroundColor: '#F8FAFC' },
});

const stepLook = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.15)' },
  card: { width: 118, shadowColor: '#0F172A', shadowRadius: 10, elevation: 0, zIndex: 9999 },
  row: { paddingVertical: 10, paddingHorizontal: 14, gap: 10 },
  divider: {},
  text: { fontSize: 13 },
  deleteRowPressed: { backgroundColor: '#F8FAFC' },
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
    closeLabel: 'Close action options menu',
    editLabel: 'Edit entry',
    deleteLabel: 'Delete entry',
    ...stepLook,
  },
};
