import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, EyeOff, Share2, Sparkles } from 'lucide-react';
import type {
  CycleSettings,
  MealEntry,
  NutrientSum,
  PhotoRecord,
  UserProfile,
} from '../../domain/types';
import {
  canvasToPngBytes,
  POSTER_MOODS,
  renderCheckinPoster,
  type PosterTemplateId,
} from '../../domain/poster/posterRenderer';
import { analyzeCycleOnDate } from '../../domain/wellness/cycleEngine';
import {
  COMPANION_CHARACTERS,
  COMPANION_STAGES,
} from '../../domain/companion/companionEngine';
import type { CompanionVisualState } from '../../domain/types';
import { getCompanionArtwork } from '../companion/companionArt';
import { exportBinaryFile, hapticMedium, isNativePlatform } from '../../platform/adapter';
import { useAppStore } from '../../store/useAppStore';
import { Button, ModalSheet, SegmentedControl, cn } from '../../components/ui/Primitives';

interface CheckinPosterModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  selectedDate: string;
  totals: NutrientSum;
  calorieGoal: number;
  burned: number;
  waterMl: number;
  weightKg?: number | null;
  meals: readonly MealEntry[];
  photoMap: ReadonlyMap<string, PhotoRecord>;
  allMealDates: ReadonlySet<string>;
  cycleSettings: CycleSettings;
}

export function CheckinPosterModal({
  open,
  onClose,
  profile,
  selectedDate,
  totals,
  calorieGoal,
  burned,
  waterMl,
  weightKg,
  meals,
  photoMap,
  allMealDates,
  cycleSettings,
}: CheckinPosterModalProps) {
  const { theme, companion, showToast } = useAppStore();

  const [template, setTemplate] = useState<PosterTemplateId>(() =>
    theme === 'sketch' ? 'sketch' : 'cream',
  );
  const [moodId, setMoodId] = useState(POSTER_MOODS[0].id);
  const [quote, setQuote] = useState(POSTER_MOODS[0].defaultQuote);
  const [hideWeight, setHideWeight] = useState(true);
  const [hideCycle, setHideCycle] = useState(true);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const moodObj = POSTER_MOODS.find((m) => m.id === moodId) ?? POSTER_MOODS[0];
  const cycleInsight = useMemo(
    () => analyzeCycleOnDate(cycleSettings, selectedDate),
    [cycleSettings, selectedDate],
  );

  const companionInfo = useMemo(() => {
    const charMeta =
      COMPANION_CHARACTERS.find((c) => c.id === companion.characterId) ?? COMPANION_CHARACTERS[0];
    const approxExp = allMealDates.size * 35 + (companion.petBonusExp ?? 0);
    let level = 1;
    for (const s of COMPANION_STAGES) {
      if (approxExp >= s.minExp) level = s.level;
    }
    const netOver = totals.kcal - burned - calorieGoal;
    const visualState: CompanionVisualState =
      netOver > 80
        ? 'chubby'
        : burned >= 180
          ? 'workout'
          : level >= 4
            ? 'evolved'
            : 'happy';
    return {
      name: charMeta.name,
      level,
      artSrc: getCompanionArtwork(companion.characterId, visualState),
    };
  }, [companion.characterId, companion.petBonusExp, allMealDates.size, totals.kcal, burned, calorieGoal]);

  const mealPhotos = useMemo(() => {
    const out: Array<{ src: string; caption: string }> = [];
    for (const m of meals) {
      if (!m.photoId) continue;
      const p = photoMap.get(m.photoId);
      if (p?.dataUrl) {
        out.push({ src: p.dataUrl, caption: m.name });
      }
      if (out.length >= 2) break;
    }
    return out;
  }, [meals, photoMap]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    const draw = async () => {
      if (!canvasRef.current || cancelled) return;
      await renderCheckinPoster(canvasRef.current, {
        template,
        date: selectedDate,
        streakDays: allMealDates.size,
        totals,
        calorieGoal,
        burned,
        waterMl,
        waterGoalMl: profile.waterGoalMl || 2000,
        weightKg,
        hideWeight,
        cycleBadge: cycleInsight?.hasRecord ? cycleInsight.badge : undefined,
        hideCycle,
        moodLabel: moodObj.label,
        quote,
        meals,
        mealPhotos,
        companionName: companionInfo.name,
        companionLevel: companionInfo.level,
        companionArtSrc: companionInfo.artSrc,
      });
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    template,
    selectedDate,
    allMealDates.size,
    totals,
    calorieGoal,
    burned,
    waterMl,
    profile.waterGoalMl,
    weightKg,
    hideWeight,
    cycleInsight,
    hideCycle,
    moodObj.label,
    quote,
    meals,
    mealPhotos,
    companionInfo.name,
    companionInfo.level,
    companionInfo.artSrc,
  ]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    try {
      const bytes = await canvasToPngBytes(canvasRef.current);
      await exportBinaryFile(
        bytes,
        `wahaw-打卡海报-${selectedDate}.png`,
        'image/png',
        '保存或分享 wahaw 小红书 3:4 打卡海报',
      );
      void hapticMedium();
      showToast(
        isNativePlatform() ? '海报已生成，可在系统面板保存或直接发小红书！' : '高清 3:4 打卡海报已保存！',
        'success',
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : '生成海报失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="生成小红书手账风打卡海报"
      subtitle="3:4 竖版高清图 · 100% 本机离线渲染，隐私数据可一键隐藏"
      maxWidthClass="md:max-w-xl"
      footer={
        <Button size="lg" onClick={() => void handleExport()} disabled={saving}>
          {isNativePlatform() ? <Share2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
          {saving
            ? '正在导出高清海报…'
            : isNativePlatform()
              ? '一键保存 / 分享到小红书'
              : '保存高清 3:4 打卡海报'}
        </Button>
      }
    >
      <div className="space-y-4">
        {/* 风格切换 */}
        <SegmentedControl<PosterTemplateId>
          value={template}
          onChange={setTemplate}
          options={[
            { value: 'sketch', label: '紫韵手账' },
            { value: 'cream', label: '奶油胶片' },
            { value: 'minimal', label: '极简杂志' },
          ]}
        />

        {/* 高清 3:4 实时预览区 */}
        <div className="mx-auto max-w-[300px] sm:max-w-[330px] overflow-hidden rounded-3xl border border-border shadow-md bg-surface-subtle">
          <canvas
            ref={canvasRef}
            aria-label="今日小红书 3:4 打卡海报预览"
            className="block w-full h-auto aspect-[3/4]"
          />
        </div>

        {/* 心情贴纸快选 */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-ink flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-egg-yolk" />
            <span>选择今日心情贴纸</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {POSTER_MOODS.map((m) => {
              const active = m.id === moodId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMoodId(m.id);
                    setQuote(m.defaultQuote);
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold border transition cursor-pointer',
                    active
                      ? 'border-avocado bg-avocado text-white dark:text-[#0d1912]'
                      : 'border-border/60 bg-surface-subtle text-ink hover:border-avocado/50',
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 自定义今日小记 */}
        <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
          <span className="text-[11px] font-semibold text-muted">海报底部自律寄语</span>
          <input
            type="text"
            maxLength={32}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="写一句今天的减脂心情…"
            className="mt-0.5 w-full bg-transparent text-xs font-bold text-ink outline-none"
          />
        </label>

        {/* 女生贴心隐私开关：默认隐藏体重与经期标签 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setHideWeight((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold border transition cursor-pointer',
              hideWeight
                ? 'border-avocado/40 bg-avocado-soft/60 text-avocado'
                : 'border-border bg-surface text-muted',
            )}
          >
            <EyeOff className="h-3.5 w-3.5" />
            {hideWeight ? '已隐藏具体体重（推荐）' : '正在展示体重'}
          </button>
          {cycleInsight?.hasRecord && (
            <button
              type="button"
              onClick={() => setHideCycle((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold border transition cursor-pointer',
                hideCycle
                  ? 'border-avocado/40 bg-avocado-soft/60 text-avocado'
                  : 'border-border bg-surface text-muted',
              )}
            >
              <EyeOff className="h-3.5 w-3.5" />
              {hideCycle ? '已隐藏周期标签' : '正在展示周期标签'}
            </button>
          )}
        </div>
      </div>
    </ModalSheet>
  );
}
