import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Stepper } from '@/components/common/Stepper';
import { useFrozenWhileClosing } from '@/components/motion/usePresence';
import { MotionDurations } from '@/theme/motion';
import { fireHaptic } from '@/components/motion/haptic';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { formatTime12h } from '@/utils/format';
import { BEVERAGE_DEFINITIONS, countsTowardWater } from '../services/beverages';
import { renderBeverageIconElement } from './beverageIcons';

/**
 * `card`: opened from the History card (shows the logged time, clears the home bar).
 * `screen`: opened from the full history screen (shadowed sheet, squarer controls).
 */
export type WaterEntryEditVariant = 'card' | 'screen';

export interface WaterEntryEditTarget {
  amountMl: number;
  beverageType?: string;
  loggedAt?: string | Date;
}

export interface WaterEntryEditSheetProps {
  /** The entry being edited; `null` keeps the sheet closed */
  entry: WaterEntryEditTarget | null;
  variant: WaterEntryEditVariant;
  onSave: (amountMl: number, beverageType: string) => void;
  onClose: () => void;
}

const VOLUME_STEP_ML = 50;
const MIN_VOLUME_ML = 50;
const MAX_VOLUME_ML = 3000;
const VOLUME_PRESETS_ML = [150, 250, 300, 400, 500];
const FALLBACK_TIME = '08:00 AM';
const CLOSE_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

export const WaterEntryEditSheet: React.FC<WaterEntryEditSheetProps> = ({
  entry,
  variant,
  onSave,
  onClose,
}) => {
  const isCard = variant === 'card';
  const [volume, setVolume] = useState<number>(300);
  const [beverage, setBeverage] = useState<string>('water');

  // Load the working values each time an entry opens, including the same one reopened after an
  // unsaved change. Closing (entry null) keeps them, so they stay visible while the sheet slides out.
  const [loadedEntry, setLoadedEntry] = useState<WaterEntryEditTarget | null>(null);
  if (entry !== loadedEntry) {
    setLoadedEntry(entry);
    if (entry) {
      setVolume(entry.amountMl);
      setBeverage(entry.beverageType || 'water');
    }
  }

  // The logged time keeps its value while the sheet slides out (entry is null by then)
  const { value: shownEntry } = useFrozenWhileClosing(entry, MotionDurations.emphasized + 80);

  // Only the card sheet had press feedback on its small controls
  const pressedStyle = isCard ? styles.btnPressed : undefined;

  return (
    <BottomSheet visible={!!entry} onClose={onClose} scrollable={false}>
      <View style={styles.sheet}>
        <View style={[styles.headerRow, isCard ? styles.headerRowCard : styles.headerRowScreen]}>
          {isCard ? (
            <View>
              <Text style={styles.title}>Edit Water Entry</Text>
              <Text style={styles.subtitle}>
                Logged at {formatTime12h(shownEntry?.loggedAt ?? new Date(), FALLBACK_TIME)}
              </Text>
            </View>
          ) : (
            <Text style={styles.title}>Edit Water Entry</Text>
          )}
          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && pressedStyle]}
            onPress={onClose}
            hitSlop={isCard ? CLOSE_HIT_SLOP : undefined}
            accessibilityRole="button"
            accessibilityLabel="Close edit modal"
          >
            <Ionicons name="close" size={20} color={Colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.stepperContainer}>
          <Stepper
            value={volume}
            onChange={setVolume}
            step={VOLUME_STEP_ML}
            min={MIN_VOLUME_ML}
            max={MAX_VOLUME_ML}
            size="lg"
            accessibilityLabel="50 mL"
          />
          <Text style={styles.stepperUnitText}>mL</Text>
        </View>

        <View style={[styles.presetChipsRow, isCard && styles.presetChipsRowWrap]}>
          {VOLUME_PRESETS_ML.map(preset => {
            const isActive = volume === preset;
            return (
              <Pressable
                key={`edit_preset_${preset}`}
                style={({ pressed }) => [
                  styles.presetChip,
                  !isCard && styles.presetChipScreen,
                  isActive && styles.presetChipActive,
                  pressed && pressedStyle,
                ]}
                onPress={() => setVolume(preset)}
                accessibilityRole="button"
                accessibilityLabel={`Set to ${preset} mL`}
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.presetChipText, isActive && styles.presetChipTextActive]}>
                  {preset} mL
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionLabel}>Beverage Type</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.beverageChipsRow}
        >
          {BEVERAGE_DEFINITIONS.filter(b => !b.legacy || b.id === beverage).map(bev => {
            const isSelected = beverage === bev.id;
            return (
              <Pressable
                key={`edit_bev_${bev.id}`}
                style={({ pressed }) => [
                  styles.beverageChip,
                  isCard ? styles.beverageChipCard : styles.beverageChipScreen,
                  isSelected && [
                    styles.beverageChipSelected,
                    { borderColor: bev.color, backgroundColor: `${bev.color}15` },
                  ],
                  pressed && styles.btnPressed,
                ]}
                onPress={() => setBeverage(bev.id)}
                accessibilityRole="button"
                accessibilityLabel={`${bev.name} beverage`}
                accessibilityState={{ selected: isSelected }}
              >
                {renderBeverageIconElement(bev.id, 16)}
                <Text
                  style={[
                    styles.beverageChipText,
                    isSelected && [styles.beverageChipTextSelected, { color: bev.color }],
                  ]}
                >
                  {bev.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {!countsTowardWater(beverage) && (
          <Text style={styles.noWaterNote}>{"Doesn't count toward water"}</Text>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.saveBtn,
            isCard ? styles.saveBtnCard : styles.saveBtnScreen,
            pressed && styles.btnPressed,
          ]}
          onPress={() => {
            if (!entry) return;
            fireHaptic('success');
            onSave(volume, beverage);
          }}
          accessibilityRole="button"
          accessibilityLabel="Save Changes"
        >
          <Text style={[styles.saveBtnText, isCard ? styles.saveTextCard : styles.saveTextScreen]}>
            Save Changes
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  // The shared sheet supplies the panel, handle and scrim; this keeps the content's own inset
  sheet: { paddingHorizontal: 4, paddingBottom: 8 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerRowCard: { marginBottom: 14 },
  headerRowScreen: { marginBottom: 18 },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 12,
  },
  stepperUnitText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 16,
    color: Colors.textSecondary,
  },
  presetChipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 14,
  },
  presetChipsRowWrap: { flexWrap: 'wrap' },
  presetChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  presetChipScreen: { borderCurve: 'continuous' },
  presetChipActive: {
    backgroundColor: Colors.waterLight,
    borderColor: Colors.water,
  },
  presetChipText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  presetChipTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.water,
  },
  sectionRow: {
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  sectionLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSlate700,
  },
  noWaterNote: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
  },
  beverageChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 2,
    marginBottom: 10,
  },
  beverageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Colors.surfaceLow,
    borderColor: Colors.borderInset,
  },
  beverageChipCard: { borderRadius: 16, borderWidth: 1.5 },
  beverageChipScreen: { borderRadius: 10, borderCurve: 'continuous', borderWidth: 1 },
  beverageChipSelected: {
    borderWidth: 1.5,
  },
  beverageChipText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSlate600,
  },
  beverageChipTextSelected: {
    fontFamily: Fonts.urbanist.semiBold,
  },
  saveBtn: {
    backgroundColor: Colors.water,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  saveBtnCard: { height: 48, borderRadius: 16 },
  saveBtnScreen: { height: 52, borderRadius: 10 },
  saveBtnText: {
    fontSize: 15,
    color: Colors.textInverse,
  },
  saveTextCard: { fontFamily: Fonts.urbanist.semiBold },
  saveTextScreen: { fontFamily: Fonts.urbanist.bold },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
