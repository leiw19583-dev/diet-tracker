package local.diettracker;

import java.util.ArrayList;
import java.util.List;

/**
 * 网页还没加载完时，先把要发给它的脚本存起来；加载完再按顺序发出去。
 *
 * 场景：用户选备份文件时 App 在后台被系统回收，返回时页面要重新加载。
 * 这时如果直接把脚本发给还没就绪的网页，会跑在空白文档上，导航完成后结果就没了，
 * 用户看到的是「点了没反应」。
 */
final class PendingScripts {
    private final ArrayList<String> waiting = new ArrayList<String>();
    private boolean ready;

    synchronized boolean isReady() {
        return ready;
    }

    synchronized int waitingCount() {
        return waiting.size();
    }

    /** @return true 表示网页已就绪，调用方应立刻发送；false 表示已排队，等页面加载完再发 */
    synchronized boolean submit(String script) {
        if (script == null) {
            return false;
        }
        if (ready) {
            return true;
        }
        waiting.add(script);
        return false;
    }

    /** 页面加载完成：返回排队中的脚本（按先后顺序），队列清空。 */
    synchronized List<String> pageLoaded() {
        ready = true;
        List<String> out = new ArrayList<String>(waiting);
        waiting.clear();
        return out;
    }

    /** 页面开始重新加载：回到未就绪，之后的消息重新排队。 */
    synchronized void reset() {
        ready = false;
        waiting.clear();
    }
}
