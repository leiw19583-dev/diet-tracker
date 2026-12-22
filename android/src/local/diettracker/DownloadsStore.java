package local.diettracker;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;

import java.io.OutputStream;

/**
 * Android 10 及以上的保存方式：写进系统的「下载」文件夹，不需要任何权限。
 *
 * 单独放一个类：这个类用到的 MediaStore.Downloads 在旧系统上不存在，
 * 放进 Bridge 里的话，旧系统加载 Bridge 时可能要处理一个找不到的类；
 * 单独放的话，旧系统根本不会加载它。
 */
final class DownloadsStore {
    private static final String MIME = "application/json";

    private DownloadsStore() {
    }

    /**
     * 不删除「下载」里同名的旧备份：系统会给新文件另起一个名字（加 (1)、(2)），
     * 这样即使这次写入失败，上一次导出的备份也还在。
     */
    static String save(Activity activity, String name, byte[] data) throws Exception {
        ContentResolver resolver = activity.getContentResolver();
        Uri root = MediaStore.Downloads.EXTERNAL_CONTENT_URI;

        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, MIME);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri target = resolver.insert(root, values);
        if (target == null) {
            throw new Exception("无法在「下载」里新建文件");
        }

        OutputStream out = null;
        try {
            out = resolver.openOutputStream(target);
            if (out == null) {
                throw new Exception("无法打开要写入的文件");
            }
            out.write(data);
            out.flush();
        } catch (Exception e) {
            // 只清掉这次写了一半的文件，不碰别的
            resolver.delete(target, null, null);
            throw e;
        } finally {
            if (out != null) {
                try {
                    out.close();
                } catch (Exception ignored) {
                    // 已写入的内容不受影响
                }
            }
        }

        // 写完了才让别的应用看到。这一步没成功的话文件一直不可见，不能告诉用户「已保存」
        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        if (resolver.update(target, done, null, null) == 0) {
            throw new Exception("文件写入没有完成");
        }

        // 系统可能给文件改了名，按实际存下的名字告诉用户
        return "备份已保存到手机的「下载」文件夹：" + displayName(resolver, target, name);
    }

    private static String displayName(ContentResolver resolver, Uri target, String fallback) {
        Cursor cursor = null;
        try {
            cursor = resolver.query(target, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                String actual = cursor.getString(0);
                if (actual != null && !actual.isEmpty()) {
                    return actual;
                }
            }
        } catch (Exception ignored) {
            // 查不到就用预期的文件名
        } finally {
            if (cursor != null) {
                cursor.close();
            }
        }
        return fallback;
    }
}
