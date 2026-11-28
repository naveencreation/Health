import { useState, useCallback, useRef } from 'react';
import { useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { BarcodeService } from '../services/barcodeService';
import { BarcodeFailure, NormalizedFoodItem } from '../services/barcodeTypes';
import { haptics } from '@/utils/haptics';

export interface UseBarcodeScannerReturn {
  permission: ReturnType<typeof useCameraPermissions>[0];
  requestPermission: ReturnType<typeof useCameraPermissions>[1];
  isScanningLocked: boolean;
  isLoading: boolean;
  scannedProduct: NormalizedFoodItem | null;
  scanError: BarcodeFailure | null;
  scannedCode: string | null;
  isTorchOn: boolean;
  toggleTorch: () => void;
  handleBarcodeScanned: (result: BarcodeScanningResult) => Promise<void>;
  scanAgain: () => void;
  reset: () => void;
}

export function useBarcodeScanner(): UseBarcodeScannerReturn {
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanningLocked, setIsScanningLocked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<NormalizedFoodItem | null>(null);
  const [scanError, setScanError] = useState<BarcodeFailure | null>(null);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [isTorchOn, setIsTorchOn] = useState(false);

  const isLockedRef = useRef(false);

  const toggleTorch = useCallback(() => {
    setIsTorchOn(prev => !prev);
    haptics.selection();
  }, []);

  const handleBarcodeScanned = useCallback(async (result: BarcodeScanningResult) => {
    if (isLockedRef.current) return;

    const code = result?.data?.trim();
    if (!code) return;

    isLockedRef.current = true;
    setIsScanningLocked(true);
    setScannedCode(code);
    setIsLoading(true);
    setScanError(null);

    haptics.impactLight();

    try {
      const res = await BarcodeService.fetchProductByBarcode(code);

      if (res.status === 'ok') {
        setScannedProduct(res.product);
        setScanError(null);
        haptics.success();
      } else {
        setScannedProduct(null);
        setScanError(res);
        haptics.warning();
      }
    } catch (err) {
      setScannedProduct(null);
      setScanError({
        status: 'network',
        message:
          (err instanceof Error && err.message) ||
          'Network error occurred while fetching food details.',
      });
      haptics.error();
    } finally {
      setIsLoading(false);
    }
  }, []);

  const scanAgain = useCallback(() => {
    setScannedProduct(null);
    setScanError(null);
    setScannedCode(null);
    setIsLoading(false);

    // 400ms buffer before unlocking camera frames to prevent immediate re-scan
    setTimeout(() => {
      isLockedRef.current = false;
      setIsScanningLocked(false);
    }, 400);
  }, []);

  const reset = useCallback(() => {
    isLockedRef.current = false;
    setIsScanningLocked(false);
    setIsLoading(false);
    setScannedProduct(null);
    setScanError(null);
    setScannedCode(null);
    setIsTorchOn(false);
  }, []);

  return {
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
  };
}
