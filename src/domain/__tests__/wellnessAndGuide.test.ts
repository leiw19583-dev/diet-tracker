import { describe, expect, it, vi } from 'vitest';
import {
  AI_PROVIDER_PRESETS,
  clearVisionModelAvailabilityCache,
  normalizeAiProviderConfig,
} from '../vision/providers';
import { checkAiChefAvailability, describeAiChefModel } from '../recipes/fatLossRecipes';
import { analyzeCycleOnDate, getPeriodDateSet } from '../wellness/cycleEngine';
import { summarizeMeasurements } from '../wellness/measurements';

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
