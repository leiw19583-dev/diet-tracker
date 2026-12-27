import { describe, expect, it } from 'vitest';
import { BUILTIN_FOODS } from '../data/builtinFoods';
import {
  computeRecipeNutrition,
  FAT_LOSS_RECIPES,
  matchFatLossRecipes,
  normalizeIngredientName,
  parseFridgeInputText,
} from '../recipes/fatLossRecipes';

describe('懒人减脂餐做法匹配与确定性热量核算引擎', () => {
  it('内置 20 道减脂餐均能通过本地营养库精准核算出合理热量与蛋白质', () => {
    expect(FAT_LOSS_RECIPES.length).toBeGreaterThanOrEqual(20);
    for (const recipe of FAT_LOSS_RECIPES) {
      const res = computeRecipeNutrition(recipe, BUILTIN_FOODS, 1);
      expect(res.totals.kcal).toBeGreaterThan(100);
      expect(res.totals.kcal).toBeLessThan(650);
      expect(res.totals.p).toBeGreaterThan(8);
      expect(res.ingredients.every((i) => i.grounded)).toBe(true);
    }
  });

  it('支持同义词归一化与多分隔符输入，并把全齐菜谱排在最前', () => {
    expect(normalizeIngredientName('西红柿')).toBe('番茄');
    expect(normalizeIngredientName('大虾')).toBe('虾仁');
    expect(parseFridgeInputText('西红柿、鸡蛋 豆腐')).toEqual(['番茄', '鸡蛋', '嫩豆腐']);

    const matches = matchFatLossRecipes({
      selectedIngredients: ['西红柿', '鸡蛋', '豆腐'],
      allFoods: BUILTIN_FOODS,
    });

    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].recipe.id).toBe('r_tomato_egg_tofu');
    expect(matches[0].missingCore).toHaveLength(0);
    expect(matches[0].matchedCore).toHaveLength(3);
  });

  it('份量倍率调节（0.7x 轻食 / 1.3x 饱腹）按比例精确重算克数与总热量', () => {
    const recipe = FAT_LOSS_RECIPES[0];
    const light = computeRecipeNutrition(recipe, BUILTIN_FOODS, 0.7);
    const std = computeRecipeNutrition(recipe, BUILTIN_FOODS, 1.0);
    const big = computeRecipeNutrition(recipe, BUILTIN_FOODS, 1.3);

    expect(light.totals.kcal).toBeLessThan(std.totals.kcal);
    expect(big.totals.kcal).toBeGreaterThan(std.totals.kcal);
    expect(light.totalGrams).toBeLessThan(std.totalGrams);
  });
});
