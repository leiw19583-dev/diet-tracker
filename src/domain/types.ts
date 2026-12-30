export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealMeta {
  key: MealKey;
  name: string;
  share: number;
  timeHint: string;
}

export const MEALS: readonly MealMeta[] = [
  { key: 'breakfast', name: '早餐', share: 0.25, timeHint: '07:00 – 09:30' },
  { key: 'lunch', name: '午餐', share: 0.35, timeHint: '11:30 – 13:30' },
  { key: 'dinner', name: '晚餐', share: 0.28, timeHint: '17:30 – 20:00' },
  { key: 'snack', name: '加餐', share: 0.12, timeHint: '随时补充' },
] as const;

export const MEAL_KEYS: readonly MealKey[] = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export type Sex = 'male' | 'female';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type ThemeMode = 'system' | 'light' | 'dark' | 'sketch';

export interface FoodUnit {
  name: string;
  grams: number;
}

export interface ChainInfo {
  origin: 'official' | 'estimate';
  url?: string;
  date?: string;
  parts?: Array<{ name: string; grams: number }>;
}

export interface FoodItem {
  id: string;
  name: string;
  category: string;
  brand?: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  unit: FoodUnit;
  custom: boolean;
  edited?: boolean;
  online?: boolean;
  source?: 'builtin' | 'chain' | 'custom' | 'off' | 'barcode';
  barcode?: string;
  chain?: ChainInfo;
}

export interface FoodEditOverride {
  kcal: number;
  p: number;
  c: number;
  f: number;
  unitName: string;
  unitGrams: number;
}

export type GroundingSource = 'verified-local' | 'chain-official' | 'exchange-estimate' | 'ai-estimate';
export type CookingOilLevel = 'low' | 'medium' | 'high';

export interface GroundedIngredient {
  id: string;
  name: string;
  matchedFoodId: string | null;
  matchedFoodName: string | null;
  grams: number;
  minGrams: number;
  maxGrams: number;
  kcalPer100g: number;
  pPer100g: number;
  cPer100g: number;
  fPer100g: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  portionHint: string;
  source: GroundingSource;
  confidence: number;
  isAddedOil?: boolean;
}

export interface MealAiMeta {
  dishName: string;
  cookingMethod: string;
  oilLevel: CookingOilLevel;
  minKcal: number;
  maxKcal: number;
  advice?: string;
  provider?: string;
  ingredients: Array<{
    name: string;
    grams: number;
    kcal: number;
    source: GroundingSource;
  }>;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealKey;
  foodId: string | null;
  name: string;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  photoId?: string;
  entrySource?: 'manual' | 'food-db' | 'barcode' | 'rule-estimate' | 'exchange-estimate' | 'ai-photo';
  aiMeta?: MealAiMeta;
  createdAt: number;
}

export interface DayExtra {
  date: string; // YYYY-MM-DD
  burned: number;
  waterMl: number;
}

export interface WeightLog {
  date: string; // YYYY-MM-DD
  kg: number;
  note?: string;
}

export interface MacroGoals {
  p: number;
  c: number;
  f: number;
}

export interface UserProfile {
  sex: Sex;
  age: number;
  height: number;
  weight: number;
  targetWeight: number;
  goalType: GoalType;
  /** 日常活动量档位（缺省按 light=1.375 兼容旧数据） */
  activityLevel?: ActivityLevel;
  calorieGoal: number; // 0 = 自动计算
  macroGoals: MacroGoals; // 0 = 自动计算
  waterGoalMl: number;
  setupDone: boolean;
}

export interface ComputedGoals {
  calorieGoal: number;
  p: number;
  c: number;
  f: number;
  bmr: number;
  tdeeEstimate: number;
}

export interface NutrientSum {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export type AiProviderId = 'zhipu' | 'siliconflow';

export interface AiProviderPreset {
  id: AiProviderId;
  name: string;
  badge: string;
  baseUrl: string;
  defaultModel: string;
  recommendedModels: ReadonlyArray<{ id: string; label: string; free?: boolean }>;
  requiresKey: boolean;
  freeTierNote: string;
  keyGuideUrl: string;
  financeOverviewUrl?: string;
  keyGuideSteps: readonly string[];
}

export type VisionThinkingMode = 'deep' | 'fast';

export type CompanionCharacterId = 'egg' | 'shiba';
export type CompanionMode = 'healing' | 'strict';
export type CompanionVisualState = 'happy' | 'evolved' | 'chubby' | 'workout';

export interface CompanionConfig {
  characterId: CompanionCharacterId;
  mode: CompanionMode;
  petBonusExp: number;
  lastPetDate: string;
  petCountOnDate: number;
}

export interface AiProviderConfig {
  provider: AiProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  thinkingMode?: VisionThinkingMode;
}

export interface PhotoRecord {
  id: string;
  dataUrl: string;
  thumbDataUrl: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface AiCacheRecord {
  hash: string;
  provider: string;
  model: string;
  rawJson: string;
  createdAt: number;
}

export interface V1BackupPayload {
  profile: Record<string, unknown>;
  days: Record<
    string,
    {
      meals: Record<MealKey, Array<Record<string, unknown>>>;
      burned?: number;
    }
  >;
  weights: Array<{ date: string; kg: number }>;
  foods: Array<Record<string, unknown>>;
  foodUsage: Record<string, number>;
  foodEdits?: Record<string, Record<string, unknown>>;
}

export type CyclePhaseId = 'period' | 'follicular' | 'ovulation' | 'luteal';

export interface CycleSettings {
  enabled: boolean;
  /** 平均周期天数（通常 21–40 天，默认 28） */
  cycleLength: number;
  /** 每次经期持续天数（通常 3–8 天，默认 5） */
  periodLength: number;
  /** 历次经期第一天 YYYY-MM-DD（升序去重） */
  periodStarts: string[];
}

export interface BodyMeasurementLog {
  date: string; // YYYY-MM-DD
  waistCm?: number;
  hipCm?: number;
  thighCm?: number;
  armCm?: number;
  note?: string;
}

export interface MealPresetItem {
  name: string;
  foodId: string | null;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface MealPreset {
  id: string;
  name: string;
  defaultMeal?: MealKey;
  items: MealPresetItem[];
  totalKcal: number;
  totalP: number;
  totalC: number;
  totalF: number;
  useCount: number;
  createdAt: number;
}

export type FastingPlanId = '12_12' | '14_10' | '16_8' | '18_6';

export interface FastingSessionRecord {
  id: string;
  planId: FastingPlanId;
  targetHours: number;
  startTime: number;
  endTime: number;
  actualHours: number;
  completed: boolean;
}

export interface FastingState {
  enabled: boolean;
  planId: FastingPlanId;
  activeStartTime: number | null;
  history: FastingSessionRecord[];
}

export interface V2BackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  appVersion: string;
  profile: UserProfile;
  meals: MealEntry[];
  dayExtras: DayExtra[];
  weights: WeightLog[];
  customFoods: FoodItem[];
  foodUsage: Record<string, number>;
  foodEdits: Record<string, FoodEditOverride>;
  photoIds?: string[];
  cycleSettings?: CycleSettings;
  bodyMeasurements?: BodyMeasurementLog[];
  savedCustomRecipes?: unknown[];
  mealPresets?: MealPreset[];
  fastingState?: FastingState;
}
