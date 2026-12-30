import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  HeartHandshake,
  Play,
  Sparkles,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import type { FastingPlanId, FastingState } from '../../domain/types';
import {
  evaluateFastingStatus,
  FASTING_PLANS,
  formatClockLabel,
  formatDurationHMS,
} from '../../domain/wellness/fastingEngine';
import {
  deleteFastingHistoryRecord,
  finishFastingSession,
  saveFastingState,
  startFastingSession,
  updateFastingStartTime,
} from '../../storage/db';
import { hapticLight, hapticMedium } from '../../platform/adapter';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, ModalSheet, cn } from '../../components/ui/Primitives';

interface FastingCardProps {
  state: FastingState;
  isPeriodDay?: boolean;
}

function toDatetimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FastingCard({ state, isPeriodDay = false }: FastingCardProps) {
  const showToast = useAppStore((s) => s.showToast);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [adjustingStart, setAdjustingStart] = useState(false);
  const [customStartInput, setCustomStartInput] = useState('');

  useEffect(() => {
    if (!state.activeStartTime) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.activeStartTime]);

  const snap = useMemo(() => evaluateFastingStatus(state, nowMs), [state, nowMs]);

  const handleToggleEnabled = async (enabled: boolean) => {
    void hapticLight();
    await saveFastingState({ ...state, enabled });
    showToast(enabled ? '已开启 16+8 轻断食计时器' : '已暂时隐藏轻断食计时器');
  };

  const handlePickPlan = async (planId: FastingPlanId) => {
    void hapticLight();
    await saveFastingState({ ...state, planId });
    const meta = FASTING_PLANS.find((p) => p.id === planId);
    showToast(`已切换轻断食方案：${meta?.label ?? planId}`);
  };

  const handleStart = async () => {
    void hapticMedium();
    const now = Date.now();
    await startFastingSession(state.planId, now);
    setNowMs(now);
    showToast(`已开启 ${snap.plan.label} 轻断食，喝点温水早点休息哦`, 'success');
  };

  const handleFinish = async () => {
    void hapticMedium();
    const { record } = await finishFastingSession(Date.now());
    if (!record) {
      showToast('断食不足 10 分钟，已取消本次计时');
    } else if (record.completed) {
      showToast(`太棒啦！本次轻断食 ${record.actualHours} 小时达标完成 ✨`, 'success');
    } else {
      showToast(`已结束断食并记录（本次坚持 ${record.actualHours} 小时）`);
    }
  };

  const handleShiftStartMinutes = async (deltaMin: number) => {
    if (!state.activeStartTime) return;
    void hapticLight();
    const nextStart = state.activeStartTime + deltaMin * 60 * 1000;
    const updated = await updateFastingStartTime(nextStart);
    if (updated.activeStartTime) {
      setCustomStartInput(toDatetimeLocalValue(updated.activeStartTime));
      setNowMs(Date.now());
      showToast(`开始时间已调整为 ${formatClockLabel(updated.activeStartTime)}`);
    }
  };

  const handleApplyCustomStart = async () => {
    if (!customStartInput) return;
    const ts = new Date(customStartInput).getTime();
    if (!Number.isFinite(ts) || ts > Date.now()) {
      showToast('开始时间不能晚于现在', 'error');
      return;
    }
    const updated = await updateFastingStartTime(ts);
    if (updated.activeStartTime) {
      setAdjustingStart(false);
      setNowMs(Date.now());
      showToast(`已补改开始时间：${formatClockLabel(updated.activeStartTime)}`, 'success');
    }
  };

  if (!state.enabled) {
    return (
      <button
        type="button"
        onClick={() => void handleToggleEnabled(true)}
        className="w-full rounded-2xl border border-dashed border-border bg-surface/70 px-4 py-2.5 text-left text-xs text-muted hover:text-ink transition flex items-center justify-between cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Timer className="h-4 w-4 text-avocado" />
          开启 16+8 轻断食手账计时器（离线本地倒计时）
        </span>
        <span className="font-bold text-avocado">开启</span>
      </button>
    );
  }

  return (
    <>
      <div
        className={cn(
          'rounded-3xl border p-4 transition space-y-2.5',
          snap.isActive
            ? snap.goalReached
              ? 'border-avocado/40 bg-gradient-to-r from-avocado-soft/80 via-surface to-surface'
              : 'border-purple-400/35 bg-gradient-to-r from-purple-500/10 via-surface to-surface'
            : 'border-border/80 bg-surface',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              void hapticLight();
              setOpen(true);
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
          >
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl',
                snap.isActive
                  ? 'bg-avocado text-white dark:text-[#0d1912]'
                  : 'bg-avocado-soft text-avocado',
              )}
            >
              <Timer className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-ink">
                  {snap.plan.label} 轻断食
                </span>
                <Badge tone={snap.stage.tone} className="py-0 px-2 text-[10px]">
                  {snap.stage.label}
                </Badge>
              </div>
              <div className="mt-0.5 text-[11px] text-muted truncate">
                {snap.isActive
                  ? snap.goalReached
                    ? `已坚持 ${formatDurationHMS(snap.elapsedMs)} · 随时可优雅开吃`
                    : `已断食 ${formatDurationHMS(snap.elapsedMs)} · 距达标还差 ${formatDurationHMS(snap.remainingMs)}`
                  : snap.completedThisWeek > 0
                    ? `本周已达标 ${snap.completedThisWeek} 次 · 点右侧一键开断`
                    : '晚饭后一键开断，纯本地倒计时不耗电'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {snap.isActive ? (
              <button
                type="button"
                onClick={() => void handleFinish()}
                className="inline-flex items-center gap-1 rounded-full bg-surface-subtle border border-border px-3 py-1.5 text-[11px] font-extrabold text-ink hover:bg-border/60 active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <Square className="h-3 w-3 fill-current" />
                {snap.goalReached ? '完成开吃' : '结束'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStart()}
                className="inline-flex items-center gap-1 rounded-full bg-avocado px-3 py-1.5 text-[11px] font-extrabold text-white dark:text-[#0d1912] hover:brightness-105 active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3 w-3 fill-current" />
                开始断食
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void hapticLight();
                setOpen(true);
              }}
              aria-label="打开轻断食详情与设置"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-subtle hover:text-ink transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 进行中时展示流畅进度条 */}
        {snap.isActive && (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-avocado transition-all duration-500"
                style={{ width: `${snap.progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span>进度 {snap.progressPct}%</span>
              {snap.expectedEndTime && (
                <span>
                  预计达标：{formatClockLabel(snap.expectedEndTime)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 与女生生理期护航联动：经期温柔提醒不要硬扛 */}
        {isPeriodDay && (
          <div className="flex items-center gap-1.5 rounded-2xl bg-rose-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
            <HeartHandshake className="h-3.5 w-3.5 shrink-0" />
            <span>经期暖护提醒：姨妈期不建议硬扛长断食，身体舒服比打卡更重要哦</span>
          </div>
        )}
      </div>

      {/* 轻断食详情、补改开始时间与历史记录弹窗 */}
      <ModalSheet
        open={open}
        onClose={() => {
          setOpen(false);
          setAdjustingStart(false);
        }}
        title="轻断食手账计时器"
        subtitle="离线本地时间戳计算 · 切换方案、补改开始时间与近 7 日达标记录"
        maxWidthClass="md:max-w-lg"
        footer={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void handleToggleEnabled(false);
                setOpen(false);
              }}
            >
              暂时隐藏
            </Button>
            {snap.isActive ? (
              <Button className="flex-1" variant={snap.goalReached ? 'primary' : 'secondary'} onClick={() => void handleFinish()}>
                <Square className="h-4 w-4 fill-current" />
                {snap.goalReached ? '达标完成 · 优雅开餐' : '结束本次断食'}
              </Button>
            ) : (
              <Button className="flex-1" onClick={() => void handleStart()}>
                <Play className="h-4 w-4 fill-current" />
                立刻开启 {snap.plan.label} 轻断食
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {/* 核心计时大卡片 */}
          <div className="rounded-3xl border border-avocado/25 bg-gradient-to-br from-avocado-soft/75 via-surface to-surface p-4 text-center space-y-2.5">
            <div className="flex items-center justify-center gap-2">
              <Badge tone={snap.stage.tone}>{snap.stage.label}</Badge>
              <Badge tone="neutral">
                本周达标 {snap.completedThisWeek} 次
              </Badge>
            </div>

            <div className="num-display text-4xl font-extrabold tracking-tight text-ink">
              {snap.isActive
                ? formatDurationHMS(snap.elapsedMs)
                : `${snap.plan.fastHours}:00:00`}
            </div>

            <p className="text-xs text-muted leading-relaxed">
              {snap.stage.desc}
            </p>

            {snap.isActive && state.activeStartTime && (
              <div className="space-y-2 pt-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-avocado transition-all duration-500"
                    style={{ width: `${snap.progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted px-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-avocado" />
                    开始于 {formatClockLabel(state.activeStartTime)}
                  </span>
                  {snap.expectedEndTime && (
                    <span>
                      {snap.goalReached
                        ? '已达到目标时长 ✨'
                        : `预计 ${formatClockLabel(snap.expectedEndTime)} 达标`}
                    </span>
                  )}
                </div>

                {/* 晚饭忘点开始？1 秒补改开始时间 */}
                <div className="pt-1 flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleShiftStartMinutes(-30)}
                    className="rounded-full bg-surface border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-avocado cursor-pointer"
                  >
                    提前 30 分
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShiftStartMinutes(-60)}
                    className="rounded-full bg-surface border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-avocado cursor-pointer"
                  >
                    提前 1 小时
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStartInput(toDatetimeLocalValue(state.activeStartTime!));
                      setAdjustingStart((v) => !v);
                    }}
                    className="rounded-full bg-surface border border-border px-2.5 py-1 text-[11px] font-semibold text-avocado hover:border-avocado cursor-pointer"
                  >
                    自定义开始时间
                  </button>
                </div>

                {adjustingStart && (
                  <div className="mt-2 flex items-center gap-2 rounded-2xl bg-surface p-2.5 border border-border">
                    <input
                      type="datetime-local"
                      value={customStartInput}
                      max={toDatetimeLocalValue(Date.now())}
                      onChange={(e) => setCustomStartInput(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent text-xs font-bold text-ink outline-none"
                    />
                    <Button size="sm" onClick={() => void handleApplyCustomStart()}>
                      确定
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {isPeriodDay && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-700 dark:text-rose-200 flex items-start gap-2">
              <HeartHandshake className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                检测到你正处于生理期：经期身体代谢与情绪较敏感，可先切为温和的 12:12 或暂停轻断食，按时吃暖和的高蛋白餐更重要哦 💗
              </span>
            </div>
          )}

          {/* 4 种轻断食方案切换 */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-avocado" />
              <span>选择适合你的轻断食节奏</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {FASTING_PLANS.map((plan) => {
                const active = state.planId === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => void handlePickPlan(plan.id)}
                    className={cn(
                      'rounded-2xl border p-3 text-left transition cursor-pointer space-y-1',
                      active
                        ? 'border-avocado bg-avocado-soft/60 shadow-xs'
                        : 'border-border/70 bg-surface-subtle/50 hover:bg-surface-subtle',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="num-display text-sm font-extrabold text-ink">
                        {plan.label}
                      </span>
                      <Badge tone={active ? 'avocado' : 'neutral'} className="py-0 px-1.5 text-[10px]">
                        {plan.badge}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted leading-snug">{plan.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 历史记录 */}
          <div className="space-y-2 border-t border-border/60 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-ink">
                最近断食记录（累计达标 {snap.totalCompleted} 次）
              </span>
              <span className="text-[11px] text-muted">最多保留 120 条</span>
            </div>
            {state.history.length === 0 ? (
              <p className="rounded-2xl bg-surface-subtle/60 py-4 text-center text-xs text-muted">
                还没有已结束的轻断食记录，满 10 分钟结束时会自动记在这里。
              </p>
            ) : (
              <ul className="divide-y divide-border/60 rounded-2xl border border-border/70 bg-surface overflow-hidden">
                {state.history.slice(0, 8).map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-ink">
                          {rec.planId.replace('_', ':')} · 坚持 {rec.actualHours}h
                        </span>
                        {rec.completed ? (
                          <Badge tone="avocado" className="py-0 px-1.5 text-[10px]">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            达标
                          </Badge>
                        ) : (
                          <Badge tone="neutral" className="py-0 px-1.5 text-[10px]">
                            提前结束
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">
                        {formatClockLabel(rec.startTime)} → {formatClockLabel(rec.endTime)}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="删除该条断食记录"
                      onClick={async () => {
                        await deleteFastingHistoryRecord(rec.id);
                        showToast('已删除该条断食记录');
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </ModalSheet>
    </>
  );
}
