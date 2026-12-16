import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/motion';
import { Fonts } from '@/theme/typography';
import { Enter, MotionDurations } from '@/theme/motion';
import { ImmersiveBackdrop } from './ImmersiveBackdrop';
import { Immersive, immersiveLayout, immersiveText } from './immersiveStyles';
import type { CaptureErrorViewProps } from './types';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
type Kind = CaptureErrorViewProps['kind'];

const COPY: Record<Kind, { icon: Icon; title: string; message: string }> = {
  no_food: {
    icon: 'search-outline',
    title: "Couldn't spot any food",
    message: 'Try again with a clearer shot.',
  },
  no_key: {
    icon: 'key-outline',
    title: 'Connect Gemini to read photos',
    message: 'Add your own Gemini key once and Nomzo can read meals from photos.',
  },
  offline: {
    icon: 'cloud-offline-outline',
    title: "You're offline",
    message:
      'Reading a photo needs internet. Connect and try again, or search for the food instead.',
  },
  rate_limited: {
    icon: 'time-outline',
    title: 'Too many photos too quickly',
    message: 'Give it a minute, then try again.',
  },
  failed: {
    icon: 'alert-circle-outline',
    title: "Couldn't read that photo",
    message: 'Something went wrong on our side. Try again, or search for the food instead.',
  },
  barcode_not_found: {
    icon: 'barcode-outline',
    title: "Couldn't find that product",
    message: 'It is not in the food database yet. Try a photo of the meal, or search for it.',
  },
};

const TIPS: { icon: Icon; text: string }[] = [
  { icon: 'sunny-outline', text: 'Use good light' },
  { icon: 'resize-outline', text: 'Get the whole plate in the frame' },
  { icon: 'camera-outline', text: 'Hold the phone steady, straight above the plate' },
];

export function CaptureErrorView({
  photoUri,
  kind,
  message,
  onRetake,
  onSearch,
  onConnectKey,
  onClose,
}: CaptureErrorViewProps) {
  const insets = useSafeAreaInsets();
  const copy = COPY[kind];
  const noKey = kind === 'no_key';
  return (
    <View style={immersiveLayout.fill}>
      {photoUri ? <ImmersiveBackdrop photoUri={photoUri} /> : null}
      <View style={[styles.toolbar, { paddingTop: insets.top + 4 }]}>
        <PressableScale
          onPress={onClose}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={4}
        >
          <Ionicons name="chevron-down" size={24} color={Immersive.white} />
        </PressableScale>
      </View>
      <Animated.View entering={Enter.rise(MotionDurations.reveal)} style={styles.body}>
        <View style={styles.iconCircle}>
          <Ionicons name={copy.icon} size={28} color={Immersive.white} />
        </View>
        <Text style={[immersiveText.title, styles.title]} accessibilityRole="header">
          {copy.title}
        </Text>
        <Text style={styles.message}>{message ?? copy.message}</Text>
        {kind === 'no_food' ? (
          <View style={styles.tips}>
            {TIPS.map(t => (
              <View key={t.text} style={styles.tip}>
                <Ionicons name={t.icon} size={18} color={Immersive.white72} />
                <Text style={styles.tipText}>{t.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Animated.View>
      <View style={[styles.buttons, { paddingBottom: Math.max(insets.bottom, 12) + 10 }]}>
        <PressableScale
          onPress={noKey ? onConnectKey : onRetake}
          size="large"
          style={immersiveLayout.primaryPill}
          accessibilityRole="button"
          accessibilityLabel={noKey ? 'Connect Gemini key' : 'Retake'}
        >
          <Text style={immersiveText.pillText}>{noKey ? 'Connect Gemini key' : 'Retake'}</Text>
        </PressableScale>
        <PressableScale
          onPress={onSearch}
          size="large"
          style={immersiveLayout.glassPill}
          accessibilityRole="button"
          accessibilityLabel="Search instead"
        >
          <Text style={[immersiveText.pillText, styles.glassText]}>Search instead</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { paddingHorizontal: 22, height: undefined },
  iconBtn: {
    width: 48,
    height: 48,
    marginLeft: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, paddingHorizontal: 22, justifyContent: 'center' },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Immersive.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 22 },
  message: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
    color: Immersive.white72,
  },
  tips: { marginTop: 20, gap: 12 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipText: { fontFamily: Fonts.urbanist.medium, fontSize: 15, color: Immersive.white72 },
  buttons: { paddingHorizontal: 22, gap: 10 },
  glassText: { color: Immersive.white },
});
