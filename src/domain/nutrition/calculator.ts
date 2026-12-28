import type { ComputedGoals, FoodItem, NutrientSum, UserProfile } from '../types';

export function safeNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/**
 * 规范化数字草稿字符串：允许完全清空与输入小数点，
 * 避免受控数字框在删掉第一位数字时立刻跳回默认值。
 */
export function sanitizeNumericDraft(raw: string, allowDecimal = false): string {
  const normalized = raw
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[。，,]/g, '.');
  let out = '';
  let hasDot = false;
  for (const ch of normalized) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (allowDecimal && ch === '.' && !hasDot) {
      hasDot = true;
      out += ch;
    }
    if (out.length >= 8) break;
  }
  return out;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function round1(v: number): number {
  const r = Math.round((v + 1e-9) * 10) / 10;
  return r === 0 ? 0 : r;
}

export function defaultProfile(): UserProfile {
  return {
    sex: 'female',
    age: 26,
    height: 165,
    weight: 60,
    targetWeight: 55,
    goalType: 'lose',
    calorieGoal: 0,
    macroGoals: { p: 0, c: 0, f: 0 },
    waterGoalMl: 2000,
    setupDone: false,
  };
}

/**
 * Mifflin-St Jeor 基础代谢公式 × 1.375（轻度日常活动）
 * 减脂 -20%，增肌 +10%，维持 100%
 */
export function calcGoals(profile: Partial<UserProfile>): ComputedGoals {
  const sex = profile.sex === 'male' ? 'male' : 'female';
  const age = clamp(safeNum(profile.age, 26), 10, 100);
  const height = clamp(safeNum(profile.height, 165), 100, 250);
  const weight = clamp(safeNum(profile.weight, 60), 30, 300);
  const goalType =
    profile.goalType === 'maintain' || profile.goalType === 'gain' ? profile.goalType : 'lose';

  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161));
  const tdeeEstimate = Math.round(bmr * 1.375);
  const factor = goalType === 'lose' ? 0.8 : goalType === 'gain' ? 1.1 : 1;
  const autoKcal = Math.max(1200, Math.round((tdeeEstimate * factor) / 10) * 10);

  const manualGoal = safeNum(profile.calorieGoal, 0);
  const calorieGoal = manualGoal > 0 ? Math.round(clamp(manualGoal, 500, 8000)) : autoKcal;

  const mg = profile.macroGoals;
  const mp = safeNum(mg?.p, 0);
  const mc = safeNum(mg?.c, 0);
  const mf = safeNum(mg?.f, 0);

  if (mp > 0 && mc > 0 && mf > 0) {
    return {
      calorieGoal,
      p: round1(clamp(mp, 0, 2000)),
      c: round1(clamp(mc, 0, 2000)),
      f: round1(clamp(mf, 0, 2000)),
      bmr,
      tdeeEstimate,
    };
  }

  return {
    calorieGoal,
    p: round1((calorieGoal * 0.25) / 4),
    c: round1((calorieGoal * 0.5) / 4),
    f: round1((calorieGoal * 0.25) / 9),
    bmr,
    tdeeEstimate,
  };
}

export function scaleNutrients(
  food: Pick<FoodItem, 'kcal' | 'p' | 'c' | 'f'>,
  grams: number,
): NutrientSum {
  const g = safeNum(grams, 0);
  if (!(g > 0)) return { kcal: 0, p: 0, c: 0, f: 0 };
  const k = g / 100;
  return {
    kcal: round1(safeNum(food.kcal, 0) * k),
    p: round1(safeNum(food.p, 0) * k),
    c: round1(safeNum(food.c, 0) * k),
    f: round1(safeNum(food.f, 0) * k),
  };
}

export function sumNutrients(items: ReadonlyArray<Partial<NutrientSum>>): NutrientSum {
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const it of items) {
    kcal += safeNum(it.kcal, 0);
    p += safeNum(it.p, 0);
    c += safeNum(it.c, 0);
    f += safeNum(it.f, 0);
  }
  return { kcal: round1(kcal), p: round1(p), c: round1(c), f: round1(f) };
}

export function remainingCalories(goal: number, intake: number, burned: number): number {
  return round1(safeNum(goal, 0) - safeNum(intake, 0) + safeNum(burned, 0));
}

export function calcBmi(heightCm: number, kg: number): number {
  const h = safeNum(heightCm, 0);
  const w = safeNum(kg, 0);
  if (!(h > 0) || !(w > 0)) return 0;
  const m = h / 100;
  return round1(w / (m * m));
}

export function bmiLabel(v: number): { label: string; tone: 'good' | 'warn' | 'muted' } {
  if (!(v > 0)) return { label: '未知', tone: 'muted' };
  if (v < 18.5) return { label: '偏瘦', tone: 'warn' };
  if (v < 24) return { label: '正常', tone: 'good' };
  if (v < 28) return { label: '超重', tone: 'warn' };
  return { label: '肥胖', tone: 'warn' };
}

export function newId(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}${Date.now().toString(36)}${rand}`;
}
