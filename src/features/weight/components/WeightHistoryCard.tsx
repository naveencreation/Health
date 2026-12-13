import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { weightHistoryRows, type WeightHistoryRow } from '../services/weightHistory';
import { kgToDisplay } from '@/utils/units';
import { WeightTimelineRow, weightTimelinePosition } from './WeightTimelineRow';

const PREVIEW_COUNT = 4;

export interface WeightHistoryCardProps {
  onEditEntry?: (item: WeightHistoryRow) => void;
  /** The caller deletes right away and offers undo, so the card needs no confirmation of its own. */
  onDeleteEntry?: (item: WeightHistoryRow) => void;
  onViewAll?: () => void;
  style?: StyleProp<ViewStyle>;
}

const EmptyWeightIllustration: React.FC = () => (
  <View style={styles.emptyContainer}>
    <Svg width={96} height={80} viewBox="0 0 100 85" fill="none">
      <Rect x="16" y="16" width="68" height="58" rx="16" fill={Colors.weightLight} />
      <Rect
        x="18"
        y="14"
        width="64"
        height="56"
        rx="14"
        fill={Colors.card}
        stroke={Colors.weightBorder}
        strokeWidth="1.8"
      />
      <Rect x="36" y="22" width="28" height="12" rx="3" fill={Colors.textPrimary} />
      <Rect x="42" y="27" width="4" height="2" rx="0.5" fill={Colors.waterSecondary} />
      <Circle cx="49" cy="28" r="0.8" fill={Colors.waterSecondary} />
      <Rect x="52" y="27" width="4" height="2" rx="0.5" fill={Colors.waterSecondary} />

      <Path
        d="M 27 46 C 27 42 33 42 33 46 L 33 56 C 33 58 27 58 27 56 Z"
        fill={Colors.weightLight}
      />
      <Path
        d="M 67 46 C 67 42 73 42 73 46 L 73 56 C 73 58 67 58 67 56 Z"
        fill={Colors.weightLight}
      />
      <Circle cx="50" cy="18" r="1.5" fill={Colors.weight} />
    </Svg>
    <Text style={styles.emptyTitle}>Weekly weigh-ins build habits</Text>
    <Text style={styles.emptySubtitle}>Log your weight to see your progress over time.</Text>
  </View>
);

export const WeightHistoryCard: React.FC<WeightHistoryCardProps> = ({
  onEditEntry,
  onDeleteEntry,
  onViewAll,
  style,
}) => {
  const { dailyLogs } = useDailyLog();
  const { userGoals } = useGoals();
  const unit = userGoals.weightUnit || 'kg';

  const [isExpanded, setIsExpanded] = useState(false);

  const historyItems = useMemo(
    () => weightHistoryRows(dailyLogs, userGoals.startWeightKg),
    [dailyLogs, userGoals.startWeightKg]
  );

  const handleViewAllPress = useCallback(() => {
    if (onViewAll) onViewAll();
    else setIsExpanded(prev => !prev);
  }, [onViewAll]);

  const hasEntries = historyItems.length > 0;
  const showAll = isExpanded && !onViewAll;
  const displayedList = showAll ? historyItems : historyItems.slice(0, PREVIEW_COUNT);
  const hasMore = !showAll && historyItems.length > PREVIEW_COUNT;
  const count = historyItems.length;

  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>History</Text>

        <Pressable
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.btnPressed]}
          onPress={handleViewAllPress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="View all history records"
        >
          <Text style={styles.viewAllText}>
            {onViewAll ? 'View all' : isExpanded ? 'Collapse' : 'View all'}
          </Text>
          <Ionicons
            name={!onViewAll && isExpanded ? 'chevron-up' : 'chevron-forward'}
            size={14}
            color={Colors.weight}
          />
        </Pressable>
      </View>

      {hasEntries ? (
        <Text style={styles.subtitle}>
          {`${kgToDisplay(historyItems[0].weightKg, unit).toFixed(1)} ${unit} now · ${count} ${
            count === 1 ? 'weigh-in' : 'weigh-ins'
          }`}
        </Text>
      ) : null}

      <View style={styles.cardContainer}>
        {!hasEntries ? (
          <EmptyWeightIllustration />
        ) : (
          <View style={styles.listArea}>
            {displayedList.map((item, index) => (
              <WeightTimelineRow
                key={`${item.id}_${item.date}_${index}`}
                item={item}
                unit={unit}
                position={weightTimelinePosition(index, displayedList.length, hasMore)}
                onPressEdit={() => onEditEntry?.(item)}
                onPressDelete={() => onDeleteEntry?.(item)}
              />
            ))}

            {hasMore ? (
              <Pressable
                style={({ pressed }) => [styles.showAllBtn, pressed && styles.btnPressed]}
                onPress={handleViewAllPress}
                accessibilityRole="button"
                accessibilityLabel={`View all ${count} records`}
              >
                <Text style={styles.showAllText}>{`Show all ${count}`}</Text>
                <Ionicons name="chevron-forward" size={14} color={Colors.weight} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginTop: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  viewAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.weight,
  },
  subtitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 10,
  },
  cardContainer: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    overflow: 'hidden',
  },
  listArea: {
    paddingVertical: 6,
  },
  showAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingLeft: 108,
  },
  showAllText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.weight,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 22,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSlate700,
    marginTop: 10,
  },
  emptySubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
});
