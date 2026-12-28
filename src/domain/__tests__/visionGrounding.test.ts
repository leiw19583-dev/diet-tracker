import { describe, expect, it, vi } from 'vitest';
import { BUILTIN_FOODS } from '../data/builtinFoods';
import { CHAIN_FOODS } from '../data/chainFoods';
import {
  analyzeFoodPhotoWithVlm,
  autoDetectFreeVisionModel,
  checkVisionModelAvailability,
  clearVisionModelAvailabilityCache,
  detectKeyProviderMismatch,
  extractJsonObject,
  inspectVisionModelConfig,
  parseVisionJson,
} from '../vision/providers';
import {
  applyOilLevelAdjustment,
  groundVisionAnalysis,
} from '../vision/grounding';
import {
  isRelevantOffResult,
  lookupBarcodeOpenFoodFacts,
} from '../lookup/barcodeAndOff';

const ALL_FOODS = [...BUILTIN_FOODS, ...CHAIN_FOODS];

describe('AI 视觉结果解析与确定性营养库校验（Grounding）', () => {
  it('能够兼容 Markdown 代码块包裹的 JSON 并通过 Zod 校验', () => {
    const fenced = '```json\n' + JSON.stringify({
      dishName: '番茄炒蛋盖饭',
      cookingMethod: '炒',
      oilLevel: 'medium',
      ingredients: [
        { name: '白米饭', estimatedGrams: 200, fallbackKcalPer100g: 999 },
        { name: '西红柿', estimatedGrams: 150, fallbackKcalPer100g: 500 },
        { name: '水煮蛋', estimatedGrams: 100, fallbackKcalPer100g: 500 },
      ],
    }) + '\n```';

    const extracted = extractJsonObject(fenced);
    expect(extracted).toBeTruthy();
    const parsed = parseVisionJson(fenced);
    expect(parsed.dishName).toBe('番茄炒蛋盖饭');

    // Grounding 应忽略模型离谱的 fallbackKcalPer100g (999/500)，强制改用本地食物库精准值！
    const grounded = groundVisionAnalysis(parsed, ALL_FOODS);
    const rice = grounded.ingredients.find((i) => i.name === '白米饭')!;
    expect(rice.source).toBe('verified-local');
    expect(rice.kcalPer100g).toBe(116);
    expect(rice.kcal).toBe(232);

    // 炒菜漏算油时应自动补足隐形烹调油
    const addedOil = grounded.ingredients.find((i) => i.isAddedOil);
    expect(addedOil).toBeDefined();
    expect(grounded.minKcal).toBeLessThan(grounded.totals.kcal);
    expect(grounded.maxKcal).toBeGreaterThan(grounded.totals.kcal);
  });

  it('切换油量档位（少油 / 常规 / 重油）实时调整热量', () => {
    const raw = parseVisionJson(
      JSON.stringify({
        dishName: '爆炒牛肉',
        cookingMethod: '爆炒',
        oilLevel: 'medium',
        ingredients: [
          { name: '牛肉', estimatedGrams: 120 },
          { name: '青椒', estimatedGrams: 80 },
        ],
      }),
    );
    const medium = groundVisionAnalysis(raw, ALL_FOODS);
    const low = applyOilLevelAdjustment(medium, 'low');
    const high = applyOilLevelAdjustment(medium, 'high');

    expect(low.totals.kcal).toBeLessThan(medium.totals.kcal);
    expect(high.totals.kcal).toBeGreaterThan(medium.totals.kcal);
  });

  it('OpenAI 兼容协议适配器能正确拼装深度思考与极速模式请求并解析推理过程', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              reasoning_content: '观察餐盘直径约22cm，鸡胸肉占约1/3面积且厚度约2cm，估算150g。',
              content: JSON.stringify({
                dishName: '香煎鸡胸肉沙拉',
                cookingMethod: '煎',
                oilLevel: 'low',
                ingredients: [
                  { name: '鸡胸肉', estimatedGrams: 150 },
                  { name: '生菜', estimatedGrams: 100 },
                ],
                advice: '高蛋白低脂，非常推荐。',
              }),
            },
          },
        ],
      }),
    });

    const deepRes = await analyzeFoodPhotoWithVlm({
      config: {
        provider: 'zhipu',
        apiKey: 'testkeyid.secret123',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
        thinkingMode: 'deep',
      },
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      userHint: '少油',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const deepBody = JSON.parse(String(mockFetch.mock.calls[0][1].body));
    expect(deepBody.thinking).toEqual({ type: 'enabled' });
    expect(deepBody.max_tokens).toBe(4096);
    expect(deepRes.reasoningText).toContain('餐盘直径约22cm');
    expect(deepRes.raw.dishName).toBe('香煎鸡胸肉沙拉');
    expect(deepRes.raw.ingredients).toHaveLength(2);

    await analyzeFoodPhotoWithVlm({
      config: {
        provider: 'zhipu',
        apiKey: 'testkeyid.secret123',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
        thinkingMode: 'fast',
      },
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const fastBody = JSON.parse(String(mockFetch.mock.calls[1][1].body));
    expect(fastBody.thinking).toEqual({ type: 'disabled' });
    expect(fastBody.max_tokens).toBe(1200);
  });

  it('一键自动探测免费模型会在首选不可用时自动降级命中下一个免费视觉模型', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, status: 200 });

    const res = await autoDetectFreeVisionModel(
      {
        provider: 'zhipu',
        apiKey: 'demo-key',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
      },
      mockFetch as unknown as typeof fetch,
    );

    expect(res.ok).toBe(true);
    expect(res.matchedModel).toBe('glm-4.1v-thinking-flash');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('能检测出跨平台混填的 API Key 以及误复制的智谱 API Key ID', () => {
    expect(detectKeyProviderMismatch('siliconflow', 'b2af2508.secret123')).not.toBeNull();
    expect(detectKeyProviderMismatch('zhipu', 'sk-abc123456')).not.toBeNull();
    expect(detectKeyProviderMismatch('zhipu', 'b2af2508faac40218093c9d8c9d5adc1')).toContain('API Key ID');
    expect(detectKeyProviderMismatch('zhipu', 'b2af2508.secret123')).toBeNull();
    expect(detectKeyProviderMismatch('siliconflow', 'sk-abc123456')).toBeNull();
  });

  it('拍照识别遇到 HTTP 429 [1305] 限流拥挤时自动容灾切换到备用免费模型', async () => {
    const statusLog: string[] = [];
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => JSON.stringify({ error: { code: '1305', message: '该模型当前访问量过大' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    dishName: '青椒肥肠盖饭',
                    cookingMethod: '爆炒',
                    oilLevel: 'high',
                    ingredients: [
                      { name: '米饭', estimatedGrams: 220 },
                      { name: '青椒', estimatedGrams: 80 },
                    ],
                  }),
                },
              },
            ],
          }),
      });

    const res = await analyzeFoodPhotoWithVlm({
      config: {
        provider: 'zhipu',
        apiKey: 'demo-key',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4.6v-flash',
      },
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      onStatus: (s) => statusLog.push(s),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(res.usedModel).toBe('glm-4.1v-thinking-flash');
    expect(res.raw.dishName).toBe('青椒肥肠盖饭');
    expect(statusLog.some((s) => s.includes('glm-4.1v-thinking-flash'))).toBe(true);
  });

  it('拍照前模型可用性检测能准确识别未配 Key、错误 Key ID 以及真实连通与缓存命中', async () => {
    clearVisionModelAvailabilityCache();

    const emptyCheck = await checkVisionModelAvailability({
      provider: 'zhipu',
      apiKey: '',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    });
    expect(emptyCheck.status).toBe('unavailable');
    expect(emptyCheck.summary.displayName).toBe('智谱开放平台 · glm-4.6v-flash');
    expect(emptyCheck.reason).toContain('API Key');

    const badIdSummary = inspectVisionModelConfig({
      provider: 'zhipu',
      apiKey: 'b2af2508faac40218093c9d8c9d5adc1',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    });
    expect(badIdSummary.configValid).toBe(false);
    expect(badIdSummary.reason).toContain('API Key ID');

    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const validConfig = {
      provider: 'zhipu' as const,
      apiKey: 'validid.secret999',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4.6v-flash',
    };
    const first = await checkVisionModelAvailability(validConfig, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(first.status).toBe('available');
    expect(first.summary.isFree).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const cached = await checkVisionModelAvailability(validConfig, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(cached.status).toBe('available');
    expect(cached.fromCache).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('条码直查与 Open Food Facts 相关性过滤', () => {
  it('过滤不相关搜索词结果', () => {
    expect(isRelevantOffResult('沙县卤鸡腿饭套餐', '沙县鸡腿饭')).toBe(true);
    expect(isRelevantOffResult('法式火腿三明治', '沙县鸡腿饭')).toBe(false);
  });

  it('条码直查成功解析 Open Food Facts v2 返回', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 1,
        product: {
          code: '6901285991219',
          product_name_zh: '纯牛奶',
          brands: 'zh:伊利',
          serving_quantity: 250,
          nutriments: {
            'energy-kcal_100g': 64,
            proteins_100g: 3.2,
            carbohydrates_100g: 4.8,
            fat_100g: 3.6,
          },
        },
      }),
    });

    const res = await lookupBarcodeOpenFoodFacts(
      '6901285991219',
      mockFetch as unknown as typeof fetch,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.food.name).toBe('伊利 纯牛奶');
      expect(res.food.kcal).toBe(64);
      expect(res.food.unit.grams).toBe(250);
    }
  });
});
