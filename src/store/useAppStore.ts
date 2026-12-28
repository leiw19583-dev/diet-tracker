import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AiProviderConfig,
  AiProviderId,
  CompanionConfig,
  MealKey,
  ThemeMode,
} from '../domain/types';
import { AI_PROVIDER_PRESETS, normalizeAiProviderConfig } from '../domain/vision/providers';
import type { UpdateChannel, UpdateCheckResult } from '../domain/update/appUpdater';
import { todayStr } from '../domain/nutrition/dateUtils';

export type NavTab = 'today' | 'recipes' | 'trends' | 'foods' | 'settings';

export interface ToastItem {
  id: number;
  message: string;
  tone?: 'default' | 'success' | 'error';
}

interface AppUIState {
  tab: NavTab;
  selectedDate: string;
  theme: ThemeMode;
  weightRangeDays: 7 | 30 | 90;
  aiConfig: AiProviderConfig;
  apiKeysByProvider: Partial<Record<AiProviderId, string>>;
  companion: CompanionConfig;
  companionOpen: boolean;
  snapOpen: boolean;
  snapDefaultMeal: MealKey;
  snapInitialMode: 'camera' | 'barcode' | 'search';
  settingsFocusTarget: 'ai' | null;
  updateChannel: UpdateChannel;
  updateCheckResult: UpdateCheckResult | null;
  updateChecking: boolean;
  toast: ToastItem | null;

  setTab: (tab: NavTab) => void;
  setSelectedDate: (date: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setWeightRangeDays: (days: 7 | 30 | 90) => void;
  setAiConfig: (patch: Partial<AiProviderConfig>) => void;
  selectAiProvider: (provider: AiProviderId) => void;
  setCompanion: (patch: Partial<CompanionConfig>) => void;
  petCompanion: (date: string) => { gainedExp: number; countToday: number };
  openCompanion: () => void;
  closeCompanion: () => void;
  openSnap: (meal?: MealKey, mode?: 'camera' | 'barcode' | 'search') => void;
  closeSnap: () => void;
  openAiSettings: () => void;
  clearSettingsFocusTarget: () => void;
  setUpdateChannel: (channel: UpdateChannel) => void;
  setUpdateCheckState: (patch: { checking?: boolean; result?: UpdateCheckResult | null }) => void;
  showToast: (message: string, tone?: ToastItem['tone']) => void;
  clearToast: () => void;
}

const DEFAULT_PRESET = AI_PROVIDER_PRESETS[0];

export function defaultMealByHour(hour = new Date().getHours()): MealKey {
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

let toastSeq = 0;

export const useAppStore = create<AppUIState>()(
  persist(
    (set) => ({
      tab: 'today',
      selectedDate: todayStr(),
      theme: 'sketch',
      weightRangeDays: 30,
      aiConfig: {
        provider: DEFAULT_PRESET.id,
        apiKey: '',
        baseUrl: DEFAULT_PRESET.baseUrl,
        model: DEFAULT_PRESET.defaultModel,
        thinkingMode: 'deep',
      },
      apiKeysByProvider: {},
      companion: {
        characterId: 'egg',
        mode: 'strict',
        petBonusExp: 0,
        lastPetDate: '',
        petCountOnDate: 0,
      },
      companionOpen: false,
      snapOpen: false,
      snapDefaultMeal: defaultMealByHour(),
      snapInitialMode: 'camera',
      settingsFocusTarget: null,
      updateChannel: 'auto',
      updateCheckResult: null,
      updateChecking: false,
      toast: null,

      setTab: (tab) => set({ tab }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      setTheme: (theme) => set({ theme }),
      setWeightRangeDays: (weightRangeDays) => set({ weightRangeDays }),
      setAiConfig: (patch) =>
        set((state) => {
          const nextConfig = { ...state.aiConfig, ...patch };
          const nextKeys = { ...state.apiKeysByProvider };
          if (patch.apiKey !== undefined) {
            nextKeys[nextConfig.provider] = patch.apiKey;
          }
          return {
            aiConfig: nextConfig,
            apiKeysByProvider: nextKeys,
          };
        }),
      selectAiProvider: (providerId) =>
        set((state) => {
          const preset = AI_PROVIDER_PRESETS.find((p) => p.id === providerId) ?? DEFAULT_PRESET;
          // 保存当前平台的 Key，并恢复目标平台独立保存的 Key，彻底杜绝跨平台串台
          const savedKeys = {
            ...state.apiKeysByProvider,
            [state.aiConfig.provider]: state.aiConfig.apiKey,
          };
          return {
            apiKeysByProvider: savedKeys,
            aiConfig: {
              provider: preset.id,
              apiKey: savedKeys[preset.id] ?? '',
              baseUrl: preset.baseUrl,
              model: preset.defaultModel,
              thinkingMode: state.aiConfig.thinkingMode ?? 'deep',
            },
          };
        }),
      setCompanion: (patch) =>
        set((state) => ({
          companion: { ...state.companion, ...patch },
        })),
      petCompanion: (date) => {
        let result = { gainedExp: 0, countToday: 0 };
        set((state) => {
          const prev = state.companion;
          const sameDay = prev.lastPetDate === date;
          const currentCount = sameDay ? prev.petCountOnDate : 0;
          const nextCount = currentCount + 1;
          const gainedExp = currentCount < 3 ? 5 : 0;
          result = { gainedExp, countToday: nextCount };
          return {
            companion: {
              ...prev,
              lastPetDate: date,
              petCountOnDate: nextCount,
              petBonusExp: prev.petBonusExp + gainedExp,
            },
          };
        });
        return result;
      },
      openCompanion: () => set({ companionOpen: true }),
      closeCompanion: () => set({ companionOpen: false }),
      openSnap: (meal, mode = 'camera') =>
        set({
          snapOpen: true,
          snapDefaultMeal: meal ?? defaultMealByHour(),
          snapInitialMode: mode,
        }),
      closeSnap: () => set({ snapOpen: false }),
      openAiSettings: () =>
        set({
          snapOpen: false,
          companionOpen: false,
          tab: 'settings',
          settingsFocusTarget: 'ai',
        }),
      clearSettingsFocusTarget: () => set({ settingsFocusTarget: null }),
      setUpdateChannel: (updateChannel) => set({ updateChannel }),
      setUpdateCheckState: (patch) =>
        set((state) => ({
          updateChecking: patch.checking !== undefined ? patch.checking : state.updateChecking,
          updateCheckResult:
            patch.result !== undefined ? patch.result : state.updateCheckResult,
        })),
      showToast: (message, tone = 'default') => {
        const id = ++toastSeq;
        set({ toast: { id, message, tone } });
        setTimeout(() => {
          set((s) => (s.toast?.id === id ? { toast: null } : s));
        }, 2600);
      },
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'wahaw-client-prefs-v2',
      partialize: (state) => ({
        theme: state.theme,
        weightRangeDays: state.weightRangeDays,
        aiConfig: state.aiConfig,
        apiKeysByProvider: state.apiKeysByProvider,
        companion: state.companion,
        updateChannel: state.updateChannel,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<AppUIState>;
        const nextAi = normalizeAiProviderConfig(persisted.aiConfig ?? currentState.aiConfig);
        const savedKeys: Partial<Record<AiProviderId, string>> = {
          zhipu: persisted.apiKeysByProvider?.zhipu ?? '',
          siliconflow: persisted.apiKeysByProvider?.siliconflow ?? '',
        };
        if (!nextAi.apiKey && savedKeys[nextAi.provider]) {
          nextAi.apiKey = savedKeys[nextAi.provider] ?? '';
        }
        return {
          ...currentState,
          ...persisted,
          aiConfig: nextAi,
          apiKeysByProvider: savedKeys,
        };
      },
    },
  ),
);
