import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Palette,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import type {
  ActivityLevel,
  GoalType,
  Sex,
  ThemeMode,
  UserProfile,
  VisionThinkingMode,
} from '../../domain/types';
import {
  ACTIVITY_LEVELS,
  calcGoals,
  normalizeActivityLevel,
  round1,
  safeNum,
  sanitizeNumericDraft,
} from '../../domain/nutrition/calculator';
import { todayStr } from '../../domain/nutrition/dateUtils';
import {
  AI_PROVIDER_PRESETS,
  autoDetectFreeVisionModel,
  clearVisionModelAvailabilityCache,
  detectKeyProviderMismatch,
  markVisionModelAvailability,
  testAiProviderConnection,
} from '../../domain/vision/providers';
import { buildZipBackup, parseJsonBackupText, parseZipBackupBytes } from '../../domain/backup/zipBackup';
import {
  clearAllData,
  exportV2Payload,
  restoreFromBackup,
  saveProfile,
  seedDemoData,
} from '../../storage/db';
import { exportBinaryFile } from '../../platform/adapter';
import { useAppStore } from '../../store/useAppStore';
import { EggMascot } from '../../components/mascot/EggMascot';
import { Badge, Button, Card, SegmentedControl, cn } from '../../components/ui/Primitives';
import { ApiKeyGuideSheet, BeginnerGuideTriggerButton } from './ApiKeyGuideSheet';
import { AboutUpdateSheet } from './AboutUpdateSheet';
import { getInstalledAppVersion } from '../../domain/update/appUpdater';

export function SettingsPage({ profile }: { profile: UserProfile }) {
  const {
    theme,
    setTheme,
    aiConfig,
    setAiConfig,
    selectAiProvider,
    setTab,
    settingsFocusTarget,
    clearSettingsFocusTarget,
    updateCheckResult,
    showToast,
  } = useAppStore();

  const installedVersion = getInstalledAppVersion().versionName;
  const hasNewVersion = updateCheckResult?.status === 'update-available';

  const [form, setForm] = useState<UserProfile>(profile);
  const [ageText, setAgeText] = useState(String(profile.age));
  const [heightText, setHeightText] = useState(String(profile.height));
  const [targetWeightText, setTargetWeightText] = useState(String(profile.targetWeight));
  const [waterGoalText, setWaterGoalText] = useState(String(profile.waterGoalMl));
  const [calorieGoalText, setCalorieGoalText] = useState(String(profile.calorieGoal));
  const [showKey, setShowKey] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [highlightAi, setHighlightAi] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const aiSectionRef = useRef<HTMLDivElement | null>(null);
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(profile);
    setAgeText(String(profile.age));
    setHeightText(String(profile.height));
    setTargetWeightText(String(profile.targetWeight));
    setWaterGoalText(String(profile.waterGoalMl));
    setCalorieGoalText(String(profile.calorieGoal));
    // 仅在档案实际数值变化时同步，避免无关 IndexedDB 刷新打断用户输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    profile.sex,
    profile.goalType,
    profile.activityLevel,
    profile.age,
    profile.height,
    profile.weight,
    profile.targetWeight,
    profile.waterGoalMl,
    profile.calorieGoal,
  ]);

  useEffect(() => {
    if (settingsFocusTarget !== 'ai') return;
    clearSettingsFocusTarget();
    setHighlightAi(true);
    const scrollTimer = window.setTimeout(() => {
      if (typeof aiSectionRef.current?.scrollIntoView === 'function') {
        aiSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      const mismatch = detectKeyProviderMismatch(aiConfig.provider, aiConfig.apiKey);
      if (!aiConfig.apiKey.trim() || mismatch) {
        apiKeyInputRef.current?.focus();
      }
    }, 120);
    const fadeTimer = window.setTimeout(() => setHighlightAi(false), 2600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(fadeTimer);
    };
  }, [settingsFocusTarget, clearSettingsFocusTarget, aiConfig.provider, aiConfig.apiKey]);

  const draftProfile: UserProfile = {
    ...form,
    age: safeNum(ageText, form.age),
    height: safeNum(heightText, form.height),
    targetWeight: safeNum(targetWeightText, form.targetWeight),
    waterGoalMl: safeNum(waterGoalText, form.waterGoalMl),
    calorieGoal: calorieGoalText.trim() === '' ? 0 : safeNum(calorieGoalText, form.calorieGoal),
  };
  const goals = calcGoals(draftProfile);
  const activePreset = AI_PROVIDER_PRESETS.find((p) => p.id === aiConfig.provider);
  const keyMismatchWarn = detectKeyProviderMismatch(aiConfig.provider, aiConfig.apiKey);

  const handleSaveProfile = async () => {
    const age = Math.round(safeNum(ageText, NaN));
    const height = round1(safeNum(heightText, NaN));
    const targetWeight = round1(safeNum(targetWeightText, NaN));
    const waterGoalMl = Math.round(safeNum(waterGoalText, NaN));
    const calorieGoal =
      calorieGoalText.trim() === '' ? 0 : Math.round(safeNum(calorieGoalText, NaN));

    if (!Number.isFinite(age) || age < 10 || age > 100) {
      showToast('请输入合理的年龄（10–100 岁）', 'error');
      return;
    }
    if (!Number.isFinite(height) || height < 100 || height > 250) {
      showToast('请输入合理的身高（100–250 cm）', 'error');
      return;
    }
    if (!Number.isFinite(targetWeight) || targetWeight < 25 || targetWeight > 300) {
      showToast('请输入合理的目标体重（25–300 kg）', 'error');
      return;
    }
    if (!Number.isFinite(waterGoalMl) || waterGoalMl < 500 || waterGoalMl > 6000) {
      showToast('请输入合理的饮水目标（500–6000 ml）', 'error');
      return;
    }
    if (!Number.isFinite(calorieGoal) || calorieGoal < 0 || calorieGoal > 8000) {
      showToast('请输入合理的热量预算（0 表示自动计算，最大 8000）', 'error');
      return;
    }

    const nextProfile: UserProfile = {
      ...form,
      age,
      height,
      targetWeight,
      waterGoalMl,
      calorieGoal,
    };
    await saveProfile(nextProfile);
    showToast('个人档案与每日目标已更新', 'success');
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setTestResult(null);
    try {
      const res = await testAiProviderConnection(aiConfig);
      markVisionModelAvailability(aiConfig, res.ok, res.latencyMs, res.message);
      setTestResult({ ok: res.ok, message: res.message });
    } finally {
      setTestingAi(false);
    }
  };

  const handleAutoDetectAi = async () => {
    setTestingAi(true);
    setTestResult(null);
    try {
      const res = await autoDetectFreeVisionModel(aiConfig);
      if (res.ok && res.matchedModel) {
        const nextCfg = { ...aiConfig, model: res.matchedModel };
        setAiConfig({ model: res.matchedModel });
        markVisionModelAvailability(nextCfg, true, res.latencyMs, res.message);
        showToast(`已自动切换到可用免费模型：${res.matchedModel}`, 'success');
      } else {
        markVisionModelAvailability(aiConfig, false);
      }
      setTestResult({ ok: res.ok, message: res.message });
    } finally {
      setTestingAi(false);
    }
  };

  const handleExportZip = async () => {
    const { payload, photos } = await exportV2Payload();
    const bytes = buildZipBackup(payload, photos);
    await exportBinaryFile(bytes, `wahaw-完整备份-${todayStr()}.wahaw.zip`, 'application/zip');
    showToast(`已导出完整备份（含 ${photos.length} 张餐食照片）`, 'success');
  };

  const handleExportJson = async () => {
    const { payload } = await exportV2Payload();
    const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2));
    await exportBinaryFile(bytes, `wahaw-备份-${todayStr()}.json`, 'application/json');
    showToast('已导出轻量 JSON 备份', 'success');
  };

  const handleImportFile = async (file: File) => {
    try {
      const isZip = file.name.toLowerCase().endsWith('.zip');
      const res = isZip
        ? parseZipBackupBytes(new Uint8Array(await file.arrayBuffer()))
        : parseJsonBackupText(await file.text());

      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }

      await restoreFromBackup(res.payload, res.photos, {
        preserveExistingPhotosIfEmpty: res.sourceFormat !== 'v2-zip',
      });

      const tag =
        res.sourceFormat === 'v1-json'
          ? '旧版 wahaw v1.x 备份已无损迁移'
          : res.sourceFormat === 'v2-zip'
            ? `完整备份已恢复（含 ${res.photos.length} 张照片）`
            : '备份已恢复';
      showToast(
        `${tag}：${res.payload.meals.length} 条饮食、${res.payload.weights.length} 条体重`,
        'success',
      );
    } catch {
      showToast('读取备份文件失败，请确认文件完整', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">设置与数据中心</h1>
          <p className="mt-1 text-xs text-muted">
            外观主题、免费 AI 拍照引擎配置、完整备份与旧版迁移
          </p>
        </div>
        <EggMascot mood="happy" size={44} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 左列：AI 拍照识热量配置中心（核心卖点） */}
        <div className="space-y-5 lg:col-span-7">
          <div ref={aiSectionRef} id="ai-engine-section" className="scroll-mt-4">
            <Card
              className={cn(
                'space-y-4 border-amber-500/25 transition-all',
                highlightAi && 'ring-2 ring-avocado ring-offset-2 ring-offset-canvas',
              )}
            >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4.5 w-4.5 text-egg-yolk" />
                  <h2 className="text-base font-extrabold text-ink">AI 拍照识热量引擎（免费自带 Key）</h2>
                </div>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  不填写 Key 也能 100% 离线记账；领一把免费 API Key 贴进来，即可同时开启「拍照拆解食材算热量」与「减脂餐免费 AI 厨神」。Key 仅保存在你的设备本地。
                </p>
              </div>
            </div>

            {/* 精选 2 家国内直连免费供应商卡片 */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {AI_PROVIDER_PRESETS.map((preset) => {
                const active = aiConfig.provider === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      selectAiProvider(preset.id);
                      setTestResult(null);
                    }}
                    className={cn(
                      'rounded-2xl border p-3 text-left transition cursor-pointer',
                      active
                        ? 'border-avocado bg-avocado-soft/55 shadow-xs'
                        : 'border-border bg-surface-subtle/50 hover:bg-surface-subtle',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-extrabold text-ink">{preset.name}</span>
                      <Badge tone={active ? 'avocado' : 'neutral'} className="text-[10px]">
                        {preset.badge}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-muted truncate">
                      {preset.defaultModel || '自定义模型'}
                    </div>
                  </button>
                );
              })}
            </div>

            {activePreset && (
              <div className="rounded-2xl bg-egg-yolk-soft/55 border border-amber-500/20 p-3.5 text-xs leading-relaxed space-y-2.5">
                <p className="font-semibold text-ink">{activePreset.freeTierNote}</p>

                {/* 纯小白女生专属超详细图文教程文档入口 */}
                <BeginnerGuideTriggerButton onClick={() => setGuideOpen(true)} />

                <ol className="space-y-1 text-[11px] text-muted list-decimal list-inside">
                  {activePreset.keyGuideSteps.map((step, i) => (
                    <li
                      key={i}
                      className={cn(step.includes('避坑') && 'font-semibold text-ink')}
                    >
                      {step}
                    </li>
                  ))}
                </ol>
                {activePreset.keyGuideUrl && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={activePreset.keyGuideUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 font-bold text-avocado border border-border hover:border-avocado transition whitespace-nowrap w-fit"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      直达 API 密钥页（不用找模型）
                    </a>
                    {activePreset.financeOverviewUrl && (
                      <a
                        href={activePreset.financeOverviewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 font-bold text-ink border border-border hover:border-avocado transition whitespace-nowrap w-fit"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-avocado" />
                        财务总览（查余额/确认 0 扣费）
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 配置字段 */}
            <div className="space-y-2.5">
              {activePreset?.requiresKey !== false && (
                <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold text-muted">API Key（仅存于本机）</span>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      ref={apiKeyInputRef}
                      type={showKey ? 'text' : 'password'}
                      value={aiConfig.apiKey}
                      onChange={(e) => {
                        clearVisionModelAvailabilityCache();
                        setAiConfig({ apiKey: e.target.value });
                      }}
                      placeholder={
                        aiConfig.provider === 'zhipu'
                          ? '粘贴中间带小数点「.」的完整 API Key（勿填 API Key ID）'
                          : '只需粘贴你复制的那一把 API Key'
                      }
                      className="flex-1 bg-transparent font-mono text-xs text-ink outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                      className="text-muted hover:text-ink cursor-pointer"
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
              )}

              {keyMismatchWarn && (
                <div className="rounded-xl bg-danger-soft/75 px-3 py-2 text-xs font-semibold text-danger">
                  {keyMismatchWarn}
                </div>
              )}

              {/* 官方免费视觉模型一键快捷选择 */}
              {activePreset && activePreset.recommendedModels.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-muted px-0.5">
                    已内置的官方免费视觉模型（点选即可，不用手打）：
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activePreset.recommendedModels.map((m) => {
                      const selected = aiConfig.model === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setAiConfig({ model: m.id });
                            setTestResult(null);
                          }}
                          className={cn(
                            'rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer border',
                            selected
                              ? 'bg-avocado text-white border-avocado dark:text-[#0d1912]'
                              : 'bg-surface border-border text-ink hover:border-avocado/60',
                          )}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5 pt-0.5">
                <div className="text-[11px] font-semibold text-muted px-0.5">
                  识图推理模式（默认开启深度思考，估重更准）
                </div>
                <SegmentedControl<VisionThinkingMode>
                  value={aiConfig.thinkingMode ?? 'deep'}
                  onChange={(thinkingMode) => setAiConfig({ thinkingMode })}
                  options={[
                    { value: 'deep', label: '深度思考 · 更准' },
                    { value: 'fast', label: '极速直出 · 更快' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold text-muted">视觉模型 ID</span>
                  <input
                    type="text"
                    value={aiConfig.model}
                    onChange={(e) => {
                      clearVisionModelAvailabilityCache();
                      setAiConfig({ model: e.target.value });
                    }}
                    placeholder="glm-4.6v-flash"
                    className="mt-0.5 w-full bg-transparent font-mono text-xs font-semibold text-ink outline-none"
                  />
                </label>
                <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold text-muted">API Base URL</span>
                  <input
                    type="text"
                    value={aiConfig.baseUrl}
                    onChange={(e) => {
                      clearVisionModelAvailabilityCache();
                      setAiConfig({ baseUrl: e.target.value });
                    }}
                    placeholder="https://open.bigmodel.cn/api/paas/v4"
                    className="mt-0.5 w-full bg-transparent font-mono text-xs text-ink outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" onClick={handleAutoDetectAi} disabled={testingAi}>
                  {testingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  一键自动探测免费模型
                </Button>
                <Button variant="secondary" size="sm" onClick={handleTestAi} disabled={testingAi}>
                  <Wifi className="h-3.5 w-3.5" />
                  仅测当前模型
                </Button>
              </div>
              {testResult && (
                <div
                  className={cn(
                    'flex items-start gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold',
                    testResult.ok
                      ? 'bg-avocado-soft text-avocado'
                      : 'bg-danger-soft/75 text-danger',
                  )}
                >
                  {testResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
            </Card>
          </div>

          {/* 身体档案与热量目标 */}
          <Card className="space-y-4">
            <h2 className="text-base font-extrabold text-ink">身体档案与每日热量目标</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1 block text-xs font-semibold text-muted">性别</span>
                <SegmentedControl<Sex>
                  value={form.sex}
                  onChange={(sex) => setForm((f) => ({ ...f, sex }))}
                  options={[
                    { value: 'female', label: '女生' },
                    { value: 'male', label: '男生' },
                  ]}
                />
              </div>
              <div>
                <span className="mb-1 block text-xs font-semibold text-muted">目标</span>
                <SegmentedControl<GoalType>
                  value={form.goalType}
                  onChange={(goalType) => setForm((f) => ({ ...f, goalType }))}
                  options={[
                    { value: 'lose', label: '减脂' },
                    { value: 'maintain', label: '维持' },
                    { value: 'gain', label: '增肌' },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-muted">日常活动量（影响自动热量与 TDEE）</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ACTIVITY_LEVELS.map((opt) => {
                  const active = normalizeActivityLevel(form.activityLevel) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, activityLevel: opt.id as ActivityLevel }))
                      }
                      className={cn(
                        'rounded-2xl border px-2.5 py-2 text-left transition cursor-pointer',
                        active
                          ? 'border-avocado bg-avocado-soft/60 shadow-xs'
                          : 'border-border/70 bg-surface-subtle/55 hover:bg-surface-subtle',
                      )}
                    >
                      <div className="text-xs font-extrabold text-ink">{opt.label}</div>
                      <div className="mt-0.5 text-[10px] text-muted leading-snug">
                        {opt.shortDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
                <span className="text-[11px] text-muted">年龄</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="26"
                  aria-label="年龄"
                  value={ageText}
                  onChange={(e) => setAgeText(sanitizeNumericDraft(e.target.value, false))}
                  className="num-display w-full bg-transparent text-base font-bold text-ink outline-none placeholder:text-muted/45"
                />
              </label>
              <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
                <span className="text-[11px] text-muted">身高(cm)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="165"
                  aria-label="身高(cm)"
                  value={heightText}
                  onChange={(e) => setHeightText(sanitizeNumericDraft(e.target.value, true))}
                  className="num-display w-full bg-transparent text-base font-bold text-ink outline-none placeholder:text-muted/45"
                />
              </label>
              <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
                <span className="text-[11px] text-muted">目标体重(kg)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="55"
                  aria-label="目标体重(kg)"
                  value={targetWeightText}
                  onChange={(e) => setTargetWeightText(sanitizeNumericDraft(e.target.value, true))}
                  className="num-display w-full bg-transparent text-base font-bold text-ink outline-none placeholder:text-muted/45"
                />
              </label>
              <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
                <span className="text-[11px] text-muted">饮水目标(ml)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="2000"
                  aria-label="饮水目标(ml)"
                  value={waterGoalText}
                  onChange={(e) => setWaterGoalText(sanitizeNumericDraft(e.target.value, false))}
                  className="num-display w-full bg-transparent text-base font-bold text-ink outline-none placeholder:text-muted/45"
                />
              </label>
            </div>

            <label className="flex items-center justify-between rounded-2xl bg-surface-subtle px-4 py-3 border border-transparent focus-within:border-avocado transition">
              <div>
                <div className="text-xs font-bold text-ink">自定义热量预算（填 0 则自动公式计算）</div>
                <div className="text-[11px] text-muted">
                  当前生效：{goals.calorieGoal} 大卡 · BMR {goals.bmr} · TDEE 约 {goals.tdeeEstimate}
                </div>
              </div>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                aria-label="自定义热量预算"
                value={calorieGoalText}
                onChange={(e) => setCalorieGoalText(sanitizeNumericDraft(e.target.value, false))}
                className="num-display w-24 bg-transparent text-right text-lg font-extrabold text-avocado outline-none placeholder:text-muted/45"
              />
            </label>

            <Button size="lg" onClick={handleSaveProfile}>
              保存身体档案
            </Button>
          </Card>
        </div>

        {/* 右列：主题、备份迁移、隐私说明 */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="h-4.5 w-4.5 text-avocado" />
              <h2 className="text-base font-extrabold text-ink">外观主题</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'sketch',
                    name: '紫韵手绘',
                    desc: '淡紫手账 · 钢笔描边',
                    swatches: ['#FAF7FC', '#7C5CBF', '#D47198'],
                    tag: '默认',
                  },
                  {
                    id: 'light',
                    name: '奶油浅色',
                    desc: '暖奶油 · 牛油果绿',
                    swatches: ['#FAF8F4', '#2F855A', '#F59E0B'],
                  },
                  {
                    id: 'dark',
                    name: '深曜石暗色',
                    desc: '低蓝光 · 护眼黑',
                    swatches: ['#111513', '#4ADE80', '#FBBF24'],
                  },
                  {
                    id: 'system',
                    name: '跟随系统',
                    desc: '自动同步手机深浅色',
                    swatches: ['#FAF8F4', '#191F1C', '#2F855A'],
                  },
                ] as ReadonlyArray<{
                  id: ThemeMode;
                  name: string;
                  desc: string;
                  swatches: [string, string, string];
                  tag?: string;
                }>
              ).map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={cn(
                      'rounded-2xl border p-3 text-left transition cursor-pointer space-y-1.5',
                      active
                        ? 'border-avocado bg-avocado-soft/55 shadow-xs'
                        : 'border-border/60 bg-surface-subtle/50 hover:bg-surface-subtle',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-ink">{item.name}</span>
                      {item.tag && (
                        <Badge tone="yolk" className="py-0 px-1.5 text-[10px]">
                          {item.tag}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted">{item.desc}</div>
                    <div className="flex items-center gap-1 pt-0.5">
                      {item.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* 食物营养库与自定义食物管理入口（从底部栏移至此处，每餐添加时仍可直搜） */}
          <Card className="p-4">
            <button
              type="button"
              onClick={() => setTab('foods')}
              className="flex w-full items-center justify-between gap-3 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-avocado-soft text-avocado">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-ink">食物营养库管理</div>
                  <div className="text-[11px] text-muted truncate">
                    浏览 497+ 内置与连锁餐数据，新建或修订自定义食物
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted group-hover:text-ink transition" />
            </button>
          </Card>

          {/* 完整备份与旧版 wahaw v1.1.0 无损迁移 */}
          <Card className="space-y-3.5">
            <div className="flex items-center gap-2">
              <Archive className="h-4.5 w-4.5 text-avocado" />
              <h2 className="text-base font-extrabold text-ink">数据备份与旧版迁移</h2>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              新版本支持导出 <b className="text-ink">.wahaw.zip 完整备份（含所有餐食照片）</b>；导入时自动识别 v2 压缩包、v2 JSON 以及<b className="text-ink">旧版 wahaw v1.x 的 JSON 备份</b>。
            </p>

            <input
              ref={importInputRef}
              type="file"
              accept=".zip,.json,application/json,application/zip"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handleImportFile(f);
              }}
            />

            <div className="space-y-2">
              <Button size="lg" onClick={handleExportZip}>
                <Download className="h-4 w-4" />
                导出完整备份（.wahaw.zip · 含照片）
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={handleExportJson}>
                  仅导出 JSON
                </Button>
                <Button variant="secondary" onClick={() => importInputRef.current?.click()}>
                  <Upload className="h-4 w-4" />
                  导入 / 迁移旧版
                </Button>
              </div>
            </div>

            <div className="border-t border-border/70 pt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  await seedDemoData();
                  showToast('已载入演示体验数据', 'success');
                }}
                className="text-xs font-semibold text-avocado hover:underline cursor-pointer"
              >
                载入演示体验数据
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空所有数据
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-xs text-muted hover:text-ink cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await clearAllData();
                      setConfirmClear(false);
                      showToast('已清空本机全部记录');
                    }}
                    className="rounded-full bg-danger px-3 py-1 text-xs font-bold text-white cursor-pointer"
                  >
                    确认清空
                  </button>
                </div>
              )}
            </div>
          </Card>

          <Card className="space-y-2.5 text-xs text-muted leading-relaxed">
            <div className="flex items-center gap-2 text-ink">
              <Shield className="h-4 w-4 text-avocado" />
              <h2 className="text-sm font-extrabold">隐私承诺与数据来源</h2>
            </div>
            <p>
              <b className="text-ink">Local-First 本地优先：</b>
              所有饮食、体重与照片均存储在你的本机 IndexedDB 数据库，不设云端账号、不含统计追踪代码。
            </p>
            <p>
              <b className="text-ink">联网边界：</b>
              仅在主动触发「AI 拍照识热量」时将压缩图直发至你自选的模型接口，或在搜索/扫码时查询 Open Food Facts（ODbL 开放数据库）。
            </p>
            <p>
              <b className="text-ink">营养估算声明：</b>
              拍照估热量与食物交换份（T/CNSS 020-2023）结果均为近似参考，连锁店官方条目保留采集来源与日期，实际热量受烹调油量影响，建议结合微调滑块使用。
            </p>
          </Card>

          {/* 关于 wahaw 与应用内检查更新入口（自动标记「有新版本」） */}
          <Card className="p-4">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex w-full items-center justify-between gap-3 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-avocado-soft text-avocado">
                  <Info className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-ink">关于 wahaw</div>
                  <div className="text-[11px] text-muted truncate">
                    检查更新 · 切换下载通道 · SHA-256 完整性校验
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={cn(
                    'text-xs font-extrabold whitespace-nowrap',
                    hasNewVersion
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'num-display text-muted',
                  )}
                >
                  {hasNewVersion ? '有新版本' : `v${installedVersion}`}
                </span>
                <ChevronRight className="h-4 w-4 text-muted group-hover:text-ink transition" />
              </div>
            </button>
          </Card>
        </div>
      </div>

      {/* 关于 wahaw 与应用内检查更新弹窗 */}
      <AboutUpdateSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* 零基础保姆级 API Key 图文教程文档弹窗 */}
      <ApiKeyGuideSheet
        open={guideOpen}
        initialProvider={aiConfig.provider}
        onClose={() => setGuideOpen(false)}
        onDoneGoPaste={(pickedProvider) => {
          if (pickedProvider !== aiConfig.provider) {
            selectAiProvider(pickedProvider);
          }
          window.setTimeout(() => apiKeyInputRef.current?.focus(), 160);
        }}
      />
    </div>
  );
}
