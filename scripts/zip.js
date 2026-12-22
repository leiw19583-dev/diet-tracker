/* 极简 ZIP 读写。打包时要把 classes.dex 放进 aapt2 产出的安装包，系统里没有通用的 zip 命令，
   JDK 的 jar 会不会往包里加清单文件不确定，所以这里自己读写，只支持「存储」和「压缩」两种方式。 */
'use strict';
const zlib = require('node:zlib');

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;
const UTF8_FLAG = 0x0800;

// CRC-32（ZIP 用的多项式）。自己算而不是用 zlib.crc32：后者要 Node 22.2 才有，
// 旧一点的 Node 上打包会在合并 dex 那一步报「不是函数」。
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

function findEocd(buf) {
  const min = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  throw new Error('不是 ZIP 文件（找不到目录结尾）');
}

// 读出目录：[{ name, method, flags, crc, compSize, uncompSize, offset, madeBy, extAttr }]
function listEntries(buf) {
  const e = findEocd(buf);
  const total = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = [];
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(p) !== CEN_SIG) throw new Error('ZIP 目录项损坏');
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    out.push({
      name: buf.subarray(p + 46, p + 46 + nameLen).toString('utf8'),
      madeBy: buf.readUInt16LE(p + 4),
      flags: buf.readUInt16LE(p + 8),
      method: buf.readUInt16LE(p + 10),
      time: buf.readUInt16LE(p + 12),
      date: buf.readUInt16LE(p + 14),
      crc: buf.readUInt32LE(p + 16),
      compSize: buf.readUInt32LE(p + 20),
      uncompSize: buf.readUInt32LE(p + 24),
      extAttr: buf.readUInt32LE(p + 38),
      offset: buf.readUInt32LE(p + 42),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

// 取出一个条目解压后的内容
function readEntry(buf, entry) {
  const o = entry.offset;
  if (buf.readUInt32LE(o) !== LOC_SIG) throw new Error('ZIP 文件头损坏：' + entry.name);
  const nameLen = buf.readUInt16LE(o + 26);
  const extraLen = buf.readUInt16LE(o + 28);
  const start = o + 30 + nameLen + extraLen;
  const data = buf.subarray(start, start + entry.compSize);
  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) return zlib.inflateRawSync(data);
  throw new Error('不支持的压缩方式 ' + entry.method + '：' + entry.name);
}

// 读整个包：Map<名字, { ...目录项, data: 解压后的内容 }>
function readZip(buf) {
  const map = new Map();
  for (const entry of listEntries(buf)) {
    if (map.has(entry.name)) throw new Error('ZIP 里有重名条目：' + entry.name);
    map.set(entry.name, Object.assign({}, entry, { data: readEntry(buf, entry) }));
  }
  return map;
}

// 写一个包。parts 的每一项：
//   { name, method: 0|8, crc, uncomp, comp }   comp 是「已经压缩好」的字节，原样写入
//   或 { name, data }                          未压缩的内容，由这里压好
function writeZip(parts) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const raw of parts) {
    const part = raw.data
      ? { name: raw.name, method: 8, crc: crc32(raw.data), uncomp: raw.data.length, comp: zlib.deflateRawSync(raw.data, { level: 9 }) }
      : raw;
    if (part.method !== 0 && part.method !== 8) throw new Error('不支持的压缩方式：' + part.name);
    const nameBuf = Buffer.from(part.name, 'utf8');
    const madeBy = raw.madeBy === undefined ? 20 : raw.madeBy;
    const extAttr = raw.extAttr === undefined ? 0 : raw.extAttr;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOC_SIG, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(part.method, 8);
    local.writeUInt16LE(part.time || 0, 10);
    local.writeUInt16LE(part.date || 0x0021, 12);
    local.writeUInt32LE(part.crc >>> 0, 14);
    local.writeUInt32LE(part.comp.length, 18);
    local.writeUInt32LE(part.uncomp, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, part.comp);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(CEN_SIG, 0);
    cen.writeUInt16LE(madeBy, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(UTF8_FLAG, 8);
    cen.writeUInt16LE(part.method, 10);
    cen.writeUInt16LE(part.time || 0, 12);
    cen.writeUInt16LE(part.date || 0x0021, 14);
    cen.writeUInt32LE(part.crc >>> 0, 16);
    cen.writeUInt32LE(part.comp.length, 20);
    cen.writeUInt32LE(part.uncomp, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt16LE(0, 30);
    cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34);
    cen.writeUInt16LE(0, 36);
    cen.writeUInt32LE(extAttr >>> 0, 38);
    cen.writeUInt32LE(offset, 42);
    centrals.push(cen, nameBuf);

    offset += local.length + nameBuf.length + part.comp.length;
  }

  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(EOCD_SIG, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(parts.length, 8);
  eocd.writeUInt16LE(parts.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, cd, eocd]);
}

module.exports = { crc32, listEntries, readEntry, readZip, writeZip };
