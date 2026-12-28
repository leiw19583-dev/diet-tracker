import { describe, expect, it, vi } from 'vitest';
import {
  buildDownloadCandidates,
  checkForAppUpdate,
  compareSemver,
  formatBytesMB,
} from '../update/appUpdater';

describe('应用内检查更新引擎（多通道回退 + SHA-256 清单）', () => {
  it('能正确比较语义化版本号与格式化安装包体积', () => {
    expect(compareSemver('v2.2.1', '2.2.0')).toBeGreaterThan(0);
    expect(compareSemver('2.10.0', '2.2.9')).toBeGreaterThan(0);
    expect(compareSemver('v2.2.0', '2.2.0')).toBe(0);
    expect(compareSemver('2.2.0', '2.2.0-beta.1')).toBeGreaterThan(0);
    expect(compareSemver('2.1.0', '2.2.0')).toBeLessThan(0);
    expect(formatBytesMB(7_549_747)).toBe('7.2 MB');
  });

  it('按所选下载通道生成正确优先顺序的下载候选列表', () => {
    const url = 'https://github.com/leiw19583-dev/wahaw/releases/download/v2.2.0/wahaw-android.apk';

    const autoList = buildDownloadCandidates(url, 'auto');
    expect(autoList[0].label).toBe('GitHub 直连');
    expect(autoList[1].label).toContain('国内加速镜像');

    const cnList = buildDownloadCandidates(url, 'cn-mirror');
    expect(cnList[0].label).toContain('国内加速镜像');
    expect(cnList[cnList.length - 1].label).toBe('GitHub 直连');

    const ghList = buildDownloadCandidates(url, 'github');
    expect(ghList).toHaveLength(1);
    expect(ghList[0].url).toBe(url);
  });

  it('GitHub 直连成功时自动解析新版本与 SHA-256 校验值', async () => {
    const sha = 'a'.repeat(64);
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            tag_name: 'v2.3.0',
            published_at: '2026-12-29T00:00:00Z',
            html_url: 'https://github.com/leiw19583-dev/wahaw/releases/tag/v2.3.0',
            body: '新增应用内一键更新与 SHA-256 完整性校验',
            assets: [
              {
                name: 'wahaw-android.apk',
                size: 7_550_000,
                browser_download_url:
                  'https://github.com/leiw19583-dev/wahaw/releases/download/v2.3.0/wahaw-android.apk',
              },
              {
                name: 'wahaw-android.apk.sha256',
                size: 86,
                browser_download_url:
                  'https://github.com/leiw19583-dev/wahaw/releases/download/v2.3.0/wahaw-android.apk.sha256',
              },
            ],
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => `${sha}  wahaw-android.apk\n`,
      });

    const res = await checkForAppUpdate({
      currentVersion: '2.2.0',
      channel: 'auto',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.status).toBe('update-available');
    expect(res.latest?.tag).toBe('v2.3.0');
    expect(res.latest?.sha256).toBe(sha);
    expect(res.latest?.checkedChannelLabel).toBe('GitHub 直连');
  });

  it('自动模式下 GitHub 直连失败时自动回退国内加速镜像拉取清单', async () => {
    const sha = 'b'.repeat(64);
    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            version: '2.2.1',
            tag: 'v2.2.1',
            apkSize: 7_400_000,
            sha256: sha,
            downloadUrl:
              'https://github.com/leiw19583-dev/wahaw/releases/download/v2.2.1/wahaw-android.apk',
            releaseUrl: 'https://github.com/leiw19583-dev/wahaw/releases/tag/v2.2.1',
            notes: '镜像通道测试更新说明',
          }),
      });

    const res = await checkForAppUpdate({
      currentVersion: '2.2.0',
      channel: 'auto',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.status).toBe('update-available');
    expect(res.latest?.version).toBe('2.2.1');
    expect(res.latest?.sha256).toBe(sha);
    expect(res.latest?.checkedChannelLabel).toContain('国内加速镜像');
  });
});
