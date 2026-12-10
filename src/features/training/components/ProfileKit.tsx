import React, { useState } from 'react';
import { StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Stepper } from '@/components/common/Stepper';
import { PressableScale, RulerPicker } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';

/**
 * react-native-web ignores `thumbColor` when a switch is on and falls back to teal; its own
 * `activeThumbColor` fixes that. The prop is not in the RN Switch typings, hence the spread.
 */
export const SWITCH_WEB_THUMB = { activeThumbColor: Colors.onPrimary };

/** Small building blocks for the Training profile and tools screens (the prototype's pf-kit). */

export const PfLabel: React.FC<{ children: string; right?: React.ReactNode }> = ({
  children,
  right,
}) => (
  <View style={styles.labelRow}>
    <Text style={styles.label} accessibilityRole="header">
      {children}
    </Text>
    {right}
  </View>
);

export const PfGroup: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  children,
  style,
}) => {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.group, style]}>
      {items.map((c, i) => (
        <View key={i} style={i > 0 ? styles.groupDivider : undefined}>
          {c}
        </View>
      ))}
    </View>
  );
};

export interface PfRowProps {
  label: string;
  hint?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  value?: string;
  tag?: string;
  danger?: boolean;
  chevron?: boolean;
  right?: React.ReactNode;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
}

export const PfRow: React.FC<PfRowProps> = ({
  label,
  hint,
  icon,
  value,
  tag,
  danger,
  chevron,
  right,
  onPress,
  testID,
  accessibilityLabel,
}) => {
  const body = (
    <>
      {icon ? (
        <View style={styles.rowIcon}>
          <Ionicons
            name={icon}
            size={18}
            color={danger ? Colors.dangerDark : Colors.trainingDark}
          />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <View style={styles.rowTitleLine}>
          <Text style={[styles.rowLabel, danger && styles.dangerText]}>{label}</Text>
          {tag ? (
            <View style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ) : null}
        </View>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {right}
      {chevron ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      onPress={onPress}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (hint ? `${label}, ${hint}` : label)}
      testID={testID}
    >
      {body}
    </PressableScale>
  );
};

export const PfCard: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  children,
  style,
}) => <View style={[styles.card, style]}>{children}</View>;

export const PfButton: React.FC<{
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({ label, onPress, variant = 'primary', icon, disabled, style, testID }) => {
  const fg =
    variant === 'primary'
      ? Colors.onPrimary
      : variant === 'danger'
        ? Colors.dangerDark
        : Colors.trainingDark;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      size="large"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      testID={testID}
      style={[
        styles.btn,
        variant === 'primary' && styles.btnPrimary,
        variant === 'ghost' && styles.btnGhost,
        variant === 'danger' && styles.btnDanger,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </PressableScale>
  );
};

export const PfInput: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  label: string;
  maxLength?: number;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'url';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({
  value,
  onChangeText,
  placeholder,
  label,
  maxLength,
  multiline,
  keyboardType,
  autoCapitalize,
  style,
  testID,
}) => (
  <TextInput
    value={value}
    onChangeText={onChangeText}
    placeholder={placeholder}
    placeholderTextColor={Colors.textMuted}
    accessibilityLabel={label}
    maxLength={maxLength}
    multiline={multiline}
    keyboardType={keyboardType}
    autoCapitalize={autoCapitalize}
    textAlignVertical={multiline ? 'top' : 'center'}
    style={[styles.input, multiline && styles.inputMulti, style]}
    testID={testID}
  />
);

export const PfEmpty: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}> = ({ icon, title, body, action }) => (
  <View style={styles.empty}>
    <Ionicons name={icon} size={30} color={Colors.trainingDark} />
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyBody}>{body}</Text>
    {action ? <PfButton label={action.label} onPress={action.onPress} variant="ghost" /> : null}
  </View>
);

export const PfPills: React.FC<{
  options: { value: string; label: string }[];
  value: string | null;
  onChange: (v: string) => void;
}> = ({ options, value, onChange }) => (
  <View style={styles.pills}>
    {options.map(o => {
      const on = o.value === value;
      return (
        <PressableScale
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          accessibilityLabel={o.label}
          style={[styles.pill, on && styles.pillOn]}
        >
          <Text style={[styles.pillText, on && styles.pillTextOn]}>{o.label}</Text>
        </PressableScale>
      );
    })}
  </View>
);

export interface NumberFieldProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Ruler step in the sheet when finer than `step` */
  rulerStep?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  testID?: string;
}

/** A label, a hold-to-repeat Stepper, and a RulerPicker sheet when the label is tapped. */
export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step,
  rulerStep,
  format,
  onChange,
  testID,
}) => {
  const [open, setOpen] = useState(false);
  const shown = format ? format(value) : String(value);
  return (
    <View style={styles.numRow} testID={testID}>
      <PressableScale
        onPress={() => setOpen(true)}
        style={styles.numLabel}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${shown}. Opens a ruler`}
      >
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </PressableScale>
      <Stepper
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        accessibilityLabel={label}
        onChange={onChange}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label} scrollable={false}>
        <View style={styles.rulerWrap}>
          <RulerPicker
            min={min}
            max={max}
            step={rulerStep ?? step}
            value={Math.min(max, Math.max(min, value))}
            onChange={onChange}
            format={format}
            accessibilityLabel={label}
          />
          <PfButton label="Done" onPress={() => setOpen(false)} />
        </View>
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  label: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  group: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  groupDivider: { borderTopWidth: 1, borderTopColor: Colors.border },
  row: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowLabel: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  rowHint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  rowValue: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  dangerText: { color: Colors.dangerDark },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: Colors.trainingLight,
  },
  tagText: { fontFamily: Fonts.urbanist.bold, fontSize: 10, color: Colors.trainingDark },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  btn: {
    minHeight: ControlHeights.button,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  btnPrimary: { backgroundColor: Colors.training, borderColor: Colors.training },
  btnGhost: { backgroundColor: Colors.trainingLight, borderColor: Colors.trainingBorder },
  btnDanger: { backgroundColor: Colors.errorContainer, borderColor: Colors.errorBorder },
  btnText: { fontFamily: Fonts.urbanist.bold, fontSize: 15 },
  disabled: { opacity: 0.45 },
  input: {
    minHeight: ControlHeights.input,
    borderRadius: ControlRadii.input,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    paddingHorizontal: 14,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  inputMulti: { minHeight: 140, paddingTop: 12, paddingBottom: 12 },
  empty: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.chip,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: Colors.trainingLight, borderColor: Colors.training },
  pillText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  pillTextOn: { color: Colors.trainingDark },
  numRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  numLabel: { flex: 1, minHeight: 44, justifyContent: 'center' },
  rulerWrap: { gap: 16, paddingBottom: 16 },
});
