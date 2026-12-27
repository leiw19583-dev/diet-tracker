import type { WeightLog } from '../types';
import { addDays, daysBetween, isValidDate } from '../nutrition/dateUtils';
import { round1 } from '../nutrition/calculator';

export interface EwmaWeightPoint {
  date: string;
  kg: number;
  trendKg: number;
}

export interface DailyIntakePoint {
  date: string;
  kcal: number;
  burned: number;
}

export interface AdaptiveTdeeResult {
  tdee: number;
  avgIntake: number;
  weeklyDeltaKg: number;
  suggestedGoalKcal: number;
  spanDays: number;
  confidence: 'low' | 'medium' | 'high';
}

/**
 * 指数加权移动平均（EWMA）体重平滑曲线
 * alpha = 0.22 兼顾灵敏度与抗水分波动能力
 */
export function computeEwmaWeights(points: ReadonlyArray<WeightLog>, alpha = 0.22): EwmaWeightPoint[] {
  const valid = points
    .filter((w) => isValidDate(w.date) && Number.isFinite(w.kg) && w.kg >= 30 && w.kg <= 300)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  let trend: number | null = null;
  return valid.map((pt) => {
    trend = trend === null ? pt.kg : alpha * pt.kg + (1 - alpha) * trend;
    return {
      date: pt.date,
      kg: round1(pt.kg),
      trendKg: Math.round(trend * 100) / 100,
    };
  });
}

export function weightSeries(
  weights: ReadonlyArray<WeightLog>,
  days: number,
  endDate: string,
): EwmaWeightPoint[] {
  if (!isValidDate(endDate)) return [];
  const allEwma = computeEwmaWeights(weights);
  const start = addDays(endDate, -Math.max(1, Math.floor(days)) + 1);
  return allEwma.filter((pt) => pt.date >= start && pt.date <= endDate);
}

export function weightChange(
  weights: ReadonlyArray<WeightLog>,
  days: number,
  endDate: string,
): number | null {
  const s = weightSeries(weights, days, endDate);
  if (s.length < 2) return null;
  return round1(s[s.length - 1].kg - s[0].kg);
}

export function trendWeightChange(
  weights: ReadonlyArray<WeightLog>,
  days: number,
  endDate: string,
): number | null {
  const s = weightSeries(weights, days, endDate);
  if (s.length < 2) return null;
  return round1(s[s.length - 1].trendKg - s[0].trendKg);
}

/**
 * 动态 TDEE 自适应反推（参考 MacroFactor 能量平衡模型）
 * 原理：实际日均消耗 ≈ 窗口日均净摄入 - (EWMA趋势变化kg × 7700 / 跨度天数)
 */
export function estimateAdaptiveTdee(
  weights: ReadonlyArray<WeightLog>,
  intakes: ReadonlyArray<DailyIntakePoint>,
  goalType: 'lose' | 'maintain' | 'gain',
  endDate: string,
  windowDays = 21,
): AdaptiveTdeeResult | null {
  const startDate = addDays(endDate, -windowDays + 1);
  const ewma = computeEwmaWeights(weights).filter(
    (pt) => pt.date >= startDate && pt.date <= endDate,
  );
  const validIntakes = intakes.filter(
    (d) => d.date >= startDate && d.date <= endDate && d.kcal >= 400,
  );

  if (ewma.length < 5 || validIntakes.length < 7) return null;

  const first = ewma[0];
  const last = ewma[ewma.length - 1];
  const spanDays = daysBetween(first.date, last.date);
  if (spanDays < 7) return null;

  const avgIntake = Math.round(
    validIntakes.reduce((sum, x) => sum + x.kcal, 0) / validIntakes.length,
  );
  const deltaKg = last.trendKg - first.trendKg;
  const dailyImbalance = (deltaKg * 7700) / spanDays;
  const rawTdee = Math.round(avgIntake - dailyImbalance);
  const tdee = Math.max(1000, Math.min(4500, rawTdee));

  const deltaFactor = goalType === 'lose' ? -350 : goalType === 'gain' ? 250 : 0;
  const suggestedGoalKcal = Math.max(1200, Math.round((tdee + deltaFactor) / 10) * 10);

  return {
    tdee,
    avgIntake,
    weeklyDeltaKg: Math.round(((deltaKg / spanDays) * 7) * 100) / 100,
    suggestedGoalKcal,
    spanDays,
    confidence: validIntakes.length >= 16 && ewma.length >= 10 ? 'high' : validIntakes.length >= 10 ? 'medium' : 'low',
  };
}
