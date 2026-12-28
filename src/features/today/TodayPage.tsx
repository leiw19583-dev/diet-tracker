import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Share2, Sparkles } from 'lucide-react';
import { MEALS, type MealEntry, type MealKey, type PhotoRecord, type UserProfile } from '../../domain/types';
import {
  calcGoals,
  newId,
  safeNum,
  sanitizeNumericDraft,
  sumNutrients,
} from '../../domain/nutrition/calculator';
import { addDays } from '../../domain/nutrition/dateUtils';
import { addMealEntry, db, getCycleSettings, logWeight, upsertDayExtra } from '../../storage/db';
import { defaultCycleSettings } from '../../domain/wellness/cycleEngine';
import { useAppStore } from '../../store/useAppStore';
import { hapticLight } from '../../platform/adapter';
import { Button, ModalSheet, PhotoLightbox } from '../../components/ui/Primitives';
import { WeekStrip } from './WeekStrip';
import { CalorieArcCard } from './CalorieArcCard';
import { QuickVitalsStrip } from './QuickVitalsStrip';
import { MealTimelineCard } from './MealTimelineCard';
import { EntryDetailSheet } from './EntryDetailSheet';
import { CycleCareCard } from '../wellness/CycleCareCard';
import { CheckinPosterModal } from '../poster/CheckinPosterModal';

export function TodayPage({
  profile,
  resolvedDark,
}: {
  profile: UserProfile;
  resolvedDark: boolean;
}) {
  const { selectedDate, setSelectedDate, openSnap, showToast } = useAppStore();
  const yesterday = addDays(selectedDate, -1);

  const dayMeals = useLiveQuery(
    () => db.meals.where('date').equals(selectedDate).sortBy('createdAt'),
    [selectedDate],
    [] as MealEntry[],
  );

  const yesterdayMeals = useLiveQuery(
    () => db.meals.where('date').equals(yesterday).toArray(),
    [yesterday],
    [] as MealEntry[],
  );

  const allMealDates = useLiveQuery(
    async () => {
      const list = await db.meals.toArray();
      return new Set(list.map((m) => m.date));
    },
    [],
    new Set<string>(),
  );

  const dayExtra = useLiveQuery(
    () => db.dayExtras.get(selectedDate),
    [selectedDate],
  );

  const weights = useLiveQuery(
    () => db.weights.orderBy('date').toArray(),
    [],
    [],
  );

  const photos = useLiveQuery(() => db.photos.toArray(), [], [] as PhotoRecord[]);
  const photoMap = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  const cycleSettings = useLiveQuery(
    () => getCycleSettings(profile.sex),
    [profile.sex],
    defaultCycleSettings(profile.sex),
  );

  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);
  const [burnedOpen, setBurnedOpen] = useState(false);
  const [burnedVal, setBurnedVal] = useState('0');
  const [weightOpen, setWeightOpen] = useState(false);
  const [weightVal, setWeightVal] = useState(String(profile.weight));
  const [posterOpen, setPosterOpen] = useState(false);

  const goals = useMemo(() => calcGoals(profile), [profile]);
  const totals = useMemo(() => sumNutrients(dayMeals), [dayMeals]);

  const { latestWeight, prevWeight } = useMemo(() => {
    const upto = weights.filter((w) => w.date <= selectedDate);
    if (!upto.length) return { latestWeight: null, prevWeight: null };
    const latest = upto[upto.length - 1];
    const prev = upto.length >= 2 ? upto[upto.length - 2] : null;
    return { latestWeight: latest, prevWeight: prev };
  }, [weights, selectedDate]);

  const mealsByKey = useMemo(() => {
    const map: Record<MealKey, MealEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const m of dayMeals) map[m.meal].push(m);
    return map;
  }, [dayMeals]);

  const yesterdayByKey = useMemo(() => {
    const map: Record<MealKey, MealEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const m of yesterdayMeals) map[m.meal].push(m);
    return map;
  }, [yesterdayMeals]);

  const handleAddWater = async (delta: number) => {
    void hapticLight();
    const next = Math.max(0, (dayExtra?.waterMl ?? 0) + delta);
    await upsertDayExtra(selectedDate, { waterMl: next });
  };

  const handleCopyYesterday = async (meal: MealKey) => {
    const list = yesterdayByKey[meal];
    if (!list.length) return;
    for (const src of list) {
      await addMealEntry({
        ...src,
        id: newId('m'),
        date: selectedDate,
        photoId: undefined,
        createdAt: Date.now(),
      });
    }
    showToast(`已复制昨日的 ${list.length} 条记录`, 'success');
  };

  const openBurnedModal = () => {
    setBurnedVal(String(dayExtra?.burned ?? 0));
    setBurnedOpen(true);
  };

  const saveBurned = async () => {
    const v = safeNum(burnedVal, -1);
    if (v < 0 || v > 10000) {
      showToast('请输入 0–10000 之间的运动消耗', 'error');
      return;
    }
    await upsertDayExtra(selectedDate, { burned: v });
    setBurnedOpen(false);
    showToast('运动消耗已更新', 'success');
  };

  const openWeightModal = () => {
    setWeightVal(String(latestWeight?.kg ?? profile.weight));
    setWeightOpen(true);
  };

  const saveWeight = async () => {
    const kg = safeNum(weightVal, 0);
    if (kg < 30 || kg > 300) {
      showToast('体重需在 30–300 公斤之间', 'error');
      return;
    }
    await logWeight(selectedDate, kg);
    setWeightOpen(false);
    showToast(`已记录 ${kg.toFixed(1)} 公斤`, 'success');
  };

  return (
    <div className="space-y-5">
      <WeekStrip
        profile={profile}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        loggedDates={allMealDates}
        resolvedDark={resolvedDark}
      />

      {/* 宽屏双栏 Bento 布局，窄屏优雅单列 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-5 lg:sticky lg:top-6">
          <CalorieArcCard
            totals={totals}
            burned={dayExtra?.burned ?? 0}
            goals={goals}
            onEditBurned={openBurnedModal}
          />

          <QuickVitalsStrip
            selectedDate={selectedDate}
            waterMl={dayExtra?.waterMl ?? 0}
            waterGoalMl={profile.waterGoalMl || 2000}
            latestWeight={latestWeight}
            prevWeight={prevWeight}
            onAddWater={handleAddWater}
            onOpenWeightSheet={openWeightModal}
          />

          {/* 女生专属生理期智能护航联动卡 */}
          <CycleCareCard
            profile={profile}
            selectedDate={selectedDate}
            settings={cycleSettings}
          />

          {/* 快捷拍照横幅卡片 */}
          <button
            type="button"
            onClick={() => openSnap(undefined, 'camera')}
            className="w-full rounded-3xl border border-amber-500/25 bg-gradient-to-r from-egg-yolk-soft via-surface to-avocado-soft/50 p-4 text-left flex items-center justify-between gap-3 hover:brightness-[0.99] active:scale-[0.99] transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-egg-yolk text-white shadow-sm dark:text-[#1b1404]">
                <Camera className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <span>拍照识别大概热量</span>
                  <Sparkles className="h-3.5 w-3.5 text-egg-yolk shrink-0" />
                </div>
                <p className="mt-0.5 text-xs text-muted truncate">
                  视觉拆解食材 + 本地营养库确定性校验，杜绝乱估
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs font-bold text-ink border border-border">
              拍一餐
            </span>
          </button>
        </div>

        {/* 右侧餐次时间轴 */}
        <div className="space-y-3.5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink">今日餐食记录</h2>
              <span className="text-[11px] font-medium text-muted">
                {dayMeals.length ? `共 ${dayMeals.length} 项` : '点击卡片右上角拍照或搜索'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              aria-label="生成小红书打卡海报"
              className="inline-flex items-center gap-1.5 rounded-full bg-egg-yolk-soft/90 border border-egg-yolk/40 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200 hover:brightness-95 active:scale-[0.98] transition cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>打卡海报</span>
            </button>
          </div>

          {MEALS.map((meta) => (
            <MealTimelineCard
              key={meta.key}
              meta={meta}
              budget={goals.calorieGoal}
              items={mealsByKey[meta.key]}
              photoMap={photoMap}
              yesterdayCount={yesterdayByKey[meta.key].length}
              onAddSearch={(meal) => openSnap(meal, 'search')}
              onAddSnap={(meal) => openSnap(meal, 'camera')}
              onCopyYesterday={handleCopyYesterday}
              onEditEntry={setEditingEntry}
              onPreviewPhoto={(src, caption) => setLightbox({ src, caption })}
            />
          ))}
        </div>
      </div>

      {/* 编辑记录弹窗 */}
      <EntryDetailSheet
        entry={editingEntry}
        photo={editingEntry?.photoId ? photoMap.get(editingEntry.photoId) : undefined}
        onClose={() => setEditingEntry(null)}
      />

      {/* 运动消耗弹窗 */}
      <ModalSheet
        open={burnedOpen}
        onClose={() => setBurnedOpen(false)}
        title="记录运动消耗"
        subtitle="运动消耗会加回到今日「还可摄入」预算中"
        maxWidthClass="md:max-w-sm"
        footer={<Button size="lg" onClick={saveBurned}>保存消耗</Button>}
      >
        <div className="space-y-3">
          <label className="block rounded-2xl bg-surface-subtle px-4 py-3">
            <span className="text-xs font-semibold text-muted">消耗热量（大卡）</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={burnedVal}
              onChange={(e) => setBurnedVal(sanitizeNumericDraft(e.target.value, false))}
              className="num-display mt-1 w-full bg-transparent text-3xl font-extrabold text-ink outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              { label: '散步30分', val: 120 },
              { label: '慢跑30分', val: 260 },
              { label: '跳绳15分', val: 180 },
              { label: '力量45分', val: 220 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setBurnedVal(String(p.val))}
                className="rounded-full bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:bg-border/70 cursor-pointer"
              >
                {p.label} +{p.val}
              </button>
            ))}
          </div>
        </div>
      </ModalSheet>

      {/* 体重快捷弹窗 */}
      <ModalSheet
        open={weightOpen}
        onClose={() => setWeightOpen(false)}
        title="记录体重"
        subtitle="建议每天早晨空腹称重，趋势曲线更准确"
        maxWidthClass="md:max-w-sm"
        footer={<Button size="lg" onClick={saveWeight}>保存体重</Button>}
      >
        <div className="space-y-3">
          <label className="block rounded-2xl bg-surface-subtle px-4 py-3">
            <span className="text-xs font-semibold text-muted">体重（公斤）</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={weightVal}
              onChange={(e) => setWeightVal(sanitizeNumericDraft(e.target.value, true))}
              className="num-display mt-1 w-full bg-transparent text-3xl font-extrabold text-ink outline-none"
            />
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[-0.5, -0.1, 0.1, 0.5].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() =>
                  setWeightVal(String(Math.max(30, +(safeNum(weightVal, 60) + delta).toFixed(1))))
                }
                className="rounded-xl bg-surface-subtle py-2 text-xs font-bold text-ink hover:bg-border/70 cursor-pointer"
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>
        </div>
      </ModalSheet>

      {/* 小红书 3:4 手账风打卡海报生成器 */}
      <CheckinPosterModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        profile={profile}
        selectedDate={selectedDate}
        totals={totals}
        calorieGoal={goals.calorieGoal}
        burned={dayExtra?.burned ?? 0}
        waterMl={dayExtra?.waterMl ?? 0}
        weightKg={latestWeight?.kg ?? null}
        meals={dayMeals}
        photoMap={photoMap}
        allMealDates={allMealDates}
        cycleSettings={cycleSettings}
      />

      {/* 餐食照片全屏灯箱 */}
      <PhotoLightbox
        src={lightbox?.src ?? null}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
