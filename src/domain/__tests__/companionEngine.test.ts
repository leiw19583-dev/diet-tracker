import { describe, expect, it } from 'vitest';
import {
  buildCompanionSnapshot,
  computeLifetimeExp,
  resolveCompanionStage,
} from '../companion/companionEngine';
import type { CompanionConfig, ComputedGoals, MealEntry } from '../types';

const DEMO_GOALS: ComputedGoals = {
  calorieGoal: 1500,
  p: 100,
  c: 150,
  f: 50,
  bmr: 1450,
  tdeeEstimate: 1950,
};

const BASE_CONFIG: CompanionConfig = {
  characterId: 'egg',
  mode: 'strict',
  petBonusExp: 0,
  lastPetDate: '',
  petCountOnDate: 0,
};

function makeMeal(date: string, kcal: number, p = 30): MealEntry {
  return {
    id: `m_${date}_${kcal}`,
    date,
    meal: 'lunch',
    foodId: null,
    name: '测试餐',
    grams: 300,
    kcal,
    p,
    c: 60,
    f: 15,
    createdAt: Date.now(),
  };
}

describe('伴侣养成引擎（双模式成长 / 软惩罚 / 运动赎罪翻盘）', () => {
  it('铁血自律模式下热量超标触发圆滚滚软惩罚与运动赎罪任务，记录运动消耗后立即翻盘', () => {
    const meals = [makeMeal('2026-12-28', 1900, 80)];

    // 1. 刚超标：净热量 1900 > 1575 (1500*1.05)，触发软惩罚 chubby + 赎罪任务
    const overSnap = buildCompanionSnapshot({
      config: { ...BASE_CONFIG, mode: 'strict' },
      selectedDate: '2026-12-28',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: [],
      allWeights: [],
    });

    expect(overSnap.penaltyActive).toBe(true);
    expect(overSnap.visualState).toBe('chubby');
    expect(overSnap.badgeLocked).toBe(true);
    expect(overSnap.shieldPoints).toBeLessThan(3);
    expect(overSnap.redemptionQuest).not.toBeNull();
    expect(overSnap.redemptionQuest!.needBurnKcal).toBe(400);

    // 2. 补记 350 大卡运动消耗：净热量 1550 <= 1575，立刻解除惩罚并触发翻盘状态！
    const redeemedSnap = buildCompanionSnapshot({
      config: { ...BASE_CONFIG, mode: 'strict' },
      selectedDate: '2026-12-28',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: [{ date: '2026-12-28', burned: 350, waterMl: 1800 }],
      allWeights: [],
    });

    expect(redeemedSnap.penaltyActive).toBe(false);
    expect(redeemedSnap.isRedeemedToday).toBe(true);
    expect(redeemedSnap.visualState).toBe('workout');
    expect(redeemedSnap.badgeLocked).toBe(false);
    expect(redeemedSnap.shieldPoints).toBe(3);
    expect(redeemedSnap.totalExp).toBeGreaterThan(overSnap.totalExp);
  });

  it('治愈成长模式下即使热量超标也不处罚、不扣元气盾、不锁徽章', () => {
    const meals = [makeMeal('2026-12-28', 1950, 60)];
    const healingSnap = buildCompanionSnapshot({
      config: { ...BASE_CONFIG, characterId: 'shiba', mode: 'healing' },
      selectedDate: '2026-12-28',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: [],
      allWeights: [],
    });

    expect(healingSnap.character.id).toBe('shiba');
    expect(healingSnap.penaltyActive).toBe(false);
    expect(healingSnap.visualState).not.toBe('chubby');
    expect(healingSnap.shieldPoints).toBe(3);
    expect(healingSnap.badgeLocked).toBe(false);
  });

  it('完成今日多项任务触发闪耀进化态，并能跨天累计成长升级', () => {
    const meals = [
      makeMeal('2026-12-26', 1400, 90),
      makeMeal('2026-12-27', 1420, 85),
      makeMeal('2026-12-28', 1450, 85),
    ];
    const extras = [
      { date: '2026-12-26', burned: 150, waterMl: 1800 },
      { date: '2026-12-27', burned: 150, waterMl: 1800 },
      { date: '2026-12-28', burned: 120, waterMl: 1800 },
    ];

    const exp = computeLifetimeExp({
      config: BASE_CONFIG,
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: extras,
      allWeights: [{ date: '2026-12-28', kg: 68 }],
    });
    const stageInfo = resolveCompanionStage(exp);
    expect(stageInfo.stage.level).toBeGreaterThanOrEqual(3);

    const snap = buildCompanionSnapshot({
      config: BASE_CONFIG,
      selectedDate: '2026-12-28',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: extras,
      allWeights: [{ date: '2026-12-28', kg: 68 }],
    });
    expect(snap.completedQuestCount).toBe(4);
    expect(snap.visualState).toBe('evolved');
  });

  it('经期暖护缓冲会同步放宽伴侣热量上限，避免卡片提示放宽而伴侣却触发超标惩罚', () => {
    const meals = [makeMeal('2026-12-03', 1620, 90)];
    const cycleSettings = {
      enabled: true,
      cycleLength: 28,
      periodLength: 5,
      periodStarts: ['2026-12-01'],
    };

    // 无经期护航：1620 > 1500 * 1.05 (1575) -> 触发铁血超标圆球
    const withoutCycle = buildCompanionSnapshot({
      config: { ...BASE_CONFIG, mode: 'strict' },
      selectedDate: '2026-12-03',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: [],
      allWeights: [],
    });
    expect(withoutCycle.penaltyActive).toBe(true);
    expect(withoutCycle.visualState).toBe('chubby');

    // 开启经期护航：经期 +100 缓冲后有效预算 1600，触发阈值 1680 -> 不再误判超标
    const withCycle = buildCompanionSnapshot({
      config: { ...BASE_CONFIG, mode: 'strict' },
      selectedDate: '2026-12-03',
      goals: DEMO_GOALS,
      waterGoalMl: 2000,
      allMeals: meals,
      allDayExtras: [],
      allWeights: [],
      cycleSettings,
    });
    expect(withCycle.budgetLimitKcal).toBe(1600);
    expect(withCycle.penaltyActive).toBe(false);
    expect(withCycle.visualState).not.toBe('chubby');
  });
});
