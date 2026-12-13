import React from 'react';
import { StyleSheet, View, Text, Pressable, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { formatDayHeader, formatTime12h, fmtSignedDelta } from '@/utils/format';
import { kgToDisplay, type WeightUnit } from '@/utils/units';
import { formatGap, type WeightHistoryRow } from '../services/weightHistory';

export type WeightTimelinePosition = 'first' | 'middle' | 'last' | 'single';

/** Where a row sits in its list, so the rail line runs between the dots and stops at the ends. */
export const weightTimelinePosition = (
  index: number,
  count: number,
  continues = false
): WeightTimelinePosition => {
  if (count === 1 && !continues) return 'single';
  if (index === 0) return 'first';
  if (index === count - 1 && !continues) return 'last';
  return 'middle';
};

/** "Dec 13", or "Today" / "Yesterday" for the last two days. */
const shortDay = (dateStr: string): string => {
  const full = formatDayHeader(dateStr);
  const relative = full.match(/^(Today|Yesterday),/);
  if (relative) return relative[1];
  return full.replace(/, \d{4}$/, '');
};

export interface WeightTimelineRowProps {
  item: WeightHistoryRow;
  unit: WeightUnit;
  position: WeightTimelinePosition;
  /** Opens the edit sheet for this weigh-in. */
  onPressEdit: () => void;
  /** Starts deleting this weigh-in. */
  onPressDelete: (e: GestureResponderEvent) => void;
}

const WeightTimelineRowBase: React.FC<WeightTimelineRowProps> = ({
  item,
  unit,
  position,
  onPressEdit,
  onPressDelete,
}) => {
  const weight = kgToDisplay(item.weightKg, unit).toFixed(1);
  const time = formatTime12h(item.loggedAt);
  const dateLabel = shortDay(item.date);
  const isZero = Math.abs(item.deltaKg) < 0.05;
  const isGain = !isZero && item.deltaKg > 0;
  const deltaColor = isZero ? Colors.textSecondary : isGain ? Colors.weight : Colors.weightLoss;

  return (
    <View style={styles.row}>
      <View style={styles.timeCol}>
        <Text style={styles.dateText} numberOfLines={1}>
          {dateLabel}
        </Text>
        {time ? (
          <Text style={styles.timeSub} numberOfLines={1}>
            {time}
          </Text>
        ) : null}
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
        <View style={styles.dot} />
      </View>

      <Pressable
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
        onPress={onPressEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${weight} ${unit} weigh-in from ${dateLabel}`}
      >
        <Text style={styles.weightText} numberOfLines={1}>{`${weight} ${unit}`}</Text>
        {item.note ? (
          <Text style={styles.noteText} numberOfLines={1}>
            {item.note}
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.changeCol}>
        {item.isFirstEver ? (
          <Text style={styles.firstText}>First weigh-in</Text>
        ) : (
          <>
            <View style={styles.deltaRow}>
              <Ionicons
                name={isZero ? 'remove' : isGain ? 'caret-up' : 'caret-down'}
                size={10}
                color={deltaColor}
              />
              <Text style={[styles.deltaText, { color: deltaColor }]}>
                {fmtSignedDelta(kgToDisplay(item.deltaKg, unit), unit)}
              </Text>
            </View>
            {item.daysSincePrevious !== undefined ? (
              <Text style={styles.gapText}>{formatGap(item.daysSincePrevious)}</Text>
            ) : null}
          </>
        )}
      </View>

      <Pressable
        style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
        onPress={onPressDelete}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${weight} ${unit} weigh-in from ${dateLabel}`}
      >
        <Ionicons name="trash-outline" size={17} color={Colors.textMuted} />
      </Pressable>
    </View>
  );
};

export const WeightTimelineRow = React.memo(WeightTimelineRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingLeft: 14,
    paddingRight: 4,
  },
  timeCol: {
    width: 64,
    alignItems: 'flex-end',
  },
  dateText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  timeSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  railCol: {
    width: 24,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLine: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    backgroundColor: Colors.weightBorder,
  },
  railLineFirst: {
    top: '50%',
    bottom: 0,
  },
  railLineMiddle: {
    top: 0,
    bottom: 0,
  },
  railLineLast: {
    top: 0,
    bottom: '50%',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.weight,
    borderWidth: 2,
    borderColor: Colors.card,
    elevation: 0,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingLeft: 6,
    minHeight: 44,
  },
  pressed: {
    opacity: 0.88,
  },
  weightText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  noteText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  firstText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  changeCol: {
    alignItems: 'flex-end',
  },
  gapText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  deltaText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
