import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { HeaderIconButton } from '@/components/profile/ProfileUI';

export interface OverflowAction {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  destructive?: boolean;
  testID?: string;
}

export interface OverflowMenuProps {
  /** Accessibility label of the trigger, e.g. "Exercise options". */
  label: string;
  actions: OverflowAction[];
  title?: string;
  /** `header` is the 44 px round header button; `inline` is a plain 44 px icon button. */
  variant?: 'header' | 'inline';
  testID?: string;
}

/** A "more" button that opens a sheet of labelled 44 px actions. */
export const OverflowMenu: React.FC<OverflowMenuProps> = ({
  label,
  actions,
  title,
  variant = 'header',
  testID,
}) => {
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return null;

  return (
    <>
      {variant === 'header' ? (
        <View testID={testID}>
          <HeaderIconButton
            icon="ellipsis-horizontal"
            label={label}
            onPress={() => setOpen(true)}
          />
        </View>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.inlineBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={label}
          testID={testID}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
        </Pressable>
      )}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={title ?? label}>
        <View style={styles.list}>
          {actions.map(action => (
            <Pressable
              key={action.label}
              onPress={() => {
                setOpen(false);
                action.onPress();
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              testID={action.testID}
            >
              {action.icon ? (
                <Ionicons
                  name={action.icon}
                  size={20}
                  color={action.destructive ? Colors.error : Colors.textPrimary}
                />
              ) : null}
              <Text style={[styles.rowText, action.destructive && styles.destructive]}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  list: { gap: 8, paddingBottom: 8 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
  },
  rowText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  destructive: { color: Colors.error },
  inlineBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  pressed: { opacity: 0.7 },
});
