import MiniSearch from 'minisearch';
import type {
  CookingOilLevel,
  FoodItem,
  GroundedIngredient,
  GroundingSource,
  NutrientSum,
} from '../types';
import type { VisionAnalysisRaw } from '../schemas';
import { BUILTIN_FOOD_MAP } from '../data/builtinFoods';
import { clamp, newId, round1 } from '../nutrition/calculator';
import { exchangeEstimate } from '../nutrition/exchange';
import { estimateCookingOilGrams } from '../nutrition/dishEstimator';

const OIL_MULTIPLIER: Record<CookingOilLevel, number> = {
  low: 0.55,
  medium: 1.0,
  high: 1.55,
};

/**
 * 为中文食材构建 n-gram + 字符索引，提升 VLM 拆出词与本地食物库的命中率
 */
function tokenizeCN(text: string): string[] {
  const cleaned = text.toLowerCase().replace(/[\s()（）·,，、]/g, '');
  const tokens = new Set<string>();
  if (cleaned) tokens.add(cleaned);
  for (let i = 0; i < cleaned.length; i++) {
    tokens.add(cleaned[i]);
    if (i + 1 < cleaned.length) tokens.add(cleaned.slice(i, i + 2));
    if (i + 2 < cleaned.length) tokens.add(cleaned.slice(i, i + 3));
  }
  return Array.from(tokens);
}

const SYNONYM_MAP: Record<string, string> = {
  白米饭: '米饭',
  大米饭: '米饭',
  蒸米饭: '米饭',
  熟米饭: '米饭',
  西红柿: '番茄',
  鸡肉: '鸡腿肉',
  鸡丁: '鸡胸肉',
  鸡肉块: '鸡腿肉',
  猪肉: '猪瘦肉',
  瘦猪肉: '猪瘦肉',
  肉丝: '猪瘦肉',
  肉片: '猪瘦肉',
  五花: '猪五花',
  五花肉: '猪五花',
  牛肉片: '牛肉',
  牛腩: '牛肉',
  青菜: '上海青',
  小白菜: '上海青',
  炒油: '食用油',
  植物油: '食用油',
  烹调油: '食用油',
  色拉油: '食用油',
  马铃薯: '土豆',
  洋芋: '土豆',
  水煮蛋: '鸡蛋',
  炒鸡蛋: '鸡蛋',
  嫩豆腐: '内酯豆腐',
};

export interface FoodSearchIndex {
  matchBest: (query: string) => FoodItem | null;
  search: (query: string, limit?: number) => FoodItem[];
}

export function createFoodSearchIndex(allFoods: ReadonlyArray<FoodItem>): FoodSearchIndex {
  const byName = new Map<string, FoodItem>();
  const byId = new Map<string, FoodItem>();
  for (const f of allFoods) {
    byId.set(f.id, f);
    byName.set(f.name.toLowerCase(), f);
  }

  const mini = new MiniSearch<FoodItem>({
    fields: ['name', 'category', 'brand'],
    storeFields: ['id'],
    tokenize: tokenizeCN,
    searchOptions: {
      boost: { name: 3 },
      prefix: true,
      fuzzy: 0.15,
    },
  });
  mini.addAll(allFoods as FoodItem[]);

  function matchBest(rawQuery: string): FoodItem | null {
    const q = rawQuery.trim();
    if (!q) return null;
    const mapped = SYNONYM_MAP[q] ?? q;
    const exact = byName.get(mapped.toLowerCase()) ?? byName.get(q.toLowerCase());
    if (exact) return exact;

    // 次优先：本地基础食材包含关系（优先非连锁的短名基础食材）
    const substrHits = allFoods
      .filter((f) => !f.chain && (f.name.includes(mapped) || mapped.includes(f.name)))
      .sort((a, b) => Math.abs(a.name.length - mapped.length) - Math.abs(b.name.length - mapped.length));
    if (substrHits.length > 0 && substrHits[0].name.length >= 2) {
      return substrHits[0];
    }

    const res = mini.search(mapped);
    if (res.length > 0 && res[0].score >= 4.5) {
      const top = byId.get(String(res[0].id));
      if (top) {
        // 至少有一个汉字重叠，防止完全无关误匹配
        const qChars = mapped.match(/[\u4e00-\u9fff]/g) ?? [];
        if (qChars.length === 0 || qChars.some((ch) => top.name.includes(ch))) {
          return top;
        }
      }
    }
    return null;
  }

  function search(rawQuery: string, limit = 30): FoodItem[] {
    const q = rawQuery.trim();
    if (!q) return [];
    const lower = q.toLowerCase();
    const direct = allFoods.filter((f) => f.name.toLowerCase().includes(lower));
    if (direct.length >= limit) return direct.slice(0, limit);

    const seen = new Set(direct.map((f) => f.id));
    const fuzzy = mini.search(q);
    for (const hit of fuzzy) {
      if (direct.length >= limit) break;
      const item = byId.get(String(hit.id));
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        direct.push(item);
      }
    }
    return direct.slice(0, limit);
  }

  return { matchBest, search };
}

export interface GroundedMealAnalysis {
  dishName: string;
  alternativeNames: string[];
  cookingMethod: string;
  oilLevel: CookingOilLevel;
  referenceDetected?: string;
  advice: string;
  ingredients: GroundedIngredient[];
  totals: NutrientSum;
  totalGrams: number;
  minKcal: number;
  maxKcal: number;
  verifiedRatio: number; // 本地库核验占比（0~1）
}

export function recomputeIngredient(
  ing: GroundedIngredient,
  grams: number,
): GroundedIngredient {
  const safeG = round1(clamp(grams, 0, 5000));
  const k = safeG / 100;
  return {
    ...ing,
    grams: safeG,
    kcal: round1(ing.kcalPer100g * k),
    p: round1(ing.pPer100g * k),
    c: round1(ing.cPer100g * k),
    f: round1(ing.fPer100g * k),
  };
}

export function summarizeGroundedMeal(
  ingredients: ReadonlyArray<GroundedIngredient>,
): {
  totals: NutrientSum;
  totalGrams: number;
  minKcal: number;
  maxKcal: number;
  verifiedRatio: number;
} {
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  let totalGrams = 0;
  let minKcal = 0;
  let maxKcal = 0;
  let verifiedCount = 0;

  for (const item of ingredients) {
    kcal += item.kcal;
    p += item.p;
    c += item.c;
    f += item.f;
    totalGrams += item.grams;
    const minG = Math.min(item.grams, item.minGrams);
    const maxG = Math.max(item.grams, item.maxGrams);
    minKcal += (item.kcalPer100g * minG) / 100;
    maxKcal += (item.kcalPer100g * maxG) / 100;
    if (item.source === 'verified-local' || item.source === 'chain-official') {
      verifiedCount += 1;
    }
  }

  // 如果用户改完滑块导致区间收窄过头，仍给出诚实的 ±10% 视觉近似区间
  const roundedKcal = round1(kcal);
  const finalMin = Math.round(Math.min(minKcal, roundedKcal * 0.9));
  const finalMax = Math.round(Math.max(maxKcal, roundedKcal * 1.1));

  return {
    totals: { kcal: roundedKcal, p: round1(p), c: round1(c), f: round1(f) },
    totalGrams: round1(totalGrams),
    minKcal: Math.max(0, finalMin),
    maxKcal: Math.max(finalMin, finalMax),
    verifiedRatio: ingredients.length ? verifiedCount / ingredients.length : 0,
  };
}

/**
 * 核心确定性营养校验（Vision-to-Nutrition Grounding）
 * 1. 逐项食材匹配本地食物库，杜绝大模型手算卡路里幻觉
 * 2. 检查中餐隐形烹调油：若菜品做法含炒/红烧/炸且模型漏算食用油，按油量档位补足
 */
export function groundVisionAnalysis(
  raw: VisionAnalysisRaw,
  allFoods: ReadonlyArray<FoodItem>,
): GroundedMealAnalysis {
  const index = createFoodSearchIndex(allFoods);
  const ingredients: GroundedIngredient[] = [];
  let hasExplicitOil = false;

  for (const item of raw.ingredients) {
    const matched = index.matchBest(item.name);
    if (
      matched?.id === 'cooking_oil' ||
      matched?.id === 'olive_oil' ||
      matched?.id === 'peanut_oil' ||
      /油$/.test(item.name)
    ) {
      hasExplicitOil = true;
    }

    let kcalPer100g = item.fallbackKcalPer100g;
    let pPer100g = item.fallbackPPer100g;
    let cPer100g = item.fallbackCPer100g;
    let fPer100g = item.fallbackFPer100g;
    let source: GroundingSource = 'ai-estimate';

    if (matched) {
      kcalPer100g = matched.kcal;
      pPer100g = matched.p;
      cPer100g = matched.c;
      fPer100g = matched.f;
      source = matched.chain?.origin === 'official' ? 'chain-official' : 'verified-local';
    } else {
      const ex = exchangeEstimate(item.name, 100);
      if (ex) {
        kcalPer100g = ex.kcal;
        pPer100g = ex.p;
        cPer100g = ex.c;
        fPer100g = ex.f;
        source = 'exchange-estimate';
      }
    }

    const grams = round1(clamp(item.estimatedGrams, 1, 2000));
    const minGrams = round1(clamp(item.minGrams ?? grams * 0.82, 1, grams));
    const maxGrams = round1(clamp(item.maxGrams ?? grams * 1.18, grams, 2500));

    const baseIng: GroundedIngredient = {
      id: newId('ing_'),
      name: item.name,
      matchedFoodId: matched?.id ?? null,
      matchedFoodName: matched?.name ?? null,
      grams,
      minGrams,
      maxGrams,
      kcalPer100g: round1(kcalPer100g),
      pPer100g: round1(pPer100g),
      cPer100g: round1(cPer100g),
      fPer100g: round1(fPer100g),
      kcal: 0,
      p: 0,
      c: 0,
      f: 0,
      portionHint: item.portionHint || (matched ? `匹配本地库：${matched.name}` : '按常见份量估算'),
      source,
      confidence: item.confidence,
    };
    ingredients.push(recomputeIngredient(baseIng, grams));
  }

  // 中餐隐形烹调油安全校核：防止 VLM 只看到肉菜却漏算炒菜底油导致少算 100+ 大卡
  const oilFood = BUILTIN_FOOD_MAP.get('cooking_oil');
  if (!hasExplicitOil && oilFood) {
    const baseOil = estimateCookingOilGrams(
      `${raw.dishName}${raw.cookingMethod}`,
      ingredients.length >= 2,
      ingredients.length,
    );
    const adjustedOil = round1(baseOil * OIL_MULTIPLIER[raw.oilLevel]);
    if (adjustedOil >= 4) {
      const oilIng = recomputeIngredient(
        {
          id: newId('ing_oil_'),
          name: '烹调油（隐形油脂估算）',
          matchedFoodId: oilFood.id,
          matchedFoodName: oilFood.name,
          grams: adjustedOil,
          minGrams: round1(adjustedOil * 0.65),
          maxGrams: round1(adjustedOil * 1.35),
          kcalPer100g: oilFood.kcal,
          pPer100g: oilFood.p,
          cPer100g: oilFood.c,
          fPer100g: oilFood.f,
          kcal: 0,
          p: 0,
          c: 0,
          f: 0,
          portionHint: `按「${raw.cookingMethod}」做法补足底油，可下方一键调整少油/重油`,
          source: 'verified-local',
          confidence: 0.7,
          isAddedOil: true,
        },
        adjustedOil,
      );
      ingredients.push(oilIng);
    }
  }

  const summary = summarizeGroundedMeal(ingredients);
  return {
    dishName: raw.dishName,
    alternativeNames: raw.alternativeNames,
    cookingMethod: raw.cookingMethod,
    oilLevel: raw.oilLevel,
    referenceDetected: raw.referenceDetected,
    advice: raw.advice,
    ingredients,
    ...summary,
  };
}

/**
 * 切换油量档位（少油 / 常规 / 重油），自动按比例更新油类食材克数
 */
export function applyOilLevelAdjustment(
  analysis: GroundedMealAnalysis,
  nextLevel: CookingOilLevel,
): GroundedMealAnalysis {
  if (analysis.oilLevel === nextLevel) return analysis;
  const ratio = OIL_MULTIPLIER[nextLevel] / OIL_MULTIPLIER[analysis.oilLevel];
  const updated = analysis.ingredients.map((ing) => {
    const isOil =
      ing.isAddedOil ||
      ing.matchedFoodId === 'cooking_oil' ||
      ing.matchedFoodId === 'olive_oil' ||
      ing.matchedFoodId === 'peanut_oil' ||
      ing.name.includes('油');
    if (!isOil) return ing;
    const nextG = round1(clamp(ing.grams * ratio, 2, 60));
    return recomputeIngredient(
      { ...ing, minGrams: round1(nextG * 0.7), maxGrams: round1(nextG * 1.3) },
      nextG,
    );
  });
  return {
    ...analysis,
    oilLevel: nextLevel,
    ingredients: updated,
    ...summarizeGroundedMeal(updated),
  };
}
