import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { Stepper } from '@/components/common/Stepper';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { haptics } from '@/utils/haptics';
import { useRestTimer } from '../hooks/useRestTimer';
import { formatRestClock } from '../services/trainingFormat';

// Kept for callers that still import the formatter from here.
export { formatRestClock };

export const REST_DOCK_HEIGHT = 56;
const DONE_VISIBLE_MS = 5000;

export interface RestDockProps {
  restEndsAtMs: number | null;
  restDurationSec: number;
  restDoneAtMs: number | null;
  exerciseName?: string;
  /** "Set 3" for the "Rest done · Set 3 ready" line. */
  nextSetLabel?: string;
  onExpired: () => void;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
  onOpenSettings: () => void;
}

/**
 * Owns the rest-timer subscription so only this small component re-renders every tick; the
 * session screen just passes the draft's rest fields.
 */
export const RestDock: React.FC<RestDockProps> = ({
  restEndsAtMs,
  restDurationSec,
  restDoneAtMs,
  exerciseName,
  nextSetLabel,
  onExpired,
  onAdjust,
  onSkip,
  onOpenSettings,
}) => {
  const timer = useRestTimer({
    restEndsAtMs,
    restDurationSec,
    restDoneAtMs,
    onExpiredWhileActive: onExpired,
  });
  const [doneHidden, setDoneHidden] = useState(false);

  useEffect(() => {
    setDoneHidden(false);
    if (restDoneAtMs == null) return;
    const left = Math.max(0, DONE_VISIBLE_MS - (Date.now() - restDoneAtMs));
    const id = setTimeout(() => setDoneHidden(true), left);
    return () => clearTimeout(id);
  }, [restDoneAtMs]);

  const finished = timer.isJustFinished && !timer.isRunning && !doneHidden;
  if (!timer.isRunning && !finished) return null;

  return (
    <RestDockBody
      finished={finished}
      remainingSec={timer.remainingSec}
      totalSec={timer.totalSec}
      exerciseName={exerciseName}
      nextSetLabel={nextSetLabel}
      onAdjust={onAdjust}
      onSkip={onSkip}
      onOpenSettings={onOpenSettings}
    />
  );
};

interface RestDockBodyProps {
  finished: boolean;
  remainingSec: number;
  totalSec: number;
  exerciseName?: string;
  nextSetLabel?: string;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
  onOpenSettings: () => void;
}

const RestDockBody: React.FC<RestDockBodyProps> = ({
  finished,
  remainingSec,
  totalSec,
  exerciseName,
  nextSetLabel,
  onAdjust,
  onSkip,
  onOpenSettings,
}) => {
  const reducedMotion = useMotionPreference();
  const enter = useSharedValue(0);
  const doneSV = useSharedValue(finished ? 1 : 0);
  const fill = useSharedValue(Math.min(1, Math.max(0, remainingSec / totalSec)));
  const wasFinished = useRef(finished);

  useEffect(() => {
    enter.value = withTiming(1, {
      duration: MotionDurations.emphasized,
      easing: MotionCurves.easeOut,
    });
  }, [enter]);

  useEffect(() => {
    doneSV.value = withTiming(finished ? 1 : 0, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeInOut,
    });
    if (finished && !wasFinished.current) void haptics.warning();
    wasFinished.current = finished;
  }, [finished, doneSV]);

  // Drain linearly between the one-second ticks instead of jumping every tick.
  useEffect(() => {
    const now = Math.min(1, Math.max(0, remainingSec / totalSec));
    fill.value = now;
    if (reducedMotion || finished) return;
    fill.value = withTiming(Math.max(0, (remainingSec - 1) / totalSec), {
      duration: 1000,
      easing: Easing.linear,
    });
  }, [remainingSec, totalSec, reducedMotion, finished, fill]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: reducedMotion ? [] : [{ translateY: (1 - enter.value) * 16 }],
    backgroundColor: interpolateColor(doneSV.value, [0, 1], [Colors.card, Colors.successLight]),
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: `${Math.round(fill.value * 1000) / 10}%` }));

  if (finished) {
    return (
      <Animated.View
        style={[styles.dock, styles.dockDone, containerStyle]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Rest done. ${nextSetLabel ?? 'Next set'} ready`}
        testID="rest-done-banner"
      >
        <Text style={styles.doneTitle}>Rest done · {nextSetLabel ?? 'Next set'} ready</Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.dock, containerStyle]} testID="rest-dock">
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, fillStyle]} />
      </View>
      <View style={styles.row}>
        <Pressable
          onPress={onOpenSettings}
          style={styles.clockWrap}
          accessibilityRole="button"
          accessibilityLabel={`Rest timer, ${formatRestClock(remainingSec)} left. Opens rest settings`}
          testID="rest-open-settings"
        >
          <Text style={styles.clockText}>{formatRestClock(remainingSec)}</Text>
          <Text style={styles.subText} numberOfLines={1}>
            Rest{exerciseName ? ` · ${exerciseName}` : ''}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onAdjust(-15)}
          style={styles.adjBtn}
          accessibilityRole="button"
          accessibilityLabel="Take 15 seconds off rest"
          testID="rest-minus-15"
        >
          <Text style={styles.adjText}>−15</Text>
        </Pressable>
        <Pressable
          onPress={() => onAdjust(15)}
          style={styles.adjBtn}
          accessibilityRole="button"
          accessibilityLabel="Add 15 seconds to rest"
          testID="rest-plus-15"
        >
          <Text style={styles.adjText}>+15</Text>
        </Pressable>
        <Pressable
          onPress={onSkip}
          style={styles.skipBtn}
          accessibilityRole="button"
          accessibilityLabel="Skip rest"
          testID="rest-skip"
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
};

export interface RestSheetProps {
  visible: boolean;
  exerciseName: string;
  currentSec: number;
  onApplyForExercise: (sec: number, saveDefault: boolean) => void;
  onStartTimerNow: (sec: number) => void;
  onClose: () => void;
}

const PRESETS = [30, 60, 90, 120, 150, 180, 240];

export const RestSheet: React.FC<RestSheetProps> = ({
  visible,
  exerciseName,
  currentSec,
  onApplyForExercise,
  onStartTimerNow,
  onClose,
}) => {
  const [sec, setSec] = React.useState(currentSec);

  React.useEffect(() => {
    if (visible) setSec(currentSec);
  }, [visible, currentSec]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`Rest · ${exerciseName}`}>
      <View style={styles.presetGrid}>
        {PRESETS.map(p => (
          <Chip
            key={p}
            label={formatRestClock(p)}
            selected={sec === p}
            tone="training"
            onPress={() => setSec(p)}
          />
        ))}
      </View>

      <View style={styles.stepperWrap}>
        <Stepper
          value={sec}
          min={15}
          max={600}
          step={15}
          format={formatRestClock}
          accessibilityLabel="Rest duration seconds"
          onChange={setSec}
        />
      </View>

      <View style={styles.sheetActions}>
        <Button
          variant="secondary"
          label="Start rest now"
          onPress={() => {
            onStartTimerNow(sec);
            onClose();
          }}
        />
        <Button
          variant="training"
          label="Save default for this exercise"
          onPress={() => {
            onApplyForExercise(sec, true);
            onClose();
          }}
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  dock: {
    height: REST_DOCK_HEIGHT,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  dockDone: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: Colors.successLight,
  },
  doneTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.successDark,
  },
  progressTrack: {
    height: 4,
    backgroundColor: Colors.trainingTrack,
  },
  progressFill: {
    height: 4,
    backgroundColor: Colors.training,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    gap: 4,
  },
  clockWrap: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  clockText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    lineHeight: 26,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  subText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  adjBtn: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  skipBtn: {
    minWidth: 56,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  stepperWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetActions: {
    gap: 10,
  },
});
