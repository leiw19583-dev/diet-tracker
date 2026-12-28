import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Menu,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AiProviderId } from '../../domain/types';
import { Badge, Button, ModalSheet, SegmentedControl, cn } from '../../components/ui/Primitives';

interface ApiKeyGuideSheetProps {
  open: boolean;
  initialProvider: AiProviderId;
  onClose: () => void;
  onDoneGoPaste?: (provider: AiProviderId) => void;
}

export function ApiKeyGuideSheet({
  open,
  initialProvider,
  onClose,
  onDoneGoPaste,
}: ApiKeyGuideSheetProps) {
  const [provider, setProvider] = useState<AiProviderId>(initialProvider);

  useEffect(() => {
    if (open) {
      setProvider(initialProvider);
    }
  }, [open, initialProvider]);

  const officialUrl =
    provider === 'zhipu'
      ? 'https://bigmodel.cn/usercenter/proj-mgmt/apikeys'
      : 'https://cloud.siliconflow.cn/account/ak';

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="零基础保姆级 API Key 图文教程"
      subtitle="全程 0 元免费 · 不用懂代码 · 跟着示意图 3 分钟搞定"
      maxWidthClass="md:max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={officialUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-surface-subtle px-4 py-2.5 text-xs font-bold text-ink border border-border hover:border-avocado transition whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5 text-avocado shrink-0" />
            去{provider === 'zhipu' ? '智谱' : '硅基流动'}官网操作
          </a>
          <Button
            size="md"
            className="flex-1 text-xs"
            onClick={() => {
              onClose();
              onDoneGoPaste?.(provider);
            }}
          >
            我看懂了，回来粘贴 Key
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-xs leading-relaxed">
        {/* 安心承诺卡：彻底消除小白女生的顾虑 */}
        <div className="rounded-3xl bg-gradient-to-br from-avocado-soft/85 via-surface to-egg-yolk-soft/55 border border-avocado/25 p-4 space-y-2">
          <div className="flex items-center gap-2 font-extrabold text-sm text-ink">
            <Sparkles className="h-4 w-4 text-egg-yolk shrink-0" />
            <span>先放心！什么是 API Key？要花钱吗？</span>
          </div>
          <p className="text-ink/85">
            可以把 <b className="text-ink">API Key</b> 理解成一张<b className="text-avocado">「免费通行证」</b>：
            wahaw 软件本身永久免费、不卖会员、没有中转服务器，所以只要你去官方平台领一把免费通行证贴进来，就能同时解锁：
          </p>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <Badge tone="avocado">📸 拍照自动拆食材算热量</Badge>
            <Badge tone="avocado">👩‍🍳 AI 厨神按冰箱定制减脂餐</Badge>
            <Badge tone="yolk">💰 官方免费模型 · 0 元不扣费</Badge>
          </div>
        </div>

        {/* 切换查看两家供应商教程 */}
        <SegmentedControl<AiProviderId>
          value={provider}
          onChange={setProvider}
          options={[
            { value: 'zhipu', label: '智谱开放平台（最推荐）' },
            { value: 'siliconflow', label: '硅基流动（备用）' },
          ]}
        />

        {provider === 'zhipu' ? <ZhipuDetailedGuide /> : <SiliconFlowDetailedGuide />}

        {/* 常见报错秒懂排查 FAQ */}
        <div className="rounded-3xl border border-border bg-surface-subtle/60 p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            <HelpCircle className="h-4 w-4 text-avocado shrink-0" />
            <span>小白常见卡壳问题（秒解）</span>
          </div>

          <div className="space-y-2">
            <div className="rounded-2xl bg-surface p-3 border border-border/60 space-y-1">
              <div className="font-bold text-ink">Q1：提示「缺少小数点 / API Key ID」或 401 鉴权失败？</div>
              <p className="text-muted">
                90% 是因为只复制了左侧的「API Key ID」，或者还没做「实名认证」。请按第 3 步把表格<b className="text-ink">向左滑动</b>，复制中间带英文小数点 <code className="rounded bg-surface-subtle px-1 font-mono text-ink">.</code> 的完整 API Key！
              </p>
            </div>
            <div className="rounded-2xl bg-surface p-3 border border-border/60 space-y-1">
              <div className="font-bold text-ink">Q2：需要自己在官网「模型广场」找模型、买资源包吗？</div>
              <p className="text-muted">
                <b className="text-avocado">完全不需要！</b>官网模型很多容易看晕，但所有模型共用同一把 API Key，wahaw 已经把免费视觉模型（GLM-4.6V-Flash）和免费厨神模型（GLM-4-Flash）全部配置好了，贴完 Key 直接用就行。
              </p>
            </div>
            <div className="rounded-2xl bg-surface p-3 border border-border/60 space-y-1">
              <div className="font-bold text-ink">Q3：偶尔提示「访问量过大（429）」怎么办？</div>
              <p className="text-muted">
                免费公益通道在饭点偶尔有点排队，wahaw 已内置自动切换备用免费模型，等 3–5 秒点「重试识别」即可。
              </p>
            </div>
            <div className="rounded-2xl bg-surface p-3 border border-border/60 space-y-1">
              <div className="font-bold text-ink">Q4：我的 Key 和拍的照片安全吗？</div>
              <p className="text-muted">
                100% 安全！API Key、饮食、体重与生理期记录全部只存在你自己的手机本地，绝不上传第三方服务器。
              </p>
            </div>
          </div>
        </div>
      </div>
    </ModalSheet>
  );
}

function StepHeader({
  num,
  title,
  tag,
  danger,
}: {
  num: string;
  title: string;
  tag?: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
            danger
              ? 'bg-danger text-white'
              : 'bg-avocado text-white dark:text-[#0d1912]',
          )}
        >
          {num}
        </span>
        <h3 className="text-sm font-extrabold text-ink">{title}</h3>
      </div>
      {tag && (
        <Badge tone={danger ? 'danger' : 'avocado'} className="shrink-0 text-[10px]">
          {tag}
        </Badge>
      )}
    </div>
  );
}

function ZhipuDetailedGuide() {
  return (
    <div className="space-y-4">
      {/* 第 1 步：实名认证 */}
      <div className="rounded-3xl border border-border bg-surface p-4 space-y-3">
        <StepHeader num="1" title="先完成「个人实名认证」（最关键！）" tag="0 元免费" />
        <ol className="space-y-1 text-muted list-decimal list-inside">
          <li>
            点击底部或设置页的 <b className="text-ink">「直达智谱官网」</b>，用手机号验证码注册/登录。
          </li>
          <li>
            登录后点击页面右上角的 <b className="text-ink">三条横线「≡」菜单按钮</b>。
          </li>
          <li>
            <b className="text-ink">把菜单往下滑动</b>（如果「财务」展开着，往下划就能看到下面），点开 <b className="text-ink">「个人中心 → 实名认证」</b>，完成个人实名（免费、不用充值！未实名时 Key 会被官方禁用）。
          </li>
        </ol>

        {/* 1:1 手机端菜单模拟示意图（已脱敏，零隐私泄露） */}
        <div className="rounded-2xl border border-border/80 bg-surface-subtle/65 p-3 space-y-2">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="font-extrabold text-ink text-xs">智谱 BigModel 手机端页面</span>
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-danger bg-danger-soft/60 px-2 py-0.5 text-[10px] font-extrabold text-danger">
              <Menu className="h-3 w-3" />
              ① 点右上角 ≡
            </span>
          </div>

          <div className="rounded-xl bg-surface border border-border/70 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-muted px-2 py-1">
              <span>财务（如已展开请往下滑 ↓）</span>
              <span>⌄</span>
            </div>
            <div className="flex items-center justify-between font-bold text-ink px-2 py-1 border-t border-border/50">
              <span>个人中心</span>
              <span>⌄</span>
            </div>
            <div className="pl-3 space-y-1">
              <div className="text-muted px-2 py-0.5">账号设置</div>
              <div className="flex items-center justify-between rounded-lg border-2 border-danger bg-danger-soft/45 px-2.5 py-1.5 font-extrabold text-danger">
                <span>👤 实名认证</span>
                <span className="text-[10px]">② 点这里完成个人实名</span>
              </div>
              <div className="text-muted px-2 py-0.5">授权管理</div>
            </div>
          </div>
        </div>
      </div>

      {/* 第 2 步：新建 API Key */}
      <div className="rounded-3xl border border-border bg-surface p-4 space-y-3">
        <StepHeader num="2" title="新建一把专属 API Key（命名 wahaw）" tag="10 秒搞定" />
        <ol className="space-y-1 text-muted list-decimal list-inside">
          <li>
            实名完成后，再次点右上角 <b className="text-ink">「≡」→「API Key」</b>（或直接点本页底部「去智谱官网操作」）。
          </li>
          <li>
            进入「标准 API key」页面后，点击右上角蓝色按钮 <b className="text-ink">「+ 新建API Key」</b>。
          </li>
          <li>
            弹窗里名称填 <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono font-bold text-ink">wahaw</code>，点确定创建。
          </li>
        </ol>

        {/* 标准 API key 页面模拟示意图 */}
        <div className="rounded-2xl border border-border/80 bg-surface-subtle/65 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-surface border border-border/70 p-2.5">
            <span className="text-xs font-extrabold text-ink">标准 API key</span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-extrabold text-white ring-2 ring-danger ring-offset-2 ring-offset-surface">
              + 新建API Key
            </span>
          </div>
          <div className="text-[11px] text-center font-semibold text-danger">
            ↑ 点右上角蓝色按钮新建，名称填 wahaw 即可（选“标准 API key”）
          </div>
        </div>
      </div>

      {/* 第 3 步：左滑表格复制（防踩坑核心！） */}
      <div className="rounded-3xl border-2 border-danger/45 bg-danger-soft/20 p-4 space-y-3">
        <StepHeader num="3" title="避坑必看！表格向左滑再点「复制」" tag="90% 小白易错" danger />
        <p className="text-ink/90">
          手机屏幕比较窄，建好后表格默认只能看到左侧的 <b className="text-danger">「名称」和「API Key ID」</b>。
          <b className="text-ink">千万不要直接点左侧复制成 API Key ID！</b> 请按住表格<b className="text-danger">往左滑</b>，滑到最右边点「复制」按钮，复制到的是中间带英文小数点 <code className="rounded bg-surface px-1 font-mono font-extrabold text-avocado">.</code> 的完整长密钥！
        </p>

        {/* 左滑表格示意 */}
        <div className="rounded-2xl border border-border bg-surface p-3 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl bg-surface-subtle px-3 py-1.5 text-[11px] font-extrabold text-avocado">
            <span className="inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" />
              手指按住表格往左滑！
            </span>
            <span>滑出右侧「完整 API Key」与「复制」</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
            <div className="rounded-xl bg-surface-subtle/70 p-2 text-muted">
              <div className="font-sans font-bold text-ink">名称</div>
              <div className="mt-1">wahaw</div>
            </div>
            <div className="rounded-xl border border-danger/40 bg-danger-soft/35 p-2 text-danger">
              <div className="font-sans font-bold">API Key ID ❌</div>
              <div className="mt-1 truncate">a1b2c3d4e5f6...</div>
            </div>
            <div className="rounded-xl border-2 border-avocado bg-avocado-soft/55 p-2 text-avocado">
              <div className="font-sans font-extrabold">API Key ✅</div>
              <div className="mt-1 truncate font-bold">a1b2c3.XyZ98</div>
            </div>
          </div>

          {/* 正确 vs 错误格式对比 */}
          <div className="space-y-1.5 pt-0.5 text-[11px]">
            <div className="flex items-start gap-1.5 rounded-xl bg-danger-soft/55 px-2.5 py-2 text-danger">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold">错误示例（这是 API Key ID，没有小数点）：</div>
                <div className="font-mono text-[10px] break-all opacity-90">
                  a1b2c3d4e5f678901234567890abcdef
                </div>
              </div>
            </div>
            <div className="flex items-start gap-1.5 rounded-xl bg-avocado-soft/75 px-2.5 py-2 text-avocado">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold">正确示例（中间带英文小数点「.」）：</div>
                <div className="font-mono text-[10px] break-all font-bold">
                  a1b2c3d4e5f678901234567890abcdef<span className="bg-avocado text-white px-0.5 rounded mx-0.5">.</span>XyZ987654321AbCd
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 第 4 步：粘贴探测 + 确认 0 扣费 */}
      <div className="rounded-3xl border border-border bg-surface p-4 space-y-2.5">
        <StepHeader num="4" title="粘贴回 wahaw，一键探测免费模型！" tag="大功告成" />
        <ol className="space-y-1 text-muted list-decimal list-inside">
          <li>
            把复制好的完整 API Key 粘贴到 wahaw「我的 → API Key 输入框」（建议同时存在手机备忘录里备用）。
          </li>
          <li>
            点击绿色的 <b className="text-ink">「一键自动探测免费模型」</b>，看到绿色成功提示即可开拍和用免费 AI 厨神！
          </li>
          <li>
            想确认是否真的免费？可随时点设置页的 <b className="text-ink">「财务总览（查余额/确认 0 扣费）」</b>，免费视觉模型（GLM-4.6V-Flash）与厨神文本模型（GLM-4-Flash）账单均为 <b className="text-avocado">0.00 元</b>。
          </li>
        </ol>
        <div className="flex items-center gap-2 rounded-2xl bg-avocado-soft/55 px-3 py-2 text-[11px] font-semibold text-avocado">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>小贴士：以后换手机或重装，只需把这把 Key 重新粘进来即可，不用重新申请。</span>
        </div>
      </div>
    </div>
  );
}

function SiliconFlowDetailedGuide() {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-border bg-surface p-4 space-y-2.5">
        <StepHeader num="1" title="注册硅基流动并完成免费实名" tag="注册送额度" />
        <p className="text-muted">
          点击底部「去硅基流动官网操作」，用手机号登录后，按页面提示完成免费个人实名认证（不充值也能使用开源免费模型与新用户赠送额度）。
        </p>
      </div>

      <div className="rounded-3xl border border-border bg-surface p-4 space-y-2.5">
        <StepHeader num="2" title="新建一把 sk- 开头的 API 密钥" tag="注意前缀" />
        <ol className="space-y-1 text-muted list-decimal list-inside">
          <li>
            进入「API 密钥」页面 → 点击右上角 <b className="text-ink">「新建 API 密钥」</b> → 描述填 <code className="rounded bg-surface-subtle px-1 font-mono text-ink">wahaw</code>。
          </li>
          <li>
            点击列表右侧的复制图标，复制以 <code className="rounded bg-avocado-soft px-1.5 py-0.5 font-mono font-bold text-avocado">sk-</code> 开头的完整密钥。
          </li>
        </ol>
        <div className="flex items-center gap-2 rounded-xl bg-egg-yolk-soft/65 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>硅基流动的密钥一定以 sk- 开头；如果中间带小数点「.」，请切回上方「智谱开放平台」！</span>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-surface p-4 space-y-2.5">
        <StepHeader num="3" title="粘贴回 wahaw，一键探测免费模型" tag="立刻畅用" />
        <p className="text-muted">
          在「我的」页选中 <b className="text-ink">硅基流动 SiliconFlow</b> 卡片，粘贴 <code className="font-mono text-ink">sk-</code> 密钥，点击「一键自动探测免费模型」，看到绿色成功提示后即可同时使用拍照识热量（Qwen2.5-VL-7B）和 AI 厨神（Qwen2.5-7B-Instruct）！
        </p>
      </div>
    </div>
  );
}

/** 供设置页/拍照页/厨神页复用的醒目保姆级教程入口按钮 */
export function BeginnerGuideTriggerButton({
  onClick,
  compact = false,
  className,
}: {
  onClick: () => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-2xl border border-avocado/35 bg-avocado-soft/75 font-extrabold text-avocado hover:brightness-[0.97] active:scale-[0.99] transition cursor-pointer',
        compact ? 'px-3 py-1.5 text-[11px]' : 'w-full px-4 py-3 text-xs sm:text-sm',
        className,
      )}
    >
      <BookOpen className={cn(compact ? 'h-3.5 w-3.5' : 'h-4 w-4', 'shrink-0')} />
      <span>
        {compact
          ? '小白图文教程'
          : '零基础保姆级图文教程（小白 3 分钟免费领 Key，点这里）'}
      </span>
    </button>
  );
}
