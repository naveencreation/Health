import React from 'react';
import { StyleSheet, View, Text, Pressable, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { StepLogEntry } from '@/types';
import { formatTime12h } from '@/utils/format';
import { StepSessionSummary } from './StepSessionSummary';
import { isDeletableStepEntry } from '../services/stepHistory';

export interface StepTimelineRowProps {
  entry: StepLogEntry;
  position: 'first' | 'middle' | 'last' | 'single';
  /** Opens the Delete menu. Rows that cannot be deleted (Health Connect) show no button. */
  onPressMenu: (e: GestureResponderEvent) => void;
}

const StepTimelineRowBase: React.FC<StepTimelineRowProps> = ({
  entry,
  position,
  onPressMenu,
}) => {
  const estimated = entry.source === 'synthetic';
  const canDelete = isDeletableStepEntry(entry);

  return (
    <View style={styles.row}>
      <View style={styles.timeCol}>
        <Text style={styles.timeText} numberOfLines={1}>
          {entry.loggedAt ? formatTime12h(entry.loggedAt) : '—'}
        </Text>
      </View>

      <View style={styles.railCol}>
        {position !== 'single' ? (
          <View
            style={[
              styles.railLine,
              position === 'first'
                ? styles.railLineFirst
                : position === 'last'
                  ? styles.railLineLast
                  : styles.railLineMiddle,
            ]}
          />
        ) : null}
        <View style={[styles.dot, estimated && styles.dotEstimated]} />
      </View>

      <View style={styles.content}>
        <StepSessionSummary
          steps={entry.steps}
          durationMinutes={entry.durationMinutes}
          caloriesBurned={entry.caloriesBurned}
          distanceKm={entry.distanceKm}
          loggedAt={entry.loggedAt}
          estimated={estimated}
          showTime={false}
        />
      </View>

      {canDelete ? (
        <Pressable
          style={({ pressed }) => [styles.kebabBtn, pressed && styles.btnPressed]}
          onPress={onPressMenu}
          accessibilityRole="button"
          accessibilityLabel="Delete step session"
        >
          <Ionicons name="trash-outline" size={17} color={Colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
};

export const StepTimelineRow = React.memo(StepTimelineRowBase);

const styles = StyleSheet.create({
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingLeft: 14,
    paddingRight: 4,
  },
  timeCol: {
    width: 60,
    paddingTop: 14,
  },
  timeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  railCol: {
    width: 24,
    alignItems: 'center',
  },
  railLine: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    backgroundColor: Colors.stepsTrack,
  },
  railLineFirst: {
    top: 20,
    bottom: 0,
  },
  railLineMiddle: {
    top: 0,
    bottom: 0,
  },
  railLineLast: {
    top: 0,
    height: 20,
  },
  dot: {
    position: 'absolute',
    top: 15,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.steps,
    borderWidth: 2,
    borderColor: Colors.card,
    elevation: 0,
  },
  dotEstimated: {
    backgroundColor: Colors.card,
    borderColor: Colors.stepsSecondary,
  },
  content: {
    flex: 1,
    paddingVertical: 10,
    paddingLeft: 4,
  },
  kebabBtn: {
    width: 44,
    height: 44,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
