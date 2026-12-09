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
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { SwipeRow } from '@/components/motion/SwipeRow';
import { TickRing } from '@/components/motion/TickRing';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { KeypadField } from './NumericKeypadSheet';
import { SetStepper } from './SetStepper';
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
  /** Number shown on a working set's badge: working sets so far, warm-ups not counted. */
  workingNumber?: number;
  /** Every callback is keyed by set id so the parent can pass one stable function per prop. */
  onToggleDone: (setId: string) => void;
  onOpenKeypad: (setId: string, field: KeypadField) => void;
  /** Step the primary (weight / time) or secondary (reps / distance) value. False = at a limit. */
  onStep: (setId: string, cell: 'primary' | 'secondary', dir: 1 | -1) => boolean;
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
  workingNumber,
  onToggleDone,
  onOpenKeypad,
  onStep,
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
  const num = workingNumber ?? index + 1;
  const badgeLabel = set.kind === 'N' ? String(num) : set.kind === 'W' ? 'W' : `${num}·${set.kind}`;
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
  const stepPrimary = useCallback(
    (dir: 1 | -1) => onStep(set.id, 'primary', dir),
    [onStep, set.id]
  );
  const stepSecondary = useCallback(
    (dir: 1 | -1) => onStep(set.id, 'secondary', dir),
    [onStep, set.id]
  );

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

        {badgeNode}

        <SetStepper
          display={weightText}
          onStep={stepPrimary}
          onPressValue={handlePrimary}
          valueColor={valueColor}
          label={
            isTimeOnly || isDistance
              ? 'duration'
              : isAssisted
                ? `assist in ${weightUnit}`
                : weightWord
          }
          done={set.done}
          large={large}
          valueTestID={`set-primary-${set.id}`}
        />

        {!isTimeOnly ? (
          <SetStepper
            display={repsText}
            onStep={stepSecondary}
            onPressValue={handleSecondary}
            valueColor={valueColor}
            label={isDistance ? 'distance' : 'reps'}
            done={set.done}
            large={large}
            tag={rpeShown != null ? `${rpeMode === 'rir' ? 'RIR' : '@'}${rpeShown}` : undefined}
            tagTestID={`set-rpe-${set.id}`}
            valueTestID={`set-secondary-${set.id}`}
          />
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
