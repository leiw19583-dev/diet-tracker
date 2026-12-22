'use strict';
// 安装包的测试：先真的打一次包，再用安卓自带的工具检查产物。
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { readZip } = require('../scripts/zip.js');
const builder = require('../android/build-apk.js');

const ROOT = path.join(__dirname, '..');
const APK = path.join(ROOT, 'dist', 'app.apk');
const WEB = path.join(ROOT, 'dist', 'index.html');

let tools;
let result;

before(() => {
  result = builder.build();
  tools = result.tools;
});

function out(cmd, args) {
  return require('node:child_process').execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

test('安装包：存在，大小合理', () => {
  assert.ok(fs.existsSync(APK), '缺少 dist/app.apk');
  assert.ok(!fs.existsSync(APK + '.tmp'), '不应留下写了一半的安装包');
  const size = fs.statSync(APK).size;
  assert.ok(size > 40 * 1024, '太小了，可能没装进网页（网页压缩后约 47 KB）：' + size);
  assert.ok(size < 3 * 1024 * 1024, '太大了：' + size);
  assert.equal(result.sha256, crypto.createHash('sha256').update(fs.readFileSync(APK)).digest('hex'));
});

test('安装包：里面的文件只有该有的那些', () => {
  const zip = readZip(fs.readFileSync(APK));
  const names = [...zip.keys()].sort();
  for (const need of ['AndroidManifest.xml', 'assets/index.html', 'classes.dex', 'resources.arsc']) {
    assert.ok(zip.has(need), '缺少 ' + need);
  }
  const allowed = ['AndroidManifest.xml', 'assets/index.html', 'classes.dex', 'resources.arsc'];
  // 签名工具会写三个旧式签名文件（清单、签名文件、签名块），这是正常的；
  // 旧式签名对 Android 7.0 以上不是必需的，但留着无害，个别手机或工具会检查它
  const signatureFile = /^META-INF\/(MANIFEST\.MF|[A-Z0-9_-]+\.(SF|RSA|DSA|EC))$/;
  for (const n of names) {
    const ok = allowed.includes(n) || n.startsWith('res/') || signatureFile.test(n);
    assert.ok(ok, '不该出现在安装包里的文件：' + n);
    assert.ok(!/\.(jks|keystore|pem|key)$/.test(n), '不应把密钥打进安装包：' + n);
  }
  // aapt2 打包时会给资源目录加版本后缀（mipmap-mdpi → mipmap-mdpi-v4），所以按完整名字匹配
  const mipmaps = names.filter((n) => n.startsWith('res/mipmap'));
  for (const [density, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    for (const [kind, dp] of [['ic_launcher', 48], ['ic_launcher_foreground', 108]]) {
      const entry = mipmaps.find((n) => new RegExp('^res/mipmap-' + density + '-v\\d+/' + kind + '\\.png$').test(n));
      assert.ok(entry, density + ' 的 ' + kind + ' 应在包里，实际有：' + mipmaps.join('、'));
      const bytes = zip.get(entry).data;
      const size = Math.round(dp * k);
      assert.equal(bytes.readUInt32BE(16), size, entry + ' 宽度应为 ' + size);
      assert.equal(bytes.readUInt32BE(20), size, entry + ' 高度应为 ' + size);
      assert.equal(zip.get(entry).method, 0, '图标不应再压缩');
      // aapt2 会把不透明的 RGBA 图重新存成 RGB，所以字节不同但像素必须完全相同
      const { decodePNG } = require('../scripts/make-icons.js');
      const inApk = decodePNG(bytes);
      const onDisk = decodePNG(fs.readFileSync(path.join(ROOT, 'android/res/mipmap-' + density, kind + '.png')));
      assert.ok(inApk.data.equals(onDisk.data),
        entry + ' 的像素与源文件不一致（重新运行 node scripts/make-icons.js 后再打包）');
    }
  }
  assert.ok(zip.has('res/mipmap-anydpi-v26/ic_launcher.xml'), '自适应图标应在包里');
  assert.ok(!zip.has('res/drawable/ic_launcher_foreground.xml'), '旧的矢量前景不应在包里');
  assert.ok(!names.some((n) => /^res\/mipmap(-v\d+)?\/ic_launcher\.png$/.test(n)), '旧的无密度图标不应在包里');
  assert.equal(zip.get('resources.arsc').method, 0, 'resources.arsc 必须不压缩（Android 11 以上对目标版本 30 以上应用的硬性要求）');
});

test('安装包：网页和 dist/index.html 逐字节相同，且带 App 桥', () => {
  const zip = readZip(fs.readFileSync(APK));
  const inApk = zip.get('assets/index.html').data;
  const onDisk = fs.readFileSync(WEB);
  assert.ok(inApk.equals(onDisk), '安装包里的网页和 dist/index.html 不一致');
  const html = inApk.toString('utf8');
  assert.ok(html.includes('DietBridge'), '网页里没有 App 回调');
  assert.ok(html.includes('window.DietApp'), '网页里没有 App 桥');
  assert.ok(!/<script[^>]+src=/.test(html), '网页不应引用外部脚本');
  // 网页里出现的对外地址只有三种：联网搜索用的搜索服务（由 App 的 Java 代发，网页本身加载不了外网），
  // 以及连锁店数据的来源链接（只作为文字显示，网页不会去加载）
  const urls = html.match(/https?:\/\/(?!www\.w3\.org)[^\s"'<>)]+/g) || [];
  const allowedHosts = ['search.openfoodfacts.org', 'www.mcdonalds.com.cn', 'www.lkcoffee.com'];
  for (const u of urls) {
    const host = new URL(u).host;
    assert.ok(allowedHosts.includes(host), '网页里出现了不该有的网址：' + u);
  }
  assert.ok(urls.includes('https://search.openfoodfacts.org/search'), '应有搜索地址');
  // 只有搜索地址是联网用的；来源链接是数据，不该出现在 fetch/onlineGet 调用里
  assert.ok(!/onlineGet\([^)]*(mcdonalds|lkcoffee)/.test(html), '官方来源链接不应被拿来联网');
});

test('安装包：classes.dex 是合法的 dex', () => {
  const dex = readZip(fs.readFileSync(APK)).get('classes.dex').data;
  assert.match(dex.subarray(0, 4).toString('latin1'), /^dex\n$/);
  assert.match(dex.subarray(4, 7).toString('latin1'), /^\d{3}$/);
  assert.ok(dex.length > 2000, 'dex 太小，可能没编进代码：' + dex.length);
  const text = dex.toString('latin1');
  assert.ok(text.includes('local/diettracker/MainActivity'), 'dex 里没有入口页面');
  assert.ok(text.includes('local/diettracker/Bridge'), 'dex 里没有桥');
  assert.ok(text.includes('saveFile') && text.includes('pickFile'), 'dex 里没有桥的方法');
  // 源码里的中文必须按 UTF-8 存进 dex，否则手机上会显示乱码
  for (const s of ['备份已保存到手机的「下载」文件夹', '这个文件太大了，不像是备份文件', '无法读取这个文件']) {
    assert.ok(text.includes(Buffer.from(s, 'utf8').toString('latin1')), 'dex 里的中文不是 UTF-8（编译器编码不对）：' + s);
  }
  // 应用名称不在 dex 里，在资源表里
  const arsc = readZip(fs.readFileSync(APK)).get('resources.arsc').data.toString('latin1');
  assert.ok(arsc.includes(Buffer.from('wahaw', 'utf8').toString('latin1')), '资源表里的应用名称不是 UTF-8');
});

test('安装包：只申请联网权限', () => {
  const text = out(tools.aapt2, ['dump', 'permissions', APK]);
  const perms = [...text.matchAll(/uses-permission: name='([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(perms, ['android.permission.INTERNET'], text);
  assert.ok(!/CAMERA|EXTERNAL_STORAGE|MEDIA_IMAGES|LOCATION/.test(text), '不应申请相机、存储、定位等权限');
});

test('安装包：包名、版本、系统要求、名称、入口', () => {
  const b = out(tools.aapt2, ['dump', 'badging', APK]);
  assert.match(b, /package: name='local\.diettracker' versionCode='2' versionName='1\.1\.0'/);
  assert.match(b, /sdkVersion:'24'/);
  assert.match(b, /targetSdkVersion:'33'/);
  assert.match(b, /application-label:'wahaw'/);
  assert.match(b, /launchable-activity: name='local\.diettracker\.MainActivity'/);
  assert.ok(!/application-debuggable/.test(b), '不应带调试标记');
  assert.match(b, /uses-permission: name='android\.permission\.INTERNET'/, 'badging 里应有联网权限');
  assert.equal((b.match(/uses-permission/g) || []).length, 1, 'badging 里只应有一条权限');
  // 只要求触屏，不要求电话、定位等
  assert.ok(!/android\.hardware\.(telephony|location|camera|microphone)/.test(b), b);
});

test('安装包：已对齐', () => {
  // -c 只检查不改文件；对齐失败时返回非零
  out(tools.zipalign, ['-c', '-p', '4', APK]);
});

test('安装包：签名有效，且用的是项目里的密钥', () => {
  const v = out(tools.java, ['-cp', tools.apksignerJar, 'com.android.apksigner.ApkSignerTool', 'verify', '--verbose', '--print-certs', APK]);
  assert.match(v, /Verified using v2 scheme \(APK Signature Scheme v2\): true/);
  assert.match(v, /Number of signers: 1/);

  const fromApk = (v.match(/certificate SHA-256 digest:\s*([0-9a-f]+)/i) || [])[1];
  assert.ok(fromApk, '读不到签名证书的指纹：' + v);
  const ks = out(tools.keytool, ['-J-Duser.language=en', '-list', '-v', '-keystore', tools.keystore, '-storepass', tools.keystorePassword, '-alias', tools.alias]);
  const fromKs = (ks.match(/SHA256:\s*([0-9A-F:]+)/) || [])[1];
  assert.ok(fromKs, '读不到密钥库里的指纹：' + ks);
  assert.equal(fromApk.toLowerCase(), fromKs.replace(/:/g, '').toLowerCase(), '安装包的签名不是项目里的密钥');
});

test('再打一次包：密钥不变（否则已装的 App 无法升级）', () => {
  const before = result.sha256;
  const again = builder.build();
  assert.equal(again.keystoreFingerprint, result.keystoreFingerprint);
  // 打包是确定性的，产物应完全相同
  assert.equal(again.sha256, before);
});

test('密钥：存在，密码文件存在', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'android', 'keystore.jks')));
  assert.ok(fs.existsSync(path.join(ROOT, 'android', 'keystore.txt')));
  const pw = fs.readFileSync(path.join(ROOT, 'android', 'keystore.txt'), 'utf8').trim();
  assert.ok(pw.length >= 16, '密钥密码不应太短');
});
