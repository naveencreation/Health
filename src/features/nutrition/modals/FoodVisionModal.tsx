import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StyleSheet, View, Text, Modal, ScrollView, Alert, Switch, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { MealType, FoodItem } from '@/types';
import { useFoodData, useDailyLog, useAuth } from '@/context';
import { AIService, FoodVisionResult, AIError, AIErrorMapper } from '@/services/ai';
import { GeminiIcon } from '@/components/common/GeminiIcon';
import { Monitoring } from '@/services/monitoring';
import { mealPhotoService, prepareMealPhoto } from '@/services/storage/mealPhotoService';
import {
  ProfileButton,
  SettingsRow,
  SettingsSection,
  SheetHeader,
  SheetNotice,
} from '@/components/profile/ProfileUI';
import { useNutrition } from '../hooks/useNutrition';
import {
  CUSTOM_FOOD_ICON,
  PHOTO_PORTION_PRESETS,
  formatServingUnit,
  logDayLabel,
  photoPortionLabel,
  portionNutrition,
} from '../services';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { mealForHour, mealLabel, mealTarget } from '@/services/domain/meals';
import { capitalize } from '@/utils/format';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import {
  MacroSummary,
  MealBudgetBar,
  MealImpact,
  MealSwitcher,
  PresetChips,
  SectionLabel,
  foodUiStyles as ui,
} from '../components/FoodLogUI';

interface FoodVisionModalProps {
  visible: boolean;
  onClose: () => void;
  initialMealType?: MealType;
  onOpenBYOKSetup: () => void;
  onOpenManualSearch?: (meal: MealType) => void;
  onOpenBarcodeScanner?: (meal: MealType) => void;
}

const SWITCH_TRACK = { false: Colors.borderMedium, true: Colors.primary };
const TIPS = [
  'Fit the whole plate in the frame',
  'Shoot from above in good light',
  'One meal per photo',
];

const KEY_ERRORS = ['INVALID_KEY', 'EXPIRED_OR_REVOKED_KEY', 'NO_KEY_CONFIGURED', 'QUOTA_EXCEEDED'];
const PHOTO_ERRORS = ['INVALID_STRUCTURED_OUTPUT', 'INPUT_TOO_LARGE', 'INVALID_REQUEST'];

/** Photo with a slow scan line while Gemini reads it; static line under reduced motion. */
const ScanningPhoto: React.FC<{ uri: string; scanning: boolean; dimmed?: boolean }> = ({
  uri,
  scanning,
  dimmed,
}) => {
  const progress = useSharedValue(0);
  const [height, setHeight] = useState(0);
  const reducedMotion = useMotionPreference();

  useEffect(() => {
    if (!scanning) return;
    progress.value = reducedMotion
      ? 0.5
      : withRepeat(
          withTiming(1, { duration: MotionDurations.scan, easing: MotionCurves.easeInOut }),
          -1,
          true
        );
    return () => {
      cancelAnimation(progress);
    };
  }, [scanning, progress, reducedMotion]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value * Math.max(0, height - 2) }],
  }));

  return (
    <View style={styles.photoFrame} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        testID="analysis-photo"
      />
      {dimmed ? <View style={styles.photoDim} /> : null}
      {scanning ? <Animated.View style={[styles.scanLine, lineStyle]} /> : null}
    </View>
  );
};

/** "Added" check: scales in (0.6 to 1) and fires one success haptic when the screen appears. */
const AddedCheck: React.FC = () => {
  const reducedMotion = useMotionPreference();
  const scale = useSharedValue(reducedMotion ? 1 : 0.6);
  useEffect(() => {
    fireHaptic('success');
    if (!reducedMotion) {
      scale.value = withTiming(1, {
        duration: MotionDurations.ring,
        easing: MotionCurves.decelerate,
      });
    }
    // Once per mount: the check only exists while the "Added" screen is up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.checkCircle, style]} testID="food-vision-added-check">
      <Ionicons name="checkmark" size={34} color={Colors.onPrimary} />
    </Animated.View>
  );
};

const FoodVisionModalComponent: React.FC<FoodVisionModalProps> = ({
  visible,
  onClose,
  initialMealType,
  onOpenBYOKSetup,
  onOpenManualSearch,
  onOpenBarcodeScanner,
}) => {
  const reducedMotion = useMotionPreference();
  const insets = useSafeAreaInsets();
  const { addCustomFood } = useFoodData();
  const { selectedDate } = useDailyLog();
  const { currentUser } = useAuth();
  const { addMealItem, mealCalories, calorieBudget, caloriesBurned, caloriesConsumed } =
    useNutrition();

  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<FoodVisionResult | null>(null);
  const [analysisError, setAnalysisError] = useState<AIError | null>(null);

  const [mealSlot, setMealSlot] = useState<MealType>(
    () => initialMealType || mealForHour(new Date().getHours())
  );
  const [portionMultiplier, setPortionMultiplier] = useState(1);
  const [saveToCustom, setSaveToCustom] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggedSuccess, setIsLoggedSuccess] = useState(false);

  // Ignores a Gemini reply that lands after the user picked another photo or reset
  const requestIdRef = useRef(0);

  const resetFlow = useCallback(() => {
    requestIdRef.current += 1;
    setSelectedImageUri(null);
    setSelectedAsset(null);
    setIsAnalyzing(false);
    setAnalysisResult(null);
    setAnalysisError(null);
    setPortionMultiplier(1);
    setSaveToCustom(true);
    setIsSaving(false);
    setIsLoggedSuccess(false);
  }, []);

  // alreadyPrepared: a retry reuses the resized photo instead of re-encoding it again
  const processImage = useCallback(
    async (asset: ImagePicker.ImagePickerAsset, alreadyPrepared = false) => {
      const requestId = ++requestIdRef.current;
      setSelectedAsset(asset);
      setSelectedImageUri(asset.uri);
      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysisResult(null);

      try {
        const prepared =
          alreadyPrepared && asset.base64
            ? { uri: asset.uri, base64: asset.base64, mimeType: 'image/jpeg' as const }
            : await prepareMealPhoto(asset).catch(() => {
                throw AIErrorMapper.createError(
                  'INVALID_REQUEST',
                  'Image data could not be read from this photo. Please try another photo.'
                );
              });
        if (requestId !== requestIdRef.current) return;
        setSelectedAsset({ ...asset, ...prepared });
        setSelectedImageUri(prepared.uri);
        const result = await AIService.analyzeFoodImage(prepared.base64, prepared.mimeType);
        if (requestId !== requestIdRef.current) return;
        setAnalysisResult(result);
        Monitoring.logEvent('food_vision_success', {
          food_name: result.name,
          calories: result.calories,
        });
      } catch (err: any) {
        if (requestId !== requestIdRef.current) return;
        const mapped = AIErrorMapper.fromRawError(err);
        setAnalysisError(mapped);
        Monitoring.recordError(err, 'AIService.analyzeFoodImage failed', {
          errorType: mapped.type,
        });
      } finally {
        if (requestId === requestIdRef.current) setIsAnalyzing(false);
      }
    },
    []
  );

  const handleRetryAnalysis = useCallback(() => {
    if (selectedAsset) processImage(selectedAsset, true);
    else resetFlow();
  }, [selectedAsset, processImage, resetFlow]);

  const handleLaunchCamera = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera Access Required',
          'Nomzo needs camera permission to snap and analyze your meals.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.6,
        base64: Platform.OS === 'web',
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        processImage(result.assets[0]);
      }
    } catch (err: any) {
      setAnalysisError(AIErrorMapper.fromRawError(err));
    }
  }, [processImage]);

  const handleLaunchGallery = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Photo Access Required',
          'Nomzo needs library permission to select meal photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.6,
        base64: Platform.OS === 'web',
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        processImage(result.assets[0]);
      }
    } catch (err: any) {
      setAnalysisError(AIErrorMapper.fromRawError(err));
    }
  }, [processImage]);

  // A fresh opening starts clean. Worked out while rendering (not in an effect after paint), so the
  // first frame never shows the last "Added" screen, and its check never fires a second haptic.
  const [prevVisible, setPrevVisible] = useState(visible);
  if (prevVisible !== visible) {
    setPrevVisible(visible);
    if (visible) {
      setSelectedImageUri(null);
      setSelectedAsset(null);
      setIsAnalyzing(false);
      setAnalysisResult(null);
      setAnalysisError(null);
      setPortionMultiplier(1);
      setSaveToCustom(true);
      setIsSaving(false);
      setIsLoggedSuccess(false);
      setMealSlot(initialMealType || mealForHour(new Date().getHours()));
    }
  }

  useEffect(() => {
    if (!visible) return;
    // Drops any reply still in flight from the last session
    requestIdRef.current += 1;
    AIService.isKeyConfigured().then(setHasKey);
  }, [visible]);

  const handleConfirmAndLog = async () => {
    if (!analysisResult || isSaving) return;
    setIsSaving(true);

    const mealId = 'meal_' + Date.now();
    let finalPhotoUri = selectedImageUri || undefined;

    if (selectedAsset?.base64 || selectedImageUri) {
      try {
        finalPhotoUri = await mealPhotoService.saveMealPhotoLocally(
          mealId,
          selectedAsset?.base64 || selectedImageUri || ''
        );
      } catch {
        finalPhotoUri = selectedImageUri || undefined;
      }
    }

    if (currentUser?.id && !currentUser?.isGuest && selectedAsset?.base64) {
      mealPhotoService.uploadMealPhoto(currentUser.id, mealId, selectedAsset.base64).catch(() => {
        // The local photo stays in the document directory
      });
    }

    const food = {
      name: analysisResult.name,
      category: analysisResult.category,
      categoryLabel: analysisResult.categoryLabel,
      servingUnit: analysisResult.servingUnit,
      defaultServingSize: analysisResult.defaultServingSize,
      calories: analysisResult.calories,
      carbs: analysisResult.carbs,
      protein: analysisResult.protein,
      fat: analysisResult.fat,
      fiber: analysisResult.fiber,
      icon: CUSTOM_FOOD_ICON,
      imageUrl: finalPhotoUri,
    };
    const foodItemToLog: FoodItem = saveToCustom
      ? addCustomFood(food)
      : { ...food, id: mealId, isCustom: true };

    // Same id as the photo file, so deleting the meal also deletes its photo
    addMealItem(mealSlot, foodItemToLog, portionMultiplier, mealId);
    setIsSaving(false);
    setIsLoggedSuccess(true);
  };

  const openElsewhere = (open?: () => void) =>
    open
      ? () => {
          onClose();
          open();
        }
      : undefined;
  const openKeySetup = openElsewhere(onOpenBYOKSetup)!;
  const openSearch = openElsewhere(onOpenManualSearch && (() => onOpenManualSearch(mealSlot)));
  const openScanner = openElsewhere(onOpenBarcodeScanner && (() => onOpenBarcodeScanner(mealSlot)));

  const dayLabel = selectedDate ? logDayLabel(selectedDate) : '';
  const mealTitle = mealLabel(mealSlot);
  const footerPad = { paddingBottom: Math.max(16, insets.bottom + 8) };
  const allowance = allowanceKcal(calorieBudget, caloriesBurned);

  const header = (title: string, subtitle: string) => (
    <SheetHeader
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      closeLabel="Close snap and log"
    />
  );

  const renderNoKey = () => (
    <>
      {header('Snap and log', 'Log a meal from a photo')}
      <ScrollView style={styles.flex1} contentContainerStyle={styles.body}>
        <View style={[ui.card, styles.keyCard]}>
          <View style={styles.keyIcon}>
            <GeminiIcon size={28} />
          </View>
          <Text style={styles.keyTitle} accessibilityRole="header">
            Connect Gemini to use photos
          </Text>
          <Text style={[ui.body, styles.center]}>
            Nomzo uses your own free Google Gemini key to read meals. It takes about two minutes.
          </Text>
          <View style={styles.keyNote}>
            <Ionicons name="lock-closed-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.keyNoteText}>Your key stays on this device</Text>
          </View>
        </View>
        {openSearch || openScanner ? (
          <SettingsSection title="Or log another way">
            {openSearch ? (
              <SettingsRow
                icon="search"
                iconColor={Colors.primaryDark}
                iconBackground={Colors.primaryContainer}
                title="Search foods"
                subtitle="Everyday Indian dishes"
                onPress={openSearch}
                accessibilityLabel="Search foods manually"
              />
            ) : null}
            {openScanner ? (
              <SettingsRow
                icon="barcode-outline"
                iconColor={Colors.primaryDark}
                iconBackground={Colors.primaryContainer}
                title="Scan a barcode"
                subtitle="For packaged food"
                onPress={openScanner}
                accessibilityLabel="Scan food barcode"
              />
            ) : null}
          </SettingsSection>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, footerPad]}>
        <ProfileButton label="Connect Gemini key" variant="primary" onPress={openKeySetup} />
      </View>
    </>
  );

  const renderPicker = () => (
    <>
      {header('Snap and log', dayLabel || 'Log a meal from a photo')}
      <ScrollView style={styles.flex1} contentContainerStyle={styles.body}>
        <View>
          <SectionLabel title="Logging to" />
          <MealSwitcher value={mealSlot} onChange={setMealSlot} showIcons={false} />
        </View>
        <View style={styles.pickRow}>
          <PressableScale
            size="large"
            style={[styles.pickCard, styles.pickCardPrimary]}
            onPress={handleLaunchCamera}
            accessibilityRole="button"
            accessibilityLabel="Take a photo with camera"
          >
            <Ionicons name="camera" size={26} color={Colors.onPrimary} />
            <Text style={[styles.pickTitle, styles.onPrimary]}>Take photo</Text>
            <Text style={[styles.pickSub, styles.onPrimarySoft]}>Use the camera</Text>
          </PressableScale>
          <PressableScale
            size="large"
            style={styles.pickCard}
            onPress={handleLaunchGallery}
            accessibilityRole="button"
            accessibilityLabel="Choose photo already taken from library"
          >
            <Ionicons name="images-outline" size={26} color={Colors.textPrimary} />
            <Text style={styles.pickTitle}>From gallery</Text>
            <Text style={styles.pickSub}>A photo you took</Text>
          </PressableScale>
        </View>

        {analysisError ? (
          <SheetNotice kind="error" text={analysisError.userMessage || analysisError.message} />
        ) : null}

        <SettingsSection title="For the best estimate">
          {TIPS.map(tip => (
            <View key={tip} style={styles.tipRow}>
              <Ionicons name="checkmark" size={18} color={Colors.primary} />
              <Text style={ui.rowTitle}>{tip}</Text>
            </View>
          ))}
        </SettingsSection>

        <Text style={[ui.body, styles.privacy]}>
          Photos go to Google Gemini with your key for analysis. The photo is kept with the meal in
          your log.
        </Text>
      </ScrollView>
    </>
  );

  const renderAnalysing = (uri: string) => (
    <>
      {header('Snap and log', `${mealTitle} · ${dayLabel}`)}
      <ScrollView style={styles.flex1} contentContainerStyle={styles.body}>
        <ScanningPhoto uri={uri} scanning />
        <View style={styles.centerBlock} accessibilityLiveRegion="polite">
          <Text style={styles.stateTitle}>Nomzo is reading your plate…</Text>
          <Text style={[ui.body, styles.center]}>Finding the dishes, then estimating portions</Text>
        </View>
      </ScrollView>
      <View style={[styles.footer, footerPad]}>
        <ProfileButton label="Use a different photo" onPress={resetFlow} />
      </View>
    </>
  );

  const renderError = (uri: string, error: AIError) => {
    const isKey = KEY_ERRORS.includes(error.type);
    const isPhoto = PHOTO_ERRORS.includes(error.type);
    const primaryIsNewPhoto = !isKey && (isPhoto || !selectedAsset);
    const primaryLabel = isKey
      ? 'Update Gemini key'
      : primaryIsNewPhoto
        ? 'Use a different photo'
        : 'Try again';
    const showNewPhotoSecondary = !openSearch && !primaryIsNewPhoto;
    const text = [error.userTitle, error.userMessage || 'Something went wrong reading this photo.']
      .filter(Boolean)
      .join('. ');
    return (
      <>
        {header('Snap and log', `${mealTitle} · ${dayLabel}`)}
        <ScrollView style={styles.flex1} contentContainerStyle={styles.body}>
          <ScanningPhoto uri={uri} scanning={false} dimmed />
          <SheetNotice kind="error" text={text} />
        </ScrollView>
        <View style={[styles.footer, footerPad]}>
          <ProfileButton
            label={primaryLabel}
            variant="primary"
            onPress={isKey ? openKeySetup : primaryIsNewPhoto ? resetFlow : handleRetryAnalysis}
          />
          {openSearch ? (
            <ProfileButton label="Search foods instead" onPress={openSearch} />
          ) : showNewPhotoSecondary ? (
            <ProfileButton label="Use a different photo" onPress={resetFlow} />
          ) : null}
        </View>
      </>
    );
  };

  const renderReview = (uri: string, result: FoodVisionResult) => {
    const scaled = portionNutrition(result, portionMultiplier);
    const kcal = scaled.calories;
    const lowConfidence = result.confidence === 'low';
    return (
      <>
        {header('Review meal', 'Check it before you log')}
        <ScrollView style={styles.flex1} contentContainerStyle={styles.body}>
          <View style={styles.reviewHero}>
            <Image source={{ uri }} style={styles.reviewThumb} contentFit="cover" />
            <View style={styles.flex1}>
              <Text style={ui.title} numberOfLines={2} accessibilityRole="header">
                {result.name}
              </Text>
              <View style={[styles.pill, lowConfidence && styles.pillLow]}>
                <Text style={[styles.pillText, lowConfidence && styles.pillTextLow]}>
                  {formatServingUnit(result.servingUnit)}
                  {result.confidence ? ` · ${capitalize(result.confidence)} confidence` : ''}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.gap8}>
            <MacroSummary
              calories={kcal}
              protein={scaled.protein}
              carbs={scaled.carbs}
              fat={scaled.fat}
            />
            {result.notes ? <Text style={[ui.body, styles.note]}>{result.notes}</Text> : null}
          </View>

          <View>
            <SectionLabel title="Portion" />
            <PresetChips
              value={portionMultiplier}
              presets={[...PHOTO_PORTION_PRESETS]}
              onChange={setPortionMultiplier}
              format={photoPortionLabel}
            />
          </View>

          <View>
            <SectionLabel title="Meal" />
            <MealSwitcher value={mealSlot} onChange={setMealSlot} showIcons={false} />
          </View>

          <SettingsSection>
            <SettingsRow
              title="Save to My foods"
              subtitle="Find it in search next time"
              accessibilityLabel="Save to My foods"
              trailing={
                <Switch
                  value={saveToCustom}
                  onValueChange={setSaveToCustom}
                  trackColor={SWITCH_TRACK}
                  thumbColor={Colors.card}
                  ios_backgroundColor={Colors.borderMedium}
                  accessibilityLabel="Save to My foods"
                />
              }
            />
          </SettingsSection>
        </ScrollView>
        <View style={[styles.footer, footerPad]}>
          <MealImpact
            logged={mealCalories[mealSlot] || 0}
            adding={kcal}
            target={mealTarget(allowance, mealSlot)}
          />
          <ProfileButton
            label={`Add to ${mealTitle} · ${kcal} kcal`}
            variant="primary"
            onPress={handleConfirmAndLog}
            loading={isSaving}
            accessibilityLabel={`Add to ${mealTitle}, ${kcal} calories`}
          />
        </View>
      </>
    );
  };

  const renderLogged = (result: FoodVisionResult) => {
    const scaled = portionNutrition(result, portionMultiplier);
    const kcal = scaled.calories;
    const protein = Math.round(scaled.protein);
    const left = Math.round(allowance - caloriesConsumed);
    return (
      <>
        <ScrollView style={styles.flex1} contentContainerStyle={[styles.body, styles.loggedBody]}>
          <View style={styles.centerBlock} accessibilityLiveRegion="polite">
            <AddedCheck />
            <Text style={styles.stateTitle} accessibilityRole="header">
              Added to {mealTitle}
            </Text>
            <Text style={[ui.body, styles.center]}>
              {result.name} · {kcal} kcal · {protein} g protein
            </Text>
          </View>
          <View style={[ui.card, styles.todayCard]}>
            <View style={styles.todayRow}>
              <Text style={ui.rowTitle}>Today</Text>
              <Text style={ui.rowSubtitle}>
                <Text style={styles.strong}>{Math.round(caloriesConsumed).toLocaleString()}</Text>{' '}
                of {Math.round(allowance).toLocaleString()} kcal
              </Text>
            </View>
            <MealBudgetBar logged={caloriesConsumed} target={allowance} />
            <Text style={[ui.rowSubtitle, left < 0 && styles.overText]}>
              {left >= 0
                ? `${left.toLocaleString()} kcal left for today`
                : `${(-left).toLocaleString()} kcal over for today`}
            </Text>
          </View>
        </ScrollView>
        <View style={[styles.footer, footerPad]}>
          <ProfileButton label="Done" variant="primary" onPress={onClose} />
          <ProfileButton label="Snap another" onPress={resetFlow} />
        </View>
      </>
    );
  };

  const renderStep = () => {
    // Until the key check lands, a neutral view: no picker flash before the no-key screen
    if (hasKey === null) return <View style={styles.flex1} />;
    if (hasKey === false) return renderNoKey();
    if (isLoggedSuccess && analysisResult) return renderLogged(analysisResult);
    if (!selectedImageUri) return renderPicker();
    if (isAnalyzing) return renderAnalysing(selectedImageUri);
    if (analysisError) return renderError(selectedImageUri, analysisError);
    if (analysisResult) return renderReview(selectedImageUri, analysisResult);
    return renderPicker();
  };

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar style="dark" />
      <SafeAreaView style={styles.root} edges={['top']}>
        {renderStep()}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  gap8: { gap: 8 },
  strong: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  overText: { color: Colors.warningDark },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 24 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    backgroundColor: Colors.background,
  },
  centerBlock: { alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  stateTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 20,
    color: Colors.textPrimary,
    textAlign: 'center',
  },

  keyCard: { alignItems: 'center', padding: 20, gap: 8 },
  keyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  keyTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  keyNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  keyNoteText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },

  pickRow: { flexDirection: 'row', gap: 12 },
  pickCard: {
    flex: 1,
    minHeight: 132,
    padding: 16,
    justifyContent: 'flex-end',
    gap: 2,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
  },
  pickCardPrimary: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pickTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginTop: 14,
  },
  pickSub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  onPrimary: { color: Colors.onPrimary },
  onPrimarySoft: { color: Colors.primaryLight },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  privacy: { marginHorizontal: 4 },

  photoFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainer,
  },
  photoDim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.overlayScrim,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
    backgroundColor: Colors.primaryMuted,
  },

  reviewHero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  reviewThumb: { width: 84, height: 84, borderRadius: 10, borderCurve: 'continuous' },
  pill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: Colors.surfaceContainer,
  },
  pillLow: { backgroundColor: Colors.warningLight },
  pillText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textSecondary },
  pillTextLow: { color: Colors.warningDark },
  note: { marginHorizontal: 4 },

  loggedBody: { paddingTop: 48 },
  checkCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  todayCard: { padding: 16, gap: 10 },
  todayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
});

export const FoodVisionModal = React.memo(FoodVisionModalComponent);
