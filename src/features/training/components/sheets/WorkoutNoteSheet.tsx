import React, { useEffect, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface WorkoutNoteSheetProps {
  visible: boolean;
  note: string;
  onSave: (note: string) => void;
  onClose: () => void;
}

/** Session note. Typing is local; the note is saved on Save or when the sheet closes. */
export const WorkoutNoteSheet: React.FC<WorkoutNoteSheetProps> = ({
  visible,
  note,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState(note);

  useEffect(() => {
    if (visible) setDraft(note);
  }, [visible, note]);

  const handleClose = () => {
    if (draft !== note) onSave(draft);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title="Workout note"
      testID="workout-note-sheet"
    >
      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder="Energy, sleep, what to change next time"
        placeholderTextColor={Colors.textMuted}
        style={styles.input}
        multiline
        accessibilityLabel="Workout note"
        testID="workout-note-input"
      />
      <Button
        variant="training"
        label="Save note"
        onPress={handleClose}
        testID="workout-note-save"
      />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    color: Colors.textPrimary,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
});
