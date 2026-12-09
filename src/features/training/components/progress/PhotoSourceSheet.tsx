import React from 'react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { SheetRow } from '../sheets/SheetRow';
import { Hint } from './ProgressKit';

/** Camera or gallery. The photo is copied onto this phone only. */
export const PhotoSourceSheet: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  onPick: (source: 'camera' | 'library') => void;
}> = ({ visible, title, onClose, onPick }) => (
  <BottomSheet visible={visible} onClose={onClose} title={title} testID="photo-source-sheet">
    <SheetRow
      icon="camera-outline"
      label="Take a photo"
      onPress={() => onPick('camera')}
      testID="photo-source-camera"
    />
    <SheetRow
      icon="image-outline"
      label="Choose from gallery"
      onPress={() => onPick('library')}
      testID="photo-source-library"
    />
    <Hint>Photos stay on this phone. They are never uploaded.</Hint>
  </BottomSheet>
);
