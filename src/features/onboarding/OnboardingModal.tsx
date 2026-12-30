import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { ActivityLevel, GoalType, Sex, UserProfile } from '../../domain/types';
import {
  ACTIVITY_LEVELS,
  calcGoals,
  defaultProfile,
  normalizeActivityLevel,
  round1,
  safeNum,
  sanitizeNumericDraft,
} from '../../domain/nutrition/calculator';
import { logWeight, saveProfile, seedDemoData } from '../../storage/db';
import { todayStr } from '../../domain/nutrition/dateUtils';
import { EggMascot } from '../../components/mascot/EggMascot';
import { Button, SegmentedControl, cn } from '../../components/ui/Primitives';
import { useAppStore } from '../../store/useAppStore';

export function OnboardingModal({
  profile,
  onDone,
}: {
  profile: UserProfile;
  onDone: () => void;
}) {
  const showToast = useAppStore((s) => s.showToast);
  const initial = { ...defaultProfile(), ...profile };
  const [sex, setSex] = useState<Sex>(initial.sex);
  const [goalType, setGoalType] = useState<GoalType>(initial.goalType);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    normalizeActivityLevel(initial.activityLevel),
  );
  const [ageText, setAgeText] = useState(String(initial.age));
  const [heightText, setHeightText] = useState(String(initial.height));
  const [weightText, setWeightText] = useState(String(initial.weight));
  const [targetWeightText, setTargetWeightText] = useState(String(initial.targetWeight));
  const [busy, setBusy] = useState(false);

  const preview = calcGoals({
    ...initial,
    sex,
    goalType,
    activityLevel,
    age: safeNum(ageText, initial.age),
    height: safeNum(heightText, initial.height),
    weight: safeNum(weightText, initial.weight),
    targetWeight: safeNum(targetWeightText, initial.targetWeight),
  });

  const handleSave = async () => {
    const age = Math.round(safeNum(ageText, NaN));
    const height = round1(safeNum(heightText, NaN));
    const weight = round1(safeNum(weightText, NaN));
    const targetWeight = round1(safeNum(targetWeightText, NaN));

    if (!Number.isFinite(age) || age < 10 || age > 100) {
      showToast('请输入合理的年龄（10–100 岁）', 'error');
      return;
    }
    if (!Number.isFinite(height) || height < 100 || height > 250) {
      showToast('请输入合理的身高（100–250 厘米）', 'error');
      return;
    }
    if (!Number.isFinite(weight) || weight < 25 || weight > 300) {
      showToast('请输入合理的当前体重（25–300 公斤）', 'error');
      return;
    }
    if (!Number.isFinite(targetWeight) || targetWeight < 25 || targetWeight > 300) {
      showToast('请输入合理的目标体重（25–300 公斤）', 'error');
      return;
    }

    setBusy(true);
    try {
      await saveProfile({
        ...initial,
        sex,
        goalType,
        activityLevel,
        age,
        height,
        weight,
        targetWeight,
        setupDone: true,
      });
      await logWeight(todayStr(), weight);
      showToast('已生成你的专属每日热量目标', 'success');
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemo = async () => {
    setBusy(true);
    try {
      await seedDemoData();
      showToast('已载入演示体验数据，可随时在设置页清空', 'success');
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-scroll-container="onboarding"
      className="fixed inset-0 z-50 flex flex-col items-center justify-start bg-canvas/95 px-4 pt-5 pb-32 sm:py-8 overflow-y-auto overscroll-contain"
    >
      <div className="soft-card w-full max-w-md rounded-[32px] p-6 sm:p-7 sm:my-auto shrink-0">
        <div className="flex flex-col items-center text-center">
          <EggMascot mood="celebrate" size={72} />
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
            欢迎来到 wahaw
          </h1>
          <p className="mt-1.5 text-sm text-muted leading-relaxed">
            免费、无需注册、数据只留在你的设备里。
            <br />
            拍一张餐桌照，即可拆解食材估算热量。
          </p>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted">性别</label>
              <SegmentedControl<Sex>
                value={sex}
                onChange={setSex}
                options={[
                  { value: 'female', label: '女生' },
                  { value: 'male', label: '男生' },
                ]}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted">目标方向</label>
              <SegmentedControl<GoalType>
                value={goalType}
                onChange={setGoalType}
                options={[
                  { value: 'lose', label: '减脂' },
                  { value: 'maintain', label: '维持' },
                  { value: 'gain', label: '增肌' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">年龄（岁）</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="26"
                aria-label="年龄（岁）"
                value={ageText}
                onChange={(e) => setAgeText(sanitizeNumericDraft(e.target.value, false))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/45"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">身高（厘米）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="165"
                aria-label="身高（厘米）"
                value={heightText}
                onChange={(e) => setHeightText(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/45"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">当前体重（公斤）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="60"
                aria-label="当前体重（公斤）"
                value={weightText}
                onChange={(e) => setWeightText(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/45"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-[11px] font-semibold text-muted">目标体重（公斤）</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="55"
                aria-label="目标体重（公斤）"
                value={targetWeightText}
                onChange={(e) => setTargetWeightText(sanitizeNumericDraft(e.target.value, true))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/45"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-muted">日常活动量</label>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_LEVELS.map((opt) => {
                const active = activityLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActivityLevel(opt.id)}
                    className={cn(
                      'rounded-2xl border px-3 py-2 text-left transition cursor-pointer',
                      active
                        ? 'border-avocado bg-avocado-soft/65 shadow-xs'
                        : 'border-border/70 bg-surface-subtle/60 hover:bg-surface-subtle',
                    )}
                  >
                    <div className="text-xs font-extrabold text-ink">{opt.label}</div>
                    <div className="text-[10px] text-muted">{opt.shortDesc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-avocado-soft/80 px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-avocado">推荐每日热量预算</div>
              <div className="mt-0.5 text-[11px] text-muted">
                蛋白质 {preview.p}g · 碳水 {preview.c}g · 脂肪 {preview.f}g
              </div>
            </div>
            <div className="text-right shrink-0 whitespace-nowrap">
              <span className="num-display text-2xl font-extrabold text-avocado">
                {preview.calorieGoal}
              </span>
              <span className="ml-1 text-xs font-semibold text-avocado">大卡</span>
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-2.5">
          <Button size="lg" onClick={handleSave} disabled={busy}>
            开始轻盈记录
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={handleLoadDemo}
            disabled={busy}
            className="text-sm"
          >
            <Sparkles className="h-4 w-4 text-egg-yolk" />
            先载入演示数据逛一逛
          </Button>
        </div>
      </div>
    </div>
  );
}
