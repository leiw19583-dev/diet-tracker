import { describe, expect, it } from 'vitest';
import { BUILTIN_FOODS } from '../data/builtinFoods';
import {
  computeRecipeNutrition,
  FAT_LOSS_RECIPES,
  matchFatLossRecipes,
  normalizeIngredientName,
  parseFridgeInputText,
} from '../recipes/fatLossRecipes';
import {
  parseFreeformRecipeText,
  parseHowToCookCatalog,
  parseHowToCookMarkdown,
  searchHowToCookCatalog,
} from '../recipes/openRecipes';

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

  it('能解析开源 HowToCook 菜谱目录与单道 Markdown 并通过本地营养库核算热量', () => {
    const sampleReadme = `
- [菠菜炒鸡蛋](dishes/vegetable_dish/菠菜炒鸡蛋/菠菜炒鸡蛋.md)
- [拔丝土豆](dishes/vegetable_dish/拔丝土豆/拔丝土豆.md)
- [清蒸鲈鱼](dishes/aquatic/清蒸鲈鱼/清蒸鲈鱼.md)
`;
    const catalog = parseHowToCookCatalog(sampleReadme);
    expect(catalog).toHaveLength(3);
    const hits = searchHowToCookCatalog(catalog, ['鸡蛋']);
    expect(hits[0].name).toBe('菠菜炒鸡蛋');

    const sampleMd = `# 菠菜炒鸡蛋的做法
## 计算
* 菠菜 200 g
* 鸡蛋 2 个
* 食用油 10 g
## 操作
1. 菠菜焯水 30 秒沥干。
2. 锅刷少油滑炒鸡蛋和菠菜出锅。
`;
    const recipe = parseHowToCookMarkdown('菠菜炒鸡蛋', sampleMd, BUILTIN_FOODS);
    const nutrition = computeRecipeNutrition(recipe, BUILTIN_FOODS, 1);
    expect(recipe.ingredients.length).toBeGreaterThanOrEqual(3);
    expect(nutrition.totals.kcal).toBeGreaterThan(220);
    expect(nutrition.totals.kcal).toBeLessThan(350);
  });

  it('零权限自由文本解析器能把小布/小红书粘贴来的菜谱直接核算成带热量的标准卡', () => {
    const pasted = `黑椒香菇滑鸡胸
食材：鸡胸肉 150g、香菇 100g、西兰花 120g、食用油 5g
1. 鸡胸切片加生抽和黑胡椒抓匀腌5分钟。
2. 锅刷 5g 油翻炒鸡胸和香菇，加入焯好的西兰花出锅。`;
    const recipe = parseFreeformRecipeText(pasted, BUILTIN_FOODS);
    const nutrition = computeRecipeNutrition(recipe, BUILTIN_FOODS, 1);
    expect(recipe.name).toBe('黑椒香菇滑鸡胸');
    expect(recipe.ingredients.length).toBe(4);
    expect(recipe.steps.length).toBe(2);
    expect(nutrition.totals.p).toBeGreaterThan(35);
    expect(nutrition.totals.kcal).toBeGreaterThan(240);
    expect(nutrition.totals.kcal).toBeLessThan(380);
  });
});
