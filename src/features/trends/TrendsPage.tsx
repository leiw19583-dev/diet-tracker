import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Activity, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { UserProfile } from '../../domain/types';
import { bmiLabel, calcBmi, calcGoals, round1, safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import { addDays, formatDateCN, todayStr, weekdayCN } from '../../domain/nutrition/dateUtils';
import {
  computeEwmaWeights,
  estimateAdaptiveTdee,
  trendWeightChange,
  weightSeries,
  type DailyIntakePoint,
} from '../../domain/science/tdee';
import { db, deleteWeight, getBodyMeasurements, getCycleSettings, logWeight } from '../../storage/db';
import { getPeriodDateSet, defaultCycleSettings } from '../../domain/wellness/cycleEngine';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, Card, ModalSheet, SegmentedControl, cn } from '../../components/ui/Primitives';
import { WeightTrendChart } from './WeightTrendChart';
import { WeeklyCalorieChart } from './WeeklyCalorieChart';
import { BodyMeasurementsCard } from '../wellness/BodyMeasurementsCard';

export function TrendsPage({ profile }: { profile: UserProfile }) {
  const { weightRangeDays, setWeightRangeDays, showToast } = useAppStore();
  const today = todayStr();

  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [], []);
  const meals = useLiveQuery(() => db.meals.toArray(), [], []);
  const extras = useLiveQuery(() => db.dayExtras.toArray(), [], []);
  const bodyMeasurements = useLiveQuery(() => getBodyMeasurements(), [], []);
  const cycleSettings = useLiveQuery(
    () => getCycleSettings(profile.sex),
    [profile.sex],
    defaultCycleSettings(profile.sex),
  );

  const [logOpen, setLogOpen] = useState(false);
  const [kgInput, setKgInput] = useState(String(profile.weight));
  const [dateInput, setDateInput] = useState(today);

  const goals = useMemo(() => calcGoals(profile), [profile]);

  const series = useMemo(
    () => weightSeries(weights, weightRangeDays, today),
    [weights, weightRangeDays, today],
  );
  const periodDatesInSeries = useMemo(
    () => getPeriodDateSet(cycleSettings, series.map((p) => p.date)),
    [cycleSettings, series],
  );
  const allEwma = useMemo(() => computeEwmaWeights(weights), [weights]);
  const latestEwma = allEwma.length ? allEwma[allEwma.length - 1] : null;
  const trendDelta = useMemo(
    () => trendWeightChange(weights, weightRangeDays, today),
    [weights, weightRangeDays, today],
  );

  // 聚合每日热量与运动消耗，供 7 天柱状图与动态 TDEE 引擎使用
  const dailyIntakes = useMemo<DailyIntakePoint[]>(() => {
    const kcalMap = new Map<string, number>();
    for (const m of meals) {
      kcalMap.set(m.date, (kcalMap.get(m.date) ?? 0) + m.kcal);
    }
    const burnedMap = new Map(extras.map((e) => [e.date, e.burned]));
    const allDates = new Set([...kcalMap.keys(), ...burnedMap.keys()]);
    return Array.from(allDates)
      .sort()
      .map((date) => ({
        date,
        kcal: round1(kcalMap.get(date) ?? 0),
        burned: round1(burnedMap.get(date) ?? 0),
      }));
  }, [meals, extras]);

  const recent7Days = useMemo(() => {
    const map = new Map(dailyIntakes.map((d) => [d.date, d]));
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i - 6);
      const hit = map.get(date);
      return { date, kcal: hit?.kcal ?? 0, burned: hit?.burned ?? 0 };
    });
  }, [dailyIntakes, today]);

  const adaptiveTdee = useMemo(
    () => estimateAdaptiveTdee(weights, dailyIntakes, profile.goalType, today, 21),
    [weights, dailyIntakes, profile.goalType, today],
  );

  const bmiVal = latestEwma ? calcBmi(profile.height, latestEwma.kg) : 0;
  const bmiInfo = bmiLabel(bmiVal);
  const toTarget = latestEwma ? round1(latestEwma.kg - profile.targetWeight) : null;

  const openLogModal = () => {
    setKgInput(String(latestEwma?.kg ?? profile.weight));
    setDateInput(today);
    setLogOpen(true);
  };

  const handleSaveWeight = async () => {
    const kg = safeNum(kgInput, 0);
    if (kg < 25 || kg > 300) {
      showToast('请输入 25–300 公斤之间的体重', 'error');
      return;
    }
    if (dateInput > today) {
      showToast('不能记录未来日期的体重', 'error');
      return;
    }
    await logWeight(dateInput, kg);
    setLogOpen(false);
    showToast(`已保存 ${formatDateCN(dateInput)} 体重 ${kg.toFixed(1)} kg`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">科学趋势与代谢</h1>
          <p className="mt-1 text-xs text-muted">
            用 EWMA 平滑曲线看穿日常水分波动，追踪真实体脂变化
          </p>
        </div>
        <Button size="sm" onClick={openLogModal}>
          <Plus className="h-4 w-4" />
          记体重
        </Button>
      </div>

      {/* 4 宫格关键指标 Bento 卡 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs font-semibold text-muted">趋势体重（EWMA）</div>
          <div className="num-display mt-1 text-2xl font-extrabold text-ink">
            {latestEwma ? latestEwma.trendKg.toFixed(1) : '—'}
            {latestEwma && <span className="ml-1 text-xs font-medium text-muted">kg</span>}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {latestEwma ? `实测 ${latestEwma.kg.toFixed(1)} kg` : '暂无记录'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted">距目标体重</div>
          <div className="num-display mt-1 text-2xl font-extrabold text-ink">
            {toTarget !== null ? Math.abs(toTarget).toFixed(1) : '—'}
            {toTarget !== null && <span className="ml-1 text-xs font-medium text-muted">kg</span>}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {toTarget === null
              ? '等待记录'
              : toTarget > 0
                ? `目标 ${profile.targetWeight} kg`
                : toTarget < 0
                  ? '已低于目标体重'
                  : '正好达成目标！'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted">近 {weightRangeDays} 天趋势</div>
          <div
            className={cn(
              'num-display mt-1 text-2xl font-extrabold',
              trendDelta === null
                ? 'text-ink'
                : trendDelta < 0
                  ? 'text-avocado'
                  : trendDelta > 0
                    ? 'text-danger'
                    : 'text-ink',
            )}
          >
            {trendDelta === null ? '—' : `${trendDelta > 0 ? '+' : ''}${trendDelta.toFixed(1)}`}
            {trendDelta !== null && <span className="ml-1 text-xs font-medium text-muted">kg</span>}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {trendDelta === null ? '需至少 2 次记录' : '已滤除单日波动'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted">BMI 体质指数</div>
          <div className="num-display mt-1 text-2xl font-extrabold text-ink">
            {bmiVal > 0 ? bmiVal.toFixed(1) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {bmiVal > 0 ? `${bmiInfo.label} · 身高 ${profile.height}cm` : '需要身高与体重'}
          </div>
        </Card>
      </div>

      {/* 主图表区：桌面双栏 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-ink">体重变化与 EWMA 平滑曲线</h2>
            <SegmentedControl<'7' | '30' | '90'>
              value={String(weightRangeDays) as '7' | '30' | '90'}
              onChange={(v) => setWeightRangeDays(Number(v) as 7 | 30 | 90)}
              className="shrink-0 min-w-[168px]"
              options={[
                { value: '7', label: '7天' },
                { value: '30', label: '30天' },
                { value: '90', label: '90天' },
              ]}
            />
          </div>
          <WeightTrendChart
            points={series}
            targetWeight={profile.targetWeight}
            periodDates={periodDatesInSeries}
          />
        </Card>

        <div className="space-y-4 lg:col-span-5">
          {/* 动态 TDEE 自适应代谢卡 */}
          <Card className="bg-gradient-to-br from-avocado-soft/70 via-surface to-surface space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-avocado" />
                <h2 className="text-base font-extrabold text-ink">动态代谢 TDEE 洞察</h2>
              </div>
              <Badge tone="avocado">
                <Sparkles className="h-3 w-3" />
                能量平衡反推
              </Badge>
            </div>

            {adaptiveTdee ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface/90 p-3.5 border border-border/70">
                  <div>
                    <div className="text-[11px] font-semibold text-muted">推算真实日消耗</div>
                    <div className="num-display mt-0.5 text-2xl font-extrabold text-avocado">
                      {adaptiveTdee.tdee}
                      <span className="ml-1 text-xs font-medium text-muted">大卡</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-muted">每周趋势速率</div>
                    <div className="num-display mt-0.5 text-2xl font-extrabold text-ink">
                      {adaptiveTdee.weeklyDeltaKg > 0 ? '+' : ''}
                      {adaptiveTdee.weeklyDeltaKg}
                      <span className="ml-1 text-xs font-medium text-muted">kg/周</span>
                    </div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-ink/85">
                  基于近 {adaptiveTdee.spanDays} 天日均摄入{' '}
                  <b className="num-display">{adaptiveTdee.avgIntake}</b> 大卡与 EWMA
                  斜率反推：若保持温和节奏，建议下周目标设为约{' '}
                  <b className="num-display text-avocado">{adaptiveTdee.suggestedGoalKcal} 大卡/天</b>。
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-surface/80 p-3.5 text-xs leading-relaxed text-muted border border-border/60">
                连续记录满 <b className="text-ink">7 天饮食 + 5 次体重</b>
                后，客户端将在本地自动通过能量守恒反推你的真实每日消耗（TDEE），比静态公式更贴合你的真实代谢。
              </div>
            )}
          </Card>

          {/* 近 7 日热量柱状图 */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink">近 7 天热量摄入</h2>
              <span className="text-xs text-muted">绿=达标 · 红=超出</span>
            </div>
            <WeeklyCalorieChart days={recent7Days} goalKcal={goals.calorieGoal} />
          </Card>
        </div>
      </div>

      {/* 身材围度变化追踪（打破纯体重秤焦虑） */}
      <BodyMeasurementsCard logs={bodyMeasurements} sex={profile.sex} />

      {/* 体重历史列表 */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold text-ink">体重历史记录</h2>
          <span className="text-xs text-muted">{weights.length} 条</span>
        </div>
        {weights.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">还没有记录，点击右上角「记体重」开始吧。</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {[...weights]
              .reverse()
              .slice(0, 45)
              .map((rec, idx, arr) => {
                const prev = arr[idx + 1];
                const d = prev ? round1(rec.kg - prev.kg) : null;
                return (
                  <li key={rec.date} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <span className="font-semibold text-ink">{formatDateCN(rec.date)}</span>
                      <span className="ml-2 text-xs text-muted">星期{weekdayCN(rec.date)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="num-display font-bold text-ink">{rec.kg.toFixed(1)} kg</span>
                      <span
                        className={cn(
                          'num-display w-12 text-right text-xs font-semibold',
                          d === null
                            ? 'text-muted'
                            : d < 0
                              ? 'text-avocado'
                              : d > 0
                                ? 'text-danger'
                                : 'text-muted',
                        )}
                      >
                        {d === null ? '—' : `${d > 0 ? '+' : ''}${d.toFixed(1)}`}
                      </span>
                      <button
                        type="button"
                        aria-label={`删除 ${rec.date} 的体重`}
                        onClick={async () => {
                          await deleteWeight(rec.date);
                          showToast('已删除该条体重记录');
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
          </ul>
        )}
      </Card>

      {/* 记录体重弹窗 */}
      <ModalSheet
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="记录体重"
        maxWidthClass="md:max-w-sm"
        footer={<Button size="lg" onClick={handleSaveWeight}>保存记录</Button>}
      >
        <div className="space-y-3">
          <label className="block rounded-2xl bg-surface-subtle px-4 py-2.5">
            <span className="text-xs font-semibold text-muted">日期</span>
            <input
              type="date"
              max={today}
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="mt-1 w-full bg-transparent text-sm font-bold text-ink outline-none"
            />
          </label>
          <label className="block rounded-2xl bg-surface-subtle px-4 py-3 border border-transparent focus-within:border-avocado transition">
            <span className="text-xs font-semibold text-muted">体重（公斤）</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="60.0"
              aria-label="体重（公斤）"
              value={kgInput}
              onChange={(e) => setKgInput(sanitizeNumericDraft(e.target.value, true))}
              className="num-display mt-1 w-full bg-transparent text-3xl font-extrabold text-ink outline-none placeholder:text-muted/45"
            />
          </label>
        </div>
      </ModalSheet>
    </div>
  );
}
