import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from 'motion/react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronLeft,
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
import { db, getCycleSettings, upsertDayExtra } from '../../storage/db';
import { defaultCycleSettings } from '../../domain/wellness/cycleEngine';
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

function calcDrawerWidth(): number {
  if (typeof window === 'undefined') return 320;
  return Math.min(368, Math.round(window.innerWidth * 0.84));
}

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
    theme,
  } = useAppStore();

  const allMeals = useLiveQuery(() => db.meals.toArray(), [], [] as MealEntry[]);
  const allDayExtras = useLiveQuery(() => db.dayExtras.toArray(), [], [] as DayExtra[]);
  const allWeights = useLiveQuery(() => db.weights.toArray(), [], [] as WeightLog[]);
  const cycleSettings = useLiveQuery(
    () => getCycleSettings(profile.sex),
    [profile.sex],
    defaultCycleSettings(profile.sex),
  );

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
        cycleSettings,
      }),
    [companion, selectedDate, goals, profile.waterGoalMl, allMeals, allDayExtras, allWeights, cycleSettings],
  );

  const [drawerWidth, setDrawerWidth] = useState<number>(calcDrawerWidth);
  const [visible, setVisible] = useState<boolean>(companionOpen);
  const [previewState, setPreviewState] = useState<'live' | CompanionVisualState>('live');
  const [petSpeech, setPetSpeech] = useState<string | null>(null);
  const [petBurstKey, setPetBurstKey] = useState(0);
  const [lastPetGain, setLastPetGain] = useState(0);

  // 左侧抽屉实时 1:1 跟手位移：[-drawerWidth (完全收起), 0 (展开露出右侧约 16% 主屏)]
  const dragX = useMotionValue(-drawerWidth);
  const backdropOpacity = useTransform(dragX, [-drawerWidth, 0], [0, 1]);
  const drawerWidthRef = useRef(drawerWidth);
  drawerWidthRef.current = drawerWidth;

  const gestureRef = useRef<{
    mode: 'candidate-open' | 'candidate-close' | 'open' | 'close';
    startX: number;
    startY: number;
    startTime: number;
    locked: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => {
      const next = calcDrawerWidth();
      setDrawerWidth(next);
      if (!useAppStore.getState().companionOpen) {
        dragX.set(-next);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [dragX]);

  // 根据 companionOpen 状态驱动丝滑弹簧开合
  useEffect(() => {
    const w = drawerWidthRef.current;
    if (companionOpen) {
      setVisible(true);
      const ctrl = animate(dragX, 0, {
        type: 'spring',
        stiffness: 350,
        damping: 34,
      });
      return () => ctrl.stop();
    }
    setPreviewState('live');
    setPetSpeech(null);
    const ctrl = animate(dragX, -w, {
      type: 'spring',
      stiffness: 400,
      damping: 38,
      onComplete: () => {
        if (!useAppStore.getState().companionOpen && !gestureRef.current?.locked) {
          setVisible(false);
        }
      },
    });
    return () => ctrl.stop();
  }, [companionOpen, dragX]);

  // 键盘 ESC 关闭与页面滚动锁定
  useEffect(() => {
    if (!companionOpen) return;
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

  // 1:1 实时跟手左右拖拽引擎：
  // 1) 仅在「今日主界面 (tab === 'today')」支持右滑拉出左侧宠物抽屉，绝不在食物库/趋势/设置页误触；
  // 2) 抽屉打开后支持向左跟手拖回主界面；
  // 3) 自动避开屏幕左右 28px 边缘区，并与原生 Android 返回键拦截协同工作。
  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const state = useAppStore.getState();
      if (state.snapOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [data-no-swipe]')) return;

      const t = e.touches[0];
      const vw = window.innerWidth;

      if (!state.companionOpen) {
        // 严格限制：只有「今日」主界面才能滑动呼出伴侣副屏！
        if (state.tab !== 'today') return;
        // 避开系统边缘侧滑返回热区
        if (t.clientX < 28 || t.clientX > vw - 28) return;
        gestureRef.current = {
          mode: 'candidate-open',
          startX: t.clientX,
          startY: t.clientY,
          startTime: performance.now(),
          locked: false,
        };
      } else {
        gestureRef.current = {
          mode: 'candidate-close',
          startX: t.clientX,
          startY: t.clientY,
          startTime: performance.now(),
          locked: false,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - g.startX;
      const dy = t.clientY - g.startY;
      const w = drawerWidthRef.current;

      if (!g.locked) {
        if (Math.hypot(dx, dy) < 9) return;
        // 纵向滚动优先，避免干扰页面正常上下滑
        if (Math.abs(dy) >= Math.abs(dx) * 0.85) {
          gestureRef.current = null;
          return;
        }
        if (g.mode === 'candidate-open') {
          if (dx <= 0) {
            gestureRef.current = null;
            return;
          }
          g.locked = true;
          g.mode = 'open';
          dragX.stop();
          dragX.set(-w);
          setVisible(true);
        } else if (g.mode === 'candidate-close') {
          if (dx >= 0) {
            gestureRef.current = null;
            return;
          }
          g.locked = true;
          g.mode = 'close';
          dragX.stop();
        }
      }

      if (g.locked) {
        if (e.cancelable) e.preventDefault();
        if (g.mode === 'open') {
          dragX.set(Math.max(-w, Math.min(0, -w + dx)));
        } else if (g.mode === 'close') {
          dragX.set(Math.max(-w, Math.min(0, dx)));
        }
      }
    };

    const finishGesture = () => {
      const g = gestureRef.current;
      gestureRef.current = null;
      if (!g || !g.locked) return;

      const w = drawerWidthRef.current;
      const elapsed = Math.max(16, performance.now() - g.startTime);
      const curX = dragX.get();

      if (g.mode === 'open') {
        const progress = (w + curX) / w;
        const vx = (w + curX) / elapsed;
        if (progress > 0.28 || vx > 0.35) {
          void hapticLight();
          useAppStore.getState().openCompanion();
          animate(dragX, 0, { type: 'spring', stiffness: 350, damping: 34 });
        } else {
          animate(dragX, -w, {
            type: 'spring',
            stiffness: 420,
            damping: 38,
            onComplete: () => {
              if (!useAppStore.getState().companionOpen) setVisible(false);
            },
          });
        }
      } else if (g.mode === 'close') {
        const closedProgress = -curX / w;
        const vx = -curX / elapsed;
        if (closedProgress > 0.22 || vx > 0.35) {
          void hapticLight();
          useAppStore.getState().closeCompanion();
        } else {
          animate(dragX, 0, { type: 'spring', stiffness: 350, damping: 34 });
        }
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', finishGesture, { passive: true });
    window.addEventListener('touchcancel', finishGesture, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', finishGesture);
      window.removeEventListener('touchcancel', finishGesture);
    };
  }, [dragX]);

  if (!visible && !companionOpen) return null;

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

  const stageMotionProps =
    activeVisualState === 'workout'
      ? {
          animate: { y: [0, -6, 0], rotate: [-1.5, 1.5, -1.5] },
          transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' as const },
        }
      : activeVisualState === 'chubby'
        ? {
            animate: { scaleX: [1, 1.035, 1], scaleY: [1, 0.97, 1] },
            transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' as const },
          }
        : activeVisualState === 'evolved'
          ? {
              animate: { y: [0, -5, 0], scale: [1, 1.025, 1] },
              transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const },
            }
          : {
              animate: { y: [0, -4, 0], scaleY: [1, 1.02, 1] },
              transition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' as const },
            };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start"
      role="dialog"
      aria-modal="true"
      aria-label="元气伴侣养成副屏"
    >
      {/* 右侧露出约 16% 变暗主屏：点击空白处立即平滑返回主界面 */}
      <motion.div
        style={{ opacity: backdropOpacity }}
        onClick={closeCompanion}
        aria-label="点击返回主界面"
        className="absolute inset-0 bg-black/38 backdrop-blur-[2px]"
      />

      {/* 左侧滑出抽屉（约 84% 屏宽，1:1 跟手拖拽） */}
      <motion.aside
        style={{ x: dragX, width: drawerWidth }}
        className="sketch-drawer-edge relative z-10 flex h-full max-w-[368px] flex-col bg-canvas border-r border-border shadow-2xl rounded-r-[28px] overflow-hidden"
      >
        {/* 紫韵手绘主题专属：底部淡雅漂浮手绘花瓣点缀（纯矢量） */}
        {theme === 'sketch' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 260 120"
            className="pointer-events-none absolute bottom-10 right-4 h-24 w-48 opacity-65"
          >
            <ellipse
              cx="120"
              cy="40"
              rx="6"
              ry="3.2"
              transform="rotate(32 120 40)"
              fill="#F2C6DC"
              stroke="#493E5C"
              strokeWidth="1.2"
            />
            <ellipse
              cx="62"
              cy="72"
              rx="5.5"
              ry="2.8"
              transform="rotate(-18 62 72)"
              fill="#D5C6F2"
              stroke="#493E5C"
              strokeWidth="1.2"
            />
            <ellipse
              cx="155"
              cy="90"
              rx="4.8"
              ry="2.8"
              transform="rotate(52 155 90)"
              fill="#F6D0E2"
              stroke="#493E5C"
              strokeWidth="1.1"
            />
          </svg>
        )}

        {/* 抽屉顶部栏 */}
        <div className="flex items-center justify-between gap-2 border-b border-border/40 bg-surface/90 backdrop-blur-md px-3.5 pt-[calc(14px+env(safe-area-inset-top))] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={activeArtSrc}
              alt={snapshot.character.name}
              className="h-8 w-8 shrink-0 rounded-full object-cover border border-border/60 bg-[#FAF6EE]"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-ink leading-tight truncate">
                {snapshot.character.name}的小窝
              </div>
              <div className="text-[10px] font-semibold text-muted truncate">
                {snapshot.stage.name}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCompanion}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-surface-subtle px-2.5 py-1.5 text-[11px] font-bold text-ink hover:opacity-90 transition cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            左滑收起
          </button>
        </div>

        {/* 可滚动内容区 */}
        <div className="relative z-10 flex-1 overflow-y-auto px-3.5 py-3.5 pb-[calc(24px+env(safe-area-inset-bottom))] space-y-3.5">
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
                : '铁血模式：达标加速成长；净热量超标将变圆滚滚并派发运动赎罪任务！'}
            </p>
          </div>

          {/* 2. 双原创动漫角色秒切 */}
          <div className="grid grid-cols-2 gap-2">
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
                    'flex items-center gap-2 rounded-2xl border p-2 text-left transition cursor-pointer',
                    selected
                      ? 'border-avocado bg-avocado-soft/65 shadow-xs'
                      : 'border-border/60 bg-surface hover:bg-surface-subtle/70',
                  )}
                >
                  <img
                    src={COMPANION_ART[char.id].happy}
                    alt={char.name}
                    className="h-9 w-9 shrink-0 rounded-full object-cover border border-border/60 bg-[#FAF6EE]"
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
              'soft-card relative overflow-hidden rounded-[24px] p-3.5 transition-colors',
              activeVisualState === 'chubby'
                ? 'bg-gradient-to-b from-egg-yolk-soft/70 via-surface to-surface'
                : activeVisualState === 'evolved'
                  ? 'bg-gradient-to-b from-egg-yolk-soft/65 via-surface to-avocado-soft/45'
                  : 'bg-gradient-to-b from-avocado-soft/45 via-surface to-surface',
            )}
          >
            {/* 状态标签 + 元气盾 */}
            <div className="flex items-center justify-between gap-1.5">
              <Badge
                tone={
                  activeVisualState === 'chubby' || activeVisualState === 'evolved'
                    ? 'yolk'
                    : 'avocado'
                }
                className="max-w-[72%] truncate"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {previewState === 'live'
                    ? snapshot.statusTag
                    : `形态预览 · ${PREVIEW_STATES.find((p) => p.value === previewState)?.label}`}
                </span>
              </Badge>

              <div className="flex items-center gap-0.5 shrink-0" title="今日元气盾">
                {Array.from({ length: snapshot.maxShieldPoints }).map((_, idx) => {
                  const active = idx < snapshot.shieldPoints;
                  return active ? (
                    <Shield key={idx} className="h-3.5 w-3.5 text-avocado fill-avocado/20" />
                  ) : (
                    <ShieldAlert key={idx} className="h-3.5 w-3.5 text-egg-yolk" />
                  );
                })}
              </div>
            </div>

            {/* 可点击摸头的动漫角色立绘 */}
            <div className="relative my-2.5 flex justify-center">
              <button
                type="button"
                onClick={handlePetCharacter}
                aria-label={`摸摸${snapshot.character.name}`}
                className="group relative flex h-44 w-44 items-center justify-center rounded-full bg-[#FAF6EE] p-1.5 shadow-inner ring-4 ring-white/80 dark:ring-white/10 cursor-pointer select-none focus:outline-none"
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

                <AnimatePresence>
                  {petBurstKey > 0 && (
                    <motion.div
                      key={petBurstKey}
                      initial={{ opacity: 1, y: 0, scale: 0.85 }}
                      animate={{ opacity: 0, y: -38, scale: 1.08 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.85, ease: 'easeOut' }}
                      className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-egg-yolk px-2 py-0.5 text-[10px] font-extrabold text-white shadow-md"
                    >
                      <Heart className="h-3 w-3 fill-current" />
                      {lastPetGain > 0 ? `+${lastPetGain} EXP` : '好开心'}
                    </motion.div>
                  )}
                </AnimatePresence>

                <span className="pointer-events-none absolute -bottom-1 rounded-full bg-surface/95 border border-border/60 px-2.5 py-0.5 text-[10px] font-bold text-muted shadow-xs">
                  点我摸摸头互动
                </span>
              </button>
            </div>

            {/* 角色台词气泡 */}
            <div className="mt-3 rounded-2xl bg-surface/95 border border-border/50 px-3 py-2 text-xs leading-relaxed text-ink">
              <span className="font-extrabold text-avocado mr-1">
                {snapshot.character.name}：
              </span>
              <span>{petSpeech ?? snapshot.speech}</span>
            </div>

            {/* 形态预览快捷胶囊 */}
            <div
              data-no-swipe="true"
              className="mt-2.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar pt-0.5"
            >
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
                      'flex-1 rounded-full py-1 px-1.5 text-[10px] font-bold whitespace-nowrap transition cursor-pointer',
                      active
                        ? 'bg-ink text-canvas'
                        : 'bg-surface-subtle text-muted hover:text-ink',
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
            <section className="rounded-3xl border border-egg-yolk/45 bg-egg-yolk-soft/75 p-3.5 space-y-2.5">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
                  <Flame className="h-4 w-4 text-egg-yolk" />
                  热量赎罪翻盘任务
                </div>
                <p className="mt-1 text-[11px] text-ink/80 leading-relaxed">
                  净热量超出目标 <b className="num-display">+{snapshot.netOverKcal}</b> 大卡。补做以下任意运动即可立刻解除发胖与封印，额外赢 <b className="num-display">+30</b> 翻盘经验！
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="rounded-xl bg-surface/90 px-1.5 py-1.5 border border-border/40">
                  <div className="font-bold text-ink">快走</div>
                  <div className="num-display text-muted">
                    约 {snapshot.redemptionQuest.briskWalkMin} 分
                  </div>
                </div>
                <div className="rounded-xl bg-surface/90 px-1.5 py-1.5 border border-border/40">
                  <div className="font-bold text-ink">慢跑</div>
                  <div className="num-display text-muted">
                    约 {snapshot.redemptionQuest.jogMin} 分
                  </div>
                </div>
                <div className="rounded-xl bg-surface/90 px-1.5 py-1.5 border border-border/40">
                  <div className="font-bold text-ink">跳绳</div>
                  <div className="num-display text-muted">
                    约 {snapshot.redemptionQuest.jumpRopeMin} 分
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Button
                  size="sm"
                  variant="accent"
                  className="w-full"
                  onClick={() =>
                    void handleQuickRedemptionBurn(
                      snapshot.redemptionQuest!.needBurnKcal,
                      '赎罪运动',
                    )
                  }
                >
                  <Zap className="h-3.5 w-3.5" />
                  我已运动抵消（+{snapshot.redemptionQuest.needBurnKcal}大卡）
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => void handleQuickRedemptionBurn(120, '快走 20 分钟')}
                >
                  先记快走 20 分钟（+120大卡）
                </Button>
              </div>
            </section>
          )}

          {/* 5. 成长进度条与解锁饰品徽章 */}
          <section className="soft-card rounded-3xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-egg-yolk" />
                <span className="text-xs font-extrabold text-ink">成长进化进度</span>
              </div>
              <span className="num-display text-xs font-extrabold text-avocado">
                {snapshot.totalExp} EXP
              </span>
            </div>

            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${snapshot.stageProgressPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-avocado to-egg-yolk"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>{snapshot.stage.name}</span>
                <span>
                  {snapshot.expToNext > 0
                    ? `距下一阶还差 ${snapshot.expToNext} EXP`
                    : '已达最高冠军形态！'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {snapshot.unlockedBadges.map((badgeName, idx) => {
                const isTop = idx === snapshot.unlockedBadges.length - 1;
                const locked = isTop && snapshot.badgeLocked;
                return (
                  <span
                    key={badgeName}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border',
                      locked
                        ? 'border-egg-yolk/50 bg-egg-yolk-soft text-ink'
                        : 'border-border/50 bg-surface-subtle text-ink',
                    )}
                  >
                    {locked ? (
                      <Lock className="h-2.5 w-2.5 text-egg-yolk" />
                    ) : (
                      <Award className="h-2.5 w-2.5 text-egg-yolk" />
                    )}
                    {locked ? `${badgeName}（封印中）` : badgeName}
                  </span>
                );
              })}
            </div>
          </section>

          {/* 6. 今日 4 项成长任务 */}
          <section className="soft-card rounded-3xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-ink">
                今日成长任务（{snapshot.completedQuestCount}/4）
              </span>
              <button
                type="button"
                onClick={() => {
                  closeCompanion();
                  openSnap(undefined, 'camera');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-avocado hover:underline cursor-pointer"
              >
                <Camera className="h-3 w-3" />
                去拍一餐
              </button>
            </div>

            <div className="space-y-1.5">
              {snapshot.todayQuests.map((q) => (
                <div
                  key={q.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-2xl border px-2.5 py-2',
                    q.warn
                      ? 'border-egg-yolk/40 bg-egg-yolk-soft/50'
                      : q.done
                        ? 'border-avocado/30 bg-avocado-soft/40'
                        : 'border-border/50 bg-surface-subtle/60',
                  )}
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <CheckCircle2
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 mt-0.5',
                        q.done
                          ? 'text-avocado'
                          : q.warn
                            ? 'text-egg-yolk'
                            : 'text-muted/45',
                      )}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-ink">{q.title}</div>
                      <div className="text-[10px] text-muted truncate">{q.detail}</div>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'num-display shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold',
                      q.done
                        ? 'bg-avocado text-white dark:text-[#0d1912]'
                        : 'bg-surface text-muted border border-border/50',
                    )}
                  >
                    +{q.rewardExp}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </motion.aside>
    </div>
  );
}
