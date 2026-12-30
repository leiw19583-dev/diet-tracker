import type {
  FastingPlanId,
  FastingSessionRecord,
  FastingState,
} from '../types';
import { newId, round1 } from '../nutrition/calculator';
import { todayStr } from '../nutrition/dateUtils';

export interface FastingPlanMeta {
  id: FastingPlanId;
  label: string;
  fastHours: number;
  eatHours: number;
  badge: string;
  desc: string;
}

export const FASTING_PLANS: ReadonlyArray<FastingPlanMeta> = [
  {
    id: '14_10',
    label: '14:10',
    fastHours: 14,
    eatHours: 10,
    badge: '新手友好',
    desc: '断食 14 小时 · 10 小时内吃三餐，几乎无饥饿感',
  },
  {
    id: '16_8',
    label: '16:8',
    fastHours: 16,
    eatHours: 8,
    badge: '经典热门',
    desc: '断食 16 小时 · 8 小时进食窗口，最受欢迎的稳态控脂节奏',
  },
  {
    id: '18_6',
    label: '18:6',
    fastHours: 18,
    eatHours: 6,
    badge: '进阶控脂',
    desc: '断食 18 小时 · 6 小时两餐，适合已适应 16:8 的进阶阶段',
  },
  {
    id: '12_12',
    label: '12:12',
    fastHours: 12,
    eatHours: 12,
    badge: '温和作息',
    desc: '断食 12 小时 · 戒掉宵夜，轻松找回规律胃肠节律',
  },
] as const;

export function getFastingPlan(planId: FastingPlanId): FastingPlanMeta {
  return FASTING_PLANS.find((p) => p.id === planId) ?? FASTING_PLANS[1];
}

export function defaultFastingState(): FastingState {
  return {
    enabled: true,
    planId: '16_8',
    activeStartTime: null,
    history: [],
  };
}

export function normalizeFastingState(raw?: Partial<FastingState> | null): FastingState {
  const base = defaultFastingState();
  if (!raw || typeof raw !== 'object') return base;
  const validPlan = FASTING_PLANS.some((p) => p.id === raw.planId)
    ? (raw.planId as FastingPlanId)
    : base.planId;
  const activeStartTime =
    typeof raw.activeStartTime === 'number' &&
    Number.isFinite(raw.activeStartTime) &&
    raw.activeStartTime > 0
      ? raw.activeStartTime
      : null;
  const history: FastingSessionRecord[] = Array.isArray(raw.history)
    ? raw.history
        .filter(
          (h): h is FastingSessionRecord =>
            Boolean(h) &&
            typeof h === 'object' &&
            typeof h.id === 'string' &&
            typeof h.startTime === 'number' &&
            typeof h.endTime === 'number' &&
            h.endTime >= h.startTime,
        )
        .slice(0, 120)
    : [];
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    planId: validPlan,
    activeStartTime,
    history,
  };
}

export interface FastingStageInfo {
  label: string;
  desc: string;
  tone: 'neutral' | 'blue' | 'yolk' | 'avocado';
}

export function resolveFastingStage(
  elapsedHours: number,
  targetHours: number,
): FastingStageInfo {
  if (elapsedHours >= targetHours) {
    return {
      label: '轻断食已达标 ✨',
      desc: '已完成本次断食目标！随时可优雅开餐，建议先喝温水再吃蛋白质与蔬菜。',
      tone: 'avocado',
    };
  }
  if (elapsedHours >= 12) {
    return {
      label: '温和燃脂窗口',
      desc: '肝糖原逐步消耗，身体进入更平稳的脂肪供能状态，记得多喝温水或无糖茶。',
      tone: 'avocado',
    };
  }
  if (elapsedHours >= 8) {
    return {
      label: '糖原切换期',
      desc: '消化基本完成，空腹感可能短暂冒头，喝一杯温水或黑咖啡就能轻松度过。',
      tone: 'yolk',
    };
  }
  if (elapsedHours >= 4) {
    return {
      label: '血糖趋稳期',
      desc: '餐后胰岛素慢慢回落，身体切换至轻松休息模式，晚上尽量少刷美食视频哦～',
      tone: 'blue',
    };
  }
  return {
    label: '消化吸收期',
    desc: '刚吃完上一餐不久，营养正在稳稳吸收中，开启轻断食的第一步已经很棒啦！',
    tone: 'neutral',
  };
}

export interface FastingLiveSnapshot {
  isActive: boolean;
  plan: FastingPlanMeta;
  elapsedMs: number;
  elapsedHours: number;
  remainingMs: number;
  progressPct: number;
  goalReached: boolean;
  expectedEndTime: number | null;
  stage: FastingStageInfo;
  completedThisWeek: number;
  totalCompleted: number;
}

export function evaluateFastingStatus(
  state: FastingState,
  nowMs = Date.now(),
): FastingLiveSnapshot {
  const plan = getFastingPlan(state.planId);
  const targetMs = plan.fastHours * 3600 * 1000;

  const sevenDaysAgo = nowMs - 7 * 24 * 3600 * 1000;
  const completedThisWeek = state.history.filter(
    (h) => h.completed && h.endTime >= sevenDaysAgo,
  ).length;
  const totalCompleted = state.history.filter((h) => h.completed).length;

  if (!state.activeStartTime) {
    return {
      isActive: false,
      plan,
      elapsedMs: 0,
      elapsedHours: 0,
      remainingMs: targetMs,
      progressPct: 0,
      goalReached: false,
      expectedEndTime: null,
      stage: {
        label: '自由进食窗口',
        desc: `晚饭吃完顺手点一下，开始本轮 ${plan.label} 轻断食倒计时。`,
        tone: 'neutral',
      },
      completedThisWeek,
      totalCompleted,
    };
  }

  const elapsedMs = Math.max(0, nowMs - state.activeStartTime);
  const elapsedHours = elapsedMs / (3600 * 1000);
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const progressPct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));
  const goalReached = elapsedMs >= targetMs;
  const expectedEndTime = state.activeStartTime + targetMs;

  return {
    isActive: true,
    plan,
    elapsedMs,
    elapsedHours,
    remainingMs,
    progressPct,
    goalReached,
    expectedEndTime,
    stage: resolveFastingStage(elapsedHours, plan.fastHours),
    completedThisWeek,
    totalCompleted,
  };
}

export function buildFinishedFastingRecord(
  state: FastingState,
  endTimeMs = Date.now(),
): FastingSessionRecord | null {
  if (!state.activeStartTime) return null;
  const plan = getFastingPlan(state.planId);
  const safeEnd = Math.max(state.activeStartTime, endTimeMs);
  const actualHours = round1((safeEnd - state.activeStartTime) / (3600 * 1000));
  // 小于 10 分钟视为误点取消，不污染历史记录
  if (safeEnd - state.activeStartTime < 10 * 60 * 1000) {
    return null;
  }
  return {
    id: newId('fast_'),
    planId: state.planId,
    targetHours: plan.fastHours,
    startTime: state.activeStartTime,
    endTime: safeEnd,
    actualHours,
    completed: actualHours >= plan.fastHours,
  };
}

export function formatDurationHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatClockLabel(ts: number): string {
  const d = new Date(ts);
  const today = todayStr();
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  const datePart = `${y}-${mo}-${da}`;
  const timePart = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (datePart === today) return `今天 ${timePart}`;
  return `${Number(mo)}月${Number(da)}日 ${timePart}`;
}
