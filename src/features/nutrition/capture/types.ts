/**
 * Contracts shared by the meal capture sheet (camera, barcode) and the immersive result views.
 * The sheet owns state and logging; the views are presentational and only call back.
 */
import type { MealType } from '@/types';
import type {
  MealPhotoCooking,
  MealPhotoItem,
  MealPhotoPlace,
  MealPhotoResult,
} from '@/services/ai/types/ai.types';

export type CaptureMode = 'photo' | 'barcode';

/** The sheet's phases, in the order the user meets them. */
export type CapturePhase =
  | 'permission' // first time: explain before Android's prompt
  | 'camera' // live viewfinder (photo or barcode mode)
  | 'analysing' // photo frozen, AI reading it
  | 'result' // immersive result
  | 'error' // couldn't read it / no key / offline
  | 'logged'; // confirmation sheet

/** Progress steps shown while analysing. They tick on real events, never on timers. */
export type AnalysisStep = 'photo' | 'foods' | 'numbers';
export type AnalysisStepState = 'done' | 'active' | 'waiting';

/** One editable row of the result: the AI item plus what the user chose. */
export interface ResultItem {
  /** Stable key for lists and animations. */
  key: string;
  /** The item as the AI returned it (or as built from a barcode product). Never mutated. */
  base: MealPhotoItem;
  /** Units currently chosen (starts at base.qty). */
  qty: number;
}

export type PortionMode = 'units' | 'grams';

export interface MealTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

/** What the user can see about their day, for the "after this meal" panel. */
export interface DayImpact {
  /** Calories allowed today (budget + burned). */
  allowance: number;
  /** Calories already logged today, before this meal. */
  consumedBefore: number;
  proteinTarget: number;
  proteinBefore: number;
}

export interface AnalysingViewProps {
  photoUri: string;
  /** Known once the AI replies; shown before the numbers. */
  title?: string;
  steps: Record<AnalysisStep, AnalysisStepState>;
  mealSlot: MealType;
}

export interface MealResultViewProps {
  photoUri: string;
  result: MealPhotoResult;
  items: ResultItem[];
  mealSlot: MealType;
  place?: MealPhotoPlace;
  cooking: MealPhotoCooking;
  /** True for a barcode product: hides the place/cooking chips. */
  fromBarcode?: boolean;
  dayImpact: DayImpact;
  isSaving: boolean;
  onChangeMealSlot: (slot: MealType) => void;
  /** Changing these re-runs the analysis on the same photo. */
  onChangePlace: (place: MealPhotoPlace | undefined) => void;
  onChangeCooking: (cooking: MealPhotoCooking) => void;
  onOpenPortion: (key: string) => void;
  onRemoveItem: (key: string) => void;
  /** "Add something it missed": leaves for food search in the same meal slot. */
  onAddMissing: () => void;
  onRetake: () => void;
  onLog: () => void;
  onClose: () => void;
}

export interface PortionPickerProps {
  visible: boolean;
  item: ResultItem | null;
  /** Meal total before the change, for the "410 → 495 kcal" line. */
  mealCaloriesBefore: number;
  onChange: (key: string, qty: number) => void;
  onDone: () => void;
}

export interface LoggedSheetProps {
  photoUri: string;
  title: string;
  mealSlot: MealType;
  totals: MealTotals;
  itemCount: number;
  caloriesLeftAfter: number;
  onDone: () => void;
  onUndo: () => void;
  /** Height of the card, so the sheet can show only that much. */
  onMeasure?: (height: number) => void;
}

export interface CaptureErrorViewProps {
  photoUri?: string;
  kind: 'no_food' | 'no_key' | 'offline' | 'rate_limited' | 'failed' | 'barcode_not_found';
  message?: string;
  onRetake: () => void;
  onSearch: () => void;
  onConnectKey: () => void;
  onClose: () => void;
}
