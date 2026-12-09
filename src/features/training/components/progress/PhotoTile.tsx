import React from 'react';
import { StyleSheet, Text, View, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

/** A stored photo, a ghost pose placeholder, or an "add" tile. Photos never leave the phone. */
export const PhotoTile: React.FC<{
  uri?: string;
  label?: string;
  caption?: string;
  /** Show the tile as a dashed "add" slot */
  addable?: boolean;
  blurred?: boolean;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}> = ({
  uri,
  label,
  caption,
  addable,
  blurred,
  selected,
  onPress,
  onLongPress,
  accessibilityLabel,
  style,
  testID,
}) => (
  <PressableScale
    onPress={onPress}
    onLongPress={onLongPress}
    disabled={!onPress && !onLongPress}
    accessibilityRole={onPress ? 'button' : 'image'}
    accessibilityLabel={accessibilityLabel}
    style={[styles.tile, addable && styles.add, selected && styles.selected, style]}
    testID={testID}
  >
    {uri ? (
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={blurred ? 24 : 0}
      />
    ) : (
      <View style={styles.center}>
        <Ionicons
          name={addable ? 'add' : 'person-outline'}
          size={addable ? 22 : 26}
          color={Colors.trainingSecondary}
        />
      </View>
    )}
    {label ? <Text style={[styles.label, uri && styles.labelOn]}>{label}</Text> : null}
    {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    {selected ? (
      <View style={styles.tick}>
        <Ionicons name="checkmark" size={14} color={Colors.onPrimary} />
      </View>
    ) : null}
  </PressableScale>
);

const styles = StyleSheet.create({
  tile: {
    aspectRatio: 3 / 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.trainingLight,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    elevation: 0,
  },
  add: { borderStyle: 'dashed', borderColor: Colors.trainingBorder, backgroundColor: Colors.card },
  selected: { borderColor: Colors.training, borderWidth: 2 },
  center: {
    ...(StyleSheet.absoluteFill as object),
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.trainingDark,
    textAlign: 'center',
    paddingBottom: 6,
    textTransform: 'capitalize',
  },
  labelOn: { color: Colors.onPrimary, backgroundColor: 'rgba(15, 23, 42, 0.45)', paddingTop: 4 },
  caption: {
    position: 'absolute',
    top: 6,
    left: 6,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.onPrimary,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  tick: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.training,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
});
