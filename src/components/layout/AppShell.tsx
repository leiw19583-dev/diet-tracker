import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Camera,
  ChefHat,
  Moon,
  Palette,
  Settings,
  Sun,
  TrendingDown,
  UtensilsCrossed,
} from 'lucide-react';
import type { ThemeMode, UserProfile } from '../../domain/types';
import { useAppStore, type NavTab } from '../../store/useAppStore';
import { EggMascot } from '../mascot/EggMascot';
import { cn } from '../ui/Primitives';
import { hapticLight } from '../../platform/adapter';
import { getInstalledAppVersion } from '../../domain/update/appUpdater';
import { CompanionSidebarCard } from '../../features/companion/CompanionEdgeTrigger';

const NAV_ITEMS: ReadonlyArray<{ id: NavTab; label: string; icon: typeof UtensilsCrossed }> = [
  { id: 'today', label: '今日', icon: UtensilsCrossed },
  { id: 'recipes', label: '减脂餐', icon: ChefHat },
  { id: 'trends', label: '趋势', icon: TrendingDown },
  { id: 'settings', label: '我的', icon: Settings },
];

const DESKTOP_NAV_ITEMS: ReadonlyArray<{ id: NavTab; label: string; icon: typeof UtensilsCrossed }> = [
  { id: 'today', label: '今日', icon: UtensilsCrossed },
  { id: 'recipes', label: '减脂餐', icon: ChefHat },
  { id: 'trends', label: '趋势', icon: TrendingDown },
  { id: 'foods', label: '食物库', icon: BookOpen },
  { id: 'settings', label: '我的', icon: Settings },
];

export function nextQuickTheme(current: ThemeMode, resolvedDark: boolean): {
  next: ThemeMode;
  label: string;
} {
  if (current === 'sketch') return { next: 'dark', label: '深曜石暗色' };
  if (current === 'dark' || (current === 'system' && resolvedDark)) {
    return { next: 'light', label: '奶油浅色' };
  }
  return { next: 'sketch', label: '紫韵手绘' };
}

export function AppShell({
  children,
  profile,
  resolvedDark,
}: {
  children: ReactNode;
  profile: UserProfile;
  resolvedDark: boolean;
}) {
  const { tab, setTab, openSnap, theme, setTheme, toast, showToast, updateCheckResult } =
    useAppStore();
  const hasNewVersion = updateCheckResult?.status === 'update-available';
  const appVersionLabel = getInstalledAppVersion().versionName;

  const toggleQuickTheme = () => {
    void hapticLight();
    const { next, label } = nextQuickTheme(theme, resolvedDark);
    setTheme(next);
    showToast(`已切换外观主题：${label}`);
  };

  const handleNav = (next: NavTab) => {
    void hapticLight();
    setTab(next);
  };

  const handleSnap = () => {
    void hapticLight();
    openSnap(undefined, 'camera');
  };

  const themeDisplayName =
    theme === 'sketch'
      ? '紫韵手绘模式'
      : resolvedDark
        ? '深曜石模式'
        : '奶油浅色模式';

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col lg:flex-row">
      {/* 桌面端左侧品牌导航栏 */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-border/50 bg-surface/85 backdrop-blur-md px-4 py-6 sticky top-0 h-dvh">
        <div>
          <div className="flex items-center gap-3 px-2">
            <EggMascot mood="happy" size={42} />
            <div>
              <div className="text-xl font-extrabold tracking-tight text-ink leading-none">
                wahaw
              </div>
              <p className="mt-1 text-[11px] font-medium text-muted">
                轻盈食光 · 客户端 v{appVersionLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSnap}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-egg-yolk px-4 py-3.5 text-sm font-bold text-white shadow-md hover:brightness-105 active:scale-[0.98] transition cursor-pointer dark:text-[#1b1404]"
          >
            <Camera className="h-5 w-5" />
            <span>拍一餐 · 识热量</span>
          </button>

          <nav className="mt-6 space-y-1" aria-label="主导航">
            {DESKTOP_NAV_ITEMS.map((item) => {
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

        <div className="space-y-3 border-t border-border/50 pt-4">
          <CompanionSidebarCard profile={profile} />
          <button
            type="button"
            onClick={toggleQuickTheme}
            className="flex w-full items-center justify-between rounded-2xl bg-surface-subtle px-3.5 py-2.5 text-xs font-semibold text-ink hover:opacity-90 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {theme === 'sketch' ? (
                <Palette className="h-4 w-4 text-avocado" />
              ) : resolvedDark ? (
                <Moon className="h-4 w-4 text-egg-yolk" />
              ) : (
                <Sun className="h-4 w-4 text-egg-yolk" />
              )}
              {themeDisplayName}
            </span>
            <span className="text-muted">切换</span>
          </button>
          <p className="px-2 text-[11px] leading-relaxed text-muted">
            数据全量保存在本机 IndexedDB，零强制账号、永久离线可用。
          </p>
        </div>
      </aside>

      {/* 主内容区域：底部为手机端 4+1 导航留足安全间距，零遮挡 */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto w-full max-w-5xl px-4 pt-[calc(14px+env(safe-area-inset-top))] pb-[calc(108px+env(safe-area-inset-bottom))] lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* 手机端对称 4+1 居中拍照 C 位底部栏：今日 · 减脂餐 · [拍一餐] · 趋势 · 我的 */}
      <nav
        aria-label="移动端主导航"
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-border/60 bg-surface/94 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] transition-all duration-150"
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
                  'flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer',
                  active ? 'text-avocado' : 'text-muted',
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.3]')} />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* 居中凸起 C 位拍照识餐按钮 */}
          <div className="flex flex-col items-center -mt-6">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleSnap}
              aria-label="拍照识别热量"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-egg-yolk text-white shadow-lg ring-4 ring-surface cursor-pointer dark:text-[#1b1404]"
            >
              <Camera className="h-6 w-6 stroke-[2.3]" />
            </motion.button>
            <span className="mt-1 text-[11px] font-bold text-egg-yolk whitespace-nowrap">
              拍一餐
            </span>
          </div>

          {NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id || (item.id === 'settings' && tab === 'foods');
            const showUpdateDot = item.id === 'settings' && hasNewVersion;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={cn(
                  'relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer',
                  active ? 'text-avocado' : 'text-muted',
                )}
              >
                <span className="relative">
                  <Icon className={cn('h-5 w-5', active && 'stroke-[2.3]')} />
                  {showUpdateDot && (
                    <span
                      aria-label="有新版本"
                      className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-egg-yolk ring-2 ring-surface"
                    />
                  )}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 全局 Toast 提示 */}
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
