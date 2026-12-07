import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { calculateBarbellPlates } from '../services/plateCalculator';
import { GymProfile } from '../types/training.types';

export interface PlateStripProps {
  weightKg?: number;
  weightUnit?: WeightUnit;
  activeGym?: GymProfile | null;
  onPress?: () => void;
}

export const PlateStrip: React.FC<PlateStripProps> = ({
  weightKg,
  weightUnit = 'kg',
  activeGym,
  onPress,
}) => {
  const result = useMemo(() => {
    if (!weightKg || weightKg <= 0) return null;
    return calculateBarbellPlates(weightKg, activeGym);
  }, [weightKg, activeGym]);

  if (!result || weightKg == null || weightKg <= result.barKg) return null;

  const content = (
    <>
      <Text style={styles.barLabel}>
        Bar {kgToDisplay(result.barKg, weightUnit)} {weightUnit} +
      </Text>
      {result.perSide.length === 0 ? (
        <Text style={styles.emptyText}>bar only</Text>
      ) : (
        <View style={styles.plates}>
          {result.perSide.map(item => (
            <View key={item.kg} style={[styles.platePill, { backgroundColor: item.color }]}>
              <Text style={styles.plateText}>
                {item.count > 1 ? `${item.count}×` : ''}
                {kgToDisplay(item.kg, weightUnit)}
              </Text>
            </View>
          ))}
          <Text style={styles.sideNote}>/ side</Text>
        </View>
      )}
      {onPress ? (
        <Ionicons name="chevron-forward" size={14} color={Colors.training} style={styles.chevron} />
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="View barbell plate breakdown"
        testID="plate-strip-btn"
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.row}>{content}</View>;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ControlRadii.card,
    backgroundColor: Colors.surfaceContainer,
    marginBottom: 8,
  },
  barLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  emptyText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  plates: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  platePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  plateText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  sideNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
    marginLeft: 2,
  },
  chevron: {
    marginLeft: 'auto',
  },
  pressed: {
    opacity: 0.78,
  },
});
