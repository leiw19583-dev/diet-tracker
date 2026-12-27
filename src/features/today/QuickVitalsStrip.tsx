import { Droplets, Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import type { WeightLog } from '../../domain/types';
import { formatDateCN } from '../../domain/nutrition/dateUtils';
import { round1 } from '../../domain/nutrition/calculator';
import { Card, cn } from '../../components/ui/Primitives';

interface QuickVitalsStripProps {
  selectedDate: string;
  waterMl: number;
  waterGoalMl: number;
  latestWeight: WeightLog | null;
  prevWeight: WeightLog | null;
  onAddWater: (deltaMl: number) => void;
  onOpenWeightSheet: () => void;
}

export function QuickVitalsStrip({
  selectedDate,
  waterMl,
  waterGoalMl,
  latestWeight,
  prevWeight,
  onAddWater,
  onOpenWeightSheet,
}: QuickVitalsStripProps) {
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(500, waterGoalMl)) * 100));
  const delta =
    latestWeight && prevWeight ? round1(latestWeight.kg - prevWeight.kg) : null;

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* 饮水快捷打卡卡 */}
      <Card className="p-4 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-sky-500/8 transition-all duration-500"
          style={{ height: `${waterPct}%` }}
        />
        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Droplets className="h-3.5 w-3.5 text-sky-500" />
            今日饮水
          </span>
          <span className="num-display text-[11px] font-bold text-sky-600 dark:text-sky-400">
            {waterPct}%
          </span>
        </div>

        <div className="relative mt-2.5 flex items-baseline gap-1">
          <span className="num-display text-2xl font-extrabold text-ink">{waterMl}</span>
          <span className="text-xs text-muted">/ {waterGoalMl}ml</span>
        </div>

        <div className="relative mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddWater(250)}
            className="flex flex-1 items-center justify-center gap-1 rounded-full bg-sky-500/14 px-2.5 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-500/20 active:scale-95 transition cursor-pointer dark:text-sky-300"
          >
            <Plus className="h-3.5 w-3.5" />
            250ml
          </button>
          {waterMl >= 250 && (
            <button
              type="button"
              onClick={() => onAddWater(-250)}
              className="rounded-full bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
              title="撤销一杯"
            >
              -
            </button>
          )}
        </div>
      </Card>

      {/* 体重快捷卡 */}
      <Card className="p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted truncate">
            <Scale className="h-3.5 w-3.5 text-avocado" />
            体重
          </span>
          {latestWeight && latestWeight.date !== selectedDate && (
            <span className="text-[10px] text-muted shrink-0">
              {formatDateCN(latestWeight.date)}
            </span>
          )}
        </div>

        <div className="mt-2.5">
          {latestWeight ? (
            <>
              <div className="flex items-baseline gap-1">
                <span className="num-display text-2xl font-extrabold text-ink">
                  {latestWeight.kg.toFixed(1)}
                </span>
                <span className="text-xs text-muted">公斤</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold">
                {delta === null ? (
                  <span className="text-muted">首次记录</span>
                ) : delta < 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-avocado">
                    <TrendingDown className="h-3 w-3" />
                    较上次 {delta.toFixed(1)} kg
                  </span>
                ) : delta > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-danger">
                    <TrendingUp className="h-3 w-3" />
                    较上次 +{delta.toFixed(1)} kg
                  </span>
                ) : (
                  <span className="text-muted">较上次持平</span>
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-muted py-2">还没有体重记录</div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenWeightSheet}
          className={cn(
            'mt-3 w-full rounded-full py-1.5 text-xs font-bold transition cursor-pointer',
            'bg-surface-subtle text-ink hover:bg-border/70',
          )}
        >
          {latestWeight && latestWeight.date === selectedDate ? '修改今日体重' : '记录体重'}
        </button>
      </Card>
    </div>
  );
}
