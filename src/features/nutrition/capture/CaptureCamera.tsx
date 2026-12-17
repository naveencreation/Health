import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { CameraView, type BarcodeScanningResult } from 'expo-camera';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { Enter, MotionCurves, MotionDurations } from '@/theme/motion';
import { PressableScale } from '@/components/motion/PressableScale';
import { SegmentThumb } from '@/components/motion/SegmentThumb';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { haptics } from '@/utils/haptics';
import type { CaptureMode } from './types';

/** What a shutter press hands back; the same shape the image picker gives. */
export interface CapturedPhoto {
  uri: string;
  width?: number;
  height?: number;
  base64?: string | null;
}

interface CaptureCameraProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
  /** True only while this is the visible phase and the app is in the foreground. */
  active: boolean;
  /** Camera permission is granted. Otherwise a dark panel offers the gallery and Search. */
  cameraAllowed: boolean;
  /** False once Android will not show its permission prompt again; the button opens settings. */
  canAskAgain?: boolean;
  /** Camera permission is still being read: show nothing yet, not the camera-off state. */
  permissionPending?: boolean;
  onRequestPermission?: () => void;
  torchOn: boolean;
  onToggleTorch: () => void;
  /** A barcode was read; the lookup is running. */
  isLookingUp: boolean;
  /** Barcode frames are ignored while a lookup is running or a result is showing. */
  scanLocked: boolean;
  onBarcodeScanned: (result: BarcodeScanningResult) => void;
  onCaptured: (photo: CapturedPhoto) => void;
  onCaptureFailed: () => void;
  onGallery: () => void;
  /** The user's latest meal photo (a local uri), shown inside the round gallery button. */
  galleryThumbUri?: string;
  onSearch: () => void;
  onClose: () => void;
}

// Colours that only exist on the dark camera
const CAM = '#0B0F17';
const WHITE = '#FFFFFF';
const WHITE_14 = 'rgba(255,255,255,0.14)';
const WHITE_28 = 'rgba(255,255,255,0.28)';
const WHITE_90 = 'rgba(255,255,255,0.9)';
const GLASS = 52;
const TOP_SOLID = 28;
const TOP_FADE = 44;
const WHITE_75 = 'rgba(255,255,255,0.75)';
const WHITE_12 = 'rgba(255,255,255,0.12)';
const SCRIM_50 = 'rgba(15,23,42,0.5)';
const SEGMENT_WIDTH = 84;
const SWIPE_PX = 40;
const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr', 'code128', 'code39'] as const;

export const CaptureCamera: React.FC<CaptureCameraProps> = ({
  mode,
  onModeChange,
  active,
  cameraAllowed,
  canAskAgain = true,
  permissionPending = false,
  onRequestPermission,
  torchOn,
  onToggleTorch,
  isLookingUp,
  scanLocked,
  onBarcodeScanned,
  onCaptured,
  onCaptureFailed,
  onGallery,
  galleryThumbUri,
  onSearch,
  onClose,
}) => {
  const reduced = useReducedMotionPref();
  const camRef = useRef<CameraView>(null);
  const busyRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [mountFailed, setMountFailed] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [prevThumb, setPrevThumb] = useState(galleryThumbUri);
  if (prevThumb !== galleryThumbUri) {
    setPrevThumb(galleryThumbUri);
    setThumbFailed(false);
  }
  const isBarcode = mode === 'barcode';
  const showCamera = cameraAllowed && !mountFailed;

  // Leaving the viewfinder drops "ready"; coming back (retake) unfreezes the controls. Worked out
  // while rendering so there is no extra frame with stale state.
  const [prevActive, setPrevActive] = useState(active);
  if (prevActive !== active) {
    setPrevActive(active);
    if (active) setFrozen(false);
    else setReady(false);
  }
  useEffect(() => {
    if (!active) return;
    busyRef.current = false;
    camRef.current?.resumePreview?.().catch(() => {});
  }, [active]);

  // Shared values: camera fade, shutter disc, flash, scan line, search hand-off
  const feed = useSharedValue(0);
  const disc = useSharedValue(1);
  const flash = useSharedValue(0);
  const line = useSharedValue(0);
  const leave = useSharedValue(0);
  const hide = useSharedValue(0);

  useEffect(() => {
    feed.set(
      withTiming(ready ? 1 : 0, {
        duration: reduced ? 0 : MotionDurations.standard,
        easing: MotionCurves.easeOut,
      })
    );
  }, [ready, reduced, feed]);

  useEffect(() => {
    hide.set(
      withTiming(frozen ? 1 : 0, {
        duration: reduced ? 0 : MotionDurations.emphasized,
        easing: MotionCurves.easeIn,
      })
    );
  }, [frozen, reduced, hide]);

  useEffect(() => {
    if (!isBarcode || !ready || isLookingUp || reduced) {
      cancelAnimation(line);
      line.set(0.5);
      return;
    }
    line.set(
      withRepeat(
        withTiming(1, { duration: MotionDurations.scan, easing: MotionCurves.easeInOut }),
        -1,
        true
      )
    );
    return () => cancelAnimation(line);
  }, [isBarcode, ready, isLookingUp, reduced, line]);

  const feedStyle = useAnimatedStyle(() => ({ opacity: feed.value }));
  const discStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isBarcode ? 0 : disc.value }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: line.value * 112 }] }));
  const leaveStyle = useAnimatedStyle(() => ({
    opacity: 1 - leave.value,
    transform: [{ translateX: -leave.value * 80 }],
  }));
  const controlsStyle = useAnimatedStyle(() => ({
    opacity: 1 - hide.value,
    transform: [{ translateY: hide.value * 12 }],
  }));

  const handleShutter = useCallback(async () => {
    if (busyRef.current || isBarcode || !showCamera) return;
    busyRef.current = true;
    setFrozen(true);
    if (!reduced) {
      flash.set(
        withSequence(
          withTiming(0.55, { duration: 60, easing: MotionCurves.easeOut }),
          withTiming(0, { duration: 180, easing: MotionCurves.easeIn })
        )
      );
    }
    try {
      const photo = await camRef.current?.takePictureAsync({
        quality: 0.6,
        base64: Platform.OS === 'web',
      });
      if (!photo?.uri) throw new Error('no photo');
      // Freeze the last frame for the hand-off to the analysing view
      await camRef.current?.pausePreview?.().catch(() => {});
      onCaptured(photo);
    } catch {
      busyRef.current = false;
      setFrozen(false);
      onCaptureFailed();
    }
  }, [isBarcode, showCamera, reduced, flash, onCaptured, onCaptureFailed]);

  const handleSearch = useCallback(() => {
    if (reduced) {
      onSearch();
      return;
    }
    leave.set(withTiming(1, { duration: MotionDurations.micro, easing: MotionCurves.easeIn }));
    setTimeout(onSearch, MotionDurations.micro);
  }, [reduced, leave, onSearch]);

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -SWIPE_PX) onModeChange('barcode');
          else if (g.dx >= SWIPE_PX) onModeChange('photo');
        },
      }),
    [onModeChange]
  );

  const hint = !showCamera
    ? ''
    : isBarcode
      ? isLookingUp
        ? 'Looking it up'
        : 'Point at the barcode'
      : 'Fit the whole plate in the frame';

  return (
    <Animated.View style={[styles.root, leaveStyle]} testID="capture-camera">
      {showCamera ? (
        <Animated.View style={[StyleSheet.absoluteFill, feedStyle]} {...swipe.panHandlers}>
          <CameraView
            ref={camRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            active={active}
            enableTorch={torchOn && active}
            animateShutter={false}
            onCameraReady={() => setReady(true)}
            onMountError={() => setMountFailed(true)}
            barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
            onBarcodeScanned={isBarcode && active && !scanLocked ? onBarcodeScanned : undefined}
          />
        </Animated.View>
      ) : null}

      {ready && !isBarcode && showCamera ? (
        <Animated.View
          entering={reduced ? undefined : Enter.fade(MotionDurations.reveal)}
          style={styles.corners}
          pointerEvents="none"
        >
          {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
            <View key={c} style={[styles.corner, cornerStyles[c]]} />
          ))}
        </Animated.View>
      ) : null}

      {ready && isBarcode ? (
        <Animated.View
          entering={reduced ? undefined : Enter.fade(MotionDurations.standard)}
          style={styles.scanArea}
          pointerEvents="none"
        >
          <View style={[styles.scanBox, isLookingUp && styles.scanBoxHit]}>
            {!isLookingUp ? <Animated.View style={[styles.scanLine, lineStyle]} /> : null}
          </View>
        </Animated.View>
      ) : null}

      {/* Solid strip + fade in the sheet colour: the rounded corner is then drawn by the sheet's
          own background, not by the camera surface, whose clip is not anti-aliased on Android. */}
      <View style={styles.topCover} pointerEvents="none" testID="camera-top-cover">
        <View style={styles.topSolid} />
        <View style={styles.topFade}>
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id="camTop" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={CAM} stopOpacity={1} />
                <Stop offset="1" stopColor={CAM} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#camTop)" />
          </Svg>
        </View>
      </View>

      <View style={styles.topBar} pointerEvents="box-none">
        <PressableScale
          style={styles.roundBtn}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
        >
          <Ionicons name="close" size={22} color={WHITE} />
        </PressableScale>
        {showCamera ? (
          <PressableScale
            style={[styles.roundBtn, torchOn && styles.roundBtnLit]}
            onPress={onToggleTorch}
            accessibilityRole="button"
            accessibilityLabel={torchOn ? 'Turn flash off' : 'Turn flash on'}
            accessibilityState={{ selected: torchOn }}
          >
            <Ionicons
              name={torchOn ? 'flash' : 'flash-off'}
              size={20}
              color={torchOn ? Colors.textPrimary : WHITE}
            />
          </PressableScale>
        ) : null}
      </View>

      {showCamera ? (
        <Animated.View style={[styles.hintWrap, controlsStyle]} pointerEvents="none">
          <Text style={styles.hint}>{hint}</Text>
        </Animated.View>
      ) : permissionPending ? null : (
        <View style={styles.off} pointerEvents="box-none" testID="camera-off">
          <View style={styles.offCircle}>
            <Ionicons name="camera-outline" size={30} color={WHITE} />
          </View>
          <Text style={styles.offText}>Camera is off</Text>
          <PressableScale
            style={styles.offBtn}
            onPress={() =>
              canAskAgain && onRequestPermission
                ? onRequestPermission()
                : void Linking.openSettings()
            }
            accessibilityRole="button"
            accessibilityLabel="Turn on camera"
          >
            <Text style={styles.offBtnText}>Turn on camera</Text>
          </PressableScale>
        </View>
      )}

      <Animated.View
        style={[StyleSheet.absoluteFill, styles.whiteFlash, flashStyle]}
        pointerEvents="none"
      />

      <Animated.View
        style={[styles.controls, controlsStyle]}
        pointerEvents={frozen ? 'none' : 'box-none'}
      >
        <Svg
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="camShade" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0.55" stopColor={CAM} stopOpacity={0.94} />
              <Stop offset="1" stopColor={CAM} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#camShade)" />
        </Svg>

        {showCamera ? (
          <Animated.View
            style={styles.modesWrap}
            entering={reduced ? undefined : Enter.rise(MotionDurations.reveal, 120)}
          >
            <View style={styles.modes} accessibilityRole="tablist">
              <SegmentThumb
                index={isBarcode ? 1 : 0}
                count={2}
                inset={2}
                style={styles.modesThumb}
              />
              {(['photo', 'barcode'] as const).map(m => (
                <PressableScale
                  key={m}
                  style={styles.modeBtn}
                  onPress={() => {
                    if (m !== mode) {
                      void haptics.selection();
                      onModeChange(m);
                    }
                  }}
                  accessibilityRole="tab"
                  accessibilityLabel={m === 'photo' ? 'Photo mode' : 'Barcode mode'}
                  accessibilityState={{ selected: m === mode }}
                >
                  <Text style={[styles.modeText, m === mode && styles.modeTextActive]}>
                    {m === 'photo' ? 'Photo' : 'Barcode'}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </Animated.View>
        ) : null}

        <Animated.View
          style={styles.bar}
          entering={reduced ? undefined : Enter.rise(MotionDurations.reveal, 160)}
        >
          <PressableScale
            style={[styles.glassCircle, isBarcode && showCamera && styles.dim]}
            onPress={onGallery}
            disabled={isBarcode && showCamera}
            accessibilityRole="button"
            accessibilityLabel="Choose a photo from your gallery"
          >
            {galleryThumbUri && !thumbFailed ? (
              <Image
                source={{ uri: galleryThumbUri }}
                style={styles.thumbImage}
                contentFit="cover"
                onError={() => setThumbFailed(true)}
                accessible={false}
                testID="gallery-thumb"
              />
            ) : (
              <Ionicons name="images-outline" size={22} color={WHITE} />
            )}
          </PressableScale>

          {showCamera ? (
            <PressableScale
              size="large"
              style={[styles.shutter, isBarcode && styles.shutterDim]}
              onPressIn={() => {
                if (isBarcode) return;
                void haptics.impactMedium();
                disc.set(
                  withTiming(0.88, {
                    duration: MotionDurations.instant,
                    easing: MotionCurves.easeOut,
                  })
                );
              }}
              onPressOut={() => {
                disc.set(
                  withTiming(1, {
                    duration: MotionDurations.micro,
                    easing: MotionCurves.easeOut,
                  })
                );
              }}
              onPress={handleShutter}
              disabled={isBarcode}
              accessibilityRole="button"
              accessibilityLabel="Take photo"
            >
              <Animated.View style={[styles.disc, discStyle]} />
            </PressableScale>
          ) : (
            <View style={styles.shutterSpace} />
          )}

          <PressableScale
            style={styles.glassCircle}
            onPress={handleSearch}
            accessibilityRole="button"
            accessibilityLabel="Search foods instead"
          >
            <Ionicons name="search" size={22} color={WHITE} />
          </PressableScale>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const CORNER = 26;
const cornerStyles = StyleSheet.create({
  tl: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 10 },
});

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: CAM },
  // Between the hint pill (ends ~104) and the mode switch (starts 172 above the bottom)
  corners: { position: 'absolute', left: 36, right: 36, top: 122, bottom: 206 },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderWidth: 3,
    borderColor: WHITE,
  },
  scanArea: {
    position: 'absolute',
    left: 42,
    right: 42,
    top: 122,
    bottom: 200,
    justifyContent: 'center',
  },
  scanBox: {
    height: 130,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: WHITE,
  },
  scanBoxHit: { borderColor: Colors.accentLime },
  scanLine: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 10,
    height: 2,
    backgroundColor: Colors.accentLime,
  },
  topCover: { position: 'absolute', top: 0, left: 0, right: 0, height: TOP_SOLID + TOP_FADE },
  topSolid: { height: TOP_SOLID, backgroundColor: CAM },
  topFade: { height: TOP_FADE },
  topBar: {
    position: 'absolute',
    top: 22,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roundBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: SCRIM_50,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  roundBtnLit: { backgroundColor: Colors.accentLime },
  hintWrap: { position: 'absolute', top: 76, left: 0, right: 0, alignItems: 'center' },
  hint: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: WHITE,
    backgroundColor: SCRIM_50,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  off: {
    ...StyleSheet.absoluteFill,
    bottom: 190,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  offCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: WHITE_12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  offText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 16, color: WHITE },
  offBtn: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  offBtnText: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  shutterSpace: { width: 76, height: 76 },
  whiteFlash: { backgroundColor: WHITE },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 190 },
  modesWrap: { position: 'absolute', top: 18, left: 0, right: 0, alignItems: 'center' },
  modes: {
    flexDirection: 'row',
    backgroundColor: WHITE_12,
    borderRadius: 18,
    padding: 2,
    position: 'relative',
  },
  modesThumb: { backgroundColor: WHITE, borderRadius: 16 },
  modeBtn: { width: SEGMENT_WIDTH, height: 32, alignItems: 'center', justifyContent: 'center' },
  modeText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: WHITE_75 },
  modeTextActive: { color: Colors.textPrimary },
  bar: {
    position: 'absolute',
    bottom: 30,
    left: 26,
    right: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glassCircle: {
    width: GLASS,
    height: GLASS,
    borderRadius: GLASS / 2,
    backgroundColor: WHITE_14,
    borderWidth: 1,
    borderColor: WHITE_28,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 0,
  },
  dim: { opacity: 0.35 },
  thumbImage: {
    width: GLASS,
    height: GLASS,
    borderRadius: GLASS / 2,
    borderWidth: 2,
    borderColor: WHITE_90,
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  shutterDim: { opacity: 0.35 },
  disc: { width: 60, height: 60, borderRadius: 30, backgroundColor: WHITE },
});
