import { motion } from 'motion/react';
import { Flame, Utensils } from 'lucide-react';
import type { ComputedGoals, NutrientSum } from '../../domain/types';
import { remainingCalories } from '../../domain/nutrition/calculator';
import { EggMascot, type EggMood } from '../../components/mascot/EggMascot';
import { Card, cn } from '../../components/ui/Primitives';

interface CalorieArcCardProps {
  totals: NutrientSum;
  burned: number;
  goals: ComputedGoals;
  cycleBufferKcal?: number;
  onEditBurned: () => void;
}

/**
 * 240° 仪表盘弧形热量环 + 动态微笑鸡蛋心情 + 三大营养素胶囊条
 */
export function CalorieArcCard({
  totals,
  burned,
  goals,
  cycleBufferKcal = 0,
  onEditBurned,
}: CalorieArcCardProps) {
  const budget = goals.calorieGoal;
  const left = Math.round(remainingCalories(budget, totals.kcal, burned));
  const over = left < 0;
  const net = Math.max(0, totals.kcal - burned);
  const ratio = budget > 0 ? Math.min(1, net / budget) : 0;

  // 240 度圆弧参数
  const r = 74;
  const fullCircle = 2 * Math.PI * r;
  const arcSpan = fullCircle * (240 / 360);
  const progressLen = arcSpan * ratio;

  let mood: EggMood = 'happy';
  let moodNote = '今天节奏很稳，按计划吃饭就行';
  if (totals.kcal === 0) {
    mood = 'sleepy';
    moodNote = '还没吃第一口呢，点下方「拍一餐」记录吧';
  } else if (over) {
    mood = 'oops';
    moodNote = `略超 ${Math.abs(left)} 大卡，晚饭清淡一点或散步消化一下`;
  } else if (ratio >= 0.78 && ratio <= 1) {
    mood = 'celebrate';
    moodNote = '热量分配刚刚好，离今日自律目标很近啦！';
  }

  const macros = [
    {
      key: 'p',
      label: '蛋白质',
      val: totals.p,
      goal: goals.p,
      dotClass: 'bg-macro-p',
      barClass: 'bg-macro-p',
    },
    {
      key: 'c',
      label: '碳水',
      val: totals.c,
      goal: goals.c,
      dotClass: 'bg-macro-c',
      barClass: 'bg-macro-c',
    },
    {
      key: 'f',
      label: '脂肪',
      val: totals.f,
      goal: goals.f,
      dotClass: 'bg-macro-f',
      barClass: 'bg-macro-f',
    },
  ] as const;

  return (
    <Card className="relative overflow-hidden px-3.5 py-5 sm:p-5">
      {/* 极淡的暖光背景装饰 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-egg-yolk/10 blur-3xl"
      />

      {/* 顶部主仪表盘区 */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:gap-2">
        <div className="min-w-0 text-center">
          <div className="inline-flex items-center gap-1 text-xs font-medium text-muted whitespace-nowrap">
            <Utensils className="h-3.5 w-3.5 text-avocado shrink-0" />
            <span>已摄入</span>
          </div>
          <div className="num-display mt-1 text-2xl sm:text-[28px] font-extrabold text-ink">
            {Math.round(totals.kcal)}
          </div>
          <div className="text-[11px] text-muted whitespace-nowrap">
            目标 {budget}
            {cycleBufferKcal > 0 && (
              <span className="ml-1 font-semibold text-rose-600 dark:text-rose-300">
                (含+{cycleBufferKcal})
              </span>
            )}
          </div>
        </div>

        <div className="relative flex h-[152px] w-[152px] sm:h-[176px] sm:w-[176px] items-center justify-center">
          <svg viewBox="0 0 180 180" className="h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="wahawArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={over ? '#F472B6' : 'var(--arc-start)'} />
                <stop offset="100%" stopColor={over ? 'rgb(var(--danger-rgb))' : 'var(--arc-end)'} />
              </linearGradient>
            </defs>
            {/* 底部轨道 */}
            <circle
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke="var(--bg-subtle)"
              strokeWidth="13"
              strokeLinecap="round"
              strokeDasharray={`${arcSpan} ${fullCircle}`}
              transform="rotate(150 90 90)"
            />
            {/* 动态进度弧 */}
            <motion.circle
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke="url(#wahawArcGrad)"
              strokeWidth="13"
              strokeLinecap="round"
              transform="rotate(150 90 90)"
              initial={false}
              animate={{
                strokeDasharray: `${progressLen} ${fullCircle}`,
              }}
              transition={{ type: 'spring', stiffness: 110, damping: 20 }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
            <span className="text-[11px] font-semibold tracking-wide text-muted">
              {over ? '已超出' : '还可摄入'}
            </span>
            <motion.span
              key={left}
              initial={{ scale: 0.94, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              className={cn(
                'num-display text-[38px] sm:text-[44px] font-extrabold leading-none tracking-tight mt-0.5',
                over ? 'text-danger' : 'text-ink',
              )}
            >
              {Math.abs(left)}
            </motion.span>
            <span className="mt-1 text-xs font-medium text-muted">大卡</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onEditBurned}
          className="group min-w-0 rounded-2xl py-2 px-1 text-center hover:bg-surface-subtle transition cursor-pointer"
        >
          <div className="inline-flex items-center gap-1 text-xs font-medium text-muted whitespace-nowrap">
            <Flame className="h-3.5 w-3.5 text-egg-yolk shrink-0" />
            <span>已消耗</span>
          </div>
          <div className="num-display mt-1 text-2xl sm:text-[28px] font-extrabold text-ink">
            {Math.round(burned)}
          </div>
          <div className="text-[11px] font-semibold text-avocado whitespace-nowrap group-hover:underline">
            {burned > 0 ? '点击修改' : '+ 记录'}
          </div>
        </button>
      </div>

      {/* 微笑鸡蛋实时心情条 */}
      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-surface-subtle/85 px-3.5 py-2.5">
        <EggMascot mood={mood} size={36} className="shrink-0" />
        <p className="text-xs font-medium leading-relaxed text-ink/90">{moodNote}</p>
      </div>

      {/* 三大营养素胶囊条 */}
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border/70 pt-4">
        {macros.map((m) => {
          const pct = m.goal > 0 ? Math.min(100, (m.val / m.goal) * 100) : 0;
          const isOver = m.goal > 0 && m.val > m.goal;
          return (
            <div key={m.key} className="min-w-0">
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-ink">
                <span className="flex items-center gap-1.5 truncate">
                  <span className={cn('h-2 w-2 rounded-full shrink-0', m.dotClass)} />
                  {m.label}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <motion.div
                  initial={false}
                  animate={{ width: `${pct.toFixed(1)}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  className={cn('h-full rounded-full', isOver ? 'bg-danger' : m.barClass)}
                />
              </div>
              <div
                className={cn(
                  'num-display mt-1.5 text-[11px] font-semibold truncate',
                  isOver ? 'text-danger' : 'text-muted',
                )}
              >
                {m.val.toFixed(1)} / {m.goal.toFixed(0)}g
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
