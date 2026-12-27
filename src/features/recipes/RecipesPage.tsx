import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardPaste,
  Clock,
  Copy,
  Flame,
  Globe,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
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
import {
  buildAssistantRecipePrompt,
  fetchHowToCookCatalog,
  fetchOpenRecipeDetail,
  parseFreeformRecipeText,
  searchHowToCookCatalog,
  type OpenRecipeCatalogItem,
} from '../../domain/recipes/openRecipes';
import {
  addMealEntry,
  db,
  deleteUserRecipe,
  getSavedRecipes,
  mergeAllFoods,
  saveUserRecipe,
} from '../../storage/db';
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
  const savedRecipes = useLiveQuery(() => getSavedRecipes(), [], [] as FatLossRecipe[]);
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

  // 免费高速大模型定制状态
  const [aiLoading, setAiLoading] = useState(false);

  // 开源 374 道中文全库（HowToCook）联网搜索状态
  const [openCatalog, setOpenCatalog] = useState<OpenRecipeCatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [loadingOpenPath, setLoadingOpenPath] = useState<string | null>(null);

  // 粘贴小布/小V/小爱/豆包/小红书菜谱导入弹窗
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  // 菜谱详情教学弹窗状态
  const [activeRecipe, setActiveRecipe] = useState<FatLossRecipe | null>(null);
  const [portionScale, setPortionScale] = useState<'0.7' | '1' | '1.3'>('1');
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [logMealKey, setLogMealKey] = useState<MealKey>(() => defaultMealByHour());

  const savedIdSet = useMemo(() => new Set(savedRecipes.map((r) => r.id)), [savedRecipes]);

  const matches = useMemo(
    () =>
      matchFatLossRecipes({
        selectedIngredients,
        allFoods,
        filter,
        scale: 1,
        extraRecipes: savedRecipes,
      }),
    [selectedIngredients, allFoods, filter, savedRecipes],
  );

  const openMatches = useMemo(() => {
    if (!openCatalog.length) return [];
    return searchHowToCookCatalog(openCatalog, selectedIngredients, 12);
  }, [openCatalog, selectedIngredients]);

  const loadOpenCatalog = async (silent = false) => {
    if (catalogLoading || openCatalog.length > 0) return;
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const items = await fetchHowToCookCatalog();
      setOpenCatalog(items);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '联网菜谱库加载失败';
      setCatalogError(msg);
      if (!silent) showToast(msg, 'error');
    } finally {
      setCatalogLoading(false);
    }
  };

  // 当用户输入的冷门食材在本地 20 道库中无命中时，自动静默拉取 374 道开源中文全库（单测环境不发真实外网请求）
  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    if (
      selectedIngredients.length > 0 &&
      matches.length === 0 &&
      openCatalog.length === 0 &&
      !catalogLoading &&
      !catalogError
    ) {
      void loadOpenCatalog(true);
    }
  }, [selectedIngredients.length, matches.length]);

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

  const handleOpenWebRecipe = async (entry: OpenRecipeCatalogItem) => {
    void hapticLight();
    setLoadingOpenPath(entry.path);
    try {
      const recipe = await fetchOpenRecipeDetail(entry, allFoods);
      setActiveRecipe(recipe);
      setPortionScale('1');
      setCheckedSteps([]);
      setLogMealKey(defaultMealByHour());
    } catch (e) {
      showToast(e instanceof Error ? e.message : '拉取做法失败', 'error');
    } finally {
      setLoadingOpenPath(null);
    }
  };

  const handleAiCustomRecipe = async () => {
    const targetIngredients =
      selectedIngredients.length > 0
        ? selectedIngredients
        : parseFridgeInputText(inputVal);
    if (!targetIngredients.length) {
      showToast('先输入或点选 1–3 样手头食材吧', 'error');
      return;
    }
    if (selectedIngredients.length === 0) {
      setSelectedIngredients(targetIngredients);
      setInputVal('');
    }
    setAiLoading(true);
    try {
      const recipe = await generateCustomRecipeWithAi({
        ingredients: targetIngredients,
        config: aiConfig,
        remainingKcal,
      });
      await saveUserRecipe(recipe);
      setActiveRecipe(recipe);
      setPortionScale('1');
      setCheckedSteps([]);
      showToast(`已为你定制「${recipe.name}」并永久收藏！`, 'success');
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

  const handleCopyAssistantPrompt = async () => {
    const prompt = buildAssistantRecipePrompt(selectedIngredients, remainingKcal);
    try {
      await navigator.clipboard.writeText(prompt);
      showToast('已复制提问词！去小布/小爱/豆包粘贴发问，再把回答贴回来即可', 'success');
    } catch {
      setImportText(prompt);
      showToast('已填入提问词，长按全选复制去问小布或豆包即可');
    }
  };

  const handleImportFreeformRecipe = async () => {
    try {
      const parsed = parseFreeformRecipeText(importText, allFoods);
      await saveUserRecipe(parsed);
      setImportText('');
      setImportOpen(false);
      setActiveRecipe(parsed);
      setPortionScale('1');
      setCheckedSteps([]);
      showToast(`已解析「${parsed.name}」并按本地库算好热量！`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '解析失败', 'error');
    }
  };

  const handleToggleSaveActive = async () => {
    if (!activeRecipe) return;
    void hapticLight();
    if (savedIdSet.has(activeRecipe.id)) {
      await deleteUserRecipe(activeRecipe.id);
      showToast('已从我的菜谱收藏中移除');
    } else {
      await saveUserRecipe({
        ...activeRecipe,
        isAiGenerated: true,
      });
      showToast(`已永久收藏「${activeRecipe.name}」`, 'success');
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
            本地精挑 + 374 道开源全库直连 + 免费 AI 厨神 + 外部助手菜谱秒算热量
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
            placeholder="输入现有食材（空格分隔，如：茄子 牛肉 鸡蛋）"
            className="min-w-0 flex-1 rounded-2xl bg-surface-subtle px-3.5 py-2.5 text-sm text-ink border border-border/50 outline-none focus:border-avocado"
          />
          <Button size="sm" onClick={addIngredientsFromInput} disabled={!inputVal.trim()}>
            <Plus className="h-4 w-4" />
            添加
          </Button>
        </div>

        {/* 已选食材条 */}
        {selectedIngredients.length > 0 && (
          <div className="rounded-2xl bg-avocado-soft/45 border border-avocado/25 p-3 space-y-2">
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
          </div>
        )}

        {/* 无限菜谱双引擎入口：免费高速 AI 厨神 + 外部助手/小红书零权限粘贴算热量 */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            variant="accent"
            disabled={aiLoading}
            onClick={() => void handleAiCustomRecipe()}
            className="w-full px-2.5"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{aiLoading ? '定制中…' : 'AI 厨神定制'}</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setImportOpen(true)}
            className="w-full px-2.5"
          >
            <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">导入小布/小红书</span>
          </Button>
        </div>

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

      {/* 开源 374 道中文全库（HowToCook）免 Key 联网匹配区 */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="h-4 w-4 text-avocado shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-ink truncate">
                联网搜 374 道开源中文全库
              </div>
              <div className="text-[11px] text-muted truncate">
                免 Key · 0 费用 · 点击任意菜品实时拉取步骤并算热量
              </div>
            </div>
          </div>

          {openCatalog.length === 0 && (
            <Button
              size="sm"
              variant="secondary"
              disabled={catalogLoading}
              onClick={() => void loadOpenCatalog(false)}
            >
              {catalogLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : '展开全库'}
            </Button>
          )}
        </div>

        {catalogError && (
          <div className="rounded-xl bg-danger-soft/70 px-3 py-2 text-xs text-danger">
            {catalogError}
          </div>
        )}

        {openCatalog.length > 0 && (
          <div className="space-y-2">
            {openMatches.length === 0 ? (
              <p className="text-xs text-muted">
                374 道开源库中暂无直接包含该关键词的菜名，点上方「AI 厨神定制」可无限现编做法。
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {openMatches.map((entry) => {
                  const busy = loadingOpenPath === entry.path;
                  return (
                    <button
                      key={entry.path}
                      type="button"
                      disabled={Boolean(loadingOpenPath)}
                      onClick={() => void handleOpenWebRecipe(entry)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                        entry.healthyHint
                          ? 'border-avocado/40 bg-avocado-soft/50 text-ink hover:border-avocado'
                          : 'border-border/60 bg-surface-subtle/70 text-ink hover:border-avocado/60',
                      )}
                    >
                      {busy && <Loader2 className="h-3 w-3 animate-spin text-avocado" />}
                      <span>{entry.name}</span>
                      <span className="text-[10px] font-medium text-muted">
                        {entry.healthyHint ? '清淡' : entry.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
        <Card className="py-8 text-center space-y-3">
          <ChefHat className="mx-auto h-8 w-8 text-muted" />
          <div className="text-sm font-bold text-ink">本地 20 道精挑库里暂无完全匹配的组合</div>
          <p className="text-xs text-muted max-w-xs mx-auto">
            可以直接点上方「联网 374 道全库」的菜品，或用「AI 厨神定制」现做专属菜谱！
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
                      {(recipe.isAiGenerated || savedIdSet.has(recipe.id)) && (
                        <Badge tone="yolk">{recipe.sourceLabel ? recipe.sourceLabel.split(' · ')[0] : '已收藏'}</Badge>
                      )}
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

      {/* 零权限外部助手/小红书剪贴板导入弹窗 */}
      <ModalSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="导入小布 / 豆包 / 小红书菜谱"
        subtitle="零高危权限！把你在手机助手或小红书搜到的菜谱贴进来，自动拆步骤并按本地库精准算热量"
        maxWidthClass="md:max-w-lg"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => void handleCopyAssistantPrompt()}>
              <Copy className="h-3.5 w-3.5" />
              复制提问词
            </Button>
            <Button
              className="flex-1"
              disabled={importText.trim().length < 6}
              onClick={() => void handleImportFreeformRecipe()}
            >
              自动拆解并算热量
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="rounded-2xl bg-egg-yolk-soft/55 border border-egg-yolk/30 p-3 text-xs leading-relaxed text-ink">
            <b>超省事用法：</b>先点左下角「复制提问词」→ 去问你的<b>小布 / 小V / 小爱 / 豆包</b> → 把回答全文复制粘贴到下方，立刻生成带精准热量的减脂食谱卡并永久收藏！
          </div>
          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'粘贴任意菜谱文字，例如：\n黑椒杏鲍菇炒鸡胸\n食材：鸡胸肉 150g、香菇 100g、西兰花 120g、食用油 5g\n1. 鸡胸切片加生抽黑胡椒腌5分钟\n2. 少油翻炒熟透出锅'}
            className="w-full rounded-2xl bg-surface-subtle p-3.5 text-xs leading-relaxed text-ink border border-border/50 outline-none focus:border-avocado resize-none"
          />
        </div>
      </ModalSheet>

      {/* 减脂餐详细做法教学 + 实时份量算热量 + 收藏 + 一键记入今日弹窗 */}
      <ModalSheet
        open={Boolean(activeDetail)}
        onClose={() => setActiveRecipe(null)}
        title={activeDetail?.recipe.name ?? ''}
        subtitle={
          activeDetail
            ? `${activeDetail.recipe.cookTimeMin} 分钟 · ${activeDetail.recipe.tool}${
                activeDetail.recipe.sourceLabel ? ` · ${activeDetail.recipe.sourceLabel}` : ''
              }`
            : undefined
        }
        maxWidthClass="md:max-w-xl"
        footer={
          activeDetail ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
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
                <button
                  type="button"
                  onClick={() => void handleToggleSaveActive()}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-bold text-ink hover:opacity-85 cursor-pointer"
                >
                  {savedIdSet.has(activeDetail.recipe.id) ? (
                    <>
                      <Trash2 className="h-3 w-3 text-danger" />
                      取消收藏
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3 w-3 text-avocado" />
                      收藏菜谱
                    </>
                  )}
                </button>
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
                      <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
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
                  <b className="text-ink">调味参考：</b>
                  {activeDetail.recipe.seasonings.join(' · ')}
                </div>
              )}
            </div>

            {/* 懒人分步教学 */}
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
