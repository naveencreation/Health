import React from 'react';
import { StyleSheet, View, Text, Pressable, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { WaterLogEntry } from '@/types';
import { formatTime12h, fmtInt } from '@/utils/format';
import { getBeverageName, getBeverageBg, countsTowardWater } from '../services/beverages';
import { renderBeverageIconElement } from './beverageIcons';

export type WaterTimelinePosition = 'first' | 'middle' | 'last' | 'single';

/** Where a row sits in its list, so the rail line runs between the icons and stops at the ends. */
export const timelinePosition = (
  index: number,
  count: number,
  continues = false
): WaterTimelinePosition => {
  if (count === 1 && !continues) return 'single';
  if (index === 0) return 'first';
  if (index === count - 1 && !continues) return 'last';
  return 'middle';
};

export interface WaterTimelineRowProps {
  entry: WaterLogEntry;
  position: WaterTimelinePosition;
  /** Opens the edit sheet for this entry. */
  onPressEdit: () => void;
  /** Starts deleting this entry (the caller confirms). */
  onPressDelete: (e: GestureResponderEvent) => void;
}

const WaterTimelineRowBase: React.FC<WaterTimelineRowProps> = ({
  entry,
  position,
  onPressEdit,
  onPressDelete,
}) => {
  const name = getBeverageName(entry.beverageType);
  const amount = fmtInt(entry.amountMl);
  const showName = !!entry.beverageType && entry.beverageType !== 'water';
  const counts = countsTowardWater(entry.beverageType);
  const detail = [showName ? name : '', counts ? '' : "Doesn't count toward water"]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.row}>
      <View style={styles.timeCol}>
        <Text style={styles.timeText} numberOfLines={1}>
          {formatTime12h(entry.loggedAt ?? new Date(), '08:00 AM')}
        </Text>
      </View>

      <View style={styles.iconCol}>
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
        <View
          style={[styles.iconCircle, { backgroundColor: getBeverageBg(entry.beverageType) }]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {renderBeverageIconElement(entry.beverageType, 15)}
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [styles.content, pressed && styles.contentPressed]}
        onPress={onPressEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${amount} mL ${name} entry`}
      >
        <Text style={styles.amount} numberOfLines={1}>{`${amount} mL`}</Text>
        {detail ? (
          <Text style={styles.note} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.deleteBtn, pressed && styles.contentPressed]}
        onPress={onPressDelete}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${amount} mL ${name} entry`}
      >
        <Ionicons name="trash-outline" size={17} color={Colors.textMuted} />
      </Pressable>
    </View>
  );
};

export const WaterTimelineRow = React.memo(WaterTimelineRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingLeft: 14,
    paddingRight: 4,
  },
  timeCol: {
    width: 60,
  },
  timeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  iconCol: {
    width: 44,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLine: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    backgroundColor: Colors.waterBorder,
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
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingLeft: 4,
    minHeight: 44,
  },
  contentPressed: {
    opacity: 0.88,
  },
  amount: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  note: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
