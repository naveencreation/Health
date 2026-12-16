import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '@/context';
import { AIService, AIErrorMapper } from '@/services/ai';
import type {
  MealPhotoCooking,
  MealPhotoPlace,
  MealPhotoResult,
} from '@/services/ai/types/ai.types';
import { mealPhotoService, prepareMealPhoto } from '@/services/storage/mealPhotoService';
import { allowanceKcal } from '@/services/domain/nutritionMath';
import { mealForHour } from '@/services/domain/meals';
import { haptics } from '@/utils/haptics';
import { MotionDurations } from '@/theme/motion';
import type { MealType } from '@/types';
import { useNutrition } from '../hooks/useNutrition';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { barcodeFailureMessage } from '../services/barcodeTypes';
import { productToMealPhotoResult } from './barcodeToResult';
import { resultItemToFoodItem, resultTotals, toResultItems } from './mealPhotoMath';
import type { CapturedPhoto } from './CaptureCamera';
import type {
  AnalysisStep,
  AnalysisStepState,
  CaptureErrorViewProps,
  CaptureMode,
  CapturePhase,
  DayImpact,
  MealTotals,
  ResultItem,
} from './types';

type ErrorKind = CaptureErrorViewProps['kind'];

const NO_STEPS: Record<AnalysisStep, AnalysisStepState> = {
  photo: 'waiting',
  foods: 'waiting',
  numbers: 'waiting',
};

/** AI failure type to the error screen the user sees. */
export function errorKindFor(type: string): ErrorKind {
  switch (type) {
    case 'NO_FOOD_DETECTED':
      return 'no_food';
    case 'NO_KEY_CONFIGURED':
    case 'INVALID_KEY':
    case 'EXPIRED_OR_REVOKED_KEY':
      return 'no_key';
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
      return 'offline';
    case 'RATE_LIMIT':
    case 'QUOTA_EXCEEDED':
    case 'DAILY_LIMIT_REACHED':
      return 'rate_limited';
    default:
      return 'failed';
  }
}

interface LoggedInfo {
  ids: string[];
  title: string;
  totals: MealTotals;
  itemCount: number;
  caloriesLeftAfter: number;
}

interface Options {
  visible: boolean;
  initialMealType?: MealType;
  onClose: () => void;
}

interface Prepared {
  uri: string;
  base64: string;
  mimeType: 'image/jpeg';
}

/** State machine of the capture sheet: phases, analysis, barcode lookups and logging. */
export function useMealCapture({ visible, initialMealType, onClose }: Options) {
  const { currentUser } = useAuth();
  const nutrition = useNutrition();
  const scanner = useBarcodeScanner();
  const { scanError, scannedProduct, scanAgain, reset: resetScanner } = scanner;

  const [phase, setPhase] = useState<CapturePhase>('camera');
  const [mode, setMode] = useState<CaptureMode>('photo');
  const [mealSlot, setMealSlot] = useState<MealType>(
    () => initialMealType || mealForHour(new Date().getHours())
  );
  const [place, setPlace] = useState<MealPhotoPlace | undefined>();
  const [cooking, setCooking] = useState<MealPhotoCooking>('auto');
  const [photoUri, setPhotoUri] = useState('');
  const [steps, setSteps] = useState(NO_STEPS);
  const [result, setResult] = useState<MealPhotoResult | null>(null);
  const [items, setItems] = useState<ResultItem[]>([]);
  const [fromBarcode, setFromBarcode] = useState(false);
  const [errorKind, setErrorKind] = useState<ErrorKind>('failed');
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [portion, setPortion] = useState<{ key: string; before: number } | null>(null);
  const [permissionDismissed, setPermissionDismissed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [logged, setLogged] = useState<LoggedInfo | null>(null);
  const [productImage, setProductImage] = useState<string | undefined>();

  // Ignores a reply that lands after a retake, a close or a newer shot
  const requestIdRef = useRef(0);
  const preparedRef = useRef<Prepared | null>(null);

  const resetAll = useCallback(() => {
    setPhase('camera');
    setMode('photo');
    setPlace(undefined);
    setCooking('auto');
    setPhotoUri('');
    setSteps(NO_STEPS);
    setResult(null);
    setItems([]);
    setFromBarcode(false);
    setErrorKind('failed');
    setErrorMessage(undefined);
    setPortion(null);
    setPermissionDismissed(false);
    setIsSaving(false);
    setLogged(null);
  }, []);

  // A fresh opening starts clean, worked out while rendering so the first frame is never stale
  const [prevVisible, setPrevVisible] = useState(visible);
  if (prevVisible !== visible) {
    setPrevVisible(visible);
    if (visible) {
      resetAll();
      setMealSlot(initialMealType || mealForHour(new Date().getHours()));
    }
  }

  useEffect(() => {
    requestIdRef.current += 1;
    preparedRef.current = null;
    resetScanner();
    if (visible) void haptics.impactLight();
    // Only the open/close edge matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const fail = useCallback((kind: ErrorKind, message?: string) => {
    setErrorKind(kind);
    setErrorMessage(message);
    setPhase('error');
  }, []);

  const runAnalysis = useCallback(
    async (
      asset: CapturedPhoto | null,
      ctx: { mealSlot: MealType; place?: MealPhotoPlace; cooking: MealPhotoCooking }
    ) => {
      const requestId = ++requestIdRef.current;
      const stale = () => requestId !== requestIdRef.current;
      setPhase('analysing');
      setResult(null);
      setFromBarcode(false);
      setPortion(null);
      setErrorMessage(undefined);
      try {
        let prepared = preparedRef.current;
        if (!prepared && asset) {
          setPhotoUri(asset.uri);
          setSteps({ photo: 'active', foods: 'waiting', numbers: 'waiting' });
          prepared = await prepareMealPhoto(asset).catch(() => {
            throw AIErrorMapper.createError(
              'INVALID_REQUEST',
              'Image data could not be read from this photo. Please try another photo.'
            );
          });
          if (stale()) return;
          preparedRef.current = prepared;
        }
        if (!prepared) return;
        setPhotoUri(prepared.uri);
        setSteps({ photo: 'done', foods: 'active', numbers: 'waiting' });

        if (!(await AIService.isKeyConfigured())) {
          if (stale()) return;
          fail('no_key');
          return;
        }
        const reply = await AIService.analyzeMealPhoto(prepared.base64, prepared.mimeType, {
          mealSlot: ctx.mealSlot,
          place: ctx.place,
          cooking: ctx.cooking,
        });
        if (stale()) return;
        setSteps({ photo: 'done', foods: 'done', numbers: 'done' });
        setResult(reply);
        setItems(toResultItems(reply));
        // Lets the last step show its tick before the result takes over
        await new Promise(resolve => setTimeout(resolve, MotionDurations.micro));
        if (stale()) return;
        setPhase('result');
      } catch (err) {
        if (stale()) return;
        const mapped = AIErrorMapper.fromRawError(err);
        fail(errorKindFor(mapped.type), mapped.userMessage || mapped.message);
      }
    },
    [fail]
  );

  const handleCaptured = useCallback(
    (photo: CapturedPhoto) => {
      preparedRef.current = null;
      void runAnalysis(photo, { mealSlot, place, cooking });
    },
    [runAnalysis, mealSlot, place, cooking]
  );

  const handleGallery = useCallback(async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.6,
        base64: Platform.OS === 'web',
      });
      if (!picked.canceled && picked.assets?.[0]) handleCaptured(picked.assets[0]);
    } catch (err) {
      const mapped = AIErrorMapper.fromRawError(err);
      fail(errorKindFor(mapped.type), mapped.userMessage || mapped.message);
    }
  }, [handleCaptured, fail]);

  // A barcode lookup finished: show the product, or why not. Worked out while rendering, once per
  // lookup, so the result is on screen in the same frame.
  const [shownProduct, setShownProduct] = useState<typeof scannedProduct>(null);
  const [shownError, setShownError] = useState<typeof scanError>(null);
  if (visible && phase === 'camera') {
    if (scannedProduct && scannedProduct !== shownProduct) {
      const reply = productToMealPhotoResult(scannedProduct);
      setShownProduct(scannedProduct);
      setProductImage(scannedProduct.imageUrl);
      setResult(reply);
      setItems(toResultItems(reply));
      setPhotoUri('');
      setFromBarcode(true);
      setPhase('result');
    } else if (scanError && scanError !== shownError) {
      setShownError(scanError);
      fail(
        scanError.status === 'not_found'
          ? 'barcode_not_found'
          : scanError.status === 'network'
            ? 'offline'
            : 'failed',
        barcodeFailureMessage(scanError) ?? undefined
      );
    }
  }

  const retake = useCallback(() => {
    requestIdRef.current += 1;
    preparedRef.current = null;
    scanAgain();
    setProductImage(undefined);
    setPhotoUri('');
    setResult(null);
    setItems([]);
    setPortion(null);
    setFromBarcode(false);
    setPhase('camera');
  }, [scanAgain]);

  const changeMode = useCallback((next: CaptureMode) => setMode(next), []);

  const changePlace = useCallback(
    (next: MealPhotoPlace | undefined) => {
      setPlace(next);
      void runAnalysis(null, { mealSlot, place: next, cooking });
    },
    [runAnalysis, mealSlot, cooking]
  );

  const changeCooking = useCallback(
    (next: MealPhotoCooking) => {
      setCooking(next);
      void runAnalysis(null, { mealSlot, place, cooking: next });
    },
    [runAnalysis, mealSlot, place]
  );

  const removeItem = useCallback(
    (key: string) => {
      const rest = items.filter(i => i.key !== key);
      if (rest.length === 0) retake();
      else setItems(rest);
    },
    [items, retake]
  );

  const openPortion = useCallback(
    (key: string) => setPortion({ key, before: resultTotals(items).calories }),
    [items]
  );
  const changeQty = useCallback(
    (key: string, qty: number) =>
      setItems(prev => prev.map(i => (i.key === key ? { ...i, qty } : i))),
    []
  );
  const closePortion = useCallback(() => setPortion(null), []);

  const allowance = allowanceKcal(nutrition.calorieBudget, nutrition.caloriesBurned);
  const dayImpact: DayImpact = {
    allowance,
    consumedBefore: nutrition.caloriesConsumed,
    proteinTarget: nutrition.targetProtein,
    proteinBefore: nutrition.consumedProtein,
  };

  const log = useCallback(async () => {
    if (isSaving || !result || items.length === 0) return;
    setIsSaving(true);
    const mealId = 'meal_' + Date.now();
    const prepared = preparedRef.current;
    let savedUri: string | undefined;
    if (!fromBarcode && prepared) {
      try {
        savedUri = await mealPhotoService.saveMealPhotoLocally(
          mealId,
          prepared.base64 || prepared.uri
        );
      } catch {
        savedUri = prepared.uri;
      }
      if (currentUser?.id && !currentUser.isGuest) {
        mealPhotoService.uploadMealPhoto(currentUser.id, mealId, prepared.base64).catch(() => {
          // The local photo stays in the document directory
        });
      }
    }
    const ids: string[] = [];
    items.forEach((item, i) => {
      const id = i === 0 ? mealId : `${mealId}_${i}`;
      const image = i === 0 ? (savedUri ?? productImage) : undefined;
      const { food, quantity } = resultItemToFoodItem(item, id, image);
      nutrition.addMealItem(mealSlot, food, quantity, id);
      ids.push(id);
    });
    const totals = resultTotals(items);
    setLogged({
      ids,
      title: result.name,
      totals,
      itemCount: items.length,
      caloriesLeftAfter: Math.round(allowance - nutrition.caloriesConsumed - totals.calories),
    });
    setIsSaving(false);
    setPhase('logged');
    void haptics.success();
  }, [
    isSaving,
    result,
    items,
    fromBarcode,
    currentUser,
    nutrition,
    mealSlot,
    allowance,
    productImage,
  ]);

  const undo = useCallback(() => {
    logged?.ids.forEach(id => nutrition.removeMealItem(id));
    onClose();
  }, [logged, nutrition, onClose]);

  return {
    scanner,
    phase,
    mode,
    mealSlot,
    place,
    cooking,
    photoUri,
    steps,
    result,
    items,
    fromBarcode,
    errorKind,
    errorMessage,
    portion,
    dayImpact,
    isSaving,
    logged,
    permissionDismissed,
    dismissPermission: () => setPermissionDismissed(true),
    setMealSlot,
    changeMode,
    changePlace,
    changeCooking,
    removeItem,
    openPortion,
    changeQty,
    closePortion,
    handleCaptured,
    handleGallery,
    retake,
    fail,
    log,
    undo,
  };
}
