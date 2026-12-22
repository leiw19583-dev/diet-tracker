'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Lookup = require('../js/lookup.js');

const fixture = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8'));
const memoryStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
};

test('联网搜索：网址带上查询词和要的字段', () => {
  const url = Lookup.buildUrl('鸡蛋');
  assert.ok(url.startsWith('https://search.openfoodfacts.org/search?'));
  assert.ok(url.includes('q=' + encodeURIComponent('鸡蛋')));
  assert.ok(url.includes('fields=' + encodeURIComponent('code,product_name,brands,nutriments')));
  assert.ok(/page_size=20/.test(url));
});

test('联网搜索：真实返回里的垃圾被过滤掉', () => {
  const jidan = Lookup.parse(fixture('off-jidan.json'));
  const jituifan = Lookup.parse(fixture('off-jituifan.json'));
  assert.ok(jidan.length > 0 && jidan.length <= 15);
  assert.ok(jituifan.length > 0 && jituifan.length <= 15);
  for (const it of jidan.concat(jituifan)) {
    assert.ok(it.name && it.name.length > 0);
    assert.ok(it.kcal >= 0 && it.kcal <= 900, it.name + ' 的热量应在合理范围：' + it.kcal);
    assert.ok(it.unit && it.unit.grams === 100);
    assert.equal(it.online, true);
  }
  const names = (arr) => arr.map((x) => x.name);
  assert.ok(!names(jituifan).includes('盐焗鸡腿'), '没有热量的不应出现');
  assert.ok(!names(jituifan).includes('奥尔良风味鸡肉饭团'), '每 100 克 17495 大卡的离群值应被丢掉');
  assert.ok(!names(jidan).includes('鹹蛋'), '没有热量的不应出现');
  assert.ok(names(jidan).includes('鲜鸡蛋'));
});

test('联网搜索：品牌去掉语言前缀，缺失的蛋白/碳水/脂肪按 0', () => {
  const list = Lookup.parse(fixture('off-jidan.json'));
  const egg = list.find((x) => x.name === '鲜鸡蛋');
  assert.equal(egg.brand, '德青源');
  assert.ok(egg.kcal > 100 && egg.kcal < 200);
  assert.ok(egg.p > 10 && egg.p < 15);
  const ham = Lookup.parse(fixture('off-jituifan.json')).find((x) => x.name === '鸡肉火腿肠58g');
  assert.equal(ham.brand, '双汇');
  assert.ok(ham.kcal > 150 && ham.kcal < 220);
  for (const k of ['p', 'c', 'f']) assert.ok(typeof ham[k] === 'number' && ham[k] >= 0 && ham[k] <= 100);
});

test('联网搜索：同名同品牌同热量的只留一条，最多 15 条', () => {
  const dup = {
    hits: [
      { product_name: '重复食物', brands: '甲牌', code: '111', nutriments: { 'energy-kcal_100g': 100 } },
      { product_name: '重复食物', brands: '甲牌', code: '222', nutriments: { 'energy-kcal_100g': 100 } },
      { product_name: '重复食物', brands: '乙牌', code: '333', nutriments: { 'energy-kcal_100g': 100 } },
    ],
  };
  const list = Lookup.parse(dup);
  assert.equal(list.length, 2);
  const many = { hits: [] };
  for (let i = 0; i < 40; i++) {
    many.hits.push({ product_name: '食物' + i, code: String(1000 + i), nutriments: { 'energy-kcal_100g': 50 + i } });
  }
  assert.equal(Lookup.parse(many).length, 15);
  assert.equal(Lookup.parse({}).length, 0);
  assert.equal(Lookup.parse(null).length, 0);
});

test('联网搜索：同一个词第二次直接用缓存，不再联网', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const fetchText = async (url) => {
    calls++;
    assert.ok(url.startsWith(Lookup.ENDPOINT));
    return JSON.stringify(fixture('off-jidan.json'));
  };
  const L = Lookup.create({ fetchText, storage, minGap: 0 });
  const a = await L.search('鸡蛋');
  assert.equal(calls, 1);
  assert.equal(a.cached, false);
  assert.ok(a.items.length > 0);
  const b = await L.search('鸡蛋');
  assert.equal(calls, 1, '第二次不应再请求');
  assert.equal(b.cached, true);
  assert.deepEqual(b.items, a.items);
  // 换一个实例、同一份存储：缓存还在
  const L2 = Lookup.create({ fetchText, storage, minGap: 0 });
  const c = await L2.search('鸡蛋');
  assert.equal(calls, 1);
  assert.equal(c.cached, true);
  // 查询词前后有空格、大小写不同，算同一个词
  const d = await L2.search('  鸡蛋  ');
  assert.equal(calls, 1);
  assert.equal(d.cached, true);
});

test('联网搜索：联网失败当作搜不到，下次还会重试', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const fetchText = async () => {
    calls++;
    if (calls === 1) throw new Error('HTTP 503');
    return JSON.stringify(fixture('off-jidan.json'));
  };
  const L = Lookup.create({ fetchText, storage, minGap: 0 });
  const a = await L.search('鸡蛋');
  assert.equal(a.error, true);
  assert.deepEqual(a.items, []);
  const b = await L.search('鸡蛋');
  assert.equal(b.error, undefined);
  assert.ok(b.items.length > 0);
  assert.equal(calls, 2);
  // 返回的不是 JSON 也一样处理
  const L2 = Lookup.create({ fetchText: async () => '<html>503</html>', storage: memoryStorage(), minGap: 0 });
  const c = await L2.search('鸡蛋');
  assert.equal(c.error, true);
  assert.deepEqual(c.items, []);
});

test('联网搜索：不到 2 个字不联网', async () => {
  let calls = 0;
  const L = Lookup.create({ fetchText: async () => { calls++; return '{}'; }, storage: memoryStorage(), minGap: 0 });
  const a = await L.search('鸡');
  assert.equal(a.skipped, true);
  assert.equal(calls, 0);
  const b = await L.search('   ');
  assert.equal(b.skipped, true);
  assert.equal(calls, 0);
});

test('联网搜索：两次联网至少隔 6 秒', async () => {
  let t = 0;
  const sleeps = [];
  const env = {
    fetchText: async () => JSON.stringify(fixture('off-jidan.json')),
    storage: memoryStorage(),
    now: () => t,
    sleep: (ms) => { sleeps.push(ms); t += ms; return Promise.resolve(); },
  };
  const L = Lookup.create(env);
  await L.search('鸡蛋');
  assert.equal(sleeps.length, 0, '第一次不用等');
  await L.search('牛奶');
  assert.ok(sleeps.length === 1 && sleeps[0] === 6000, '第二次应等 6 秒，实际：' + JSON.stringify(sleeps));
  await L.search('米饭');
  assert.ok(sleeps.length === 2 && sleeps[1] === 6000);
  // 隔得够久就不用等
  t += 10000;
  await L.search('苹果');
  assert.equal(sleeps.length, 2);
});

test('联网搜索：缓存最多 200 条，最旧的先丢', async () => {
  const storage = memoryStorage();
  let t = 0;
  const L = Lookup.create({
    fetchText: async () => JSON.stringify(fixture('off-jidan.json')),
    storage,
    minGap: 0,
    now: () => t,
    sleep: (ms) => { t += ms; return Promise.resolve(); },
  });
  for (let i = 0; i < 205; i++) {
    t += 1;
    const r = await L.search('词' + i);
    assert.equal(r.cached, false, '每个词第一次都是新查的');
  }
  const saved = JSON.parse(storage.getItem(Lookup.CACHE_KEY));
  assert.equal(Object.keys(saved).length, 200);
  assert.ok(!('词0' in saved));
  assert.ok('词204' in saved);
  // 太久以前的缓存不认（7 天）
  t += 8 * 24 * 3600 * 1000;
  const old = await L.search('词204');
  assert.equal(old.cached, false, '超过 7 天的缓存应重新联网');
});

test('联网搜索：只保留和查询相关的商品', () => {
  // 查询里的每个汉字都要出现在名字里
  assert.equal(Lookup.isRelevant('鲜鸡蛋', '鸡蛋'), true);
  assert.equal(Lookup.isRelevant('黄油鸡蛋卷', '鸡蛋'), true);
  assert.equal(Lookup.isRelevant('皮蛋', '鸡蛋'), false);
  assert.equal(Lookup.isRelevant('鸡肉火腿肠58g', '沙县鸡腿饭'), false);
  assert.equal(Lookup.isRelevant('新奥尔良鸡腿扒', '沙县鸡腿饭'), false);
  // 英文按整词
  assert.equal(Lookup.isRelevant('Vicks Immunity zzzs', 'zzz'), true);
  assert.equal(Lookup.isRelevant('Topcare Zzz Sleep', 'egg'), false);
  assert.equal(Lookup.isRelevant('大鸡蛋2个', '鸡蛋2个'), true, '数字不参与');
});

test('联网搜索：搜「沙县鸡腿饭」不会再返回火腿肠、三明治', async () => {
  const L = Lookup.create({ fetchText: async () => JSON.stringify(fixture('off-jituifan.json')), storage: memoryStorage(), minGap: 0 });
  const r = await L.search('沙县鸡腿饭');
  assert.deepEqual(r.items, []);
  const L2 = Lookup.create({ fetchText: async () => JSON.stringify(fixture('off-jidan.json')), storage: memoryStorage(), minGap: 0 });
  const r2 = await L2.search('鸡蛋');
  assert.ok(r2.items.length > 0);
  for (const it of r2.items) assert.ok(it.name.includes('鸡') && it.name.includes('蛋'), it.name);
  assert.ok(!r2.items.some((x) => x.name === '皮蛋'));
});
