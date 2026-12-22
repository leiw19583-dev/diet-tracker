'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { before, after } = require('node:test');
const { execFileSync } = require('node:child_process');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

// 各测试文件是并行跑的，dist/index.html 会被别的测试重新生成。
// 这里自己打包一份到临时文件，不依赖别的测试，也就不受先后顺序影响。
let built;
let workDir;
before(() => {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'diet-build-'));
  const out = path.join(workDir, 'index.html');
  execFileSync(process.execPath, [path.join(ROOT, 'build.js'), out], { encoding: 'utf8' });
  built = fs.readFileSync(out, 'utf8');
});
after(() => {
  // 测试结束删掉临时目录，否则每跑一次就在系统临时目录里留一个。
  // 这台电脑的 Node 上 rmSync 对单个文件会悄悄失败，所以先 unlink 再 rmdir。
  if (!workDir) return;
  try { fs.unlinkSync(path.join(workDir, 'index.html')); } catch (e) { /* 已不存在 */ }
  try { fs.rmdirSync(workDir); } catch (e) { /* 已不存在 */ }
});

function pngInfo(file) {
  const buf = fs.readFileSync(path.join(ROOT, file));
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.subarray(0, 8).equals(sig), file + ' 不是 PNG');
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  assert.equal(buf.subarray(buf.length - 8, buf.length - 4).toString('ascii'), 'IEND', file + ' 应以 IEND 结尾');
  return { width, height, bitDepth, colorType, bytes: buf.length };
}

test('图标：两个 PNG 存在、尺寸正确', () => {
  for (const [file, size] of [['icons/icon-192.png', 192], ['icons/icon-512.png', 512]]) {
    assert.ok(exists(file), '缺少 ' + file);
    const info = pngInfo(file);
    assert.equal(info.width, size, file + ' 宽');
    assert.equal(info.height, size, file + ' 高');
    assert.equal(info.bitDepth, 8);
    assert.equal(info.colorType, 6, '应为带透明通道的 RGBA');
    assert.ok(info.bytes > 300 && info.bytes < 60000, file + ' 大小异常：' + info.bytes);
  }
});

test('图标：都从 source.png 生成，源图存在且足够大', () => {
  assert.ok(exists('icons/source.png'), '缺少 icons/source.png（生成图标的源图）');
  const info = pngInfo('icons/source.png');
  assert.ok(info.width >= 512 && info.height >= 512, '源图应不小于 512 像素，实际 ' + info.width + '×' + info.height);
  // 网页图标由脚本从源图生成：先居中再缩放。这里用同样的步骤算一遍，和磁盘上的文件逐字节比对
  const { decodePNG, resize, encodePNG, cornerColor, findSubject, centerOnSquare } = require('../scripts/make-icons.js');
  const source = decodePNG(fs.readFileSync(path.join(ROOT, 'icons/source.png')));
  const { color, uniform } = cornerColor(source);
  const master = centerOnSquare(source, color, uniform ? findSubject(source, color) : null);
  for (const [file, size] of [['icons/icon-192.png', 192], ['icons/icon-512.png', 512]]) {
    const expected = encodePNG(resize(master, size, size));
    const actual = fs.readFileSync(path.join(ROOT, file));
    assert.ok(actual.equals(expected), file + ' 与源图缩放后的结果不一致（重新运行 node scripts/make-icons.js）');
  }
  // 不再使用的旧文件不应留在仓库里
  for (const old of ['icons/icon.svg', 'android/res/drawable/ic_launcher_foreground.xml', 'android/res/mipmap/ic_launcher.png']) {
    assert.ok(!exists(old), '旧图标文件应已删除：' + old);
  }
});

test('清单：合法 JSON，引用的图标都存在', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'wahaw');
  assert.equal(m.short_name, 'wahaw');
  assert.equal(m.display, 'standalone');
  assert.equal(m.lang, 'zh-CN');
  assert.ok(m.icons.length >= 2);
  for (const icon of m.icons) {
    assert.ok(exists(icon.src), '清单引用的图标不存在：' + icon.src);
  }
});

test('离线缓存：缓存清单里的文件都存在', () => {
  const sw = read('sw.js');
  const list = sw.match(/FILES\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(list, 'sw.js 里应有 FILES 清单');
  const files = list[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  assert.ok(files.includes('./index.html'));
  assert.ok(files.includes('./css/style.css'));
  for (const f of files) {
    if (f === './') continue;
    assert.ok(exists(f), '缓存清单里的文件不存在：' + f);
  }
  for (const f of ['index.html', 'css/style.css', 'js/core.js', 'js/foods.js', 'js/dishes.js', 'js/chains.js', 'js/store.js', 'js/chart.js', 'js/bridge.js', 'js/lookup.js', 'js/photos.js', 'js/app.js']) {
    assert.ok(files.includes('./' + f), '缓存清单漏了 ' + f);
  }
  // 页面里用 <script> 引入的每个脚本都必须缓存，否则断网打开时页面会报错
  const html = read('index.html');
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
    assert.ok(files.includes('./' + m[1]), '页面引用的脚本没有进缓存清单：' + m[1]);
  }
});

test('打包：单文件不引用外部脚本和样式', () => {
  const html = built;
  assert.ok(!/<script[^>]+src=/.test(html), '不应有 <script src>');
  assert.ok(!/<link[^>]+rel="stylesheet"/.test(html), '不应有外部样式表');
  assert.ok(!html.includes('href="manifest.webmanifest"'), '单文件不应引用清单');
  assert.ok(!html.includes('href="icons/'), '单文件不应引用 icons/ 下的文件');
  assert.ok(html.includes('<style>'), '样式应已内联');
  assert.ok(html.includes('rel="apple-touch-icon" href="data:image/png;base64,'), '主屏幕图标应已内联');
});

test('打包：十个脚本都已内联且能编译', () => {
  const html = built;
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 10, '应有 10 段内联脚本，实际 ' + scripts.length);
  for (const [i, code] of scripts.entries()) {
    assert.doesNotThrow(() => new Function(code), '第 ' + (i + 1) + ' 段脚本无法编译');
  }
  const all = scripts.join('\n');
  for (const name of ['Core', 'Foods', 'Dishes', 'Chains', 'Store', 'Chart', 'Bridge', 'Lookup', 'Photos']) {
    assert.ok(all.includes('root.' + name + ' = factory'), '缺少 ' + name + ' 的定义');
  }
  assert.ok(all.includes("navigator.serviceWorker.register('sw.js')"), '缺少界面脚本');
});

test('打包：样式完整内联，页面文字与源文件一致', () => {
  const html = built;
  const css = read('css/style.css');
  assert.ok(html.includes(css.trim()), '内联样式应与 css/style.css 一致');
  for (const text of ['记录', '体重', '食物库', '设置', '添加饮食']) {
    assert.ok(html.includes(text), '缺少文字：' + text);
  }
});
