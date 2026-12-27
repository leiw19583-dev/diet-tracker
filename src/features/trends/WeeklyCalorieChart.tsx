import { formatShortDate } from '../../domain/nutrition/dateUtils';
import { cn } from '../../components/ui/Primitives';

export interface DailyBarItem {
  date: string;
  kcal: number;
  burned: number;
}

export function WeeklyCalorieChart({
  days,
  goalKcal,
}: {
  days: DailyBarItem[];
  goalKcal: number;
}) {
  const maxVal = Math.max(goalKcal * 1.18, ...days.map((d) => d.kcal), 1500);
  const goalPct = Math.min(95, (goalKcal / maxVal) * 100);

  return (
    <div className="space-y-2.5">
      <div className="relative h-36 pt-3">
        {/* 目标基准虚线 */}
        <div
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-egg-yolk/80 z-10 flex justify-end"
          style={{ bottom: `${goalPct}%` }}
        >
          <span className="num-display -mt-4 rounded bg-surface/90 px-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
            目标 {goalKcal}
          </span>
        </div>

        <div className="grid h-full items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((d) => {
            const pct = Math.min(100, (d.kcal / maxVal) * 100);
            const over = d.kcal - d.burned > goalKcal;
            return (
              <div
                key={d.date}
                title={`${d.date}：摄入 ${Math.round(d.kcal)} 大卡`}
                className="flex h-full flex-col items-center justify-end gap-1"
              >
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    className={cn(
                      'w-full max-w-[26px] rounded-t-lg transition-all duration-300',
                      d.kcal === 0
                        ? 'bg-surface-subtle h-1'
                        : over
                          ? 'bg-danger/80'
                          : 'bg-avocado/85',
                    )}
                    style={{ height: d.kcal === 0 ? '4px' : `${Math.max(8, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="grid gap-1.5 text-center"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((d, i) => (
          <span
            key={d.date}
            className="num-display text-[10px] text-muted truncate"
          >
            {days.length <= 7 || i % 2 === 0 || i === days.length - 1
              ? formatShortDate(d.date)
              : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
