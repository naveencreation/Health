import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface InsightSectionHeaderProps {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** Category colour (icon, Details link) */
  color: string;
  /** Light tint behind the icon */
  tint: string;
  onDetails?: () => void;
  /** Link text, default 'Details' */
  detailsLabel?: string;
}

const HIT_SLOP = { top: 10, bottom: 10, left: 12, right: 12 };

/** Section title on the Insights tab: tinted icon circle, title and an optional Details link. */
export const InsightSectionHeader: React.FC<InsightSectionHeaderProps> = ({
  title,
  icon,
  color,
  tint,
  onDetails,
  detailsLabel = 'Details',
}) => (
  <View style={styles.row}>
    <View style={styles.titleWrap}>
      <View style={[styles.iconCircle, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
    </View>
    {onDetails ? (
      <Pressable
        onPress={onDetails}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`${title} details`}
        style={styles.detailsBtn}
      >
        <Text style={[styles.detailsText, { color }]}>{detailsLabel}</Text>
        <Ionicons name="chevron-forward" size={14} color={color} />
      </Pressable>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  title: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  detailsBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  detailsText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13 },
});
