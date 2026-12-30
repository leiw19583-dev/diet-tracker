import { describe, expect, it, vi } from 'vitest';
import {
  AI_PROVIDER_PRESETS,
  clearVisionModelAvailabilityCache,
  normalizeAiProviderConfig,
} from '../vision/providers';
import { checkAiChefAvailability, describeAiChefModel } from '../recipes/fatLossRecipes';
import { analyzeCycleOnDate, getPeriodDateSet } from '../wellness/cycleEngine';
import { summarizeMeasurements } from '../wellness/measurements';
import {
  buildFinishedFastingRecord,
  defaultFastingState,
  evaluateFastingStatus,
} from '../wellness/fastingEngine';
import { applyCycleCalorieBuffer, calcGoals } from '../nutrition/calculator';
import { buildMealPresetFromEntries, expandMealPresetToEntries } from '../nutrition/mealPresets';

describe('精简供应商与 AI 厨神前置检测', () => {
  it('仅保留智谱开放平台与硅基流动两家供应商，且自动兼容旧配置平滑迁移', () => {
    expect(AI_PROVIDER_PRESETS.map((p) => p.id)).toEqual(['zhipu', 'siliconflow']);

    const migrated = normalizeAiProviderConfig({
      provider: 'ollama' as unknown as 'zhipu',
      apiKey: '',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5vl:7b',
    });
    expect(migrated.provider).toBe('zhipu');
    expect(migrated.model).toBe('glm-4.6v-flash');
  });

  it('AI 厨神前置检测可拦截空 Key、智谱 API Key ID 误填并验证连通性', async () => {
    clearVisionModelAvailabilityCache();

    const emptyRes = await checkAiChefAvailability({
      provider: 'zhipu',
      apiKey: '',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    });
    expect(emptyRes.status).toBe('unavailable');
    expect(emptyRes.reason).toContain('API Key');

    const badKeyIdRes = await checkAiChefAvailability({
      provider: 'zhipu',
      apiKey: 'b2af2508faac40218093c9d8c9d5adc1',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    });
    expect(badKeyIdRes.status).toBe('unavailable');
    expect(badKeyIdRes.reason).toContain('API Key ID');

    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const okRes = await checkAiChefAvailability(
      {
        provider: 'zhipu',
        apiKey: 'validkeyid.secret123',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
      },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(okRes.status).toBe('available');
    expect(okRes.summary.modelId).toBe('glm-4-flash');
    expect(describeAiChefModel({
      provider: 'zhipu',
      apiKey: 'validkeyid.secret123',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    }).isFree).toBe(true);
  });
});

describe('生理期智能护航与身材围度追踪', () => {
  it('准确识别经期、减脂黄金周、排卵期与黄体期并生成经期水肿带日期集合', () => {
    const settings = {
      enabled: true,
      cycleLength: 28,
      periodLength: 5,
      periodStarts: ['2026-12-01'],
    };

    const periodDay = analyzeCycleOnDate(settings, '2026-12-03')!;
    expect(periodDay.phase).toBe('period');
    expect(periodDay.cycleDay).toBe(3);
    expect(periodDay.extraKcalBuffer).toBe(100);

    const goldenDay = analyzeCycleOnDate(settings, '2026-12-10')!;
    expect(goldenDay.phase).toBe('follicular');
    expect(goldenDay.badge).toContain('黄金周');

    const ovDay = analyzeCycleOnDate(settings, '2026-12-14')!;
    expect(ovDay.phase).toBe('ovulation');

    const lutealDay = analyzeCycleOnDate(settings, '2026-12-23')!;
    expect(lutealDay.phase).toBe('luteal');
    expect(lutealDay.extraKcalBuffer).toBe(60);

    const band = getPeriodDateSet(settings, ['2026-12-01', '2026-12-05', '2026-12-06', '2026-12-29']);
    expect(band.has('2026-12-01')).toBe(true);
    expect(band.has('2026-12-05')).toBe(true);
    expect(band.has('2026-12-06')).toBe(false);
    expect(band.has('2026-12-29')).toBe(true);
  });

  it('精准汇总四维身材围度变化量与腰臀比 WHR', () => {
    const summary = summarizeMeasurements(
      [
        { date: '2026-12-01', waistCm: 71.2, hipCm: 94.0, thighCm: 53.5, armCm: 26.8 },
        { date: '2026-12-20', waistCm: 68.4, hipCm: 92.6, thighCm: 51.8, armCm: 25.8 },
      ],
      'female',
    );

    expect(summary.metrics.waistCm.delta).toBe(-2.8);
    expect(summary.metrics.thighCm.delta).toBe(-1.7);
    expect(summary.whr?.ratio).toBe(0.74);
    expect(summary.whr?.label).toBe('理想轻盈曲线');
    expect(summary.totalDeltaCm).toBe(-6.9);
  });
});

describe('v2.2.1 新增高留存能力：活动量档位、经期缓冲、常吃套餐与 16+8 轻断食', () => {
  it('日常活动量档位按科学系数调整 TDEE 与每日热量预算，缺省兼容轻度活动', () => {
    const base = { sex: 'female' as const, age: 25, height: 165, weight: 58, goalType: 'lose' as const };
    const defaultG = calcGoals(base);
    const sedentaryG = calcGoals({ ...base, activityLevel: 'sedentary' });
    const lightG = calcGoals({ ...base, activityLevel: 'light' });
    const moderateG = calcGoals({ ...base, activityLevel: 'moderate' });
    const activeG = calcGoals({ ...base, activityLevel: 'active' });

    expect(defaultG.tdeeEstimate).toBe(lightG.tdeeEstimate);
    expect(sedentaryG.tdeeEstimate).toBeLessThan(lightG.tdeeEstimate);
    expect(lightG.tdeeEstimate).toBeLessThan(moderateG.tdeeEstimate);
    expect(moderateG.tdeeEstimate).toBeLessThan(activeG.tdeeEstimate);

    const buffered = applyCycleCalorieBuffer(lightG, 100);
    expect(buffered.calorieGoal).toBe(lightG.calorieGoal + 100);
  });

  it('16+8 轻断食引擎正确计算阶段、进度、达标状态与过滤 10 分钟内误触', () => {
    const start = new Date('2026-12-30T20:00:00+08:00').getTime();
    const activeState = {
      ...defaultFastingState(),
      planId: '16_8' as const,
      activeStartTime: start,
    };

    const at5m = buildFinishedFastingRecord(activeState, start + 5 * 60 * 1000);
    expect(at5m).toBeNull();

    const at13h = evaluateFastingStatus(activeState, start + 13 * 3600 * 1000);
    expect(at13h.isActive).toBe(true);
    expect(at13h.goalReached).toBe(false);
    expect(at13h.progressPct).toBe(81);
    expect(at13h.stage.label).toContain('燃脂');

    const at16h30m = evaluateFastingStatus(activeState, start + 16.5 * 3600 * 1000);
    expect(at16h30m.goalReached).toBe(true);
    expect(at16h30m.progressPct).toBe(100);
    expect(at16h30m.remainingMs).toBe(0);

    const rec = buildFinishedFastingRecord(activeState, start + 16.5 * 3600 * 1000);
    expect(rec?.completed).toBe(true);
    expect(rec?.actualHours).toBe(16.5);
  });

  it('常吃套餐正确打包多条饮食记录并在目标日期/餐次 1 秒展开复记', () => {
    const preset = buildMealPresetFromEntries(
      '高蛋白早餐',
      [
        {
          id: 'e1',
          date: '2026-12-29',
          meal: 'breakfast',
          foodId: 'egg',
          name: '水煮鸡蛋',
          grams: 100,
          kcal: 144,
          p: 13.3,
          c: 2.8,
          f: 8.8,
          createdAt: 1,
        },
        {
          id: 'e2',
          date: '2026-12-29',
          meal: 'breakfast',
          foodId: 'milk',
          name: '纯牛奶',
          grams: 250,
          kcal: 135,
          p: 7.5,
          c: 8.5,
          f: 8.0,
          createdAt: 2,
        },
      ],
      'breakfast',
    );
    expect(preset.totalKcal).toBe(279);
    expect(preset.totalP).toBe(20.8);

    const expanded = expandMealPresetToEntries(preset, '2026-12-30', 'lunch');
    expect(expanded).toHaveLength(2);
    expect(expanded[0].date).toBe('2026-12-30');
    expect(expanded[0].meal).toBe('lunch');
    expect(expanded[0].id).not.toBe('e1');
  });
});
