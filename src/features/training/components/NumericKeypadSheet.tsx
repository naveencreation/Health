import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { RulerPicker } from '@/components/motion/RulerPicker';
import { PressableScale } from '@/components/motion/PressableScale';
import { haptics } from '@/utils/haptics';

export type KeypadField = 'weight' | 'reps' | 'duration' | 'distance';

export interface NumericKeypadSheetProps {
  visible: boolean;
  /** "Set 2 · Weight" */
  title: string;
  /** Exercise name, shown small under the title. */
  subtitle?: string;
  field: KeypadField;
  unitLabel: string;
  initialValue: string;
  stepIncrement?: number;
  recentValues?: number[];
  allowNegative?: boolean;
  rpeMode: 'off' | 'rpe' | 'rir';
  initialRpe?: number;
  /** Label of the secondary button ("Next → Reps", "Next set →"). Omit to hide it. */
  nextLabel?: string;
  onConfirm: (valueNum: number, nextRpe?: number, advanceNext?: boolean) => void;
  onClose: () => void;
}

/** Default ruler ceiling: 500 kg, or its lb equivalent. */
const RULER_DEFAULT_MAX_KG = 500;
const RULER_DEFAULT_MAX_LB = 1100;
const RPE_CHOICES = [6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', '⌫'],
];

function fmtStep(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export const NumericKeypadSheet: React.FC<NumericKeypadSheetProps> = ({
  visible,
  title,
  subtitle,
  field,
  unitLabel,
  initialValue,
  stepIncrement = 2.5,
  recentValues,
  allowNegative = false,
  rpeMode,
  initialRpe,
  nextLabel,
  onConfirm,
  onClose,
}) => {
  const [text, setText] = useState(initialValue);
  const [selectedRpe, setSelectedRpe] = useState<number | undefined>(initialRpe);
  // M4: weight can also be dialled on a ruler; the keypad stays the default.
  const [rulerMode, setRulerMode] = useState(false);
  // Value when the ruler was opened: the range is sized from it and stays fixed while dragging.
  const [rulerBase, setRulerBase] = useState(0);
  // The prefilled value is replaced by the first key press, then keys append.
  const freshRef = useRef(true);

  useEffect(() => {
    if (visible) {
      setText(initialValue);
      setSelectedRpe(initialRpe);
      freshRef.current = true;
    }
  }, [visible, initialValue, initialRpe, field, title]);

  const dedupedRecents = React.useMemo(() => {
    if (!Array.isArray(recentValues) || recentValues.length === 0) return [];
    const seen = new Set<number>();
    const out: number[] = [];
    for (const val of recentValues) {
      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      if (!allowNegative && val <= 0) continue;
      if (allowNegative && val === 0) continue;
      if (!seen.has(val)) {
        seen.add(val);
        out.push(val);
      }
      if (out.length >= 3) break;
    }
    return out;
  }, [allowNegative, recentValues]);

  const allowDecimal = field === 'weight' || field === 'distance';

  const handleKey = useCallback(
    (k: string) => {
      void haptics.impactLight();
      const fresh = freshRef.current;
      freshRef.current = false;
      if (k === '⌫') {
        setText(prev => (prev.length > 0 ? prev.slice(0, -1) : ''));
        return;
      }
      if (k === '.') {
        if (!allowDecimal) return;
        setText(prev => {
          if (fresh) return '0.';
          if (prev.includes('.')) return prev;
          return prev === '' || prev === '-' ? `${prev}0.` : `${prev}.`;
        });
        return;
      }
      setText(prev => {
        if (fresh) {
          return allowNegative && prev.startsWith('-') && prev !== '-' ? `-${k}` : k;
        }
        const next = prev === '0' ? k : prev === '-0' ? `-${k}` : `${prev}${k}`;
        return next.length <= 8 ? next : prev;
      });
    },
    [allowDecimal, allowNegative]
  );

  const bump = (delta: number) => {
    void haptics.impactLight();
    freshRef.current = false;
    const cur = parseFloat(text) || 0;
    const raw = Math.round((cur + delta) * 100) / 100;
    const next = allowNegative ? raw : Math.max(0, raw);
    setText(String(next));
  };

  const toggleSign = () => {
    if (!allowNegative) return;
    void haptics.impactLight();
    freshRef.current = false;
    setText(prev => {
      if (!prev || prev === '0') return '-';
      return prev.startsWith('-') ? prev.slice(1) : `-${prev}`;
    });
  };

  const commit = (advanceNext: boolean) => {
    const parsed = parseFloat(text);
    const valueNum = Number.isFinite(parsed) ? (allowNegative ? parsed : Math.max(0, parsed)) : 0;
    onConfirm(valueNum, selectedRpe, advanceNext);
  };

  const canRuler = field === 'weight';
  const showRuler = canRuler && rulerMode;
  const rulerStep = stepIncrement > 0 ? stepIncrement : 2.5;
  const currentValue = parseFloat(text) || 0;
  // The range always covers the current value, so the ruler never shows (or saves) a clamped number
  const roundUpToStep = (n: number) => Math.ceil(n / rulerStep - 1e-9) * rulerStep;
  const defaultMax = /lb/i.test(unitLabel) ? RULER_DEFAULT_MAX_LB : RULER_DEFAULT_MAX_KG;
  const rulerMax = roundUpToStep(Math.max(defaultMax, rulerBase * 1.5));
  const rulerMin = allowNegative
    ? -roundUpToStep(Math.max(Math.min(200, rulerStep * 200), -rulerBase * 1.5))
    : 0;
  const rulerValue = Math.min(rulerMax, Math.max(rulerMin, currentValue));
  const onRulerChange = useCallback((v: number) => {
    freshRef.current = false;
    setText(String(Math.round(v * 100) / 100));
  }, []);

  const quickStep = field === 'weight' ? stepIncrement : field === 'duration' ? 15 : 1;
  const bumps = [-quickStep * 2, -quickStep, quickStep, quickStep * 2];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} testID="numeric-keypad-sheet">
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}

      {showRuler ? null : (
        <View style={styles.displayBox} accessibilityLiveRegion="polite">
          <Text
            style={styles.displayValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="keypad-display"
          >
            {text || '0'}
          </Text>
          <Text style={styles.displayUnit}>{unitLabel}</Text>
        </View>
      )}

      <View style={styles.bumpRow}>
        {allowNegative ? (
          <Pressable
            onPress={toggleSign}
            style={styles.bumpBtn}
            accessibilityRole="button"
            accessibilityLabel="Toggle negative sign"
            testID="keypad-toggle-sign"
          >
            <Text style={styles.bumpText}>±</Text>
          </Pressable>
        ) : null}
        {bumps.map(delta => (
          <Pressable
            key={delta}
            onPress={() => bump(delta)}
            style={styles.bumpBtn}
            accessibilityRole="button"
            accessibilityLabel={`${delta < 0 ? 'Decrease' : 'Increase'} by ${fmtStep(Math.abs(delta))}`}
            testID={`keypad-bump-${delta}`}
          >
            <Text style={styles.bumpText}>
              {delta < 0 ? '−' : '+'}
              {fmtStep(Math.abs(delta))}
            </Text>
          </Pressable>
        ))}
      </View>

      {canRuler ? (
        <PressableScale
          onPress={() => {
            void haptics.impactLight();
            setRulerBase(parseFloat(text) || 0);
            setRulerMode(m => !m);
          }}
          style={styles.modeToggle}
          accessibilityRole="button"
          accessibilityLabel={showRuler ? 'Switch to keypad' : 'Switch to ruler'}
          accessibilityState={{ selected: showRuler }}
          testID="keypad-ruler-toggle"
        >
          <Text style={styles.modeToggleText}>{showRuler ? 'Keypad' : 'Ruler'}</Text>
        </PressableScale>
      ) : null}

      {showRuler ? (
        <View style={styles.rulerWrap}>
          <RulerPicker
            min={rulerMin}
            max={rulerMax}
            step={rulerStep}
            value={rulerValue}
            onChange={onRulerChange}
            unit={unitLabel}
            accentColor={Colors.training}
            accessibilityLabel={`Weight in ${unitLabel}`}
            testID="keypad-ruler"
          />
        </View>
      ) : null}

      {dedupedRecents.length > 0 ? (
        <View style={styles.recentsRow} testID="keypad-recents-row">
          <Text style={styles.recentsLabel}>Recent</Text>
          <View style={styles.recentsChips}>
            {dedupedRecents.map(val => (
              <Pressable
                key={String(val)}
                onPress={() => {
                  void haptics.impactLight();
                  freshRef.current = false;
                  setText(String(val));
                }}
                style={styles.recentChip}
                accessibilityRole="button"
                accessibilityLabel={`Use recent ${val} ${unitLabel}`}
                testID={`keypad-recent-${val}`}
              >
                <Text style={styles.recentChipText}>
                  {val} {unitLabel}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {rpeMode !== 'off' ? (
        <View style={styles.rpeRow}>
          <Text style={styles.rpeLabel}>
            {rpeMode === 'rir' ? 'Reps in reserve' : 'Effort (RPE)'}
          </Text>
          <View style={styles.rpeChips}>
            {RPE_CHOICES.map(rpe => {
              const display = rpeMode === 'rir' ? 10 - rpe : rpe;
              const active = selectedRpe === rpe;
              return (
                <Pressable
                  key={rpe}
                  onPress={() => setSelectedRpe(active ? undefined : rpe)}
                  style={[styles.rpeChip, active && styles.rpeChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`${rpeMode === 'rir' ? 'Reps in reserve' : 'RPE'} ${display}`}
                  accessibilityState={{ selected: active }}
                  testID={`keypad-rpe-${rpe}`}
                >
                  <Text style={[styles.rpeChipText, active && styles.rpeChipTextActive]}>
                    {display}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {showRuler ? null : (
        <View style={styles.padGrid}>
          {KEYS.map((row, rIdx) => (
            <View key={rIdx} style={styles.padRow}>
              {row.map(key => {
                const disabled = key === '.' && !allowDecimal;
                return (
                  <Pressable
                    key={key}
                    disabled={disabled}
                    onPress={() => handleKey(key)}
                    style={({ pressed }) => [
                      styles.keyBtn,
                      disabled && styles.keyDisabled,
                      pressed && !disabled && styles.keyPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      key === '⌫' ? 'Backspace' : key === '.' ? 'Decimal point' : key
                    }
                  >
                    <Text style={styles.keyText}>{key}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}

      <View style={styles.footer}>
        {nextLabel ? (
          <View style={styles.footerCol}>
            <Button
              variant="ghost"
              label={nextLabel}
              onPress={() => commit(true)}
              testID="keypad-next-btn"
            />
          </View>
        ) : null}
        <View style={styles.footerCol}>
          <Button
            variant="training"
            label="Done"
            onPress={() => commit(false)}
            testID="keypad-done-btn"
          />
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  modeToggle: {
    alignSelf: 'flex-end',
    minHeight: 32,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: Colors.trainingLight,
    marginBottom: 8,
  },
  modeToggleText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  rulerWrap: {
    marginBottom: 12,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.textSecondary,
    marginTop: -6,
    marginBottom: 8,
  },
  displayBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.trainingLight,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 10,
  },
  displayValue: {
    ...Typography.telemetryHero,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  displayUnit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textSecondary,
  },
  bumpRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  bumpBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bumpText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.training,
    fontVariant: ['tabular-nums'],
  },
  recentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  recentsLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  recentsChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  recentChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  recentChipText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  rpeRow: {
    marginBottom: 10,
  },
  rpeLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  rpeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rpeChip: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  rpeChipActive: {
    borderColor: Colors.training,
    backgroundColor: Colors.trainingLight,
  },
  rpeChipText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  rpeChipTextActive: {
    color: Colors.trainingDark,
    fontFamily: Fonts.urbanist.bold,
  },
  padGrid: {
    gap: 8,
    marginBottom: 12,
  },
  padRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: Colors.trainingTrack,
  },
  keyDisabled: {
    opacity: 0.3,
  },
  keyText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 22,
    color: Colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
  },
  footerCol: {
    flex: 1,
  },
});
