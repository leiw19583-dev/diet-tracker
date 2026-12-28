import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { getProfile } from './storage/db';
import { defaultProfile } from './domain/nutrition/calculator';
import {
  checkForAppUpdate,
  type NativeUpdateEvent,
} from './domain/update/appUpdater';
import { runTopBackHandler } from './platform/backStack';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { TodayPage } from './features/today/TodayPage';
import { RecipesPage } from './features/recipes/RecipesPage';
import { TrendsPage } from './features/trends/TrendsPage';
import { FoodsPage } from './features/foods/FoodsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SnapWorkbenchSheet } from './features/snap/SnapWorkbenchSheet';
import { CompanionDrawer } from './features/companion/CompanionDrawer';

declare global {
  interface Window {
    __wahawHandleBack?: () => boolean;
    __wahawSetIme?: (visible: boolean, imeBottomPx?: number) => void;
    __wahawUpdateEvent?: (ev: NativeUpdateEvent) => void;
    WahawNative?: {
      setSystemTheme?: (bgHex: string, navHex: string, isLightBars: boolean) => void;
      getAppVersion?: () => string;
      startApkUpdate?: (candidatesJson: string, expectedSha256: string, expectedSize: number) => void;
      cancelApkUpdate?: () => void;
      retryPendingInstall?: () => void;
      openExternalUrl?: (url: string) => void;
    };
  }
}

function isEditableInput(el: EventTarget | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type.toLowerCase();
    return !['range', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'hidden'].includes(type);
  }
  return el.isContentEditable;
}

function scrollFieldIntoSafeView(target: HTMLElement | null) {
  if (!target || !isEditableInput(target)) return;
  try {
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  } catch {
    // 兼容不支持平滑选项的旧 WebView
    try {
      target.scrollIntoView(false);
    } catch {
      // ignore
    }
  }
}

export function App() {
  const { tab, theme } = useAppStore();
  const profile = useLiveQuery(() => getProfile(), []);

  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [tab]);
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedDark = theme === 'dark' || (theme === 'system' && systemDark);
  const isSketchTheme = theme === 'sketch';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedDark);
    root.classList.toggle('theme-sketch', isSketchTheme);

    if (isSketchTheme) {
      window.WahawNative?.setSystemTheme?.('#FAF7FC', '#FAF7FC', true);
    } else if (resolvedDark) {
      window.WahawNative?.setSystemTheme?.('#111513', '#191F1C', false);
    } else {
      window.WahawNative?.setSystemTheme?.('#FAF8F4', '#FFFFFF', true);
    }
  }, [resolvedDark, isSketchTheme]);

  // 响应原生 Android 边缘侧滑返回 / 物理返回键：按层级关闭浮层，绝不意外退回桌面
  useEffect(() => {
    window.__wahawHandleBack = () => {
      if (runTopBackHandler()) {
        return true;
      }
      const state = useAppStore.getState();
      if (state.snapOpen) {
        state.closeSnap();
        return true;
      }
      if (state.companionOpen) {
        state.closeCompanion();
        return true;
      }
      if (state.tab !== 'today') {
        state.setTab('today');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__wahawHandleBack;
    };
  }, []);

  // 全局软键盘防遮挡：响应原生 Android IME 高度变化、visualViewport 缩放与输入框聚焦，
  // 自动上翻页面让当前填写的输入框始终停留在键盘上方可视区域内
  useEffect(() => {
    const timers: number[] = [];
    let nativeImeActive = false;

    const scheduleScroll = (el: HTMLElement | null) => {
      if (!el || !isEditableInput(el)) return;
      for (const delay of [60, 220, 420]) {
        const id = window.setTimeout(() => {
          if (document.activeElement === el) {
            scrollFieldIntoSafeView(el);
          }
        }, delay);
        timers.push(id);
      }
    };

    window.__wahawSetIme = (visible: boolean) => {
      nativeImeActive = visible;
      document.documentElement.classList.toggle('keyboard-open', visible);
      if (visible && document.activeElement instanceof HTMLElement) {
        scheduleScroll(document.activeElement);
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditableInput(e.target)) {
        scheduleScroll(e.target);
      }
    };

    const onFocusOut = () => {
      const id = window.setTimeout(() => {
        if (!nativeImeActive && !isEditableInput(document.activeElement)) {
          document.documentElement.classList.remove('keyboard-open');
        }
      }, 120);
      timers.push(id);
    };

    const vv = window.visualViewport;
    const onViewportResize = () => {
      if (!vv) return;
      const shrunk = window.innerHeight - vv.height > 120;
      if (!nativeImeActive) {
        document.documentElement.classList.toggle(
          'keyboard-open',
          shrunk && isEditableInput(document.activeElement),
        );
      }
      if (shrunk && document.activeElement instanceof HTMLElement) {
        scheduleScroll(document.activeElement);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    vv?.addEventListener('resize', onViewportResize);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      delete window.__wahawSetIme;
      document.documentElement.classList.remove('keyboard-open');
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      vv?.removeEventListener('resize', onViewportResize);
    };
  }, []);

  // 启动后静默检查一次 GitHub 最新版本，有更新时在「我的 → 关于 wahaw」轻提醒（零弹窗打扰）
  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const state = useAppStore.getState();
      if (state.updateCheckResult || state.updateChecking) return;
      state.setUpdateCheckState({ checking: true });
      try {
        const res = await checkForAppUpdate({ channel: state.updateChannel });
        if (!cancelled) {
          useAppStore.getState().setUpdateCheckState({ checking: false, result: res });
        }
      } catch {
        if (!cancelled) {
          useAppStore.getState().setUpdateCheckState({ checking: false });
        }
      }
    }, 2400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (profile === undefined) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas text-sm text-muted">
        正在载入本地数据…
      </div>
    );
  }

  const activeProfile = profile ?? defaultProfile();

  return (
    <>
      {!activeProfile.setupDone && (
        <OnboardingModal profile={activeProfile} onDone={() => {}} />
      )}

      <AppShell profile={activeProfile} resolvedDark={resolvedDark}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14 }}
        >
          {tab === 'today' && <TodayPage profile={activeProfile} resolvedDark={resolvedDark} />}
          {tab === 'recipes' && <RecipesPage profile={activeProfile} />}
          {tab === 'trends' && <TrendsPage profile={activeProfile} />}
          {tab === 'foods' && <FoodsPage />}
          {tab === 'settings' && <SettingsPage profile={activeProfile} />}
        </motion.div>
      </AppShell>

      <SnapWorkbenchSheet />
      <CompanionDrawer profile={activeProfile} />
    </>
  );
}

export default App;
