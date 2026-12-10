import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { HoldToConfirm } from '@/components/motion/HoldToConfirm';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Destructive confirm uses the danger button; otherwise the training fill. */
  destructive?: boolean;
  busy?: boolean;
  /** M10: the confirm is a press-and-hold button (use for irreversible discards). */
  holdToConfirm?: boolean;
  /** A middle option (shown under the primary confirm, above cancel); switches to a stacked layout. */
  extraLabel?: string;
  onExtra?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}

/** A two-button confirmation: the safe choice on the left, the action on the right. */
export const ConfirmSheet: React.FC<ConfirmSheetProps> = ({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = false,
  busy = false,
  holdToConfirm = false,
  extraLabel,
  onExtra,
  onConfirm,
  onCancel,
  testID,
}) => (
  <BottomSheet visible={visible} onClose={onCancel} title={title} testID={testID}>
    <Text style={styles.body}>{body}</Text>
    {extraLabel && onExtra ? (
      <View style={styles.stack}>
        <Button
          variant={destructive ? 'danger' : 'training'}
          label={confirmLabel}
          onPress={onConfirm}
          disabled={busy}
          fullWidth
          testID={testID ? `${testID}-confirm` : undefined}
        />
        <Button
          variant="secondary"
          label={extraLabel}
          onPress={onExtra}
          disabled={busy}
          fullWidth
          testID={testID ? `${testID}-extra` : undefined}
        />
        <Button
          variant="ghost"
          label={cancelLabel}
          onPress={onCancel}
          fullWidth
          testID={testID ? `${testID}-cancel` : undefined}
        />
      </View>
    ) : (
      <View style={styles.row}>
        <View style={styles.col}>
          <Button
            variant="secondary"
            label={cancelLabel}
            onPress={onCancel}
            testID={testID ? `${testID}-cancel` : undefined}
          />
        </View>
        <View style={styles.col}>
          {holdToConfirm ? (
            <HoldToConfirm
              label={confirmLabel}
              onConfirm={onConfirm}
              color={destructive ? Colors.error : Colors.training}
              disabled={busy}
              testID={testID ? `${testID}-confirm` : undefined}
            />
          ) : (
            <Button
              variant={destructive ? 'danger' : 'training'}
              label={confirmLabel}
              onPress={onConfirm}
              disabled={busy}
              testID={testID ? `${testID}-confirm` : undefined}
            />
          )}
        </View>
      </View>
    )}
  </BottomSheet>
);

const styles = StyleSheet.create({
  body: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  stack: {
    gap: 10,
  },
});
