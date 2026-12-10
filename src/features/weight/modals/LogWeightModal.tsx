import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { LogWeightScreen, LogWeightScreenProps } from '../screens/LogWeightScreen';

export interface LogWeightModalProps extends Omit<LogWeightScreenProps, 'onClose'> {
  visible: boolean;
  onClose: () => void;
}

export const LogWeightModal: React.FC<LogWeightModalProps> = ({
  visible,
  initialWeight,
  initialNote,
  targetDate,
  targetEntryId,
  onDelete,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.scrim}>
        <Pressable
          style={styles.scrimTap}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={styles.sheet}>
          <LogWeightScreen
            initialWeight={initialWeight}
            initialNote={initialNote}
            targetDate={targetDate}
            targetEntryId={targetEntryId}
            onDelete={onDelete}
            onClose={onClose}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
  },
  scrimTap: {
    height: 32,
  },
  sheet: {
    flex: 1,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
