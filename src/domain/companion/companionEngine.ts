import type {
  CompanionCharacterId,
  CompanionConfig,
  CompanionMode,
  CompanionVisualState,
  ComputedGoals,
  CycleSettings,
  DayExtra,
  MealEntry,
  WeightLog,
} from '../types';
import { applyCycleCalorieBuffer, sumNutrients } from '../nutrition/calculator';
import { analyzeCycleOnDate } from '../wellness/cycleEngine';

export interface CompanionCharacterMeta {
  id: CompanionCharacterId;
  name: string;
  title: string;
  tagline: string;
}

export const COMPANION_CHARACTERS: ReadonlyArray<CompanionCharacterMeta> = [
  {
    id: 'egg',
    name: '蛋宝',
    title: '元气微笑蛋精灵',
    tagline: '延续 wahaw 微笑鸡蛋基因，爱喝水、爱轻食，超标时会鼓成小圆球催你动起来。',
  },
  {
    id: 'shiba',
    name: '阿柴',
    title: 'Q版健身小柴搭子',
    tagline: '元气满满的二次元健身柴犬，天天蹲你交作业，陪你一起挥汗燃脂！',
  },
] as const;

export interface CompanionStage {
  level: number;
  name: string;
  minExp: number;
  nextExp: number | null;
  badgeTitle: string;
}

export const COMPANION_STAGES: readonly CompanionStage[] = [
  { level: 1, name: 'Lv.1 萌芽起步', minExp: 0, nextExp: 100, badgeTitle: '牛油果发带' },
  { level: 2, name: 'Lv.2 活力成长', minExp: 100, nextExp: 250, badgeTitle: '自律星徽' },
  { level: 3, name: 'Lv.3 自律进阶', minExp: 250, nextExp: 500, badgeTitle: '蛋白达人牌' },
  { level: 4, name: 'Lv.4 轻盈绽放', minExp: 500, nextExp: 900, badgeTitle: '连胜小皇冠' },
  { level: 5, name: 'Lv.5 元气冠军', minExp: 900, nextExp: null, badgeTitle: '黄金冠军光环' },
] as const;

export interface DailyQuestItem {
  id: 'meal_log' | 'calorie_budget' | 'protein_hit' | 'vital_move';
  title: string;
  detail: string;
  done: boolean;
  rewardExp: number;
  warn?: boolean;
}

export interface RedemptionQuest {
  needBurnKcal: number;
  briskWalkMin: number;
  jumpRopeMin: number;
  jogMin: number;
}

export interface CompanionSnapshot {
  character: CompanionCharacterMeta;
  mode: CompanionMode;
  visualState: CompanionVisualState;
  totalExp: number;
  stage: CompanionStage;
  stageProgressPct: number;
  expToNext: number;
  unlockedBadges: string[];
  badgeLocked: boolean;
  shieldPoints: number;
  maxShieldPoints: number;
  penaltyActive: boolean;
  isOverBudgetNow: boolean;
  isRedeemedToday: boolean;
  intakeKcal: number;
  burnedKcal: number;
  netKcal: number;
  budgetLimitKcal: number;
  netOverKcal: number;
  todayQuests: DailyQuestItem[];
  completedQuestCount: number;
  redemptionQuest: RedemptionQuest | null;
  statusTag: string;
  speech: string;
}

export interface CompanionInput {
  config: CompanionConfig;
  selectedDate: string;
  goals: ComputedGoals;
  waterGoalMl: number;
  allMeals: ReadonlyArray<MealEntry>;
  allDayExtras: ReadonlyArray<DayExtra>;
  allWeights: ReadonlyArray<WeightLog>;
  /** 可选：生理期护航设置，经期/黄体期自动同步放宽每日预算与超标阈值 */
  cycleSettings?: CycleSettings;
}

/**
 * 根据历史真实打卡数据确定性计算伴侣总成长经验值（零手填刷分，旧记录自动折算）
 */
export function computeLifetimeExp(input: Omit<CompanionInput, 'selectedDate'>): number {
  const { config, goals, waterGoalMl, allMeals, allDayExtras, allWeights, cycleSettings } = input;
  const mealsByDate = new Map<string, MealEntry[]>();
  for (const m of allMeals) {
    const arr = mealsByDate.get(m.date);
    if (arr) arr.push(m);
    else mealsByDate.set(m.date, [m]);
  }
  const extraByDate = new Map<string, DayExtra>();
  for (const e of allDayExtras) extraByDate.set(e.date, e);

  const weightDates = new Set(allWeights.map((w) => w.date));
  const allDates = new Set<string>([
    ...mealsByDate.keys(),
    ...extraByDate.keys(),
    ...weightDates,
  ]);

  const safeWaterGoal = Math.max(800, waterGoalMl || 2000);
  let exp = Math.max(0, Math.round(config.petBonusExp || 0));

  for (const d of allDates) {
    const dayMeals = mealsByDate.get(d) ?? [];
    const extra = extraByDate.get(d);
    const burned = extra?.burned ?? 0;
    const waterMl = extra?.waterMl ?? 0;
    const cycleBuf = cycleSettings ? (analyzeCycleOnDate(cycleSettings, d)?.extraKcalBuffer ?? 0) : 0;
    const effectiveGoal = applyCycleCalorieBuffer(goals, cycleBuf);
    const budgetCap = Math.round(effectiveGoal.calorieGoal * 1.05);

    if (dayMeals.length >= 1) exp += 20;
    if (dayMeals.length >= 3) exp += 15;
    if (burned >= 80) exp += 20;
    if (waterMl >= safeWaterGoal * 0.75) exp += 15;
    if (weightDates.has(d)) exp += 10;

    if (dayMeals.length >= 1) {
      const totals = sumNutrients(dayMeals);
      const net = totals.kcal - burned;
      if (net <= budgetCap) {
        exp += 25;
        // 饮食超标但靠运动拉回预算内，额外奖励翻盘经验
        if (totals.kcal > budgetCap && burned > 0) {
          exp += 30;
        }
      }
      if (totals.p >= goals.p * 0.75) {
        exp += 15;
      }
    }
  }

  return exp;
}

export function resolveCompanionStage(totalExp: number): {
  stage: CompanionStage;
  stageProgressPct: number;
  expToNext: number;
} {
  let stage = COMPANION_STAGES[0];
  for (const s of COMPANION_STAGES) {
    if (totalExp >= s.minExp) stage = s;
  }
  if (stage.nextExp === null) {
    return { stage, stageProgressPct: 100, expToNext: 0 };
  }
  const span = Math.max(1, stage.nextExp - stage.minExp);
  const pct = Math.min(100, Math.max(0, Math.round(((totalExp - stage.minExp) / span) * 100)));
  return {
    stage,
    stageProgressPct: pct,
    expToNext: Math.max(0, stage.nextExp - totalExp),
  };
}

function pickSpeech(params: {
  characterId: CompanionCharacterId;
  mode: CompanionMode;
  visualState: CompanionVisualState;
  isOverBudgetNow: boolean;
  isRedeemedToday: boolean;
  netOverKcal: number;
  completedQuestCount: number;
  intakeKcal: number;
}): { statusTag: string; speech: string } {
  const {
    characterId,
    mode,
    visualState,
    isOverBudgetNow,
    isRedeemedToday,
    netOverKcal,
    completedQuestCount,
    intakeKcal,
  } = params;

  const isEgg = characterId === 'egg';

  if (mode === 'strict' && isOverBudgetNow) {
    return {
      statusTag: `吃撑预警 · 超标 +${netOverKcal} 大卡`,
      speech: isEgg
        ? `呜哇主人今天超了 ${netOverKcal} 大卡，我都圆成一颗卤蛋球啦！快带我去动一动把热量消耗掉，就能立刻解除封印～`
        : `汪呜！今天超了 ${netOverKcal} 大卡，阿柴肚子鼓成大毛球跑不动了！快领下面的运动赎罪任务，咱俩一起翻盘！`,
    };
  }

  if (mode === 'healing' && isOverBudgetNow) {
    return {
      statusTag: '治愈陪伴 · 偶尔放纵没关系',
      speech: isEgg
        ? `今天稍微多吃了约 ${netOverKcal} 大卡，完全不用自责呀～饭后轻松散散步、明天清淡一顿就平衡回来啦，蛋宝一直陪着你！`
        : `美食也是快乐能量的一部分嘛！今天多出约 ${netOverKcal} 大卡没关系，不扣分也不罚你，明天继续稳稳打卡就好～`,
    };
  }

  if (isRedeemedToday) {
    return {
      statusTag: '赎罪翻盘成功！元气满血',
      speech: isEgg
        ? '太帅啦！！靠运动把超标热量全拉回预算内了！蛋宝恢复轻盈，徽章封印已解除，额外奖励 +30 翻盘经验！'
        : '燃起来了！！超标也不摆烂，直接用汗水打赢翻盘局，阿柴给你颁发今日最佳自律奖章！',
    };
  }

  if (visualState === 'evolved') {
    return {
      statusTag: '星光自律态 · 元气爆棚',
      speech: isEgg
        ? `今日已完成 ${completedQuestCount}/4 项成长任务！蛋白和热量控制得超稳，蛋宝正在闪闪发光茁壮成长中✨`
        : `今天 ${completedQuestCount}/4 项任务拿下！你的身材和阿柴的进化进度条都在稳稳变强，继续保持！`,
    };
  }

  if (visualState === 'workout') {
    return {
      statusTag: '燃脂元气中',
      speech: isEgg
        ? '今天的运动消耗记下来啦！一起挥汗的感觉真轻盈，记得多喝水补充优质蛋白哦～'
        : '运动打卡到位！阿柴已经热身完毕，今天的热量预算又宽裕了不少，冲鸭！',
    };
  }

  if (intakeKcal <= 0) {
    return {
      statusTag: '等待今日第一餐投喂',
      speech: isEgg
        ? '早安呀主人！拍下今天第一餐投喂蛋宝吧，每认真记一餐都会帮我攒成长经验哦～'
        : '汪！新的一天开始啦，拍一餐或者喝杯温水打卡，阿柴随时准备陪你开启轻盈一天！',
    };
  }

  return {
    statusTag: '元气成长中',
    speech: isEgg
      ? '今天的节奏刚刚好！继续把饮水和蛋白质补齐，蛋宝离下一次华丽进化就更近一步啦～'
      : '稳扎稳打就是最快的减脂秘诀！点我摸摸头还能加一点每日亲密成长值哦～',
  };
}

export function buildCompanionSnapshot(input: CompanionInput): CompanionSnapshot {
  const {
    config,
    selectedDate,
    goals,
    waterGoalMl,
    allMeals,
    allDayExtras,
    allWeights,
    cycleSettings,
  } = input;
  const character =
    COMPANION_CHARACTERS.find((c) => c.id === config.characterId) ?? COMPANION_CHARACTERS[0];
  const safeWaterGoal = Math.max(800, waterGoalMl || 2000);
  const cycleBuffer = cycleSettings
    ? (analyzeCycleOnDate(cycleSettings, selectedDate)?.extraKcalBuffer ?? 0)
    : 0;
  const effectiveGoals = applyCycleCalorieBuffer(goals, cycleBuffer);
  const budgetTargetKcal = Math.round(effectiveGoals.calorieGoal);
  // 留 5% 温和容差避免轻微波动误判；一旦超出容差，展示与主屏热量环完全一致的真实超标值
  const budgetTriggerKcal = Math.round(effectiveGoals.calorieGoal * 1.05);

  const todayMeals = allMeals.filter((m) => m.date === selectedDate);
  const todayExtra = allDayExtras.find((e) => e.date === selectedDate);
  const todayTotals = sumNutrients(todayMeals);
  const intakeKcal = Math.round(todayTotals.kcal);
  const burnedKcal = Math.round(todayExtra?.burned ?? 0);
  const waterMl = Math.round(todayExtra?.waterMl ?? 0);
  const netKcal = Math.max(0, intakeKcal - burnedKcal);

  const intakeOverTrigger = intakeKcal > budgetTriggerKcal;
  const isOverBudgetNow = todayMeals.length > 0 && netKcal > budgetTriggerKcal;
  const netOverKcal = isOverBudgetNow ? Math.max(1, netKcal - budgetTargetKcal) : 0;
  const isRedeemedToday = intakeOverTrigger && !isOverBudgetNow && burnedKcal > 0;

  const proteinTarget = Math.max(30, Math.round(goals.p * 0.75));
  const waterTarget = Math.round(safeWaterGoal * 0.75);
  const hasWeightToday = allWeights.some((w) => w.date === selectedDate);

  const todayQuests: DailyQuestItem[] = [
    {
      id: 'meal_log',
      title: '饮食打卡投喂',
      detail:
        todayMeals.length >= 3
          ? `已记 ${todayMeals.length} 餐（全勤满星）`
          : todayMeals.length >= 1
            ? `已记 ${todayMeals.length} 餐（满 3 餐享额外奖励）`
            : '今日还未记录餐食',
      done: todayMeals.length >= 1,
      rewardExp: todayMeals.length >= 3 ? 35 : 20,
    },
    {
      id: 'calorie_budget',
      title: '热量守住预算',
      detail:
        todayMeals.length === 0
          ? `今日预算目标约 ${budgetTargetKcal} 大卡`
          : isOverBudgetNow
            ? `净热量超出目标 +${netOverKcal} 大卡`
            : isRedeemedToday
              ? `靠运动抵消超标，净热量 ${netKcal} 大卡（已翻盘）`
              : `净热量 ${netKcal} / ${budgetTargetKcal} 大卡`,
      done: todayMeals.length > 0 && !isOverBudgetNow,
      warn: isOverBudgetNow && config.mode === 'strict',
      rewardExp: 25,
    },
    {
      id: 'protein_hit',
      title: '优质蛋白达标',
      detail: `已摄入 ${Math.round(todayTotals.p)}g / 目标 ${proteinTarget}g+`,
      done: todayTotals.p >= proteinTarget,
      rewardExp: 15,
    },
    {
      id: 'vital_move',
      title: '饮水 / 运动 / 称重',
      detail: `饮水 ${waterMl}ml · 运动 ${burnedKcal}大卡${hasWeightToday ? ' · 已称重' : ''}`,
      done: waterMl >= waterTarget || burnedKcal >= 80 || hasWeightToday,
      rewardExp: 20,
    },
  ];

  const completedQuestCount = todayQuests.filter((q) => q.done).length;
  const totalExp = computeLifetimeExp({
    config,
    goals,
    waterGoalMl,
    allMeals,
    allDayExtras,
    allWeights,
    cycleSettings,
  });
  const { stage, stageProgressPct, expToNext } = resolveCompanionStage(totalExp);
  const unlockedBadges = COMPANION_STAGES.filter((s) => totalExp >= s.minExp).map(
    (s) => s.badgeTitle,
  );

  const penaltyActive = config.mode === 'strict' && isOverBudgetNow;
  const maxShieldPoints = 3;
  const shieldPoints = penaltyActive ? Math.max(1, 3 - (netOverKcal >= 350 ? 2 : 1)) : 3;
  const badgeLocked = penaltyActive;

  let visualState: CompanionVisualState = 'happy';
  if (penaltyActive) {
    visualState = 'chubby';
  } else if (isRedeemedToday) {
    visualState = 'workout';
  } else if (completedQuestCount >= 3 || (stage.level >= 4 && todayMeals.length > 0)) {
    visualState = 'evolved';
  } else if (burnedKcal >= 80) {
    visualState = 'workout';
  }

  const redemptionQuest: RedemptionQuest | null =
    isOverBudgetNow
      ? {
          needBurnKcal: Math.max(80, netOverKcal),
          briskWalkMin: Math.max(10, Math.ceil(Math.max(80, netOverKcal) / 5.2)),
          jumpRopeMin: Math.max(8, Math.ceil(Math.max(80, netOverKcal) / 11.5)),
          jogMin: Math.max(10, Math.ceil(Math.max(80, netOverKcal) / 8.8)),
        }
      : null;

  const { statusTag, speech } = pickSpeech({
    characterId: character.id,
    mode: config.mode,
    visualState,
    isOverBudgetNow,
    isRedeemedToday,
    netOverKcal,
    completedQuestCount,
    intakeKcal,
  });

  return {
    character,
    mode: config.mode,
    visualState,
    totalExp,
    stage,
    stageProgressPct,
    expToNext,
    unlockedBadges,
    badgeLocked,
    shieldPoints,
    maxShieldPoints,
    penaltyActive,
    isOverBudgetNow,
    isRedeemedToday,
    intakeKcal,
    burnedKcal,
    netKcal,
    budgetLimitKcal: budgetTargetKcal,
    netOverKcal,
    todayQuests,
    completedQuestCount,
    redemptionQuest,
    statusTag,
    speech,
  };
}

export function getPettingDialogue(characterId: CompanionCharacterId, gainedExp: number): string {
  const isEgg = characterId === 'egg';
  if (gainedExp > 0) {
    return isEgg
      ? `嘿嘿好舒服～蛋宝元气 +${gainedExp} EXP！今天也要好好吃饭哦 ✨`
      : `蹭蹭主人！阿柴干劲 +${gainedExp} EXP，一起把目标拿下！`;
  }
  return isEgg
    ? '被摸得脸红红啦～今天亲密经验领满咯，完成任务还能涨更多！'
    : '摇尾巴摇成螺旋桨啦！今天摸头经验领满，快去打卡赚大经验吧！';
}
