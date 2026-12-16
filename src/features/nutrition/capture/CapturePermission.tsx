import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { PressableScale } from '@/components/motion/PressableScale';

interface CapturePermissionProps {
  /** Android will not show its prompt again: the button opens system settings instead. */
  blocked: boolean;
  onAllow: () => void;
  onNotNow: () => void;
}

const POINTS = [
  { icon: 'camera-outline', text: 'Snap your plate and Nomzo reads each food' },
  { icon: 'barcode-outline', text: 'Scan a pack to log it in a second' },
  { icon: 'key-outline', text: 'Photos are read by Gemini with your own key' },
] as const;

/** First-time explanation shown before Android's own camera prompt. */
export const CapturePermission: React.FC<CapturePermissionProps> = ({
  blocked,
  onAllow,
  onNotNow,
}) => (
  <View style={styles.root} testID="capture-permission">
    <View style={styles.iconCircle}>
      <Ionicons name="camera" size={30} color={Colors.primaryDark} />
    </View>
    <Text style={styles.title} accessibilityRole="header">
      Log a meal with one photo
    </Text>
    <View style={styles.points}>
      {POINTS.map(p => (
        <View key={p.icon} style={styles.point}>
          <Ionicons name={p.icon} size={20} color={Colors.textSecondary} />
          <Text style={styles.pointText}>{p.text}</Text>
        </View>
      ))}
    </View>
    <PressableScale
      size="large"
      style={styles.primary}
      onPress={blocked ? () => void Linking.openSettings() : onAllow}
      accessibilityRole="button"
      accessibilityLabel={blocked ? 'Open settings to allow camera' : 'Allow camera'}
    >
      <Text style={styles.primaryText}>{blocked ? 'Open settings' : 'Allow camera'}</Text>
    </PressableScale>
    <PressableScale
      style={styles.secondary}
      onPress={onNotNow}
      accessibilityRole="button"
      accessibilityLabel="Not now"
    >
      <Text style={styles.secondaryText}>Not now</Text>
    </PressableScale>
  </View>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  title: {
    marginTop: 20,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 24,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  points: { marginTop: 20, alignSelf: 'stretch', gap: 14 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pointText: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textSecondary,
  },
  primary: {
    marginTop: 28,
    alignSelf: 'stretch',
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  primaryText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.onPrimary },
  secondary: {
    minHeight: 48,
    marginTop: 6,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
