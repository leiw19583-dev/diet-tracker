import { useMemo, useState } from 'react';
import { CalendarHeart, ChevronRight, HeartHandshake, Sparkles, Trash2 } from 'lucide-react';
import type { CycleSettings, UserProfile } from '../../domain/types';
import { analyzeCycleOnDate } from '../../domain/wellness/cycleEngine';
import { formatDateCN, todayStr } from '../../domain/nutrition/dateUtils';
import { clamp, safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import { recordPeriodStart, removePeriodStart, saveCycleSettings } from '../../storage/db';
import { useAppStore } from '../../store/useAppStore';
import { hapticLight } from '../../platform/adapter';
import { Badge, Button, ModalSheet, cn } from '../../components/ui/Primitives';

interface CycleCareCardProps {
  profile: UserProfile;
  selectedDate: string;
  settings: CycleSettings;
}

export function CycleCareCard({ profile, selectedDate, settings }: CycleCareCardProps) {
  const showToast = useAppStore((s) => s.showToast);
  const today = todayStr();

  const [open, setOpen] = useState(false);
  const [newStartDate, setNewStartDate] = useState(selectedDate);
  const [cycleLenText, setCycleLenText] = useState(String(settings.cycleLength));
  const [periodLenText, setPeriodLenText] = useState(String(settings.periodLength));

  const insight = useMemo(
    () => analyzeCycleOnDate(settings, selectedDate),
    [settings, selectedDate],
  );

  // 男生默认不打扰，除非手动启用
  if (!settings.enabled && profile.sex === 'male') {
    return null;
  }

  const openDrawer = () => {
    void hapticLight();
    setNewStartDate(selectedDate <= today ? selectedDate : today);
    setCycleLenText(String(settings.cycleLength));
    setPeriodLenText(String(settings.periodLength));
    setOpen(true);
  };

  const handleMarkStart = async (date: string) => {
    if (!date || date > today) {
      showToast('请选择今天或之前的日期', 'error');
      return;
    }
    await recordPeriodStart(date);
    showToast(`已记录 ${formatDateCN(date)} 为经期第 1 天`, 'success');
  };

  const handleSaveParams = async () => {
    const cycleLength = Math.round(clamp(safeNum(cycleLenText, 28), 21, 45));
    const periodLength = Math.round(clamp(safeNum(periodLenText, 5), 2, 10));
    await saveCycleSettings({
      ...settings,
      enabled: true,
      cycleLength,
      periodLength,
    });
    showToast('生理周期护航设置已保存', 'success');
    setOpen(false);
  };

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    await saveCycleSettings({ ...settings, enabled: nextEnabled });
    showToast(nextEnabled ? '已开启生理期智能护航' : '已隐藏生理期护航卡片');
  };

  if (!settings.enabled || !insight) {
    return (
      <button
        type="button"
        onClick={() => void handleToggleEnabled(true)}
        className="w-full rounded-2xl border border-dashed border-border bg-surface/70 px-4 py-2.5 text-left text-xs text-muted hover:text-ink transition flex items-center justify-between cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <CalendarHeart className="h-4 w-4 text-rose-500" />
          开启女生生理期智能护航（经期水肿安抚 + 减脂黄金周提醒）
        </span>
        <span className="font-bold text-avocado">开启</span>
      </button>
    );
  }

  const cardTheme =
    insight.tone === 'rose'
      ? 'border-rose-400/35 bg-gradient-to-r from-rose-500/12 via-surface to-surface'
      : insight.tone === 'avocado'
        ? 'border-avocado/30 bg-gradient-to-r from-avocado-soft/75 via-surface to-surface'
        : insight.tone === 'purple'
          ? 'border-purple-400/30 bg-gradient-to-r from-purple-500/10 via-surface to-surface'
          : 'border-amber-500/30 bg-gradient-to-r from-egg-yolk-soft/65 via-surface to-surface';

  const badgeTone =
    insight.tone === 'rose'
      ? 'danger'
      : insight.tone === 'avocado'
        ? 'avocado'
        : insight.tone === 'yolk'
          ? 'yolk'
          : 'blue';

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        className={cn(
          'w-full rounded-3xl border p-4 text-left transition hover:brightness-[0.99] active:scale-[0.99] cursor-pointer space-y-2',
          cardTheme,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
              <CalendarHeart className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-ink truncate">
                  {insight.phaseName}
                </span>
                <Badge tone={badgeTone} className="py-0 px-2 text-[10px]">
                  {insight.badge}
                </Badge>
              </div>
              {insight.hasRecord && (
                <div className="text-[11px] text-muted">
                  周期第 {insight.cycleDay} 天 · 预计下次 {formatDateCN(insight.nextPeriodDate)}
                </div>
              )}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </div>

        <p className="text-[11px] leading-relaxed text-ink/85 line-clamp-2">
          {insight.weightNote}
        </p>

        {insight.hasRecord && insight.extraKcalBuffer > 0 && (
          <div className="inline-flex items-center gap-1 rounded-full bg-surface/90 border border-border/60 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-300">
            <HeartHandshake className="h-3 w-3" />
            今日自动放宽 +{insight.extraKcalBuffer} 大卡暖护缓冲，拒绝焦虑
          </div>
        )}
      </button>

      {/* 生理期智能护航设置与阶段建议弹窗 */}
      <ModalSheet
        open={open}
        onClose={() => setOpen(false)}
        title="生理期智能护航"
        subtitle="100% 本地私密保存 · 自动联动趋势图经期水肿带与暖心饮食建议"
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
            <Button className="flex-1" onClick={() => void handleSaveParams()}>
              保存周期参数
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* 当前阶段暖心科学建议 */}
          {insight.hasRecord && (
            <div className={cn('rounded-3xl border p-4 space-y-2.5 text-xs leading-relaxed', cardTheme)}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-ink">{insight.phaseName}</span>
                <Badge tone={badgeTone}>{insight.badge}</Badge>
              </div>
              <div className="space-y-1.5 text-ink/90">
                <p>
                  <b className="text-ink">💧 体重安抚：</b>
                  {insight.weightNote}
                </p>
                <p>
                  <b className="text-ink">🥗 饮食建议：</b>
                  {insight.dietTip}
                </p>
                <p>
                  <b className="text-ink">🧘‍♀️ 运动建议：</b>
                  {insight.exerciseTip}
                </p>
              </div>
            </div>
          )}

          {/* 1 秒标记经期开始日 */}
          <div className="rounded-3xl border border-border bg-surface-subtle/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
                <Sparkles className="h-4 w-4 text-rose-500" />
                <span>标记经期第一天</span>
              </div>
              <Button
                size="sm"
                variant="accent"
                onClick={() => void handleMarkStart(today)}
              >
                今天来姨妈了
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                max={today}
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                aria-label="选择经期开始日期"
                className="min-w-0 flex-1 rounded-2xl bg-surface px-3 py-2 text-xs font-bold text-ink border border-border outline-none focus:border-avocado"
              />
              <Button size="sm" onClick={() => void handleMarkStart(newStartDate)}>
                记下该日
              </Button>
            </div>
          </div>

          {/* 周期参数微调 */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">平均周期（天）</span>
              <input
                type="text"
                inputMode="numeric"
                value={cycleLenText}
                onChange={(e) => setCycleLenText(sanitizeNumericDraft(e.target.value, false))}
                placeholder="28"
                aria-label="平均周期天数"
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">经期持续（天）</span>
              <input
                type="text"
                inputMode="numeric"
                value={periodLenText}
                onChange={(e) => setPeriodLenText(sanitizeNumericDraft(e.target.value, false))}
                placeholder="5"
                aria-label="经期持续天数"
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
          </div>

          {/* 历史经期记录 */}
          {settings.periodStarts.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-ink">
                已记录的经期开始日（{settings.periodStarts.length} 次）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...settings.periodStarts].reverse().map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <span>{formatDateCN(d)}</span>
                    <button
                      type="button"
                      aria-label={`删除经期记录 ${d}`}
                      onClick={() => void removePeriodStart(d)}
                      className="hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </ModalSheet>
    </>
  );
}
