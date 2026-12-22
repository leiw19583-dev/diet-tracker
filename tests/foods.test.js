'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Foods = require('../js/foods.js');
const Core = require('../js/core.js');

const CATS = ['主食', '蛋奶', '肉禽', '水产', '豆制品', '蔬菜', '水果', '坚果', '饮料', '零食', '菜肴', '油脂调味'];
// 酒类靠酒精供能，宏量营养素接近 0，不参与自洽检查
const ALCOHOL = ['啤酒', '白酒', '红酒', '黄酒', '米酒', '葡萄酒'];
// 零热量饮品：只有水、茶、黑咖啡这类确实不含热量的东西可以进这个名单
const ZERO = ['矿泉水', '美式咖啡', '绿茶', '红茶', '乌龙茶', '无糖可乐', '气泡水'];

test('食物库：数量足够', () => {
  assert.ok(Array.isArray(Foods.BUILTIN));
  assert.ok(Foods.BUILTIN.length >= 180, '实际 ' + Foods.BUILTIN.length);
});

test('食物库：分类清单', () => {
  assert.deepEqual(Foods.CATEGORIES, CATS);
});

test('食物库：id 和名称都唯一', () => {
  const ids = new Set();
  const names = new Set();
  for (const f of Foods.BUILTIN) {
    assert.ok(!ids.has(f.id), '重复 id：' + f.id);
    assert.ok(!names.has(f.name), '重复名称：' + f.name);
    ids.add(f.id);
    names.add(f.name);
  }
});

test('食物库：每条字段完整、数值合法', () => {
  for (const f of Foods.BUILTIN) {
    assert.match(f.id, /^[a-z0-9_]+$/, f.name + ' 的 id 格式');
    assert.equal(typeof f.name, 'string');
    assert.ok(f.name.length > 0 && f.name.length <= 20, '名称长度：' + f.name);
    assert.ok(CATS.includes(f.category), f.name + ' 的分类 ' + f.category);
    for (const k of ['kcal', 'p', 'c', 'f']) {
      assert.equal(typeof f[k], 'number', f.name + ' 的 ' + k + ' 应为数字');
      assert.ok(Number.isFinite(f[k]) && f[k] >= 0, f.name + ' 的 ' + k + ' = ' + f[k]);
    }
    assert.ok(f.kcal <= 900, f.name + ' 每 100 克热量过高：' + f.kcal);
    if (ZERO.includes(f.name)) {
      assert.equal(f.kcal, 0, f.name + ' 应为零热量');
      assert.equal(f.p + f.c + f.f, 0, f.name + ' 营养素应为 0');
    } else {
      assert.ok(f.kcal > 0, f.name + ' 热量应为正');
    }
  }
});

test('食物库：每条都有份量单位', () => {
  for (const f of Foods.BUILTIN) {
    assert.ok(f.unit && typeof f.unit === 'object', f.name + ' 缺 unit');
    assert.equal(typeof f.unit.name, 'string');
    assert.ok(f.unit.name.length > 0 && f.unit.name.length <= 6, f.name + ' 单位名：' + f.unit.name);
    assert.equal(typeof f.unit.grams, 'number');
    assert.ok(f.unit.grams > 0 && f.unit.grams <= 2000, f.name + ' 单位克数：' + f.unit.grams);
  }
});

test('食物库：营养素与热量自洽（抓蛋白/碳水/脂肪写反的错）', () => {
  const bad = [];
  for (const f of Foods.BUILTIN) {
    if (ALCOHOL.includes(f.name) || ZERO.includes(f.name)) continue;
    const fromMacros = f.p * 4 + f.c * 4 + f.f * 9;
    const ratio = fromMacros / f.kcal;
    if (ratio < 0.7 || ratio > 1.3) bad.push(f.name + ' 热量 ' + f.kcal + '，营养素折算 ' + fromMacros.toFixed(0));
  }
  assert.deepEqual(bad, []);
});

test('食物库：酒类宏量营养素接近 0 但有热量', () => {
  for (const f of Foods.BUILTIN) {
    if (!ALCOHOL.includes(f.name)) continue;
    assert.ok(f.kcal > 0, f.name);
    assert.ok(f.p + f.c + f.f < f.kcal / 4, f.name + ' 的宏量营养素应远小于热量');
  }
});

test('食物库：必须包含的常见食物', () => {
  const names = new Set(Foods.BUILTIN.map((f) => f.name));
  for (const n of ['米饭', '鸡蛋', '牛奶', '鸡胸肉', '苹果', '西兰花', '美式咖啡', '食用油', '酱油']) {
    assert.ok(names.has(n), '缺少 ' + n);
  }
});

test('食物库：零热量名单之外没有零热量食物', () => {
  for (const f of Foods.BUILTIN) {
    if (ZERO.includes(f.name)) continue;
    assert.ok(f.kcal > 0, f.name + ' 不该是零热量');
  }
});

test('食物库：每个分类都有食物', () => {
  for (const c of CATS) {
    assert.ok(Foods.BUILTIN.some((f) => f.category === c), '分类为空：' + c);
  }
});

test('食物库：几个抽样数值与常识相符', () => {
  const by = (n) => Foods.BUILTIN.find((f) => f.name === n);
  const rice = by('米饭');
  assert.ok(rice.kcal >= 100 && rice.kcal <= 130, '米饭 ' + rice.kcal);
  assert.ok(rice.c > rice.p * 3, '米饭应以碳水为主');
  const egg = by('鸡蛋');
  assert.ok(egg.p >= 11 && egg.p <= 15, '鸡蛋蛋白 ' + egg.p);
  const milk = by('牛奶');
  assert.ok(milk.kcal >= 45 && milk.kcal <= 70, '牛奶 ' + milk.kcal);
  const breast = by('鸡胸肉');
  assert.ok(breast.p >= 20 && breast.p <= 26, '鸡胸肉蛋白 ' + breast.p);
  assert.ok(breast.f <= 5, '鸡胸肉脂肪 ' + breast.f);
  const oil = Foods.BUILTIN.find((f) => f.name.includes('食用油'));
  assert.ok(oil, '应有食用油');
  assert.ok(oil.f >= 95, '食用油脂肪 ' + oil.f);
  assert.ok(oil.unit.grams <= 15, '食用油一份不应超过 15 克');

  const coffee = by('美式咖啡');
  assert.equal(coffee.kcal, 0);
  assert.ok(Core.scaleNutrients(coffee, 300).kcal === 0, '黑咖啡按 300 克算仍是 0');
});

test('食物库：数据表格式没有写错行（每行 8 列）', () => {
  // 直接检查源文件里的数据表，防止括号或逗号漏写导致某一行错位
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/foods.js'), 'utf8');
  const rows = src.match(/^\s*\['[a-z0-9_]+', '[^']+', '[^']+', [\d.]+, [\d.]+, [\d.]+, [\d.]+, '[^']+', [\d.]+\],?\s*$/gm) || [];
  assert.ok(rows.length >= 180, '识别到的数据行数：' + rows.length);
  assert.equal(rows.length, Foods.BUILTIN.length, '源文件行数应与导出条数一致');
});
