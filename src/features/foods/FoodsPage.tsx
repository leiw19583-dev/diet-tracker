import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ExternalLink, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { FoodItem } from '../../domain/types';
import { FOOD_CATEGORIES } from '../../domain/data/builtinFoods';
import { CHAIN_CATEGORY } from '../../domain/data/chainFoods';
import { createFoodSearchIndex } from '../../domain/vision/grounding';
import { newId, round1, safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import {
  db,
  deleteCustomFood,
  mergeAllFoods,
  resetFoodEdit,
  saveCustomFood,
  saveFoodEdit,
} from '../../storage/db';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, Card, ModalSheet, cn } from '../../components/ui/Primitives';

export function FoodsPage() {
  const { showToast, setTab } = useAppStore();
  const customFoods = useLiveQuery(() => db.customFoods.toArray(), [], []);
  const foodEdits = useLiveQuery(() => db.foodEdits.toArray(), [], []);

  const allFoods = useMemo(() => mergeAllFoods(customFoods, foodEdits), [customFoods, foodEdits]);
  const searchIndex = useMemo(() => createFoodSearchIndex(allFoods), [allFoods]);

  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('全部');
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [creating, setCreating] = useState(false);

  // 编辑/新建表单状态
  const [fName, setFName] = useState('');
  const [fKcal, setFKcal] = useState('');
  const [fP, setFP] = useState('');
  const [fC, setFC] = useState('');
  const [fF, setFF] = useState('');
  const [fUnitName, setFUnitName] = useState('份');
  const [fUnitGrams, setFUnitGrams] = useState('100');

  const categories = useMemo(
    () => [
      '全部',
      ...(customFoods.length > 0 ? ['自定义'] : []),
      ...FOOD_CATEGORIES,
      CHAIN_CATEGORY,
    ],
    [customFoods.length],
  );

  const visibleGroups = useMemo(() => {
    const list = query.trim()
      ? searchIndex.search(query.trim(), 80)
      : cat === '全部'
        ? allFoods
        : allFoods.filter((f) => f.category === cat);

    const order: string[] = [];
    const map = new Map<string, FoodItem[]>();
    for (const item of list) {
      const groupKey = item.chain && item.brand ? item.brand : item.category;
      if (!map.has(groupKey)) {
        map.set(groupKey, []);
        order.push(groupKey);
      }
      map.get(groupKey)!.push(item);
    }
    return order.map((name) => ({ name, items: map.get(name)! }));
  }, [allFoods, searchIndex, query, cat]);

  const openEditor = (food: FoodItem) => {
    setCreating(false);
    setEditing(food);
    setFName(food.name);
    setFKcal(String(food.kcal));
    setFP(String(food.p));
    setFC(String(food.c));
    setFF(String(food.f));
    setFUnitName(food.unit.name);
    setFUnitGrams(String(food.unit.grams));
  };

  const openCreator = () => {
    setEditing(null);
    setCreating(true);
    setFName('');
    setFKcal('');
    setFP('0');
    setFC('0');
    setFF('0');
    setFUnitName('份');
    setFUnitGrams('100');
  };

  const handleSave = async () => {
    const cleanName = fName.trim().slice(0, 60);
    const kcal = safeNum(fKcal, -1);
    const p = safeNum(fP, -1);
    const c = safeNum(fC, -1);
    const f = safeNum(fF, -1);
    const ug = safeNum(fUnitGrams, 0);
    const un = fUnitName.trim().slice(0, 10) || '份';

    if (
      !cleanName ||
      !(kcal >= 0 && kcal <= 1000) ||
      !(p >= 0 && p <= 100) ||
      !(c >= 0 && c <= 100) ||
      !(f >= 0 && f <= 100) ||
      !(ug > 0 && ug <= 5000)
    ) {
      showToast('请检查热量（0–1000）、营养素（0–100）和份量克数', 'error');
      return;
    }

    if (creating) {
      await saveCustomFood({
        id: newId('c'),
        name: cleanName,
        category: '自定义',
        kcal: round1(kcal),
        p: round1(p),
        c: round1(c),
        f: round1(f),
        unit: { name: un, grams: round1(ug) },
        custom: true,
        source: 'custom',
      });
      showToast(`已添加自定义食物「${cleanName}」`, 'success');
      setCreating(false);
      return;
    }

    if (editing) {
      if (editing.custom) {
        await saveCustomFood({
          ...editing,
          name: cleanName,
          kcal: round1(kcal),
          p: round1(p),
          c: round1(c),
          f: round1(f),
          unit: { name: un, grams: round1(ug) },
        });
      } else {
        await saveFoodEdit(editing.id, {
          kcal: round1(kcal),
          p: round1(p),
          c: round1(c),
          f: round1(f),
          unitName: un,
          unitGrams: round1(ug),
        });
      }
      showToast('食物数据已保存', 'success');
      setEditing(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className="mb-1.5 inline-flex lg:hidden items-center gap-1 text-xs font-bold text-avocado hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回「我的」
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">食物营养库</h1>
          <p className="mt-1 text-xs text-muted">
            内置 {allFoods.length} 条食材与 9 大连锁餐饮数据，也供 AI 拍照识别做确定性核验
          </p>
        </div>
        <Button size="sm" onClick={openCreator}>
          <Plus className="h-4 w-4" />
          新建食物
        </Button>
      </div>

      {/* 搜索框 + 分类胶囊 */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 border border-border focus-within:border-avocado transition">
          <Search className="h-4.5 w-4.5 text-muted shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索 289 种基础食材或 208 款麦当劳/瑞幸/米村/牛肉面…"
            className="flex-1 bg-transparent text-sm font-medium text-ink outline-none"
          />
        </div>

        {!query.trim() && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                  cat === c
                    ? 'bg-avocado text-white dark:text-[#0d1912]'
                    : 'bg-surface border border-border text-muted hover:text-ink',
                )}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 分组列表 */}
      {visibleGroups.length === 0 ? (
        <Card className="py-10 text-center text-xs text-muted">
          没有匹配到「{query}」，可以点击右上角「新建食物」录入包装营养表。
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleGroups.map((group) => (
            <Card key={group.name} className="p-4">
              <div className="flex items-center justify-between mb-2 px-1">
                <h2 className="text-xs font-extrabold tracking-wide text-muted uppercase">
                  {group.name}
                </h2>
                <span className="text-[11px] text-muted">{group.items.length} 种</span>
              </div>
              <div className="divide-y divide-border/70">
                {group.items.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => openEditor(f)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 px-1 text-left hover:bg-surface-subtle/60 rounded-xl transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-ink">{f.name}</span>
                        {f.custom && <Badge tone="avocado">自建</Badge>}
                        {f.edited && <Badge tone="yolk">已修改</Badge>}
                        {f.chain && (
                          <Badge tone={f.chain.origin === 'official' ? 'blue' : 'neutral'}>
                            {f.chain.origin === 'official' ? '官方' : '配料估算'}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">
                        蛋{f.p}g · 碳{f.c}g · 脂{f.f}g · 1{f.unit.name}约 {f.unit.grams}g
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="num-display text-sm font-extrabold text-ink">{f.kcal}</span>
                      <span className="ml-0.5 text-[10px] text-muted">大卡/100g</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 新建 / 编辑食物弹窗 */}
      <ModalSheet
        open={creating || !!editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        title={creating ? '新建自定义食物' : '编辑食物营养数据'}
        subtitle="所有数值按每 100 克可食部填写；内置食物修改后随时可恢复默认"
        footer={
          <div className="flex items-center gap-2">
            {editing?.custom && (
              <Button
                variant="danger"
                onClick={async () => {
                  await deleteCustomFood(editing.id);
                  showToast('已删除自定义食物');
                  setEditing(null);
                }}
              >
                <Trash2 className="h-4 w-4" />
                删除
              </Button>
            )}
            {editing && !editing.custom && editing.edited && (
              <Button
                variant="secondary"
                onClick={async () => {
                  await resetFoodEdit(editing.id);
                  showToast('已恢复内置默认数值');
                  setEditing(null);
                }}
              >
                <RotateCcw className="h-4 w-4" />
                恢复默认
              </Button>
            )}
            <Button className="flex-1" onClick={handleSave}>
              保存
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {editing?.chain && (
            <div className="rounded-2xl bg-surface-subtle p-3 text-xs text-muted space-y-1">
              <div className="font-semibold text-ink">
                {editing.chain.origin === 'official'
                  ? `官方采集数据（采集日期：${editing.chain.date ?? '2026-12-22'}）`
                  : '按食材配料推算（非官方实测值）'}
              </div>
              {editing.chain.url && (
                <a
                  href={editing.chain.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-avocado hover:underline break-all"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  {editing.chain.url}
                </a>
              )}
              {editing.chain.parts && editing.chain.parts.length > 0 && (
                <p>
                  配料构成：{editing.chain.parts.map((p) => `${p.name} ${p.grams}g`).join(' + ')}
                </p>
              )}
            </div>
          )}

          <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
            <span className="text-[11px] font-semibold text-muted">食物名称</span>
            <input
              type="text"
              disabled={!creating && !editing?.custom}
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              placeholder="例如：脱脂鸡肉肠"
              className="mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none disabled:opacity-65"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">热量（大卡/100g）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={fKcal}
                onChange={(e) => setFKcal(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">蛋白质（克/100g）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={fP}
                onChange={(e) => setFP(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">碳水（克/100g）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={fC}
                onChange={(e) => setFC(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">脂肪（克/100g）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={fF}
                onChange={(e) => setFF(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
              <span className="text-[11px] font-semibold text-muted">常用单位名</span>
              <input
                type="text"
                maxLength={10}
                value={fUnitName}
                onChange={(e) => setFUnitName(e.target.value)}
                placeholder="份 / 碗 / 个"
                className="mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">每单位约重（克）</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={fUnitGrams}
                onChange={(e) => setFUnitGrams(sanitizeNumericDraft(e.target.value, false))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
}
