import { useEffect, useState } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import type { MealEntry, PhotoRecord } from '../../domain/types';
import { round1, safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import { deleteMealEntry, updateMealEntry } from '../../storage/db';
import { Badge, Button, ModalSheet } from '../../components/ui/Primitives';
import { useAppStore } from '../../store/useAppStore';

export function EntryDetailSheet({
  entry,
  photo,
  onClose,
}: {
  entry: MealEntry | null;
  photo?: PhotoRecord;
  onClose: () => void;
}) {
  const showToast = useAppStore((s) => s.showToast);
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('100');
  const [kcal, setKcal] = useState('0');
  const [p, setP] = useState('0');
  const [c, setC] = useState('0');
  const [f, setF] = useState('0');

  useEffect(() => {
    if (!entry) return;
    setName(entry.name);
    setGrams(String(entry.grams));
    setKcal(String(entry.kcal));
    setP(String(entry.p));
    setC(String(entry.c));
    setF(String(entry.f));
  }, [entry]);

  if (!entry) return null;

  const scaleByGrams = (rawInput: string) => {
    const nextGramsStr = sanitizeNumericDraft(rawInput, true);
    setGrams(nextGramsStr);
    const nextG = safeNum(nextGramsStr, 0);
    if (nextG > 0 && entry.grams > 0) {
      const k = nextG / entry.grams;
      setKcal(String(round1(entry.kcal * k)));
      setP(String(round1(entry.p * k)));
      setC(String(round1(entry.c * k)));
      setF(String(round1(entry.f * k)));
    }
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    const g = safeNum(grams, 0);
    const k = safeNum(kcal, -1);
    if (!cleanName || !(g > 0 && g <= 5000) || !(k >= 0 && k <= 50000)) {
      showToast('请检查名称、克数与热量范围', 'error');
      return;
    }
    await updateMealEntry(entry.id, {
      name: cleanName,
      grams: round1(g),
      kcal: round1(k),
      p: round1(Math.max(0, safeNum(p, 0))),
      c: round1(Math.max(0, safeNum(c, 0))),
      f: round1(Math.max(0, safeNum(f, 0))),
    });
    showToast('饮食记录已更新', 'success');
    onClose();
  };

  const handleDelete = async () => {
    await deleteMealEntry(entry.id);
    showToast('已删除该条记录');
    onClose();
  };

  return (
    <ModalSheet
      open={!!entry}
      onClose={onClose}
      title="编辑饮食记录"
      subtitle="修改克数会自动按比例重算营养素，也可单独微调热量"
      footer={
        <div className="flex items-center gap-2.5">
          <Button variant="danger" onClick={handleDelete} className="px-4">
            <Trash2 className="h-4 w-4" />
            删除
          </Button>
          <Button className="flex-1" onClick={handleSave}>
            保存修改
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {photo && (
          <img
            src={photo.dataUrl}
            alt={entry.name}
            className="max-h-56 w-full rounded-2xl object-cover border border-border"
          />
        )}

        {entry.aiMeta && (
          <div className="rounded-2xl bg-egg-yolk-soft/60 border border-amber-500/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="yolk">
                <Sparkles className="h-3 w-3" />
                AI 拍照拆解快照
              </Badge>
              <span className="num-display text-xs font-bold text-amber-800 dark:text-amber-300">
                估算区间 {entry.aiMeta.minKcal}–{entry.aiMeta.maxKcal} 大卡
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {entry.aiMeta.ingredients.map((ing, idx) => (
                <span
                  key={`${ing.name}_${idx}`}
                  className="rounded-full bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-ink border border-border/60"
                >
                  {ing.name} {ing.grams}g · {Math.round(ing.kcal)}kcal
                </span>
              ))}
            </div>
            {entry.aiMeta.advice && (
              <p className="text-xs text-ink/80 leading-relaxed">{entry.aiMeta.advice}</p>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
            <span className="text-[11px] font-semibold text-muted">食物名称</span>
            <input
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">份量（克）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={grams}
                onChange={(e) => scaleByGrams(e.target.value)}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">总热量（大卡）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={kcal}
                onChange={(e) => setKcal(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">蛋白质(g)</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={p}
                onChange={(e) => setP(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">碳水(g)</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={c}
                onChange={(e) => setC(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3 py-2 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">脂肪(g)</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={f}
                onChange={(e) => setF(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-base font-bold text-ink outline-none"
              />
            </label>
          </div>
        </div>
      </div>
    </ModalSheet>
  );
}
