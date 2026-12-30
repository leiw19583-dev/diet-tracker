import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight } from 'lucide-react';
import type { DayExtra, MealEntry, UserProfile, WeightLog } from '../../domain/types';
import { calcGoals } from '../../domain/nutrition/calculator';
import { buildCompanionSnapshot } from '../../domain/companion/companionEngine';
import { db, getCycleSettings } from '../../storage/db';
import { defaultCycleSettings } from '../../domain/wellness/cycleEngine';
import { useAppStore } from '../../store/useAppStore';
import { hapticLight } from '../../platform/adapter';
import { cn } from '../../components/ui/Primitives';
import { getCompanionArtwork } from './companionArt';

function useLiveCompanionSummary(profile: UserProfile) {
  const { selectedDate, companion } = useAppStore();
  const allMeals = useLiveQuery(() => db.meals.toArray(), [], [] as MealEntry[]);
  const allDayExtras = useLiveQuery(() => db.dayExtras.toArray(), [], [] as DayExtra[]);
  const allWeights = useLiveQuery(() => db.weights.toArray(), [], [] as WeightLog[]);
  const cycleSettings = useLiveQuery(
    () => getCycleSettings(profile.sex),
    [profile.sex],
    defaultCycleSettings(profile.sex),
  );
  const goals = useMemo(() => calcGoals(profile), [profile]);

  return useMemo(
    () =>
      buildCompanionSnapshot({
        config: companion,
        selectedDate,
        goals,
        waterGoalMl: profile.waterGoalMl || 2000,
        allMeals,
        allDayExtras,
        allWeights,
        cycleSettings,
      }),
    [companion, selectedDate, goals, profile.waterGoalMl, allMeals, allDayExtras, allWeights, cycleSettings],
  );
}

/**
 * 手机端今日主屏左上角伴侣实时头像入口（点击或主屏右滑拉出左侧 84% 伴侣抽屉，绝不在其他 Tab 误触）
 */
export function CompanionHeaderAvatarButton({ profile }: { profile: UserProfile }) {
  const { openCompanion } = useAppStore();
  const snapshot = useLiveCompanionSummary(profile);
  const avatarSrc = getCompanionArtwork(snapshot.character.id, snapshot.visualState);

  return (
    <button
      type="button"
      onClick={() => {
        void hapticLight();
        openCompanion();
      }}
      aria-label={`打开${snapshot.character.name}伴侣副屏`}
      className={cn(
        'relative flex lg:hidden h-9 w-9 items-center justify-center rounded-full border p-0.5 bg-[#FAF6EE] transition active:scale-95 cursor-pointer shadow-xs',
        snapshot.penaltyActive
          ? 'border-egg-yolk ring-2 ring-egg-yolk/35'
          : 'border-border',
      )}
    >
      <img
        src={avatarSrc}
        alt={snapshot.character.name}
        className="h-full w-full rounded-full object-cover"
      />
      {snapshot.penaltyActive && (
        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-egg-yolk ring-2 ring-canvas animate-pulse" />
      )}
    </button>
  );
}

/**
 * 桌面端左侧栏伴侣入口卡片
 */
export function CompanionSidebarCard({ profile }: { profile: UserProfile }) {
  const { openCompanion } = useAppStore();
  const snapshot = useLiveCompanionSummary(profile);
  const avatarSrc = getCompanionArtwork(snapshot.character.id, snapshot.visualState);

  return (
    <button
      type="button"
      onClick={() => {
        void hapticLight();
        openCompanion();
      }}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-2xl border p-2.5 text-left transition cursor-pointer',
        snapshot.penaltyActive
          ? 'border-egg-yolk/50 bg-egg-yolk-soft/65 hover:brightness-98'
          : 'border-border/60 bg-surface-subtle/80 hover:bg-surface-subtle',
      )}
    >
      <div className="relative shrink-0">
        <img
          src={avatarSrc}
          alt={snapshot.character.name}
          className="h-10 w-10 rounded-full object-cover bg-[#FAF6EE] border border-border/60"
        />
        {snapshot.penaltyActive && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-egg-yolk ring-2 ring-surface" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-extrabold text-ink truncate">
            {snapshot.character.name} · {snapshot.stage.name.split(' ')[0]}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
        </div>
        <div className="text-[11px] text-muted truncate">
          {snapshot.penaltyActive ? '吃撑预警 · 点此运动翻盘' : `左侧伴侣抽屉 · ${snapshot.totalExp} EXP`}
        </div>
      </div>
    </button>
  );
}
