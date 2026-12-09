import { MuscleId } from '../types/training.types';

export interface MuscleZone {
  id: string;
  label: string;
  muscles: MuscleId[];
}

/** Body areas used by the library "By area" sheet and the exercise form. */
export const MUSCLE_ZONES: MuscleZone[] = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['upper-back', 'lower-back', 'trapezius'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['deltoids'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearm'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  {
    id: 'legs',
    label: 'Legs',
    muscles: ['quadriceps', 'hamstring', 'gluteal', 'adductors', 'calves'],
  },
];

export function zoneOfMuscle(m: MuscleId): MuscleZone {
  return MUSCLE_ZONES.find(z => z.muscles.includes(m)) ?? MUSCLE_ZONES[0];
}
