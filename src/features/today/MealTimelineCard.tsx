import { Apple, BookmarkPlus, Camera, Copy, Moon, Plus, Sparkles, Sun, Sunrise } from 'lucide-react';
import type { MealEntry, MealKey, MealMeta, MealPreset, PhotoRecord } from '../../domain/types';
import { sumNutrients } from '../../domain/nutrition/calculator';
import { Badge, Card, cn } from '../../components/ui/Primitives';

const MEAL_ICONS: Record<MealKey, typeof Sunrise> = {
  breakfast: Sunrise,
  lunch: Sun,
  dinner: Moon,
  snack: Apple,
};

const MEAL_TINT: Record<MealKey, string> = {
  breakfast: 'bg-amber-500/12 text-amber-600 dark:text-amber-300',
  lunch: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  dinner: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300',
  snack: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
};

interface MealTimelineCardProps {
  meta: MealMeta;
  budget: number;
  items: MealEntry[];
  photoMap: ReadonlyMap<string, PhotoRecord>;
  yesterdayCount: number;
  quickPresets?: ReadonlyArray<MealPreset>;
  onAddSearch: (meal: MealKey) => void;
  onAddSnap: (meal: MealKey) => void;
  onCopyYesterday: (meal: MealKey) => void;
  onSaveAsPreset?: (meal: MealKey) => void;
  onApplyPreset?: (preset: MealPreset, meal: MealKey) => void;
  onEditEntry: (entry: MealEntry) => void;
  onPreviewPhoto: (src: string, caption: string) => void;
}

export function MealTimelineCard({
  meta,
  budget,
  items,
  photoMap,
  yesterdayCount,
  quickPresets = [],
  onAddSearch,
  onAddSnap,
  onCopyYesterday,
  onSaveAsPreset,
  onApplyPreset,
  onEditEntry,
  onPreviewPhoto,
}: MealTimelineCardProps) {
  const Icon = MEAL_ICONS[meta.key];
  const sum = sumNutrients(items);
  const mealBudget = Math.round(budget * meta.share);
  const pct = mealBudget > 0 ? Math.min(100, (sum.kcal / mealBudget) * 100) : 0;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
              MEAL_TINT[meta.key],
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-ink">{meta.name}</h3>
              <span className="text-[11px] text-muted hidden sm:inline">{meta.timeHint}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
              <span>
                <b className="num-display text-sm font-bold text-ink">{Math.round(sum.kcal)}</b> /{' '}
                {mealBudget} 大卡
              </span>
              {items.length > 0 && (
                <span className="hidden sm:inline text-[11px]">
                  · 蛋{sum.p.toFixed(0)} 碳{sum.c.toFixed(0)} 脂{sum.f.toFixed(0)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onAddSnap(meta.key)}
            aria-label={`拍照记录${meta.name}`}
            title="拍照识热量"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-egg-yolk-soft text-amber-700 hover:brightness-95 active:scale-95 transition cursor-pointer dark:text-amber-300"
          >
            <Camera className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onAddSearch(meta.key)}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:bg-surface-subtle active:scale-95 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            记录
          </button>
        </div>
      </div>

      {/* 餐次迷你进度条 */}
      {items.length > 0 && (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface-subtle">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              sum.kcal > mealBudget * 1.15 ? 'bg-danger' : 'bg-avocado/70',
            )}
            style={{ width: `${pct.toFixed(0)}%` }}
          />
        </div>
      )}

      {/* 餐次记录列表 */}
      {items.length > 0 ? (
        <div className="mt-3 space-y-2">
          <ul className="divide-y divide-border/70">
            {items.map((entry) => {
              const photo = entry.photoId ? photoMap.get(entry.photoId) : undefined;
              return (
                <li key={entry.id} className="py-2.5 first:pt-1 last:pb-0">
                  <div className="flex items-center gap-3">
                    {photo && (
                      <button
                        type="button"
                        onClick={() => onPreviewPhoto(photo.dataUrl, `${entry.name} · ${Math.round(entry.kcal)} 大卡`)}
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-subtle ring-1 ring-border cursor-pointer hover:opacity-90 transition"
                        aria-label={`查看大图：${entry.name}`}
                      >
                        <img
                          src={photo.thumbDataUrl || photo.dataUrl}
                          alt={entry.name}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      className="flex flex-1 min-w-0 items-center justify-between gap-2 text-left rounded-xl py-1 px-1.5 -mx-1.5 hover:bg-surface-subtle/80 transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-ink truncate">
                            {entry.name}
                          </span>
                          {entry.entrySource === 'ai-photo' && (
                            <Badge tone="yolk" className="py-0 px-1.5 text-[10px]">
                              <Sparkles className="h-2.5 w-2.5" />
                              AI 拆解
                            </Badge>
                          )}
                          {entry.entrySource === 'barcode' && (
                            <Badge tone="blue" className="py-0 px-1.5 text-[10px]">
                              条码
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-muted">
                          {entry.grams} 克
                          {entry.aiMeta
                            ? ` · 约 ${entry.aiMeta.minKcal}–${entry.aiMeta.maxKcal} 大卡（${entry.aiMeta.ingredients.length}项食材）`
                            : ` · 蛋${entry.p} 碳${entry.c} 脂${entry.f}`}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="num-display text-base font-bold text-ink">
                          {Math.round(entry.kcal)}
                        </span>
                        <span className="ml-0.5 text-[11px] text-muted">大卡</span>
                      </div>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {onSaveAsPreset && (
            <div className="flex justify-end pt-1 border-t border-border/50">
              <button
                type="button"
                onClick={() => onSaveAsPreset(meta.key)}
                className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-avocado hover:bg-avocado-soft/70 transition cursor-pointer"
              >
                <BookmarkPlus className="h-3 w-3" />
                存为常吃套餐
              </button>
            </div>
          )}
        </div>
      ) : (
        (yesterdayCount > 0 || quickPresets.length > 0) && (
          <div className="mt-3 space-y-2">
            {yesterdayCount > 0 && (
              <div className="flex items-center justify-between rounded-2xl bg-surface-subtle/60 px-3 py-2 text-xs text-muted">
                <span>昨天{meta.name}记了 {yesterdayCount} 项</span>
                <button
                  type="button"
                  onClick={() => onCopyYesterday(meta.key)}
                  className="inline-flex items-center gap-1 font-semibold text-avocado hover:underline cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  一键复制
                </button>
              </div>
            )}
            {quickPresets.length > 0 && onApplyPreset && (
              <div className="flex flex-wrap items-center gap-1.5">
                {quickPresets.slice(0, 2).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset, meta.key)}
                    className="inline-flex items-center gap-1 rounded-full border border-avocado/25 bg-avocado-soft/45 px-3 py-1 text-[11px] font-semibold text-avocado hover:bg-avocado-soft transition cursor-pointer max-w-full"
                  >
                    <Plus className="h-3 w-3 shrink-0" />
                    <span className="truncate">常吃：{preset.name}</span>
                    <span className="num-display opacity-80 shrink-0">
                      {Math.round(preset.totalKcal)}卡
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </Card>
  );
}
