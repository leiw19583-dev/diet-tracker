import { useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplet,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CookingOilLevel, FoodItem, GroundedIngredient } from '../../domain/types';
import {
  applyOilLevelAdjustment,
  createFoodSearchIndex,
  recomputeIngredient,
  summarizeGroundedMeal,
  type GroundedMealAnalysis,
} from '../../domain/vision/grounding';
import { newId, round1 } from '../../domain/nutrition/calculator';
import { Badge, cn } from '../../components/ui/Primitives';

const SOURCE_LABELS: Record<
  GroundedIngredient['source'],
  { label: string; tone: 'avocado' | 'blue' | 'yolk' | 'neutral' }
> = {
  'verified-local': { label: '本地库核验', tone: 'avocado' },
  'chain-official': { label: '官方连锁', tone: 'blue' },
  'exchange-estimate': { label: '交换份估算', tone: 'yolk' },
  'ai-estimate': { label: 'AI 参考', tone: 'neutral' },
};

const OIL_LEVELS: ReadonlyArray<{ value: CookingOilLevel; label: string; desc: string }> = [
  { value: 'low', label: '少油清淡', desc: '水煮/轻食' },
  { value: 'medium', label: '正常烹调', desc: '家常炒菜' },
  { value: 'high', label: '偏油重口', desc: '外卖/红烧' },
];

export function IngredientBreakdownEditor({
  analysis,
  reasoningText,
  allFoods,
  onChange,
}: {
  analysis: GroundedMealAnalysis;
  reasoningText?: string;
  allFoods: ReadonlyArray<FoodItem>;
  onChange: (next: GroundedMealAnalysis) => void;
}) {
  const [addingOpen, setAddingOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [showReasoning, setShowReasoning] = useState(false);

  const updateIngredients = (nextList: GroundedIngredient[]) => {
    onChange({
      ...analysis,
      ingredients: nextList,
      ...summarizeGroundedMeal(nextList),
    });
  };

  const handleGramsChange = (id: string, nextGrams: number) => {
    const next = analysis.ingredients.map((item) =>
      item.id === id ? recomputeIngredient(item, nextGrams) : item,
    );
    updateIngredients(next);
  };

  const handleRemove = (id: string) => {
    const next = analysis.ingredients.filter((item) => item.id !== id);
    updateIngredients(next);
  };

  const handleAddFood = (food: FoodItem) => {
    const g = food.unit.grams || 100;
    const item = recomputeIngredient(
      {
        id: newId('ing_add_'),
        name: food.name,
        matchedFoodId: food.id,
        matchedFoodName: food.name,
        grams: g,
        minGrams: round1(g * 0.85),
        maxGrams: round1(g * 1.15),
        kcalPer100g: food.kcal,
        pPer100g: food.p,
        cPer100g: food.c,
        fPer100g: food.f,
        kcal: 0,
        p: 0,
        c: 0,
        f: 0,
        portionHint: '手动补充',
        source: food.chain?.origin === 'official' ? 'chain-official' : 'verified-local',
        confidence: 1,
      },
      g,
    );
    updateIngredients([...analysis.ingredients, item]);
    setAddQuery('');
    setAddingOpen(false);
  };

  const searchHits = addQuery.trim()
    ? createFoodSearchIndex(allFoods).search(addQuery, 6)
    : [];

  return (
    <div className="space-y-4">
      {/* 顶部总热量估算卡（诚实区间 + 本地核验比例） */}
      <div className="rounded-3xl bg-gradient-to-br from-avocado-soft/90 via-surface to-egg-yolk-soft/50 border border-border p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={analysis.dishName}
              onChange={(e) => onChange({ ...analysis, dishName: e.target.value })}
              aria-label="菜品名称"
              className="w-full bg-transparent text-base sm:text-lg font-extrabold text-ink outline-none border-b border-transparent focus:border-avocado"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone="avocado">
                <ShieldCheck className="h-3 w-3" />
                本地库核验 {Math.round(analysis.verifiedRatio * 100)}%
              </Badge>
              <Badge tone="neutral">{analysis.cookingMethod}</Badge>
              {analysis.referenceDetected && (
                <Badge tone="neutral">参照：{analysis.referenceDetected}</Badge>
              )}
            </div>
          </div>

          <div className="flex items-baseline justify-between sm:block sm:text-right shrink-0 whitespace-nowrap pt-1 sm:pt-0">
            <div className="num-display text-3xl font-extrabold text-ink leading-none">
              {Math.round(analysis.totals.kcal)}
              <span className="ml-1 text-xs font-semibold text-muted">大卡</span>
            </div>
            <div className="num-display sm:mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              估算区间 {analysis.minKcal}–{analysis.maxKcal}
            </div>
          </div>
        </div>

        {/* 备选近似菜名快切 */}
        {analysis.alternativeNames.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 flex-wrap text-[11px] text-muted">
            <span>或者更像：</span>
            {analysis.alternativeNames.map((alt) => (
              <button
                key={alt}
                type="button"
                onClick={() => onChange({ ...analysis, dishName: alt })}
                className="rounded-full bg-surface/90 border border-border px-2 py-0.5 font-medium text-ink hover:border-avocado cursor-pointer"
              >
                {alt}
              </button>
            ))}
          </div>
        )}

        {/* 三大营养素 */}
        <div className="mt-3 grid grid-cols-4 gap-2 rounded-2xl bg-surface/80 p-2.5 text-center border border-border/60">
          <div>
            <div className="num-display text-sm font-bold text-ink">{Math.round(analysis.totalGrams)}g</div>
            <div className="text-[10px] text-muted">总克数</div>
          </div>
          <div>
            <div className="num-display text-sm font-bold text-macro-p">{analysis.totals.p.toFixed(1)}g</div>
            <div className="text-[10px] text-muted">蛋白质</div>
          </div>
          <div>
            <div className="num-display text-sm font-bold text-macro-c">{analysis.totals.c.toFixed(1)}g</div>
            <div className="text-[10px] text-muted">碳水</div>
          </div>
          <div>
            <div className="num-display text-sm font-bold text-macro-f">{analysis.totals.f.toFixed(1)}g</div>
            <div className="text-[10px] text-muted">脂肪</div>
          </div>
        </div>

        {analysis.advice && (
          <div className="mt-2.5 flex items-start gap-1.5 text-xs text-ink/85 leading-relaxed">
            <Sparkles className="h-3.5 w-3.5 text-egg-yolk shrink-0 mt-0.5" />
            <span>{analysis.advice}</span>
          </div>
        )}

        {reasoningText && (
          <div className="mt-2.5 border-t border-border/60 pt-2">
            <button
              type="button"
              onClick={() => setShowReasoning((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-bold text-avocado cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5" />
                查看 AI 深度估重推理过程
              </span>
              {showReasoning ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showReasoning && (
              <p className="mt-2 max-h-40 overflow-y-auto rounded-xl bg-surface/90 p-2.5 text-[11px] leading-relaxed text-muted whitespace-pre-wrap border border-border/60">
                {reasoningText}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 烹调油量一键调节档位 */}
      <div className="rounded-2xl bg-surface-subtle/75 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
            <Droplet className="h-3.5 w-3.5 text-egg-yolk" />
            烹调油量校正（中餐热量主要误差源）
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {OIL_LEVELS.map((lv) => {
            const active = analysis.oilLevel === lv.value;
            return (
              <button
                key={lv.value}
                type="button"
                onClick={() => onChange(applyOilLevelAdjustment(analysis, lv.value))}
                className={cn(
                  'rounded-xl py-2 px-2 text-center transition cursor-pointer border',
                  active
                    ? 'bg-surface border-avocado text-avocado shadow-xs'
                    : 'bg-transparent border-transparent text-muted hover:bg-surface/60',
                )}
              >
                <div className="text-xs font-bold">{lv.label}</div>
                <div className="text-[10px] opacity-80">{lv.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 逐项食材拆解与克数滑块 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-bold text-ink">
            食材拆解明细（拖动滑块实时微调份量）
          </span>
          <button
            type="button"
            onClick={() => setAddingOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-avocado hover:underline cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            补录食材
          </button>
        </div>

        {addingOpen && (
          <div className="rounded-2xl border border-avocado/40 bg-surface-subtle/60 p-3 space-y-2">
            <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 border border-border">
              <Search className="h-4 w-4 text-muted" />
              <input
                type="text"
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
                placeholder="搜本地库补录漏掉的配菜，如：荷包蛋、米饭"
                className="flex-1 bg-transparent text-sm text-ink outline-none"
                autoFocus
              />
            </div>
            {searchHits.length > 0 && (
              <div className="divide-y divide-border/60 rounded-xl bg-surface border border-border overflow-hidden">
                {searchHits.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleAddFood(f)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-surface-subtle cursor-pointer"
                  >
                    <span className="font-semibold text-ink">{f.name}</span>
                    <span className="num-display text-muted">
                      {f.kcal} 大卡/100g · +1{f.unit.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {analysis.ingredients.map((ing) => {
          const badge = SOURCE_LABELS[ing.source];
          const sliderMax = Math.max(ing.isAddedOil ? 50 : 500, Math.ceil(ing.grams * 1.8));
          const step = ing.isAddedOil ? 1 : 5;
          return (
            <div
              key={ing.id}
              className="rounded-2xl border border-border bg-surface p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-ink">{ing.name}</span>
                    <Badge tone={badge.tone} className="py-0 px-1.5 text-[10px]">
                      {ing.source === 'verified-local' && <CheckCircle2 className="h-2.5 w-2.5" />}
                      {badge.label}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">{ing.portionHint}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="num-display text-sm font-extrabold text-ink">
                      {Math.round(ing.kcal)}
                      <span className="ml-0.5 text-[10px] font-medium text-muted">大卡</span>
                    </div>
                    <div className="num-display text-[11px] font-semibold text-avocado">
                      {ing.grams} 克
                    </div>
                  </div>
                  {analysis.ingredients.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemove(ing.id)}
                      aria-label={`移除${ing.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 滑块 + 微调步进 */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleGramsChange(ing.id, Math.max(1, ing.grams - step * 2))}
                  aria-label="减少克数"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink hover:bg-border/70 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={sliderMax}
                  step={step}
                  value={Math.min(sliderMax, ing.grams)}
                  onChange={(e) => handleGramsChange(ing.id, Number(e.target.value))}
                  aria-label={`${ing.name}克数滑块`}
                  className="wahaw-slider flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleGramsChange(ing.id, ing.grams + step * 2)}
                  aria-label="增加克数"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink hover:bg-border/70 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
