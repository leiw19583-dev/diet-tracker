import { useMemo, useState } from 'react';
import { Plus, Ruler, Sparkles, Trash2 } from 'lucide-react';
import type { BodyMeasurementLog, Sex } from '../../domain/types';
import {
  MEASUREMENT_METRICS,
  summarizeMeasurements,
  type MeasurementMetricKey,
} from '../../domain/wellness/measurements';
import { formatDateCN, formatShortDate, todayStr } from '../../domain/nutrition/dateUtils';
import { safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import { deleteBodyMeasurement, saveBodyMeasurement } from '../../storage/db';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, Card, ModalSheet, cn } from '../../components/ui/Primitives';

interface BodyMeasurementsCardProps {
  logs: readonly BodyMeasurementLog[];
  sex: Sex;
}

export function BodyMeasurementsCard({ logs, sex }: BodyMeasurementsCardProps) {
  const showToast = useAppStore((s) => s.showToast);
  const today = todayStr();

  const [activeKey, setActiveKey] = useState<MeasurementMetricKey>('waistCm');
  const [modalOpen, setModalOpen] = useState(false);
  const [dateInput, setDateInput] = useState(today);
  const [drafts, setDrafts] = useState<Record<MeasurementMetricKey, string>>({
    waistCm: '',
    hipCm: '',
    thighCm: '',
    armCm: '',
  });

  const summary = useMemo(() => summarizeMeasurements(logs, sex), [logs, sex]);
  const activeMetric = summary.metrics[activeKey];

  const openModal = () => {
    setDateInput(today);
    setDrafts({
      waistCm: summary.metrics.waistCm.latest ? String(summary.metrics.waistCm.latest) : '',
      hipCm: summary.metrics.hipCm.latest ? String(summary.metrics.hipCm.latest) : '',
      thighCm: summary.metrics.thighCm.latest ? String(summary.metrics.thighCm.latest) : '',
      armCm: summary.metrics.armCm.latest ? String(summary.metrics.armCm.latest) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (dateInput > today) {
      showToast('不能记录未来日期的围度', 'error');
      return;
    }

    const entry: BodyMeasurementLog = { date: dateInput };
    let filledCount = 0;

    for (const meta of MEASUREMENT_METRICS) {
      const raw = drafts[meta.key].trim();
      if (!raw) continue;
      const val = safeNum(raw, NaN);
      if (!Number.isFinite(val) || val < meta.min || val > meta.max) {
        showToast(`${meta.label}需在 ${meta.min}–${meta.max} cm 之间`, 'error');
        return;
      }
      entry[meta.key] = val;
      filledCount += 1;
    }

    if (filledCount === 0) {
      showToast('请至少填写一项身材围度（单位 cm）', 'error');
      return;
    }

    await saveBodyMeasurement(entry);
    setModalOpen(false);
    showToast(`已记录 ${formatDateCN(dateInput)} 身材围度`, 'success');
  };

  return (
    <>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Ruler className="h-4.5 w-4.5 text-avocado" />
              <h2 className="text-base font-extrabold text-ink">身材围度追踪</h2>
              {summary.totalDeltaCm !== null && summary.totalDeltaCm < 0 && (
                <Badge tone="avocado" className="text-[10px]">
                  <Sparkles className="h-2.5 w-2.5" />
                  累计瘦了 {Math.abs(summary.totalDeltaCm).toFixed(1)} cm
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              告别“体重秤焦虑”：有时体重不变，但腰围和腿围已经在偷偷变细 ✨
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={openModal}>
            <Plus className="h-3.5 w-3.5" />
            记围度
          </Button>
        </div>

        {/* 4 宫格围度卡片（点选切换下方变化小折线） */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {MEASUREMENT_METRICS.map((meta) => {
            const m = summary.metrics[meta.key];
            const selected = activeKey === meta.key;
            return (
              <button
                key={meta.key}
                type="button"
                onClick={() => setActiveKey(meta.key)}
                className={cn(
                  'rounded-2xl border p-3 text-left transition cursor-pointer',
                  selected
                    ? 'border-avocado bg-avocado-soft/50 shadow-xs'
                    : 'border-border/60 bg-surface-subtle/55 hover:bg-surface-subtle',
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-muted">{meta.label}</span>
                  {m.delta !== null && (
                    <span
                      className={cn(
                        'num-display text-[10px] font-extrabold',
                        m.delta < 0 ? 'text-avocado' : m.delta > 0 ? 'text-danger' : 'text-muted',
                      )}
                    >
                      {m.delta > 0 ? '+' : ''}
                      {m.delta.toFixed(1)}
                    </span>
                  )}
                </div>
                <div className="num-display mt-1 text-xl font-extrabold text-ink">
                  {m.latest !== null ? m.latest.toFixed(1) : '—'}
                  {m.latest !== null && (
                    <span className="ml-0.5 text-[10px] font-medium text-muted">cm</span>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] text-muted">
                  {m.latestDate ? formatShortDate(m.latestDate) : '点击右上角记录'}
                </div>
              </button>
            );
          })}
        </div>

        {/* 腰臀比 WHR + 当前选中部位趋势迷你曲线 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 rounded-2xl bg-surface-subtle/75 px-3.5 py-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-muted">腰臀比（WHR）</div>
              <div className="num-display mt-0.5 text-xl font-extrabold text-ink">
                {summary.whr ? summary.whr.ratio.toFixed(2) : '—'}
              </div>
            </div>
            {summary.whr ? (
              <Badge tone={summary.whr.tone}>{summary.whr.label}</Badge>
            ) : (
              <span className="text-[11px] text-muted">记腰围与臀围自动算</span>
            )}
          </div>

          <div className="sm:col-span-7 rounded-2xl bg-surface-subtle/50 border border-border/50 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-bold text-ink">{activeMetric.label}变化趋势</span>
              <span className="text-muted">
                {activeMetric.points.length >= 2
                  ? `${activeMetric.first?.toFixed(1)} → ${activeMetric.latest?.toFixed(1)} cm`
                  : '满 2 条自动绘折线'}
              </span>
            </div>
            <MiniMetricSparkline points={activeMetric.points} />
          </div>
        </div>
      </Card>

      {/* 记录身材围度弹窗 */}
      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="记录身材围度"
        subtitle="无需每次全填，量了哪个部位填哪个即可（单位：厘米 cm）"
        maxWidthClass="md:max-w-md"
        footer={
          <Button size="lg" onClick={() => void handleSave()}>
            保存围度记录
          </Button>
        }
      >
        <div className="space-y-4">
          <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
            <span className="text-[11px] font-semibold text-muted">测量日期</span>
            <input
              type="date"
              max={today}
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="mt-0.5 w-full bg-transparent text-sm font-bold text-ink outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            {MEASUREMENT_METRICS.map((meta) => (
              <label
                key={meta.key}
                className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition"
              >
                <span className="text-[11px] font-semibold text-muted">{meta.label}（cm）</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={meta.placeholder}
                  aria-label={`${meta.label}（cm）`}
                  value={drafts[meta.key]}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [meta.key]: sanitizeNumericDraft(e.target.value, true),
                    }))
                  }
                  className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/45"
                />
                <span className="block mt-0.5 text-[10px] text-muted/85 leading-snug">
                  {meta.hint}
                </span>
              </label>
            ))}
          </div>

          {logs.length > 0 && (
            <div className="space-y-1.5 border-t border-border/60 pt-3">
              <div className="text-xs font-extrabold text-ink">最近围度记录</div>
              <div className="divide-y divide-border/50">
                {[...logs]
                  .reverse()
                  .slice(0, 6)
                  .map((row) => (
                    <div
                      key={row.date}
                      className="flex items-center justify-between gap-2 py-2 text-[11px]"
                    >
                      <span className="font-semibold text-ink shrink-0">
                        {formatDateCN(row.date)}
                      </span>
                      <span className="num-display text-muted truncate">
                        {[
                          row.waistCm ? `腰 ${row.waistCm}` : null,
                          row.hipCm ? `臀 ${row.hipCm}` : null,
                          row.thighCm ? `腿 ${row.thighCm}` : null,
                          row.armCm ? `臂 ${row.armCm}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        cm
                      </span>
                      <button
                        type="button"
                        aria-label={`删除 ${row.date} 围度`}
                        onClick={() => void deleteBodyMeasurement(row.date)}
                        className="text-muted hover:text-danger p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </ModalSheet>
    </>
  );
}

function MiniMetricSparkline({
  points,
}: {
  points: ReadonlyArray<{ date: string; value: number }>;
}) {
  if (points.length < 2) {
    return (
      <div className="flex h-12 items-center justify-center text-[11px] text-muted">
        记录 2 次以上即可看到清晰瘦身曲线
      </div>
    );
  }
  const w = 260;
  const h = 48;
  const padX = 8;
  const padY = 8;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.6, max - min);

  const coords = points.map((p, i) => ({
    x: padX + (i / (points.length - 1)) * (w - padX * 2),
    y: padY + ((max - p.value) / span) * (h - padY * 2),
  }));
  const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12 overflow-visible">
      <path
        d={d}
        fill="none"
        stroke="var(--brand-avocado)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.map((c, idx) => (
        <circle
          key={points[idx].date}
          cx={c.x}
          cy={c.y}
          r={idx === coords.length - 1 ? 3.8 : 2.5}
          fill={idx === coords.length - 1 ? 'var(--brand-yolk)' : 'var(--brand-avocado)'}
          stroke="var(--bg-surface)"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}
