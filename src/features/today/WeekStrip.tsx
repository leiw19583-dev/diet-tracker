import { ChevronLeft, ChevronRight, Moon, Palette, Sun } from 'lucide-react';
import type { UserProfile } from '../../domain/types';
import {
  addDays,
  formatDateCN,
  todayStr,
  weekdayCN,
  weekOf,
} from '../../domain/nutrition/dateUtils';
import { cn } from '../../components/ui/Primitives';
import { useAppStore } from '../../store/useAppStore';
import { nextQuickTheme } from '../../components/layout/AppShell';
import { CompanionHeaderAvatarButton } from '../companion/CompanionEdgeTrigger';

export function WeekStrip({
  profile,
  selectedDate,
  onSelectDate,
  loggedDates,
  resolvedDark,
}: {
  profile: UserProfile;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  loggedDates: ReadonlySet<string>;
  resolvedDark: boolean;
}) {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const showToast = useAppStore((s) => s.showToast);
  const today = todayStr();
  const week = weekOf(selectedDate);
  const isToday = selectedDate === today;

  const handleCycleTheme = () => {
    const { next, label } = nextQuickTheme(theme, resolvedDark);
    setTheme(next);
    showToast(`已切换外观主题：${label}`);
  };

  return (
    <header className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CompanionHeaderAvatarButton profile={profile} />
          <button
            type="button"
            disabled={isToday}
            onClick={() => onSelectDate(today)}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer',
              isToday
                ? 'bg-avocado-soft text-avocado'
                : 'bg-surface border border-border/60 text-ink hover:bg-surface-subtle',
            )}
          >
            {isToday ? '今天' : '回到今天'}
          </button>
          <button
            type="button"
            onClick={handleCycleTheme}
            aria-label="切换外观主题"
            className="flex lg:hidden h-8 w-8 items-center justify-center rounded-full bg-surface border border-border/60 text-muted hover:text-ink cursor-pointer"
          >
            {theme === 'sketch' ? (
              <Palette className="h-4 w-4 text-avocado" />
            ) : resolvedDark ? (
              <Sun className="h-4 w-4 text-egg-yolk" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="前一天"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-subtle text-ink transition cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-[104px] text-center">
            <div className="text-base font-extrabold tracking-tight text-ink">
              {formatDateCN(selectedDate)}
            </div>
            <div className="text-[11px] font-medium text-muted">
              {isToday ? '今天' : `星期${weekdayCN(selectedDate)}`}
            </div>
          </div>
          <button
            type="button"
            aria-label="后一天"
            disabled={selectedDate >= today}
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-subtle text-ink transition disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* 7 天紧凑圆角打卡日历条 */}
      <div className="grid grid-cols-7 gap-1.5">
        {week.map((date) => {
          const isFuture = date > today;
          const isSel = date === selectedDate;
          const isDayToday = date === today;
          const hasLog = loggedDates.has(date);

          return (
            <button
              key={date}
              type="button"
              disabled={isFuture}
              onClick={() => onSelectDate(date)}
              aria-current={isSel ? 'date' : undefined}
              className={cn(
                'flex flex-col items-center justify-center rounded-2xl py-2 transition cursor-pointer',
                isSel
                  ? 'bg-avocado text-white shadow-sm dark:text-[#0d1912]'
                  : 'bg-surface/75 border border-border/60 text-ink hover:bg-surface',
                isFuture && 'opacity-35 cursor-default',
              )}
            >
              <span
                className={cn(
                  'text-[11px] font-medium',
                  isSel ? 'opacity-90' : isDayToday ? 'text-avocado font-bold' : 'text-muted',
                )}
              >
                {weekdayCN(date)}
              </span>
              <span className="num-display mt-0.5 text-base font-bold leading-none">
                {Number(date.slice(8))}
              </span>
              <span
                className={cn(
                  'mt-1.5 h-1.5 w-1.5 rounded-full',
                  hasLog
                    ? isSel
                      ? 'bg-white dark:bg-[#0d1912]'
                      : 'bg-egg-yolk'
                    : 'bg-transparent',
                )}
              />
            </button>
          );
        })}
      </div>
    </header>
  );
}
