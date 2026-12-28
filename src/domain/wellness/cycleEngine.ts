import type { CyclePhaseId, CycleSettings, Sex } from '../types';
import { addDays, daysBetween } from '../nutrition/dateUtils';
import { clamp } from '../nutrition/calculator';

export interface CycleDayInsight {
  hasRecord: boolean;
  cycleDay: number;
  phase: CyclePhaseId;
  phaseName: string;
  badge: string;
  tone: 'rose' | 'avocado' | 'purple' | 'yolk';
  isRecordedPeriod: boolean;
  isPeriodDay: boolean;
  extraKcalBuffer: number;
  daysUntilNextPeriod: number;
  nextPeriodDate: string;
  weightNote: string;
  dietTip: string;
  exerciseTip: string;
}

export function defaultCycleSettings(sex: Sex = 'female'): CycleSettings {
  return {
    enabled: sex === 'female',
    cycleLength: 28,
    periodLength: 5,
    periodStarts: [],
  };
}

export function normalizeCycleSettings(
  raw?: Partial<CycleSettings> | null,
  sex: Sex = 'female',
): CycleSettings {
  const base = defaultCycleSettings(sex);
  if (!raw || typeof raw !== 'object') return base;
  const starts = Array.isArray(raw.periodStarts)
    ? Array.from(
        new Set(
          raw.periodStarts.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)),
        ),
      ).sort()
    : [];
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    cycleLength: Math.round(clamp(Number(raw.cycleLength) || 28, 21, 45)),
    periodLength: Math.round(clamp(Number(raw.periodLength) || 5, 2, 10)),
    periodStarts: starts,
  };
}

/**
 * 判断某一日期是否处于实测或推算的经期水肿带（用于趋势图粉色背景高亮）
 */
export function isDateInPeriodWindow(settings: CycleSettings, dateStr: string): boolean {
  if (!settings.enabled || settings.periodStarts.length === 0) return false;
  const starts = [...settings.periodStarts].sort();
  const periodLen = clamp(settings.periodLength, 2, 10);
  const cycleLen = clamp(settings.cycleLength, 21, 45);

  // 1. 优先命中真实记录过的经期区间
  for (const s of starts) {
    const d = daysBetween(s, dateStr);
    if (d >= 0 && d < periodLen) return true;
  }

  // 2. 若目标日期晚于最后一次记录，按平均周期向后推算
  const lastStart = starts[starts.length - 1];
  const sinceLast = daysBetween(lastStart, dateStr);
  if (sinceLast >= cycleLen) {
    const mod = sinceLast % cycleLen;
    return mod >= 0 && mod < periodLen;
  }
  return false;
}

export function getPeriodDateSet(
  settings: CycleSettings,
  dates: readonly string[],
): Set<string> {
  const out = new Set<string>();
  if (!settings.enabled || settings.periodStarts.length === 0) return out;
  for (const d of dates) {
    if (isDateInPeriodWindow(settings, d)) {
      out.add(d);
    }
  }
  return out;
}

/**
 * 分析指定日期的生理周期阶段，并给出科学温柔的体重波动安抚 + 饮食/运动建议
 */
export function analyzeCycleOnDate(
  settings: CycleSettings,
  dateStr: string,
): CycleDayInsight | null {
  if (!settings.enabled) return null;
  const starts = [...settings.periodStarts].sort();
  const cycleLen = clamp(settings.cycleLength, 21, 45);
  const periodLen = clamp(settings.periodLength, 2, 10);

  if (starts.length === 0) {
    return {
      hasRecord: false,
      cycleDay: 0,
      phase: 'follicular',
      phaseName: '待开启周期护航',
      badge: '生理期护航',
      tone: 'rose',
      isRecordedPeriod: false,
      isPeriodDay: false,
      extraKcalBuffer: 0,
      daysUntilNextPeriod: 0,
      nextPeriodDate: '',
      weightNote: '记录一次最近来姨妈的日期，wahaw 会自动帮你标出经期水肿带与减脂黄金周，告别体重波动焦虑。',
      dietTip: '全数据仅保存在你自己的手机本地，零云端上传。',
      exerciseTip: '点右侧即可 1 秒记下最近经期开始日。',
    };
  }

  // 找到不晚于 dateStr 的最近一次经期开始日；如果都在未来则取最早那次倒推
  let anchor = starts[0];
  for (const s of starts) {
    if (s <= dateStr) anchor = s;
  }

  const rawDiff = daysBetween(anchor, dateStr);
  const normalizedOffset = ((rawDiff % cycleLen) + cycleLen) % cycleLen;
  const cycleDay = normalizedOffset + 1;
  const isRecordedPeriod = rawDiff >= 0 && rawDiff < periodLen;
  const isPeriodDay = cycleDay <= periodLen;

  const daysUntilNextPeriod = cycleLen - normalizedOffset;
  const nextPeriodDate = addDays(dateStr, daysUntilNextPeriod);

  // 排卵日约为下次经期前 14 天，前后 1 天划为排卵期
  const ovulationCenter = clamp(cycleLen - 14, periodLen + 3, cycleLen - 6);
  const ovulationStart = Math.max(periodLen + 1, ovulationCenter - 1);
  const ovulationEnd = Math.min(cycleLen - 3, ovulationCenter + 1);

  if (isPeriodDay) {
    return {
      hasRecord: true,
      cycleDay,
      phase: 'period',
      phaseName: '经期 · 温柔暖护期',
      badge: `经期第 ${cycleDay} 天`,
      tone: 'rose',
      isRecordedPeriod,
      isPeriodDay: true,
      extraKcalBuffer: 100,
      daysUntilNextPeriod,
      nextPeriodDate,
      weightNote:
        '经期水钠潴留会让体重暂时微涨 0.5–1.5kg，这只是水分不是长胖！安心看 EWMA 平滑趋势线就好。',
      dietTip:
        '可温和放宽约 100 大卡心理缓冲，优先补铁高蛋白（瘦牛肉、鸡蛋、菠菜）与温热饮水，切忌极端节食。',
      exerciseTip: '以轻柔拉伸、散步或好好休息为主，避免高强度跳跃与腹部挤压。',
    };
  }

  if (cycleDay < ovulationStart) {
    return {
      hasRecord: true,
      cycleDay,
      phase: 'follicular',
      phaseName: '卵泡期 · 减脂黄金周',
      badge: '减脂黄金周 ✨',
      tone: 'avocado',
      isRecordedPeriod: false,
      isPeriodDay: false,
      extraKcalBuffer: 0,
      daysUntilNextPeriod,
      nextPeriodDate,
      weightNote: '水分正在快速回落、雌激素平稳上升，这是全月代谢最给力、掉秤最顺滑的黄金窗口！',
      dietTip: '稳住高蛋白 + 适量优质主食，趁食欲最乖的时候轻松积累温和热量缺口。',
      exerciseTip: '体力与恢复力在线，最适合安排有氧燃脂或全身塑形训练，效率翻倍！',
    };
  }

  if (cycleDay <= ovulationEnd) {
    return {
      hasRecord: true,
      cycleDay,
      phase: 'ovulation',
      phaseName: '排卵期 · 活力代谢期',
      badge: '活力代谢期',
      tone: 'purple',
      isRecordedPeriod: false,
      isPeriodDay: false,
      extraKcalBuffer: 0,
      daysUntilNextPeriod,
      nextPeriodDate,
      weightNote: '代谢与精力维持高位，偶有 0.3kg 轻微波动属于排卵期正常生理现象。',
      dietTip: '均衡补充优质蛋白与深色绿叶菜，保持每天 2000ml 饮水。',
      exerciseTip: '力量训练与核心塑形状态极佳，记得运动后拉伸放松。',
    };
  }

  return {
    hasRecord: true,
    cycleDay,
    phase: 'luteal',
    phaseName: '黄体期 · 经前抗水肿护航',
    badge: `距下次约 ${daysUntilNextPeriod} 天`,
    tone: 'yolk',
    isRecordedPeriod: false,
    isPeriodDay: false,
    extraKcalBuffer: 60,
    daysUntilNextPeriod,
    nextPeriodDate,
    weightNote:
      '黄体期孕酮升高容易轻度水肿、体重短暂停滞，千万别焦虑！等姨妈来完水分就会哗哗掉下去。',
    dietTip:
      '想吃甜食和碳水是正常的激素信号！用红薯、燕麦、香蕉酸奶等复合碳水安抚嘴馋，少盐控水肿。',
    exerciseTip: '建议中等强度快走、瑜伽或普拉提，舒缓经前情绪并助眠。',
  };
}
