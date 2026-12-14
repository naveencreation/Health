import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { PressableScale } from '@/components/motion/PressableScale';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { formatRestClock } from '../../services/trainingFormat';

/** "3:05" under an hour, "1:05:12" after. */
export function formatElapsed(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  if (safe < 3600) return formatRestClock(safe);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

/** The only part of the header that re-renders every second. */
const LiveClock: React.FC<{ paused: boolean; getElapsedSec: (nowMs?: number) => number }> = ({
  paused,
  getElapsedSec,
}) => {
  const [tickMs, setTickMs] = useState(() => Date.now());
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setTickMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused]);
  const sec = getElapsedSec(tickMs);
  const clock = formatElapsed(sec);
  return (
    <Text
      style={[styles.clock, paused && styles.clockPaused]}
      accessibilityLabel={`${clock} elapsed${paused ? ', paused' : ''}`}
      accessibilityRole="timer"
      testID="live-clock"
    >
      {clock}
    </Text>
  );
};

/** 8 px status dot; pulses while the session runs (static under reduced motion or when paused). */
const StatusDot: React.FC<{ running: boolean }> = ({ running }) => {
  const reduced = useReducedMotionPref();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!running || reduced) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.35, { duration: MotionDurations.pulse, easing: MotionCurves.easeInOut }),
      -1,
      true
    );
    return () => cancelAnimation(pulse);
  }, [running, reduced, pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: running ? Colors.training : Colors.textMuted }, style]}
    />
  );
};

export interface LiveSessionHeaderProps {
  name: string;
  paused: boolean;
  backdatedDate?: string;
  hasNote: boolean;
  finishing: boolean;
  getElapsedSec: (nowMs?: number) => number;
  onMinimize: () => void;
  onTogglePause: () => void;
  onOpenNote: () => void;
  onFinish: () => void;
}

/**
 * Header bar: minimise, status dot + IN PROGRESS / PAUSED, the live clock, workout note,
 * pause / play and Finish.
 */
export const LiveSessionHeader: React.FC<LiveSessionHeaderProps> = ({
  name,
  paused,
  backdatedDate,
  hasNote,
  finishing,
  getElapsedSec,
  onMinimize,
  onTogglePause,
  onOpenNote,
  onFinish,
}) => (
  <View style={styles.header}>
    <PressableScale
      onPress={onMinimize}
      style={styles.iconBtn}
      accessibilityRole="button"
      accessibilityLabel="Minimise workout"
      testID="live-minimize-btn"
    >
      <Ionicons name="chevron-down" size={24} color={Colors.textPrimary} />
    </PressableScale>

    {backdatedDate ? (
      <View style={styles.status}>
        <Ionicons name="calendar-outline" size={14} color={Colors.training} />
        <Text style={styles.statusText} numberOfLines={1}>
          LOGGING · {backdatedDate}
        </Text>
      </View>
    ) : (
      <View
        style={styles.status}
        accessibilityLabel={`${name}, ${paused ? 'paused' : 'in progress'}`}
      >
        <StatusDot running={!paused} />
        <Text style={[styles.statusText, paused && styles.statusPaused]} numberOfLines={1}>
          {paused ? 'PAUSED' : 'IN PROGRESS'}
        </Text>
        <LiveClock paused={paused} getElapsedSec={getElapsedSec} />
      </View>
    )}

    <PressableScale
      onPress={onOpenNote}
      style={styles.iconBtn}
      accessibilityRole="button"
      accessibilityLabel={hasNote ? 'Edit workout note' : 'Add workout note'}
      testID="live-note-btn"
    >
      <Ionicons
        name={hasNote ? 'document-text' : 'document-text-outline'}
        size={20}
        color={hasNote ? Colors.training : Colors.textSecondary}
      />
    </PressableScale>
    {backdatedDate ? null : (
      <PressableScale
        onPress={onTogglePause}
        style={[styles.pauseBtn, paused && styles.pauseBtnOn]}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Resume workout timer' : 'Pause workout timer'}
        testID="live-pause-btn"
      >
        <Ionicons
          name={paused ? 'play' : 'pause'}
          size={18}
          color={paused ? Colors.onPrimary : Colors.textPrimary}
        />
      </PressableScale>
    )}
    <PressableScale
      onPress={onFinish}
      disabled={finishing}
      style={[styles.finishBtn, finishing && styles.finishBusy]}
      accessibilityRole="button"
      accessibilityLabel="Finish workout"
      accessibilityState={{ disabled: finishing, busy: finishing }}
      testID="live-finish-btn"
    >
      <Text style={styles.finishText}>Finish</Text>
    </PressableScale>
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 60,
    backgroundColor: Colors.background,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    elevation: 0,
  },
  statusText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 0.7,
    color: Colors.training,
    flexShrink: 1,
  },
  statusPaused: {
    color: Colors.textMuted,
  },
  clock: {
    marginLeft: 'auto',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  clockPaused: {
    color: Colors.textMuted,
  },
  pauseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    elevation: 0,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseBtnOn: {
    backgroundColor: Colors.training,
  },
  finishBtn: {
    height: 44,
    minWidth: 68,
    paddingHorizontal: 16,
    marginLeft: 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.training,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBusy: {
    opacity: 0.5,
  },
  finishText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
});
