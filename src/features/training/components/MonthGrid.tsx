import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MONTH_NAMES, dateKey, toDateString } from '@/utils/dateUtils';

export const shiftMonth = (month: string, delta: number): string => {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + delta;
  return toDateString(new Date(y, m, 1, 12)).slice(0, 7);
};

/** Monday-first month grid with per-day colour dots. `marks` maps YYYY-MM-DD to dot colours. */
export const MonthGrid: React.FC<{
  month: string;
  marks: Record<string, string[]>;
  selected: string | null;
  today: string;
  onSelect: (date: string) => void;
  onMonth: (delta: number) => void;
}> = ({ month, marks, selected, today, onSelect, onMonth }) => {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return (
    <View style={styles.wrap} testID="month-grid">
      <View style={styles.head}>
        <PressableScale
          onPress={() => onMonth(-1)}
          style={styles.nav}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={18} color={Colors.textPrimary} />
        </PressableScale>
        <Text style={styles.title}>{`${MONTH_NAMES[m]} ${y}`}</Text>
        <PressableScale
          onPress={() => onMonth(1)}
          style={styles.nav}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          <Ionicons name="chevron-forward" size={18} color={Colors.textPrimary} />
        </PressableScale>
      </View>
      <View style={styles.weekRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={styles.weekRow}>
          {r.map((d, ci) => {
            if (!d) return <View key={ci} style={styles.cell} />;
            const key = dateKey(y, m, d);
            const dots = marks[key] ?? [];
            const sel = key === selected;
            return (
              <PressableScale
                key={ci}
                onPress={() => onSelect(key)}
                style={[styles.cell, sel && styles.sel, key === today && !sel && styles.today]}
                accessibilityRole="button"
                accessibilityLabel={`${d} ${MONTH_NAMES[m]}${dots.length ? `, ${dots.length} notes` : ''}`}
                accessibilityState={{ selected: sel }}
                testID={`day-${key}`}
              >
                <Text style={[styles.day, sel && styles.daySel]}>{d}</Text>
                <View style={styles.dots}>
                  {dots.slice(0, 3).map((c, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: c }]} />
                  ))}
                </View>
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  weekRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    paddingVertical: 4,
  },
  cell: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  sel: { backgroundColor: Colors.training },
  today: { backgroundColor: Colors.trainingLight },
  day: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  daySel: { color: Colors.onPrimary },
  dots: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
