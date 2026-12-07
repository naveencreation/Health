import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useBackHandler } from '@/navigation/OverlayContext';
import { useMotionPreference } from '@/hooks/useMotionPreference';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /**
   * Default true: children sit in a ScrollView. Pass false when the children manage their own
   * scrolling (a FlatList): the body then shrinks to the sheet's max height instead of nesting
   * two scrollers.
   */
  scrollable?: boolean;
  testID?: string;
}

const EXIT_MS = MotionDurations.emphasized;

export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  children,
  scrollable = true,
  testID,
}) => {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const reducedMotion = useMotionPreference();

  // The Modal stays mounted through the exit animation, then unmounts.
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const panelHeight = useSharedValue(screenHeight);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useBackHandler(visible, () => {
    onClose();
    return true;
  });

  useEffect(() => {
    if (exitTimer.current) {
      clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
    if (visible) {
      setMounted(true);
      progress.value = withTiming(1, {
        duration: reducedMotion ? MotionDurations.micro : MotionDurations.sheet,
        easing: MotionCurves.decelerate,
      });
      return;
    }
    progress.value = withTiming(0, {
      duration: reducedMotion ? MotionDurations.instant : EXIT_MS,
      easing: Easing.in(Easing.cubic),
    });
    exitTimer.current = setTimeout(
      () => {
        exitTimer.current = null;
        setMounted(false);
      },
      reducedMotion ? MotionDurations.instant : EXIT_MS
    );
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, [visible, reducedMotion, progress]);

  // Ignore closes while the exit animation plays, so a double tap cannot fire onClose twice
  const requestClose = useCallback(() => {
    if (visible) onClose();
  }, [visible, onClose]);

  const onPanelLayout = useCallback(
    (e: LayoutChangeEvent) => {
      panelHeight.value = e.nativeEvent.layout.height;
    },
    [panelHeight]
  );

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: progress.value }
      : { transform: [{ translateY: (1 - progress.value) * panelHeight.value }] }
  );

  return (
    <Modal
      visible={visible || mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
    >
      <View
        style={styles.root}
        testID={testID}
        pointerEvents={visible ? 'auto' : 'none'}
        accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      >
        <Animated.View style={[styles.backdrop, scrimStyle]} pointerEvents="none" />
        <Pressable
          style={styles.backdropHit}
          onPress={requestClose}
          accessibilityLabel="Close sheet"
          accessibilityRole="button"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboard}
          pointerEvents="box-none"
        >
          <Animated.View
            onLayout={onPanelLayout}
            style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 16) }, panelStyle]}
          >
            <View style={styles.handle} />
            {title ? (
              <View style={styles.head}>
                <Text style={styles.title} numberOfLines={1}>
                  {title}
                </Text>
                <Pressable
                  onPress={requestClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  style={({ pressed }) => [styles.closeHit, pressed && styles.pressed]}
                >
                  <View style={styles.closeCircle}>
                    <Ionicons name="close" size={18} color={Colors.textPrimary} />
                  </View>
                </Pressable>
              </View>
            ) : null}
            {scrollable ? (
              <ScrollView
                contentContainerStyle={styles.body}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            ) : (
              <View style={[styles.body, styles.bodyFixed]}>{children}</View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: Colors.overlayScrim,
  },
  backdropHit: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  keyboard: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  panel: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    maxHeight: '88%',
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderInset,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginRight: 8,
  },
  closeHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  bodyFixed: {
    flexShrink: 1,
    minHeight: 0,
  },
});
