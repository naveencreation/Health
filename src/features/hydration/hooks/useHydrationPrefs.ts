import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context';
import {
  DEFAULT_CUP_PREF,
  isValidCustomCup,
  loadCupPref,
  loadCustomPresets,
  saveCupPref,
  saveCustomPresets,
  withCustomPreset,
  type CupPref,
} from '../services/hydrationPrefs';

export interface UseHydrationPrefsReturn {
  cupSizeMl: number;
  beverage: string;
  customPresets: number[];
  selectCup: (sizeMl: number, beverage: string) => void;
  addCustomPreset: (ml: number) => void;
}

/** The user's container, drink and saved custom sizes: one owner, stored per user. */
export function useHydrationPrefs(): UseHydrationPrefsReturn {
  const uid = useAuth().currentUser?.id;
  const [pref, setPref] = useState<CupPref>(DEFAULT_CUP_PREF);
  const [customPresets, setCustomPresets] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadCupPref(uid)
      .then(loaded => {
        if (!cancelled) setPref(loaded);
      })
      .catch(() => {
        // Storage unreadable: keep the defaults
      });
    loadCustomPresets(uid)
      .then(loaded => {
        if (!cancelled) setCustomPresets(loaded);
      })
      .catch(() => {
        // Storage unreadable: no custom sizes
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const selectCup = useCallback(
    (sizeMl: number, beverage: string) => {
      const next = { sizeMl, beverage };
      setPref(next);
      saveCupPref(next, uid).catch(() => {
        // The choice still applies for this session
      });
    },
    [uid]
  );

  const addCustomPreset = useCallback(
    (ml: number) => {
      if (!isValidCustomCup(ml)) return;
      const next = withCustomPreset(customPresets, ml);
      if (next === customPresets) return;
      setCustomPresets(next);
      saveCustomPresets(next, uid).catch(() => {
        // The size still shows for this session
      });
    },
    [customPresets, uid]
  );

  return {
    cupSizeMl: pref.sizeMl,
    beverage: pref.beverage,
    customPresets,
    selectCup,
    addCustomPreset,
  };
}
