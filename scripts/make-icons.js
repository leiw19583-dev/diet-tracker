/* 从 icons/source.png 生成所有图标。只用 Node 自带模块。

   用法：node scripts/make-icons.js

   产物：
     icons/icon-192.png、icons/icon-512.png            网页版
     android/res/mipmap-<密度>/ic_launcher.png           安卓 7.0–8.0 用的方形图标
     android/res/mipmap-<密度>/ic_launcher_foreground.png 安卓 8.0 以上自适应图标的前景
     android/res/values/icon_background.xml               自适应图标的底色（取自源图的背景色）

   源图要求：8 位 RGB 或 RGBA、非隔行的 PNG，主体画在纯色背景上。
   脚本只把主体移到画布正中，不改变图案本身。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'icons', 'source.png');
const WEB_SIZES = [192, 512];
// 安卓各密度的倍数：mdpi = 1，xxxhdpi = 4
const DENSITIES = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]];
const LEGACY_DP = 48; // 方形图标
const ADAPTIVE_DP = 108; // 自适应图标的画布
const SAFE_DP = 33; // 自适应图标的安全区半径：任何形状的遮罩都不会切到这里以内
const BACKGROUND_TOLERANCE = 12; // 和背景色相差不超过这个值的像素算背景
const OLD_FILES = [
  path.join(ROOT, 'icons', 'icon.svg'),
  path.join(ROOT, 'android', 'res', 'mipmap', 'ic_launcher.png'),
  path.join(ROOT, 'android', 'res', 'drawable', 'ic_launcher_foreground.xml'),
];

// ---------- PNG 解码（8 位 RGB / RGBA，非隔行） ----------

function paeth(a, b, c) {
  const p = Math.abs(b - c);
  const q = Math.abs(a - c);
  const r = Math.abs(a + b - 2 * c);
  return p <= q && p <= r ? a : q <= r ? b : c;
}

function decodePNG(buf) {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('不是 PNG 文件');
  let p = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  let interlace = 0;
  const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const name = buf.toString('latin1', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (name === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8];
      type = data[9];
      interlace = data[12];
    } else if (name === 'IDAT') {
      idat.push(data);
    } else if (name === 'IEND') {
      break;
    }
    p += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2) || interlace !== 0) {
    throw new Error('源图需为 8 位的 RGB 或 RGBA、非隔行 PNG' +
      '（当前：位深 ' + depth + '、颜色类型 ' + type + '、隔行 ' + interlace + '）。请用画图工具另存为普通 PNG 后重试。');
  }
  const bpp = type === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  if (raw.length < (stride + 1) * height) throw new Error('源图数据不完整');
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const row = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? row[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) v += paeth(a, b, c);
      row[x] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const s = x * bpp;
      out[o] = row[s];
      out[o + 1] = row[s + 1];
      out[o + 2] = row[s + 2];
      out[o + 3] = bpp === 4 ? row[s + 3] : 255;
    }
    prev = row;
  }
  return { width, height, data: out };
}

// ---------- PNG 编码（RGBA，8 位） ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(img) {
  const { width, height, data } = img;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // 每行的过滤类型：不压缩
    data.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 位深
  ihdr[9] = 6; // 颜色类型：RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- 主体与背景 ----------

function differs(img, o, bg, tolerance) {
  return Math.abs(img.data[o] - bg[0]) > tolerance ||
    Math.abs(img.data[o + 1] - bg[1]) > tolerance ||
    Math.abs(img.data[o + 2] - bg[2]) > tolerance;
}

// 四角的颜色。四个角不一致说明背景不是纯色。
function cornerColor(img) {
  const { width: w, height: h, data } = img;
  const at = (x, y) => [data[(y * w + x) * 4], data[(y * w + x) * 4 + 1], data[(y * w + x) * 4 + 2], data[(y * w + x) * 4 + 3]];
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  const uniform = corners.every((c) => Math.abs(c[0] - corners[0][0]) <= BACKGROUND_TOLERANCE &&
    Math.abs(c[1] - corners[0][1]) <= BACKGROUND_TOLERANCE &&
    Math.abs(c[2] - corners[0][2]) <= BACKGROUND_TOLERANCE);
  return { color: corners[0], uniform };
}

// 主体（非背景像素）的包围盒。每行、每列至少有 minCount 个非背景像素才算数，
// 这样角落里的一个杂点不会把包围盒撑大。
function findSubject(img, bg, tolerance = BACKGROUND_TOLERANCE, minCount = 3) {
  const { width, height } = img;
  const cols = new Uint32Array(width);
  const rows = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (differs(img, (y * width + x) * 4, bg, tolerance)) {
        cols[x]++;
        rows[y]++;
      }
    }
  }
  const first = (a) => { for (let i = 0; i < a.length; i++) if (a[i] >= minCount) return i; return -1; };
  const last = (a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] >= minCount) return i; return -1; };
  const x0 = first(cols);
  const y0 = first(rows);
  const x1 = last(cols);
  const y1 = last(rows);
  if (x0 < 0 || y0 < 0) return null;
  return { x0, y0, x1, y1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
}

// 主体离画布中心最远的距离（按画布边长归一化）
function subjectReach(img, bg, box) {
  const { width, height } = img;
  let far = 0;
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      if (differs(img, (y * width + x) * 4, bg, BACKGROUND_TOLERANCE)) {
        far = Math.max(far, Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2));
      }
    }
  }
  return far / Math.max(width, height);
}

// 把主体移到正中的方形画布
function centerOnSquare(img, bg, box) {
  const size = Math.max(img.width, img.height);
  const data = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = bg[0];
    data[i * 4 + 1] = bg[1];
    data[i * 4 + 2] = bg[2];
    data[i * 4 + 3] = 255;
  }
  // 有主体：把主体中心放到画布中心。没有主体（或背景不是纯色）：原图居中。
  const offX = box ? Math.round(size / 2 - box.cx) : Math.round((size - img.width) / 2);
  const offY = box ? Math.round(size / 2 - box.cy) : Math.round((size - img.height) / 2);
  for (let y = 0; y < img.height; y++) {
    const ty = y + offY;
    if (ty < 0 || ty >= size) continue;
    for (let x = 0; x < img.width; x++) {
      const tx = x + offX;
      if (tx < 0 || tx >= size) continue;
      img.data.copy(data, (ty * size + tx) * 4, (y * img.width + x) * 4, (y * img.width + x) * 4 + 4);
    }
  }
  return { width: size, height: size, data };
}

// ---------- 缩放（面积平均，按透明度加权） ----------

function resize(img, dw, dh) {
  const { width: sw, height: sh, data: src } = img;
  const out = Buffer.alloc(dw * dh * 4);
  const xr = sw / dw;
  const yr = sh / dh;
  for (let y = 0; y < dh; y++) {
    const sy0 = y * yr;
    const sy1 = (y + 1) * yr;
    for (let x = 0; x < dw; x++) {
      const sx0 = x * xr;
      const sx1 = (x + 1) * xr;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let ws = 0;
      for (let iy = Math.floor(sy0); iy < Math.min(sh, Math.ceil(sy1)); iy++) {
        const fy = Math.min(sy1, iy + 1) - Math.max(sy0, iy);
        if (fy <= 0) continue;
        for (let ix = Math.floor(sx0); ix < Math.min(sw, Math.ceil(sx1)); ix++) {
          const fx = Math.min(sx1, ix + 1) - Math.max(sx0, ix);
          if (fx <= 0) continue;
          const w = fx * fy;
          const o = (iy * sw + ix) * 4;
          const al = src[o + 3];
          r += src[o] * al * w;
          g += src[o + 1] * al * w;
          b += src[o + 2] * al * w;
          a += al * w;
          ws += w;
        }
      }
      const o = (y * dw + x) * 4;
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
      }
      out[o + 3] = Math.round(a / ws);
    }
  }
  return { width: dw, height: dh, data: out };
}

const hex = (c) => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

// 所有产物：[{ file, size }]
function outputs() {
  const list = WEB_SIZES.map((size) => ({ file: path.join('icons', 'icon-' + size + '.png'), size }));
  for (const [density, k] of DENSITIES) {
    list.push({ file: path.join('android', 'res', 'mipmap-' + density, 'ic_launcher.png'), size: Math.round(LEGACY_DP * k) });
    list.push({ file: path.join('android', 'res', 'mipmap-' + density, 'ic_launcher_foreground.png'), size: Math.round(ADAPTIVE_DP * k) });
  }
  return list;
}

function generate(log) {
  log = log || (() => {});
  const source = decodePNG(fs.readFileSync(SOURCE));
  const { color: bg, uniform } = cornerColor(source);
  const box = uniform ? findSubject(source, bg) : null;
  const notes = [];

  if (!uniform) notes.push('源图四角颜色不一致，背景不是纯色：图标保持原图位置，不做居中。');
  if (uniform && !box) notes.push('源图里没有找到主体：图标保持原图位置，不做居中。');

  const master = centerOnSquare(source, bg, box);
  if (Math.max(...outputs().map((o) => o.size)) > master.width) {
    notes.push('源图只有 ' + master.width + ' 像素，比最大的图标小，放大后会发虚。建议用不小于 512 像素的源图。');
  }

  // 主体在自适应图标安全区里离中心最远多少（按 108 的画布折算）
  const centered = findSubject(master, bg);
  const reach = centered ? subjectReach(master, bg, centered) * ADAPTIVE_DP : 0;
  if (reach > SAFE_DP) {
    notes.push('主体离中心最远 ' + reach.toFixed(1) + '，超出自适应图标的安全区（' + SAFE_DP + '），部分手机桌面会切掉边缘。');
  }

  const written = [];
  for (const o of outputs()) {
    const file = path.join(ROOT, o.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, encodePNG(resize(master, o.size, o.size)));
    written.push(o.file);
  }

  // 自适应图标的底色：和源图的背景同色
  const bgFile = path.join(ROOT, 'android', 'res', 'values', 'icon_background.xml');
  fs.mkdirSync(path.dirname(bgFile), { recursive: true });
  fs.writeFileSync(bgFile,
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<!-- 由 scripts/make-icons.js 生成，请勿手改。取自 icons/source.png 的背景色 -->\n' +
    '<resources>\n' +
    '    <color name="ic_launcher_background">' + hex(bg) + '</color>\n' +
    '</resources>\n');

  // 以前生成的、已经不用的文件。
  // 用 unlinkSync 而不是 rmSync：实测 Node 24.13.0 上 rmSync 删单个文件不报错但文件仍在，
  // 所以删完必须核实文件确实不存在，没删掉不能算成功。
  let removed = 0;
  for (const f of OLD_FILES) {
    if (!fs.existsSync(f)) continue;
    try {
      fs.unlinkSync(f);
    } catch (e) {
      log('注意：旧文件没删掉，请手动删除：' + path.relative(ROOT, f));
      continue;
    }
    if (fs.existsSync(f)) {
      log('注意：旧文件没删掉，请手动删除：' + path.relative(ROOT, f));
      continue;
    }
    removed++;
  }

  log('源图：' + source.width + '×' + source.height + '，背景色 ' + hex(bg));
  if (centered) {
    log('主体：' + (centered.x1 - centered.x0 + 1) + '×' + (centered.y1 - centered.y0 + 1) +
      '，已移到画布正中，离中心最远 ' + reach.toFixed(1) + '（安全区 ' + SAFE_DP + '）');
  }
  log('已生成 ' + written.length + ' 个图标' + (removed ? '，清掉 ' + removed + ' 个旧文件' : ''));
  for (const n of notes) log('注意：' + n);
  return { written, background: hex(bg), centered: !!centered, reach, notes };
}

module.exports = {
  decodePNG, encodePNG, resize, cornerColor, findSubject, centerOnSquare, subjectReach, outputs, generate,
  SOURCE, DENSITIES, LEGACY_DP, ADAPTIVE_DP, SAFE_DP,
};

if (require.main === module) {
  try {
    generate((m) => console.log(m));
  } catch (e) {
    console.error(e.message);
    // 不用 process.exit：Windows 上写往管道的输出还没发完就退出会丢字，错误信息就看不到了
    process.exitCode = 1;
  }
}
