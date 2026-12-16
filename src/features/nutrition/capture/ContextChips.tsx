import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { Fonts } from '@/theme/typography';
import { Enter, Exit } from '@/theme/motion';
import { MEALS, mealLabel } from '@/services/domain/meals';
import type { MealType } from '@/types';
import type { MealPhotoCooking, MealPhotoPlace } from '@/services/ai/types/ai.types';
import { Immersive } from './immersiveStyles';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
type ChipId = 'meal' | 'place' | 'cooking';

// Matches the result screen's side padding so the first chip lines up with the title
const SIDE_PAD = 22;

const PLACES: { id: MealPhotoPlace; label: string }[] = [
  { id: 'homemade', label: 'Homemade' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'packaged', label: 'Packaged' },
];
const COOKING: { id: MealPhotoCooking; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'tadka', label: 'Tadka' },
  { id: 'fried', label: 'Fried' },
  { id: 'steamed', label: 'Steamed' },
  { id: 'grilled', label: 'Grilled' },
  { id: 'raw', label: 'Raw' },
];

export interface ContextChipsProps {
  mealSlot: MealType;
  place?: MealPhotoPlace;
  cooking: MealPhotoCooking;
  fromBarcode?: boolean;
  onChangeMealSlot: (slot: MealType) => void;
  onChangePlace: (place: MealPhotoPlace | undefined) => void;
  onChangeCooking: (cooking: MealPhotoCooking) => void;
}

function Chip({
  icon,
  label,
  open,
  onPress,
}: {
  icon: Icon;
  label: string;
  open: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      style={[styles.chip, open && styles.chipOpen]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      hitSlop={6}
    >
      <Ionicons name={icon} size={16} color={Immersive.white72} />
      <Text style={styles.chipText}>{label}</Text>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={12} color={Immersive.white50} />
    </PressableScale>
  );
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      style={[styles.option, selected && styles.optionOn]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={4}
    >
      <Text style={[styles.optionText, selected && styles.optionTextOn]}>{label}</Text>
    </PressableScale>
  );
}

/** Meal / place / cooking glass chips; tapping one expands its options in a row underneath. */
export function ContextChips({
  mealSlot,
  place,
  cooking,
  fromBarcode,
  onChangeMealSlot,
  onChangePlace,
  onChangeCooking,
}: ContextChipsProps) {
  const [open, setOpen] = useState<ChipId | null>(null);
  const toggle = (id: ChipId) => setOpen(cur => (cur === id ? null : id));
  const pick = (fn: () => void) => {
    fn();
    setOpen(null);
  };

  const placeLabel = PLACES.find(p => p.id === place)?.label ?? 'Where from?';
  const cookingLabel =
    cooking === 'auto' ? 'Cooking' : (COOKING.find(c => c.id === cooking)?.label ?? 'Cooking');

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
      >
        <Chip
          icon="sunny-outline"
          label={mealLabel(mealSlot)}
          open={open === 'meal'}
          onPress={() => toggle('meal')}
        />
        {fromBarcode ? null : (
          <>
            <Chip
              icon="home-outline"
              label={placeLabel}
              open={open === 'place'}
              onPress={() => toggle('place')}
            />
            <Chip
              icon="flame-outline"
              label={cookingLabel}
              open={open === 'cooking'}
              onPress={() => toggle('cooking')}
            />
          </>
        )}
      </ScrollView>
      {open ? (
        <Animated.View key={open} entering={Enter.fade()} exiting={Exit.fade()}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.options}
          >
            {open === 'meal'
              ? MEALS.map(m => (
                  <Option
                    key={m.id}
                    label={m.label}
                    selected={m.id === mealSlot}
                    onPress={() => pick(() => onChangeMealSlot(m.id))}
                  />
                ))
              : null}
            {open === 'place'
              ? PLACES.map(p => (
                  <Option
                    key={p.id}
                    label={p.label}
                    selected={p.id === place}
                    onPress={() => pick(() => onChangePlace(p.id === place ? undefined : p.id))}
                  />
                ))
              : null}
            {open === 'cooking'
              ? COOKING.map(c => (
                  <Option
                    key={c.id}
                    label={c.label}
                    selected={c.id === cooking}
                    onPress={() => pick(() => onChangeCooking(c.id))}
                  />
                ))
              : null}
          </ScrollView>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginHorizontal: -SIDE_PAD },
  row: { flexDirection: 'row', gap: 8, marginTop: 6, paddingHorizontal: SIDE_PAD },
  chip: {
    height: 36,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 18,
    backgroundColor: Immersive.glass,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipOpen: { backgroundColor: 'rgba(255,255,255,0.22)' },
  chipText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Immersive.white },
  options: { flexDirection: 'row', gap: 8, marginTop: 10, paddingHorizontal: SIDE_PAD },
  option: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: Immersive.glass2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionOn: { backgroundColor: Immersive.white },
  optionText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Immersive.white72 },
  optionTextOn: { color: Immersive.ink },
});
