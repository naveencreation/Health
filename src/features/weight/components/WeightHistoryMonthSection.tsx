import React from 'react';
import { StyleSheet, View, Text, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { Exit, Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtSignedDelta } from '@/utils/format';
import { kgToDisplay, type WeightUnit } from '@/utils/units';
import type { WeightHistoryRow } from '../services/weightHistory';
import { WeightTimelineRow, weightTimelinePosition } from './WeightTimelineRow';

export interface WeightHistoryMonthSectionProps {
  monthKey: string;
  /** e.g. "December 2026" */
  monthLabel: string;
  unit: WeightUnit;
  latestKg: number;
  changeKg: number;
  entries: WeightHistoryRow[];
  onEdit: (entry: WeightHistoryRow) => void;
  onOpenMenu: (entry: WeightHistoryRow, e: GestureResponderEvent) => void;
}

const WeightHistoryMonthSectionBase: React.FC<WeightHistoryMonthSectionProps> = ({
  monthKey,
  monthLabel,
  unit,
  latestKg,
  changeKg,
  entries,
  onEdit,
  onOpenMenu,
}) => {
  const change = kgToDisplay(changeKg, unit);
  const isZero = Math.abs(changeKg) < 0.05;
  const isGain = !isZero && changeKg > 0;
  const color = isZero ? Colors.textSecondary : isGain ? Colors.weight : Colors.weightLoss;
  // A month holding only the first weigh-in has nothing to compare against
  const hasChange = entries.some(e => !e.isFirstEver);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{monthLabel}</Text>
        {hasChange ? (
          <View style={styles.changeRow}>
            <Ionicons
              name={isZero ? 'remove' : isGain ? 'caret-up' : 'caret-down'}
              size={11}
              color={color}
            />
            <Text style={[styles.changeText, { color }]}>{fmtSignedDelta(change, unit)}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.meta}>
        {`${entries.length} ${entries.length === 1 ? 'weigh-in' : 'weigh-ins'} · latest ${kgToDisplay(
          latestKg,
          unit
        ).toFixed(1)} ${unit}`}
      </Text>

      <View style={styles.card}>
        {entries.map((entry, index) => (
          <Animated.View
            key={entry.id || `entry_${monthKey}_${index}`}
            layout={Layout.reflow()}
            exiting={Exit.fade()}
          >
            <WeightTimelineRow
              item={entry}
              unit={unit}
              position={weightTimelinePosition(index, entries.length)}
              onPressEdit={() => onEdit(entry)}
              onPressDelete={e => onOpenMenu(entry, e)}
            />
          </Animated.View>
        ))}
      </View>
    </View>
  );
};

export const WeightHistoryMonthSection = React.memo(WeightHistoryMonthSectionBase);

const styles = StyleSheet.create({
  section: {
    marginBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 4,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  changeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
  },
  meta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    overflow: 'hidden',
    paddingVertical: 6,
  },
});
