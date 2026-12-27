import { useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Camera,
  Moon,
  Settings,
  Sun,
  TrendingDown,
  UtensilsCrossed,
} from 'lucide-react';
import type { UserProfile } from '../../domain/types';
import { useAppStore, type NavTab } from '../../store/useAppStore';
import { EggMascot } from '../mascot/EggMascot';
import { cn } from '../ui/Primitives';
import { hapticLight } from '../../platform/adapter';
import {
  CompanionEdgePullTab,
  CompanionSidebarCard,
} from '../../features/companion/CompanionEdgeTrigger';

const NAV_ITEMS: ReadonlyArray<{ id: NavTab; label: string; icon: typeof UtensilsCrossed }> = [
  { id: 'today', label: '今日', icon: UtensilsCrossed },
  { id: 'trends', label: '趋势', icon: TrendingDown },
  { id: 'foods', label: '食物库', icon: BookOpen },
  { id: 'settings', label: '我的', icon: Settings },
];

export function AppShell({
  children,
  profile,
  resolvedDark,
}: {
  children: ReactNode;
  profile: UserProfile;
  resolvedDark: boolean;
}) {
  const {
    tab,
    setTab,
    openSnap,
    snapOpen,
    companionOpen,
    openCompanion,
    theme,
    setTheme,
    toast,
  } = useAppStore();

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleMainTouchStart = (e: React.TouchEvent) => {
    if (snapOpen || companionOpen || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [data-no-swipe]')) return;
    const t = e.touches[0];
    // 避开屏幕最左右 24px，防止与 Android 15 全面屏系统侧滑返回手势冲突
    if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleMainTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    // 在主界面中段清晰向左滑，平滑拉出右侧元气伴侣副界面
    if (dx < -58 && Math.abs(dx) > Math.abs(dy) * 1.55) {
      void hapticLight();
      openCompanion();
    }
  };

  const toggleQuickTheme = () => {
    setTheme(resolvedDark ? 'light' : 'dark');
  };

  const handleNav = (next: NavTab) => {
    void hapticLight();
    setTab(next);
  };

  const handleSnap = () => {
    void hapticLight();
    openSnap(undefined, 'camera');
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col lg:flex-row">
      {/* 桌面端左侧品牌导航栏 */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-border bg-surface/85 backdrop-blur-md px-4 py-6 sticky top-0 h-dvh">
        <div>
          <div className="flex items-center gap-3 px-2">
            <EggMascot mood="happy" size={42} />
            <div>
              <div className="text-xl font-extrabold tracking-tight text-ink leading-none">
                wahaw
              </div>
              <p className="mt-1 text-[11px] font-medium text-muted">轻盈食光 · 客户端 v2.0</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSnap}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-egg-yolk to-amber-500 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-amber-500/20 hover:brightness-105 active:scale-[0.98] transition cursor-pointer dark:text-[#1b1404]"
          >
            <Camera className="h-5 w-5" />
            <span>拍一餐 · 识热量</span>
          </button>

          <nav className="mt-6 space-y-1" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer',
                    active
                      ? 'bg-avocado-soft text-avocado'
                      : 'text-muted hover:bg-surface-subtle hover:text-ink',
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <CompanionSidebarCard profile={profile} />
          <button
            type="button"
            onClick={toggleQuickTheme}
            className="flex w-full items-center justify-between rounded-2xl bg-surface-subtle px-3.5 py-2.5 text-xs font-semibold text-ink hover:opacity-90 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {resolvedDark ? <Moon className="h-4 w-4 text-egg-yolk" /> : <Sun className="h-4 w-4 text-egg-yolk" />}
              {resolvedDark ? '深曜石模式' : '奶油浅色模式'}
            </span>
            <span className="text-muted">{theme === 'system' ? '自动' : '切换'}</span>
          </button>
          <p className="px-2 text-[11px] leading-relaxed text-muted">
            数据全量保存在本机 IndexedDB，零强制账号、永久离线可用。
          </p>
        </div>
      </aside>

      {/* 主内容区域：底部为手机端 4+1 导航留足安全间距，支持屏幕中段左滑拉出元气伴侣副屏 */}
      <main
        className="flex-1 min-w-0"
        onTouchStart={handleMainTouchStart}
        onTouchEnd={handleMainTouchEnd}
      >
        <div className="mx-auto w-full max-w-5xl px-4 pt-[calc(14px+env(safe-area-inset-top))] pb-[calc(108px+env(safe-area-inset-bottom))] lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* 手机端右侧轻巧贴边拉手（点击或左滑屏幕均可打开元气伴侣副屏） */}
      <CompanionEdgePullTab profile={profile} />

      {/* 手机端 4+1 居中拍照 C 位底部栏（彻底告别遮挡列表的悬浮加号） */}
      <nav
        aria-label="移动端主导航"
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-border/80 bg-surface/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-1.5 pb-2">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={cn(
                  'flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold transition cursor-pointer',
                  active ? 'text-avocado' : 'text-muted',
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.3]')} />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* 居中凸起蛋黄橙 C 位拍照识餐按钮 */}
          <div className="flex flex-col items-center -mt-6">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleSnap}
              aria-label="拍照识别热量"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-egg-yolk to-amber-500 text-white shadow-lg shadow-amber-500/35 ring-4 ring-surface cursor-pointer dark:text-[#1b1404]"
            >
              <Camera className="h-6 w-6 stroke-[2.3]" />
            </motion.button>
            <span className="mt-1 text-[11px] font-bold text-amber-600 dark:text-amber-300">
              拍一餐
            </span>
          </div>

          {NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={cn(
                  'flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold transition cursor-pointer',
                  active ? 'text-avocado' : 'text-muted',
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.3]')} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 全局 Toast 提示（外层 flex 居中，避免 motion transform 覆盖水平偏移） */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(92px+env(safe-area-inset-bottom))] lg:bottom-8 z-[70] flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              role="status"
              aria-live="polite"
              className={cn(
                'rounded-full px-5 py-2.5 text-sm font-semibold shadow-xl whitespace-nowrap max-w-[92vw] truncate',
                toast.tone === 'error'
                  ? 'bg-danger text-white'
                  : toast.tone === 'success'
                    ? 'bg-avocado text-white dark:text-[#0d1912]'
                    : 'bg-ink text-canvas',
              )}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
