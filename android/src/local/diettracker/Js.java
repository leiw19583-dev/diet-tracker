package local.diettracker;

/**
 * 拼出要交给网页执行的脚本。
 *
 * 文字不能直接拼进脚本：备份内容里的引号、换行、行分隔符、以及「</」都会让脚本出错或被误读，
 * 所以这里统一转义。
 */
final class Js {
    private Js() {
    }

    /** 把一段文字写成 JavaScript 字符串字面量（带两端的引号）。 */
    static String literal(String text) {
        StringBuilder b = new StringBuilder((text == null ? 0 : text.length()) + 16);
        b.append('"');
        if (text != null) {
            for (int i = 0; i < text.length(); i++) {
                char c = text.charAt(i);
                switch (c) {
                    case '"':
                        b.append("\\\"");
                        break;
                    case '\\':
                        b.append("\\\\");
                        break;
                    case '\n':
                        b.append("\\n");
                        break;
                    case '\r':
                        b.append("\\r");
                        break;
                    case '\t':
                        b.append("\\t");
                        break;
                    case '\b':
                        b.append("\\b");
                        break;
                    case '\f':
                        b.append("\\f");
                        break;
                    // 旧版浏览器内核里这两个字符会直接让字符串字面量语法出错
                    case '\u2028':
                        b.append("\\u2028");
                        break;
                    case '\u2029':
                        b.append("\\u2029");
                        break;
                    // 「</」和「<!--」在网页里可能被当成标签或注释的开头
                    case '<':
                        b.append("\\u003c");
                        break;
                    case '>':
                        b.append("\\u003e");
                        break;
                    case '&':
                        b.append("\\u0026");
                        break;
                    default:
                        if (c < 0x20 || c == 0x7F) {
                            b.append(String.format("\\u%04x", (int) c));
                        } else {
                            b.append(c);
                        }
                }
            }
        }
        b.append('"');
        return b.toString();
    }

    /** 调用网页里的 window.DietBridge.名字(参数…)。参数：Boolean 原样输出，文字按字面量输出。 */
    static String callback(String name, Object... args) {
        StringBuilder b = new StringBuilder("window.DietBridge&&window.DietBridge.");
        b.append(name).append('(');
        for (int i = 0; i < args.length; i++) {
            if (i > 0) {
                b.append(',');
            }
            Object a = args[i];
            if (a == null) {
                b.append("null");
            } else if (a instanceof Boolean) {
                b.append(((Boolean) a) ? "true" : "false");
            } else {
                b.append(literal(a.toString()));
            }
        }
        b.append(')');
        return b.toString();
    }

    /**
     * 问网页有没有开着的抽屉。网页返回 true 表示它处理了。
     * 结果只会是 true 或 false：页面里还没有桥时也是 false，App 据此退出。
     */
    static String backCheck() {
        return "(window.DietBridge&&window.DietBridge.onBack())===true";
    }
}
