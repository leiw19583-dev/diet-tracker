import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Flame,
  Heart,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  CompanionMode,
  CompanionVisualState,
  DayExtra,
  MealEntry,
  UserProfile,
  WeightLog,
} from '../../domain/types';
import { calcGoals } from '../../domain/nutrition/calculator';
import {
  buildCompanionSnapshot,
  COMPANION_CHARACTERS,
  getPettingDialogue,
} from '../../domain/companion/companionEngine';
import { db, upsertDayExtra } from '../../storage/db';
import { useAppStore } from '../../store/useAppStore';
import { hapticLight, hapticMedium } from '../../platform/adapter';
import { Badge, Button, SegmentedControl, cn } from '../../components/ui/Primitives';
import { COMPANION_ART, getCompanionArtwork } from './companionArt';

const PREVIEW_STATES: ReadonlyArray<{ value: 'live' | CompanionVisualState; label: string }> = [
  { value: 'live', label: '今日实况' },
  { value: 'happy', label: '日常' },
  { value: 'evolved', label: '进化' },
  { value: 'chubby', label: '超标' },
  { value: 'workout', label: '运动' },
];

export function CompanionDrawer({ profile }: { profile: UserProfile }) {
  const {
    companionOpen,
    closeCompanion,
    selectedDate,
    companion,
    setCompanion,
    petCompanion,
    openSnap,
    showToast,
  } = useAppStore();

  const allMeals = useLiveQuery(() => db.meals.toArray(), [], [] as MealEntry[]);
  const allDayExtras = useLiveQuery(() => db.dayExtras.toArray(), [], [] as DayExtra[]);
  const allWeights = useLiveQuery(() => db.weights.toArray(), [], [] as WeightLog[]);

  const goals = useMemo(() => calcGoals(profile), [profile]);
  const snapshot = useMemo(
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

  const [previewState, setPreviewState] = useState<'live' | CompanionVisualState>('live');
  const [petSpeech, setPetSpeech] = useState<string | null>(null);
  const [petBurstKey, setPetBurstKey] = useState(0);
  const [lastPetGain, setLastPetGain] = useState(0);

  // 右滑关闭手势跟踪
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!companionOpen) {
      setPreviewState('live');
      setPetSpeech(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCompanion();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [companionOpen, closeCompanion]);

  const activeVisualState: CompanionVisualState =
    previewState === 'live' ? snapshot.visualState : previewState;
  const activeArtSrc = getCompanionArtwork(companion.characterId, activeVisualState);

  const handlePetCharacter = () => {
    void hapticLight();
    const { gainedExp } = petCompanion(selectedDate);
    setLastPetGain(gainedExp);
    setPetBurstKey((k) => k + 1);
    setPetSpeech(getPettingDialogue(companion.characterId, gainedExp));
  };

  const handleQuickRedemptionBurn = async (addKcal: number, label: string) => {
    void hapticMedium();
    const nextBurned = snapshot.burnedKcal + addKcal;
    await upsertDayExtra(selectedDate, { burned: nextBurned });
    setPreviewState('live');
    setPetSpeech(null);
    const remaining = Math.max(0, snapshot.netOverKcal - addKcal);
    if (remaining === 0 && snapshot.isOverBudgetNow) {
      showToast(`${label}已记入！成功抵消超标热量，伴侣满血翻盘！`, 'success');
    } else {
      showToast(`已记录${label}（+${addKcal} 大卡消耗）`, 'success');
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    // 在副屏向右滑出，丝滑返回主界面
    if (dx > 64 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      void hapticLight();
      closeCompanion();
    }
  };

  const stageMotionProps =
    activeVisualState === 'workout'
      ? {
          animate: { y: [0, -7, 0], rotate: [-1.5, 1.5, -1.5] },
          transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' as const },
        }
      : activeVisualState === 'chubby'
        ? {
            animate: { scaleX: [1, 1.035, 1], scaleY: [1, 0.97, 1] },
            transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' as const },
          }
        : activeVisualState === 'evolved'
          ? {
              animate: { y: [0, -6, 0], scale: [1, 1.025, 1] },
              transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const },
            }
          : {
              animate: { y: [0, -4, 0], scaleY: [1, 1.02, 1] },
              transition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' as const },
            };

  return (
    <AnimatePresence>
      {companionOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="元气伴侣养成副屏"
        >
          {/* 半透明遮罩 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeCompanion}
            className="absolute inset-0 bg-black/40 backdrop-blur-[3px]"
          />

          {/* 右侧滑出副界面 */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 330, damping: 32 }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative z-10 flex h-full w-full max-w-[440px] flex-col bg-canvas border-l border-border shadow-2xl sm:rounded-l-[32px] overflow-hidden"
          >
            {/* 顶部导航条 */}
            <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface/90 backdrop-blur-md px-4 pt-[calc(14px+env(safe-area-inset-top))] pb-3">
              <button
                type="button"
                onClick={closeCompanion}
                className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-3 py-1.5 text-xs font-bold text-ink hover:bg-border/60 transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
                右滑返回主屏
              </button>

              <div className="flex items-center gap-1.5">
                <Badge tone={snapshot.penaltyActive ? 'danger' : 'avocado'}>
                  {snapshot.stage.name}
                </Badge>
              </div>
            </div>

            {/* 可滚动主体 */}
            <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(28px+env(safe-area-inset-bottom))] space-y-4">
              {/* 1. 双模式切换：治愈成长 vs 铁血自律 */}
              <div className="space-y-1.5">
                <SegmentedControl<CompanionMode>
                  value={companion.mode}
                  onChange={(mode) => {
                    void hapticLight();
                    setCompanion({ mode });
                    setPetSpeech(null);
                    setPreviewState('live');
                  }}
                  options={[
                    { value: 'healing', label: '治愈成长 · 不罚' },
                    { value: 'strict', label: '铁血自律 · 奖惩' },
                  ]}
                />
                <p className="px-1 text-[11px] text-muted leading-relaxed">
                  {companion.mode === 'healing'
                    ? '治愈模式：专注日常打卡与正向进化，偶尔吃超也不扣盾不责怪。'
                    : '铁血模式：达标加速成长；若今日净热量超标将变圆滚滚并派发运动赎罪任务！'}
                </p>
              </div>

              {/* 2. 双原创动漫角色秒切 */}
              <div className="grid grid-cols-2 gap-2.5">
                {COMPANION_CHARACTERS.map((char) => {
                  const selected = companion.characterId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        void hapticLight();
                        setCompanion({ characterId: char.id });
                        setPetSpeech(null);
                      }}
                      className={cn(
                        'flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition cursor-pointer',
                        selected
                          ? 'border-avocado bg-avocado-soft/55 shadow-xs'
                          : 'border-border bg-surface hover:bg-surface-subtle/70',
                      )}
                    >
                      <img
                        src={COMPANION_ART[char.id].happy}
                        alt={char.name}
                        className="h-11 w-11 shrink-0 rounded-full object-cover border border-border/70 bg-[#FAF6EE]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-ink truncate">{char.name}</div>
                        <div className="text-[10px] text-muted truncate">{char.title}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 3. 高清原创动漫立绘互动舞台 */}
              <section
                className={cn(
                  'relative overflow-hidden rounded-[28px] border p-4 transition-colors',
                  activeVisualState === 'chubby'
                    ? 'border-amber-500/45 bg-gradient-to-b from-amber-50/90 via-surface to-surface dark:from-amber-950/35'
                    : activeVisualState === 'evolved'
                      ? 'border-egg-yolk/50 bg-gradient-to-b from-egg-yolk-soft/75 via-surface to-avocado-soft/45'
                      : 'border-border bg-gradient-to-b from-avocado-soft/55 via-surface to-surface',
                )}
              >
                {/* 顶部状态标签 + 元气盾 */}
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    tone={
                      activeVisualState === 'chubby'
                        ? 'yolk'
                        : activeVisualState === 'evolved'
                          ? 'yolk'
                          : 'avocado'
                    }
                  >
                    <Sparkles className="h-3 w-3" />
                    {previewState === 'live'
                      ? snapshot.statusTag
                      : `形态预览 · ${PREVIEW_STATES.find((p) => p.value === previewState)?.label}`}
                  </Badge>

                  <div className="flex items-center gap-1" title="今日元气盾">
                    {Array.from({ length: snapshot.maxShieldPoints }).map((_, idx) => {
                      const active = idx < snapshot.shieldPoints;
                      return active ? (
                        <Shield
                          key={idx}
                          className="h-4 w-4 text-avocado fill-avocado/20"
                        />
                      ) : (
                        <ShieldAlert
                          key={idx}
                          className="h-4 w-4 text-amber-500"
                        />
                      );
                    })}
                  </div>
                </div>

                {/* 可点击摸头的动漫角色立绘 */}
                <div className="relative my-3 flex justify-center">
                  <button
                    type="button"
                    onClick={handlePetCharacter}
                    aria-label={`摸摸${snapshot.character.name}`}
                    className="group relative flex h-56 w-56 items-center justify-center rounded-full bg-[#FAF6EE] p-2 shadow-inner ring-4 ring-white/80 dark:ring-white/10 cursor-pointer select-none focus:outline-none"
                  >
                    <motion.img
                      key={`${companion.characterId}-${activeVisualState}`}
                      src={activeArtSrc}
                      alt={`${snapshot.character.name} - ${activeVisualState}`}
                      initial={{ opacity: 0.4, scale: 0.9 }}
                      whileTap={{ scale: 0.91 }}
                      {...stageMotionProps}
                      className="h-full w-full rounded-full object-contain pointer-events-none"
                    />

                    {/* 点击摸头飘出的爱心与经验浮标 */}
                    <AnimatePresence>
                      {petBurstKey > 0 && (
                        <motion.div
                          key={petBurstKey}
                          initial={{ opacity: 1, y: 0, scale: 0.85 }}
                          animate={{ opacity: 0, y: -42, scale: 1.1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.85, ease: 'easeOut' }}
                          className="pointer-events-none absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-egg-yolk px-2.5 py-1 text-[11px] font-extrabold text-white shadow-md"
                        >
                          <Heart className="h-3 w-3 fill-current" />
                          {lastPetGain > 0 ? `+${lastPetGain} EXP` : '好开心'}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <span className="pointer-events-none absolute -bottom-1 rounded-full bg-surface/95 border border-border px-2.5 py-0.5 text-[10px] font-bold text-muted shadow-xs">
                      点我摸摸头互动
                    </span>
                  </button>
                </div>

                {/* 角色台词气泡 */}
                <div className="mt-4 rounded-2xl bg-surface/95 border border-border/80 px-3.5 py-2.5 text-xs leading-relaxed text-ink shadow-xs">
                  <span className="font-extrabold text-avocado mr-1.5">
                    {snapshot.character.name}：
                  </span>
                  <span>{petSpeech ?? snapshot.speech}</span>
                </div>

                {/* 形态预览快捷胶囊（方便直接体验 4 种二次元立绘） */}
                <div className="mt-3 flex items-center justify-between gap-1 overflow-x-auto pt-1">
                  {PREVIEW_STATES.map((st) => {
                    const active = previewState === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => {
                          void hapticLight();
                          setPreviewState(st.value);
                        }}
                        className={cn(
                          'flex-1 rounded-full py-1 px-2 text-[11px] font-bold whitespace-nowrap transition cursor-pointer',
                          active
                            ? 'bg-ink text-canvas'
                            : 'bg-surface-subtle/90 text-muted hover:text-ink',
                        )}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. 铁血模式超标「运动赎罪翻盘」专属任务卡 */}
              {snapshot.penaltyActive && snapshot.redemptionQuest && (
                <section className="rounded-3xl border border-amber-500/40 bg-egg-yolk-soft/70 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-900 dark:text-amber-200">
                        <Flame className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                        热量赎罪翻盘任务
                      </div>
                      <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-200/85 leading-relaxed">
                        当前净热量超出预算 <b className="num-display">+{snapshot.netOverKcal}</b> 大卡。补做以下任意运动即可立刻解除发胖状态与徽章封印，额外赢 <b className="num-display">+30</b> 翻盘经验！
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                    <div className="rounded-xl bg-surface/85 px-2 py-2 border border-amber-500/20">
                      <div className="font-bold text-ink">快走</div>
                      <div className="num-display text-muted">
                        约 {snapshot.redemptionQuest.briskWalkMin} 分钟
                      </div>
                    </div>
                    <div className="rounded-xl bg-surface/85 px-2 py-2 border border-amber-500/20">
                      <div className="font-bold text-ink">慢跑</div>
                      <div className="num-display text-muted">
                        约 {snapshot.redemptionQuest.jogMin} 分钟
                      </div>
                    </div>
                    <div className="rounded-xl bg-surface/85 px-2 py-2 border border-amber-500/20">
                      <div className="font-bold text-ink">跳绳</div>
                      <div className="num-display text-muted">
                        约 {snapshot.redemptionQuest.jumpRopeMin} 分钟
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="accent"
                      className="flex-1"
                      onClick={() =>
                        void handleQuickRedemptionBurn(
                          snapshot.redemptionQuest!.needBurnKcal,
                          `赎罪运动`,
                        )
                      }
                    >
                      <Zap className="h-3.5 w-3.5" />
                      我已运动抵消（+{snapshot.redemptionQuest.needBurnKcal}大卡）
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleQuickRedemptionBurn(120, '快走 20 分钟')}
                    >
                      先记快走 +120
                    </Button>
                  </div>
                </section>
              )}

              {/* 5. 成长进度条与解锁饰品徽章 */}
              <section className="soft-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-egg-yolk" />
                    <span className="text-sm font-extrabold text-ink">成长进化进度</span>
                  </div>
                  <span className="num-display text-xs font-extrabold text-avocado">
                    {snapshot.totalExp} EXP
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${snapshot.stageProgressPct}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-avocado to-egg-yolk"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>{snapshot.stage.name}</span>
                    <span>
                      {snapshot.expToNext > 0
                        ? `距下一阶段还差 ${snapshot.expToNext} EXP`
                        : '已达最高冠军形态！'}
                    </span>
                  </div>
                </div>

                {/* 解锁徽章（铁血超标时最高徽章玩趣封印） */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {snapshot.unlockedBadges.map((badgeName, idx) => {
                    const isTop = idx === snapshot.unlockedBadges.length - 1;
                    const locked = isTop && snapshot.badgeLocked;
                    return (
                      <span
                        key={badgeName}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border',
                          locked
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : 'border-border bg-surface-subtle text-ink',
                        )}
                      >
                        {locked ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Award className="h-3 w-3 text-egg-yolk" />
                        )}
                        {locked ? `${badgeName}（封印中）` : badgeName}
                      </span>
                    );
                  })}
                </div>
              </section>

              {/* 6. 今日 4 项成长任务（自动联动真实饮食与运动数据） */}
              <section className="soft-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-ink">
                    今日成长任务（{snapshot.completedQuestCount}/4）
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      closeCompanion();
                      openSnap(undefined, 'camera');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-avocado hover:underline cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    去拍一餐
                  </button>
                </div>

                <div className="space-y-2">
                  {snapshot.todayQuests.map((q) => (
                    <div
                      key={q.id}
                      className={cn(
                        'flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5',
                        q.warn
                          ? 'border-amber-500/35 bg-egg-yolk-soft/50'
                          : q.done
                            ? 'border-avocado/25 bg-avocado-soft/35'
                            : 'border-border bg-surface-subtle/50',
                      )}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <CheckCircle2
                          className={cn(
                            'h-4 w-4 shrink-0 mt-0.5',
                            q.done
                              ? 'text-avocado'
                              : q.warn
                                ? 'text-amber-500'
                                : 'text-muted/45',
                          )}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-ink">{q.title}</div>
                          <div className="text-[11px] text-muted truncate">{q.detail}</div>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'num-display shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                          q.done
                            ? 'bg-avocado text-white dark:text-[#0d1912]'
                            : 'bg-surface text-muted border border-border',
                        )}
                      >
                        +{q.rewardExp} EXP
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
