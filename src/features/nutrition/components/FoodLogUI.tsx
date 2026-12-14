import React, { useCallback, useEffect } from 'react';
import { ATWATER } from '@/services/domain/nutritionMath';
import { MEALS } from '@/services/domain/meals';
import { View, Text, StyleSheet, TextInput, TextInputProps, LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { MealType } from '@/types';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { SegmentThumb } from '@/components/motion/SegmentThumb';
import { fireHaptic } from '@/components/motion/haptic';
import { useShake } from '@/components/motion/useShake';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

/** Shared building blocks for Log food, Snap and log, and the barcode result. */

/** "2", "1.5", "0.5" without trailing zeros. */
export const formatQty = (n: number): string => String(Math.round(n * 100) / 100);

/** Grams: one decimal under 10 g ("3.2"), whole numbers above ("14"). */
export const formatGrams = (g: number): string =>
  String(g < 10 ? Math.round(g * 10) / 10 : Math.round(g));

/** Segmented Breakfast / Lunch / Snacks / Dinner switcher. */
export const MealSwitcher: React.FC<{
  value: MealType;
  onChange: (meal: MealType) => void;
  showIcons?: boolean;
}> = ({ value, onChange, showIcons = true }) => {
  const activeIndex = Math.max(
    0,
    MEALS.findIndex(m => m.id === value)
  );
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      <SegmentThumb
        index={activeIndex}
        count={MEALS.length}
        inset={3}
        gap={2}
        style={styles.segThumb}
      />
      {MEALS.map(m => {
        const on = m.id === value;
        return (
          <PressableScale
            key={m.id}
            size="small"
            style={styles.segItem}
            onPress={() => {
              if (!on) fireHaptic('selection');
              onChange(m.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Select ${m.label}`}
          >
            {showIcons ? (
              <Ionicons
                name={m.icon}
                size={15}
                color={on ? Colors.primary : Colors.textSecondary}
              />
            ) : null}
            <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1}>
              {m.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
};

/**
 * One layer of the budget bar: full width, slid along the clipping track with `translateX`, so
 * the fill glides to each new value without any layout work.
 */
const BudgetFill: React.FC<{ fraction: number; trackWidth: number; color: string }> = ({
  fraction,
  trackWidth,
  color,
}) => {
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(fraction);
  const width = useSharedValue(trackWidth);
  useEffect(() => {
    width.set(trackWidth);
  }, [trackWidth, width]);
  useEffect(() => {
    progress.set(
      reduced
        ? fraction
        : withTiming(fraction, { duration: MotionDurations.fill, easing: MotionCurves.decelerate })
    );
  }, [fraction, reduced, progress]);
  const style = useAnimatedStyle(() => ({
    // Hidden until the track is measured, so a full bar never shows for a frame
    opacity: width.value > 0 ? 1 : 0,
    transform: [{ translateX: (progress.value - 1) * width.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.barLayer, { backgroundColor: color }, style]}
    />
  );
};

/** Thin meal budget bar: logged part solid, the item being added lighter, overflow amber. */
export const MealBudgetBar: React.FC<{ logged: number; adding?: number; target: number }> = ({
  logged,
  adding = 0,
  target,
}) => {
  const [trackWidth, setTrackWidth] = React.useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  }, []);
  const max = Math.max(target, logged + adding, 1);
  const frac = (v: number) => Math.max(0, Math.min(1, v / max));
  const over = logged + adding > target;
  return (
    <View style={styles.bar} onLayout={onLayout}>
      {/* The "adding" layer reaches the end of the added part; the logged layer sits on top of it */}
      {adding > 0 ? (
        <BudgetFill
          fraction={frac(logged + adding)}
          trackWidth={trackWidth}
          color={over ? Colors.warning : Colors.primaryMuted}
        />
      ) : null}
      <BudgetFill fraction={frac(logged)} trackWidth={trackWidth} color={Colors.primary} />
    </View>
  );
};

/** Footer line under a log action: bar plus "570 of 650 · 80 left". */
export const MealImpact: React.FC<{ logged: number; adding: number; target: number }> = ({
  logged,
  adding,
  target,
}) => {
  const total = logged + adding;
  const left = target - total;
  return (
    <View style={styles.impact}>
      <MealBudgetBar logged={logged} adding={adding} target={target} />
      <Text style={styles.impactText} numberOfLines={1}>
        <Text style={styles.strong}>{total}</Text> of {target} ·{' '}
        <Text style={[styles.strong, left < 0 && styles.overText]}>
          {left >= 0 ? `${left} left` : `${-left} over`}
        </Text>
      </Text>
    </View>
  );
};

/** Calories + protein / carbs / fat in one card with a proportion bar. */
export const MacroSummary: React.FC<{
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}> = ({ calories, protein, carbs, fat }) => {
  const p = protein * ATWATER.protein;
  const c = carbs * ATWATER.carbs;
  const f = fat * ATWATER.fat;
  const sum = p + c + f;
  // Carbs, Protein, Fat: the order of the Today calorie card
  const cols = [
    { label: 'Carbs', value: carbs, color: Colors.carbs },
    { label: 'Protein', value: protein, color: Colors.protein },
    { label: 'Fat', value: fat, color: Colors.fat },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.macroRow}>
        <View
          style={styles.macroCol}
          accessible
          accessibilityLabel={`${Math.round(calories)} calories`}
        >
          <Text style={styles.macroValue}>{Math.round(calories)}</Text>
          <Text style={styles.macroLabel}>kcal</Text>
        </View>
        {cols.map(col => (
          <View
            key={col.label}
            style={[styles.macroCol, styles.macroColBorder]}
            accessible
            accessibilityLabel={`${col.label} ${formatGrams(col.value)} grams`}
          >
            <Text style={styles.macroValue}>
              {formatGrams(col.value)}
              <Text style={styles.macroUnit}>g</Text>
            </Text>
            <View style={styles.macroLabelRow}>
              <View style={[styles.dot, { backgroundColor: col.color }]} />
              <Text style={styles.macroLabel}>{col.label}</Text>
            </View>
          </View>
        ))}
      </View>
      {sum > 0 ? (
        <View style={styles.split}>
          <View style={[styles.splitSeg, { flex: c, backgroundColor: Colors.carbs }]} />
          <View style={[styles.splitSeg, { flex: p, backgroundColor: Colors.protein }]} />
          <View style={[styles.splitSeg, { flex: f, backgroundColor: Colors.fat }]} />
        </View>
      ) : null}
    </View>
  );
};

/** −/value/+ stepper with quick preset chips. */
export const PortionStepper: React.FC<{
  value: number;
  unit: string;
  onChange: (v: number) => void;
  presets?: number[];
  step?: number;
  min?: number;
  max?: number;
  /** Shown on chips, e.g. 0.5 → "½" or "½×". */
  formatPreset?: (v: number) => string;
}> = ({
  value,
  unit,
  onChange,
  presets = [0.5, 1, 2, 3],
  step = 0.5,
  min = 0.5,
  max = 20,
  formatPreset = v => (v === 0.5 ? '½' : formatQty(v)),
}) => {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const { style: shakeStyle, shake } = useShake();
  const atMin = value <= min;
  const atMax = value >= max;
  const press = (dir: 1 | -1) => {
    if (dir === 1 ? atMax : atMin) {
      shake();
      return;
    }
    fireHaptic('light');
    onChange(clamp(value + dir * step));
  };
  return (
    <View style={[styles.card, styles.stepperCard]}>
      <Animated.View style={[styles.stepperRow, shakeStyle]}>
        <PressableScale
          size="small"
          style={[styles.stepBtn, atMin && styles.disabled]}
          onPress={() => press(-1)}
          accessibilityRole="button"
          accessibilityState={{ disabled: atMin }}
          accessibilityLabel={`Decrease portion by ${step}`}
        >
          <Ionicons name="remove" size={20} color={Colors.textPrimary} />
        </PressableScale>
        <View style={styles.stepValue} accessibilityLiveRegion="polite">
          <NumberRoll value={formatQty(value)} style={styles.stepNumber} />
          <Text style={styles.stepUnit} numberOfLines={1}>
            {unit}
          </Text>
        </View>
        <PressableScale
          size="small"
          style={[styles.stepBtn, atMax && styles.disabled]}
          onPress={() => press(1)}
          accessibilityRole="button"
          accessibilityState={{ disabled: atMax }}
          accessibilityLabel={`Increase portion by ${step}`}
        >
          <Ionicons name="add" size={20} color={Colors.textPrimary} />
        </PressableScale>
      </Animated.View>
      <PresetChips value={value} presets={presets} onChange={onChange} format={formatPreset} />
    </View>
  );
};

/** Row of equal-width portion chips; the selected one is dark. */
export const PresetChips: React.FC<{
  value: number;
  presets: number[];
  onChange: (v: number) => void;
  format: (v: number) => string;
}> = ({ value, presets, onChange, format }) => (
  <View style={styles.chips}>
    {presets.map(v => {
      const on = Math.abs(value - v) < 0.001;
      return (
        <PressableScale
          key={v}
          size="small"
          style={[styles.chip, on && styles.chipOn]}
          onPress={() => {
            if (!on) fireHaptic('selection');
            onChange(v);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          accessibilityLabel={`Select ${formatQty(v)} servings`}
        >
          <Text style={[styles.chipText, on && styles.chipTextOn]}>{format(v)}</Text>
        </PressableScale>
      );
    })}
  </View>
);

/** Label above an input, optional unit inside it. */
export const LabeledInput: React.FC<
  TextInputProps & { label: string; unit?: string; error?: boolean }
> = ({ label, unit, error, style, ...input }) => (
  <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={[styles.inputBox, error && styles.inputBoxError]}>
      <TextInput
        style={[styles.input, style]}
        placeholderTextColor={Colors.textMuted}
        accessibilityLabel={input.accessibilityLabel ?? label}
        {...input}
      />
      {unit ? <Text style={styles.inputUnit}>{unit}</Text> : null}
    </View>
  </View>
);

/** Section caption: label on the left, optional muted note on the right. */
export const SectionLabel: React.FC<{ title: string; note?: string }> = ({ title, note }) => (
  <View style={styles.sectionRow}>
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {title}
    </Text>
    {note ? <Text style={styles.sectionNote}>{note}</Text> : null}
  </View>
);

export const foodUiStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    overflow: 'hidden',
    elevation: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  divider: { height: 1, backgroundColor: Colors.borderWhisper, marginLeft: 16 },
  rowTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  rowSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  title: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.textPrimary,
  },
  pressed: { opacity: 0.85 },
});

const styles = StyleSheet.create({
  card: foodUiStyles.card,
  pressed: foodUiStyles.pressed,
  disabled: { opacity: 0.4 },
  strong: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  overText: { color: Colors.warningDark },

  seg: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 3,
    gap: 2,
  },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segThumb: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  segText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  segTextOn: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },

  bar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primaryLight,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  barLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, elevation: 0 },
  impact: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  impactText: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },

  macroRow: { flexDirection: 'row' },
  macroCol: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 4,
  },
  macroColBorder: { borderLeftWidth: 1, borderLeftColor: Colors.borderWhisper },
  macroValue: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  macroUnit: { fontFamily: Fonts.urbanist.bold, fontSize: 14 },
  macroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  macroLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 2 },
  split: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 3,
    overflow: 'hidden',
  },
  splitSeg: { height: '100%' },

  stepperCard: { paddingHorizontal: 16, paddingVertical: 14, gap: 14 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { flex: 1, alignItems: 'center' },
  stepNumber: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  stepUnit: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: Colors.inverseSurface, borderColor: Colors.inverseSurface },
  chipText: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  chipTextOn: { color: Colors.textInverse },

  field: { gap: 6 },
  fieldLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    marginHorizontal: 4,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.card,
    paddingHorizontal: 14,
  },
  inputBoxError: { borderColor: Colors.dangerDark },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputUnit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
    marginLeft: 6,
  },

  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 4,
    marginBottom: 8,
  },
  sectionTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  sectionNote: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textMuted },
});
