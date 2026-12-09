import { useMemo } from 'react';
import { useGoals } from '@/context';
import { kgToDisplay, displayToKg, CM_PER_INCH, WeightUnit } from '@/utils/units';
import { prefsStore, ProfileSex } from '../services/trainingLocal';
import { useLocalStore } from './useLocalStore';

export interface EffectiveProfile {
  sex: ProfileSex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: number;
}

/** What the calculators start from: local Training overrides, else the Calorify profile, else a default. */
export function useTrainingProfile() {
  const { userGoals } = useGoals();
  const { data, update } = useLocalStore(prefsStore);
  const unit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const p = data.profile;
  const profile: EffectiveProfile = useMemo(
    () => ({
      sex: p.sex ?? (userGoals.gender === 'female' ? 'female' : 'male'),
      age: p.age ?? userGoals.age ?? 28,
      heightCm: p.heightCm ?? userGoals.heightCm ?? 175,
      weightKg: p.weightKg ?? (userGoals.currentWeightKg > 0 ? userGoals.currentWeightKg : 75),
      activity: p.activity ?? 1.55,
    }),
    [p, userGoals.gender, userGoals.age, userGoals.heightCm, userGoals.currentWeightKg]
  );
  const setProfile = (patch: Partial<typeof p>) =>
    update(cur => ({ ...cur, profile: { ...cur.profile, ...patch } }));
  return { profile, setProfile, unit };
}

/** Weight and length display helpers for the user's unit (lb pairs with inches). */
export function useUnitFmt(unit: WeightUnit) {
  return useMemo(() => {
    const lbs = unit === 'lbs';
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      unit,
      wLabel: lbs ? 'lb' : 'kg',
      lLabel: lbs ? 'in' : 'cm',
      toW: (kg: number) => r1(kgToDisplay(kg, unit)),
      fromW: (v: number) => displayToKg(v, unit),
      toL: (cm: number) => (lbs ? Math.round(cm / CM_PER_INCH) : Math.round(cm)),
      fromL: (v: number) => (lbs ? v * CM_PER_INCH : v),
      fmtW: (kg: number) => `${r1(kgToDisplay(kg, unit))} ${lbs ? 'lb' : 'kg'}`,
      fmtL: (cm: number) => (lbs ? `${Math.round(cm / CM_PER_INCH)} in` : `${Math.round(cm)} cm`),
    };
  }, [unit]);
}
