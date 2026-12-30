import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Calculator, Globe, Loader2, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import type { FoodItem, MealPreset } from '../../domain/types';
import { createFoodSearchIndex } from '../../domain/vision/grounding';
import { estimateDish } from '../../domain/nutrition/dishEstimator';
import { exchangeEstimate } from '../../domain/nutrition/exchange';
import { searchOpenFoodFacts } from '../../domain/lookup/barcodeAndOff';
import { round1, safeNum, sanitizeNumericDraft, scaleNutrients } from '../../domain/nutrition/calculator';
import { Badge, Button } from '../../components/ui/Primitives';

export interface SearchPickPayload {
  name: string;
  foodId: string | null;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  entrySource: 'food-db' | 'barcode' | 'rule-estimate' | 'exchange-estimate' | 'manual';
}

export function FoodSearchPanel({
  allFoods,
  usageMap,
  presets = [],
  onConfirm,
  onApplyPreset,
  onDeletePreset,
}: {
  allFoods: ReadonlyArray<FoodItem>;
  usageMap: ReadonlyMap<string, number>;
  presets?: ReadonlyArray<MealPreset>;
  onConfirm: (payload: SearchPickPayload) => void;
  onApplyPreset?: (preset: MealPreset) => void;
  onDeletePreset?: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [gramsStr, setGramsStr] = useState('100');
  const [onlineState, setOnlineState] = useState<{
    loading: boolean;
    items: FoodItem[];
    error: boolean;
  }>({ loading: false, items: [], error: false });

  // 估算模式（按食材拆解或食物交换份）
  const [estMode, setEstMode] = useState<'rule' | 'exchange' | null>(null);
  const [estGrams, setEstGrams] = useState('250');

  const searchIndex = useMemo(() => createFoodSearchIndex(allFoods), [allFoods]);

  const localResults = useMemo(() => {
    const q = query.trim();
    if (!q) {
      return [...allFoods]
        .sort((a, b) => (usageMap.get(b.id) ?? 0) - (usageMap.get(a.id) ?? 0))
        .slice(0, 18);
    }
    return searchIndex.search(q, 24);
  }, [allFoods, usageMap, searchIndex, query]);

  const dishRule = useMemo(() => (query.trim().length >= 2 ? estimateDish(query.trim()) : null), [query]);
  const exchangePreview = useMemo(
    () => (query.trim().length >= 2 ? exchangeEstimate(query.trim(), 100) : null),
    [query],
  );

  // 防抖联网搜索 Open Food Facts
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setOnlineState({ loading: false, items: [], error: false });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setOnlineState({ loading: true, items: [], error: false });
      const res = await searchOpenFoodFacts(q);
      if (!cancelled) {
        setOnlineState({ loading: false, items: res.items, error: !!res.error });
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // 选中具体食物后的份量确认视图
  if (selectedFood) {
    const g = safeNum(gramsStr, 0);
    const nut = scaleNutrients(selectedFood, g);
    const unitG = selectedFood.unit.grams || 100;
    const presets = [
      { label: `半${selectedFood.unit.name}`, g: round1(unitG * 0.5) },
      { label: `1${selectedFood.unit.name}`, g: unitG },
      { label: `2${selectedFood.unit.name}`, g: round1(unitG * 2) },
      { label: '100克', g: 100 },
      { label: '150克', g: 150 },
      { label: '250克', g: 250 },
    ];

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedFood(null)}
          className="text-xs font-bold text-avocado hover:underline cursor-pointer"
        >
          ← 返回搜索列表
        </button>

        <div>
          <h3 className="text-lg font-extrabold text-ink">{selectedFood.name}</h3>
          <p className="mt-0.5 text-xs text-muted">
            每 100 克 {selectedFood.kcal} 大卡 · 蛋{selectedFood.p}g 碳{selectedFood.c}g 脂{selectedFood.f}g
          </p>
        </div>

        <label className="flex items-center justify-between rounded-2xl bg-surface-subtle px-4 py-3 border border-transparent focus-within:border-avocado transition">
          <span className="text-sm font-semibold text-muted">食用份量（克）</span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={gramsStr}
            onChange={(e) => setGramsStr(sanitizeNumericDraft(e.target.value, true))}
            className="num-display w-28 bg-transparent text-right text-2xl font-extrabold text-ink outline-none"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={`${p.label}_${p.g}`}
              type="button"
              onClick={() => setGramsStr(String(p.g))}
              className="rounded-full bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:bg-border/70 cursor-pointer"
            >
              {p.label} <span className="text-muted">({p.g}g)</span>
            </button>
          ))}
        </div>

        <div className="rounded-3xl bg-avocado-soft/70 p-4 flex items-center justify-between">
          <div>
            <span className="num-display text-3xl font-extrabold text-avocado">
              {Math.round(nut.kcal)}
            </span>
            <span className="ml-1 text-xs font-semibold text-avocado">大卡</span>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="num-display text-sm font-bold text-ink">{nut.p}g</div>
              <div className="text-[10px] text-muted">蛋白质</div>
            </div>
            <div>
              <div className="num-display text-sm font-bold text-ink">{nut.c}g</div>
              <div className="text-[10px] text-muted">碳水</div>
            </div>
            <div>
              <div className="num-display text-sm font-bold text-ink">{nut.f}g</div>
              <div className="text-[10px] text-muted">脂肪</div>
            </div>
          </div>
        </div>

        <Button
          size="lg"
          disabled={!(g > 0 && g <= 5000)}
          onClick={() =>
            onConfirm({
              name: selectedFood.name,
              foodId: selectedFood.online ? null : selectedFood.id,
              grams: round1(g),
              ...nut,
              entrySource: 'food-db',
            })
          }
        >
          确认加入记录
        </Button>
      </div>
    );
  }

  // 规则推算 / 交换份确认视图
  if (estMode) {
    const q = query.trim();
    const g = safeNum(estGrams, 200);
    const ruleRes = estMode === 'rule' ? estimateDish(q, g) : null;
    const exRes = estMode === 'exchange' ? exchangeEstimate(q, g) : null;
    const activeRes = ruleRes ?? exRes;

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setEstMode(null)}
          className="text-xs font-bold text-avocado hover:underline cursor-pointer"
        >
          ← 返回搜索列表
        </button>

        <div>
          <Badge tone="yolk">{estMode === 'rule' ? '离线规则拆解估算' : 'T/CNSS 食物交换份估算'}</Badge>
          <h3 className="mt-1.5 text-lg font-extrabold text-ink">{q}</h3>
          <p className="mt-0.5 text-xs text-muted">
            {estMode === 'rule'
              ? '自动按中餐常见配料与烹调用油加总，修改总克数会按比例缩放。'
              : '依据《中国居民膳食指南》每交换份约 90 大卡做近似估算。'}
          </p>
        </div>

        <label className="flex items-center justify-between rounded-2xl bg-surface-subtle px-4 py-3 border border-transparent focus-within:border-avocado transition">
          <span className="text-sm font-semibold text-muted">整份重量（克）</span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={estGrams}
            onChange={(e) => setEstGrams(sanitizeNumericDraft(e.target.value, true))}
            className="num-display w-28 bg-transparent text-right text-2xl font-extrabold text-ink outline-none"
          />
        </label>

        {activeRes && (
          <div className="rounded-3xl bg-egg-yolk-soft/65 p-4 space-y-2.5 border border-amber-500/20">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="num-display text-3xl font-extrabold text-ink">
                  {Math.round(activeRes.kcal)}
                </span>
                <span className="ml-1 text-xs font-semibold text-muted">大卡（近似）</span>
              </div>
              <div className="text-xs text-muted">
                蛋{activeRes.p}g · 碳{activeRes.c}g · 脂{activeRes.f}g
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeRes.parts.map((pt, i) => (
                <span
                  key={`${pt.name}_${i}`}
                  className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink border border-border/60"
                >
                  {pt.name} {pt.grams}g ({Math.round(pt.kcal)}大卡)
                </span>
              ))}
            </div>
          </div>
        )}

        <Button
          size="lg"
          disabled={!activeRes}
          onClick={() => {
            if (!activeRes) return;
            onConfirm({
              name: q,
              foodId: null,
              grams: round1(g),
              kcal: activeRes.kcal,
              p: activeRes.p,
              c: activeRes.c,
              f: activeRes.f,
              entrySource: estMode === 'rule' ? 'rule-estimate' : 'exchange-estimate',
            });
          }}
        >
          按估算值加入记录
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2 rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-border focus-within:border-avocado transition">
        <Search className="h-4 w-4 text-muted shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜食材、麦当劳/瑞幸、或输菜名如「沙县鸡腿饭」"
          className="flex-1 bg-transparent text-sm font-medium text-ink outline-none"
        />
      </div>

      {/* 我的常吃套餐：空搜索时置顶展示，1 秒整套复记 */}
      {!query.trim() && presets.length > 0 && onApplyPreset && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-avocado">
              <Bookmark className="h-3.5 w-3.5" />
              我的常吃套餐（1 秒复记）
            </span>
            <span className="text-[10px] text-muted">{presets.length} 套</span>
          </div>
          <div className="divide-y divide-border/70 rounded-2xl border border-avocado/25 bg-avocado-soft/35 overflow-hidden">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="min-w-0 flex-1 text-left hover:opacity-85 transition cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-ink truncate">{preset.name}</span>
                    <Badge tone="avocado" className="py-0 px-1.5 text-[10px]">
                      {Math.round(preset.totalKcal)} 大卡
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted truncate">
                    {preset.items.map((it) => `${it.name}${Math.round(it.grams)}g`).join(' + ')}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className="rounded-full bg-avocado px-3 py-1 text-[11px] font-bold text-white dark:text-[#0d1912] hover:brightness-105 active:scale-95 transition cursor-pointer whitespace-nowrap"
                  >
                    + 记入
                  </button>
                  {onDeletePreset && (
                    <button
                      type="button"
                      aria-label={`删除常吃套餐 ${preset.name}`}
                      onClick={() => onDeletePreset(preset.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 本地食物库与连锁菜品结果 */}
      <div className="space-y-1">
        <div className="text-[11px] font-bold text-muted px-1">
          {query.trim() ? `本地与连锁库（${localResults.length} 条）` : '常用与推荐食物'}
        </div>
        {localResults.length > 0 ? (
          <div className="divide-y divide-border/70 rounded-2xl border border-border bg-surface overflow-hidden">
            {localResults.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSelectedFood(f);
                  setGramsStr(String(f.unit.grams || 100));
                }}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle/70 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-semibold text-ink truncate">{f.name}</span>
                    {f.custom && <Badge tone="avocado">自建</Badge>}
                    {f.chain && (
                      <Badge tone={f.chain.origin === 'official' ? 'blue' : 'neutral'}>
                        {f.chain.origin === 'official' ? '官方' : '连锁估算'}
                      </Badge>
                    )}
                  </div>
                  <div className="text-[11px] text-muted">
                    每 100 克 {f.kcal} 大卡 · 1{f.unit.name}约 {f.unit.grams} 克
                  </div>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-avocado-soft text-avocado">
                  <Plus className="h-4 w-4" />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border py-5 text-center text-xs text-muted">
            本地库未直接命中「{query.trim()}」，可看下方联网结果或用离线规则推算
          </div>
        )}
      </div>

      {/* 联网 Open Food Facts 结果 */}
      {query.trim().length >= 2 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted px-1">
            <Globe className="h-3.5 w-3.5" />
            <span>联网搜索（Open Food Facts 众包库）</span>
            {onlineState.loading && <Loader2 className="h-3 w-3 animate-spin" />}
          </div>
          {onlineState.items.length > 0 && (
            <div className="divide-y divide-border/70 rounded-2xl border border-border bg-surface overflow-hidden">
              {onlineState.items.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedFood(f);
                    setGramsStr('100');
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle/70 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-ink truncate">{f.name}</span>
                      <Badge tone="blue">网上</Badge>
                    </div>
                    <div className="text-[11px] text-muted">
                      每 100 克 {f.kcal} 大卡 {f.brand ? `· ${f.brand}` : ''}
                    </div>
                  </div>
                  <Plus className="h-4 w-4 text-avocado shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 常驻离线智能规则拆解 / 食物交换份兜底入口 */}
      {dishRule && (
        <button
          type="button"
          onClick={() => {
            setEstGrams(String(dishRule.grams));
            setEstMode('rule');
          }}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-egg-yolk-soft/55 px-4 py-3 text-left hover:brightness-98 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Sparkles className="h-4 w-4 text-egg-yolk shrink-0" />
              <span>按食材规则推算「{query.trim()}」</span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted truncate">
              约 {dishRule.grams} 克 · {Math.round(dishRule.kcal)} 大卡（
              {dishRule.parts.map((p) => p.name).join(' + ')}）
            </p>
          </div>
          <span className="shrink-0 text-xs font-bold text-amber-700 dark:text-amber-300">
            去调整 →
          </span>
        </button>
      )}

      {!dishRule && exchangePreview && (
        <button
          type="button"
          onClick={() => {
            setEstGrams('200');
            setEstMode('exchange');
          }}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-surface-subtle px-4 py-3 text-left hover:bg-border/60 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Calculator className="h-4 w-4 text-avocado shrink-0" />
              <span>按食物交换份估算「{query.trim()}」</span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted">
              每 100 克约 {Math.round(exchangePreview.kcal)} 大卡（膳食指南 T/CNSS 020-2023）
            </p>
          </div>
          <span className="shrink-0 text-xs font-bold text-avocado">估算 →</span>
        </button>
      )}
    </div>
  );
}
