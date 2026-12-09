import { kgToDisplay, WeightUnit } from '@/utils/units';
import { HistorySet, NextPlan } from './progressionEngine';

const num = (kg: number, unit: WeightUnit) => String(kgToDisplay(kg, unit));

/** "90×8 · 90×8 · 92.5×6" for the LAST row. Bodyweight sets show just the reps; RPE is appended as "@8". */
export function formatLastLine(sets: HistorySet[], unit: WeightUnit): string {
  return sets
    .map(s => {
      const base = s.weightKg > 0 ? `${num(s.weightKg, unit)}×${s.reps}` : `${s.reps}`;
      return s.rpe != null && s.rpe > 0 ? `${base} @${s.rpe}` : base;
    })
    .join(' · ');
}

/** "82.5 kg × 8" (plus " · 4 sets" when the set count changes) for the NEXT row. */
export function formatNextTarget(plan: NextPlan, lastSetCount: number, unit: WeightUnit): string {
  const base =
    plan.weightKg > 0 ? `${num(plan.weightKg, unit)} ${unit} × ${plan.reps}` : `${plan.reps} reps`;
  return plan.setCount !== lastSetCount ? `${base} · ${plan.setCount} sets` : base;
}
