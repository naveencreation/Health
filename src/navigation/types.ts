import { MealType } from '@/types';
import type { TrainingHubRoute } from '@/types/training';

export type ActiveModal =
  | { type: 'foodLog'; initialMeal?: MealType; prefillBarcode?: string }
  | { type: 'foodDetail'; itemId: string; date: string }
  | { type: 'foodVision'; initialMeal?: MealType }
  | { type: 'barcodeScanner'; initialMeal?: MealType }
  | { type: 'byokSetup'; initialView?: 'instructions' }
  | { type: 'notifications' }
  | { type: 'avatarPicker' }
  | { type: 'waterTracker' }
  | { type: 'weightTracker' }
  | { type: 'bmi' }
  | { type: 'stepTracker' }
  | { type: 'goals' }
  | { type: 'trainingHub'; initialScreen?: TrainingHubRoute; sessionId?: string };

export type ActiveModalType = ActiveModal['type'];

/** Overlays that slide in from the right; they animate closed instead of vanishing. */
export const SLIDE_IN_MODALS: readonly ActiveModalType[] = [
  'waterTracker',
  'weightTracker',
  'bmi',
  'stepTracker',
  'goals',
  'trainingHub',
  'foodDetail',
];

export interface OverlayContextValue {
  activeModal: ActiveModal | null;
  /** The slide-in overlay currently animating out (still mounted until it finishes). */
  closingModal: ActiveModalType | null;
  openModal: (modal: ActiveModal) => void;
  /** Closes the open overlay immediately. */
  closeModal: () => void;
  /** Closes the open overlay the way its back button does: slide-ins animate out first. */
  dismissModal: () => void;
  /** SlideInSubScreen's onClosed: the slide-out finished, so drop the overlay. */
  finishDismiss: () => void;
  isOpen: (type: ActiveModalType) => boolean;
}

/** Return false to let the next handler down the stack try; anything else means handled. */
export type BackHandlerFn = () => boolean | void;

export interface BackStack {
  /** Adds a handler on top of the stack; returns the function that removes it. */
  push: (handler: BackHandlerFn) => () => void;
}
