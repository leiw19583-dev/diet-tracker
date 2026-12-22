'use strict';
// 图标脚本的测试。
// 图标是位图（从 icons/source.png 生成），这里验证脚本的几何判断：
// 找到主体、移到正中、主体落在安卓桌面图标的安全区内；以及每个产物确实是从源图生成的。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const icons = require('../scripts/make-icons.js');
const { decodePNG, encodePNG, resize, cornerColor, findSubject, centerOnSquare, subjectReach,
  outputs, SOURCE, ADAPTIVE_DP, SAFE_DP } = icons;

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const WHITE = [255, 255, 255, 255];

// ---- 造图用的小工具 ----

function solid(width, height, color) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(color, i * 4);
  return { width, height, data };
}

function paintEllipse(img, cx, cy, rx, ry, color) {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) img.data.set(color, (y * img.width + x) * 4);
    }
  }
}

function masterOf(img) {
  const { color, uniform } = cornerColor(img);
  const box = uniform ? findSubject(img, color) : null;
  return centerOnSquare(img, color, box);
}

function pixel(img, x, y) {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]];
}

// ---- 解码与编码 ----

test('解码：编码后再解码，像素逐字节相同', () => {
  const img = solid(37, 23, [10, 20, 30, 255]);
  paintEllipse(img, 10, 8, 6, 4, [200, 100, 50, 128]);
  const back = decodePNG(encodePNG(img));
  assert.equal(back.width, 37);
  assert.equal(back.height, 23);
  assert.ok(back.data.equals(img.data));
});

test('解码：不是 PNG、或者是不支持的格式时报错', () => {
  assert.throws(() => decodePNG(Buffer.from('not a png')), /不是 PNG/);
  // 隔行的 PNG：改一下 IHDR 的隔行标记
  const png = encodePNG(solid(4, 4, WHITE));
  png[8 + 8 + 12] = 1;
  assert.throws(() => decodePNG(png), /非隔行/);
});

test('解码：三种过滤方式都能还原', () => {
  // 真实的 PNG 每一行会用不同的过滤方式；这里手工造一张用到全部四种的图
  const w = 9, h = 6;
  const img = solid(w, h, [0, 0, 0, 255]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.data.set([(x * 37 + y * 11) & 255, (x * 5 + y * 91) & 255, (x + y * 3) & 255, 255], (y * w + x) * 4);
  const back = decodePNG(encodePNG(img));
  assert.ok(back.data.equals(img.data));
});

// ---- 主体与背景 ----

test('源图：能解码，背景是纯色，能找到主体', () => {
  const src = decodePNG(fs.readFileSync(SOURCE));
  assert.ok(src.width >= 512 && src.height >= 512, '源图应不小于 512 像素');
  const { color, uniform } = cornerColor(src);
  assert.equal(uniform, true, '源图四角应是同一种颜色');
  const box = findSubject(src, color);
  assert.ok(box, '源图里应能找到主体');
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  assert.ok(w > src.width * 0.2 && h > src.height * 0.2, '主体不应太小：' + w + '×' + h);
  assert.ok(w < src.width * 0.9 && h < src.height * 0.9, '主体不应占满画布：' + w + '×' + h);
  assert.ok(box.y0 > 0 && box.y1 < src.height - 1, '主体不应贴到画布上下边缘');
});

test('居中：主体不在正中的图，居中后主体中心落在画布中心', () => {
  // 主体偏右下
  const img = solid(200, 160, WHITE);
  paintEllipse(img, 150, 120, 30, 40, [30, 40, 50, 255]);
  const { color } = cornerColor(img);
  const before = findSubject(img, color);
  assert.ok(Math.abs(before.cx - 100) > 20 && Math.abs(before.cy - 80) > 20, '测试图的主体应明显偏离中心');

  const out = centerOnSquare(img, color, before);
  assert.equal(out.width, 200, '画布应取长边');
  assert.equal(out.height, 200);
  const after = findSubject(out, color);
  assert.ok(Math.abs(after.cx - 100) <= 1 && Math.abs(after.cy - 100) <= 1,
    '主体中心应在 (100,100)，实际 (' + after.cx + ',' + after.cy + ')');
  // 主体本身没有变形：宽高和原来一样
  assert.equal(after.x1 - after.x0, before.x1 - before.x0);
  assert.equal(after.y1 - after.y0, before.y1 - before.y0);
});

test('居中：主体超出一侧时，那一侧用背景色补齐，不留黑边', () => {
  const img = solid(100, 100, WHITE);
  paintEllipse(img, 50, 20, 25, 15, [30, 40, 50, 255]); // 靠上
  const { color } = cornerColor(img);
  const out = centerOnSquare(img, color, findSubject(img, color));
  assert.equal(out.width, 100);
  assert.equal(out.height, 100);
  assert.deepEqual(pixel(out, 5, 5), WHITE, '左上角应是背景色');
  assert.deepEqual(pixel(out, 95, 95), WHITE, '原来主体所在的下方现在是背景色');
  assert.deepEqual(pixel(out, 50, 50), [30, 40, 50, 255], '主体应在正中');
});

test('安全区：源图的主体在安卓桌面图标的安全区内', () => {
  const src = decodePNG(fs.readFileSync(SOURCE));
  const master = masterOf(src);
  const box = findSubject(master, cornerColor(master).color);
  const reach = subjectReach(master, cornerColor(master).color, box) * ADAPTIVE_DP;
  assert.ok(reach > 10, '主体不应太小：' + reach.toFixed(1));
  assert.ok(reach <= SAFE_DP, '主体离中心最远 ' + reach.toFixed(1) + '，超出自适应图标安全区 ' + SAFE_DP);
});

test('安全区：主体太大时能被算出来', () => {
  const img = solid(400, 400, WHITE);
  paintEllipse(img, 200, 200, 170, 180, [30, 40, 50, 255]);
  const master = masterOf(img);
  const { color } = cornerColor(master);
  const reach = subjectReach(master, color, findSubject(master, color)) * ADAPTIVE_DP;
  assert.ok(reach > SAFE_DP, '这么大的主体应超出安全区，实际 ' + reach.toFixed(1));
});

test('背景不是纯色时不做居中（避免把渐变背景裁坏）', () => {
  const img = solid(120, 120, WHITE);
  for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) img.data.set([255 - x, 255 - x, 255 - x, 255], (y * 120 + x) * 4);
  paintEllipse(img, 90, 90, 12, 12, [30, 40, 50, 255]);
  const { uniform } = cornerColor(img);
  assert.equal(uniform, false);
  const out = centerOnSquare(img, cornerColor(img).color, null);
  assert.ok(out.data.equals(img.data), '不居中时输出应与源图完全相同');
});

// ---- 缩放 ----

test('缩放：尺寸正确，颜色基本不变', () => {
  const img = solid(100, 100, WHITE);
  paintEllipse(img, 50, 50, 30, 30, [30, 40, 50, 255]);
  const small = resize(img, 25, 25);
  assert.equal(small.width, 25);
  assert.equal(small.height, 25);
  const c = pixel(small, 12, 12);
  assert.deepEqual(c, [30, 40, 50, 255], '正中的颜色应保持');
  const e = pixel(small, 0, 0);
  assert.ok(e.every((v) => v >= 250), '角落应接近白色');
  // 圆的边缘落在缩放后的像素格子里时，应是两种颜色的混合，不应出现锯齿。
  // 不写死坐标（不同缩放比例下边缘位置不同），而是统计有没有介于两者之间的像素。
  let mixed = 0;
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
    const r = pixel(small, x, y)[0];
    if (r > 60 && r < 250) mixed++;
  }
  assert.ok(mixed >= 4, '圆的边缘应有混合色像素，实际 ' + mixed + ' 个');
});

test('缩放：透明区域缩放后仍然透明', () => {
  const img = solid(80, 80, [0, 0, 0, 0]);
  paintEllipse(img, 40, 40, 20, 20, [30, 40, 50, 255]);
  const small = resize(img, 16, 16);
  assert.equal(pixel(small, 0, 0)[3], 0, '角落应完全透明');
  assert.equal(pixel(small, 8, 8)[3], 255, '正中应完全不透明');
});

// ---- 产物 ----

test('产物：清单里列出的每个文件都存在，尺寸正确，且确实是从源图生成的', () => {
  const master = masterOf(decodePNG(fs.readFileSync(SOURCE)));
  const list = outputs();
  assert.equal(list.length, 12, '网页 2 个 + 安卓 5 种密度 × 2 个');
  for (const o of list) {
    const file = path.join(ROOT, o.file);
    assert.ok(fs.existsSync(file), '缺少 ' + o.file + '（运行 node scripts/make-icons.js）');
    const bytes = fs.readFileSync(file);
    assert.ok(bytes.subarray(0, 8).equals(PNG_SIG), o.file + ' 应是 PNG');
    assert.equal(bytes.readUInt32BE(16), o.size, o.file + ' 宽度');
    assert.equal(bytes.readUInt32BE(20), o.size, o.file + ' 高度');
    assert.ok(bytes.equals(encodePNG(resize(master, o.size, o.size))),
      o.file + ' 与源图缩放后的结果不一致（重新运行 node scripts/make-icons.js）');
  }
});

test('产物：安卓自适应图标的底色取自源图的背景色；不再有旧图标文件', () => {
  const { color } = cornerColor(decodePNG(fs.readFileSync(SOURCE)));
  const hex = '#' + color.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const xml = fs.readFileSync(path.join(ROOT, 'android/res/values/icon_background.xml'), 'utf8');
  assert.match(xml, new RegExp('<color name="ic_launcher_background">' + hex + '</color>'));
  assert.ok(!fs.existsSync(path.join(ROOT, 'android/res/values/colors.xml')) ||
    !/ic_launcher_background/.test(fs.readFileSync(path.join(ROOT, 'android/res/values/colors.xml'), 'utf8')),
    '底色只应在 icon_background.xml 里定义一次');
  for (const old of ['icons/icon.svg', 'android/res/drawable/ic_launcher_foreground.xml', 'android/res/mipmap/ic_launcher.png']) {
    assert.ok(!fs.existsSync(path.join(ROOT, old)), '旧图标文件应已删除：' + old);
  }
});

test('产物：自适应图标的前景整张不透明（底色由系统另画一层）', () => {
  const fg = decodePNG(fs.readFileSync(path.join(ROOT, 'android/res/mipmap-xhdpi/ic_launcher_foreground.png')));
  for (let i = 3; i < fg.data.length; i += 4) {
    if (fg.data[i] !== 255) assert.fail('前景里有透明像素，会透出系统画的底色');
  }
});
