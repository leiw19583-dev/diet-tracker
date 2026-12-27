import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import type { DayExtra, MealEntry, UserProfile, WeightLog } from '../../domain/types';
import { calcGoals } from '../../domain/nutrition/calculator';
import { buildCompanionSnapshot } from '../../domain/companion/companionEngine';
import { db } from '../../storage/db';
import { useAppStore } from '../../store/useAppStore';
import { hapticLight } from '../../platform/adapter';
import { cn } from '../../components/ui/Primitives';
import { getCompanionArtwork } from './companionArt';

function useLiveCompanionSummary(profile: UserProfile) {
  const { selectedDate, companion } = useAppStore();
  const allMeals = useLiveQuery(() => db.meals.toArray(), [], [] as MealEntry[]);
  const allDayExtras = useLiveQuery(() => db.dayExtras.toArray(), [], [] as DayExtra[]);
  const allWeights = useLiveQuery(() => db.weights.toArray(), [], [] as WeightLog[]);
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
      }),
    [companion, selectedDate, goals, profile.waterGoalMl, allMeals, allDayExtras, allWeights],
  );
}

/**
 * 手机端右侧超窄贴边滑出提示条（仅 14px 宽，完全藏在页面 16px 留白边距内，绝不遮挡任何文字与卡片）
 */
export function CompanionEdgePullTab({ profile }: { profile: UserProfile }) {
  const { companionOpen, snapOpen, openCompanion } = useAppStore();
  const snapshot = useLiveCompanionSummary(profile);

  if (companionOpen || snapOpen) return null;

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={() => {
        void hapticLight();
        openCompanion();
      }}
      aria-label={`打开${snapshot.character.name}伴侣副屏`}
      className={cn(
        'fixed right-0 top-1/2 -translate-y-1/2 z-30 lg:hidden flex h-16 w-3.5 items-center justify-center rounded-l-full border border-r-0 shadow-sm backdrop-blur-md transition cursor-pointer',
        snapshot.penaltyActive
          ? 'border-amber-500/70 bg-amber-400/85 text-amber-950'
          : 'border-border/90 bg-surface/88 text-muted',
      )}
    >
      <ChevronLeft className="h-3.5 w-3.5 -ml-0.5" />
    </motion.button>
  );
}

/**
 * 手机端顶部日期条内的伴侣实时小头像按钮（零遮挡、一眼可见情绪状态与超标红点）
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
      aria-label={`查看${snapshot.character.name}养成副屏`}
      className={cn(
        'relative flex lg:hidden h-8 w-8 items-center justify-center rounded-full border p-0.5 bg-[#FAF6EE] transition active:scale-95 cursor-pointer',
        snapshot.penaltyActive
          ? 'border-amber-500 ring-2 ring-amber-400/35'
          : 'border-avocado/50',
      )}
    >
      <img
        src={avatarSrc}
        alt={snapshot.character.name}
        className="h-full w-full rounded-full object-cover"
      />
      {snapshot.penaltyActive && (
        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-canvas animate-pulse" />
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
          ? 'border-amber-500/45 bg-egg-yolk-soft/65 hover:brightness-98'
          : 'border-border bg-surface-subtle/80 hover:bg-surface-subtle',
      )}
    >
      <div className="relative shrink-0">
        <img
          src={avatarSrc}
          alt={snapshot.character.name}
          className="h-10 w-10 rounded-full object-cover bg-[#FAF6EE] border border-border/70"
        />
        {snapshot.penaltyActive && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-surface" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-extrabold text-ink truncate">
            {snapshot.character.name} · {snapshot.stage.name.split(' ')[0]}
          </span>
          <ChevronLeft className="h-3.5 w-3.5 text-muted shrink-0" />
        </div>
        <div className="text-[11px] text-muted truncate">
          {snapshot.penaltyActive ? '吃撑预警 · 点此运动翻盘' : `副屏养成 · ${snapshot.totalExp} EXP`}
        </div>
      </div>
    </button>
  );
}
