import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  Plus,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import {
  MEALS,
  type MealEntry,
  type MealKey,
  type UserProfile,
} from '../../domain/types';
import {
  calcGoals,
  newId,
  remainingCalories,
  round1,
  sumNutrients,
} from '../../domain/nutrition/calculator';
import {
  computeRecipeNutrition,
  generateCustomRecipeWithAi,
  matchFatLossRecipes,
  normalizeIngredientName,
  parseFridgeInputText,
  QUICK_FRIDGE_INGREDIENTS,
  type ComputedRecipe,
  type FatLossRecipe,
  type RecipeFilter,
} from '../../domain/recipes/fatLossRecipes';
import { addMealEntry, db, mergeAllFoods } from '../../storage/db';
import { defaultMealByHour, useAppStore } from '../../store/useAppStore';
import { hapticLight, hapticMedium } from '../../platform/adapter';
import {
  Badge,
  Button,
  Card,
  ModalSheet,
  SegmentedControl,
  cn,
} from '../../components/ui/Primitives';

const FILTERS: ReadonlyArray<{ id: RecipeFilter; label: string }> = [
  { id: 'all', label: '全部推荐' },
  { id: 'quick', label: '10分钟快手' },
  { id: 'no-fire', label: '免开火/微波' },
  { id: 'high-protein', label: '高蛋白 24g+' },
  { id: 'low-kcal', label: '低卡 <380' },
];

const SCALE_OPTIONS: ReadonlyArray<{ value: '0.7' | '1' | '1.3'; label: string }> = [
  { value: '0.7', label: '0.7x 轻食份' },
  { value: '1', label: '1.0x 标准份' },
  { value: '1.3', label: '1.3x 饱腹份' },
];

export function RecipesPage({ profile }: { profile: UserProfile }) {
  const { selectedDate, aiConfig, setTab, showToast } = useAppStore();

  const customFoods = useLiveQuery(() => db.customFoods.toArray(), [], []);
  const foodEdits = useLiveQuery(() => db.foodEdits.toArray(), [], []);
  const todayMeals = useLiveQuery(
    () => db.meals.where('date').equals(selectedDate).toArray(),
    [selectedDate],
    [] as MealEntry[],
  );
  const todayExtra = useLiveQuery(() => db.dayExtras.get(selectedDate), [selectedDate]);

  const allFoods = useMemo(() => mergeAllFoods(customFoods, foodEdits), [customFoods, foodEdits]);
  const goals = useMemo(() => calcGoals(profile), [profile]);
  const todayTotals = useMemo(() => sumNutrients(todayMeals), [todayMeals]);
  const remainingKcal = Math.round(
    remainingCalories(goals.calorieGoal, todayTotals.kcal, todayExtra?.burned ?? 0),
  );

  const [inputVal, setInputVal] = useState('');
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const [showAllChips, setShowAllChips] = useState(false);

  // 可选 AI 厨神现生成的专属菜谱
  const [aiRecipes, setAiRecipes] = useState<FatLossRecipe[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  // 菜谱详情教学弹窗状态
  const [activeRecipe, setActiveRecipe] = useState<FatLossRecipe | null>(null);
  const [portionScale, setPortionScale] = useState<'0.7' | '1' | '1.3'>('1');
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [logMealKey, setLogMealKey] = useState<MealKey>(() => defaultMealByHour());

  const matches = useMemo(
    () =>
      matchFatLossRecipes({
        selectedIngredients,
        allFoods,
        filter,
        scale: 1,
        extraRecipes: aiRecipes,
      }),
    [selectedIngredients, allFoods, filter, aiRecipes],
  );

  const activeDetail = useMemo(() => {
    if (!activeRecipe) return null;
    const scaleNum = Number(portionScale);
    const calc = computeRecipeNutrition(activeRecipe, allFoods, scaleNum);
    const userSet = new Set(selectedIngredients.map((s) => normalizeIngredientName(s)));
    return {
      recipe: activeRecipe,
      scale: scaleNum,
      ...calc,
      userSet,
    };
  }, [activeRecipe, portionScale, allFoods, selectedIngredients]);

  const addIngredientsFromInput = () => {
    const parsed = parseFridgeInputText(inputVal);
    if (!parsed.length) return;
    void hapticLight();
    setSelectedIngredients((prev) => Array.from(new Set([...prev, ...parsed])));
    setInputVal('');
  };

  const toggleIngredientChip = (name: string) => {
    void hapticLight();
    const norm = normalizeIngredientName(name);
    setSelectedIngredients((prev) =>
      prev.includes(norm) ? prev.filter((x) => x !== norm) : [...prev, norm],
    );
  };

  const openRecipeDetail = (item: ComputedRecipe) => {
    void hapticLight();
    setActiveRecipe(item.recipe);
    setPortionScale('1');
    setCheckedSteps([]);
    setLogMealKey(defaultMealByHour());
  };

  const handleAiCustomRecipe = async () => {
    if (!selectedIngredients.length) {
      showToast('先输入或点选 1–3 样手头食材吧', 'error');
      return;
    }
    setAiLoading(true);
    try {
      const recipe = await generateCustomRecipeWithAi({
        ingredients: selectedIngredients,
        config: aiConfig,
        remainingKcal,
      });
      setAiRecipes((prev) => [recipe, ...prev]);
      setActiveRecipe(recipe);
      setPortionScale('1');
      setCheckedSteps([]);
      showToast(`AI 厨神已为你定制「${recipe.name}」并算好热量！`, 'success');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '定制失败，请稍后重试';
      showToast(msg, 'error');
      if (msg.includes('API Key')) {
        setTab('settings');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleLogRecipeToToday = async () => {
    if (!activeDetail) return;
    const { recipe, totals, totalGrams, scale } = activeDetail;
    const labelSuffix = scale === 0.7 ? '（轻食份）' : scale === 1.3 ? '（饱腹份）' : '';
    await addMealEntry({
      id: newId('m'),
      date: selectedDate,
      meal: logMealKey,
      foodId: null,
      name: `${recipe.name}${labelSuffix}`,
      grams: Math.max(1, round1(totalGrams)),
      kcal: totals.kcal,
      p: totals.p,
      c: totals.c,
      f: totals.f,
      entrySource: 'food-db',
      createdAt: Date.now(),
    });
    void hapticMedium();
    const mealName = MEALS.find((m) => m.key === logMealKey)?.name ?? '今日';
    showToast(`已将「${recipe.name}」记入${mealName}（${Math.round(totals.kcal)} 大卡）`, 'success');
    setActiveRecipe(null);
  };

  const visibleGroups = showAllChips
    ? QUICK_FRIDGE_INGREDIENTS
    : QUICK_FRIDGE_INGREDIENTS.map((g) => ({ ...g, items: g.items.slice(0, 6) }));

  return (
    <div className="space-y-4">
      {/* 顶部标题与今日剩余热量预算联动 */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">懒人减脂餐</h1>
          <p className="mt-1 text-xs text-muted">
            输入手头现有食材，自动推荐零失败做法并精准算好热量
          </p>
        </div>

        <Badge tone={remainingKcal >= 0 ? 'avocado' : 'yolk'} className="py-1 px-3 text-xs">
          <Flame className="h-3.5 w-3.5" />
          {remainingKcal >= 0
            ? `今日还可摄入 ${remainingKcal} 大卡`
            : `今日略超 ${Math.abs(remainingKcal)} 大卡 · 建议低卡轻食`}
        </Badge>
      </div>

      {/* 冰箱食材输入与快选面板 */}
      <Card className="space-y-3.5 p-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addIngredientsFromInput();
              }
            }}
            placeholder="输入现有食材（空格分隔，如：鸡胸 番茄 鸡蛋）"
            className="min-w-0 flex-1 rounded-2xl bg-surface-subtle px-3.5 py-2.5 text-sm text-ink border border-border/50 outline-none focus:border-avocado"
          />
          <Button size="sm" onClick={addIngredientsFromInput} disabled={!inputVal.trim()}>
            <Plus className="h-4 w-4" />
            添加
          </Button>
        </div>

        {/* 已选食材条 + AI 定制入口 */}
        {selectedIngredients.length > 0 && (
          <div className="rounded-2xl bg-avocado-soft/45 border border-avocado/25 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">
                已选冰箱食材（{selectedIngredients.length}）
              </span>
              <button
                type="button"
                onClick={() => setSelectedIngredients([])}
                className="text-[11px] font-semibold text-muted hover:text-ink cursor-pointer"
              >
                清空重选
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedIngredients.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleIngredientChip(item)}
                  className="inline-flex items-center gap-1 rounded-full bg-avocado px-2.5 py-1 text-xs font-bold text-white dark:text-[#0d1912] cursor-pointer"
                >
                  <span>{item}</span>
                  <X className="h-3 w-3 opacity-85" />
                </button>
              ))}
            </div>

            <Button
              size="sm"
              variant="accent"
              className="w-full"
              disabled={aiLoading}
              onClick={() => void handleAiCustomRecipe()}
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {aiLoading
                ? '正在为你定制减脂餐并核算精准热量…'
                : '用这些食材让 AI 厨神定制一道专属懒人菜'}
            </Button>
          </div>
        )}

        {/* 常见冰箱食材 1 秒点选 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted">点选冰箱常见食材：</span>
            <button
              type="button"
              onClick={() => setShowAllChips((v) => !v)}
              className="text-[11px] font-bold text-avocado hover:underline cursor-pointer"
            >
              {showAllChips ? '收起更多' : '展开全部食材'}
            </button>
          </div>

          <div className="space-y-2">
            {visibleGroups.map((group) => (
              <div key={group.group} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-muted mr-0.5">{group.group}</span>
                {group.items.map((item) => {
                  const active = selectedIngredients.includes(normalizeIngredientName(item));
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleIngredientChip(item)}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-semibold transition cursor-pointer border',
                        active
                          ? 'border-avocado bg-avocado text-white dark:text-[#0d1912]'
                          : 'border-border/50 bg-surface-subtle/70 text-ink hover:border-avocado/50',
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 懒人筛选条 */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                void hapticLight();
                setFilter(f.id);
              }}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer border',
                active
                  ? 'border-avocado bg-avocado text-white dark:text-[#0d1912]'
                  : 'border-border/50 bg-surface text-muted hover:text-ink',
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* 推荐减脂餐卡片列表 */}
      {matches.length === 0 ? (
        <Card className="py-10 text-center space-y-3">
          <ChefHat className="mx-auto h-8 w-8 text-muted" />
          <div className="text-sm font-bold text-ink">本地食谱库里暂无完全匹配的组合</div>
          <p className="text-xs text-muted max-w-xs mx-auto">
            你可以点上方「用这些食材让 AI 厨神定制一道专属懒人菜」，或放宽筛选条件看看其他快手菜。
          </p>
          <div className="flex justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setFilter('all')}>
              重置筛选
            </Button>
            {selectedIngredients.length > 0 && (
              <Button size="sm" variant="accent" onClick={() => void handleAiCustomRecipe()}>
                <Sparkles className="h-3.5 w-3.5" />
                AI 现场定制
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {matches.map((item) => {
            const { recipe, totals, matchedCore, missingCore } = item;
            const fitsBudget = remainingKcal > 0 && totals.kcal <= remainingKcal;
            const allMatched = selectedIngredients.length > 0 && missingCore.length === 0;

            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => openRecipeDetail(item)}
                className="soft-card rounded-3xl p-4 text-left transition hover:brightness-[0.99] active:scale-[0.99] cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-base font-extrabold text-ink truncate">{recipe.name}</h2>
                      {recipe.isAiGenerated && <Badge tone="yolk">AI 定制</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted line-clamp-1">{recipe.subtitle}</p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="num-display text-xl font-extrabold text-avocado leading-none">
                      {Math.round(totals.kcal)}
                      <span className="ml-0.5 text-[10px] font-semibold text-muted">大卡</span>
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
                      <Clock className="h-3 w-3" />
                      {recipe.cookTimeMin}分钟 · {recipe.tool}
                    </div>
                  </div>
                </div>

                {/* 营养素速览条 */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="num-display rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-macro-p">
                    蛋 {totals.p.toFixed(1)}g
                  </span>
                  <span className="num-display rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-macro-c">
                    碳 {totals.c.toFixed(1)}g
                  </span>
                  <span className="num-display rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-macro-f">
                    脂 {totals.f.toFixed(1)}g
                  </span>
                  {fitsBudget && (
                    <span className="rounded-full bg-avocado-soft px-2 py-0.5 font-bold text-avocado">
                      符合剩余预算
                    </span>
                  )}
                </div>

                {/* 食材命中状态提示 */}
                <div className="flex items-center justify-between gap-2 border-t border-border/40 pt-2 text-[11px]">
                  {selectedIngredients.length > 0 ? (
                    allMatched ? (
                      <span className="inline-flex items-center gap-1 font-bold text-avocado">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        冰箱食材全齐，立刻开做！
                      </span>
                    ) : (
                      <span className="text-muted truncate">
                        已命中 <b className="text-ink">{matchedCore.join('、')}</b>
                        {missingCore.length > 0 && ` · 还差 ${missingCore.join('、')}`}
                      </span>
                    )
                  ) : (
                    <span className="text-muted truncate">
                      主料：{recipe.ingredients.filter((i) => !i.isCondiment).map((i) => i.name).join(' + ')}
                    </span>
                  )}

                  <span className="shrink-0 font-bold text-avocado">看做法 →</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 减脂餐详细做法教学 + 实时份量算热量 + 一键记入今日弹窗 */}
      <ModalSheet
        open={Boolean(activeDetail)}
        onClose={() => setActiveRecipe(null)}
        title={activeDetail?.recipe.name ?? ''}
        subtitle={
          activeDetail
            ? `${activeDetail.recipe.cookTimeMin} 分钟 · ${activeDetail.recipe.tool} · ${activeDetail.recipe.difficulty}`
            : undefined
        }
        maxWidthClass="md:max-w-xl"
        footer={
          activeDetail ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-muted">记入餐次：</span>
                <div className="flex items-center gap-1">
                  {MEALS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setLogMealKey(m.key)}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer',
                        logMealKey === m.key
                          ? 'bg-avocado text-white dark:text-[#0d1912]'
                          : 'bg-surface-subtle text-muted hover:text-ink',
                      )}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
              <Button size="lg" onClick={() => void handleLogRecipeToToday()}>
                <Utensils className="h-4 w-4" />
                做好了！一键记入今日（{Math.round(activeDetail.totals.kcal)} 大卡）
              </Button>
            </div>
          ) : undefined
        }
      >
        {activeDetail && (
          <div className="space-y-4">
            {/* 份量倍率实时重算 */}
            <div className="space-y-2">
              <SegmentedControl<'0.7' | '1' | '1.3'>
                value={portionScale}
                onChange={setPortionScale}
                options={SCALE_OPTIONS}
              />

              {/* 精准营养汇总卡片 */}
              <div className="rounded-3xl bg-gradient-to-br from-avocado-soft/80 via-surface to-egg-yolk-soft/50 border border-border/60 p-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-muted">
                    本地营养库核算总热量（约 {activeDetail.totalGrams}g）
                  </span>
                  <div className="num-display text-2xl font-extrabold text-ink">
                    {Math.round(activeDetail.totals.kcal)}
                    <span className="ml-1 text-xs font-semibold text-muted">大卡</span>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-2xl bg-surface/85 p-2 text-center border border-border/40">
                  <div>
                    <div className="num-display text-sm font-extrabold text-macro-p">
                      {activeDetail.totals.p.toFixed(1)}g
                    </div>
                    <div className="text-[10px] text-muted">蛋白质</div>
                  </div>
                  <div>
                    <div className="num-display text-sm font-extrabold text-macro-c">
                      {activeDetail.totals.c.toFixed(1)}g
                    </div>
                    <div className="text-[10px] text-muted">碳水</div>
                  </div>
                  <div>
                    <div className="num-display text-sm font-extrabold text-macro-f">
                      {activeDetail.totals.f.toFixed(1)}g
                    </div>
                    <div className="text-[10px] text-muted">脂肪</div>
                  </div>
                </div>
              </div>
            </div>

            {/* 食材用量与单项热量明细 */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-ink">准备食材与热量明细</div>
              <div className="divide-y divide-border/40 rounded-2xl border border-border/50 bg-surface overflow-hidden">
                {activeDetail.ingredients.map((ing, i) => {
                  const inFridge = activeDetail.userSet.has(normalizeIngredientName(ing.name));
                  return (
                    <div
                      key={`${ing.name}-${i}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="font-bold text-ink">{ing.name}</span>
                        <span className="text-[11px] text-muted">({ing.unitHint})</span>
                        {inFridge && (
                          <Badge tone="avocado" className="py-0 px-1.5 text-[10px]">
                            已有
                          </Badge>
                        )}
                      </div>
                      <div className="num-display shrink-0 text-right">
                        <span className="font-bold text-ink">{ing.scaledGrams}g</span>
                        <span className="ml-2 text-muted">{Math.round(ing.kcal)} 大卡</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeDetail.recipe.seasonings.length > 0 && (
                <div className="rounded-2xl bg-surface-subtle/75 px-3.5 py-2 text-[11px] text-muted">
                  <b className="text-ink">懒人调味：</b>
                  {activeDetail.recipe.seasonings.join(' · ')}
                </div>
              )}
            </div>

            {/* 懒人分步教学（支持边做边打勾） */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-ink">懒人分步做法教学（点步骤可打勾）</span>
                <span className="text-[11px] text-muted">
                  已完成 {checkedSteps.length}/{activeDetail.recipe.steps.length}
                </span>
              </div>
              <div className="space-y-2">
                {activeDetail.recipe.steps.map((step, idx) => {
                  const done = checkedSteps.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        void hapticLight();
                        setCheckedSteps((prev) =>
                          prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
                        );
                      }}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition cursor-pointer',
                        done
                          ? 'border-avocado/35 bg-avocado-soft/40 opacity-80'
                          : 'border-border/50 bg-surface hover:bg-surface-subtle/40',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold mt-0.5',
                          done
                            ? 'bg-avocado text-white dark:text-[#0d1912]'
                            : 'bg-surface-subtle text-ink',
                        )}
                      >
                        {done ? <Check className="h-3 w-3" /> : idx + 1}
                      </span>
                      <span
                        className={cn(
                          'text-xs leading-relaxed text-ink',
                          done && 'line-through text-muted',
                        )}
                      >
                        {step}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 减脂营养小贴士 */}
            <div className="flex items-start gap-2 rounded-2xl bg-egg-yolk-soft/60 border border-egg-yolk/30 p-3 text-xs leading-relaxed text-ink">
              <Sparkles className="h-4 w-4 text-egg-yolk shrink-0 mt-0.5" />
              <span>{activeDetail.recipe.fatLossTip}</span>
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
