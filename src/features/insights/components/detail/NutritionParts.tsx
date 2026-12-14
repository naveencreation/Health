import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Colors, InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { MacroRow } from '@/features/insights/services/nutritionDetail';

/** The hero bowl with leaves. Decorative: hidden from screen readers. */
export const BowlArt: React.FC = () => (
  <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    testID="nutrition-bowl-art"
  >
    <Svg viewBox="0 0 100 100" width={92} height={92}>
      <Circle cx={50} cy={50} r={44} fill={P.nutriBowlDisc} />
      <Circle
        cx={50}
        cy={50}
        r={32}
        fill={P.nutriBowlPlate}
        stroke={P.nutriBowlRim}
        strokeWidth={2}
      />
      <Path d="M28 53q22-10 44 0v2q-4 19-22 19T28 55Z" fill={P.nutriBowlFood} />
      <Path
        d="M50 51q-3-20 12-28M50 45q-18-2-20-16 17 0 20 16M55 37q15-15 23-7-7 12-23 7"
        fill={P.nutriLeaf}
        stroke={P.nutriLeafStroke}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Circle cx={40} cy={58} r={4} fill={P.nutriBowlDot} />
      <Circle cx={56} cy={61} r={4} fill={P.nutriBowlDot} />
      <Circle cx={63} cy={53} r={3} fill={P.nutriBowlDot} />
    </Svg>
  </View>
);

const COLORS: Record<MacroRow['key'], string> = {
  protein: Colors.protein,
  carbs: Colors.carbs,
  fat: Colors.fat,
};

/** The stacked energy-share bar with a "Protein 20%" caption row under it. */
export const MacroBar: React.FC<{ rows: MacroRow[] }> = ({ rows }) => {
  const shown = rows.filter(r => r.sharePct !== null);
  const spoken = shown.map(r => `${r.label} ${r.sharePct} percent`).join(', ');
  return (
    <View accessible accessibilityLabel={`Energy share: ${spoken}`} testID="macro-bar">
      <View style={styles.bar}>
        {shown.map(r => (
          <View
            key={r.key}
            style={{ flex: Math.max(r.sharePct ?? 0, 0.5), backgroundColor: COLORS[r.key] }}
          />
        ))}
      </View>
      <View style={styles.captions}>
        {shown.map(r => (
          <Text key={r.key} style={styles.caption}>
            {`${r.key === 'carbs' ? 'Carbs' : r.label} ${r.sharePct}%`}
          </Text>
        ))}
      </View>
    </View>
  );
};

/** One macro: swatch, name, average grams with its target, and a track showing the progress. */
export const MacroRowView: React.FC<{ row: MacroRow; last?: boolean }> = ({ row, last }) => (
  <View
    style={[styles.item, last && styles.itemLast]}
    accessible
    accessibilityLabel={`${row.label}: ${row.gramsText} on average${
      row.targetText ? `, target ${row.targetText.replace('/ ', '')}` : ''
    }`}
    testID={`macro-${row.key}`}
  >
    <View style={styles.between}>
      <View style={styles.name}>
        <View style={[styles.swatch, { backgroundColor: COLORS[row.key] }]} />
        <Text style={styles.label}>{row.label}</Text>
      </View>
      <Text style={styles.value}>
        {row.gramsText}
        {row.targetText ? <Text style={styles.target}>{` ${row.targetText}`}</Text> : null}
      </Text>
    </View>
    {row.progress !== null ? (
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${row.progress * 100}%`, backgroundColor: COLORS[row.key] },
          ]}
        />
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  bar: {
    height: 13,
    borderRadius: 8,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 3,
    marginTop: 16,
    marginBottom: 12,
  },
  captions: { flexDirection: 'row', justifyContent: 'space-between' },
  caption: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.legendText },
  item: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: P.line },
  itemLast: { borderBottomWidth: 0, paddingBottom: 0 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 9, height: 9, borderRadius: 2 },
  label: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.textStrong },
  value: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: P.textStrong },
  target: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: P.unit },
  track: {
    height: 5,
    borderRadius: 5,
    backgroundColor: P.tile,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 5 },
});
