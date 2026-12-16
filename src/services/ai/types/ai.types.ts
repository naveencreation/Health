import type { MealType } from '@/types';

export type RiaTone = 'supportive' | 'focused' | 'scientific';

export const DEFAULT_RIA_TONE: RiaTone = 'supportive';

export interface ChatMessage {
  id: string;
  sender: 'ria' | 'user';
  text: string;
  timestamp: string;
  isError?: boolean;
  /** Typed failure behind an error bubble; picks the recovery action. */
  errorCode?: AIErrorType;
  isStreaming?: boolean;
  isInterrupted?: boolean;
  card?: RiaCard;
}

export interface ConversationRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  archived?: boolean;
}

export type AIErrorType =
  | 'NO_KEY_CONFIGURED'
  | 'INVALID_KEY'
  | 'EXPIRED_OR_REVOKED_KEY'
  | 'MODEL_UNAVAILABLE'
  | 'INVALID_REQUEST'
  | 'EMPTY_INPUT'
  | 'INPUT_TOO_LARGE'
  | 'CONTEXT_TOO_LARGE'
  | 'OUTPUT_LIMIT_REACHED'
  | 'RATE_LIMIT'
  | 'QUOTA_EXCEEDED'
  | 'DAILY_LIMIT_REACHED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'STREAM_INTERRUPTED'
  | 'STREAM_CANCELLED'
  | 'APP_BACKGROUNDED'
  | 'SERVER_ERROR'
  | 'SAFETY_BLOCK'
  | 'MALFORMED_RESPONSE'
  | 'INVALID_STRUCTURED_OUTPUT'
  | 'NO_FOOD_DETECTED'
  | 'CLINICAL_SAFETY_INTERCEPT'
  | 'UNKNOWN';

export interface AIError {
  type: AIErrorType;
  message: string;
  userTitle?: string;
  userMessage?: string;
  actionLabel?: string;
  statusCode?: number;
  retryable: boolean;
  retryAfterSeconds?: number;
}

export interface ValidationResult {
  isValid: boolean;
  error?: AIError;
  model?: string;
  latencyMs?: number;
}

export interface InputValidationResult {
  isValid: boolean;
  sanitizedText: string;
  error?: AIError;
  clinicalSafetyWarning?: string;
  isEmergencyIntervention?: boolean;
}

export interface OutputValidationResult<T = any> {
  isValid: boolean;
  data?: T;
  error?: AIError;
  wasCorrected?: boolean;
  correctionLog?: string[];
  disclaimerAppended?: boolean;
}

export interface ConversationSummary {
  text: string;
  lastSummarizedIndex: number;
  updatedAt: string;
}

export interface AIRateLimitStatus {
  allowed: boolean;
  reason?: string;
  waitMs: number;
  dailyUsageCount: number;
  isDailyWarning: boolean;
}

export interface RiaUserFacts {
  dietaryPattern?:
    'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian' | 'pescatarian' | 'keto' | 'jain';
  allergies?: string[];
  dislikes?: string[];
  favoriteFoods?: string[];
  fastingProtocol?: {
    active: boolean;
    type?: string;
    windowStart?: string;
    windowEnd?: string;
  };
  workoutTiming?: 'early_morning' | 'morning' | 'afternoon' | 'evening' | 'night';
  cookingPreference?: 'cooks_at_home' | 'eats_out' | 'mess_tiffin' | 'meal_prep';
  lastExtractedTimestamp?: number;
}

export interface MetabolicInsight {
  observedTdee: number;
  standardTdeeEstimate: number;
  differenceKcal: number;
  confidence: 'preliminary' | 'moderate' | 'high';
  status: 'plateau' | 'healthy_progress' | 'rapid_loss' | 'surplus_gain' | 'maintenance';
  adaptationRatePct: number;
  recommendedCalorieBudget: number;
  recommendationReason: string;
}

export interface UserNutritionContext {
  name: string;
  riaTone: RiaTone;
  dailyCalorieBudget: number;
  remainingCalories: number;
  consumedCalories: number;
  targetProtein: number;
  consumedProtein: number;
  targetCarbs: number;
  consumedCarbs: number;
  targetFat: number;
  consumedFat: number;
  targetWaterMl: number;
  consumedWaterMl: number;
  stepGoal: number;
  currentSteps: number;
  currentWeightKg?: number;
  targetWeightKg?: number;
  heightCm?: number;
  age?: number;
  gender?: string;
  userFacts?: RiaUserFacts;
  metabolicInsight?: MetabolicInsight;
  trainingSummary?: {
    weeklyWorkouts: number;
    weeklyGoal: number;
    recentSessionNames: string[];
    addWorkoutKcalToBudget: boolean;
    recentPrs?: string[];
    todaysPlanLabel?: string;
  };
  loggedMealsToday: Array<{
    name: string;
    mealType: string;
    calories: number;
    protein: number;
  }>;
}

export interface FoodVisionResult {
  name: string;
  category:
    'breads' | 'curries' | 'south_indian' | 'rice' | 'snacks' | 'beverages' | 'fruits' | 'dairy';
  categoryLabel: string;
  servingUnit: string;
  defaultServingSize: number;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  confidence?: 'high' | 'medium' | 'low';
  notes?: string;
  atwaterCorrected?: boolean;
}

/** Where the meal came from; sent with a meal photo because it changes oil and portion sizes. */
export type MealPhotoPlace = 'homemade' | 'restaurant' | 'packaged';

/** How the meal was cooked; sent with a meal photo. 'auto' lets the model judge from the photo. */
export type MealPhotoCooking = 'auto' | 'tadka' | 'fried' | 'steamed' | 'grilled' | 'raw';

/** What the user told us before or after the shutter. Every field is optional. */
export interface MealPhotoContext {
  /** Meal slot, for typical portion sizes ('breakfast', 'lunch', …). */
  mealSlot?: string;
  place?: MealPhotoPlace;
  cooking?: MealPhotoCooking;
  /** Free text the user typed ("2 rotis, less oil"). Untrusted: validated and wrapped before use. */
  note?: string;
}

/** One food the model found on the plate, with the nutrition of the whole amount shown. */
export interface MealPhotoItem {
  name: string;
  /** How many units are on the plate (2 rotis → 2). Always > 0. */
  qty: number;
  /** Household unit, singular: 'piece', 'katori', 'bowl', 'glass', 'cup', 'slice', 'plate', 'tbsp'. */
  unit: string;
  /** Estimated grams for the whole amount (qty units). */
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  /** The model's confidence in this one item. */
  confidence: 'high' | 'medium' | 'low';
}

/** A meal photo read as separate foods. Totals are not stored: add up `items`. */
export interface MealPhotoResult {
  /** Short dish title for the whole plate ("Roti, dal & sabzi"). */
  name: string;
  /** Overall confidence: the lowest of the items, or lower when the photo is unclear. */
  confidence: 'high' | 'medium' | 'low';
  items: MealPhotoItem[];
  /** One short sentence about the meal, for the user (optional). */
  notes?: string;
  /** True when one or more item values were corrected by the Atwater check. */
  atwaterCorrected?: boolean;
}

/** Same slots as the log. Cards saved before this used 'snack'; read them with toMealType. */
export type MealCardSlot = MealType;

export interface MealCardItem {
  id?: string;
  name: string;
  qty: number;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: 'catalog' | 'estimate';
}

export type ActionCardState = 'proposed' | 'logged' | 'dismissed' | 'undone';

export interface MealCardData {
  slot: MealCardSlot;
  items: MealCardItem[];
  assumption?: string; // e.g. "1 katori ~ 150 g"
  state: ActionCardState;
  loggedAt?: number;
  undoUntil?: number; // loggedAt + 10s (10000 ms)
  entryIds?: string[]; // IDs created in daily log
  entryDate?: string;
  duplicateWarning?: string; // "You logged this 4m ago. Add again?"
  photoThumbUri?: string; // local photo thumbnail for photo-scanned meals
}

export interface SuggestionOption {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  portion?: string;
  tag?: string;
}

export interface SuggestionCardData {
  options: SuggestionOption[];
  loggedOptions?: string[]; // names of options already logged from this card
}

export interface WaterCardData {
  amountMl: number;
  entryId?: string;
  entryDate?: string;
  state: ActionCardState;
  loggedAt?: number;
  undoUntil?: number;
}

export interface WeightCardData {
  weightKg: number;
  previousWeightKg?: number;
  deltaKg?: number;
  needsSanityConfirm?: boolean; // >3 kg change in 1 day
  state: 'proposed' | 'logged' | 'dismissed';
  loggedAt?: number;
}

export interface DayReviewCardData {
  caloriesConsumed: number;
  calorieTarget: number;
  proteinConsumed: number;
  proteinTarget: number;
  carbsConsumed: number;
  carbsTarget: number;
  fatConsumed: number;
  fatTarget: number;
  win: string;
  focus: string;
}

export interface PlanChangeCardData {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  currentCalories: number;
  currentProtein: number;
  currentCarbs: number;
  currentFat: number;
  reason: string;
  state: 'proposed' | 'applied' | 'dismissed';
}

export interface VisualMacroSplitCardData {
  title: string;
  subtitle?: string;
  totalKcal: number;
  targetKcal?: number;
  proteinGrams: number;
  targetProteinGrams?: number;
  carbsGrams: number;
  targetCarbsGrams?: number;
  fatGrams: number;
  targetFatGrams?: number;
  insight?: string;
}

export interface PlateDistributionCardData {
  mealName: string;
  slot?: MealCardSlot;
  proteinPct: number; // e.g. 30 (%)
  carbsPct: number; // e.g. 35 (%)
  veggiesPct: number; // e.g. 25 (%)
  fatsPct: number; // e.g. 10 (%)
  totalKcal: number;
  balanceScore: number; // 1-100
  recommendation: string;
}

export interface WorkoutCardExercise {
  exerciseId: string;
  name: string;
  sets: number;
  reps: string;
  restSec: number;
}

export interface WorkoutCardData {
  id: string;
  title: string;
  estMinutes: number;
  exercises: WorkoutCardExercise[];
  state?: 'proposed' | 'started';
}

export type RiaCard =
  | { type: 'meal'; data: MealCardData }
  | { type: 'suggestion'; data: SuggestionCardData }
  | { type: 'water'; data: WaterCardData }
  | { type: 'weight'; data: WeightCardData }
  | { type: 'day_review'; data: DayReviewCardData }
  | { type: 'plan_change'; data: PlanChangeCardData }
  | { type: 'visual_macro_split'; data: VisualMacroSplitCardData }
  | { type: 'plate_distribution'; data: PlateDistributionCardData }
  | { type: 'workout'; data: WorkoutCardData };
