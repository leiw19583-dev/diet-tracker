package com.wahaw.client;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 原生 Android 应用内更新器：
 * 支持多通道（GitHub 直连 / 国内加速镜像）自动回退下载、流式 SHA-256 强制完整性校验、
 * Android 8–15 未知来源安装权限引导与 FileProvider 覆盖安装。
 */
public final class ApkUpdater {
    private final Activity activity;
    private final Supplier<WebView> webViewSupplier;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile File pendingInstallFile = null;

    public ApkUpdater(Activity activity, Supplier<WebView> webViewSupplier) {
        this.activity = activity;
        this.webViewSupplier = webViewSupplier;
    }

    public String getInstalledVersionJson() {
        JSONObject obj = new JSONObject();
        try {
            PackageManager pm = activity.getPackageManager();
            PackageInfo info = pm.getPackageInfo(activity.getPackageName(), 0);
            String versionName = info.versionName != null ? info.versionName : "0.0.0";
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode()
                    : info.versionCode;
            obj.put("versionName", versionName);
            obj.put("versionCode", versionCode);
        } catch (Exception e) {
            try {
                obj.put("versionName", "0.0.0");
                obj.put("versionCode", 0);
            } catch (Exception ignored) {
            }
        }
        return obj.toString();
    }

    public void openExternalUrl(String url) {
        if (url == null || url.trim().isEmpty()) return;
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(intent);
            } catch (Exception e) {
                emitEvent("error", 0, 0, 0, "", "无法打开系统浏览器：" + e.getMessage());
            }
        });
    }

    public void cancelUpdate() {
        cancelled.set(true);
    }

    public void retryPendingInstall() {
        File file = pendingInstallFile;
        if (file == null || !file.exists()) {
            emitEvent("error", 0, 0, 0, "", "暂无待安装文件，请重新下载更新包");
            return;
        }
        activity.runOnUiThread(() -> triggerSystemInstall(file));
    }

    public void onHostResume() {
        File file = pendingInstallFile;
        if (file == null || !file.exists()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && activity.getPackageManager().canRequestPackageInstalls()) {
            pendingInstallFile = null;
            triggerSystemInstall(file);
        }
    }

    public void startDownloadAndInstall(
            final String candidatesJson,
            final String expectedSha256Raw,
            final long expectedSize
    ) {
        if (!running.compareAndSet(false, true)) {
            return;
        }
        cancelled.set(false);
        pendingInstallFile = null;

        final String expectedSha256 = expectedSha256Raw == null
                ? ""
                : expectedSha256Raw.trim().toLowerCase(Locale.ROOT);

        new Thread(() -> {
            try {
                if (!expectedSha256.matches("^[0-9a-f]{64}$")) {
                    emitEvent(
                            "error",
                            0,
                            0,
                            expectedSize,
                            "",
                            "当前版本缺少官方 SHA-256 校验值，已拒绝安装以保障安全（可使用「浏览器打开」前往 GitHub Release 页手动核验）"
                    );
                    return;
                }

                JSONArray arr = new JSONArray(candidatesJson);
                if (arr.length() == 0) {
                    emitEvent("error", 0, 0, expectedSize, "", "未找到可用的下载通道");
                    return;
                }

                File updateDir = new File(activity.getCacheDir(), "updates");
                if (!updateDir.exists()) {
                    updateDir.mkdirs();
                }
                File partFile = new File(updateDir, "wahaw-update.apk.part");
                File finalFile = new File(updateDir, "wahaw-update.apk");

                String lastError = "所有下载通道均失败，请切换通道或使用浏览器下载";

                for (int i = 0; i < arr.length(); i++) {
                    if (cancelled.get()) {
                        safeDelete(partFile);
                        emitEvent("cancelled", 0, 0, expectedSize, "", "已取消下载");
                        return;
                    }

                    JSONObject item = arr.getJSONObject(i);
                    String url = item.optString("url", "").trim();
                    String label = item.optString("label", "下载通道");
                    if (url.isEmpty()) continue;

                    safeDelete(partFile);
                    emitEvent(
                            "connecting",
                            0,
                            0,
                            expectedSize,
                            label,
                            "正在连接 " + label + "…"
                    );

                    try {
                        String actualSha256 = downloadWithRedirects(url, label, partFile, expectedSize);
                        if (cancelled.get()) {
                            safeDelete(partFile);
                            emitEvent("cancelled", 0, 0, expectedSize, label, "已取消下载");
                            return;
                        }

                        emitEvent(
                                "verifying",
                                100,
                                partFile.length(),
                                partFile.length(),
                                label,
                                "正在强制校验 SHA-256 完整性…"
                        );

                        if (!expectedSha256.equals(actualSha256)) {
                            safeDelete(partFile);
                            lastError = label + " SHA-256 校验不一致（已自动丢弃并拦截）";
                            continue;
                        }

                        safeDelete(finalFile);
                        if (!partFile.renameTo(finalFile)) {
                            safeDelete(partFile);
                            lastError = "保存安装包缓存失败，请检查手机存储空间";
                            continue;
                        }

                        emitEvent(
                                "verified",
                                100,
                                finalFile.length(),
                                finalFile.length(),
                                label,
                                "SHA-256 校验通过，正在调起系统安装器…"
                        );

                        final File readyFile = finalFile;
                        activity.runOnUiThread(() -> triggerSystemInstall(readyFile));
                        return;
                    } catch (Exception e) {
                        safeDelete(partFile);
                        if (cancelled.get()) {
                            emitEvent("cancelled", 0, 0, expectedSize, label, "已取消下载");
                            return;
                        }
                        lastError = label + " 失败：" + (e.getMessage() != null ? e.getMessage() : "网络异常");
                    }
                }

                emitEvent("error", 0, 0, expectedSize, "", lastError);
            } catch (Exception e) {
                emitEvent(
                        "error",
                        0,
                        0,
                        expectedSize,
                        "",
                        "更新启动失败：" + (e.getMessage() != null ? e.getMessage() : "未知错误")
                );
            } finally {
                running.set(false);
            }
        }, "wahaw-apk-updater").start();
    }

    private String downloadWithRedirects(
            String startUrl,
            String channelLabel,
            File destFile,
            long expectedSize
    ) throws Exception {
        String currentUrl = startUrl;
        HttpURLConnection conn = null;
        try {
            for (int hops = 0; hops < 8; hops++) {
                if (cancelled.get()) throw new InterruptedException("cancelled");
                URL u = new URL(currentUrl);
                conn = (HttpURLConnection) u.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(12_000);
                conn.setReadTimeout(30_000);
                conn.setRequestProperty("User-Agent", "wahaw-updater/2.2 (Android)");
                conn.setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*");

                int code = conn.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307
                        || code == 308) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (loc == null || loc.trim().isEmpty()) {
                        throw new Exception("重定向地址为空");
                    }
                    currentUrl = new URL(u, loc).toString();
                    continue;
                }
                if (code < 200 || code >= 300) {
                    throw new Exception("HTTP " + code);
                }

                String ct = conn.getContentType();
                if (ct != null && ct.toLowerCase(Locale.ROOT).contains("text/html")) {
                    throw new Exception("镜像返回了网页而非安装包");
                }

                long contentLength = conn.getContentLengthLong();
                long totalBytes = contentLength > 0 ? contentLength : expectedSize;

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                byte[] buffer = new byte[16 * 1024];
                long downloaded = 0;
                long lastEmitAt = 0;
                boolean checkedMagic = false;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(destFile)) {
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        if (cancelled.get()) {
                            throw new InterruptedException("cancelled");
                        }
                        if (!checkedMagic) {
                            if (n < 4 || buffer[0] != 0x50 || buffer[1] != 0x4B
                                    || buffer[2] != 0x03 || buffer[3] != 0x04) {
                                throw new Exception("下载内容不是合法 APK 安装包");
                            }
                            checkedMagic = true;
                        }
                        out.write(buffer, 0, n);
                        digest.update(buffer, 0, n);
                        downloaded += n;

                        long now = System.currentTimeMillis();
                        if (now - lastEmitAt >= 160) {
                            lastEmitAt = now;
                            int pct = totalBytes > 0
                                    ? (int) Math.min(99, Math.round((downloaded * 100.0) / totalBytes))
                                    : 0;
                            emitEvent(
                                    "downloading",
                                    pct,
                                    downloaded,
                                    totalBytes,
                                    channelLabel,
                                    "正在通过 " + channelLabel + " 下载…"
                            );
                        }
                    }
                    out.flush();
                }

                if (downloaded < 100_000) {
                    throw new Exception("下载文件异常过小（" + downloaded + " B）");
                }

                return toHex(digest.digest());
            }
            throw new Exception("重定向次数过多");
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void triggerSystemInstall(File apkFile) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !activity.getPackageManager().canRequestPackageInstalls()) {
                pendingInstallFile = apkFile;
                emitEvent(
                        "need_permission",
                        100,
                        apkFile.length(),
                        apkFile.length(),
                        "",
                        "请先允许「安装未知应用」，授权后返回即可自动继续安装"
                );
                Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())
                );
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(permIntent);
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                    activity,
                    activity.getPackageName() + ".fileprovider",
                    apkFile
            );
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(installIntent);

            emitEvent(
                    "installing",
                    100,
                    apkFile.length(),
                    apkFile.length(),
                    "",
                    "已调起系统安装器，直接确认覆盖更新即可完整保留本地数据"
            );
        } catch (Exception e) {
            emitEvent(
                    "error",
                    0,
                    0,
                    0,
                    "",
                    "调起系统安装器失败：" + (e.getMessage() != null ? e.getMessage() : "未知错误")
            );
        }
    }

    private void emitEvent(
            String stage,
            int progress,
            long downloadedBytes,
            long totalBytes,
            String channelLabel,
            String message
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("stage", stage);
            obj.put("progress", progress);
            obj.put("downloadedBytes", downloadedBytes);
            obj.put("totalBytes", totalBytes);
            obj.put("channelLabel", channelLabel);
            obj.put("message", message);
            final String payload = JSONObject.quote(obj.toString());
            final WebView webView = webViewSupplier.get();
            if (webView == null) return;
            webView.post(() -> {
                try {
                    webView.evaluateJavascript(
                            "window.__wahawUpdateEvent && window.__wahawUpdateEvent(JSON.parse(" + payload + "))",
                            null
                    );
                } catch (Exception ignored) {
                }
            });
        } catch (Exception ignored) {
        }
    }

    private static void safeDelete(File file) {
        try {
            if (file != null && file.exists()) {
                file.delete();
            }
        } catch (Exception ignored) {
        }
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        }
        return sb.toString();
    }
}
