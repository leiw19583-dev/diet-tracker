import { platformHttpJson, platformHttpText } from '../../platform/http';

export type UpdateChannel = 'auto' | 'cn-mirror' | 'github';

export const GITHUB_REPO = 'leiw19583-dev/wahaw';
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const GITHUB_LATEST_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_LATEST_MANIFEST_URL = `${GITHUB_REPO_URL}/releases/latest/download/wahaw-update.json`;

/** 国内开源镜像加速前缀（直连超时或不可达时自动回退） */
export const CN_MIRROR_PREFIXES: readonly string[] = [
  'https://ghfast.top/',
  'https://gh-proxy.com/',
  'https://ghproxy.net/',
] as const;

export interface ReleaseUpdateInfo {
  version: string;
  versionCode?: number;
  tag: string;
  publishedAt: string;
  apkName: string;
  apkSize: number;
  sha256: string;
  downloadUrl: string;
  releaseUrl: string;
  notes: string;
  checkedChannelLabel: string;
}

export interface UpdateCheckResult {
  status: 'update-available' | 'up-to-date' | 'error';
  currentVersion: string;
  latest?: ReleaseUpdateInfo;
  error?: string;
  checkedAt: number;
}

export interface DownloadCandidate {
  url: string;
  label: string;
}

export interface NativeUpdateEvent {
  stage:
    | 'idle'
    | 'connecting'
    | 'downloading'
    | 'verifying'
    | 'verified'
    | 'need_permission'
    | 'installing'
    | 'cancelled'
    | 'error';
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  channelLabel: string;
  message: string;
}

export function normalizeVersion(v: string): string {
  return v.trim().replace(/^v/i, '');
}

/**
 * 比较两个语义化版本号（支持 v 前缀与预发布后缀）：
 * 返回 >0 表示 a 更新，0 表示相同，<0 表示 a 更旧。
 */
export function compareSemver(a: string, b: string): number {
  const parse = (raw: string) => {
    const clean = normalizeVersion(raw);
    const [core, pre = ''] = clean.split('-', 2);
    const nums = core.split('.').map((n) => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) ? parsed : 0;
    });
    while (nums.length < 3) nums.push(0);
    return { nums, pre };
  };

  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] - pb.nums[i];
  }
  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  return pa.pre.localeCompare(pb.pre);
}

export function formatBytesMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '未知大小';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInstalledAppVersion(): { versionName: string; versionCode: number } {
  const fallbackName =
    typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : '2.2.1';
  try {
    const raw = window.WahawNative?.getAppVersion?.();
    if (raw) {
      const parsed = JSON.parse(raw) as { versionName?: string; versionCode?: number };
      if (parsed.versionName && parsed.versionName !== '0.0.0') {
        return {
          versionName: normalizeVersion(parsed.versionName),
          versionCode: Number(parsed.versionCode ?? 0),
        };
      }
    }
  } catch {
    // 非原生环境或旧宿主回退至前端构建版本
  }
  return { versionName: normalizeVersion(fallbackName), versionCode: 0 };
}

export function channelDisplayName(channel: UpdateChannel): string {
  if (channel === 'cn-mirror') return '国内加速';
  if (channel === 'github') return 'GitHub 直连';
  return '自动';
}

export function channelDescription(channel: UpdateChannel): string {
  if (channel === 'cn-mirror') {
    return '优先通过国内开源加速镜像拉取版本清单与安装包，适合无代理网络环境。';
  }
  if (channel === 'github') {
    return '直接连接 GitHub 官方接口与 Release 下载地址，适合海外或代理网络环境。';
  }
  return '优先 GitHub 直连，超时或不可达时自动回退国内加速镜像。';
}

export function buildDownloadCandidates(
  directUrl: string,
  channel: UpdateChannel,
): DownloadCandidate[] {
  const clean = directUrl.trim();
  if (!clean) return [];
  const mirrors: DownloadCandidate[] = CN_MIRROR_PREFIXES.map((prefix, idx) => ({
    url: `${prefix}${clean}`,
    label: `国内加速镜像 ${idx + 1}`,
  }));
  const direct: DownloadCandidate = { url: clean, label: 'GitHub 直连' };

  if (channel === 'github') return [direct];
  if (channel === 'cn-mirror') return [...mirrors, direct];
  return [direct, ...mirrors];
}

function extractSha256Hex(raw: string): string {
  const m = /[0-9a-fA-F]{64}/.exec(raw || '');
  return m ? m[0].toLowerCase() : '';
}

function parseManifestObject(
  obj: unknown,
  checkedChannelLabel: string,
): ReleaseUpdateInfo | null {
  if (!obj || typeof obj !== 'object') return null;
  const m = obj as Record<string, unknown>;
  const version = normalizeVersion(String(m.version || m.tag || ''));
  const downloadUrl = String(m.downloadUrl || '').trim();
  if (!version || !downloadUrl) return null;

  const tag = String(m.tag || `v${version}`).trim();
  return {
    version,
    versionCode: Number(m.versionCode || 0) || undefined,
    tag,
    publishedAt: String(m.publishedAt || ''),
    apkName: String(m.apkName || 'wahaw-android.apk'),
    apkSize: Number(m.apkSize || 0),
    sha256: extractSha256Hex(String(m.sha256 || '')),
    downloadUrl,
    releaseUrl: String(m.releaseUrl || `${GITHUB_RELEASES_URL}/tag/${tag}`),
    notes: String(m.notes || '').trim(),
    checkedChannelLabel,
  };
}

async function fetchFromGithubApi(
  fetchImpl?: typeof fetch,
): Promise<ReleaseUpdateInfo | null> {
  const res = await platformHttpJson({
    url: GITHUB_LATEST_API_URL,
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
    },
    timeoutMs: 8_000,
    fetchImpl,
  });
  if (!res.ok || !res.data || typeof res.data !== 'object') return null;

  const rel = res.data as {
    tag_name?: string;
    published_at?: string;
    html_url?: string;
    body?: string;
    assets?: Array<{
      name?: string;
      size?: number;
      browser_download_url?: string;
    }>;
  };
  const tag = (rel.tag_name ?? '').trim();
  const version = normalizeVersion(tag);
  if (!version) return null;

  const assets = Array.isArray(rel.assets) ? rel.assets : [];
  const apkAsset =
    assets.find((a) => (a.name ?? '').toLowerCase() === 'wahaw-android.apk') ??
    assets.find((a) => (a.name ?? '').toLowerCase().endsWith('.apk'));
  const manifestAsset = assets.find(
    (a) => (a.name ?? '').toLowerCase() === 'wahaw-update.json',
  );
  const shaAsset = assets.find((a) => (a.name ?? '').toLowerCase().endsWith('.sha256'));

  let sha256 = '';
  let manifestNotes = '';

  if (manifestAsset?.browser_download_url) {
    try {
      const mRes = await platformHttpJson({
        url: manifestAsset.browser_download_url,
        method: 'GET',
        timeoutMs: 6_000,
        fetchImpl,
      });
      if (mRes.ok && mRes.data && typeof mRes.data === 'object') {
        const md = mRes.data as { sha256?: string; notes?: string };
        sha256 = extractSha256Hex(String(md.sha256 ?? ''));
        manifestNotes = String(md.notes ?? '').trim();
      }
    } catch {
      // 忽略清单辅助读取失败，继续尝试 .sha256 文件
    }
  }

  if (!sha256 && shaAsset?.browser_download_url) {
    try {
      const sRes = await platformHttpText(shaAsset.browser_download_url, 6_000, fetchImpl);
      if (sRes.ok) {
        sha256 = extractSha256Hex(sRes.text);
      }
    } catch {
      // ignore
    }
  }

  const downloadUrl =
    apkAsset?.browser_download_url ??
    `${GITHUB_REPO_URL}/releases/download/${tag}/wahaw-android.apk`;
  const notes =
    (rel.body ?? '').trim() ||
    manifestNotes ||
    '直接覆盖安装即可，本地饮食记录、体重、围度与 API Key 都会完整保留。';

  return {
    version,
    tag,
    publishedAt: rel.published_at ?? '',
    apkName: apkAsset?.name ?? 'wahaw-android.apk',
    apkSize: Number(apkAsset?.size ?? 0),
    sha256,
    downloadUrl,
    releaseUrl: rel.html_url ?? `${GITHUB_RELEASES_URL}/tag/${tag}`,
    notes,
    checkedChannelLabel: 'GitHub 直连',
  };
}

async function fetchManifestViaUrl(
  url: string,
  channelLabel: string,
  fetchImpl?: typeof fetch,
): Promise<ReleaseUpdateInfo | null> {
  try {
    const res = await platformHttpJson({
      url,
      method: 'GET',
      timeoutMs: 8_000,
      fetchImpl,
    });
    if (!res.ok) return null;
    return parseManifestObject(res.data, channelLabel);
  } catch {
    return null;
  }
}

/**
 * 检查 GitHub 最新正式版本（支持自动回退国内加速镜像）
 */
export async function checkForAppUpdate(opts: {
  currentVersion?: string;
  channel?: UpdateChannel;
  fetchImpl?: typeof fetch;
} = {}): Promise<UpdateCheckResult> {
  const currentVersion = normalizeVersion(
    opts.currentVersion ?? getInstalledAppVersion().versionName,
  );
  const channel: UpdateChannel = opts.channel ?? 'auto';
  const checkedAt = Date.now();

  const tryDirectGithub = async (): Promise<ReleaseUpdateInfo | null> => {
    const fromApi = await fetchFromGithubApi(opts.fetchImpl).catch(() => null);
    if (fromApi) return fromApi;
    return fetchManifestViaUrl(GITHUB_LATEST_MANIFEST_URL, 'GitHub 直连', opts.fetchImpl);
  };

  const tryCnMirrors = async (): Promise<ReleaseUpdateInfo | null> => {
    for (let i = 0; i < CN_MIRROR_PREFIXES.length; i++) {
      const url = `${CN_MIRROR_PREFIXES[i]}${GITHUB_LATEST_MANIFEST_URL}`;
      const info = await fetchManifestViaUrl(url, `国内加速镜像 ${i + 1}`, opts.fetchImpl);
      if (info) return info;
    }
    return null;
  };

  let latest: ReleaseUpdateInfo | null = null;
  if (channel === 'github') {
    latest = await tryDirectGithub();
  } else if (channel === 'cn-mirror') {
    latest = (await tryCnMirrors()) ?? (await tryDirectGithub());
  } else {
    latest = (await tryDirectGithub()) ?? (await tryCnMirrors());
  }

  if (!latest) {
    return {
      status: 'error',
      currentVersion,
      error: '暂时无法连接更新通道，请切换下方下载通道后重试，或点击「浏览器打开」查看。',
      checkedAt,
    };
  }

  const hasNewer = compareSemver(latest.version, currentVersion) > 0;
  return {
    status: hasNewer ? 'update-available' : 'up-to-date',
    currentVersion,
    latest,
    checkedAt,
  };
}
