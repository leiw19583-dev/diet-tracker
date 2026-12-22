package local.diettracker;

import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/** 备份文件的文件名和文字内容。 */
final class BackupText {
    private static final String FALLBACK = "backup.json";
    private static final int MAX_NAME = 80;
    /** 路径分隔符和系统不允许出现在文件名里的字符 */
    private static final Pattern UNSAFE = Pattern.compile("[\\\\/:*?\"<>|\\x00-\\x1F]");
    /** 用记事本「另存为」选 ANSI 时，中文 Windows 存的就是 GBK */
    private static final Charset GBK = Charset.forName("GBK");

    private BackupText() {
    }

    /** 文件名清理：去掉路径分隔符和系统不允许的字符，去掉首尾的点和空白，过长时截短。 */
    static String cleanName(String name) {
        if (name == null) {
            return FALLBACK;
        }
        String s = UNSAFE.matcher(name).replaceAll("_").trim();
        int start = 0;
        while (start < s.length() && s.charAt(start) == '.') {
            start++;
        }
        int end = s.length();
        while (end > start && s.charAt(end - 1) == '.') {
            end--;
        }
        s = s.substring(start, end);
        if (s.isEmpty()) {
            return FALLBACK;
        }
        if (s.length() > MAX_NAME) {
            int cut = MAX_NAME;
            // 不能把一个字（emoji 占两个字符）从中间截开
            while (cut > 1 && Character.isSurrogate(s.charAt(cut - 1))
                    && !Character.isSurrogatePair(s.charAt(cut - 2), s.charAt(cut - 1))) {
                cut--;
            }
            s = s.substring(0, cut);
        }
        return s;
    }

    /**
     * 把备份文件的内容读成文字。
     * 先按文件开头的标记判断 UTF-16；没有标记时先按 UTF-8 严格解码，读不通再按 GBK 试；
     * 都读不通就把读不懂的字节换成替换字符，不抛异常。
     */
    static String decode(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            return "";
        }
        int b0 = bytes[0] & 0xFF;
        int b1 = bytes.length > 1 ? bytes[1] & 0xFF : 0;
        if (bytes.length >= 3 && b0 == 0xEF && b1 == 0xBB && (bytes[2] & 0xFF) == 0xBF) {
            return decodeStrict(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8, StandardCharsets.UTF_8);
        }
        if (bytes.length >= 2 && b0 == 0xFF && b1 == 0xFE) {
            return decodeStrict(bytes, 2, bytes.length - 2, StandardCharsets.UTF_16LE, StandardCharsets.UTF_8);
        }
        if (bytes.length >= 2 && b0 == 0xFE && b1 == 0xFF) {
            return decodeStrict(bytes, 2, bytes.length - 2, StandardCharsets.UTF_16BE, StandardCharsets.UTF_8);
        }
        return decodeStrict(bytes, 0, bytes.length, StandardCharsets.UTF_8, GBK);
    }

    private static String decodeStrict(byte[] bytes, int offset, int length, Charset first, Charset second) {
        String text = tryDecode(bytes, offset, length, first);
        if (text != null) {
            return text;
        }
        text = tryDecode(bytes, offset, length, second);
        if (text != null) {
            return text;
        }
        CharsetDecoder lenient = StandardCharsets.UTF_8.newDecoder();
        lenient.onMalformedInput(CodingErrorAction.REPLACE);
        lenient.onUnmappableCharacter(CodingErrorAction.REPLACE);
        try {
            return lenient.decode(ByteBuffer.wrap(bytes, offset, length)).toString();
        } catch (CharacterCodingException e) {
            return "";
        }
    }

    /** 严格解码：有一个字节读不懂就返回 null。 */
    private static String tryDecode(byte[] bytes, int offset, int length, Charset charset) {
        CharsetDecoder decoder = charset.newDecoder();
        decoder.onMalformedInput(CodingErrorAction.REPORT);
        decoder.onUnmappableCharacter(CodingErrorAction.REPORT);
        try {
            CharBuffer out = decoder.decode(ByteBuffer.wrap(bytes, offset, length));
            return out.toString();
        } catch (CharacterCodingException e) {
            return null;
        }
    }
}
