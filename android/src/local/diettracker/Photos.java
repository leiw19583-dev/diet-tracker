package local.diettracker;

import java.util.List;

/**
 * 照片记录的纯逻辑：编号和文件名、数据的形状。不依赖安卓，能在电脑上用 JDK 8 直接测。
 *
 * 照片只作记录用，存在应用私有目录里；编号由网页生成（p + 小写字母数字），
 * 这里再核对一遍，防止拼出奇怪的路径。
 */
final class Photos {
    /** data:image/jpeg;base64, 开头的压缩照片 */
    static final String DATA_PREFIX = "data:image/jpeg;base64,";
    /** 一张照片的数据上限（压缩后约 300 KB，base64 后约 400 KB） */
    static final int MAX_DATA_URL = 600 * 1024;

    private Photos() {
    }

    /** 编号只能是小写字母和数字，1 到 40 个字符 */
    static boolean validId(String id) {
        if (id == null || id.isEmpty() || id.length() > 40) {
            return false;
        }
        for (int i = 0; i < id.length(); i++) {
            char c = id.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');
            if (!ok) {
                return false;
            }
        }
        return true;
    }

    /** 照片在私有目录里的文件名 */
    static String fileName(String id) {
        return id + ".jpg";
    }

    /** 是不是一张能用的小 JPEG（data 地址） */
    static boolean validData(String dataUrl) {
        if (dataUrl == null || dataUrl.length() > MAX_DATA_URL || !dataUrl.startsWith(DATA_PREFIX)) {
            return false;
        }
        for (int i = DATA_PREFIX.length(); i < dataUrl.length(); i++) {
            char c = dataUrl.charAt(i);
            boolean ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
                    || c == '+' || c == '/' || c == '=';
            if (!ok) {
                return false;
            }
        }
        return dataUrl.length() > DATA_PREFIX.length();
    }

    /** 把编号列表拼成 JSON 数组（编号只含小写字母数字，不需要再转义） */
    static String jsonList(List<String> ids) {
        StringBuilder b = new StringBuilder("[");
        if (ids != null) {
            for (int i = 0; i < ids.size(); i++) {
                if (i > 0) {
                    b.append(',');
                }
                b.append('"').append(ids.get(i)).append('"');
            }
        }
        return b.append(']').toString();
    }
}
