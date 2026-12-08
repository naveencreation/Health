import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { PressableScale } from '@/components/motion/PressableScale';
import { formatRestClock } from '../../services/trainingFormat';

const HIT = { top: 8, bottom: 8, left: 6, right: 6 };

interface LiveClockBadgeProps {
  paused: boolean;
  getElapsedSec: (nowMs?: number) => number;
  onTogglePause: () => void;
}

/** The only part of the header that re-renders every second. */
const LiveClockBadge: React.FC<LiveClockBadgeProps> = ({
  paused,
  getElapsedSec,
  onTogglePause,
}) => {
  const [tickMs, setTickMs] = useState(() => Date.now());
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setTickMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused]);

  const clock = formatRestClock(getElapsedSec(tickMs));
  return (
    <PressableScale
      onPress={onTogglePause}
      hitSlop={HIT}
      style={styles.clockBtn}
      accessibilityRole="button"
      accessibilityLabel={
        paused
          ? `Resume workout timer, paused at ${clock}`
          : `Pause workout timer, ${clock} elapsed`
      }
      testID="live-pause-btn"
    >
      <Ionicons name={paused ? 'play' : 'pause'} size={16} color={Colors.trainingDark} />
      <Text style={styles.clockText}>{clock}</Text>
    </PressableScale>
  );
};

export interface LiveSessionHeaderProps {
  name: string;
  paused: boolean;
  backdatedDate?: string;
  showOrder: boolean;
  hasNote: boolean;
  finishing: boolean;
  getElapsedSec: (nowMs?: number) => number;
  onMinimize: () => void;
  onTogglePause: () => void;
  onOpenNote: () => void;
  onOpenOrder: () => void;
  onFinish: () => void;
}

export const LiveSessionHeader: React.FC<LiveSessionHeaderProps> = ({
  name,
  paused,
  backdatedDate,
  showOrder,
  hasNote,
  finishing,
  getElapsedSec,
  onMinimize,
  onTogglePause,
  onOpenNote,
  onOpenOrder,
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

    <View style={styles.center}>
      <Text style={styles.title} numberOfLines={1}>
        {name}
      </Text>
      {backdatedDate ? (
        <Text style={styles.pastText}>Logging for {backdatedDate}</Text>
      ) : (
        <LiveClockBadge
          paused={paused}
          getElapsedSec={getElapsedSec}
          onTogglePause={onTogglePause}
        />
      )}
    </View>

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
    {showOrder ? (
      <PressableScale
        onPress={onOpenOrder}
        style={styles.iconBtn}
        accessibilityRole="button"
        accessibilityLabel="Reorder or jump to an exercise"
        testID="open-exercise-order-btn"
      >
        <Ionicons name="reorder-three-outline" size={24} color={Colors.textSecondary} />
      </PressableScale>
    ) : null}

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
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  pastText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  clockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.trainingLight,
  },
  clockText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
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
