import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { PressableScale } from '@/components/motion/PressableScale';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { bmiTagColors } from '@/services/domain/bmi';
import { useWeight } from '../hooks/useWeight';

export interface BmiSummaryRowProps {
  onPress: () => void;
  /** 'plain' drops the card surface for a hairline-topped row on the screen background */
  variant?: 'card' | 'plain';
  style?: StyleProp<ViewStyle>;
}

/** One compact row on the Weight tracker: the BMI and its category, opening the BMI screen. */
export const BmiSummaryRow: React.FC<BmiSummaryRowProps> = ({
  onPress,
  variant = 'card',
  style,
}) => {
  const { bmi, bmiCategory } = useWeight();
  const hasBmi = bmi !== null && bmiCategory !== null;
  const value = hasBmi ? bmi.toFixed(1) : null;
  const tag = bmiTagColors(bmiCategory?.color ?? Colors.textSecondary);

  return (
    <PressableScale
      size="large"
      onPress={onPress}
      style={[styles.row, variant === 'plain' && styles.rowPlain, style]}
      accessibilityRole="button"
      accessibilityLabel={
        hasBmi
          ? `BMI ${value}, ${bmiCategory.name}. Opens BMI details`
          : 'BMI. Add your height to see it. Opens BMI details'
      }
      testID="bmi-summary-row"
    >
      <Text style={styles.label}>BMI</Text>
      {hasBmi ? (
        <>
          <Text style={styles.value}>{value}</Text>
          <View style={styles.categoryCell}>
            <View style={[styles.categoryTag, { backgroundColor: tag.bg }]}>
              <Text style={[styles.category, { color: tag.text }]} numberOfLines={1}>
                {bmiCategory.name}
              </Text>
            </View>
          </View>
        </>
      ) : (
        <Text style={styles.empty} numberOfLines={1}>
          Add your height to see it
        </Text>
      )}
      <View style={styles.chevron}>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    marginHorizontal: 16,
    marginTop: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
  },
  rowPlain: {
    marginHorizontal: 20,
    marginTop: 22,
    paddingTop: 14,
    paddingHorizontal: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderWhisper,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  value: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    color: Colors.textPrimary,
  },
  categoryCell: {
    flex: 1,
    alignItems: 'flex-start',
  },
  categoryTag: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 5,
    borderCurve: 'continuous',
  },
  category: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
  },
  empty: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
  },
  chevron: {
    marginLeft: 'auto',
  },
});
