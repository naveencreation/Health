import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';

export interface StartConflictSheetProps {
  visible: boolean;
  currentName: string;
  busy?: boolean;
  onResume: () => void;
  onFinishAndStart: () => void;
  onDiscardAndStart: () => void;
  onClose: () => void;
}

/** Shown when a workout is started while another one is still in progress. */
export const StartConflictSheet: React.FC<StartConflictSheetProps> = ({
  visible,
  currentName,
  busy = false,
  onResume,
  onFinishAndStart,
  onDiscardAndStart,
  onClose,
}) => {
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (!visible) setConfirmingDiscard(false);
  }, [visible]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Workout in progress"
      scrollable={false}
      testID="start-conflict-sheet"
    >
      <Text style={styles.body}>
        {`"${currentName}" is still running. Starting another workout needs a choice.`}
      </Text>
      {confirmingDiscard ? (
        <View style={styles.stack}>
          <Text style={styles.warn}>
            Discard it and lose everything logged in this workout? This cannot be undone.
          </Text>
          <Button
            variant="danger"
            label="Discard and start new"
            onPress={onDiscardAndStart}
            disabled={busy}
            testID="start-conflict-confirm-discard"
          />
          <Button
            variant="secondary"
            label="Keep it"
            onPress={() => setConfirmingDiscard(false)}
            disabled={busy}
            testID="start-conflict-cancel-discard"
          />
        </View>
      ) : (
        <View style={styles.stack}>
          <Button
            variant="training"
            label="Resume current workout"
            onPress={onResume}
            disabled={busy}
            testID="start-conflict-resume"
          />
          <Button
            variant="trainingTint"
            label="Finish current & start new"
            onPress={onFinishAndStart}
            disabled={busy}
            testID="start-conflict-finish"
          />
          <Button
            variant="danger"
            label="Discard current & start new"
            onPress={() => setConfirmingDiscard(true)}
            disabled={busy}
            testID="start-conflict-discard"
          />
        </View>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 14,
  },
  warn: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  stack: {
    gap: 10,
  },
});
