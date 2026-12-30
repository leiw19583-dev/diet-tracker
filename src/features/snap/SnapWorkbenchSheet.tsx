import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Settings2,
  Wand2,
} from 'lucide-react';
import { MEALS, type MealKey, type MealPreset, type VisionThinkingMode } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import {
  addMealEntry,
  db,
  deleteMealPreset,
  getMealPresets,
  incrementMealPresetUsage,
  mergeAllFoods,
  savePhoto,
} from '../../storage/db';
import { newId, round1 } from '../../domain/nutrition/calculator';
import { expandMealPresetToEntries } from '../../domain/nutrition/mealPresets';
import { preparePhotoFromSource, type PreparedPhoto } from '../../domain/vision/imagePrep';
import {
  AI_PROVIDER_PRESETS,
  analyzeFoodPhotoWithVlm,
  checkVisionModelAvailability,
  inspectVisionModelConfig,
  parseVisionJson,
  type AiModelPreflightSummary,
} from '../../domain/vision/providers';
import { groundVisionAnalysis, type GroundedMealAnalysis } from '../../domain/vision/grounding';
import { estimateDish } from '../../domain/nutrition/dishEstimator';
import { captureNativePhoto, hapticMedium, isNativePlatform } from '../../platform/adapter';
import { EggMascot } from '../../components/mascot/EggMascot';
import { Badge, Button, ModalSheet, SegmentedControl, cn } from '../../components/ui/Primitives';
import { IngredientBreakdownEditor } from './IngredientBreakdownEditor';
import { BarcodeScannerPanel } from './BarcodeScannerPanel';
import { FoodSearchPanel, type SearchPickPayload } from './FoodSearchPanel';

type SnapTab = 'camera' | 'barcode' | 'search';

/**
 * 在浏览器画布生成一个干净的演示餐盘预览图（零外部图片依赖），
 * 让未填写 API Key 的用户也能 1 秒体验完整的扫描动画 + 本地营养库 Grounding 拆解滑块。
 */
function buildSampleMealDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  // 温暖木桌背景
  const bg = ctx.createLinearGradient(0, 0, 640, 420);
  bg.addColorStop(0, '#F4ECE1');
  bg.addColorStop(1, '#E7D8C3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 420);
  // 餐盘
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(320, 215, 162, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E5DFD3';
  ctx.lineWidth = 6;
  ctx.stroke();
  // 米饭
  ctx.fillStyle = '#FAF7F0';
  ctx.beginPath();
  ctx.arc(245, 215, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E8E2D5';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 香煎鸡腿肉
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.ellipse(382, 178, 62, 42, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  ctx.fillRect(348, 165, 65, 6);
  ctx.fillRect(354, 182, 58, 6);
  // 西兰花
  ctx.fillStyle = '#15803D';
  for (const [x, y, r] of [
    [355, 272, 24],
    [390, 268, 22],
    [374, 246, 20],
    [412, 250, 18],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 水煮蛋
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.ellipse(275, 290, 32, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(277, 290, 13, 0, Math.PI * 2);
  ctx.fill();
  // 参照筷子
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(520, 85);
  ctx.lineTo(548, 345);
  ctx.moveTo(542, 85);
  ctx.lineTo(570, 345);
  ctx.stroke();

  return canvas.toDataURL('image/jpeg', 0.85);
}

const SAMPLE_VLM_RAW = {
  dishName: '照烧鸡腿西兰花轻食饭（示例）',
  alternativeNames: ['照烧鸡腿饭', '香煎鸡腿健身餐'],
  cookingMethod: '煎烤',
  oilLevel: 'medium' as const,
  referenceDetected: '标准木筷（约 23cm）与 22cm 餐盘',
  ingredients: [
    {
      name: '米饭',
      estimatedGrams: 180,
      minGrams: 150,
      maxGrams: 210,
      portionHint: '约占餐盘左侧 1/3，相当于一拳多一点',
      fallbackKcalPer100g: 116,
      fallbackPPer100g: 2.6,
      fallbackCPer100g: 25.9,
      fallbackFPer100g: 0.3,
      confidence: 0.92,
    },
    {
      name: '鸡腿肉',
      estimatedGrams: 140,
      minGrams: 115,
      maxGrams: 165,
      portionHint: '去骨鸡腿排约一掌心大小',
      fallbackKcalPer100g: 181,
      fallbackPPer100g: 16,
      fallbackCPer100g: 0,
      fallbackFPer100g: 13,
      confidence: 0.88,
    },
    {
      name: '西兰花',
      estimatedGrams: 95,
      minGrams: 75,
      maxGrams: 115,
      portionHint: '约 4–5 朵中等大小',
      fallbackKcalPer100g: 36,
      fallbackPPer100g: 4.1,
      fallbackCPer100g: 4.3,
      fallbackFPer100g: 0.6,
      confidence: 0.94,
    },
    {
      name: '鸡蛋',
      estimatedGrams: 50,
      minGrams: 45,
      maxGrams: 55,
      portionHint: '完整水煮蛋 1 个',
      fallbackKcalPer100g: 144,
      fallbackPPer100g: 13.3,
      fallbackCPer100g: 2.8,
      fallbackFPer100g: 8.8,
      confidence: 0.96,
    },
  ],
  advice: '优质蛋白与膳食纤维搭配很均衡，如需进一步控脂可以把鸡皮去掉或调至「少油清淡」。',
};

export function SnapWorkbenchSheet() {
  const {
    snapOpen,
    snapDefaultMeal,
    snapInitialMode,
    selectedDate,
    aiConfig,
    setAiConfig,
    closeSnap,
    openAiSettings,
    showToast,
  } = useAppStore();

  const customFoods = useLiveQuery(() => db.customFoods.toArray(), [], []);
  const foodEdits = useLiveQuery(() => db.foodEdits.toArray(), [], []);
  const usageRows = useLiveQuery(() => db.foodUsage.toArray(), [], []);
  const mealPresets = useLiveQuery(() => getMealPresets(), [], [] as MealPreset[]);

  const allFoods = useMemo(() => mergeAllFoods(customFoods, foodEdits), [customFoods, foodEdits]);
  const usageMap = useMemo(
    () => new Map(usageRows.map((u) => [u.foodId, u.count])),
    [usageRows],
  );

  const [mode, setMode] = useState<SnapTab>(snapInitialMode);
  const [meal, setMeal] = useState<MealKey>(snapDefaultMeal);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [userHint, setUserHint] = useState('');
  const [stage, setStage] = useState<'idle' | 'compressing' | 'analyzing' | 'ready' | 'error'>('idle');
  const [stageText, setStageText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [analysis, setAnalysis] = useState<GroundedMealAnalysis | null>(null);
  const [usedModelLabel, setUsedModelLabel] = useState('');
  const [reasoningText, setReasoningText] = useState<string | undefined>(undefined);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isDemoSample, setIsDemoSample] = useState(false);

  // 拍照前置 AI 模型可用性检测状态
  const [modelCheck, setModelCheck] = useState<{
    status: 'checking' | 'available' | 'unavailable';
    summary: AiModelPreflightSummary;
    latencyMs?: number;
    reason?: string;
  }>(() => {
    const summary = inspectVisionModelConfig(aiConfig);
    return {
      status: summary.configValid ? 'checking' : 'unavailable',
      summary,
      reason: summary.reason,
    };
  });
  const [checkingBeforePick, setCheckingBeforePick] = useState(false);
  const checkSeqRef = useRef(0);

  // 无 Key / 离线模式下的快速文字拆解兜底
  const [offlineDishName, setOfflineDishName] = useState('');

  const fileCameraRef = useRef<HTMLInputElement | null>(null);
  const fileGalleryRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (snapOpen) {
      setMode(snapInitialMode);
      setMeal(snapDefaultMeal);
      setPhoto(null);
      setUserHint('');
      setStage('idle');
      setErrorMsg('');
      setAnalysis(null);
      setReasoningText(undefined);
      setElapsedSec(0);
      setIsDemoSample(false);
      setOfflineDishName('');
    }
  }, [snapOpen, snapDefaultMeal, snapInitialMode]);

  useEffect(() => {
    if (stage !== 'analyzing') {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [stage]);

  const activePreset = AI_PROVIDER_PRESETS.find((p) => p.id === aiConfig.provider);
  const preflightSummary = useMemo(() => inspectVisionModelConfig(aiConfig), [aiConfig]);
  const hasAiReady = preflightSummary.configValid;

  const runModelAvailabilityCheck = async (force = false) => {
    const seq = ++checkSeqRef.current;
    const summary = inspectVisionModelConfig(aiConfig);
    if (!summary.configValid) {
      setModelCheck({
        status: 'unavailable',
        summary,
        reason: summary.reason,
      });
      return { status: 'unavailable' as const, summary, reason: summary.reason };
    }

    setModelCheck({ status: 'checking', summary });
    const res = await checkVisionModelAvailability(aiConfig, {
      force,
      skipNetworkProbe: import.meta.env.MODE === 'test',
    });
    if (checkSeqRef.current === seq) {
      setModelCheck({
        status: res.status,
        summary: res.summary,
        latencyMs: res.latencyMs,
        reason: res.reason,
      });
    }
    return res;
  };

  useEffect(() => {
    if (!snapOpen || mode !== 'camera') return;
    void runModelAvailabilityCheck(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapOpen, mode, aiConfig.provider, aiConfig.baseUrl, aiConfig.model, aiConfig.apiKey]);

  const redirectToApiKeyConfig = (reason?: string) => {
    const brief = reason
      ? reason.length > 34
        ? `${reason.slice(0, 34)}…`
        : reason
      : '尚未配置可用 AI 视觉模型';
    showToast(`未检测到可用 AI 模型（${brief}），已为你跳转到 API Key 配置页`, 'error');
    openAiSettings();
  };

  const runVlmPipeline = async (
    prepared: PreparedPhoto,
    hint: string,
    opts: { forceRefresh?: boolean; overrideModel?: string } = {},
  ) => {
    const targetConfig = opts.overrideModel
      ? { ...aiConfig, model: opts.overrideModel }
      : aiConfig;
    const thinkingMode: VisionThinkingMode = targetConfig.thinkingMode ?? 'deep';
    setStage('analyzing');
    setErrorMsg('');
    setReasoningText(undefined);
    setStageText(
      thinkingMode === 'deep'
        ? `正在深度思考餐盘比例与隐形烹调油（约需 10–30 秒，更精准）…`
        : `正在调用 ${targetConfig.model} 极速拆解食材…`,
    );

    try {
      const cacheKey = `${prepared.hash}:${targetConfig.provider}:${targetConfig.model}:${thinkingMode}:${hint.trim()}`;
      let rawResult;
      let actualModel = targetConfig.model;
      let actualReasoning: string | undefined;

      if (!opts.forceRefresh) {
        const cached = await db.aiCache.get(cacheKey);
        if (cached && Date.now() - cached.createdAt < 7 * 86_400_000) {
          rawResult = parseVisionJson(cached.rawJson);
          actualModel = cached.model;
        }
      }

      if (!rawResult) {
        const { raw, rawText, usedModel, reasoningText: rt } = await analyzeFoodPhotoWithVlm({
          config: targetConfig,
          imageDataUrl: prepared.dataUrl,
          userHint: hint,
          disableFallback: Boolean(opts.overrideModel),
          onStatus: (msg) => setStageText(msg),
        });
        rawResult = raw;
        actualModel = usedModel;
        actualReasoning = rt;
        await db.aiCache.put({
          hash: cacheKey,
          provider: targetConfig.provider,
          model: usedModel,
          rawJson: rawText,
          createdAt: Date.now(),
        });
      }

      setStageText('正在对照本地营养库进行确定性热量校验…');
      const grounded = groundVisionAnalysis(rawResult, allFoods);
      setUsedModelLabel(actualModel);
      setReasoningText(actualReasoning);
      setAnalysis(grounded);
      setStage('ready');
      void hapticMedium();
    } catch (e) {
      setStage('error');
      setErrorMsg(e instanceof Error ? e.message : '识别失败，请检查网络或配置');
    }
  };

  const handleSelectedFile = async (source: File | string) => {
    setStage('compressing');
    setStageText('正在压缩图片并生成防重哈希…');
    setErrorMsg('');
    setIsDemoSample(false);
    try {
      const prepared = await preparePhotoFromSource(source);
      setPhoto(prepared);
      if (hasAiReady) {
        await runVlmPipeline(prepared, userHint);
      } else {
        setStage('error');
        setErrorMsg('尚未配置免费的 AI 视觉 API Key，你可以一键去设置页领取免费 Key，或在下方用离线规则估算并附带这张照片。');
      }
    } catch (e) {
      setStage('error');
      setErrorMsg(e instanceof Error ? e.message : '图片处理失败');
    }
  };

  const triggerPick = async (kind: 'camera' | 'gallery') => {
    setCheckingBeforePick(true);
    try {
      const checkRes =
        modelCheck.status === 'available' && modelCheck.summary.configValid
          ? modelCheck
          : await runModelAvailabilityCheck(false);
      if (checkRes.status !== 'available') {
        redirectToApiKeyConfig(checkRes.reason);
        return;
      }
    } finally {
      setCheckingBeforePick(false);
    }

    if (isNativePlatform()) {
      try {
        const dataUrl = await captureNativePhoto(kind);
        if (dataUrl) await handleSelectedFile(dataUrl);
      } catch {
        // 用户取消拍照
      }
      return;
    }
    if (kind === 'camera') fileCameraRef.current?.click();
    else fileGalleryRef.current?.click();
  };

  const runDemoPreview = async () => {
    setIsDemoSample(true);
    setStage('analyzing');
    setErrorMsg('');
    setStageText('演示管线：正在扫描餐盘并对照本地营养库核验…');
    const sampleUrl = buildSampleMealDataUrl();
    setPhoto({
      dataUrl: sampleUrl,
      thumbDataUrl: sampleUrl,
      width: 640,
      height: 420,
      hash: 'demo_sample_plate',
      approxBytes: 42_000,
    });
    await new Promise((r) => setTimeout(r, 950));
    const grounded = groundVisionAnalysis(SAMPLE_VLM_RAW, allFoods);
    setAnalysis(grounded);
    setStage('ready');
  };

  const handleSaveGroundedMeal = async () => {
    if (!analysis) return;
    let photoId: string | undefined;
    if (photo) {
      photoId = newId('p');
      await savePhoto({
        id: photoId,
        dataUrl: photo.dataUrl,
        thumbDataUrl: photo.thumbDataUrl,
        width: photo.width,
        height: photo.height,
        createdAt: Date.now(),
      });
    }

    await addMealEntry({
      id: newId('m'),
      date: selectedDate,
      meal,
      foodId: null,
      name: analysis.dishName.trim() || '拍照识别餐食',
      grams: Math.max(1, round1(analysis.totalGrams)),
      kcal: analysis.totals.kcal,
      p: analysis.totals.p,
      c: analysis.totals.c,
      f: analysis.totals.f,
      photoId,
      entrySource: 'ai-photo',
      aiMeta: {
        dishName: analysis.dishName,
        cookingMethod: analysis.cookingMethod,
        oilLevel: analysis.oilLevel,
        minKcal: analysis.minKcal,
        maxKcal: analysis.maxKcal,
        advice: analysis.advice,
        provider: isDemoSample ? '演示示例' : activePreset?.name ?? aiConfig.provider,
        ingredients: analysis.ingredients.map((i) => ({
          name: i.name,
          grams: i.grams,
          kcal: i.kcal,
          source: i.source,
        })),
      },
      createdAt: Date.now(),
    });
    const mealName = MEALS.find((m) => m.key === meal)?.name ?? '今日';
    showToast(`已记入${mealName} · 约 ${Math.round(analysis.totals.kcal)} 大卡`, 'success');
    closeSnap();
  };

  const handleOfflineFallbackSave = async () => {
    const q = offlineDishName.trim();
    if (!q) return;
    const rule = estimateDish(q);
    if (!rule) {
      showToast('离线规则库暂未认出这道菜，可切换到「搜食物」手动添加', 'error');
      return;
    }
    let photoId: string | undefined;
    if (photo) {
      photoId = newId('p');
      await savePhoto({
        id: photoId,
        dataUrl: photo.dataUrl,
        thumbDataUrl: photo.thumbDataUrl,
        width: photo.width,
        height: photo.height,
        createdAt: Date.now(),
      });
    }
    await addMealEntry({
      id: newId('m'),
      date: selectedDate,
      meal,
      foodId: null,
      name: q,
      grams: rule.grams,
      kcal: rule.kcal,
      p: rule.p,
      c: rule.c,
      f: rule.f,
      photoId,
      entrySource: 'rule-estimate',
      createdAt: Date.now(),
    });
    showToast(`已附带照片记入（离线推算 ${Math.round(rule.kcal)} 大卡）`, 'success');
    closeSnap();
  };

  const handleDirectConfirm = async (payload: SearchPickPayload) => {
    await addMealEntry({
      id: newId('m'),
      date: selectedDate,
      meal,
      ...payload,
      createdAt: Date.now(),
    });
    const mealName = MEALS.find((m) => m.key === meal)?.name ?? '今日';
    showToast(`已添加到${mealName} · ${Math.round(payload.kcal)} 大卡`, 'success');
    closeSnap();
  };

  const handleApplyPreset = async (preset: MealPreset) => {
    const entries = expandMealPresetToEntries(preset, selectedDate, meal);
    for (const entry of entries) {
      await addMealEntry(entry);
    }
    await incrementMealPresetUsage(preset.id);
    const mealName = MEALS.find((m) => m.key === meal)?.name ?? '今日';
    showToast(
      `已一键记入「${preset.name}」到${mealName}（${Math.round(preset.totalKcal)} 大卡）`,
      'success',
    );
    closeSnap();
  };

  const handleDeletePreset = async (id: string) => {
    await deleteMealPreset(id);
    showToast('已删除该常吃套餐');
  };

  return (
    <ModalSheet
      open={snapOpen}
      onClose={closeSnap}
      title="记录一餐"
      subtitle="拍照 AI 拆解估热量 · 包装扫条码 · 本地 497+ 食物库极速搜索"
      maxWidthClass="md:max-w-2xl"
      footer={
        mode === 'camera' && stage === 'ready' && analysis ? (
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                setPhoto(null);
                setAnalysis(null);
                setStage('idle');
              }}
            >
              重拍
            </Button>
            <Button className="flex-1" onClick={handleSaveGroundedMeal}>
              确认记入{MEALS.find((m) => m.key === meal)?.name}（约 {Math.round(analysis.totals.kcal)} 大卡）
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* 顶部餐次选择 + 模式切换 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {MEALS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMeal(m.key)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer',
                  meal === m.key
                    ? 'bg-avocado text-white dark:text-[#0d1912]'
                    : 'bg-surface-subtle text-muted hover:text-ink',
                )}
              >
                {m.name}
              </button>
            ))}
          </div>

          <SegmentedControl<SnapTab>
            value={mode}
            onChange={setMode}
            className="w-full sm:w-auto sm:min-w-[270px]"
            options={[
              { value: 'camera', label: '拍照识热量' },
              { value: 'barcode', label: '扫条码' },
              { value: 'search', label: '搜食物' },
            ]}
          />
        </div>

        {/* 隐藏的 Web 相机/相册文件输入 */}
        <input
          ref={fileCameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleSelectedFile(f);
          }}
        />
        <input
          ref={fileGalleryRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleSelectedFile(f);
          }}
        />

        {/* 模式 1：AI 拍照识热量工作台 */}
        {mode === 'camera' && (
          <div className="space-y-4">
            {stage === 'idle' && (
              <>
                {/* 前置 AI 视觉模型检测状态卡：清楚展示当前模型及是否可用 */}
                <div
                  className={cn(
                    'rounded-2xl border px-3.5 py-3 text-xs space-y-2',
                    modelCheck.status === 'available'
                      ? 'border-avocado/30 bg-avocado-soft/55'
                      : modelCheck.status === 'checking'
                        ? 'border-border bg-surface-subtle/80'
                        : 'border-amber-500/35 bg-egg-yolk-soft/65',
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 font-extrabold text-ink">
                        {modelCheck.status === 'checking' && (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-avocado" />
                        )}
                        {modelCheck.status === 'available' && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-avocado" />
                        )}
                        {modelCheck.status === 'unavailable' && (
                          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                        )}
                        <span className="truncate">
                          {modelCheck.status === 'checking'
                            ? '正在检测可用 AI 视觉模型…'
                            : modelCheck.status === 'available'
                              ? 'AI 视觉模型已就绪'
                              : '未检测到可用的 AI 视觉模型'}
                        </span>
                        {modelCheck.status === 'available' && modelCheck.summary.isFree && (
                          <Badge tone="avocado" className="py-0 px-1.5 text-[10px] shrink-0">
                            免费
                          </Badge>
                        )}
                        {modelCheck.status === 'available' &&
                          typeof modelCheck.latencyMs === 'number' &&
                          modelCheck.latencyMs > 0 && (
                            <span className="num-display text-[10px] font-semibold text-muted shrink-0">
                              {modelCheck.latencyMs}ms
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void runModelAvailabilityCheck(true)}
                          disabled={modelCheck.status === 'checking'}
                          aria-label="重新检测 AI 模型"
                          className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-ink border border-border hover:border-avocado transition cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={cn(
                              'h-3 w-3',
                              modelCheck.status === 'checking' && 'animate-spin',
                            )}
                          />
                          重测
                        </button>
                        {modelCheck.status !== 'unavailable' && (
                          <button
                            type="button"
                            onClick={() => openAiSettings()}
                            className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-avocado border border-border hover:border-avocado transition cursor-pointer"
                          >
                            <Settings2 className="h-3 w-3" />
                            切换
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pl-5.5 font-mono text-[11px] font-semibold text-ink/90 break-all">
                      当前模型：{modelCheck.summary.displayName}
                    </div>
                    {modelCheck.status === 'unavailable' && modelCheck.reason && (
                      <p className="pl-5.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                        {modelCheck.reason}
                      </p>
                    )}
                  </div>

                  {modelCheck.status === 'unavailable' && (
                    <div className="pt-0.5">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => openAiSettings()}
                        className="w-full"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        暂无可用 AI 模型 · 立即前往配置 API Key
                      </Button>
                    </div>
                  )}
                </div>

                <div className="rounded-3xl border-2 border-dashed border-amber-500/35 bg-gradient-to-b from-egg-yolk-soft/45 to-surface p-6 text-center space-y-4">
                  <div className="mx-auto flex justify-center">
                    <EggMascot mood="happy" size={64} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-ink">
                      拍下你的餐盘，自动拆解食材算热量
                    </h3>
                    <p className="mt-1.5 text-xs text-muted leading-relaxed max-w-md mx-auto">
                      小技巧：尽量俯拍并让<b className="text-ink">餐碗边缘、筷子或拳头</b>入镜，AI 估算克数会准很多；结果由本地营养库二次核验，不会瞎编数字。
                    </p>
                  </div>

                  {/* 可选补充提示 + 深度思考/极速模式切换 */}
                  <div className="mx-auto max-w-sm space-y-2">
                    <SegmentedControl<VisionThinkingMode>
                      value={aiConfig.thinkingMode ?? 'deep'}
                      onChange={(thinkingMode) => setAiConfig({ thinkingMode })}
                      options={[
                        { value: 'deep', label: '深度思考 · 更准' },
                        { value: 'fast', label: '极速直出 · 更快' },
                      ]}
                    />
                    <p className="text-[11px] text-muted">
                      {(aiConfig.thinkingMode ?? 'deep') === 'deep'
                        ? '会先仔细推理餐盘参照物、份量与隐形烹调油（约 10–30 秒）'
                        : '跳过思考链直接拆解食材与克数（约 3–5 秒）'}
                    </p>
                    <input
                      type="text"
                      value={userHint}
                      onChange={(e) => setUserHint(e.target.value)}
                      placeholder="可选补充：如「去皮鸡腿」「少油」「米饭只吃一半」"
                      className="block w-full rounded-2xl bg-surface px-3.5 py-2 text-xs text-ink border border-border outline-none focus:border-avocado"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <Button
                      variant="accent"
                      disabled={checkingBeforePick}
                      onClick={() => void triggerPick('camera')}
                    >
                      {checkingBeforePick ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                      立即拍照
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={checkingBeforePick}
                      onClick={() => void triggerPick('gallery')}
                    >
                      <ImagePlus className="h-4 w-4" />
                      从相册选图
                    </Button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => void runDemoPreview()}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-avocado hover:underline cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      先用示例餐图体验 AI 拆解与滑块调克数
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* 压缩/扫描流光状态 */}
            {(stage === 'compressing' || stage === 'analyzing') && (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-3xl border border-border bg-black/5 aspect-[16/10]">
                  {photo && (
                    <img
                      src={photo.dataUrl}
                      alt="正在分析的食物"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />
                  {/* 扫描激光束 */}
                  <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-egg-yolk/0 via-egg-yolk/50 to-avocado/0 border-b-2 border-egg-yolk" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-2xl bg-surface/92 backdrop-blur-md px-3.5 py-2.5 shadow-lg">
                    <EggMascot mood="scanning" size={38} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-ink">
                          {(aiConfig.thinkingMode ?? 'deep') === 'deep'
                            ? 'AI 正在深度思考食材与份量…'
                            : 'AI 视觉拆解与营养核验中'}
                        </span>
                        {stage === 'analyzing' && (
                          <span className="num-display shrink-0 text-[11px] font-bold text-avocado">
                            已用 {elapsedSec}s
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted truncate">{stageText}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 识别失败或未配 Key 时的优雅离线降级 */}
            {stage === 'error' && (
              <div className="space-y-4">
                {photo && (
                  <img
                    src={photo.dataUrl}
                    alt="已选照片"
                    className="max-h-48 w-full rounded-2xl object-cover border border-border"
                  />
                )}
                <div className="rounded-2xl border border-amber-500/30 bg-egg-yolk-soft/60 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <span>当前通道：{activePreset?.name ?? aiConfig.provider} · {aiConfig.model}</span>
                  </div>
                  <div className="flex items-start gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {photo && hasAiReady && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void runVlmPipeline(photo, userHint, { forceRefresh: true })}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        重试识别
                      </Button>
                    )}
                    {photo && hasAiReady && aiConfig.provider === 'zhipu' && (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() =>
                          void runVlmPipeline(photo, userHint, {
                            forceRefresh: true,
                            overrideModel: 'glm-4v-plus',
                          })
                        }
                      >
                        用 GLM-4V-Plus 直连（不排队）
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openAiSettings()}
                    >
                      去配置 API Key / 切模型
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void runDemoPreview()}>
                      先看示例效果
                    </Button>
                  </div>
                </div>

                {/* 离线兜底：输菜名 + 附带当前照片 */}
                <div className="rounded-2xl border border-border bg-surface-subtle/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-ink">
                    离线兜底：保留这张照片，直接输菜名用本地规则推算
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={offlineDishName}
                      onChange={(e) => setOfflineDishName(e.target.value)}
                      placeholder="例如：黄焖鸡米饭、番茄炒蛋、沙县鸡腿饭"
                      className="min-w-0 flex-1 rounded-xl bg-surface px-3 py-2 text-sm text-ink border border-border outline-none focus:border-avocado"
                    />
                    <Button size="sm" onClick={handleOfflineFallbackSave} disabled={!offlineDishName.trim()}>
                      推算并入账
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* 识别完成：展示照片 + Grounding 食材拆解交互编辑器 */}
            {stage === 'ready' && analysis && (
              <div className="space-y-4">
                {photo && (
                  <div className="relative overflow-hidden rounded-2xl border border-border">
                    <img
                      src={photo.dataUrl}
                      alt={analysis.dishName}
                      className="max-h-48 w-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <Badge tone="yolk" className="bg-black/65 text-white backdrop-blur-sm">
                        {isDemoSample
                          ? '演示餐图 · 完整管线体验'
                          : `${usedModelLabel || aiConfig.model} 识别完成`}
                      </Badge>
                    </div>
                    {!isDemoSample && hasAiReady && (
                      <button
                        type="button"
                        onClick={() => void runVlmPipeline(photo, userHint, { forceRefresh: true })}
                        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/75 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        重新分析
                      </button>
                    )}
                  </div>
                )}

                <IngredientBreakdownEditor
                  analysis={analysis}
                  reasoningText={reasoningText}
                  allFoods={allFoods}
                  onChange={setAnalysis}
                />
              </div>
            )}
          </div>
        )}

        {/* 模式 2：扫条形码 */}
        {mode === 'barcode' && (
          <BarcodeScannerPanel
            onSelectFood={(food, grams) => {
              const g = round1(Math.max(1, grams));
              const k = g / 100;
              void handleDirectConfirm({
                name: food.name,
                foodId: null,
                grams: g,
                kcal: round1(food.kcal * k),
                p: round1(food.p * k),
                c: round1(food.c * k),
                f: round1(food.f * k),
                entrySource: 'barcode',
              });
            }}
          />
        )}

        {/* 模式 3：搜食物 / 连锁库 / 规则推算 / 常吃套餐 */}
        {mode === 'search' && (
          <FoodSearchPanel
            allFoods={allFoods}
            usageMap={usageMap}
            presets={mealPresets}
            onConfirm={handleDirectConfirm}
            onApplyPreset={(p) => void handleApplyPreset(p)}
            onDeletePreset={(id) => void handleDeletePreset(id)}
          />
        )}
      </div>
    </ModalSheet>
  );
}
