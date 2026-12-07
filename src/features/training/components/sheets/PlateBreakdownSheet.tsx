import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { PlateCalculationResult } from '../../services/plateCalculator';

export interface PlateBreakdownSheetProps {
  breakdown: PlateCalculationResult | null;
  weightUnit: WeightUnit;
  gymName: string;
  onClose: () => void;
}

export const PlateBreakdownSheet: React.FC<PlateBreakdownSheetProps> = ({
  breakdown,
  weightUnit,
  gymName,
  onClose,
}) => (
  <BottomSheet
    visible={breakdown != null}
    onClose={onClose}
    title="Barbell plates"
    testID="plate-breakdown-sheet"
  >
    {breakdown ? (
      <View style={styles.body}>
        <Text style={styles.summary}>
          Target {kgToDisplay(breakdown.targetKg, weightUnit)} {weightUnit} · Bar{' '}
          {kgToDisplay(breakdown.barKg, weightUnit)} {weightUnit}
        </Text>
        {breakdown.perSide.length === 0 ? (
          <Text style={styles.empty}>Empty bar only. No plates needed.</Text>
        ) : (
          <View style={styles.list}>
            {breakdown.perSide.map(item => (
              <View key={item.kg} style={styles.plateRow}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.item}>
                  {item.count} × {kgToDisplay(item.kg, weightUnit)} {weightUnit} per side
                </Text>
              </View>
            ))}
          </View>
        )}
        {!breakdown.exact ? (
          <Text style={styles.note}>
            Exact load unavailable in {gymName}. Nearest lower:{' '}
            {kgToDisplay(breakdown.nearestLowerKg, weightUnit)} {weightUnit} · Nearest higher:{' '}
            {kgToDisplay(breakdown.nearestHigherKg, weightUnit)} {weightUnit}
          </Text>
        ) : null}
      </View>
    ) : null}
  </BottomSheet>
);

const styles = StyleSheet.create({
  body: { gap: 10, paddingBottom: 8 },
  summary: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  empty: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  list: { gap: 8 },
  plateRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  item: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textPrimary },
  note: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.warningDark },
});
