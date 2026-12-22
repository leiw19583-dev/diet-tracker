package local.diettracker;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.List;

/** 外壳页面：显示打包在 assets 里的网页，并处理返回键、文件选择、网页回调。 */
public class MainActivity extends Activity {
    static final String PAGE = "file:///android_asset/index.html";
    private static final String ASSET_ROOT = "file:///android_asset/";
    private static final int PICK_FILE = 1;
    /** 导入文件的大小上限，和网页里的上限一致 */
    static final long MAX_BYTES = 5 * 1024 * 1024;
    /** 网页用到的布局能力。缺任何一样，界面会明显错乱，这时给出说明而不是错乱的页面 */
    private static final String KERNEL_CHECK =
            "(function(){try{return !!(window.CSS&&CSS.supports&&CSS.supports('display','grid')"
                    + "&&CSS.supports('inset','0px')&&CSS.supports('overflow-wrap','anywhere'))}catch(e){return false}})()";

    private WebView web;
    private final PendingScripts pending = new PendingScripts();
    private volatile boolean reading;
    private boolean kernelChecked;
    private boolean tooOld;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(0xFFE7E1FA);
        setContentView(web);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        // 系统开了深色模式时，不要把浅色的页面自动反色。
        // Android 10–12 用 setForceDark，13 及以上用 setAlgorithmicDarkeningAllowed。
        if (Build.VERSION.SDK_INT >= 33) {
            settings.setAlgorithmicDarkeningAllowed(false);
        } else if (Build.VERSION.SDK_INT >= 29) {
            settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isAllowed(request.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (isAllowed(request.getUrl())) {
                    return null; // 交给 WebView 自己加载
                }
                // 任何对外的请求都拦掉，应用不联网
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                // 页面开始重新加载：之前排队的消息作废，之后的重新排队
                pending.reset();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                List<String> queued = pending.pageLoaded();
                for (int i = 0; i < queued.size(); i++) {
                    evaluate(queued.get(i));
                }
                if (!kernelChecked && PAGE.equals(url)) {
                    kernelChecked = true;
                    view.evaluateJavascript(KERNEL_CHECK, new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            if ("false".equals(value)) {
                                showTooOld();
                            }
                        }
                    });
                }
            }
        });

        web.addJavascriptInterface(new Bridge(this), "DietApp");
        web.loadUrl(PAGE);
    }

    /** 只放行安装包里的网页，以及页面内部用到的 data: / blob: / about: 地址。 */
    private static boolean isAllowed(Uri url) {
        if (url == null) {
            return false;
        }
        String s = url.toString();
        if (s.startsWith(ASSET_ROOT)) {
            // 安装包里的网页不会带 ..，带了就拒绝
            return s.indexOf("..") < 0;
        }
        String scheme = url.getScheme();
        return "data".equals(scheme) || "blob".equals(scheme) || "about".equals(scheme);
    }

    /** 在界面线程上让网页执行一段脚本。 */
    private void evaluate(String script) {
        if (web == null) {
            return;
        }
        try {
            web.evaluateJavascript(script, null);
        } catch (Exception ignored) {
            // 页面已关闭时无处可报，忽略
        }
    }

    /** 发一条消息给网页。网页还没加载完就先排队，加载完再按顺序发出去。 */
    private void send(final String script) {
        if (tooOld) {
            return;
        }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (pending.submit(script)) {
                    evaluate(script);
                }
            }
        });
    }

    /** 浏览器内核太旧，页面布局会错乱：换成一段说明文字。 */
    private void showTooOld() {
        TextView text = new TextView(this);
        text.setText("这个手机的浏览器内核版本太旧，无法正常显示。\n\n"
                + "请在应用商店里更新「Android System WebView」或系统浏览器，然后再打开这个应用。");
        text.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        text.setTextColor(0xFF1E2A44);
        text.setGravity(Gravity.CENTER);
        text.setPadding(48, 48, 48, 48);
        text.setBackgroundColor(0xFFE7E1FA);
        // 不把 web 置空：它要在 onDestroy 里正常销毁
        tooOld = true;
        setContentView(text);
    }

    /** 返回键：网页有开着的抽屉就关一层，没有才退出。 */
    @Override
    public void onBackPressed() {
        if (tooOld || web == null || !pending.isReady()) {
            finish();
            return;
        }
        try {
            web.evaluateJavascript(Js.backCheck(), new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (!"true".equals(value)) {
                        finish();
                    }
                }
            });
        } catch (Exception e) {
            finish();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ---------- 导入备份：系统文件选择器 ----------

    void openPicker() {
        if (reading) {
            return; // 上一次选的文件还在读
        }
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        try {
            startActivityForResult(intent, PICK_FILE);
        } catch (Exception e) {
            notifyFileError("这台手机没有可用的文件选择器");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_FILE) {
            return;
        }
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            return; // 用户取消，不提示
        }
        reading = true;
        notifyReading();
        final Uri uri = data.getData();
        new Thread(new Runnable() {
            @Override
            public void run() {
                readPicked(uri);
            }
        }).start();
    }

    private void readPicked(Uri uri) {
        InputStream in = null;
        try {
            in = getContentResolver().openInputStream(uri);
            if (in == null) {
                throw new Exception("open failed");
            }
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            long total = 0;
            int n;
            while ((n = in.read(chunk)) != -1) {
                total += n;
                if (total > MAX_BYTES) {
                    notifyFileError("这个文件太大了，不像是备份文件");
                    return;
                }
                buffer.write(chunk, 0, n);
            }
            notifyFile(BackupText.decode(buffer.toByteArray()));
        } catch (Exception e) {
            notifyFileError("无法读取这个文件");
        } finally {
            reading = false;
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // 关闭失败不影响已读到的内容
                }
            }
        }
    }

    // ---------- 告诉网页 ----------

    void notifySaved(boolean ok, String message) {
        send(Js.callback("onSaved", Boolean.valueOf(ok), message == null ? "" : message));
    }

    void notifyFile(String text) {
        send(Js.callback("onFile", text == null ? "" : text));
    }

    void notifyFileError(String message) {
        send(Js.callback("onFileError", message == null ? "" : message));
    }

    void notifyReading() {
        send(Js.callback("onReading"));
    }
}
