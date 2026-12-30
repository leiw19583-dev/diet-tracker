import type { MealEntry, MealKey, MealPreset, MealPresetItem } from '../types';
import { newId, round1, sumNutrients } from './calculator';

/**
 * 将一组餐食记录打包为可 1 秒复记的「常吃套餐」
 */
export function buildMealPresetFromEntries(
  name: string,
  entries: ReadonlyArray<MealEntry>,
  defaultMeal?: MealKey,
): MealPreset {
  const items: MealPresetItem[] = entries.map((e) => ({
    name: e.name,
    foodId: e.foodId,
    grams: round1(e.grams),
    kcal: round1(e.kcal),
    p: round1(e.p),
    c: round1(e.c),
    f: round1(e.f),
  }));
  const sum = sumNutrients(items);
  return {
    id: newId('preset_'),
    name: name.trim().slice(0, 60) || '我的常吃套餐',
    defaultMeal,
    items,
    totalKcal: sum.kcal,
    totalP: sum.p,
    totalC: sum.c,
    totalF: sum.f,
    useCount: 0,
    createdAt: Date.now(),
  };
}

/**
 * 将「常吃套餐」展开为指定日期与餐次的新饮食条目列表
 */
export function expandMealPresetToEntries(
  preset: MealPreset,
  date: string,
  meal: MealKey,
): MealEntry[] {
  const baseTs = Date.now();
  return preset.items.map((item, idx) => ({
    id: newId('m'),
    date,
    meal,
    foodId: item.foodId,
    name: item.name,
    grams: item.grams,
    kcal: item.kcal,
    p: item.p,
    c: item.c,
    f: item.f,
    entrySource: 'food-db',
    createdAt: baseTs + idx,
  }));
}
