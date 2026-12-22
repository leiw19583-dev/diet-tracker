package local.diettracker;

import android.os.Build;
import android.os.Environment;
import android.webkit.JavascriptInterface;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;

/** 网页调 App 的入口：写备份、选文件、代发联网搜索的请求、存照片记录。 */
public class Bridge {
    static final Charset UTF8 = Charset.forName("UTF-8");

    private final MainActivity activity;

    Bridge(MainActivity activity) {
        this.activity = activity;
    }

    /**
     * 把一个文本文件写进手机。网页调用时在后台线程上，不占用界面线程。
     * 返回 true 只表示 App 收下了；保存结果随后通过 DietBridge.onSaved 告诉网页。
     */
    @JavascriptInterface
    public boolean saveFile(String name, String text) {
        if (name == null || text == null) {
            return false;
        }
        if (text.length() > MainActivity.MAX_BYTES) {
            // 告诉网页真实原因，否则界面只会一直提示「请重试」
            activity.notifySaved(false, "备份太大，无法保存");
            return false;
        }
        String safeName = BackupText.cleanName(name);
        try {
            byte[] data = text.getBytes(UTF8);
            String where;
            if (Build.VERSION.SDK_INT >= 29) {
                where = DownloadsStore.save(activity, safeName, data);
            } else {
                where = saveToAppFolder(safeName, data);
            }
            activity.notifySaved(true, where);
            return true;
        } catch (Exception e) {
            String reason = e.getMessage() == null ? "未知错误" : e.getMessage();
            activity.notifySaved(false, "保存失败：" + reason);
            return false;
        }
    }

    /** 打开系统文件选择器。必须在界面线程上调用。 */
    @JavascriptInterface
    public void pickFile() {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                activity.openPicker();
            }
        });
    }

    // ---------- 联网搜索 ----------

    /**
     * 联网取一段文本（Open Food Facts 的搜索服务）。只允许搜索服务的地址。
     * 在后台线程上取，结果通过 DietBridge.onOnline 告诉网页；网页本身仍然加载不了任何外部地址。
     */
    @JavascriptInterface
    public void onlineGet(final String url, final String id) {
        if (id == null || id.length() == 0 || id.length() > 20) {
            return;
        }
        if (!Online.allowed(url)) {
            activity.notifyOnline(id, false, "这个地址不能访问");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                fetch(url, id);
            }
        }).start();
    }

    private void fetch(String url, String id) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent", Online.USER_AGENT);
            conn.setRequestProperty("Accept", "application/json");
            conn.setUseCaches(false);
            int code = conn.getResponseCode();
            if (code != 200) {
                activity.notifyOnline(id, false, "服务器返回 " + code);
                return;
            }
            InputStream in = conn.getInputStream();
            String text;
            try {
                text = Online.readLimited(in, Online.MAX_BYTES);
            } finally {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // 关闭失败不影响已经读到的内容
                }
            }
            if (text == null) {
                activity.notifyOnline(id, false, "返回的内容太大");
                return;
            }
            activity.notifyOnline(id, true, text);
        } catch (Exception e) {
            activity.notifyOnline(id, false, "网络不通");
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    // ---------- 照片记录（存在应用私有目录，不要任何权限） ----------

    private File photoDir() {
        File dir = new File(activity.getFilesDir(), "photos");
        if (!dir.exists() && !dir.mkdirs()) {
            return null;
        }
        return dir;
    }

    /** 存一张照片：dataUrl 是 data:image/jpeg;base64,... 的形式。 */
    @JavascriptInterface
    public boolean savePhoto(String id, String dataUrl) {
        if (!Photos.validId(id) || !Photos.validData(dataUrl)) {
            return false;
        }
        try {
            File dir = photoDir();
            if (dir == null) {
                return false;
            }
            File tmp = new File(dir, ".tmp-" + id);
            File target = new File(dir, Photos.fileName(id));
            OutputStream out = new FileOutputStream(tmp);
            try {
                out.write(dataUrl.getBytes(UTF8));
                out.flush();
            } finally {
                try {
                    out.close();
                } catch (Exception ignored) {
                    // 已写入的内容不受影响
                }
            }
            if (!tmp.renameTo(target)) {
                tmp.delete();
                return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** 读一张照片，找不到返回空串 */
    @JavascriptInterface
    public String loadPhoto(String id) {
        if (!Photos.validId(id)) {
            return "";
        }
        try {
            File dir = photoDir();
            if (dir == null) {
                return "";
            }
            File f = new File(dir, Photos.fileName(id));
            if (!f.exists() || f.length() <= 0 || f.length() > Photos.MAX_DATA_URL) {
                return "";
            }
            byte[] data = new byte[(int) f.length()];
            InputStream in = new FileInputStream(f);
            try {
                int off = 0;
                while (off < data.length) {
                    int n = in.read(data, off, data.length - off);
                    if (n < 0) {
                        break;
                    }
                    off += n;
                }
                if (off != data.length) {
                    return "";
                }
            } finally {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // 已经读完
                }
            }
            return new String(data, UTF8);
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public boolean deletePhoto(String id) {
        if (!Photos.validId(id)) {
            return false;
        }
        try {
            File dir = photoDir();
            if (dir == null) {
                return false;
            }
            File f = new File(dir, Photos.fileName(id));
            return f.exists() && f.delete();
        } catch (Exception e) {
            return false;
        }
    }

    /** 列出存着的照片编号（JSON 数组的字符串） */
    @JavascriptInterface
    public String listPhotos() {
        List<String> ids = new ArrayList<String>();
        try {
            File dir = photoDir();
            File[] files = dir == null ? null : dir.listFiles();
            if (files != null) {
                for (int i = 0; i < files.length; i++) {
                    String name = files[i].getName();
                    if (name.startsWith(".") || !name.endsWith(".jpg")) {
                        continue;
                    }
                    String id = name.substring(0, name.length() - 4);
                    if (Photos.validId(id)) {
                        ids.add(id);
                    }
                }
            }
        } catch (Exception ignored) {
            // 读不了目录就当作没有照片
        }
        return Photos.jsonList(ids);
    }

    /** Android 9 及以下：写进应用自己的文件夹，同样不需要权限。不覆盖同名的旧备份。 */
    private String saveToAppFolder(String name, byte[] data) throws Exception {
        File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
        boolean shared = dir != null;
        if (!shared) {
            dir = activity.getFilesDir();
        }
        if (!dir.exists() && !dir.mkdirs()) {
            throw new Exception("无法新建文件夹");
        }
        File target = uniqueFile(dir, name);
        // 先写成临时文件，写完再改成正式名字：中途失败不会留下半截的备份
        File tmp = new File(dir, ".tmp-" + System.currentTimeMillis());
        try {
            OutputStream out = new FileOutputStream(tmp);
            try {
                out.write(data);
                out.flush();
            } finally {
                try {
                    out.close();
                } catch (Exception ignored) {
                    // 已写入的内容不受影响
                }
            }
            if (!tmp.renameTo(target)) {
                throw new Exception("无法给文件改名");
            }
        } catch (Exception e) {
            tmp.delete();
            throw e;
        }
        if (shared) {
            return "备份已保存到「文件」/Android/data/local.diettracker/files/Documents/" + target.getName();
        }
        return "手机存储现在不可用，备份已保存到应用内部：" + target.getName();
    }

    /** 同名文件已存在时换一个名字：备份.json → 备份 (1).json。 */
    private static File uniqueFile(File dir, String name) {
        File target = new File(dir, name);
        if (!target.exists()) {
            return target;
        }
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot) : "";
        for (int i = 1; i <= 999; i++) {
            File candidate = new File(dir, base + " (" + i + ")" + ext);
            if (!candidate.exists()) {
                return candidate;
            }
        }
        return new File(dir, base + "-" + System.currentTimeMillis() + ext);
    }
}
