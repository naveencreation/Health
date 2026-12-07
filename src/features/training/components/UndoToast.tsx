import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  /** Distance above the bottom edge, so it clears a sticky footer. */
  bottomOffset?: number;
  testID?: string;
}

/** Calm snackbar with an Undo action; pair it with `useUndoToast`. */
export const UndoToast: React.FC<UndoToastProps> = ({
  message,
  onUndo,
  bottomOffset = 16,
  testID = 'undo-toast',
}) => (
  <View style={[styles.wrap, { bottom: bottomOffset }]} pointerEvents="box-none" testID={testID}>
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.text} numberOfLines={2}>
        {message}
      </Text>
      <Pressable
        onPress={onUndo}
        style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Undo"
        testID={`${testID}-undo`}
      >
        <Text style={styles.btnText}>Undo</Text>
      </Pressable>
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 50 },
  card: {
    width: '100%',
    maxWidth: 420,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 4,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.textPrimary,
    elevation: 0,
  },
  text: { flex: 1, fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.onPrimary },
  btn: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.trainingBorder },
  pressed: { opacity: 0.7 },
});
