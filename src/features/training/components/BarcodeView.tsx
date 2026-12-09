import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { passRuns, PassTypeName } from '../services/passCodes';

/** Real EAN-13 / Code 39 bars on a white quiet zone (dark slate on white, never pure black). */
export const BarcodeView: React.FC<{
  type: PassTypeName;
  code: string;
  width: number;
  height: number;
}> = ({ type, code, width, height }) => {
  const runs = passRuns(type, code);
  if (!runs.length) return null;
  const total = runs.reduce((a, r) => a + r.width, 0);
  return (
    <View
      style={[styles.quiet, { width, height: height + 20 }]}
      accessibilityRole="image"
      accessibilityLabel={`${type} barcode ${code}`}
      testID="barcode"
    >
      <View style={[styles.bars, { height }]}>
        {runs.map((r, i) => (
          <View
            key={i}
            style={{
              flex: r.width / total,
              backgroundColor: r.bar ? Colors.textPrimary : Colors.card,
            }}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  quiet: {
    backgroundColor: Colors.card,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  bars: { flexDirection: 'row', width: '100%' },
});
