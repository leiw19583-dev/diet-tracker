import type {
  DayExtra,
  FoodEditOverride,
  FoodItem,
  MealEntry,
  MealKey,
  UserProfile,
  V2BackupPayload,
  WeightLog,
} from '../types';
import { MEAL_KEYS } from '../types';
import { LIMITS, PHOTO_ID_RE } from '../schemas';
import { clamp, defaultProfile, newId, round1, safeNum } from '../nutrition/calculator';
import { isValidDate } from '../nutrition/dateUtils';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export interface MigrationResult {
  ok: true;
  payload: V2BackupPayload;
  summary: {
    mealCount: number;
    weightCount: number;
    customFoodCount: number;
    editedFoodCount: number;
    dayCount: number;
  };
}

export interface MigrationFailure {
  ok: false;
  error: string;
}

/**
 * 100% 兼容导入 wahaw v1.x（localStorage 键 diet-tracker-v1 / wahaw-备份-YYYY-MM-DD.json）
 */
export function parseV1Backup(raw: unknown): MigrationResult | MigrationFailure {
  if (!isPlainObject(raw)) {
    return { ok: false, error: '备份文件格式不对，应为一个 JSON 对象。' };
  }
  if (!isPlainObject(raw.profile)) return { ok: false, error: '备份中缺少个人资料（profile）。' };
  if (!isPlainObject(raw.days)) return { ok: false, error: '备份中缺少饮食记录（days）。' };
  if (!Array.isArray(raw.weights)) return { ok: false, error: '备份中的体重记录格式不对。' };
  if (!Array.isArray(raw.foods)) return { ok: false, error: '备份中的自定义食物格式不对。' };
  if (!isPlainObject(raw.foodUsage)) return { ok: false, error: '备份中的食物使用次数格式不对。' };

  const base = defaultProfile();
  const pRaw = raw.profile;
  const mgRaw = isPlainObject(pRaw.macroGoals) ? pRaw.macroGoals : {};
  const profile: UserProfile = {
    sex: pRaw.sex === 'male' ? 'male' : 'female',
    age: Math.round(clamp(safeNum(pRaw.age, base.age), 10, 100)),
    height: round1(clamp(safeNum(pRaw.height, base.height), 100, 250)),
    weight: round1(clamp(safeNum(pRaw.weight, base.weight), LIMITS.minWeight, LIMITS.maxWeight)),
    targetWeight: round1(
      clamp(safeNum(pRaw.targetWeight, base.targetWeight), LIMITS.minWeight, LIMITS.maxWeight),
    ),
    goalType:
      pRaw.goalType === 'maintain' || pRaw.goalType === 'gain' ? pRaw.goalType : 'lose',
    calorieGoal: Math.round(clamp(safeNum(pRaw.calorieGoal, 0), 0, 8000)),
    macroGoals: {
      p: round1(clamp(safeNum(mgRaw.p, 0), 0, 2000)),
      c: round1(clamp(safeNum(mgRaw.c, 0), 0, 2000)),
      f: round1(clamp(safeNum(mgRaw.f, 0), 0, 2000)),
    },
    waterGoalMl: base.waterGoalMl,
    setupDone: typeof pRaw.setupDone === 'boolean' ? pRaw.setupDone : true,
  };

  const meals: MealEntry[] = [];
  const dayExtras: DayExtra[] = [];
  const dates = Object.keys(raw.days).sort();

  for (const date of dates) {
    if (!isValidDate(date)) return { ok: false, error: `备份中有无效日期：${date}` };
    const dayObj = raw.days[date];
    if (!isPlainObject(dayObj) || !isPlainObject(dayObj.meals)) {
      return { ok: false, error: `${date} 的饮食记录格式不对。` };
    }
    const burned = dayObj.burned === undefined ? 0 : safeNum(dayObj.burned, -1);
    if (burned < 0 || burned > LIMITS.maxNutrient) {
      return { ok: false, error: `${date} 的运动消耗数值异常。` };
    }
    if (burned > 0) {
      dayExtras.push({ date, burned: round1(burned), waterMl: 0 });
    }

    for (const mealKey of MEAL_KEYS) {
      const list = dayObj.meals[mealKey];
      if (!Array.isArray(list)) {
        return { ok: false, error: `${date} 缺少 ${mealKey} 餐次数组。` };
      }
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!isPlainObject(item)) {
          return { ok: false, error: `${date} 有一条记录格式错误。` };
        }
        const name = typeof item.name === 'string' ? item.name.trim().slice(0, LIMITS.maxName) : '';
        const grams = safeNum(item.grams, NaN);
        const kcal = safeNum(item.kcal, NaN);
        const p = safeNum(item.p, NaN);
        const c = safeNum(item.c, NaN);
        const f = safeNum(item.f, NaN);
        if (
          !name ||
          !(grams > 0 && grams <= LIMITS.maxGrams) ||
          !(kcal >= 0 && kcal <= LIMITS.maxNutrient) ||
          !(p >= 0 && p <= LIMITS.maxNutrient) ||
          !(c >= 0 && c <= LIMITS.maxNutrient) ||
          !(f >= 0 && f <= LIMITS.maxNutrient)
        ) {
          return { ok: false, error: `${date} 有一条饮食记录数值越界或不完整。` };
        }
        const photoId =
          typeof item.photo === 'string' && PHOTO_ID_RE.test(item.photo) ? item.photo : undefined;

        meals.push({
          id: typeof item.id === 'string' && item.id.trim() ? item.id : newId('m'),
          date,
          meal: mealKey as MealKey,
          foodId: typeof item.foodId === 'string' ? item.foodId : null,
          name,
          grams: round1(grams),
          kcal: round1(kcal),
          p: round1(p),
          c: round1(c),
          f: round1(f),
          photoId,
          entrySource: typeof item.foodId === 'string' ? 'food-db' : 'manual',
          createdAt: Date.now() - (dates.length - dates.indexOf(date)) * 1000 + i,
        });
      }
    }
  }

  const seenWeightDates = new Set<string>();
  const weights: WeightLog[] = [];
  for (const w of raw.weights) {
    if (!isPlainObject(w) || typeof w.date !== 'string' || !isValidDate(w.date) || !isFiniteNum(w.kg)) {
      return { ok: false, error: '备份中有一条体重记录不正确。' };
    }
    if (w.kg < LIMITS.minWeight || w.kg > LIMITS.maxWeight) {
      return { ok: false, error: `体重记录 ${w.date} 超出合理范围（30–300 公斤）。` };
    }
    if (seenWeightDates.has(w.date)) {
      return { ok: false, error: `备份里 ${w.date} 存在重复体重记录。` };
    }
    seenWeightDates.add(w.date);
    weights.push({ date: w.date, kg: round1(w.kg) });
  }
  weights.sort((a, b) => a.date.localeCompare(b.date));

  const customFoods: FoodItem[] = [];
  for (const cf of raw.foods) {
    if (!isPlainObject(cf)) return { ok: false, error: '备份中有一条自定义食物格式不对。' };
    const name = typeof cf.name === 'string' ? cf.name.trim().slice(0, LIMITS.maxName) : '';
    const kcal = safeNum(cf.kcal, NaN);
    const p = safeNum(cf.p, NaN);
    const c = safeNum(cf.c, NaN);
    const f = safeNum(cf.f, NaN);
    if (
      !name ||
      !(kcal >= 0 && kcal <= LIMITS.maxFoodKcal) ||
      !(p >= 0 && p <= LIMITS.maxFoodMacro) ||
      !(c >= 0 && c <= LIMITS.maxFoodMacro) ||
      !(f >= 0 && f <= LIMITS.maxFoodMacro)
    ) {
      return { ok: false, error: `自定义食物「${name || '未知'}」数据异常。` };
    }
    const unitObj = isPlainObject(cf.unit) ? cf.unit : {};
    const unitName =
      typeof unitObj.name === 'string' && unitObj.name.trim()
        ? unitObj.name.trim().slice(0, 10)
        : '份';
    const unitGrams = safeNum(unitObj.grams, 100);
    customFoods.push({
      id: typeof cf.id === 'string' && cf.id ? cf.id : newId('c'),
      name,
      category: '自定义',
      kcal: round1(kcal),
      p: round1(p),
      c: round1(c),
      f: round1(f),
      unit: { name: unitName, grams: unitGrams > 0 ? round1(clamp(unitGrams, 1, LIMITS.maxGrams)) : 100 },
      custom: true,
      source: 'custom',
    });
  }

  const foodUsage: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw.foodUsage)) {
    if (isFiniteNum(v) && v >= 0) foodUsage[k] = Math.round(v);
  }

  const foodEdits: Record<string, FoodEditOverride> = {};
  if (raw.foodEdits !== undefined) {
    if (!isPlainObject(raw.foodEdits)) {
      return { ok: false, error: '备份中的内置食物修改记录格式不对。' };
    }
    for (const [id, ed] of Object.entries(raw.foodEdits)) {
      if (!isPlainObject(ed)) return { ok: false, error: `食物修改记录 ${id} 格式不对。` };
      const kcal = safeNum(ed.kcal, NaN);
      const p = safeNum(ed.p, NaN);
      const c = safeNum(ed.c, NaN);
      const f = safeNum(ed.f, NaN);
      if (
        !(kcal >= 0 && kcal <= LIMITS.maxFoodKcal) ||
        !(p >= 0 && p <= LIMITS.maxFoodMacro) ||
        !(c >= 0 && c <= LIMITS.maxFoodMacro) ||
        !(f >= 0 && f <= LIMITS.maxFoodMacro)
      ) {
        return { ok: false, error: `食物修改记录 ${id} 数值超限。` };
      }
      foodEdits[id] = {
        kcal: round1(kcal),
        p: round1(p),
        c: round1(c),
        f: round1(f),
        unitName:
          typeof ed.unitName === 'string' && ed.unitName.trim()
            ? ed.unitName.trim().slice(0, 10)
            : '份',
        unitGrams:
          isFiniteNum(ed.unitGrams) && ed.unitGrams > 0 && ed.unitGrams <= LIMITS.maxGrams
            ? round1(ed.unitGrams)
            : 100,
      };
    }
  }

  return {
    ok: true,
    payload: {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appVersion: '2.0.0-migrated-from-v1',
      profile,
      meals,
      dayExtras,
      weights,
      customFoods,
      foodUsage,
      foodEdits,
    },
    summary: {
      mealCount: meals.length,
      weightCount: weights.length,
      customFoodCount: customFoods.length,
      editedFoodCount: Object.keys(foodEdits).length,
      dayCount: dates.length,
    },
  };
}
