import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useDailyLog, useGoals } from '@/context';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '@/components/common/EntryActionPopover';
import { weightHistoryRows, type WeightHistoryRow } from '../services/weightHistory';
import { kgToDisplay } from '@/utils/units';
import { formatDayHeader, formatTime12h, fmtSignedDelta } from '@/utils/format';

export interface WeightHistoryCardProps {
  onEditEntry?: (item: WeightHistoryRow) => void;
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

  const [popoverVisible, setPopoverVisible] = useState(false);
  const [popoverPos, setPopoverPos] = useState({ y: 0, x: 0 });
  const [activeItem, setActiveItem] = useState<WeightHistoryRow | null>(null);

  const toDisplay = useCallback((kg: number) => kgToDisplay(kg, unit), [unit]);

  const historyItems = useMemo(
    () => weightHistoryRows(dailyLogs, userGoals.startWeightKg),
    [dailyLogs, userGoals.startWeightKg]
  );

  const handleOpenOptions = (item: WeightHistoryRow, event: GestureResponderEvent) => {
    const { pageY, pageX } = event.nativeEvent;
    // Open just below the kebab so the menu never covers the change badge
    setPopoverPos({ y: pageY + 26, x: pageX });
    setActiveItem(item);
    setPopoverVisible(true);
  };

  const handleEdit = () => {
    setPopoverVisible(false);
    if (activeItem) {
      onEditEntry?.(activeItem);
    }
  };

  const handleDelete = () => {
    setPopoverVisible(false);
    if (activeItem) {
      onDeleteEntry?.(activeItem);
    }
  };

  const handleViewAllPress = () => {
    if (onViewAll) {
      onViewAll();
    } else {
      setIsExpanded(prev => !prev);
    }
  };

  const displayedList = isExpanded ? historyItems : historyItems.slice(0, 4);
  const hasEntries = historyItems.length > 0;

  return (
    <>
      <View style={[styles.card, style]}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeftRow}>
            <Text style={styles.headerTitle}>History</Text>
            {hasEntries && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{historyItems.length}</Text>
              </View>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [styles.viewAllBtn, pressed && styles.btnPressed]}
            onPress={handleViewAllPress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="View all history records"
          >
            <Text style={styles.viewAllText}>
              {onViewAll ? 'View All' : isExpanded ? 'Collapse' : 'View All'}
            </Text>
            <Ionicons
              name={
                onViewAll
                  ? ActionIcons.arrowForward
                  : isExpanded
                    ? ActionIcons.chevronUp
                    : ActionIcons.arrowForward
              }
              size={IconSizes.compact}
              color={Colors.weight}
            />
          </Pressable>
        </View>

        {!hasEntries ? (
          <EmptyWeightIllustration />
        ) : (
          <View style={styles.listContainer}>
            {displayedList.map((item, index) => {
              const displayWeight = toDisplay(item.weightKg).toFixed(1);
              const isZero = Math.abs(item.deltaKg) < 0.05;
              const isGain = !isZero && item.deltaKg > 0;
              const isLast = index === displayedList.length - 1;
              const timeString = formatTime12h(item.loggedAt);

              return (
                <View key={item.id + '_' + item.date + '_' + index}>
                  <View style={styles.itemRow}>
                    <View style={styles.leftInfoCol}>
                      <View style={styles.weightReadoutRow}>
                        <Text style={styles.itemWeightText}>
                          {displayWeight} {unit}
                        </Text>
                        {timeString ? (
                          <Text style={styles.itemTimeText}>• {timeString}</Text>
                        ) : null}
                      </View>

                      <View style={styles.metaRow}>
                        <Text style={styles.itemDateText}>{formatDayHeader(item.date)}</Text>
                        {item.note ? (
                          <View style={styles.tagPill}>
                            <Text style={styles.tagPillText} numberOfLines={1}>
                              {item.note}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.rightActionCol}>
                      {item.isFirstEver ? (
                        <Text style={styles.firstWeighInText}>First weigh-in</Text>
                      ) : (
                        <View style={styles.deltaBadge}>
                          <View
                            style={[
                              styles.deltaIconCircle,
                              isGain && styles.deltaIconCircleGain,
                              isZero && styles.deltaIconCircleZero,
                            ]}
                          >
                            <Ionicons
                              name={isZero ? 'remove' : isGain ? 'chevron-up' : 'chevron-down'}
                              size={11}
                              color={Colors.onPrimary}
                            />
                          </View>
                          <Text
                            style={[
                              styles.deltaText,
                              isGain && styles.deltaTextGain,
                              isZero && styles.deltaTextZero,
                            ]}
                          >
                            {fmtSignedDelta(toDisplay(item.deltaKg), unit)}
                          </Text>
                        </View>
                      )}

                      <Pressable
                        style={({ pressed }) => [styles.optionsBtn, pressed && styles.btnPressed]}
                        onPress={e => handleOpenOptions(item, e)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Options for ${item.date}`}
                      >
                        <Ionicons
                          name={ActionIcons.moreVertical}
                          size={IconSizes.secondary}
                          color={Colors.textSecondary}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {!isLast && <View style={styles.divider} />}
                </View>
              );
            })}

            {historyItems.length > 4 && !isExpanded && (
              <Pressable
                style={({ pressed }) => [styles.moreFooterBtn, pressed && styles.btnPressed]}
                onPress={handleViewAllPress}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={`View all ${historyItems.length} records`}
              >
                <Text style={styles.moreFooterText}>+{historyItems.length - 4} more records</Text>
                <Ionicons
                  name={ActionIcons.arrowForward}
                  size={IconSizes.compact}
                  color={Colors.weight}
                />
              </Pressable>
            )}
          </View>
        )}
      </View>

      <EntryActionPopover
        look={ENTRY_POPOVER_LOOKS.weight}
        visible={popoverVisible}
        positionY={popoverPos.y}
        positionX={popoverPos.x}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onClose={() => setPopoverVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 20,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: Colors.weightLight,
  },
  countBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.weight,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  viewAllText: {
    fontSize: 14,
    fontFamily: Fonts.urbanist.semiBold,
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
  listContainer: {
    marginTop: 4,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  leftInfoCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 10,
  },
  weightReadoutRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  itemWeightText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  itemTimeText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.regular,
    color: Colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  itemDateText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  tagPill: {
    backgroundColor: Colors.surfaceInset,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    maxWidth: 130,
  },
  tagPillText: {
    fontSize: 11,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSlate600,
  },
  rightActionCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  firstWeighInText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
    marginRight: 4,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  deltaIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.weightLoss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deltaIconCircleGain: {
    backgroundColor: Colors.weight,
  },
  deltaIconCircleZero: {
    backgroundColor: Colors.textMuted,
  },
  deltaText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.weightLoss,
  },
  deltaTextGain: {
    color: Colors.weight,
  },
  deltaTextZero: {
    color: Colors.textSecondary,
  },
  optionsBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderWhisper,
  },
  moreFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    gap: 6,
  },
  moreFooterText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});
