import React, { useCallback, useEffect, useState } from 'react';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { DEFAULT_MEAL } from '@/services/domain/meals';
import { View, Text, StyleSheet, Modal, Pressable, ActivityIndicator, Linking } from 'react-native';
import { CameraView } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Enter, Exit, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { Fonts } from '@/theme/typography';
import { MealType } from '@/types';
import { NormalizedFoodItem, normalizedFoodToFoodItem } from '../services/barcodeTypes';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useNutrition } from '../hooks/useNutrition';
import { ProfileButton, SheetHeader } from '@/components/profile/ProfileUI';
import { ScannedProductCard } from '../components/ScannedProductCard';
import { haptics } from '@/utils/haptics';
import { emitBarcodeAdded } from '../services/barcodeAddEvents';

interface BarcodeScannerModalProps {
  visible: boolean;
  /** Leaves the scan flow for good (after adding a food, or going on to another screen). */
  onClose: () => void;
  /** The X / back: return to where the scanner was opened (Log food). Falls back to onClose. */
  onBack?: () => void;
  initialMealType?: MealType;
  onEnterManually?: (barcode: string) => void;
  onOpenManualSearch?: () => void;
}

const FRAME_W = 280;
const FRAME_H = 180;

export function BarcodeScannerModal({
  visible,
  onClose,
  onBack,
  initialMealType = DEFAULT_MEAL,
  onEnterManually,
  onOpenManualSearch,
}: BarcodeScannerModalProps) {
  const insets = useSafeAreaInsets();
  const { addMealItem, mealCalories, calorieBudget, caloriesBurned } = useNutrition();

  const {
    permission,
    requestPermission,
    isScanningLocked,
    isLoading,
    scannedProduct,
    scanError,
    scannedCode,
    isTorchOn,
    toggleTorch,
    handleBarcodeScanned,
    scanAgain,
    reset,
  } = useBarcodeScanner();

  useEffect(() => {
    if (visible) scanAgain();
    else reset();
  }, [visible, scanAgain, reset]);

  const reducedMotion = useReducedMotionPref();
  // The camera starts after the modal has finished sliding in, so its start-up is not shared with
  // the slide. Worked out while rendering, so each opening begins without it.
  const [prevVisible, setPrevVisible] = useState(visible);
  const [cameraReady, setCameraReady] = useState(false);
  if (prevVisible !== visible) {
    setPrevVisible(visible);
    if (visible) setCameraReady(false);
  }
  const handleShown = useCallback(() => setCameraReady(true), []);
  useEffect(() => {
    if (!visible || cameraReady) return;
    // Backstop when the platform never reports onShow
    const t = setTimeout(() => setCameraReady(true), MotionDurations.sheet + 120);
    return () => clearTimeout(t);
  }, [visible, cameraReady]);

  const handleClose = () => {
    haptics.selection();
    reset();
    onClose();
  };

  // The user's own dismissal goes back one step instead of closing the whole Log food flow
  const handleBack = () => {
    haptics.selection();
    reset();
    (onBack ?? onClose)();
  };

  const handleAddMeal = (mealType: MealType, product: NormalizedFoodItem, multiplier: number) => {
    // One serving per quantity unit; the converter scales per-100 g values
    const foodItem = normalizedFoodToFoodItem(product);
    const added = addMealItem(mealType, foodItem, multiplier);
    handleClose();
    if (added) emitBarcodeAdded(added);
  };

  const handleManualEntry = (code: string) => {
    handleClose();
    onEnterManually?.(code);
  };

  const handleManualSearch = onOpenManualSearch
    ? () => {
        handleClose();
        onOpenManualSearch();
      }
    : undefined;

  const isSheetOpen = !!scannedProduct || !!scanError;
  // Denied for good: the OS won't show the prompt again, only Settings can grant it
  const blocked = permission?.status === 'denied' && permission.canAskAgain === false;

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={handleBack}
      onShow={handleShown}
      statusBarTranslucent={true}
    >
      <StatusBar
        style={(permission == null || permission.granted) && !isSheetOpen ? 'light' : 'dark'}
      />
      {permission == null ? (
        // The permission is not known yet: stay dark (no light "access needed" flash before the camera)
        <View style={styles.dark} />
      ) : !permission.granted ? (
        <SafeAreaView style={styles.light} edges={['top']}>
          <SheetHeader
            title="Scan packaged food"
            subtitle="Barcodes on packs and labels"
            onClose={handleBack}
            closeLabel="Close camera"
          />
          <View style={styles.permissionBody}>
            <View style={styles.permissionIcon}>
              <Ionicons name="barcode-outline" size={34} color={Colors.primaryDark} />
            </View>
            <Text style={styles.permissionTitle} accessibilityRole="header">
              Camera access needed
            </Text>
            <Text style={styles.permissionText}>
              {blocked
                ? 'Camera access is off for Nomzo. Turn it on in Settings to scan barcodes.'
                : 'Nomzo uses the camera only while this screen is open, to read barcodes.'}
            </Text>
          </View>
          <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
            <ProfileButton
              label={blocked ? 'Open settings' : 'Allow camera'}
              variant="primary"
              onPress={() => {
                haptics.selection();
                if (blocked) Linking.openSettings().catch(() => {});
                else requestPermission();
              }}
              accessibilityLabel={blocked ? 'Open settings' : 'Grant camera permission'}
            />
            {handleManualSearch ? (
              <ProfileButton label="Search foods instead" onPress={handleManualSearch} />
            ) : null}
          </View>
        </SafeAreaView>
      ) : (
        <View style={styles.dark}>
          {cameraReady ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={isTorchOn}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr', 'code128', 'code39'],
              }}
              onBarcodeScanned={isScanningLocked || isSheetOpen ? undefined : handleBarcodeScanned}
            />
          ) : null}

          {!isSheetOpen ? (
            <Animated.View
              style={StyleSheet.absoluteFill}
              pointerEvents="box-none"
              entering={reducedMotion ? undefined : Enter.fade(MotionDurations.standard)}
              exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.standard)}
            >
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <View style={styles.mask} />
                <View style={styles.cutoutRow}>
                  <View style={styles.mask} />
                  <View style={styles.frame}>
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                  </View>
                  <View style={styles.mask} />
                </View>
                <View style={[styles.mask, styles.maskBottom]}>
                  <View style={styles.pill} accessibilityLiveRegion="polite">
                    {isLoading ? (
                      <>
                        <ActivityIndicator size="small" color={Colors.textInverse} />
                        <Text style={styles.pillText}>
                          {`Looking up ${scannedCode ?? 'food'}…`}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.pillText}>Hold steady. It scans on its own.</Text>
                    )}
                  </View>
                </View>
              </View>

              <View style={[styles.topBar, { top: insets.top + 10 }]}>
                <Pressable
                  style={({ pressed }) => [styles.glassBtn, pressed && styles.pressed]}
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel="Close scanner"
                >
                  <Ionicons name="close" size={22} color={Colors.textInverse} />
                </Pressable>
                <View style={styles.topTitle}>
                  <Text style={styles.topTitleText} accessibilityRole="header">
                    Scan barcode
                  </Text>
                  <Text style={styles.topSubText}>
                    Adding to {initialMealType.charAt(0).toUpperCase() + initialMealType.slice(1)}
                  </Text>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.glassBtn,
                    isTorchOn && styles.glassBtnOn,
                    pressed && styles.pressed,
                  ]}
                  onPress={toggleTorch}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isTorchOn }}
                  accessibilityLabel={isTorchOn ? 'Turn torch off' : 'Turn torch on'}
                >
                  <Ionicons
                    name={isTorchOn ? 'flash' : 'flash-outline'}
                    size={20}
                    color={isTorchOn ? Colors.warningDark : Colors.textInverse}
                  />
                </Pressable>
              </View>
            </Animated.View>
          ) : (
            <Animated.View
              style={styles.sheet}
              entering={reducedMotion ? undefined : Enter.rise(MotionDurations.sheet)}
              exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.micro)}
            >
              <ScannedProductCard
                product={scannedProduct}
                error={scanError}
                scannedCode={scannedCode}
                initialMealType={initialMealType}
                onAddMeal={handleAddMeal}
                onScanAgain={scanAgain}
                onEnterManually={handleManualEntry}
                onClose={handleBack}
                mealCalories={mealCalories}
                allowance={mealCalories ? allowanceKcal(calorieBudget, caloriesBurned) : undefined}
              />
            </Animated.View>
          )}
        </View>
      )}
    </Modal>
  );
}

const MASK = 'rgba(15, 23, 42, 0.62)';

const styles = StyleSheet.create({
  light: { flex: 1, backgroundColor: Colors.background },
  dark: { flex: 1, backgroundColor: Colors.inverseSurface },
  pressed: { opacity: 0.85 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    backgroundColor: Colors.background,
  },

  permissionBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 8,
  },
  permissionIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  permissionTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  permissionText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  mask: { flex: 1, backgroundColor: MASK },
  maskBottom: { alignItems: 'center', paddingTop: 24 },
  cutoutRow: { flexDirection: 'row', height: FRAME_H },
  frame: { width: FRAME_W, height: FRAME_H },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: Colors.textInverse },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.overlayDark,
  },
  pillText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textInverse },

  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  glassBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.overlayDark,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  glassBtnOn: { backgroundColor: Colors.warningLight, borderColor: Colors.warningLight },
  topTitle: { flex: 1, alignItems: 'center' },
  topTitleText: { fontFamily: Fonts.urbanist.bold, fontSize: 17, color: Colors.textInverse },
  topSubText: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.borderMedium },

  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.background,
  },
});
