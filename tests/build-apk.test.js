'use strict';
// 打包脚本里的小工具的测试。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { copyDir, ensureKeystore, cleanStaleTemp, findPlatform } = require('../android/build-apk.js');

function makeTree(root) {
  fs.mkdirSync(path.join(root, 'values'), { recursive: true });
  fs.mkdirSync(path.join(root, 'drawable'), { recursive: true });
  fs.mkdirSync(path.join(root, 'mipmap-anydpi-v26'), { recursive: true });
  fs.mkdirSync(path.join(root, 'mipmap'), { recursive: true });
  fs.writeFileSync(path.join(root, 'values', 'strings.xml'), '<resources><string name="app_name">wahaw</string></resources>');
  fs.writeFileSync(path.join(root, 'drawable', 'ic.xml'), '<vector/>');
  fs.writeFileSync(path.join(root, 'mipmap-anydpi-v26', 'ic_launcher.xml'), '<adaptive-icon/>');
  fs.writeFileSync(path.join(root, 'mipmap', 'ic_launcher.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]));
}

function listing(root) {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(path.relative(root, p).replace(/\\/g, '/') + ':' + fs.readFileSync(p).length);
    }
  })(root);
  return out.sort();
}

test('copyDir：源路径含中文时也能完整复制', () => {
  // 之前用 fs.cpSync 做这件事，源路径里有中文时 Node 进程直接崩溃（退出码 127）
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-copy-'));
  try {
    const src = path.join(base, '源目录', 'res');
    const dst = path.join(base, 'dst', 'res');
    makeTree(src);
    copyDir(src, dst);
    assert.deepEqual(listing(dst), listing(src), '复制后的文件和源目录应完全一致');
    assert.deepEqual(listing(dst).map((s) => s.split(':')[0]), [
      'drawable/ic.xml',
      'mipmap-anydpi-v26/ic_launcher.xml',
      'mipmap/ic_launcher.png',
      'values/strings.xml',
    ]);
    assert.equal(fs.readFileSync(path.join(dst, 'values', 'strings.xml'), 'utf8'), '<resources><string name="app_name">wahaw</string></resources>');
    assert.ok(fs.readFileSync(path.join(dst, 'mipmap', 'ic_launcher.png')).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])), '二进制文件应逐字节相同');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('copyDir：复制到已存在的目录时不报错，已有的同名文件被覆盖', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-copy-'));
  try {
    const src = path.join(base, 'src');
    const dst = path.join(base, 'dst');
    makeTree(src);
    fs.mkdirSync(path.join(dst, 'values'), { recursive: true });
    fs.writeFileSync(path.join(dst, 'values', 'strings.xml'), '旧的');
    copyDir(src, dst);
    assert.equal(fs.readFileSync(path.join(dst, 'values', 'strings.xml'), 'utf8').includes('wahaw'), true);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('copyDir：源目录不存在时抛错（不能悄悄复制出一个空目录）', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-copy-'));
  try {
    assert.throws(() => copyDir(path.join(base, '不存在'), path.join(base, 'dst')));
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

// ---------- 签名密钥 ----------

function keyPaths() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-key-'));
  return {
    dir,
    keystore: path.join(dir, 'keystore.jks'),
    txt: path.join(dir, 'keystore.txt'),
    cleanup() { fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

test('签名密钥：密钥和密码都在时直接用，不重新生成', () => {
  const k = keyPaths();
  try {
    fs.writeFileSync(k.keystore, 'old-key');
    fs.writeFileSync(k.txt, 'old-password\n');
    let generated = 0;
    const pw = ensureKeystore(null, { keystore: k.keystore, txt: k.txt, generate() { generated += 1; } });
    assert.equal(pw, 'old-password');
    assert.equal(generated, 0);
    assert.equal(fs.readFileSync(k.keystore, 'utf8'), 'old-key');
  } finally { k.cleanup(); }
});

test('签名密钥：只有密钥、没有密码文件时报错，不生成新密钥', () => {
  const k = keyPaths();
  try {
    fs.writeFileSync(k.keystore, 'old-key');
    let generated = 0;
    assert.throws(
      () => ensureKeystore(null, { keystore: k.keystore, txt: k.txt, generate() { generated += 1; } }),
      /keystore\.txt/);
    assert.equal(generated, 0);
    assert.equal(fs.readFileSync(k.keystore, 'utf8'), 'old-key');
    assert.ok(!fs.existsSync(k.txt));
  } finally { k.cleanup(); }
});

test('签名密钥：只有密码文件、没有密钥时报错，不悄悄换一把新密钥', () => {
  const k = keyPaths();
  try {
    fs.writeFileSync(k.txt, 'old-password\n');
    let generated = 0;
    assert.throws(
      () => ensureKeystore(null, { keystore: k.keystore, txt: k.txt, generate() { generated += 1; } }),
      /keystore\.jks/);
    assert.equal(generated, 0, '不能生成新密钥：新密钥签的安装包无法覆盖手机上已装的那个');
    assert.equal(fs.readFileSync(k.txt, 'utf8'), 'old-password\n', '原密码文件不能被覆盖');
    assert.ok(!fs.existsSync(k.keystore));
  } finally { k.cleanup(); }
});

test('签名密钥：密码文件是空的时报错', () => {
  const k = keyPaths();
  try {
    fs.writeFileSync(k.keystore, 'old-key');
    fs.writeFileSync(k.txt, '\n');
    assert.throws(() => ensureKeystore(null, { keystore: k.keystore, txt: k.txt, generate() { throw new Error('不应生成'); } }), /空的/);
  } finally { k.cleanup(); }
});

test('签名密钥：两样都没有时生成，不留临时文件', () => {
  const k = keyPaths();
  try {
    const seen = [];
    const pw = ensureKeystore(null, {
      keystore: k.keystore,
      txt: k.txt,
      generate(password, target) { seen.push(target); fs.writeFileSync(target, 'new-key:' + password); },
    });
    assert.match(pw, /^[A-Za-z0-9]{32}$/);
    assert.deepEqual(seen, [k.keystore + '.tmp'], '应先生成到临时文件');
    assert.equal(fs.readFileSync(k.keystore, 'utf8'), 'new-key:' + pw);
    assert.equal(fs.readFileSync(k.txt, 'utf8'), pw + '\n');
    assert.deepEqual(fs.readdirSync(k.dir).sort(), ['keystore.jks', 'keystore.txt']);
  } finally { k.cleanup(); }
});

test('签名密钥：生成失败时不留半成品', () => {
  const k = keyPaths();
  try {
    assert.throws(() => ensureKeystore(null, {
      keystore: k.keystore,
      txt: k.txt,
      generate(password, target) { fs.writeFileSync(target, 'half'); throw new Error('keytool 失败'); },
    }), /keytool 失败/);
    assert.deepEqual(fs.readdirSync(k.dir), [], '失败后不应留下任何文件');
  } finally { k.cleanup(); }
});

// ---------- 残留的临时目录 ----------

test('清理残留：只删自己留下的、已经过了一小时的临时目录', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-stale-'));
  try {
    const now = Date.now();
    const twoHoursAgo = new Date(now - 2 * 3600 * 1000);
    const old = path.join(base, 'diet-apk-old');
    const fresh = path.join(base, 'diet-apk-fresh');
    const other = path.join(base, 'other-dir');
    for (const d of [old, fresh, other]) {
      fs.mkdirSync(d);
      fs.writeFileSync(path.join(d, 'x'), 'x');
    }
    fs.writeFileSync(path.join(base, 'diet-apk-file.txt'), 'x');
    fs.utimesSync(old, twoHoursAgo, twoHoursAgo);
    fs.utimesSync(fresh, new Date(now), new Date(now));
    fs.utimesSync(other, twoHoursAgo, twoHoursAgo);

    const removed = cleanStaleTemp(now, base);
    assert.deepEqual(removed.map((p) => path.basename(p)), ['diet-apk-old']);
    assert.ok(!fs.existsSync(old));
    assert.ok(fs.existsSync(fresh), '正在用的临时目录不能删');
    assert.ok(fs.existsSync(other), '别人的目录不能删');
    assert.ok(fs.existsSync(path.join(base, 'diet-apk-file.txt')), '同名的文件不是目录，不能删');
    assert.deepEqual(cleanStaleTemp(now, base), [], '没有可删的了');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('清理残留：目录不存在时不抛错', () => {
  assert.deepEqual(cleanStaleTemp(Date.now(), path.join(os.tmpdir(), 'diet-stale-不存在-' + process.pid)), []);
});

// ---------- 系统平台 ----------

test('系统平台：必须是 API 33，缺了要说清楚怎么装', () => {
  const sdk = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-sdk-'));
  try {
    assert.throws(() => findPlatform(sdk), /android-33/);
    assert.throws(() => findPlatform(sdk), /sdkmanager/);

    // 只有更高的平台也不行：代码用到了 API 33 才有的接口，而更高的平台能否被 JDK 8 编译没法确认
    const newer = path.join(sdk, 'platforms', 'android-34', 'android.jar');
    fs.mkdirSync(path.dirname(newer), { recursive: true });
    fs.writeFileSync(newer, 'x');
    assert.throws(() => findPlatform(sdk), /android-33/);

    const jar = path.join(sdk, 'platforms', 'android-33', 'android.jar');
    fs.mkdirSync(path.dirname(jar), { recursive: true });
    fs.writeFileSync(jar, 'x');
    assert.equal(findPlatform(sdk), jar);
  } finally {
    fs.rmSync(sdk, { recursive: true, force: true });
  }
});
