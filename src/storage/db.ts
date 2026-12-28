import Dexie, { type Table } from 'dexie';
import type {
  AiCacheRecord,
  BodyMeasurementLog,
  CycleSettings,
  DayExtra,
  FoodEditOverride,
  FoodItem,
  MealEntry,
  PhotoRecord,
  UserProfile,
  V2BackupPayload,
  WeightLog,
} from '../domain/types';
import type { FatLossRecipe } from '../domain/recipes/fatLossRecipes';
import { BUILTIN_FOODS } from '../domain/data/builtinFoods';
import { CHAIN_FOODS } from '../domain/data/chainFoods';
import { defaultProfile, round1 } from '../domain/nutrition/calculator';
import { todayStr } from '../domain/nutrition/dateUtils';
import { normalizeCycleSettings } from '../domain/wellness/cycleEngine';

export interface KeyValueRecord {
  key: string;
  value: unknown;
}

export interface FoodUsageRecord {
  foodId: string;
  count: number;
}

export interface FoodEditRecord extends FoodEditOverride {
  foodId: string;
}

export class WahawDB extends Dexie {
  meals!: Table<MealEntry, string>;
  dayExtras!: Table<DayExtra, string>;
  weights!: Table<WeightLog, string>;
  customFoods!: Table<FoodItem, string>;
  foodEdits!: Table<FoodEditRecord, string>;
  foodUsage!: Table<FoodUsageRecord, string>;
  photos!: Table<PhotoRecord, string>;
  aiCache!: Table<AiCacheRecord, string>;
  kv!: Table<KeyValueRecord, string>;

  constructor(name = 'wahaw-client-v2') {
    super(name);
    this.version(1).stores({
      meals: 'id, date, [date+meal], createdAt',
      dayExtras: 'date',
      weights: 'date',
      customFoods: 'id, name, barcode',
      foodEdits: 'foodId',
      foodUsage: 'foodId, count',
      photos: 'id, createdAt',
      aiCache: 'hash, createdAt',
      kv: 'key',
    });
  }
}

export const db = new WahawDB();

const PROFILE_KEY = 'user-profile';
const SAVED_RECIPES_KEY = 'saved-custom-recipes-v1';
const CYCLE_SETTINGS_KEY = 'cycle-care-v1';
const BODY_MEASUREMENTS_KEY = 'body-measurements-v1';

export async function getCycleSettings(sex: UserProfile['sex'] = 'female'): Promise<CycleSettings> {
  const row = await db.kv.get(CYCLE_SETTINGS_KEY);
  return normalizeCycleSettings(row?.value as Partial<CycleSettings> | undefined, sex);
}

export async function saveCycleSettings(settings: CycleSettings): Promise<CycleSettings> {
  const clean = normalizeCycleSettings(settings);
  await db.kv.put({ key: CYCLE_SETTINGS_KEY, value: clean });
  return clean;
}

export async function recordPeriodStart(date: string): Promise<CycleSettings> {
  const cur = await getCycleSettings();
  const nextStarts = Array.from(new Set([...cur.periodStarts, date])).sort();
  return saveCycleSettings({ ...cur, enabled: true, periodStarts: nextStarts });
}

export async function removePeriodStart(date: string): Promise<CycleSettings> {
  const cur = await getCycleSettings();
  return saveCycleSettings({
    ...cur,
    periodStarts: cur.periodStarts.filter((d) => d !== date),
  });
}

export async function getBodyMeasurements(): Promise<BodyMeasurementLog[]> {
  const row = await db.kv.get(BODY_MEASUREMENTS_KEY);
  if (!Array.isArray(row?.value)) return [];
  return [...(row.value as BodyMeasurementLog[])].sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveBodyMeasurement(entry: BodyMeasurementLog): Promise<BodyMeasurementLog[]> {
  const list = await getBodyMeasurements();
  const clean: BodyMeasurementLog = {
    date: entry.date,
    waistCm: entry.waistCm ? round1(entry.waistCm) : undefined,
    hipCm: entry.hipCm ? round1(entry.hipCm) : undefined,
    thighCm: entry.thighCm ? round1(entry.thighCm) : undefined,
    armCm: entry.armCm ? round1(entry.armCm) : undefined,
    note: entry.note?.trim() || undefined,
  };
  const next = [...list.filter((item) => item.date !== clean.date), clean].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  await db.kv.put({ key: BODY_MEASUREMENTS_KEY, value: next });
  return next;
}

export async function deleteBodyMeasurement(date: string): Promise<BodyMeasurementLog[]> {
  const list = await getBodyMeasurements();
  const next = list.filter((item) => item.date !== date);
  await db.kv.put({ key: BODY_MEASUREMENTS_KEY, value: next });
  return next;
}

export async function getSavedRecipes(): Promise<FatLossRecipe[]> {
  const row = await db.kv.get(SAVED_RECIPES_KEY);
  return Array.isArray(row?.value) ? (row.value as FatLossRecipe[]) : [];
}

export async function saveUserRecipe(recipe: FatLossRecipe): Promise<FatLossRecipe[]> {
  const list = await getSavedRecipes();
  const next = [recipe, ...list.filter((r) => r.id !== recipe.id)].slice(0, 60);
  await db.kv.put({ key: SAVED_RECIPES_KEY, value: next });
  return next;
}

export async function deleteUserRecipe(id: string): Promise<FatLossRecipe[]> {
  const list = await getSavedRecipes();
  const next = list.filter((r) => r.id !== id);
  await db.kv.put({ key: SAVED_RECIPES_KEY, value: next });
  return next;
}

export async function getProfile(): Promise<UserProfile> {
  const row = await db.kv.get(PROFILE_KEY);
  if (!row || typeof row.value !== 'object' || !row.value) return defaultProfile();
  return { ...defaultProfile(), ...(row.value as Partial<UserProfile>) };
}

export async function saveProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
  const current = await getProfile();
  const next: UserProfile = {
    ...current,
    ...patch,
    macroGoals: {
      ...current.macroGoals,
      ...(patch.macroGoals ?? {}),
    },
  };
  await db.kv.put({ key: PROFILE_KEY, value: next });
  return next;
}

export async function addMealEntry(entry: MealEntry): Promise<MealEntry> {
  await db.meals.put(entry);
  if (entry.foodId) {
    const existing = await db.foodUsage.get(entry.foodId);
    await db.foodUsage.put({ foodId: entry.foodId, count: (existing?.count ?? 0) + 1 });
  }
  return entry;
}

export async function updateMealEntry(id: string, patch: Partial<MealEntry>): Promise<void> {
  await db.meals.update(id, patch);
}

export async function deleteMealEntry(id: string): Promise<void> {
  const target = await db.meals.get(id);
  await db.meals.delete(id);
  if (target?.photoId) {
    const others = await db.meals.filter((m) => m.photoId === target.photoId).count();
    if (others === 0) {
      await db.photos.delete(target.photoId);
    }
  }
}

export async function upsertDayExtra(
  date: string,
  patch: Partial<Pick<DayExtra, 'burned' | 'waterMl'>>,
): Promise<DayExtra> {
  const prev = (await db.dayExtras.get(date)) ?? { date, burned: 0, waterMl: 0 };
  const next: DayExtra = {
    date,
    burned: patch.burned !== undefined ? round1(Math.max(0, patch.burned)) : prev.burned,
    waterMl: patch.waterMl !== undefined ? Math.round(Math.max(0, Math.min(10000, patch.waterMl))) : prev.waterMl,
  };
  await db.dayExtras.put(next);
  return next;
}

export async function logWeight(date: string, kg: number, note?: string): Promise<WeightLog> {
  const entry: WeightLog = { date, kg: round1(kg), note: note?.trim() || undefined };
  await db.weights.put(entry);
  const latest = await db.weights.orderBy('date').last();
  if (latest && latest.date === date) {
    await saveProfile({ weight: entry.kg });
  }
  return entry;
}

export async function deleteWeight(date: string): Promise<void> {
  await db.weights.delete(date);
}

export async function savePhoto(photo: PhotoRecord): Promise<string> {
  await db.photos.put(photo);
  return photo.id;
}

export async function getPhoto(id: string): Promise<PhotoRecord | undefined> {
  return db.photos.get(id);
}

export function mergeAllFoods(
  customFoods: ReadonlyArray<FoodItem>,
  edits: ReadonlyArray<FoodEditRecord>,
): FoodItem[] {
  const editMap = new Map(edits.map((e) => [e.foodId, e]));
  const base = [...BUILTIN_FOODS, ...CHAIN_FOODS].map((f) => {
    const ov = editMap.get(f.id);
    if (!ov) return f;
    return {
      ...f,
      kcal: ov.kcal,
      p: ov.p,
      c: ov.c,
      f: ov.f,
      unit: { name: ov.unitName, grams: ov.unitGrams },
      edited: true,
    };
  });
  return [...base, ...customFoods];
}

export async function getAllFoods(): Promise<FoodItem[]> {
  const [customFoods, edits] = await Promise.all([db.customFoods.toArray(), db.foodEdits.toArray()]);
  return mergeAllFoods(customFoods, edits);
}

export async function saveCustomFood(food: FoodItem): Promise<FoodItem> {
  await db.customFoods.put({ ...food, custom: true, source: 'custom' });
  return food;
}

export async function deleteCustomFood(id: string): Promise<void> {
  await db.customFoods.delete(id);
}

export async function saveFoodEdit(foodId: string, override: FoodEditOverride): Promise<void> {
  await db.foodEdits.put({ foodId, ...override });
}

export async function resetFoodEdit(foodId: string): Promise<void> {
  await db.foodEdits.delete(foodId);
}

export async function exportV2Payload(): Promise<{ payload: V2BackupPayload; photos: PhotoRecord[] }> {
  const [
    profile,
    meals,
    dayExtras,
    weights,
    customFoods,
    usageRows,
    editRows,
    photos,
    cycleSettings,
    bodyMeasurements,
  ] = await Promise.all([
    getProfile(),
    db.meals.toArray(),
    db.dayExtras.toArray(),
    db.weights.orderBy('date').toArray(),
    db.customFoods.toArray(),
    db.foodUsage.toArray(),
    db.foodEdits.toArray(),
    db.photos.toArray(),
    getCycleSettings(),
    getBodyMeasurements(),
  ]);

  const foodUsage: Record<string, number> = {};
  for (const row of usageRows) foodUsage[row.foodId] = row.count;

  const foodEdits: Record<string, FoodEditOverride> = {};
  for (const row of editRows) {
    const { foodId, ...rest } = row;
    foodEdits[foodId] = rest;
  }

  return {
    payload: {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appVersion: '2.1.0',
      profile,
      meals,
      dayExtras,
      weights,
      customFoods,
      foodUsage,
      foodEdits,
      photoIds: photos.map((p) => p.id),
      cycleSettings,
      bodyMeasurements,
    },
    photos,
  };
}

export async function restoreFromBackup(
  payload: V2BackupPayload,
  photos: PhotoRecord[] = [],
  options: { preserveExistingPhotosIfEmpty?: boolean } = {},
): Promise<void> {
  await db.transaction(
    'rw',
    [db.meals, db.dayExtras, db.weights, db.customFoods, db.foodEdits, db.foodUsage, db.photos, db.kv],
    async () => {
      await db.meals.clear();
      await db.dayExtras.clear();
      await db.weights.clear();
      await db.customFoods.clear();
      await db.foodEdits.clear();
      await db.foodUsage.clear();

      if (photos.length > 0 || !options.preserveExistingPhotosIfEmpty) {
        await db.photos.clear();
        if (photos.length > 0) await db.photos.bulkPut(photos);
      }

      await db.kv.put({ key: PROFILE_KEY, value: payload.profile });
      if (payload.cycleSettings) {
        await db.kv.put({
          key: CYCLE_SETTINGS_KEY,
          value: normalizeCycleSettings(payload.cycleSettings, payload.profile.sex),
        });
      }
      if (Array.isArray(payload.bodyMeasurements)) {
        await db.kv.put({ key: BODY_MEASUREMENTS_KEY, value: payload.bodyMeasurements });
      }
      if (payload.meals.length) await db.meals.bulkPut(payload.meals);
      if (payload.dayExtras.length) await db.dayExtras.bulkPut(payload.dayExtras);
      if (payload.weights.length) await db.weights.bulkPut(payload.weights);
      if (payload.customFoods.length) await db.customFoods.bulkPut(payload.customFoods);

      const usageRows = Object.entries(payload.foodUsage).map(([foodId, count]) => ({ foodId, count }));
      if (usageRows.length) await db.foodUsage.bulkPut(usageRows);

      const editRows = Object.entries(payload.foodEdits).map(([foodId, ed]) => ({ foodId, ...ed }));
      if (editRows.length) await db.foodEdits.bulkPut(editRows);
    },
  );
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.meals, db.dayExtras, db.weights, db.customFoods, db.foodEdits, db.foodUsage, db.photos, db.aiCache, db.kv],
    async () => {
      await Promise.all([
        db.meals.clear(),
        db.dayExtras.clear(),
        db.weights.clear(),
        db.customFoods.clear(),
        db.foodEdits.clear(),
        db.foodUsage.clear(),
        db.photos.clear(),
        db.aiCache.clear(),
        db.kv.clear(),
      ]);
    },
  );
}

/**
 * 写入演示体验数据（用于新用户快速体验或预览，用户可在设置页一键清空）
 */
export async function seedDemoData(): Promise<void> {
  const today = todayStr();
  const baseDate = new Date();
  const offsetStr = (d: number) => {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const weights: WeightLog[] = [
    { date: offsetStr(-17), kg: 61.8 },
    { date: offsetStr(-15), kg: 61.5 },
    { date: offsetStr(-13), kg: 61.7 },
    { date: offsetStr(-11), kg: 61.2 },
    { date: offsetStr(-9), kg: 60.9 },
    { date: offsetStr(-7), kg: 61.1 },
    { date: offsetStr(-5), kg: 60.6 },
    { date: offsetStr(-3), kg: 60.3 },
    { date: offsetStr(-1), kg: 60.1 },
    { date: today, kg: 59.8 },
  ];

  const meals: MealEntry[] = [
    {
      id: 'demo_b1',
      date: today,
      meal: 'breakfast',
      foodId: 'egg',
      name: '水煮鸡蛋',
      grams: 100,
      kcal: 144,
      p: 13.3,
      c: 2.8,
      f: 8.8,
      entrySource: 'food-db',
      createdAt: Date.now() - 28000000,
    },
    {
      id: 'demo_b2',
      date: today,
      meal: 'breakfast',
      foodId: 'milk',
      name: '纯牛奶',
      grams: 250,
      kcal: 135,
      p: 7.5,
      c: 8.5,
      f: 8.0,
      entrySource: 'food-db',
      createdAt: Date.now() - 27900000,
    },
    {
      id: 'demo_b3',
      date: today,
      meal: 'breakfast',
      foodId: 'whole_bread',
      name: '全麦面包',
      grams: 70,
      kcal: 172.2,
      p: 5.6,
      c: 31.5,
      f: 2.2,
      entrySource: 'food-db',
      createdAt: Date.now() - 27800000,
    },
    {
      id: 'demo_l1',
      date: today,
      meal: 'lunch',
      foodId: null,
      name: '黄焖鸡米饭（少油去皮）',
      grams: 462,
      kcal: 642,
      p: 35.8,
      c: 76.2,
      f: 21.4,
      entrySource: 'ai-photo',
      aiMeta: {
        dishName: '黄焖鸡米饭',
        cookingMethod: '焖炖',
        oilLevel: 'medium',
        minKcal: 578,
        maxKcal: 706,
        advice: '优质蛋白充足，主食占比略高，晚餐建议多补充绿叶蔬菜。',
        provider: '演示示例',
        ingredients: [
          { name: '鸡腿肉', grams: 150, kcal: 271.5, source: 'verified-local' },
          { name: '米饭', grams: 220, kcal: 255.2, source: 'verified-local' },
          { name: '香菇', grams: 40, kcal: 10.4, source: 'verified-local' },
          { name: '土豆', grams: 42, kcal: 34.0, source: 'verified-local' },
          { name: '食用油', grams: 8, kcal: 71.9, source: 'verified-local' },
        ],
      },
      createdAt: Date.now() - 12000000,
    },
    {
      id: 'demo_s1',
      date: today,
      meal: 'snack',
      foodId: 'apple',
      name: '红富士苹果',
      grams: 180,
      kcal: 95.4,
      p: 0.5,
      c: 24.3,
      f: 0.4,
      entrySource: 'food-db',
      createdAt: Date.now() - 4000000,
    },
  ];

  // 补充过去 12 天的历史摄入用于触发动态 TDEE 洞察展示
  for (let d = -12; d <= -1; d++) {
    const ds = offsetStr(d);
    const kcal = 1480 + ((Math.abs(d) * 73) % 240);
    meals.push({
      id: `demo_hist_${Math.abs(d)}`,
      date: ds,
      meal: 'lunch',
      foodId: null,
      name: '全天均衡饮食记录',
      grams: 950,
      kcal,
      p: 96,
      c: 175,
      f: 44,
      entrySource: 'manual',
      createdAt: Date.now() + d * 86400000,
    });
  }

  await db.transaction('rw', [db.kv, db.meals, db.weights, db.dayExtras], async () => {
    await db.kv.put({
      key: PROFILE_KEY,
      value: {
        sex: 'female',
        age: 25,
        height: 164,
        weight: 59.8,
        targetWeight: 54,
        goalType: 'lose',
        calorieGoal: 1550,
        macroGoals: { p: 0, c: 0, f: 0 },
        waterGoalMl: 2000,
        setupDone: true,
      } satisfies UserProfile,
    });
    await db.weights.bulkPut(weights);
    await db.meals.bulkPut(meals);
    await db.dayExtras.put({ date: today, burned: 210, waterMl: 1250 });
    await db.kv.put({
      key: CYCLE_SETTINGS_KEY,
      value: {
        enabled: true,
        cycleLength: 28,
        periodLength: 5,
        periodStarts: [offsetStr(-10)],
      } satisfies CycleSettings,
    });
    await db.kv.put({
      key: BODY_MEASUREMENTS_KEY,
      value: [
        { date: offsetStr(-17), waistCm: 71.2, hipCm: 94.0, thighCm: 53.5, armCm: 26.8 },
        { date: offsetStr(-11), waistCm: 70.3, hipCm: 93.5, thighCm: 52.9, armCm: 26.5 },
        { date: offsetStr(-5), waistCm: 69.2, hipCm: 93.0, thighCm: 52.3, armCm: 26.1 },
        { date: today, waistCm: 68.4, hipCm: 92.6, thighCm: 51.8, armCm: 25.8 },
      ] satisfies BodyMeasurementLog[],
    });
  });
}
