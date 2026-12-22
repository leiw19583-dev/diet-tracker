'use strict';
// 安卓里不依赖系统的那部分逻辑：真的用 JDK 8 编译并运行，而不是只检查源码里有没有某个字。
// Java 拼出来、要交给网页执行的脚本，也在这里交给真实的 bridge.js 跑一遍，
// 确认网页收到的参数和 App 发的一致。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { findJdk8 } = require('../android/build-apk.js');

const ROOT = path.join(__dirname, '..');
const A = path.join(ROOT, 'android', 'src', 'local', 'diettracker');
const PURE = ['PendingScripts.java', 'BackupText.java', 'Js.java', 'Online.java', 'Photos.java'];

// 检查项的名字和输出全部用英文：JDK 8 的控制台按系统代码页输出，中文会变乱码
const HARNESS = `package local.diettracker;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;

public class LogicHarness {
    static int fails = 0;

    static void check(String name, boolean ok) {
        System.out.println((ok ? "ok   " : "FAIL ") + name);
        if (!ok) fails++;
    }

    static void eq(String name, String actual, String expected) {
        check(name + " -> [" + ascii(actual) + "]", expected.equals(actual));
    }

    static String ascii(String s) {
        if (s == null) return "null";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            b.append(c >= 32 && c < 127 ? c : '?');
        }
        return b.toString();
    }

    static String read(String p) throws IOException {
        return new String(Files.readAllBytes(Paths.get(p)), StandardCharsets.UTF_8);
    }

    static void write(String p, String s) throws IOException {
        Files.write(Paths.get(p), s.getBytes(StandardCharsets.UTF_8));
    }

    static String repeat(String s, int n) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(s);
        return b.toString();
    }

    public static void main(String[] args) throws Exception {
        String out = args[0];
        String in = args[1];

        // ---- 网页未就绪时的消息队列 ----
        PendingScripts p = new PendingScripts();
        check("queue: starts not ready and empty", !p.isReady() && p.waitingCount() == 0);
        check("queue: submit before ready is queued", !p.submit("first") && !p.submit("second"));
        check("queue: two scripts waiting", p.waitingCount() == 2);
        List<String> sent = p.pageLoaded();
        check("queue: page loaded sends in order",
                sent.size() == 2 && sent.get(0).equals("first") && sent.get(1).equals("second"));
        check("queue: empty and ready after flush", p.waitingCount() == 0 && p.isReady());
        check("queue: submit after ready is immediate", p.submit("third") && p.waitingCount() == 0);
        check("queue: second page load resends nothing", p.pageLoaded().isEmpty() && p.isReady());
        check("queue: null is ignored", !p.submit(null) && p.waitingCount() == 0);
        PendingScripts fresh = new PendingScripts();
        check("queue: new instance starts empty", !fresh.isReady() && fresh.waitingCount() == 0);
        p.reset();
        check("queue: reset makes it not ready and empty", !p.isReady() && p.waitingCount() == 0);
        check("queue: submit after reset is queued again", !p.submit("again") && p.waitingCount() == 1);

        // ---- 文件名清理 ----
        eq("cleanName: normal name kept", BackupText.cleanName("backup-2026-12-22.json"), "backup-2026-12-22.json");
        eq("cleanName: path separators removed", BackupText.cleanName("../../etc/passwd"), "_.._etc_passwd");
        eq("cleanName: windows characters replaced", BackupText.cleanName("a\\\\b:c*d?e\\"f<g>h|i"), "a_b_c_d_e_f_g_h_i");
        eq("cleanName: control characters replaced", BackupText.cleanName("a\\nb\\tc"), "a_b_c");
        eq("cleanName: empty falls back", BackupText.cleanName(""), "backup.json");
        eq("cleanName: blank falls back", BackupText.cleanName("   "), "backup.json");
        eq("cleanName: dots only falls back", BackupText.cleanName("..."), "backup.json");
        eq("cleanName: trailing dot removed", BackupText.cleanName("name."), "name");
        eq("cleanName: null falls back", BackupText.cleanName(null), "backup.json");
        check("cleanName: long name cut to 80", BackupText.cleanName(repeat("a", 100)).length() == 80);
        String emoji = new String(Character.toChars(0x1F35A));
        String cut = BackupText.cleanName(repeat("a", 79) + emoji);
        check("cleanName: emoji not cut in half",
                cut.length() == 79 && !Character.isHighSurrogate(cut.charAt(cut.length() - 1))
                        && !Character.isLowSurrogate(cut.charAt(cut.length() - 1)));

        String[] names = read(in + "/names.txt").split("\\n", -1);
        String[] expected = read(in + "/names_expected.txt").split("\\n", -1);
        StringBuilder nameOut = new StringBuilder();
        for (int i = 0; i < names.length; i++) {
            String got = BackupText.cleanName(names[i]);
            nameOut.append(got).append('\\n');
            check("cleanName: file case " + i, got.equals(expected[i]));
        }
        write(out + "/names_out.txt", nameOut.toString());

        // ---- 备份文字解码 ----
        String[] kinds = {"utf8", "utf8bom", "utf16le", "utf16be", "gbk", "invalid"};
        for (String k : kinds) {
            String got = BackupText.decode(Files.readAllBytes(Paths.get(in + "/bytes_" + k + ".bin")));
            write(out + "/decoded_" + k + ".txt", got);
            check("decode: " + k + " produced text", got.length() > 0);
        }
        check("decode: null is empty", BackupText.decode(null).isEmpty());
        check("decode: invalid bytes are replaced, not thrown",
                BackupText.decode(Files.readAllBytes(Paths.get(in + "/bytes_invalid.bin"))).indexOf(0xFFFD) >= 0);

        // ---- 交给网页的脚本 ----
        String sample = read(in + "/sample.txt");
        write(out + "/onSaved_ok.js", Js.callback("onSaved", Boolean.TRUE, "备份已保存到手机的「下载」文件夹：wahaw-备份-2026-12-22.json"));
        write(out + "/onSaved_fail.js", Js.callback("onSaved", Boolean.FALSE, "保存失败：磁盘已满 \\"D:\\\\备份\\"\\n第二行"));
        write(out + "/onFile.js", Js.callback("onFile", sample));
        write(out + "/onFileError.js", Js.callback("onFileError", "无法读取这个文件"));
        write(out + "/onReading.js", Js.callback("onReading"));
        write(out + "/back.js", Js.backCheck());
        write(out + "/literal.js", Js.literal(sample));

        String lit = Js.literal(sample);
        check("literal: starts and ends with quote", lit.startsWith("\\"") && lit.endsWith("\\""));
        check("literal: no raw line separator", lit.indexOf(0x2028) < 0 && lit.indexOf(0x2029) < 0);
        check("literal: no raw line break", lit.indexOf(10) < 0 && lit.indexOf(13) < 0);
        check("literal: no closing script tag", !lit.contains("</"));
        check("literal: no raw control character", lit.indexOf(0) < 0 && lit.indexOf(9) < 0);
        check("back check: compares to true", Js.backCheck().endsWith("===true"));
        check("callback: guarded by window.DietBridge", Js.callback("onReading").startsWith("window.DietBridge&&window.DietBridge.onReading("));

        // ---- 联网搜索的白名单 ----
        check("online: search url allowed", Online.allowed("https://search.openfoodfacts.org/search?q=%E9%B8%A1%E8%9B%8B&page_size=20"));
        check("online: plain host rejected", !Online.allowed("https://search.openfoodfacts.org/"));
        check("online: other host rejected", !Online.allowed("https://example.com/search?q=x"));
        check("online: lookalike host rejected", !Online.allowed("https://search.openfoodfacts.org.evil.com/search?q=x"));
        check("online: http rejected", !Online.allowed("http://search.openfoodfacts.org/search?q=x"));
        check("online: userinfo trick rejected", !Online.allowed("https://search.openfoodfacts.org@evil.com/search?q=x"));
        check("online: space rejected", !Online.allowed("https://search.openfoodfacts.org/search?q=a b"));
        check("online: newline rejected", !Online.allowed("https://search.openfoodfacts.org/search?q=a\\r\\nX: y"));
        check("online: null rejected", !Online.allowed(null));
        check("online: empty rejected", !Online.allowed(""));
        byte[] body = repeat("a", 100).getBytes("UTF-8");
        eq("online: read small body", Online.readLimited(new java.io.ByteArrayInputStream(body), 256), repeat("a", 100));
        check("online: read over limit is null", Online.readLimited(new java.io.ByteArrayInputStream(body), 99) == null);
        check("online: read at limit ok", Online.readLimited(new java.io.ByteArrayInputStream(body), 100) != null);
        utf8Check(Online.readLimited(new java.io.ByteArrayInputStream("鸡蛋".getBytes("UTF-8")), 256), "online: utf8 kept");

        // ---- 照片编号与数据 ----
        check("photos: id ok", Photos.validId("pabc123"));
        check("photos: id empty rejected", !Photos.validId(""));
        check("photos: id uppercase rejected", !Photos.validId("Pabc"));
        check("photos: id slash rejected", !Photos.validId("../x"));
        check("photos: id dot rejected", !Photos.validId("a.jpg"));
        check("photos: id long rejected", !Photos.validId(repeat("a", 41)));
        check("photos: id 40 ok", Photos.validId(repeat("a", 40)));
        check("photos: id null rejected", !Photos.validId(null));
        eq("photos: file name", Photos.fileName("p1"), "p1.jpg");
        check("photos: data url ok", Photos.validData("data:image/jpeg;base64,AAAA+/=="));
        check("photos: png rejected", !Photos.validData("data:image/png;base64,AAAA"));
        check("photos: not data url rejected", !Photos.validData("hello"));
        check("photos: data with newline rejected", !Photos.validData("data:image/jpeg;base64,AA\\nAA"));
        check("photos: empty data rejected", !Photos.validData("data:image/jpeg;base64,"));
        check("photos: too big rejected", !Photos.validData("data:image/jpeg;base64," + repeat("A", Photos.MAX_DATA_URL)));
        check("photos: null rejected", !Photos.validData(null));
        eq("photos: json list", Photos.jsonList(java.util.Arrays.asList("p1", "p2")), "[\\"p1\\",\\"p2\\"]");
        eq("photos: json list empty", Photos.jsonList(new java.util.ArrayList<String>()), "[]");
        write(out + "/onOnline_ok.js", Js.callback("onOnline", "o1", Boolean.TRUE, "{\\"hits\\":[]}"));
        write(out + "/onOnline_fail.js", Js.callback("onOnline", "o2", Boolean.FALSE, "网络不通"));

        System.out.println(fails == 0 ? "ALL PASS" : "HAS FAILURES");
    }

    static void utf8Check(String s, String name) {
        check(name, s != null && s.length() == 2 && s.charAt(0) == 0x9E21 && s.charAt(1) == 0x86CB);
    }
}
`;

// 一段包含各种「容易出问题」的字符的文字，用来检查转义和往返
const SAMPLE = [
  '{"name":"鸡蛋","note":"他说\\"好吃\\"","path":"C:\\\\tmp\\\\a.json"}',
  '第二行\t制表\r回车\n换行',
  '\u2028行分隔\u2029段分隔',
  '</script><!-- <b>加粗</b> & 符号',
  '\u0000\u0001\u007f控制字符',
  '🍚米饭 𠮷野家',
  '',
].join('\n');

const RICE = '🍚';
const NAMES = [
  ['wahaw-备份-2026-12-22.json', 'wahaw-备份-2026-12-22.json'],
  ['../../etc/passwd', '_.._etc_passwd'],
  ['a\\b:c*d?e"f<g>h|i', 'a_b_c_d_e_f_g_h_i'],
  ['  备份 .json  ', '备份 .json'],
  ['con.', 'con'],
  ['....', 'backup.json'],
  ['', 'backup.json'],
  [RICE + '米饭.json', RICE + '米饭.json'],
  ['a'.repeat(79) + RICE, 'a'.repeat(79)],
  ['a'.repeat(100), 'a'.repeat(80)],
  ['b' + RICE.repeat(50), 'b' + RICE.repeat(39)],
];

// GBK 编码的「备份」两个字的字节（用 Python 的 gbk 编码核对过）
const GBK_BACKUP = Buffer.from([0xb1, 0xb8, 0xb7, 0xdd]);

function toUtf16be(text) {
  const le = Buffer.from(text, 'utf16le');
  const be = Buffer.from(le);
  for (let i = 0; i + 1 < le.length; i += 2) {
    be[i] = le[i + 1];
    be[i + 1] = le[i];
  }
  return be;
}

let cached = null;

function compileAndRun() {
  if (cached) return cached;
  const jdk = findJdk8();
  const exe = (n) => n + (process.platform === 'win32' ? '.exe' : '');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-java-'));
  try {
    const inDir = path.join(dir, 'in');
    const outDir = path.join(dir, 'out');
    const classes = path.join(dir, 'classes');
    for (const d of [inDir, outDir, classes]) fs.mkdirSync(d);

    fs.writeFileSync(path.join(inDir, 'sample.txt'), SAMPLE, 'utf8');
    fs.writeFileSync(path.join(inDir, 'names.txt'), NAMES.map((n) => n[0]).join('\n'), 'utf8');
    fs.writeFileSync(path.join(inDir, 'names_expected.txt'), NAMES.map((n) => n[1]).join('\n'), 'utf8');
    const text = '备份体重 2026-12-22 {"a":"b"}';
    fs.writeFileSync(path.join(inDir, 'bytes_utf8.bin'), Buffer.from(text, 'utf8'));
    fs.writeFileSync(path.join(inDir, 'bytes_utf8bom.bin'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')]));
    fs.writeFileSync(path.join(inDir, 'bytes_utf16le.bin'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]));
    fs.writeFileSync(path.join(inDir, 'bytes_utf16be.bin'), Buffer.concat([Buffer.from([0xfe, 0xff]), toUtf16be(text)]));
    fs.writeFileSync(path.join(inDir, 'bytes_gbk.bin'), GBK_BACKUP);
    fs.writeFileSync(path.join(inDir, 'bytes_invalid.bin'), Buffer.from([0xc3, 0x28, 0x41]));

    const harness = path.join(dir, 'LogicHarness.java');
    fs.writeFileSync(harness, HARNESS, 'utf8');
    const sources = [harness, ...PURE.map((f) => path.join(A, f))];
    const c = spawnSync(path.join(jdk, 'bin', exe('javac')), ['-encoding', 'UTF-8', '-d', classes, ...sources], { encoding: 'utf8' });
    assert.equal(c.status, 0, '编译失败：\n' + (c.stdout || '') + (c.stderr || ''));

    const r = spawnSync(path.join(jdk, 'bin', exe('java')), ['-cp', classes, 'local.diettracker.LogicHarness', outDir, inDir], { encoding: 'utf8' });
    assert.equal(r.status, 0, '运行失败：\n' + (r.stdout || '') + (r.stderr || ''));
    const lines = r.stdout.trim().split(/\r?\n/);

    // 临时目录马上要删，先把产物读进内存
    const files = {};
    for (const f of fs.readdirSync(outDir)) files[f] = fs.readFileSync(path.join(outDir, f), 'utf8');

    const result = {
      lines,
      files,
      text,
      failed: lines.filter((l) => l.startsWith('FAIL')),
      okCount: lines.filter((l) => l.startsWith('ok')).length,
    };
    cached = result;
    return result;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 把 Java 拼出来的脚本放进一个只加载了真实 bridge.js 的页面里执行
function runInPage(script, opts) {
  opts = opts || {};
  const calls = [];
  const ctx = { console };
  ctx.window = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'bridge.js'), 'utf8'), ctx, { filename: 'bridge.js' });
  if (!opts.noHandlers) {
    ctx.Bridge.on('file', (t) => { calls.push(['file', t]); return true; });
    ctx.Bridge.on('fileError', (m) => { calls.push(['fileError', m]); return true; });
    ctx.Bridge.on('saved', (ok, m) => { calls.push(['saved', ok, m]); return true; });
    ctx.Bridge.on('reading', () => { calls.push(['reading']); return true; });
    ctx.Bridge.on('back', () => { calls.push(['back']); return opts.backResult === true; });
  }
  // onOnline 不走 Bridge.on（它是网页调 App 的回调），包一层看收到的参数
  if (!opts.noHandlers && ctx.DietBridge) {
    const orig = ctx.DietBridge.onOnline;
    ctx.DietBridge.onOnline = function (id, ok, text) {
      calls.push(['online', id, ok, text]);
      return orig ? orig(id, ok, text) : false;
    };
  }
  const value = vm.runInContext(script, ctx, { filename: 'from-app.js' });
  return { calls, value };
}

test('Java 逻辑：编译后实际运行，没有检查项失败', () => {
  const r = compileAndRun();
  assert.deepEqual(r.failed, [], '有检查没过：\n' + r.lines.join('\n'));
  assert.equal(r.lines[r.lines.length - 1], 'ALL PASS');
  assert.equal(r.okCount, 80, '应有 80 项检查都通过，实际 ' + r.okCount + '：\n' + r.lines.join('\n'));
});

test('文件名清理：结果与预期逐行一致', () => {
  const r = compileAndRun();
  const got = r.files['names_out.txt'].split('\n');
  got.pop(); // 末尾空行
  assert.deepEqual(got, NAMES.map((n) => n[1]));
});

test('备份文字解码：各种编码都能读回原文', () => {
  const r = compileAndRun();
  const read = (k) => r.files['decoded_' + k + '.txt'];
  assert.equal(read('utf8'), r.text);
  assert.equal(read('utf8bom'), r.text, '开头的 BOM 应被去掉');
  assert.equal(read('utf16le'), r.text);
  assert.equal(read('utf16be'), r.text);
  assert.equal(read('gbk'), '备份', '用记事本存成 GBK 的备份');
  assert.ok(read('invalid').includes('\uFFFD'), '读不懂的字节应变成替换字符，而不是抛异常');
});

test('Java 拼出的脚本：网页收到的参数和 App 发的一致', () => {
  const r = compileAndRun();
  const script = (f) => r.files[f];
  const cases = [
    ['onSaved_ok.js', [['saved', true, '备份已保存到手机的「下载」文件夹：wahaw-备份-2026-12-22.json']]],
    ['onSaved_fail.js', [['saved', false, '保存失败：磁盘已满 "D:\\备份"\n第二行']]],
    ['onFile.js', [['file', SAMPLE]]],
    ['onFileError.js', [['fileError', '无法读取这个文件']]],
    ['onReading.js', [['reading']]],
    ['onOnline_ok.js', [['online', 'o1', true, '{"hits":[]}']]],
    ['onOnline_fail.js', [['online', 'o2', false, '网络不通']]],
  ];
  for (const [file, expected] of cases) {
    const got = runInPage(script(file));
    assert.deepEqual(got.calls, expected, file + '：网页收到的参数不对');
  }
});

test('Java 拼出的字符串：交给 JavaScript 引擎求值后与原文逐字相同', () => {
  const r = compileAndRun();
  const got = runInPage(r.files['literal.js'], { noHandlers: true });
  assert.equal(got.value, SAMPLE);
});

test('返回键检查：有抽屉时网页回 true，没有时回 false', () => {
  const r = compileAndRun();
  const back = r.files['back.js'];

  const withDrawer = runInPage(back, { backResult: true });
  assert.equal(withDrawer.value, true, '有抽屉时应告诉 App「网页处理了」');
  assert.deepEqual(withDrawer.calls, [['back']]);

  const without = runInPage(back, { backResult: false });
  assert.equal(without.value, false, '没抽屉时应让 App 退出');

  // 页面里根本没有桥（比如还没加载完）时也必须是 false，不能让 App 以为网页处理了
  const ctx = { console };
  ctx.window = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  assert.equal(vm.runInContext(back, ctx), false);
});
