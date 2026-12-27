import { describe, expect, it } from 'vitest';
import { BUILTIN_FOODS, BUILTIN_FOOD_MAP } from '../data/builtinFoods';
import { CHAIN_BRANDS, CHAIN_FOODS } from '../data/chainFoods';
import {
  bmiLabel,
  calcBmi,
  calcGoals,
  remainingCalories,
  scaleNutrients,
  sumNutrients,
} from '../nutrition/calculator';
import { estimateDish, usedDishFoodIds } from '../nutrition/dishEstimator';
import { exchangeEstimate } from '../nutrition/exchange';
import {
  computeEwmaWeights,
  estimateAdaptiveTdee,
  trendWeightChange,
  weightSeries,
} from '../science/tdee';

describe('内置与连锁食物库完整性', () => {
  it('包含全部 289 种基础食材与 9 品牌 208 条连锁菜品', () => {
    expect(BUILTIN_FOODS.length).toBe(289);
    expect(CHAIN_BRANDS.length).toBe(9);
    expect(CHAIN_FOODS.length).toBe(208);

    for (const f of [...BUILTIN_FOODS, ...CHAIN_FOODS]) {
      expect(f.name.trim().length).toBeGreaterThan(0);
      expect(f.kcal).toBeGreaterThanOrEqual(0);
      expect(f.kcal).toBeLessThanOrEqual(1000);
      expect(f.p).toBeLessThanOrEqual(100);
      expect(f.c).toBeLessThanOrEqual(100);
      expect(f.f).toBeLessThanOrEqual(100);
      expect(f.unit.grams).toBeGreaterThan(0);
    }
  });

  it('规则拆解引擎引用的全部食物 ID 均存在于基础食材库', () => {
    for (const id of usedDishFoodIds()) {
      expect(BUILTIN_FOOD_MAP.has(id)).toBe(true);
    }
  });
});

describe('营养计算与离线估算', () => {
  it('正确计算减脂热量目标与三大营养素', () => {
    const g = calcGoals({
      sex: 'female',
      age: 26,
      height: 165,
      weight: 60,
      goalType: 'lose',
      calorieGoal: 0,
    });
    expect(g.calorieGoal).toBeGreaterThanOrEqual(1200);
    expect(g.p).toBeGreaterThan(50);
    expect(remainingCalories(1500, 1200, 200)).toBe(500);
  });

  it('按克数精确缩放与加总营养素', () => {
    const rice = BUILTIN_FOOD_MAP.get('rice')!;
    const scaled = scaleNutrients(rice, 150);
    expect(scaled.kcal).toBe(174);
    const total = sumNutrients([scaled, { kcal: 144, p: 13.3, c: 2.8, f: 8.8 }]);
    expect(total.kcal).toBe(318);
  });

  it('离线按食材拆解中餐菜名并支持克数缩放', () => {
    const full = estimateDish('沙县鸡腿饭');
    expect(full).not.toBeNull();
    expect(full!.grams).toBe(408);
    expect(full!.kcal).toBeGreaterThan(600);

    const smaller = estimateDish('沙县鸡腿饭', 300);
    expect(smaller!.grams).toBe(300);
    expect(smaller!.kcal).toBeLessThan(full!.kcal);

    // 鱼香肉丝不含鱼
    const yuxiang = estimateDish('鱼香肉丝');
    expect(yuxiang!.parts.some((p) => p.name.includes('鱼'))).toBe(false);
  });

  it('未知菜品按 T/CNSS 020-2023 食物交换份兜底估算', () => {
    const ex = exchangeEstimate('秘制清蒸鳕鱼', 180);
    expect(ex).not.toBeNull();
    expect(ex!.kcal).toBe(180);
    expect(calcBmi(165, 55)).toBe(20.2);
    expect(bmiLabel(20.2).label).toBe('正常');
  });
});

describe('科学减脂引擎（EWMA 与动态 TDEE）', () => {
  it('EWMA 曲线有效平滑单日水分抖动', () => {
    const raw = [
      { date: '2026-12-01', kg: 62.0 },
      { date: '2026-12-02', kg: 62.6 }, // 水分突增
      { date: '2026-12-03', kg: 61.7 },
      { date: '2026-12-04', kg: 61.5 },
      { date: '2026-12-05', kg: 61.3 },
    ];
    const ewma = computeEwmaWeights(raw, 0.22);
    expect(ewma[1].trendKg).toBeLessThan(62.2);
    expect(ewma[4].trendKg).toBeLessThan(ewma[0].trendKg);
    expect(weightSeries(raw, 3, '2026-12-05').length).toBe(3);
    expect(trendWeightChange(raw, 5, '2026-12-05')!).toBeLessThan(0);
  });

  it('在满足连续记录天数时准确反推动态 TDEE，记录不足时安全返回 null', () => {
    const weights = Array.from({ length: 14 }, (_, i) => ({
      date: `2026-12-${String(i + 1).padStart(2, '0')}`,
      kg: Number((62.0 - i * 0.08).toFixed(1)),
    }));
    const intakes = Array.from({ length: 14 }, (_, i) => ({
      date: `2026-12-${String(i + 1).padStart(2, '0')}`,
      kcal: 1500,
      burned: 0,
    }));

    expect(estimateAdaptiveTdee(weights.slice(0, 3), intakes.slice(0, 3), 'lose', '2026-12-14')).toBeNull();

    const res = estimateAdaptiveTdee(weights, intakes, 'lose', '2026-12-14', 21);
    expect(res).not.toBeNull();
    // 体重在下降，说明真实消耗高于 1500 摄入
    expect(res!.tdee).toBeGreaterThan(1750);
    expect(res!.weeklyDeltaKg).toBeLessThan(0);
    expect(res!.suggestedGoalKcal).toBeGreaterThanOrEqual(1200);
  });
});
