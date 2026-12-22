package local.diettracker;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.Charset;

/**
 * 联网搜索用的纯逻辑：网址白名单、响应大小上限。不依赖安卓，能在电脑上用 JDK 8 直接测。
 *
 * 只放行 Open Food Facts 的搜索服务，别的地址一律不给取。
 */
final class Online {
    static final String HOST = "search.openfoodfacts.org";
    static final String PREFIX = "https://" + HOST + "/search?";
    /** 一次最多读这么多字节，超了当作没结果 */
    static final int MAX_BYTES = 256 * 1024;
    /** 服务要求带上能认出是谁的 User-Agent */
    static final String USER_AGENT = "wahaw/1.1 (Android)";

    private Online() {
    }

    /** 这个地址能不能去取：必须是搜索服务，不能带空白、控制字符或别的花样 */
    static boolean allowed(String url) {
        if (url == null || !url.startsWith(PREFIX)) {
            return false;
        }
        for (int i = 0; i < url.length(); i++) {
            char c = url.charAt(i);
            if (c <= 0x20 || c == 0x7F || c == '\\' || c == '#') {
                return false;
            }
        }
        return true;
    }

    /** 最多读 max 字节；数据超过 max 时返回 null（当作没结果，不往下读） */
    static String readLimited(InputStream in, int max) throws IOException {
        if (in == null || max <= 0) {
            return null;
        }
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) != -1) {
            if (buf.size() + n > max) {
                return null;
            }
            buf.write(chunk, 0, n);
        }
        return new String(buf.toByteArray(), Charset.forName("UTF-8"));
    }
}
