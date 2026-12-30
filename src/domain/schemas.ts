import { z } from 'zod';
import { isValidDate } from './nutrition/dateUtils';

export const LIMITS = {
  maxName: 60,
  maxGrams: 5000,
  maxNutrient: 50000,
  maxFoodKcal: 1000,
  maxFoodMacro: 100,
  minWeight: 25,
  maxWeight: 300,
  maxWaterMl: 10000,
} as const;

export const PHOTO_ID_RE = /^[a-z0-9]{1,40}$/;

export const DateStrSchema = z.string().refine(isValidDate, '日期格式应为有效的 YYYY-MM-DD');

export const MealKeySchema = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

export const CookingOilLevelSchema = z.enum(['low', 'medium', 'high']);

export const GroundingSourceSchema = z.enum([
  'verified-local',
  'chain-official',
  'exchange-estimate',
  'ai-estimate',
]);

export const ActivityLevelSchema = z.enum(['sedentary', 'light', 'moderate', 'active']);

export const UserProfileSchema = z.object({
  sex: z.enum(['male', 'female']),
  age: z.number().min(10).max(100),
  height: z.number().min(100).max(250),
  weight: z.number().min(LIMITS.minWeight).max(LIMITS.maxWeight),
  targetWeight: z.number().min(LIMITS.minWeight).max(LIMITS.maxWeight),
  goalType: z.enum(['lose', 'maintain', 'gain']),
  activityLevel: ActivityLevelSchema.optional(),
  calorieGoal: z.number().min(0).max(8000),
  macroGoals: z.object({
    p: z.number().min(0).max(2000),
    c: z.number().min(0).max(2000),
    f: z.number().min(0).max(2000),
  }),
  waterGoalMl: z.number().min(500).max(6000).default(2000),
  setupDone: z.boolean(),
});

export const MealEntrySchema = z.object({
  id: z.string().min(1).max(60),
  date: DateStrSchema,
  meal: MealKeySchema,
  foodId: z.string().nullable(),
  name: z.string().trim().min(1).max(LIMITS.maxName),
  grams: z.number().gt(0).lte(LIMITS.maxGrams),
  kcal: z.number().min(0).lte(LIMITS.maxNutrient),
  p: z.number().min(0).lte(LIMITS.maxNutrient),
  c: z.number().min(0).lte(LIMITS.maxNutrient),
  f: z.number().min(0).lte(LIMITS.maxNutrient),
  photoId: z.string().regex(PHOTO_ID_RE).optional(),
  entrySource: z
    .enum(['manual', 'food-db', 'barcode', 'rule-estimate', 'exchange-estimate', 'ai-photo'])
    .optional(),
  aiMeta: z
    .object({
      dishName: z.string().max(60),
      cookingMethod: z.string().max(30),
      oilLevel: CookingOilLevelSchema,
      minKcal: z.number().min(0).max(LIMITS.maxNutrient),
      maxKcal: z.number().min(0).max(LIMITS.maxNutrient),
      advice: z.string().max(200).optional(),
      provider: z.string().max(60).optional(),
      ingredients: z.array(
        z.object({
          name: z.string().max(50),
          grams: z.number().min(0).max(LIMITS.maxGrams),
          kcal: z.number().min(0).max(LIMITS.maxNutrient),
          source: GroundingSourceSchema,
        }),
      ),
    })
    .optional(),
  createdAt: z.number().default(() => Date.now()),
});

export const WeightLogSchema = z.object({
  date: DateStrSchema,
  kg: z.number().min(LIMITS.minWeight).max(LIMITS.maxWeight),
  note: z.string().max(80).optional(),
});

export const CustomFoodSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(LIMITS.maxName),
  category: z.string().default('自定义'),
  kcal: z.number().min(0).lte(LIMITS.maxFoodKcal),
  p: z.number().min(0).lte(LIMITS.maxFoodMacro),
  c: z.number().min(0).lte(LIMITS.maxFoodMacro),
  f: z.number().min(0).lte(LIMITS.maxFoodMacro),
  unit: z.object({
    name: z.string().trim().min(1).max(10),
    grams: z.number().gt(0).lte(LIMITS.maxGrams),
  }),
  custom: z.literal(true),
  barcode: z.string().max(32).optional(),
});

export const FoodEditOverrideSchema = z.object({
  kcal: z.number().min(0).lte(LIMITS.maxFoodKcal),
  p: z.number().min(0).lte(LIMITS.maxFoodMacro),
  c: z.number().min(0).lte(LIMITS.maxFoodMacro),
  f: z.number().min(0).lte(LIMITS.maxFoodMacro),
  unitName: z.string().trim().min(1).max(10),
  unitGrams: z.number().gt(0).lte(LIMITS.maxGrams),
});

const clampedNum = (min: number, max: number, fallback: number) =>
  z.coerce
    .number()
    .catch(fallback)
    .transform((v) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback));

export const DetectedIngredientSchema = z.object({
  name: z.string().trim().min(1).max(40),
  estimatedGrams: clampedNum(1, 2000, 100),
  minGrams: clampedNum(1, 2000, 80).optional(),
  maxGrams: clampedNum(1, 2500, 120).optional(),
  portionHint: z.string().max(80).optional().default(''),
  fallbackKcalPer100g: clampedNum(0, 900, 120).optional().default(120),
  fallbackPPer100g: clampedNum(0, 100, 5).optional().default(5),
  fallbackCPer100g: clampedNum(0, 100, 12).optional().default(12),
  fallbackFPer100g: clampedNum(0, 100, 5).optional().default(5),
  confidence: clampedNum(0, 1, 0.75).optional().default(0.75),
});

export const VisionAnalysisSchema = z.object({
  dishName: z.string().trim().min(1).max(60),
  alternativeNames: z.array(z.string().max(40)).max(3).optional().default([]),
  cookingMethod: z.string().max(30).optional().default('常见做法'),
  oilLevel: CookingOilLevelSchema.optional().default('medium'),
  referenceDetected: z.string().max(60).optional(),
  ingredients: z.array(DetectedIngredientSchema).min(1).max(12),
  advice: z.string().max(200).optional().default(''),
});

export type VisionAnalysisRaw = z.infer<typeof VisionAnalysisSchema>;

export const CycleSettingsSchema = z.object({
  enabled: z.boolean(),
  cycleLength: z.number().min(21).max(45),
  periodLength: z.number().min(2).max(10),
  periodStarts: z.array(DateStrSchema),
});

export const BodyMeasurementLogSchema = z.object({
  date: DateStrSchema,
  waistCm: z.number().min(30).max(200).optional(),
  hipCm: z.number().min(40).max(220).optional(),
  thighCm: z.number().min(20).max(120).optional(),
  armCm: z.number().min(12).max(80).optional(),
  note: z.string().max(120).optional(),
});

export const MealPresetItemSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.maxName),
  foodId: z.string().nullable(),
  grams: z.number().gt(0).lte(LIMITS.maxGrams),
  kcal: z.number().min(0).lte(LIMITS.maxNutrient),
  p: z.number().min(0).lte(LIMITS.maxNutrient),
  c: z.number().min(0).lte(LIMITS.maxNutrient),
  f: z.number().min(0).lte(LIMITS.maxNutrient),
});

export const MealPresetSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(LIMITS.maxName),
  defaultMeal: MealKeySchema.optional(),
  items: z.array(MealPresetItemSchema).min(1).max(20),
  totalKcal: z.number().min(0).lte(LIMITS.maxNutrient),
  totalP: z.number().min(0).lte(LIMITS.maxNutrient),
  totalC: z.number().min(0).lte(LIMITS.maxNutrient),
  totalF: z.number().min(0).lte(LIMITS.maxNutrient),
  useCount: z.number().min(0).default(0),
  createdAt: z.number().default(() => Date.now()),
});

export const FastingPlanIdSchema = z.enum(['12_12', '14_10', '16_8', '18_6']);

export const FastingSessionRecordSchema = z.object({
  id: z.string().min(1).max(60),
  planId: FastingPlanIdSchema,
  targetHours: z.number().min(1).max(48),
  startTime: z.number().min(0),
  endTime: z.number().min(0),
  actualHours: z.number().min(0).max(96),
  completed: z.boolean(),
});

export const FastingStateSchema = z.object({
  enabled: z.boolean(),
  planId: FastingPlanIdSchema,
  activeStartTime: z.number().nullable(),
  history: z.array(FastingSessionRecordSchema).max(200),
});

export const V2BackupSchema = z.object({
  schemaVersion: z.literal(2),
  exportedAt: z.string(),
  appVersion: z.string(),
  profile: UserProfileSchema,
  meals: z.array(MealEntrySchema),
  dayExtras: z.array(
    z.object({
      date: DateStrSchema,
      burned: z.number().min(0).lte(LIMITS.maxNutrient),
      waterMl: z.number().min(0).lte(LIMITS.maxWaterMl).default(0),
    }),
  ),
  weights: z.array(WeightLogSchema),
  customFoods: z.array(CustomFoodSchema),
  foodUsage: z.record(z.string(), z.number().min(0)),
  foodEdits: z.record(z.string(), FoodEditOverrideSchema),
  photoIds: z.array(z.string()).optional(),
  cycleSettings: CycleSettingsSchema.optional(),
  bodyMeasurements: z.array(BodyMeasurementLogSchema).optional(),
  savedCustomRecipes: z.array(z.unknown()).optional(),
  mealPresets: z.array(MealPresetSchema).optional(),
  fastingState: FastingStateSchema.optional(),
});
