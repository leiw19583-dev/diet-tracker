'use strict';
// App 桥的测试：在 Node 里用假的浏览器环境把 bridge.js 和 app.js 一起跑起来。
// 真机上跑不了（没有模拟器），所以这条路径必须在这里钉住。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Core = require('../js/core.js');

const ROOT = path.join(__dirname, '..');
const SCRIPTS = ['js/core.js', 'js/foods.js', 'js/dishes.js', 'js/chains.js', 'js/store.js', 'js/chart.js', 'js/bridge.js', 'js/lookup.js', 'js/photos.js', 'js/app.js'];
const KEY = 'diet-tracker-v1';

function fakeEl(id) {
  const classes = new Set();
  return {
    id,
    textContent: '',
    innerHTML: '',
    value: '',
    disabled: false,
    checked: false,
    files: null,
    scrollTop: 0,
    clicked: 0,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, on) => {
        if (on === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
        else if (on) classes.add(c);
        else classes.delete(c);
      },
      contains: (c) => classes.has(c),
    },
    handlers: {},
    addEventListener(type, fn) { this.handlers[type] = fn; },
    click() { this.clicked += 1; },
    appendChild() {}, remove() {}, focus() {}, blur() {},
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
    querySelector() { return fakeEl('child:' + id); },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains() { return false; },
    getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; },
  };
}

function seedState(over) {
  const s = Core.createEmptyState();
  s.profile.setupDone = true;
  s.profile.height = 170;
  s.profile.calorieGoal = 1428;
  s.days['2026-12-22'] = {
    meals: {
      breakfast: [{ id: 'a1', foodId: 'egg', name: '鸡蛋', grams: 50, kcal: 72, p: 6.7, c: 1.4, f: 4.4 }],
      lunch: [], dinner: [], snack: [],
    },
    burned: 0,
  };
  s.weights = [{ date: '2026-12-22', kg: 62.4 }];
  return Object.assign(s, over || {});
}

function boot(opts) {
  opts = opts || {};
  const data = Object.assign({}, opts.storage || {});
  const docHandlers = {};
  const winHandlers = {};
  const els = { main: fakeEl('main'), 'sheet-root': fakeEl('sheet-root'), toast: fakeEl('toast'), 'import-file': fakeEl('import-file'), fab: fakeEl('fab') };
  const downloads = [];

  const doc = {
    getElementById: (id) => els[id] || null,
    querySelector: (sel) => (sel === '.fab' ? els.fab : fakeEl('q:' + sel)),
    querySelectorAll: () => [],
    createElement: (tag) => {
      const el = fakeEl('created:' + tag);
      if (tag === 'a') el.click = () => downloads.push({ download: el.download, href: el.href });
      return el;
    },
    addEventListener: (type, fn) => { docHandlers[type] = fn; },
    body: fakeEl('body'),
  };

  const ctx = {
    console, setTimeout, clearTimeout,
    document: doc,
    navigator: {},
    history: { pushState() {}, go() {} },
    location: { protocol: 'http:' },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
      setItem: (k, v) => { data[k] = String(v); },
      removeItem: (k) => { delete data[k]; },
    },
    URL: { createObjectURL: () => 'blob:fake', revokeObjectURL() {} },
    Blob: function () {},
    scrollTo() {},
    addEventListener: (type, fn) => { winHandlers[type] = fn; },
  };
  if (opts.fetch) ctx.fetch = opts.fetch;
  ctx.window = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  if (opts.dietApp) ctx.DietApp = opts.dietApp;
  for (const f of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }

  // 模拟点一个带 data-act 的按钮
  function click(act, attrs) {
    const map = Object.assign({ 'data-act': act }, attrs || {});
    const el = { disabled: false, getAttribute: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null) };
    docHandlers.click({ target: { closest: (sel) => (sel === '[data-act]' ? el : null) }, preventDefault() {} });
  }

  return {
    ctx,
    data,
    els,
    downloads,
    click,
    toast: () => els.toast.textContent,
    sheetOpen: () => els['sheet-root'].classList.contains('open'),
    stored: () => (data[KEY] === undefined ? null : JSON.parse(data[KEY])),
    raw: () => (data[KEY] === undefined ? null : data[KEY]),
  };
}

function appHost(over) {
  const calls = { saveFile: [], pickFile: 0 };
  return {
    calls,
    host: Object.assign({
      saveFile(name, text) { calls.saveFile.push({ name, text }); return true; },
      pickFile() { calls.pickFile += 1; },
    }, over || {}),
  };
}

const withSeed = (extra) => boot(Object.assign({ storage: { [KEY]: JSON.stringify(seedState()) } }, extra || {}));
const today = Core.todayStr();

// ---------- 没有 App（普通浏览器） ----------

test('没有 App：桥不可用', () => {
  const a = withSeed();
  assert.equal(a.ctx.Bridge.available(), false);
  assert.equal(a.ctx.Bridge.exportFile('a.json', '{}'), false);
  assert.equal(a.ctx.Bridge.pickFile(), false);
  assert.equal(a.ctx.DietApp, undefined, '浏览器里没有被注入任何 App 对象');
  assert.equal(a.ctx.DietBridge.onBack(), false);
  assert.equal(a.ctx.DietBridge.onReading(), false);
});

test('没有 App：导出走浏览器下载', () => {
  const a = withSeed();
  a.click('export');
  assert.equal(a.downloads.length, 1);
  assert.equal(a.downloads[0].download, 'wahaw-备份-' + today + '.json');
  assert.equal(a.toast(), '备份已导出：wahaw-备份-' + today + '.json');
  assert.equal(a.els['import-file'].clicked, 0);
});

test('没有 App：导入打开浏览器的文件选择框', () => {
  const a = withSeed();
  a.click('import');
  assert.equal(a.els['import-file'].clicked, 1);
});

// ---------- 有 App：导出 ----------

test('有 App：导出交给 App 写文件，不触发浏览器下载', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  assert.equal(a.ctx.Bridge.available(), true);
  a.click('export');

  assert.equal(a.downloads.length, 0, 'App 里不应触发浏览器下载');
  assert.equal(h.calls.saveFile.length, 1);
  assert.equal(h.calls.saveFile[0].name, 'wahaw-备份-' + today + '.json');
  const sent = JSON.parse(h.calls.saveFile[0].text);
  assert.deepEqual(Object.keys(sent).sort(), ['days', 'foodEdits', 'foodUsage', 'foods', 'profile', 'weights']);
  assert.equal(sent.weights[0].kg, 62.4);
  assert.equal(sent.days['2026-12-22'].meals.breakfast[0].name, '鸡蛋');
  assert.equal(a.toast(), '正在保存备份…');
});

test('有 App：App 写完文件后回话，界面给出结果', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.click('export');
  a.ctx.DietBridge.onSaved(true);
  assert.equal(a.toast(), '备份已保存到手机的「下载」文件夹');
  a.ctx.DietBridge.onSaved(true, '已保存到「下载」/wahaw-备份.json');
  assert.equal(a.toast(), '已保存到「下载」/wahaw-备份.json');
  a.ctx.DietBridge.onSaved(false, '存储空间不足');
  assert.equal(a.toast(), '存储空间不足');
  a.ctx.DietBridge.onSaved(false);
  assert.equal(a.toast(), '保存失败');
});

test('有 App：saveFile 抛异常或拒绝时给出失败提示，不假装已导出', () => {
  for (const bad of [() => { throw new Error('boom'); }, () => false]) {
    const h = appHost({ saveFile: bad });
    const a = withSeed({ dietApp: h.host });
    const before = a.raw();
    a.click('export');
    assert.equal(a.downloads.length, 0, 'App 里没有浏览器下载可用，不能假装导出成功');
    assert.equal(a.toast(), '保存失败，请重试');
    assert.equal(a.raw(), before);
  }
});

test('有 App：备份文件开头多一个看不见的字符也能导入', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.click('import');
  const backup = seedState();
  backup.weights = [{ date: '2026-12-21', kg: 61.5 }];
  a.ctx.DietBridge.onFile('﻿' + JSON.stringify(backup));
  assert.equal(a.toast(), '备份已导入');
  assert.deepEqual(a.stored().weights, [{ date: '2026-12-21', kg: 61.5 }]);
});

test('有 App：损坏状态下导出旧数据也走 App', () => {
  const raw = '{"days": {"2026-12-22"';
  const h = appHost();
  const a = boot({ storage: { [KEY]: raw }, dietApp: h.host });
  a.click('export-raw');
  assert.equal(h.calls.saveFile.length, 1);
  assert.equal(h.calls.saveFile[0].name, '旧数据-' + today + '.json');
  assert.equal(h.calls.saveFile[0].text, raw, '原文照发');
  assert.equal(a.raw(), raw, '导出不会覆盖旧数据');
  assert.equal(a.toast(), '正在保存旧数据…');
});

// ---------- 有 App：导入 ----------

test('有 App：点导入直接打开 App 的文件选择器', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.click('import');
  assert.equal(h.calls.pickFile, 1);
  assert.equal(a.els['import-file'].clicked, 0, '不应打开浏览器的文件选择框');
});

test('有 App：选好文件后内容送回网页，导入成功', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.click('import');
  const backup = seedState();
  backup.weights = [{ date: '2026-12-21', kg: 61.5 }];
  backup.profile.calorieGoal = 1600;
  a.ctx.DietBridge.onFile(JSON.stringify(backup));

  assert.equal(a.toast(), '备份已导入');
  assert.deepEqual(a.stored().weights, [{ date: '2026-12-21', kg: 61.5 }]);
  assert.equal(a.stored().profile.calorieGoal, 1600);
});

test('有 App：垃圾内容被拒，原数据不变', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  const before = a.raw();
  for (const bad of ['这不是JSON', '[]', '{}', '{"days":{}}', '', null, undefined, 123]) {
    a.ctx.DietBridge.onFile(bad);
    assert.equal(a.raw(), before, String(bad));
    assert.notEqual(a.toast(), '备份已导入');
    assert.ok(a.toast().length > 0);
  }
});

test('有 App：损坏状态下导入备份能落盘', () => {
  const raw = '{"days": {"2026-12-22"';
  const h = appHost();
  const a = boot({ storage: { [KEY]: raw }, dietApp: h.host });
  a.ctx.DietBridge.onFile(JSON.stringify(seedState()));
  assert.equal(a.toast(), '备份已导入');
  const saved = a.stored();
  assert.ok(saved, '存储里应是导入的数据，而不是坏数据');
  assert.equal(saved.weights[0].kg, 62.4);
});

test('有 App：文件太大被拒', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  const before = a.raw();
  a.ctx.DietBridge.onFile('x'.repeat(5 * 1024 * 1024 + 1));
  assert.equal(a.toast(), '这个文件太大了，不像是备份文件');
  assert.equal(a.raw(), before);
});

test('有 App：开始读取文件时有提示', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.ctx.DietBridge.onReading();
  assert.equal(a.toast(), '正在读取备份…');
  assert.equal(a.sheetOpen(), false);
  assert.equal(a.raw(), withSeed().raw(), '读取提示不应改动数据');
});

test('有 App：读取失败有提示', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.ctx.DietBridge.onFileError('无法读取这个文件');
  assert.equal(a.toast(), '无法读取这个文件');
  a.ctx.DietBridge.onFileError();
  assert.equal(a.toast(), '文件读取失败');
});

test('有 App：注入的方法不会被桥覆盖', () => {
  const h = appHost();
  const saveFile = h.host.saveFile;
  const pickFile = h.host.pickFile;
  const a = withSeed({ dietApp: h.host });
  assert.equal(a.ctx.DietApp.saveFile, saveFile, '注入的方法不能被覆盖');
  assert.equal(a.ctx.DietApp.pickFile, pickFile, '注入的方法不能被覆盖');
  assert.deepEqual(Object.keys(a.ctx.DietApp).sort(), ['pickFile', 'saveFile'], '桥不往注入对象上加任何东西');
  // App 调网页的回调放在纯网页对象里，不依赖「往注入对象上追加属性」
  assert.equal(typeof a.ctx.DietBridge.onFile, 'function');
  assert.equal(typeof a.ctx.DietBridge.onSaved, 'function');
  assert.equal(typeof a.ctx.DietBridge.onFileError, 'function');
  assert.equal(typeof a.ctx.DietBridge.onBack, 'function');
});

// ---------- 有 App：返回键 ----------

test('有 App：返回键有抽屉先关抽屉，没有才交还给 App 退出', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });

  assert.equal(a.ctx.DietBridge.onBack(), false, '没有抽屉：交给 App 退出');
  assert.equal(a.sheetOpen(), false);

  a.click('add-meal', { meal: 'breakfast' });
  assert.equal(a.sheetOpen(), true);
  assert.equal(a.ctx.DietBridge.onBack(), true, '有抽屉：网页处理了');
  assert.equal(a.sheetOpen(), false);

  assert.equal(a.ctx.DietBridge.onBack(), false, '抽屉都关了：交给 App 退出');
});

test('有 App：叠了两层抽屉时，返回键一次只关一层', () => {
  const h = appHost();
  const a = withSeed({ dietApp: h.host });
  a.click('add-meal', { meal: 'lunch' });
  a.click('pick-food', { 'data-id': 'egg' });
  assert.equal(a.ctx.DietBridge.onBack(), true);
  assert.equal(a.sheetOpen(), true, '下面那层还在');
  assert.equal(a.ctx.DietBridge.onBack(), true);
  assert.equal(a.sheetOpen(), false);
  assert.equal(a.ctx.DietBridge.onBack(), false);
});

// ---------- 打包 ----------

test('页面按顺序引入桥：bridge.js 在 app.js 之前', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(order, ['js/core.js', 'js/foods.js', 'js/dishes.js', 'js/chains.js', 'js/store.js', 'js/chart.js', 'js/bridge.js', 'js/lookup.js', 'js/photos.js', 'js/app.js']);
});

// ---------- 有 App：联网取文本 ----------

test('有 App：联网由 App 代发，结果从 onOnline 回来', async () => {
  let asked = null;
  const host = {
    saveFile() { return true; },
    pickFile() {},
    onlineGet(url, id) { asked = { url, id }; },
  };
  const a = withSeed({ dietApp: host });
  const p = a.ctx.Bridge.onlineGet('https://search.openfoodfacts.org/search?q=x');
  assert.ok(asked && asked.url.startsWith('https://search.openfoodfacts.org/'), '应把地址交给 App');
  assert.equal(typeof asked.id, 'string');
  assert.equal(a.ctx.DietBridge.onOnline('不存在的编号', true, 'x'), false, '不认识的编号返回 false');
  assert.equal(a.ctx.DietBridge.onOnline(asked.id, true, '{"hits":[]}'), true);
  assert.equal(await p, '{"hits":[]}');
  assert.equal(a.ctx.DietBridge.onOnline(asked.id, true, 'again'), false, '同一个编号只回一次');
});

test('有 App：联网失败时 Promise 被拒绝', async () => {
  let asked = null;
  const host = {
    saveFile() { return true; },
    pickFile() {},
    onlineGet(url, id) { asked = { url, id }; },
  };
  const a = withSeed({ dietApp: host });
  const p = a.ctx.Bridge.onlineGet('https://search.openfoodfacts.org/search?q=x');
  a.ctx.DietBridge.onOnline(asked.id, false, '网络不通');
  await assert.rejects(p, /网络不通/);
  // 编号不复用：第二次是新编号
  let asked2 = null;
  a.ctx.DietApp.onlineGet = (url, id) => { asked2 = { url, id }; };
  const p2 = a.ctx.Bridge.onlineGet('https://search.openfoodfacts.org/search?q=y');
  assert.notEqual(asked2.id, asked.id);
  a.ctx.DietBridge.onOnline(asked2.id, true, '');
  assert.equal(await p2, '');
});

test('没有 App：联网走 fetch；fetch 不可用或返回错误时被拒绝', async () => {
  const fetched = [];
  const a = boot({ fetch: async (url) => { fetched.push(url); return { ok: true, status: 200, text: async () => 'body:' + url }; } });
  assert.equal(await a.ctx.Bridge.onlineGet('https://example.test/x'), 'body:https://example.test/x');
  assert.deepEqual(fetched, ['https://example.test/x']);
  const b = boot({ fetch: async () => ({ ok: false, status: 503, text: async () => '' }) });
  await assert.rejects(b.ctx.Bridge.onlineGet('https://example.test/x'));
  const c = boot({});
  await assert.rejects(c.ctx.Bridge.onlineGet('https://example.test/x'), '没有 fetch 时应拒绝');
});

test('有 App：注入了联网方法也不覆盖它', () => {
  let called = 0;
  const host = {
    saveFile() { return true; },
    pickFile() {},
    onlineGet() { called++; },
  };
  const a = withSeed({ dietApp: host });
  assert.deepEqual(Object.keys(a.ctx.DietApp).sort(), ['onlineGet', 'pickFile', 'saveFile'], '桥不往注入对象上加任何东西');
  a.ctx.Bridge.onlineGet('https://search.openfoodfacts.org/search?q=x');
  assert.equal(called, 1);
});
