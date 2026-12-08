import React, { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { SwipeRow } from '@/components/motion/SwipeRow';
import { TickRing } from '@/components/motion/TickRing';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { KeypadField } from './NumericKeypadSheet';
import { SetKind, TrackingType, WorkoutSet } from '../types/training.types';

/** Kind badge colours (spec 4.1): amber warm-up, training drop, red failure. */
const KIND_STYLE: Record<SetKind, { fg: string; bg: string }> = {
  N: { fg: Colors.textPrimary, bg: Colors.surfaceInset },
  W: { fg: Colors.warningDark, bg: Colors.warningLight },
  D: { fg: Colors.trainingDark, bg: Colors.trainingLight },
  F: { fg: Colors.dangerDark, bg: Colors.dangerLight },
};

const KIND_WORD: Record<SetKind, string> = {
  N: 'working set',
  W: 'warm-up',
  D: 'drop set',
  F: 'failure set',
};

const ROW_HEIGHT = 52;
const LARGE_FONT_SCALE = 1.15;

export interface SetRowProps {
  index: number;
  set: WorkoutSet;
  exerciseType: TrackingType;
  weightUnit: WeightUnit;
  rpeMode: 'off' | 'rpe' | 'rir';
  isPr?: boolean;
  /** The next set to do: gets the 2 px training accent. */
  isHighlighted?: boolean;
  /** Every callback is keyed by set id so the parent can pass one stable function per prop. */
  onToggleDone: (setId: string) => void;
  onOpenKeypad: (setId: string, field: KeypadField) => void;
  onCopyPrev: (setId: string) => void;
  /** Kind badge tap and row long-press: Duplicate, Set kind, Rest for this set, Delete. */
  onOpenMenu: (setId: string) => void;
  /** Swipe-left delete (M11). Must run the same delete + undo path as the ⋯ menu. Omit to disable. */
  /** Swipe-to-delete; return `false` when nothing was removed so the row restores itself. */
  onDelete?: (setId: string) => boolean | void;
}

export function formatPrev(
  set: WorkoutSet,
  exerciseType: TrackingType,
  weightUnit: WeightUnit
): string {
  if (exerciseType === 'duration' || exerciseType === 'distance_duration') {
    if (set.prevDurationSec != null && set.prevDurationSec > 0) {
      return `${set.prevDurationSec}s`;
    }
    return '—';
  }
  const rawW = set.prevWeightKg != null ? Math.abs(set.prevWeightKg) : 0;
  const hasW = rawW > 0;
  const hasR = set.prevReps != null && set.prevReps > 0;
  if (!hasW && !hasR) return '—';
  if (exerciseType === 'bodyweight_reps' && !hasW) return `BW×${set.prevReps ?? 0}`;
  const wVal = hasW ? kgToDisplay(rawW, weightUnit) : 0;
  const wStr = exerciseType === 'assisted' && hasW ? `-${wVal}` : `${wVal}`;
  return `${wStr}×${set.prevReps ?? 0}`;
}

function unitWord(unit: WeightUnit): string {
  return unit === 'lbs' ? 'pounds' : 'kilograms';
}

function SetRowImpl({
  index,
  set,
  exerciseType,
  weightUnit,
  rpeMode,
  isPr,
  isHighlighted = false,
  onToggleDone,
  onOpenKeypad,
  onCopyPrev,
  onOpenMenu,
  onDelete,
}: SetRowProps) {
  const { fontScale } = useWindowDimensions();
  const reducedMotion = useMotionPreference();
  const large = fontScale > LARGE_FONT_SCALE;

  const isTimeOnly = exerciseType === 'duration';
  const isDistance = exerciseType === 'distance_duration';
  const isAssisted = exerciseType === 'assisted';
  const kind = KIND_STYLE[set.kind];
  const badgeLabel = set.kind === 'N' ? String(index + 1) : set.kind;
  const prevText = formatPrev(set, exerciseType, weightUnit);
  const hasPrev = prevText !== '—';

  const donePct = useSharedValue(set.done ? 1 : 0);
  const prScale = useSharedValue(1);
  const wasPr = React.useRef(Boolean(isPr));
  const firstRender = React.useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    donePct.value = withTiming(set.done ? 1 : 0, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeInOut,
    });
  }, [set.done, donePct]);

  // M17 small: the PR chip pops 0.9 to 1 over 180 ms when this set newly beats the record.
  useEffect(() => {
    if (isPr && !wasPr.current && !reducedMotion) {
      prScale.value = 0.9;
      prScale.value = withTiming(1, {
        duration: MotionDurations.standard,
        easing: MotionCurves.decelerate,
      });
    }
    wasPr.current = Boolean(isPr);
  }, [isPr, reducedMotion, prScale]);

  const rowBg = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(donePct.value, [0, 1], [Colors.card, Colors.trainingLight]),
  }));
  const prAnim = useAnimatedStyle(() => ({ transform: [{ scale: prScale.value }] }));

  const weightText =
    isTimeOnly || isDistance
      ? set.durationSec != null
        ? `${set.durationSec}s`
        : '—'
      : set.weightKg != null
        ? isAssisted
          ? set.weightKg === 0
            ? '0'
            : `-${kgToDisplay(Math.abs(set.weightKg), weightUnit)}`
          : String(kgToDisplay(set.weightKg, weightUnit))
        : exerciseType === 'bodyweight_reps'
          ? '+0'
          : '—';

  const repsText = isDistance
    ? set.distanceKm != null
      ? `${set.distanceKm}`
      : '—'
    : set.reps != null
      ? String(set.reps)
      : '—';

  const handlePrimary = useCallback(
    () => onOpenKeypad(set.id, isTimeOnly || isDistance ? 'duration' : 'weight'),
    [onOpenKeypad, set.id, isTimeOnly, isDistance]
  );
  const handleSecondary = useCallback(
    () => onOpenKeypad(set.id, isDistance ? 'distance' : 'reps'),
    [onOpenKeypad, set.id, isDistance]
  );
  const handleDone = useCallback(() => onToggleDone(set.id), [onToggleDone, set.id]);
  const handleDelete = useCallback(() => onDelete?.(set.id), [onDelete, set.id]);
  const handleMenu = useCallback(() => onOpenMenu(set.id), [onOpenMenu, set.id]);
  const handleCopy = useCallback(() => onCopyPrev(set.id), [onCopyPrev, set.id]);

  const valueColor = set.done ? Colors.trainingDark : Colors.textPrimary;
  const rpeShown =
    rpeMode !== 'off' && set.rpe != null ? (rpeMode === 'rir' ? 10 - set.rpe : set.rpe) : null;

  const weightWord = isTimeOnly || isDistance ? 'duration' : isAssisted ? 'assist' : 'weight';
  const summary = [
    `Set ${index + 1}`,
    KIND_WORD[set.kind],
    hasPrev ? `previous ${prevText.replace('×', ' for ')} reps` : 'no previous',
    `${weightWord} ${weightText === '—' ? 'empty' : weightText}${
      !isTimeOnly && !isDistance && weightText !== '—' ? ` ${unitWord(weightUnit)}` : ''
    }`,
    !isTimeOnly
      ? `${isDistance ? 'distance' : 'reps'} ${repsText === '—' ? 'empty' : repsText}`
      : '',
    set.done ? 'completed' : 'not completed',
  ]
    .filter(Boolean)
    .join(', ');

  const prevNode = (
    <Pressable
      onPress={handleCopy}
      disabled={!hasPrev}
      hitSlop={{ top: 6, bottom: 6 }}
      style={[styles.prevCell, large && styles.prevCellLarge]}
      accessibilityRole="button"
      accessibilityLabel={hasPrev ? `Copy previous ${prevText}` : 'No previous set'}
      testID={`set-prev-${set.id}`}
    >
      <Text style={styles.prevText} numberOfLines={1}>
        {prevText}
      </Text>
    </Pressable>
  );

  const badgeNode = (
    <Pressable
      onPress={handleMenu}
      style={[styles.kindBadge, { backgroundColor: kind.bg }]}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={`Set ${index + 1} options`}
      accessibilityHint="Opens duplicate, set type, rest and delete"
      testID={`set-kind-${set.id}`}
    >
      <Text style={[styles.kindText, { color: kind.fg }]}>{badgeLabel}</Text>
    </Pressable>
  );

  const rowNode = (
    <Pressable
      onLongPress={handleMenu}
      delayLongPress={350}
      accessible={false}
      testID={`set-row-${set.id}`}
    >
      <Animated.View
        style={[styles.row, large ? styles.rowLarge : styles.rowFixed, rowBg]}
        accessibilityLabel={summary}
      >
        {isHighlighted && !set.done ? <View style={styles.accent} pointerEvents="none" /> : null}

        {large ? (
          <View style={styles.leftStack}>
            {badgeNode}
            {prevNode}
          </View>
        ) : (
          <>
            {badgeNode}
            {prevNode}
          </>
        )}

        <Pressable
          onPress={handlePrimary}
          style={[styles.input, large && styles.inputLarge]}
          accessibilityRole="button"
          accessibilityLabel={
            isTimeOnly || isDistance
              ? 'Edit duration'
              : isAssisted
                ? `Edit assisted weight in ${weightUnit}`
                : `Edit weight in ${weightUnit}`
          }
          testID={`set-primary-${set.id}`}
        >
          <Text
            style={[styles.inputText, { color: valueColor }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {weightText}
          </Text>
        </Pressable>

        {!isTimeOnly ? (
          <Pressable
            onPress={handleSecondary}
            style={[styles.input, large && styles.inputLarge]}
            accessibilityRole="button"
            accessibilityLabel={isDistance ? 'Edit distance' : 'Edit reps'}
            testID={`set-secondary-${set.id}`}
          >
            <Text
              style={[styles.inputText, { color: valueColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {repsText}
            </Text>
            {rpeShown != null ? (
              <Text style={styles.rpeTag} testID={`set-rpe-${set.id}`}>
                {rpeMode === 'rir' ? 'RIR' : '@'}
                {rpeShown}
              </Text>
            ) : null}
          </Pressable>
        ) : null}

        {isPr ? (
          <Animated.View
            style={[styles.prChip, prAnim]}
            testID={`set-pr-${set.id}`}
            accessibilityLabel="Personal record"
          >
            <Ionicons name="trophy" size={16} color={Colors.warningDark} />
          </Animated.View>
        ) : null}

        <TickRing
          checked={set.done}
          onToggle={handleDone}
          size={34}
          haptic={false}
          accessibilityLabel={`Set ${index + 1} complete`}
          testID={`set-done-${set.id}`}
        />
      </Animated.View>
    </Pressable>
  );

  return onDelete ? (
    <SwipeRow onCommit={handleDelete} actionLabel="Delete" testID={`set-swipe-${set.id}`}>
      {rowNode}
    </SwipeRow>
  ) : (
    rowNode
  );
}

export const SetRow = React.memo(SetRowImpl);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 6,
    paddingRight: 2,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  rowFixed: {
    height: ROW_HEIGHT,
  },
  rowLarge: {
    minHeight: ROW_HEIGHT + 8,
    paddingVertical: 4,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: Colors.training,
  },
  leftStack: {
    width: 56,
    alignItems: 'center',
    gap: 2,
  },
  kindBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.4,
  },
  prevCell: {
    width: 52,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prevCellLarge: {
    width: 56,
    minHeight: 24,
  },
  prevText: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  input: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 72,
    minWidth: 56,
    height: 40,
    borderRadius: 8,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  inputLarge: {
    height: 48,
  },
  inputText: {
    ...Typography.telemetryMacro,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  rpeTag: {
    position: 'absolute',
    right: 4,
    bottom: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.trainingDark,
  },
  prChip: {
    position: 'absolute',
    right: 50,
    top: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
