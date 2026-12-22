/* 把网页打包成安卓安装包（dist/app.apk）。
   只用本机已有的安卓 SDK 工具和 JDK 8，不联网下载任何东西。
   步骤：编译资源 → 链接清单和网页 → 编译 Java → 转 dex → 合并 → 对齐 → 签名。 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readZip, writeZip } = require('../scripts/zip.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'app.apk');
const KEYSTORE = path.join(__dirname, 'keystore.jks');
const KEYSTORE_TXT = path.join(__dirname, 'keystore.txt');

const PACKAGE = 'local.diettracker';
const VERSION_CODE = 1;
const VERSION_NAME = '1.0.0';
const MIN_SDK = 24;
const TARGET_SDK = 33;
const ALIAS = 'diettracker';

// 所有条目用固定的时间戳，这样同样的源码每次打出来的安装包完全相同
const DOS_TIME = 0;
const DOS_DATE = 0x0021; // 1980-01-01

const exe = (name) => name + (process.platform === 'win32' ? '.exe' : '');

// 这些工具的输出用的是系统代码页（中文 Windows 上是 GBK），按 UTF-8 读会变乱码。
// 能按 UTF-8 读通就用 UTF-8，否则按 GB18030 读。
function decode(buf) {
  if (!buf || !buf.length) return '';
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch (e) {
    try {
      return new TextDecoder('gb18030').decode(buf);
    } catch (e2) {
      return buf.toString('latin1');
    }
  }
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { maxBuffer: 128 * 1024 * 1024, windowsHide: true });
  if (r.error) {
    throw new Error(path.basename(cmd) + ' 无法启动：' + r.error.message);
  }
  const text = decode(r.stdout);
  if (r.status !== 0) {
    const code = r.status === null ? (r.signal || '未知') : r.status;
    const detail = [decode(r.stderr), text].map((s) => (s || '').trim()).filter(Boolean).join('\n');
    throw new Error(path.basename(cmd) + ' 执行失败（退出码 ' + code + '）：\n' + (detail || '工具没有给出任何说明'));
  }
  return text;
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    process.env.USERPROFILE && path.join(process.env.USERPROFILE, 'AppData', 'Local', 'Android', 'Sdk'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'platforms')) && fs.existsSync(path.join(c, 'build-tools'))) return c;
  }
  throw new Error('找不到安卓 SDK。请安装 Android Studio，或把环境变量 ANDROID_HOME 指向 SDK 目录。');
}

function findBuildTools(sdk) {
  const dir = path.join(sdk, 'build-tools');
  const list = fs.readdirSync(dir).filter((v) => /^\d+\.\d+\.\d+$/.test(v)).sort(compareVersions);
  if (!list.length) throw new Error('SDK 里没有 build-tools：' + dir);
  const version = list[list.length - 1];
  const bt = path.join(dir, version);
  for (const f of [exe('aapt2'), exe('zipalign'), path.join('lib', 'd8.jar'), path.join('lib', 'apksigner.jar')]) {
    if (!fs.existsSync(path.join(bt, f))) throw new Error('build-tools ' + version + ' 里缺少 ' + f);
  }
  return bt;
}

// 只认 API 33：代码用到了 API 33 才有的接口；而更高的平台能不能被 JDK 8 编译没法确认，所以不去碰。
function findPlatform(sdk) {
  const dir = path.join(sdk, 'platforms');
  const have = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((p) => /^android-\d+$/.test(p)).map((p) => Number(p.slice(8)))
    : [];
  const jar = path.join(dir, 'android-' + TARGET_SDK, 'android.jar');
  if (!have.includes(TARGET_SDK) || !fs.existsSync(jar)) {
    throw new Error(
      '需要系统平台 android-' + TARGET_SDK + '，SDK 里现在有：' + (have.length ? have.map((v) => 'android-' + v).join('、') : '无') + '。\n' +
      '请用 Android Studio 的 SDK Manager 安装，或运行：sdkmanager "platforms;android-' + TARGET_SDK + '"');
  }
  return jar;
}

function which(name) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const p = path.join(dir, name + ext);
      try {
        fs.accessSync(p, fs.constants.X_OK);
        return p;
      } catch (e) { /* 继续找下一个 */ }
    }
  }
  throw new Error('找不到 ' + name);
}

// 编译 Java 用 JDK 8：它的 javac 能直接读安卓的 android.jar。
// 不靠目录名判断（各家 JDK 的目录名不一样），而是实际运行 javac -version 看版本号。
function findJdk8() {
  const candidates = [];
  if (process.env.JAVA8_HOME) candidates.push(process.env.JAVA8_HOME);
  const roots = ['C:\\Program Files\\Java', 'C:\\Program Files (x86)\\Java', 'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Amazon Corretto', 'C:\\Program Files\\Microsoft', '/Library/Java/JavaVirtualMachines', '/usr/lib/jvm'];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root)) {
      candidates.push(path.join(root, d));
      if (d === 'Contents') candidates.push(path.join(root, 'Contents', 'Home')); // macOS 的 .jdk 包
    }
  }
  for (const jdk of candidates) {
    const javac = path.join(jdk, 'bin', exe('javac'));
    const keytool = path.join(jdk, 'bin', exe('keytool'));
    if (!fs.existsSync(javac) || !fs.existsSync(keytool)) continue;
    const r = spawnSync(javac, ['-version'], { windowsHide: true });
    if (r.status !== 0) continue;
    if (/^javac 1\.8\b/.test(decode(r.stdout).trim() + decode(r.stderr).trim())) return jdk;
  }
  throw new Error('找不到 JDK 8（需要它的 javac 和 keytool）。请安装 JDK 8，或把环境变量 JAVA8_HOME 指向它。');
}

// 运行 d8 和 apksigner 的 java：优先用 PATH 里的；没有就用 JDK 8 自带的
function findJava(jdk8) {
  try {
    return which('java');
  } catch (e) {
    const p = path.join(jdk8, 'bin', exe('java'));
    if (fs.existsSync(p)) return p;
    throw e;
  }
}

function findTools() {
  const sdk = findSdk();
  const bt = findBuildTools(sdk);
  const jdk8 = findJdk8();
  return {
    sdk,
    buildTools: bt,
    platformJar: findPlatform(sdk),
    java: findJava(jdk8),
    javac: path.join(jdk8, 'bin', exe('javac')),
    keytool: path.join(jdk8, 'bin', exe('keytool')),
    aapt2: path.join(bt, exe('aapt2')),
    zipalign: path.join(bt, exe('zipalign')),
    d8Jar: path.join(bt, 'lib', 'd8.jar'),
    apksignerJar: path.join(bt, 'lib', 'apksigner.jar'),
    keystore: KEYSTORE,
    keystorePassword: null,
    alias: ALIAS,
  };
}

function randomPassword() {
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(32);
  let s = '';
  for (let i = 0; i < 32; i++) s += alphabet[bytes[i] % alphabet.length];
  return s;
}

/**
 * 密钥只在第一次打包时生成。之后一直用它 —— 换密钥的话手机上已装的 App 就无法升级。
 *
 * 密钥文件和密码文件必须成对存在：
 *   - 都在：直接用
 *   - 只有其中一个：报错停下，绝不生成新的（否则会悄悄换掉密钥，已装的 App 就再也升不了级）
 *   - 都没有：生成。先生成到临时文件，成功了才改名；失败就清干净，不留半成品
 *
 * opts.generate(password, target) 只在测试里传，用来代替真的 keytool。
 */
function ensureKeystore(keytool, opts) {
  opts = opts || {};
  const keystore = opts.keystore || KEYSTORE;
  const txt = opts.txt || KEYSTORE_TXT;
  const generate = opts.generate || ((password, target) => run(keytool, [
    '-genkeypair', '-keystore', target, '-storepass', password, '-keypass', password, '-alias', ALIAS,
    '-keyalg', 'RSA', '-keysize', '2048', '-sigalg', 'SHA256withRSA', '-validity', '10000',
    '-dname', 'CN=Diet Tracker, OU=local, O=local, C=CN',
  ]));

  const hasKey = fs.existsSync(keystore);
  const hasPw = fs.existsSync(txt);
  const noNewKey = '不要生成新密钥：新密钥签的安装包无法覆盖手机上已装的那个。';

  if (hasKey && hasPw) {
    const pw = fs.readFileSync(txt, 'utf8').trim();
    if (!pw) throw new Error('密码文件 ' + txt + ' 是空的，无法签名。');
    return pw;
  }
  if (hasKey) {
    throw new Error('密钥 ' + keystore + ' 在，但密码文件 ' + txt + ' 不在，无法签名。\n请找回密码文件。' + noNewKey);
  }
  if (hasPw) {
    throw new Error('密码文件 ' + txt + ' 在，但密钥 ' + keystore + ' 不在，无法签名。\n请找回密钥文件。' + noNewKey);
  }

  const pw = randomPassword();
  const tmp = keystore + '.tmp';
  try {
    generate(pw, tmp);
    fs.renameSync(tmp, keystore);
    fs.writeFileSync(txt, pw + '\n', 'utf8');
  } catch (e) {
    for (const f of [tmp, keystore, txt]) {
      try { fs.rmSync(f, { force: true }); } catch (ignored) { /* 已经不存在 */ }
    }
    throw e;
  }
  return pw;
}

function keystoreFingerprint(keytool, pw) {
  const out = run(keytool, ['-J-Duser.language=en', '-list', '-v', '-keystore', KEYSTORE, '-storepass', pw, '-alias', ALIAS]);
  const m = out.match(/SHA256:\s*([0-9A-F:]+)/);
  if (!m) throw new Error('读不到密钥的指纹。');
  return m[1].replace(/:/g, '').toLowerCase();
}

/**
 * 复制整个目录。
 * 不用 fs.cpSync：这台电脑（Node 24.13 / Windows）上它遇到含中文的源路径会让进程直接崩溃（退出码 127），
 * 崩溃时连 finally 里的清理都跑不了。逐个文件用 copyFileSync 则没有这个问题。
 */
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else if (e.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(a), b);
    else fs.copyFileSync(a, b);
  }
}

function listFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out.sort();
}

// 只删自己建的临时目录：必须是系统临时目录的直接子目录，名字以 diet-apk- 开头
function removeTemp(dir) {
  const base = path.resolve(os.tmpdir());
  const target = path.resolve(dir);
  if (path.dirname(target) !== base || !path.basename(target).startsWith('diet-apk-')) {
    console.error('临时目录不在预期位置，没有删除，请手动清理：' + target);
    return;
  }
  try {
    fs.rmSync(target, { recursive: true, force: true });
  } catch (e) {
    // 删不掉（比如被杀毒软件占用）不能盖掉导致失败的那个真正原因，只提示一下
    console.error('临时目录没删干净，请手动清理：' + target);
  }
}

/**
 * 清理以前崩溃时留下的临时目录。
 * 进程被强杀、断电、或原生级崩溃时 finally 不会执行，临时目录会残留。
 * 只删名字以 diet-apk- 开头、且一小时以上没动过的目录：正在打包的那个不会被删。
 */
function cleanStaleTemp(now, base) {
  const root = base || os.tmpdir();
  const cutoff = now - 3600 * 1000;
  const removed = [];
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (e) {
    return removed;
  }
  for (const e of entries) {
    if (!e.isDirectory() || !e.name.startsWith('diet-apk-')) continue;
    const p = path.join(root, e.name);
    try {
      if (fs.statSync(p).mtimeMs >= cutoff) continue;
      fs.rmSync(p, { recursive: true, force: true });
      removed.push(p);
    } catch (err) {
      // 删不掉就留着，下次再试
    }
  }
  return removed;
}

// 打包中途被 Ctrl+C 或系统终止时，尽量把临时目录删掉
let activeTemp = null;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (activeTemp) removeTemp(activeTemp);
    process.exit(130);
  });
}

function build(opts) {
  opts = opts || {};
  const log = opts.quiet ? () => {} : (m) => console.log(m);

  const tools = findTools();
  log('安卓 SDK：' + tools.sdk);

  // 0. 先打网页，保证装进安装包的是当前源码
  run(process.execPath, [path.join(ROOT, 'build.js')]);
  const web = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(web)) throw new Error('缺少 dist/index.html');

  // 1. 签名密钥
  const hadKeystore = fs.existsSync(KEYSTORE);
  tools.keystorePassword = ensureKeystore(tools.keytool);
  const fingerprint = keystoreFingerprint(tools.keytool, tools.keystorePassword);
  log(hadKeystore ? '使用已有的签名密钥' : '已生成签名密钥：android/keystore.jks（请连同 keystore.txt 一起保管）');

  // 以前崩溃留下的临时目录
  for (const stale of cleanStaleTemp(Date.now())) log('已清理上次残留的临时目录：' + path.basename(stale));

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-apk-'));
  activeTemp = tmp;
  try {
    if (!/^[\x20-\x7e]+$/.test(tmp)) {
      throw new Error('系统临时目录的路径里有中文或特殊字符，安卓打包工具可能认不出：' + tmp + '\n请把环境变量 TMP 指向一个纯英文路径后重试。');
    }
    const p = (name) => path.join(tmp, name);
    copyDir(path.join(__dirname, 'res'), p('res'));
    copyDir(path.join(__dirname, 'src'), p('src'));
    fs.copyFileSync(path.join(__dirname, 'AndroidManifest.xml'), p('AndroidManifest.xml'));
    fs.mkdirSync(p('assets'));
    fs.copyFileSync(web, p('assets/index.html'));

    // 2. 编译资源
    run(tools.aapt2, ['compile', '-o', p('compiled.zip'), '--dir', p('res')]);
    log('1/6 资源已编译');

    // 3. 链接清单、资源、网页
    run(tools.aapt2, [
      'link', '-o', p('base.apk'), '-I', tools.platformJar, '--manifest', p('AndroidManifest.xml'),
      '-A', p('assets'), '--min-sdk-version', String(MIN_SDK), '--target-sdk-version', String(TARGET_SDK),
      '--version-code', String(VERSION_CODE), '--version-name', VERSION_NAME, p('compiled.zip'),
    ]);
    log('2/6 清单和网页已链接');

    // 4. 编译 Java
    fs.mkdirSync(p('classes'));
    const sources = listFiles(p('src')).filter((f) => f.endsWith('.java'));
    run(tools.javac, ['-encoding', 'UTF-8', '-source', '1.8', '-target', '1.8', '-bootclasspath', tools.platformJar, '-d', p('classes'), ...sources]);
    const classFiles = listFiles(p('classes')).filter((f) => f.endsWith('.class'));
    if (!classFiles.length) throw new Error('Java 没有编译出任何 class 文件');
    log('3/6 Java 已编译（' + classFiles.length + ' 个类）');

    // 5. 转成 dex（d8 要的是 class 文件，不能给目录）
    fs.mkdirSync(p('dex'));
    run(tools.java, ['-cp', tools.d8Jar, 'com.android.tools.r8.D8', '--release', '--min-api', String(MIN_SDK), '--lib', tools.platformJar, '--output', p('dex'), ...classFiles]);
    const dex = fs.readFileSync(p(path.join('dex', 'classes.dex')));
    log('4/6 已转成 dex');

    // 6. 合并：保留 aapt2 产出的文件，把 dex 加进去。
    //    resources.arsc 和图片保持不压缩；其余重新压缩；时间戳统一。
    const zip = readZip(fs.readFileSync(p('base.apk')));
    const parts = [];
    for (const [name, e] of zip) {
      const stored = e.method === 0 || name === 'resources.arsc' || /\.(png|jpg|jpeg|webp)$/.test(name);
      const meta = { name, crc: e.crc, uncomp: e.data.length, time: DOS_TIME, date: DOS_DATE, madeBy: e.madeBy, extAttr: e.extAttr };
      parts.push(stored
        ? Object.assign({ method: 0, comp: e.data }, meta)
        : Object.assign({ method: 8, comp: zlib.deflateRawSync(e.data, { level: 9 }) }, meta));
    }
    parts.push({ name: 'classes.dex', data: dex });
    fs.writeFileSync(p('unsigned.apk'), writeZip(parts));
    log('5/6 已合并（' + parts.length + ' 个文件）');

    // 7. 对齐和签名
    run(tools.zipalign, ['-p', '-f', '4', p('unsigned.apk'), p('aligned.apk')]);
    run(tools.java, [
      '-cp', tools.apksignerJar, 'com.android.apksigner.ApkSignerTool', 'sign',
      '--ks', KEYSTORE, '--ks-pass', 'pass:' + tools.keystorePassword, '--key-pass', 'pass:' + tools.keystorePassword,
      '--ks-key-alias', ALIAS, '--min-sdk-version', String(MIN_SDK), '--out', p('signed.apk'), p('aligned.apk'),
    ]);
    log('6/6 已对齐并签名');

    // 先写成临时文件再改名：中途被终止时不会留下半个安装包
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.copyFileSync(p('signed.apk'), OUT + '.tmp');
    fs.renameSync(OUT + '.tmp', OUT);
  } finally {
    activeTemp = null;
    removeTemp(tmp);
  }

  const bytes = fs.readFileSync(OUT);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  log('安装包：' + OUT + '（' + bytes.length + ' 字节）');
  return {
    output: OUT,
    size: bytes.length,
    sha256,
    keystoreFingerprint: fingerprint,
    package: PACKAGE,
    versionName: VERSION_NAME,
    minSdk: MIN_SDK,
    targetSdk: TARGET_SDK,
    tools,
  };
}

module.exports = {
  build, findTools, findJdk8, findPlatform, copyDir, ensureKeystore, keystoreFingerprint, removeTemp, cleanStaleTemp,
  OUT, KEYSTORE, KEYSTORE_TXT, PACKAGE, VERSION_NAME, MIN_SDK, TARGET_SDK,
};

if (require.main === module) {
  try {
    const r = build();
    console.log('完成。包名 ' + r.package + '，版本 ' + r.versionName + '，SHA-256 ' + r.sha256);
  } catch (e) {
    console.error(e.message);
    // 不用 process.exit：Windows 上写往管道的输出还没发完就退出会丢字，错误信息就看不到了
    process.exitCode = 1;
  }
}
