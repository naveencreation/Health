import {
  DailyLog,
  FoodItem,
  LoggedMealItem,
  MealType,
  WaterLogEntry,
  WeightLogEntry,
  WorkoutActivity,
} from '@/types';

export type WorkoutUpdates = Partial<
  Pick<WorkoutActivity, 'name' | 'durationMinutes' | 'caloriesBurned'>
>;

export interface DailyLogContextValue {
  /** Whether this user's local and cloud log hydration has finished. */
  isDailyLogHydrated: boolean;
  /** Local YYYY-MM-DD for the real today; updates at midnight and on app resume. */
  todayStr: string;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  shiftDate: (days: number) => void;
  dailyLogs: Record<string, DailyLog>;
  currentLog: DailyLog;
  totalConsumed: number;
  totalBurned: number;
  remainingCalories: number;
  totalCarbs: number;
  totalProtein: number;
  totalFat: number;
  totalFiber: number;
  mealsByType: Record<MealType, LoggedMealItem[]>;
  mealCalories: Record<MealType, number>;
  addMealItem: (
    mealType: MealType,
    food: FoodItem,
    quantity: number,
    id?: string,
    date?: string
  ) => LoggedMealItem;
  removeMealItem: (mealId: string, date?: string) => void;
  updateMealQuantity: (mealId: string, quantity: number) => void;
  addWater: (
    ml: number,
    beverageType?: string,
    date?: string,
    id?: string,
    loggedAt?: string
  ) => void;
  removeWaterEntry: (id: string, date?: string) => void;
  updateWaterEntry: (id: string, updates: Partial<WaterLogEntry>, date?: string) => void;
  resetWater: () => void;
  addWorkout: (name: string, durationMinutes: number, caloriesBurned: number) => void;
  updateWorkout: (id: string, updates: WorkoutUpdates) => void;
  removeWorkout: (id: string) => void;
  upsertTrainingActivity: (args: {
    sessionId: string;
    date: string;
    previousDate?: string;
    name: string;
    durationMinutes: number;
    caloriesBurned: number;
    loggedAt: string;
  }) => void;
  removeTrainingActivity: (sessionId: string, date: string) => void;
  addSteps: (stepsCount: number) => void;
  removeStepEntry: (id: string, date?: string) => void;
  batchUpdateDailySteps: (
    updates: Array<{ dateStr: string; steps: number; records?: unknown[] }>
  ) => void;
  logWeight: (
    weightKg: number,
    date?: string,
    note?: string,
    customLoggedAt?: string,
    customId?: string
  ) => void;
  updateWeightEntry: (
    id: string,
    updates: Partial<WeightLogEntry>,
    date?: string,
    newDate?: string
  ) => void;
  deleteWeightEntry: (id: string, date?: string) => void;
}
