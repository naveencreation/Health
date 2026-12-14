import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { Enter, Exit, MotionCurves, MotionDurations } from '@/theme/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { Stepper } from '@/components/common/Stepper';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { PressableScale } from '@/components/motion/PressableScale';
import { RestDrainBar } from '@/components/motion/RestDrainBar';
import { useRestTimer } from '../hooks/useRestTimer';
import { formatRestClock } from '../services/trainingFormat';

// Kept for callers that still import the formatter from here.
export { formatRestClock };

const DONE_VISIBLE_MS = 5000;

export interface RestDockProps {
  restEndsAtMs: number | null;
  restDurationSec: number;
  restDoneAtMs: number | null;
  exerciseName?: string;
  /** "Set 3" for the "Rest done · Set 3 ready" line. */
  nextSetLabel?: string;
  /** Whole-session clock for the ELAPSED column. */
  getElapsedSec?: (nowMs?: number) => number;
  /** Working sets done / total in the session, for the SETS column. */
  setsDone?: number;
  setsTotal?: number;
  onExpired: () => void;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
  onOpenSettings: () => void;
  /** Mirrors the "vibrate at rest end" setting; gates the last-3-seconds and zero haptics. */
  vibrate?: boolean;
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
  setsDone = 0,
  setsTotal = 0,
  onExpired,
  onAdjust,
  onSkip,
  onOpenSettings,
  vibrate = false,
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
  const shown = timer.isRunning || finished;
  // A dock that is already up when this mounts (the exercise changed mid-rest) takes part in the
  // page's own entrance; only a dock that appears or disappears later animates itself in.
  const [prevShown, setPrevShown] = useState(shown);
  const [animateIn, setAnimateIn] = useState(false);
  if (shown !== prevShown) {
    setPrevShown(shown);
    if (shown) setAnimateIn(true);
  }
  if (!shown) return null;

  return (
    <RestDockBody
      finished={finished}
      remainingSec={timer.remainingSec}
      remainingMs={timer.remainingMs}
      totalSec={timer.totalSec}
      animateIn={animateIn}
      exerciseName={exerciseName}
      nextSetLabel={nextSetLabel}
      setsDone={setsDone}
      setsTotal={setsTotal}
      onAdjust={onAdjust}
      onSkip={onSkip}
      onOpenSettings={onOpenSettings}
      vibrate={vibrate}
    />
  );
};

interface RestDockBodyProps {
  finished: boolean;
  remainingSec: number;
  /** Exact time left from the end timestamp; drives the drain bar. */
  remainingMs: number;
  totalSec: number;
  animateIn: boolean;
  exerciseName?: string;
  nextSetLabel?: string;
  setsDone: number;
  setsTotal: number;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
  onOpenSettings: () => void;
  vibrate: boolean;
}

const RestDockBody: React.FC<RestDockBodyProps> = ({
  finished,
  remainingSec,
  remainingMs,
  totalSec,
  animateIn,
  exerciseName,
  nextSetLabel,
  setsDone,
  setsTotal,
  onAdjust,
  onSkip,
  onOpenSettings,
  vibrate,
}) => {
  const reducedMotion = useMotionPreference();
  const doneSV = useSharedValue(finished ? 1 : 0);

  useEffect(() => {
    doneSV.value = withTiming(finished ? 1 : 0, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeInOut,
    });
  }, [finished, doneSV]);

  const entering = animateIn
    ? reducedMotion
      ? Enter.fade(MotionDurations.standard)
      : Enter.rise(MotionDurations.sheet)
    : undefined;
  const exiting = Exit.fade();
  const doneStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(doneSV.value, [0, 1], [Colors.card, Colors.successLight]),
  }));

  if (finished) {
    return (
      <Animated.View
        key="done"
        entering={Enter.fade(MotionDurations.standard)}
        exiting={exiting}
        style={[styles.doneBanner, doneStyle]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Rest done. ${nextSetLabel ?? 'Next set'} ready`}
        testID="rest-done-banner"
      >
        <Text style={styles.doneTitle}>Rest done · {nextSetLabel ?? 'Next set'} ready</Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      key="panel"
      entering={entering}
      exiting={exiting}
      style={styles.panel}
      testID="rest-dock"
    >
      <View style={styles.top}>
        <PressableScale
          onPress={() => onAdjust(-15)}
          style={styles.adjBtn}
          accessibilityRole="button"
          accessibilityLabel="Take 15 seconds off rest"
          testID="rest-minus-15"
        >
          <Text style={styles.adjText}>−15</Text>
        </PressableScale>
        <View style={styles.tab}>
          <Text style={styles.tabText}>RESTING</Text>
        </View>
        <PressableScale
          onPress={() => onAdjust(15)}
          style={styles.adjBtn}
          accessibilityRole="button"
          accessibilityLabel="Add 15 seconds to rest"
          testID="rest-plus-15"
        >
          <Text style={styles.adjText}>+15</Text>
        </PressableScale>
      </View>

      <Pressable
        onPress={onOpenSettings}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`Rest timer, ${formatRestClock(remainingSec)} left${
          exerciseName ? ` after ${exerciseName}` : ''
        }. Opens rest settings`}
        testID="rest-open-settings"
      >
        {/* The only place the last-3-seconds haptics are enabled, and only when the "vibrate at
            rest end" setting is on. */}
        <RestDrainBar
          remainingMs={remainingMs}
          totalMs={totalSec * 1000}
          height={22}
          haptics={vibrate}
          testID="rest-drain-bar"
        />
        <View style={styles.statsRow}>
          <View style={styles.statSide} />
          <View style={styles.statCenter}>
            <Text style={styles.countdown}>{formatRestClock(remainingSec)}</Text>
            <Text style={styles.tapHint}>TAP TO CHANGE</Text>
          </View>
          <View style={[styles.statSide, styles.statRight]}>
            <Text style={styles.statBig}>
              {setsDone}/{setsTotal}
            </Text>
            <Text style={styles.statSmall}>SETS</Text>
          </View>
        </View>
      </Pressable>

      <View style={styles.hintRow}>
        <Text style={styles.hint}>Skip to start your next set sooner.</Text>
        <PressableScale
          onPress={onSkip}
          style={styles.skipBtn}
          accessibilityRole="button"
          accessibilityLabel="Skip rest"
          testID="rest-skip"
        >
          <Text style={styles.skipText}>Skip</Text>
        </PressableScale>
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
  panel: {
    gap: 0,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  adjBtn: {
    width: 62,
    height: 44,
    borderRadius: 22,
    elevation: 0,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  tab: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.trainingBorder,
  },
  tabText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 1.6,
    color: Colors.trainingDark,
  },
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  statSide: {
    flex: 1,
  },
  statRight: {
    alignItems: 'flex-end',
  },
  statCenter: {
    flex: 1.4,
    alignItems: 'center',
  },
  statBig: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statSmall: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    marginTop: 2,
  },
  countdown: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  tapHint: {
    ...Typography.labelSm,
    color: Colors.training,
    marginTop: 4,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  hint: {
    flex: 1,
    ...Typography.bodySm,
    color: Colors.textMuted,
  },
  skipBtn: {
    minWidth: 56,
    height: 44,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.training,
  },
  doneBanner: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.successLight,
  },
  doneTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.successDark,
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
