import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { getProfile } from './storage/db';
import { defaultProfile } from './domain/nutrition/calculator';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { TodayPage } from './features/today/TodayPage';
import { TrendsPage } from './features/trends/TrendsPage';
import { FoodsPage } from './features/foods/FoodsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SnapWorkbenchSheet } from './features/snap/SnapWorkbenchSheet';
import { CompanionDrawer } from './features/companion/CompanionDrawer';

export function App() {
  const { tab, theme } = useAppStore();
  const profile = useLiveQuery(() => getProfile(), []);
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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
  }, [resolvedDark]);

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
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {tab === 'today' && <TodayPage profile={activeProfile} resolvedDark={resolvedDark} />}
            {tab === 'trends' && <TrendsPage profile={activeProfile} />}
            {tab === 'foods' && <FoodsPage />}
            {tab === 'settings' && <SettingsPage profile={activeProfile} />}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <SnapWorkbenchSheet />
      <CompanionDrawer profile={activeProfile} />
    </>
  );
}

export default App;
