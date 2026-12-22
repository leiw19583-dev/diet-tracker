'use strict';
// 连锁店菜品库：官方值照录、估算值由配料加总。真实数据（Chains.ITEMS）要过这里所有的检查。
const test = require('node:test');
const assert = require('node:assert/strict');
const Chains = require('../js/chains.js');
const Foods = require('../js/foods.js');

const byId = (id) => Foods.BUILTIN.filter((f) => f.id === id)[0];

const brands = [{ id: 'b1', name: '测试品牌' }];
const items = [
  { id: 'official1', brand: 'b1', name: '官方菜品', grams: 200, official: { kcal: 500, p: 20, c: 60, f: 18, url: 'https://example.com/x', date: '2026-12-22' } },
  { id: 'est1', brand: 'b1', name: '估算菜品', parts: [['rice', 150], ['egg', 50]] },
];
const foods = Chains.build(items, brands);

test('连锁库：官方条目按每份重量换算成每 100 克', () => {
  assert.equal(foods.length, 2);
  const f = foods[0];
  assert.equal(f.id, 'chain_official1');
  assert.equal(f.name, '测试品牌 官方菜品');
  assert.equal(f.brand, '测试品牌');
  assert.equal(f.category, '连锁餐饮');
  assert.equal(f.unit.name, '份');
  assert.equal(f.unit.grams, 200);
  assert.equal(f.kcal, 250);
  assert.equal(f.p, 10);
  assert.equal(f.c, 30);
  assert.equal(f.f, 9);
  assert.equal(f.custom, false);
  assert.equal(f.chain.origin, 'official');
  assert.equal(f.chain.url, 'https://example.com/x');
  assert.equal(f.chain.date, '2026-12-22');
});

test('连锁库：估算条目等于配料加总', () => {
  const f = foods[1];
  const rice = byId('rice');
  const egg = byId('egg');
  const kcal = rice.kcal * 1.5 + egg.kcal * 0.5;
  assert.equal(f.id, 'chain_est1');
  assert.equal(f.name, '测试品牌 估算菜品');
  assert.equal(f.unit.grams, 200);
  assert.ok(Math.abs(f.kcal - Math.round(kcal / 200 * 100 * 10) / 10) < 0.11);
  assert.ok(Math.abs(f.p - Math.round((rice.p * 1.5 + egg.p * 0.5) / 200 * 100 * 10) / 10) < 0.11);
  assert.equal(f.chain.origin, 'estimate');
  assert.deepEqual(f.chain.parts, [{ name: '米饭', grams: 150 }, { name: '鸡蛋', grams: 50 }]);
});

test('连锁库：有问题的数据报出来', () => {
  const bad = [
    { id: 'x1', brand: '不存在', name: '品牌不对', parts: [['rice', 100]] },
    { id: 'x2', brand: 'b1', name: '配料不存在', parts: [['no_such_food', 100]] },
    { id: 'x3', brand: 'b1', name: '没有数值' },
    { id: 'x4', brand: 'b1', name: '官方缺来源', grams: 100, official: { kcal: 100, p: 1, c: 1, f: 1 } },
    { id: 'x5', brand: 'b1', name: '克数不对', grams: 0, official: { kcal: 100, p: 1, c: 1, f: 1, url: 'u', date: 'd' } },
    { id: 'x5', brand: 'b1', name: '重复的 id', parts: [['rice', 100]] },
    { id: 'x6', brand: 'b1', name: '热量离谱', grams: 100, official: { kcal: 5000, p: 1, c: 1, f: 1, url: 'u', date: 'd' } },
    { id: 'x7', brand: 'b1', name: '配料克数不对', parts: [['rice', -5]] },
  ];
  const problems = Chains.validate(bad, brands);
  const text = problems.join('\n');
  assert.ok(problems.length >= 7, '应报出多处问题：\n' + text);
  for (const kw of ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7']) assert.ok(text.includes(kw), '没提到 ' + kw + '：\n' + text);
  assert.deepEqual(Chains.validate(items, brands), []);
});

test('连锁库：真实数据全部通过检查，且 id 不和内置食物冲突', () => {
  assert.ok(Array.isArray(Chains.ITEMS));
  assert.ok(Array.isArray(Chains.BRANDS));
  const problems = Chains.validate(Chains.ITEMS, Chains.BRANDS);
  assert.deepEqual(problems, [], problems.join('\n'));
  const builtinIds = new Set(Foods.BUILTIN.map((f) => f.id));
  for (const f of Chains.foods()) {
    assert.ok(!builtinIds.has(f.id), 'id 和内置食物冲突：' + f.id);
    assert.ok(f.kcal >= 0 && f.kcal <= 1000);
    assert.ok(f.p >= 0 && f.p <= 100 && f.c >= 0 && f.c <= 100 && f.f >= 0 && f.f <= 100);
    assert.ok(f.unit.grams > 0 && f.unit.grams <= 2000);
  }
});
