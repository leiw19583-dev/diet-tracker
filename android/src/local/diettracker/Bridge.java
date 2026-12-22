package local.diettracker;

import android.os.Build;
import android.os.Environment;
import android.webkit.JavascriptInterface;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;

/** 网页调 App 的入口。只做两件事：把备份写进手机、打开文件选择器。 */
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
