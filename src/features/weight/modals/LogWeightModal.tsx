import React from 'react';
import { Modal } from 'react-native';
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
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <LogWeightScreen
        initialWeight={initialWeight}
        initialNote={initialNote}
        targetDate={targetDate}
        targetEntryId={targetEntryId}
        onDelete={onDelete}
        onClose={onClose}
      />
    </Modal>
  );
};
