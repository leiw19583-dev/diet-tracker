import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildDownloadCandidates,
  channelDescription,
  channelDisplayName,
  checkForAppUpdate,
  formatBytesMB,
  getInstalledAppVersion,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  type NativeUpdateEvent,
  type UpdateChannel,
} from '../../domain/update/appUpdater';
import { isNativePlatform } from '../../platform/adapter';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, ModalSheet, SegmentedControl, cn } from '../../components/ui/Primitives';

interface AboutUpdateSheetProps {
  open: boolean;
  onClose: () => void;
}

function renderNotesParagraphs(notes: string) {
  const lines = notes
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line, idx) => {
    const clean = line.replace(/^[-*•]\s*/, '· ');
    const parts = clean.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={idx} className="leading-relaxed">
        {parts.map((part, pIdx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={pIdx} className="font-extrabold text-ink">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={pIdx}>{part}</span>
          ),
        )}
      </p>
    );
  });
}

export function AboutUpdateSheet({ open, onClose }: AboutUpdateSheetProps) {
  const {
    updateChannel,
    setUpdateChannel,
    updateCheckResult,
    updateChecking,
    setUpdateCheckState,
    showToast,
  } = useAppStore();

  const installed = useMemo(() => getInstalledAppVersion(), []);
  const [dlEvent, setDlEvent] = useState<NativeUpdateEvent>({
    stage: 'idle',
    progress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    channelLabel: '',
    message: '',
  });

  // 订阅原生 Android 下载与 SHA-256 校验进度回调
  useEffect(() => {
    window.__wahawUpdateEvent = (ev: NativeUpdateEvent) => {
      setDlEvent(ev);
      if (ev.stage === 'installing') {
        showToast('已调起系统安装器，直接确认覆盖安装即可', 'success');
      } else if (ev.stage === 'error' && ev.message) {
        showToast(ev.message, 'error');
      }
    };
    return () => {
      delete window.__wahawUpdateEvent;
    };
  }, [showToast]);

  const handleCheckUpdate = async (overrideChannel?: UpdateChannel) => {
    const ch = overrideChannel ?? updateChannel;
    setUpdateCheckState({ checking: true });
    try {
      const res = await checkForAppUpdate({
        currentVersion: installed.versionName,
        channel: ch,
      });
      setUpdateCheckState({ checking: false, result: res });
      if (res.status === 'update-available' && res.latest) {
        showToast(`发现新版本 ${res.latest.tag}`, 'success');
      } else if (res.status === 'up-to-date') {
        showToast(`当前 v${installed.versionName} 已是最新版本`, 'success');
      } else if (res.error) {
        showToast('检查更新失败，可切换下载通道重试', 'error');
      }
    } catch {
      setUpdateCheckState({ checking: false });
    }
  };

  // 打开关于页且从未检查过时自动静默检查一次（单测模式跳过外网）
  useEffect(() => {
    if (!open || updateCheckResult || updateChecking) return;
    if (import.meta.env.MODE === 'test') return;
    void handleCheckUpdate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const latest = updateCheckResult?.latest;
  const hasNewVersion = updateCheckResult?.status === 'update-available' && Boolean(latest);
  const isBusyDownload =
    dlEvent.stage === 'connecting' ||
    dlEvent.stage === 'downloading' ||
    dlEvent.stage === 'verifying';

  const openBrowserLink = (url: string) => {
    if (isNativePlatform() && window.WahawNative?.openExternalUrl) {
      window.WahawNative.openExternalUrl(url);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadAndInstall = () => {
    if (!latest) return;
    const candidates = buildDownloadCandidates(latest.downloadUrl, updateChannel);

    if (isNativePlatform() && window.WahawNative?.startApkUpdate) {
      setDlEvent({
        stage: 'connecting',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: latest.apkSize,
        channelLabel: candidates[0]?.label ?? '',
        message: '准备下载更新包…',
      });
      window.WahawNative.startApkUpdate(
        JSON.stringify(candidates),
        latest.sha256 || '',
        latest.apkSize || 0,
      );
      return;
    }

    // 非原生 Web 浏览器环境：直接通过所选通道打开 APK 下载
    const targetUrl = candidates[0]?.url ?? latest.downloadUrl;
    openBrowserLink(targetUrl);
    showToast('已开始通过浏览器下载安装包', 'success');
  };

  const versionSubtitle = updateChecking
    ? '正在检查 GitHub 最新版本…'
    : hasNewVersion && latest
      ? `发现新版本 ${latest.tag} · 点击重新检查`
      : updateCheckResult?.status === 'up-to-date'
        ? '当前已是最新版本 · 点击重新检查'
        : updateCheckResult?.status === 'error'
          ? '检查未连通 · 点击重新检查'
          : '点击检查 GitHub 最新版本';

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="关于 wahaw"
      subtitle="纯公益免费开源客户端 · 应用内检查更新与 SHA-256 完整性校验"
      maxWidthClass="md:max-w-lg"
    >
      <div className="space-y-4">
        {/* 卡片 1：版本号与点击重检 */}
        <button
          type="button"
          onClick={() => void handleCheckUpdate()}
          disabled={updateChecking}
          className="soft-card w-full rounded-3xl p-4 text-left flex items-center justify-between gap-3 hover:brightness-[0.99] active:scale-[0.99] transition cursor-pointer disabled:opacity-75"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-avocado-soft text-avocado">
              {updateChecking ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Info className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-ink">版本号</div>
              <div className="mt-0.5 text-xs text-muted leading-snug">{versionSubtitle}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className={cn(
                'num-display text-sm font-extrabold',
                hasNewVersion ? 'text-amber-700 dark:text-amber-300' : 'text-avocado',
              )}
            >
              {hasNewVersion && latest ? latest.tag : `v${installed.versionName}`}
            </span>
            <ChevronRight className="h-4 w-4 text-muted" />
          </div>
        </button>

        {/* 卡片 2：发现新版本详情卡 / 已是最新状态卡 */}
        {hasNewVersion && latest ? (
          <div className="soft-card rounded-3xl p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-ink">
                  发现新版本 {latest.tag}
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  安装包 {formatBytesMB(latest.apkSize)} · 检查通道：{latest.checkedChannelLabel}
                </p>
              </div>
              <Badge tone="neutral" className="shrink-0">
                {channelDisplayName(updateChannel)}
              </Badge>
            </div>

            <div className="space-y-1.5 text-xs text-ink/90 rounded-2xl bg-surface-subtle/55 p-3.5 border border-border/50">
              <p className="text-muted">
                wahaw 是完全免费、100% 本地隐私的轻盈减脂客户端。直接覆盖安装就行，饮食记录、体重、围度、生理期记录与 API Key 都会完整保留。
              </p>
              <div className="pt-1 font-extrabold text-ink">更新内容</div>
              <div className="space-y-1 text-ink/85">{renderNotesParagraphs(latest.notes)}</div>
            </div>

            {/* 实时下载与 SHA-256 校验进度条 */}
            {dlEvent.stage !== 'idle' && (
              <div
                className={cn(
                  'rounded-2xl border p-3 text-xs space-y-2',
                  dlEvent.stage === 'error'
                    ? 'border-danger/35 bg-danger-soft/50 text-danger'
                    : dlEvent.stage === 'verified' || dlEvent.stage === 'installing'
                      ? 'border-avocado/35 bg-avocado-soft/55 text-avocado'
                      : 'border-border bg-surface-subtle/75 text-ink',
                )}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="truncate">{dlEvent.message}</span>
                  {isBusyDownload && (
                    <span className="num-display shrink-0 text-avocado">{dlEvent.progress}%</span>
                  )}
                </div>
                {isBusyDownload && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-avocado transition-all duration-150"
                      style={{ width: `${Math.max(4, dlEvent.progress)}%` }}
                    />
                  </div>
                )}
                {dlEvent.stage === 'downloading' && dlEvent.totalBytes > 0 && (
                  <div className="num-display text-[11px] text-muted">
                    已下载 {formatBytesMB(dlEvent.downloadedBytes)} /{' '}
                    {formatBytesMB(dlEvent.totalBytes)}
                  </div>
                )}
                {dlEvent.stage === 'need_permission' && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => window.WahawNative?.retryPendingInstall?.()}
                    className="w-full"
                  >
                    我已开启「允许安装未知应用」，继续安装
                  </Button>
                )}
              </div>
            )}

            {/* 主次双操作按钮（完全呼应手账清爽风格） */}
            <div className="flex items-center gap-2.5 pt-0.5">
              {isBusyDownload ? (
                <Button
                  variant="danger"
                  className="flex-1"
                  onClick={() => window.WahawNative?.cancelApkUpdate?.()}
                >
                  <X className="h-4 w-4" />
                  取消下载
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={handleDownloadAndInstall}
                >
                  <Download className="h-4 w-4" />
                  下载并安装
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => openBrowserLink(latest.releaseUrl || latest.downloadUrl)}
              >
                <ExternalLink className="h-4 w-4" />
                浏览器打开
              </Button>
            </div>
          </div>
        ) : (
          <div className="soft-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {updateCheckResult?.status === 'up-to-date' ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-avocado shrink-0" />
                ) : (
                  <Sparkles className="h-4.5 w-4.5 text-egg-yolk shrink-0" />
                )}
                <h3 className="text-sm font-extrabold text-ink">
                  {updateCheckResult?.status === 'up-to-date'
                    ? `当前 v${installed.versionName} 已是最新版本`
                    : `wahaw v${installed.versionName}`}
                </h3>
              </div>
              {latest?.checkedChannelLabel && (
                <Badge tone="neutral" className="text-[10px]">
                  {latest.checkedChannelLabel}
                </Badge>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted">
              wahaw 为纯公益开源项目，无广告、无会员、所有数据仅存于本地设备。后续新版本支持应用内一键下载并校验 SHA-256 覆盖升级，不会丢失你的任何记录。
            </p>
            {updateCheckResult?.status === 'error' && updateCheckResult.error && (
              <div className="rounded-2xl bg-egg-yolk-soft/65 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                {updateCheckResult.error}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                disabled={updateChecking}
                onClick={() => void handleCheckUpdate()}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', updateChecking && 'animate-spin')} />
                重新检查更新
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openBrowserLink(GITHUB_RELEASES_URL)}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                GitHub Releases
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => openBrowserLink(GITHUB_REPO_URL)}
              >
                给仓库点 Star ⭐
              </Button>
            </div>
          </div>
        )}

        {/* 卡片 3：更新下载通道（自动 / 国内加速 / GitHub 直连） */}
        <div className="space-y-2">
          <div className="px-1 text-xs font-extrabold text-muted">更新下载通道</div>
          <div className="soft-card rounded-3xl p-4 space-y-2.5">
            <SegmentedControl<UpdateChannel>
              value={updateChannel}
              onChange={(next) => {
                setUpdateChannel(next);
                showToast(`已切换更新通道：${channelDisplayName(next)}`);
              }}
              options={[
                { value: 'auto', label: '自动' },
                { value: 'cn-mirror', label: '国内加速' },
                { value: 'github', label: 'GitHub 直连' },
              ]}
            />
            <p className="text-xs text-muted leading-relaxed">
              {channelDescription(updateChannel)}
            </p>
          </div>
        </div>

        {/* 底部版本与 SHA-256 安全校验声明 */}
        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-semibold text-muted text-center">
          <ShieldCheck className="h-3.5 w-3.5 text-avocado shrink-0" />
          <span>当前版本 v{installed.versionName} · 安装前强制校验 SHA-256 完整性</span>
        </div>
      </div>
    </ModalSheet>
  );
}
