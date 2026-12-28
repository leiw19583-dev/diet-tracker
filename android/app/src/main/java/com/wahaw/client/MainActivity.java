package com.wahaw.client;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean lastImeVisible = false;
    private int lastImeBottom = -1;
    private ApkUpdater apkUpdater;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        apkUpdater = new ApkUpdater(this, () -> (getBridge() != null) ? getBridge().getWebView() : null);

        // Android 15 (API 35) 强制全面屏 Edge-to-Edge：
        // 通过 WindowInsets 监听同时处理状态栏/挖孔/手势条与软键盘 IME，
        // 软键盘弹出时自动收缩 WebView 可视高度并通知前端将输入框滚动至上方可见区
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#FAF7FC"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                boolean imeVisible =
                        windowInsets.isVisible(WindowInsetsCompat.Type.ime()) && ime.bottom > bars.bottom;
                int bottom = Math.max(bars.bottom, ime.bottom);
                view.setPadding(bars.left, bars.top, bars.right, bottom);
                notifyWebImeState(imeVisible, imeVisible ? ime.bottom : 0);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        applySystemBarColors("#FAF7FC", "#FAF7FC", true);

        // 禁用系统强制反色，并暴露主题状态栏同步接口
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            if (Build.VERSION.SDK_INT >= 33) {
                settings.setAlgorithmicDarkeningAllowed(false);
            } else if (Build.VERSION.SDK_INT >= 29) {
                settings.setForceDark(WebSettings.FORCE_DARK_OFF);
            }

            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setSystemTheme(String bgHex, String navHex, boolean isLightBars) {
                    runOnUiThread(() -> applySystemBarColors(bgHex, navHex, isLightBars));
                }

                @JavascriptInterface
                public String getAppVersion() {
                    return apkUpdater != null ? apkUpdater.getInstalledVersionJson() : "{}";
                }

                @JavascriptInterface
                public void startApkUpdate(String candidatesJson, String expectedSha256, long expectedSize) {
                    if (apkUpdater != null) {
                        apkUpdater.startDownloadAndInstall(candidatesJson, expectedSha256, expectedSize);
                    }
                }

                @JavascriptInterface
                public void cancelApkUpdate() {
                    if (apkUpdater != null) {
                        apkUpdater.cancelUpdate();
                    }
                }

                @JavascriptInterface
                public void retryPendingInstall() {
                    if (apkUpdater != null) {
                        apkUpdater.retryPendingInstall();
                    }
                }

                @JavascriptInterface
                public void openExternalUrl(String url) {
                    if (apkUpdater != null) {
                        apkUpdater.openExternalUrl(url);
                    }
                }
            }, "WahawNative");
        }

        // 拦截全面屏边缘返回手势与物理返回键：
        // 优先交给前端关闭伴侣副屏 / 拍照弹窗 / 返回今日主界面，绝不在副屏触发返回时直接退出到桌面
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = (getBridge() != null) ? getBridge().getWebView() : null;
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                        "(function(){ try { return window.__wahawHandleBack ? !!window.__wahawHandleBack() : false; } catch(e){ return false; } })()",
                        result -> {
                            if (!"true".equals(result)) {
                                moveTaskToBack(true);
                            }
                        }
                );
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        if (apkUpdater != null) {
            apkUpdater.onHostResume();
        }
    }

    private void applySystemBarColors(String bgHex, String navHex, boolean isLightBars) {
        try {
            int bg = Color.parseColor(bgHex);
            int nav = Color.parseColor(navHex);
            View contentView = findViewById(android.R.id.content);
            if (contentView != null) {
                contentView.setBackgroundColor(bg);
            }
            getWindow().setStatusBarColor(bg);
            getWindow().setNavigationBarColor(nav);
            WindowInsetsControllerCompat insetsController =
                    WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (insetsController != null) {
                insetsController.setAppearanceLightStatusBars(isLightBars);
                insetsController.setAppearanceLightNavigationBars(isLightBars);
            }
        } catch (Exception ignored) {
        }
    }

    private void notifyWebImeState(boolean visible, int imeBottomPx) {
        if (visible == lastImeVisible && imeBottomPx == lastImeBottom) {
            return;
        }
        lastImeVisible = visible;
        lastImeBottom = imeBottomPx;
        WebView webView = (getBridge() != null) ? getBridge().getWebView() : null;
        if (webView == null) {
            return;
        }
        final String js = "window.__wahawSetIme && window.__wahawSetIme("
                + (visible ? "true" : "false") + "," + imeBottomPx + ")";
        webView.post(() -> {
            try {
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
            }
        });
    }
}
