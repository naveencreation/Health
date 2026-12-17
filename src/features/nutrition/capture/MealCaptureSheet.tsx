import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDailyLog } from '@/context';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/theme/colors';
import { Enter, Exit, MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { usePresence } from '@/components/motion/usePresence';
import { useBackHandler } from '@/navigation/OverlayContext';
import type { MealType } from '@/types';
import { AnalysingView } from './AnalysingView';
import { CaptureCamera } from './CaptureCamera';
import { CaptureErrorView } from './CaptureErrorView';
import { CapturePermission } from './CapturePermission';
import { ImmersiveBackdrop } from './ImmersiveBackdrop';
import { LoggedSheet } from './LoggedSheet';
import { MealResultView } from './MealResultView';
import { PortionPicker } from './PortionPicker';
import { latestMealPhotoUri } from './mealPhotoMath';
import { useMealCapture } from './useMealCapture';

export interface MealCaptureSheetProps {
  visible: boolean;
  onClose: () => void;
  initialMealType?: MealType;
  onOpenBYOKSetup: () => void;
  onOpenManualSearch?: (meal: MealType) => void;
}

// Colours that only exist on the dark camera sheet
const CAM = '#0B0F17';
const SCRIM = 'rgba(15,23,42,0.4)';
const GRABBER_DARK = 'rgba(255,255,255,0.45)';
const GRABBER_LIGHT = '#CBD5E1';
const LOGGED_BG = Colors.background;
const TOP_GAP = 12;
const COMPACT_RATIO = 0.7;
const DRAG_ZONE = 120;
const CLOSE_DRAG = 120;
const FLICK_VELOCITY = 1;
const UP_RESISTANCE = 0.25;

export const MealCaptureSheet: React.FC<MealCaptureSheetProps> = ({
  visible,
  onClose,
  initialMealType,
  onOpenBYOKSetup,
  onOpenManualSearch,
}) => {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const reduced = useReducedMotionPref();
  const { mounted } = usePresence(visible, MotionDurations.emphasized);
  const cap = useMealCapture({ visible, initialMealType, onClose });
  const { dailyLogs } = useDailyLog();
  const galleryThumbUri = useMemo(() => latestMealPhotoUri(dailyLogs), [dailyLogs]);
  const [loggedHeight, setLoggedHeight] = useState(0);
  const { permission, requestPermission } = cap.scanner;
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const granted = !!permission?.granted;
  const showPermission =
    cap.phase === 'camera' && !!permission && !granted && !cap.permissionDismissed;
  const cameraLive = visible && cap.phase === 'camera' && !showPermission && appActive;
  const isLogged = cap.phase === 'logged';
  const light = showPermission || isLogged;
  const expanded = cap.phase !== 'camera';
  const compactHeight = Math.round(screenHeight * COMPACT_RATIO);
  const fullHeight = screenHeight - (insets.top + TOP_GAP);

  // Open / close / drag, all on the UI thread
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  useEffect(() => {
    if (visible) dragY.set(0);
    progress.set(
      withTiming(visible ? 1 : 0, {
        duration: reduced ? 0 : visible ? MotionDurations.sheet : MotionDurations.emphasized,
        easing: visible ? MotionCurves.decelerate : MotionCurves.easeIn,
      })
    );
  }, [visible, reduced, progress, dragY]);

  // The sheet is always full height; while the camera shows it sits `offset` px lower, so 70 %
  // of the window is visible. The expand slides it up the moment the phase leaves the camera and
  // runs alongside the freeze and fade. No layout work per frame, only a transform.
  const offset = fullHeight - compactHeight;
  const expandY = useSharedValue(offset);
  const lastExpanded = useRef<boolean | null>(null);
  useEffect(() => {
    if (!visible) {
      lastExpanded.current = null;
      return;
    }
    // Logged: only the card shows, so the sheet sits lower by the height it does not need
    if (isLogged && loggedHeight <= 0) {
      lastExpanded.current = expanded;
      return;
    }
    const target = isLogged ? Math.max(0, fullHeight - loggedHeight) : expanded ? 0 : offset;
    const changed = lastExpanded.current !== null && lastExpanded.current !== expanded;
    lastExpanded.current = expanded;
    if (isLogged) {
      expandY.set(
        reduced
          ? target
          : withTiming(target, {
              duration: MotionDurations.sheet,
              easing: MotionCurves.decelerate,
            })
      );
      return;
    }
    if (!changed || reduced) {
      expandY.set(target);
      return;
    }
    expandY.set(
      expanded
        ? withTiming(target, { duration: MotionDurations.sheet, easing: MotionCurves.decelerate })
        : withTiming(target, { duration: MotionDurations.screen, easing: MotionCurves.easeInOut })
    );
  }, [visible, expanded, isLogged, loggedHeight, fullHeight, offset, reduced, expandY]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * screenHeight + expandY.value + dragY.value }],
  }));

  const dragPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          g.y0 < insets.top + TOP_GAP + expandY.get() + DRAG_ZONE &&
          g.dy > 8 &&
          g.dy > Math.abs(g.dx) * 1.5,
        onPanResponderMove: (_e, g) => dragY.set(g.dy < 0 ? g.dy * UP_RESISTANCE : g.dy),
        onPanResponderRelease: (_e, g) => {
          if (g.dy > CLOSE_DRAG || g.vy > FLICK_VELOCITY) {
            onClose();
          } else {
            dragY.set(
              withTiming(0, { duration: MotionDurations.standard, easing: MotionCurves.decelerate })
            );
          }
        },
        onPanResponderTerminate: () =>
          dragY.set(
            withTiming(0, { duration: MotionDurations.standard, easing: MotionCurves.decelerate })
          ),
      }),
    [insets.top, expandY, dragY, onClose]
  );

  const { portion, closePortion, retake, phase } = cap;
  const handleBack = useCallback((): boolean => {
    if (portion) closePortion();
    else if (phase === 'analysing' || phase === 'result' || phase === 'error') retake();
    else onClose();
    return true;
  }, [portion, closePortion, phase, retake, onClose]);
  useBackHandler(visible, handleBack);

  // Hand over to another overlay: this one closes, then the next one opens
  const hopTo = useCallback(
    (open?: () => void) => {
      if (!open) return;
      onClose();
      open();
    },
    [onClose]
  );
  const openSearch = onOpenManualSearch
    ? () => hopTo(() => onOpenManualSearch(cap.mealSlot))
    : undefined;
  const fadeIn = reduced ? undefined : Enter.fade(MotionDurations.standard);
  const fadeOut = reduced ? undefined : Exit.fade(MotionDurations.standard);

  const portionItem = cap.portion
    ? (cap.items.find(i => i.key === cap.portion?.key) ?? null)
    : null;
  const totals = cap.logged?.totals;

  // The permission view lives in the camera box, which is the visible part while compact
  const permissionView = showPermission ? (
    <Animated.View
      key="permission"
      style={StyleSheet.absoluteFill}
      entering={fadeIn}
      exiting={fadeOut}
    >
      <CapturePermission
        blocked={!permission?.canAskAgain}
        onAllow={() => void requestPermission()}
        onNotNow={cap.dismissPermission}
      />
    </Animated.View>
  ) : null;

  const renderPhase = () => {
    if (showPermission) return null;
    switch (cap.phase) {
      case 'analysing':
        return (
          <Animated.View
            key="analysing"
            style={StyleSheet.absoluteFill}
            entering={fadeIn}
            exiting={fadeOut}
          >
            <AnalysingView
              photoUri={cap.photoUri}
              title={cap.result?.name}
              steps={cap.steps}
              mealSlot={cap.mealSlot}
            />
          </Animated.View>
        );
      case 'result':
        if (!cap.result) return null;
        return (
          <Animated.View
            key="result"
            style={StyleSheet.absoluteFill}
            entering={fadeIn}
            exiting={fadeOut}
          >
            <MealResultView
              photoUri={cap.photoUri}
              result={cap.result}
              items={cap.items}
              mealSlot={cap.mealSlot}
              place={cap.place}
              cooking={cap.cooking}
              fromBarcode={cap.fromBarcode}
              dayImpact={cap.dayImpact}
              isSaving={cap.isSaving}
              onChangeMealSlot={cap.setMealSlot}
              onChangePlace={cap.changePlace}
              onChangeCooking={cap.changeCooking}
              onOpenPortion={cap.openPortion}
              onRemoveItem={cap.removeItem}
              onAddMissing={openSearch ?? onClose}
              onRetake={cap.retake}
              onLog={() => void cap.log()}
              onClose={onClose}
            />
            <PortionPicker
              visible={!!cap.portion && !!portionItem}
              item={portionItem}
              mealCaloriesBefore={cap.portion?.before ?? 0}
              onChange={cap.changeQty}
              onDone={cap.closePortion}
            />
          </Animated.View>
        );
      case 'error':
        return (
          <Animated.View
            key="error"
            style={StyleSheet.absoluteFill}
            entering={fadeIn}
            exiting={fadeOut}
          >
            <CaptureErrorView
              photoUri={cap.photoUri || undefined}
              kind={cap.errorKind}
              message={cap.errorMessage}
              onRetake={cap.retake}
              onSearch={() => (openSearch ? openSearch() : onClose())}
              onConnectKey={() => hopTo(onOpenBYOKSetup)}
              onClose={onClose}
            />
          </Animated.View>
        );
      case 'logged':
        if (!cap.logged || !totals) return null;
        return (
          <Animated.View
            key="logged"
            style={StyleSheet.absoluteFill}
            entering={fadeIn}
            exiting={fadeOut}
          >
            <LoggedSheet
              photoUri={cap.photoUri}
              title={cap.logged.title}
              mealSlot={cap.mealSlot}
              totals={totals}
              itemCount={cap.logged.itemCount}
              caloriesLeftAfter={cap.logged.caloriesLeftAfter}
              onDone={onClose}
              onUndo={cap.undo}
              onMeasure={setLoggedHeight}
            />
          </Animated.View>
        );
      default:
        return null;
    }
  };

  if (!mounted) return null;

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleBack}
    >
      <StatusBar style={expanded && !isLogged ? 'light' : 'dark'} />
      <View style={styles.root} {...dragPan.panHandlers}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={expanded && !isLogged ? undefined : onClose}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
          accessibilityElementsHidden={expanded && !isLogged}
          importantForAccessibility={expanded && !isLogged ? 'no-hide-descendants' : 'yes'}
          testID="capture-scrim"
        >
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}
            pointerEvents="none"
          />
        </Pressable>
        <Animated.View
          style={[
            styles.sheet,
            WEB_FRAME,
            { top: insets.top + TOP_GAP },
            isLogged && { backgroundColor: LOGGED_BG },
            sheetStyle,
          ]}
          testID="meal-capture-sheet"
        >
          <View style={[styles.cameraBox, { height: compactHeight }]} testID="capture-camera-box">
            <CaptureCamera
              mode={cap.mode}
              onModeChange={cap.changeMode}
              active={cameraLive}
              cameraAllowed={granted}
              canAskAgain={permission?.canAskAgain ?? true}
              permissionPending={!permission}
              onRequestPermission={() => void requestPermission()}
              torchOn={cap.scanner.isTorchOn}
              onToggleTorch={cap.scanner.toggleTorch}
              isLookingUp={cap.scanner.isLoading}
              scanLocked={cap.scanner.isScanningLocked}
              onBarcodeScanned={r => void cap.scanner.handleBarcodeScanned(r)}
              onCaptured={cap.handleCaptured}
              onCaptureFailed={() => cap.fail('failed')}
              onGallery={() => void cap.handleGallery()}
              galleryThumbUri={galleryThumbUri}
              onSearch={() => (openSearch ? openSearch() : onClose())}
              onClose={onClose}
            />
            {permissionView}
          </View>
          {cap.phase !== 'camera' && !isLogged ? (
            <View style={[StyleSheet.absoluteFill, styles.underlay]} testID="capture-underlay">
              {cap.photoUri ? <ImmersiveBackdrop photoUri={cap.photoUri} dim="content" /> : null}
            </View>
          ) : null}
          {renderPhase()}
          <View
            style={[styles.grabber, { backgroundColor: light ? GRABBER_LIGHT : GRABBER_DARK }]}
            pointerEvents="none"
          />
        </Animated.View>
      </View>
    </Modal>
  );
};

// On web the Modal portals to <body>, so keep the sheet inside the 480 px phone frame (App.tsx).
const WEB_FRAME =
  Platform.OS === 'web' ? ({ maxWidth: 480, marginHorizontal: 'auto' } as const) : null;

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: { backgroundColor: SCRIM },
  underlay: { backgroundColor: CAM },
  cameraBox: { position: 'absolute', top: 0, left: 0, right: 0 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CAM,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
  },
  grabber: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
  },
});
