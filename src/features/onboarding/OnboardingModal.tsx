import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { GoalType, Sex, UserProfile } from '../../domain/types';
import { calcGoals, defaultProfile, safeNum } from '../../domain/nutrition/calculator';
import { logWeight, saveProfile, seedDemoData } from '../../storage/db';
import { todayStr } from '../../domain/nutrition/dateUtils';
import { EggMascot } from '../../components/mascot/EggMascot';
import { Button, SegmentedControl } from '../../components/ui/Primitives';
import { useAppStore } from '../../store/useAppStore';

export function OnboardingModal({
  profile,
  onDone,
}: {
  profile: UserProfile;
  onDone: () => void;
}) {
  const showToast = useAppStore((s) => s.showToast);
  const [form, setForm] = useState<UserProfile>({ ...defaultProfile(), ...profile });
  const [busy, setBusy] = useState(false);

  const preview = calcGoals(form);

  const handleSave = async () => {
    setBusy(true);
    try {
      await saveProfile({ ...form, setupDone: true });
      await logWeight(todayStr(), form.weight);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/95 p-4 overflow-y-auto">
      <div className="soft-card w-full max-w-md rounded-[32px] p-6 sm:p-7 my-auto">
        <div className="flex flex-col items-center text-center">
          <EggMascot mood="celebrate" size={76} />
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
            欢迎来到 wahaw
          </h1>
          <p className="mt-1.5 text-sm text-muted leading-relaxed">
            免费、无需注册、数据只留在你的设备里。
            <br />
            拍一张餐桌照，即可拆解食材估算热量。
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted">性别</label>
              <SegmentedControl<Sex>
                value={form.sex}
                onChange={(sex) => setForm((f) => ({ ...f, sex }))}
                options={[
                  { value: 'female', label: '女生' },
                  { value: 'male', label: '男生' },
                ]}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted">目标方向</label>
              <SegmentedControl<GoalType>
                value={form.goalType}
                onChange={(goalType) => setForm((f) => ({ ...f, goalType }))}
                options={[
                  { value: 'lose', label: '减脂' },
                  { value: 'maintain', label: '维持' },
                  { value: 'gain', label: '增肌' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
              <span className="text-[11px] font-semibold text-muted">年龄（岁）</span>
              <input
                type="number"
                min={12}
                max={95}
                value={form.age}
                onChange={(e) => setForm((f) => ({ ...f, age: safeNum(e.target.value, 26) }))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
              <span className="text-[11px] font-semibold text-muted">身高（厘米）</span>
              <input
                type="number"
                min={120}
                max={230}
                value={form.height}
                onChange={(e) => setForm((f) => ({ ...f, height: safeNum(e.target.value, 165) }))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
              <span className="text-[11px] font-semibold text-muted">当前体重（公斤）</span>
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={form.weight}
                onChange={(e) => setForm((f) => ({ ...f, weight: safeNum(e.target.value, 60) }))}
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
            <label className="block rounded-2xl bg-surface-subtle px-3.5 py-2.5">
              <span className="text-[11px] font-semibold text-muted">目标体重（公斤）</span>
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={form.targetWeight}
                onChange={(e) =>
                  setForm((f) => ({ ...f, targetWeight: safeNum(e.target.value, 55) }))
                }
                className="num-display mt-0.5 w-full bg-transparent text-lg font-bold text-ink outline-none"
              />
            </label>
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
