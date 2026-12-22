'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');
const Store = require('../js/store.js');
const Foods = require('../js/foods.js');
const Chains = require('../js/chains.js');

function fakeStorage(initial) {
  const data = Object.assign({}, initial || {});
  return {
    data,
    failWrites: false,
    getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem(k, v) {
      if (this.failWrites) throw new Error('QuotaExceededError');
      data[k] = String(v);
    },
    removeItem(k) { delete data[k]; },
  };
}

const KEY = 'diet-tracker-v1';
const entry = (over) => Object.assign({ foodId: 'egg', name: '鸡蛋', grams: 50, kcal: 72, p: 6.7, c: 1.4, f: 4.4 }, over);

test('添加早餐记录后能读到，合计正确', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'breakfast', entry());
  s.addEntry('2026-12-22', 'breakfast', entry({ name: '牛奶', kcal: 130, grams: 250 }));
  const day = s.getDay('2026-12-22');
  assert.equal(day.meals.breakfast.length, 2);
  assert.equal(day.meals.lunch.length, 0);
  const t = Core.dayTotals(day);
  assert.equal(t.kcal, 202);
  assert.equal(t.p, 13.4);
});

test('每条记录有唯一 id', () => {
  const s = Store.create(fakeStorage());
  const a = s.addEntry('2026-12-22', 'lunch', entry());
  const b = s.addEntry('2026-12-22', 'lunch', entry());
  assert.equal(typeof a.id, 'string');
  assert.ok(a.id.length > 0);
  assert.notEqual(a.id, b.id);
});

test('修改和删除记录', () => {
  const s = Store.create(fakeStorage());
  const a = s.addEntry('2026-12-22', 'lunch', entry());
  s.updateEntry('2026-12-22', 'lunch', a.id, { grams: 100, kcal: 144, p: 13.4, c: 2.8, f: 8.8 });
  let day = s.getDay('2026-12-22');
  assert.equal(day.meals.lunch[0].grams, 100);
  assert.equal(day.meals.lunch[0].kcal, 144);
  assert.equal(day.meals.lunch[0].name, '鸡蛋', '没传的字段保持不变');

  s.removeEntry('2026-12-22', 'lunch', a.id);
  day = s.getDay('2026-12-22');
  assert.equal(day.meals.lunch.length, 0);

  // 对不存在的东西操作不抛错
  s.removeEntry('2026-12-22', 'lunch', 'nope');
  s.updateEntry('2026-12-22', 'dinner', 'nope', { grams: 1 });
  s.removeEntry('2026-01-01', 'lunch', a.id);
});

test('不同日期、不同餐次互不干扰', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'breakfast', entry());
  s.addEntry('2026-12-23', 'breakfast', entry({ kcal: 10 }));
  s.addEntry('2026-12-22', 'dinner', entry({ kcal: 20 }));
  assert.equal(Core.dayTotals(s.getDay('2026-12-22')).kcal, 92);
  assert.equal(Core.dayTotals(s.getDay('2026-12-23')).kcal, 10);
  assert.equal(Core.dayTotals(s.getDay('2026-12-24')).kcal, 0);
});

test('getDay 返回的修改不会直接写进状态', () => {
  const s = Store.create(fakeStorage());
  const day = s.getDay('2026-12-22');
  day.meals.breakfast.push(entry());
  day.burned = 999;
  assert.equal(s.getDay('2026-12-22').meals.breakfast.length, 0);
  assert.equal(s.getDay('2026-12-22').burned, 0);
});

test('数据保存后重新打开还在', () => {
  const storage = fakeStorage();
  const a = Store.create(storage);
  a.addEntry('2026-12-22', 'breakfast', entry());
  a.setWeight('2026-12-22', 62.4);
  a.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  a.updateProfile({ setupDone: true, height: 170 });

  const b = Store.create(storage);
  b.load();
  assert.equal(b.corrupted, false);
  assert.equal(b.getDay('2026-12-22').meals.breakfast.length, 1);
  assert.deepEqual(b.state.weights, [{ date: '2026-12-22', kg: 62.4 }]);
  assert.equal(b.state.foods.length, 1);
  assert.equal(b.state.profile.height, 170);
  assert.equal(b.state.profile.setupDone, true);
});

test('每次写操作都立刻落盘', () => {
  const storage = fakeStorage();
  const s = Store.create(storage);
  s.addEntry('2026-12-22', 'breakfast', entry());
  assert.ok(storage.data[KEY], '添加记录后应已写入');
  const before = storage.data[KEY];
  s.setWeight('2026-12-22', 62.4);
  assert.notEqual(storage.data[KEY], before, '记体重后应再次写入');
});

test('体重：同一天两次只留后一次', () => {
  const s = Store.create(fakeStorage());
  s.setWeight('2026-12-22', 62.4);
  s.setWeight('2026-12-22', 62.0);
  assert.deepEqual(s.state.weights, [{ date: '2026-12-22', kg: 62 }]);
  s.setWeight('2026-12-21', 62.9);
  assert.equal(s.state.weights.length, 2);
});

test('体重：拒绝 0、负数、非数字、超范围', () => {
  const s = Store.create(fakeStorage());
  for (const bad of [0, -5, NaN, 'abc', null, undefined, Infinity, 10, 500]) {
    const r = s.setWeight('2026-12-22', bad);
    assert.equal(r, false, String(bad) + ' 应被拒绝');
  }
  assert.deepEqual(s.state.weights, []);
  assert.equal(s.setWeight('2026-12-22', 62.44), true);
  assert.equal(s.state.weights[0].kg, 62.4, '保留 1 位小数');
  assert.equal(s.setWeight('不是日期', 60), false);
});

test('体重：latestWeight 取该日期及之前最近的一条', () => {
  const s = Store.create(fakeStorage());
  s.setWeight('2026-12-20', 62.4);
  s.setWeight('2026-12-22', 62.0);
  assert.deepEqual(s.latestWeight('2026-12-22'), { date: '2026-12-22', kg: 62 });
  assert.deepEqual(s.latestWeight('2026-12-21'), { date: '2026-12-20', kg: 62.4 });
  assert.equal(s.latestWeight('2026-12-19'), null);
  s.removeWeight('2026-12-20');
  assert.equal(s.latestWeight('2026-12-21'), null);
});

test('运动消耗：只接受非负数字', () => {
  const s = Store.create(fakeStorage());
  assert.equal(s.setBurned('2026-12-22', 200), true);
  assert.equal(s.getDay('2026-12-22').burned, 200);
  for (const bad of [-1, NaN, 'abc', null]) assert.equal(s.setBurned('2026-12-22', bad), false);
  assert.equal(s.getDay('2026-12-22').burned, 200);
  assert.equal(s.setBurned('2026-12-22', 0), true);
  assert.equal(s.getDay('2026-12-22').burned, 0);
});

test('添加记录：拒绝不合格的数据', () => {
  const s = Store.create(fakeStorage());
  const bad = [
    entry({ grams: 0 }), entry({ grams: -1 }), entry({ grams: NaN }), entry({ kcal: -1 }),
    entry({ name: '' }), entry({ name: 123 }), null, undefined, 'x',
  ];
  for (const b of bad) assert.equal(s.addEntry('2026-12-22', 'breakfast', b), null);
  assert.equal(s.getDay('2026-12-22').meals.breakfast.length, 0);
  assert.equal(s.addEntry('2026-12-22', '夜宵', entry()), null, '未知餐次');
  assert.equal(s.addEntry('不是日期', 'breakfast', entry()), null);
});

test('损坏的 JSON：标记 corrupted、用空状态、不动原存储', () => {
  const storage = fakeStorage({ [KEY]: '{"days": {"2026-12-22"' });
  const s = Store.create(storage);
  s.load();
  assert.equal(s.corrupted, true);
  assert.deepEqual(s.getDay('2026-12-22').meals.breakfast, []);
  assert.deepEqual(s.state.weights, []);
  assert.equal(storage.data[KEY], '{"days": {"2026-12-22"', '原字符串应未被改动');
});

test('结构不合格的旧数据：同样标记 corrupted', () => {
  for (const raw of ['[]', 'null', '"abc"', '123', '{"days":[]}', '{"days":{},"weights":"x"}']) {
    const s = Store.create(fakeStorage({ [KEY]: raw }));
    s.load();
    assert.equal(s.corrupted, true, raw);
    assert.deepEqual(s.state.weights, []);
  }
});

test('空存储：corrupted 为 false', () => {
  const s = Store.create(fakeStorage());
  s.load();
  assert.equal(s.corrupted, false);
  assert.equal(s.state.profile.setupDone, false);
});

test('导出再导入能完整恢复', () => {
  const a = Store.create(fakeStorage());
  a.addEntry('2026-12-22', 'breakfast', entry());
  a.setWeight('2026-12-22', 62.4);
  a.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  a.recordFoodUse('egg');
  const json = a.exportJSON();

  const b = Store.create(fakeStorage());
  const r = b.importJSON(json);
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(b.state, a.state);
});

test('导入非法备份：返回错误，原数据不变', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'breakfast', entry());
  const before = JSON.stringify(s.state);
  for (const bad of ['not json', '[]', '{}', '{"days":{}}', '{"days":{},"weights":[],"foods":[],"foodUsage":{},"profile":{"x":1}","extra":1}'.replace('"extra":1', '"profile":1')]) {
    const r = s.importJSON(bad);
    assert.equal(r.ok, false, bad);
    assert.ok(r.error.length > 0);
  }
  assert.equal(JSON.stringify(s.state), before);
});

test('存储写不进去：persistent 为 false，操作不抛错', () => {
  const storage = fakeStorage();
  storage.failWrites = true;
  const s = Store.create(storage);
  assert.doesNotThrow(() => s.addEntry('2026-12-22', 'breakfast', entry()));
  assert.equal(s.persistent, false);
  assert.equal(s.getDay('2026-12-22').meals.breakfast.length, 1, '内存里仍可用');
  assert.doesNotThrow(() => s.save());
  assert.doesNotThrow(() => s.clearAll());
});

test('没有 storage（隐私模式）：退回内存', () => {
  const s = Store.create(null);
  assert.doesNotThrow(() => s.load());
  assert.equal(s.persistent, false);
  assert.doesNotThrow(() => s.addEntry('2026-12-22', 'breakfast', entry()));
  assert.equal(s.getDay('2026-12-22').meals.breakfast.length, 1);
});

test('allFoods：内置在前，自定义在后，查找按 id', () => {
  const s = Store.create(fakeStorage());
  const custom = s.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  const all = s.allFoods();
  assert.equal(all.length, Foods.BUILTIN.length + Chains.foods().length + 1);
  assert.equal(all[all.length - 1].id, custom.id);
  assert.equal(s.findFood(custom.id).name, '自制酸奶');
  assert.equal(s.findFood(Foods.BUILTIN[0].id).name, Foods.BUILTIN[0].name);
  assert.equal(s.findFood('不存在的id'), null);
});

test('自定义食物：修改、删除，名称唯一性', () => {
  const s = Store.create(fakeStorage());
  const a = s.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  assert.equal(a.custom, true);
  assert.equal(s.addCustomFood({ name: '自制酸奶', kcal: 70, p: 3, c: 5, f: 3 }), null, '重名拒绝');
  assert.equal(s.addCustomFood({ name: '  ', kcal: 70, p: 3, c: 5, f: 3 }), null, '空名拒绝');
  assert.equal(s.addCustomFood({ name: 'x', kcal: -1, p: 0, c: 0, f: 0 }), null, '负热量拒绝');
  assert.equal(s.addCustomFood({ name: 'y', kcal: NaN, p: 0, c: 0, f: 0 }), null);
  assert.equal(s.state.foods.length, 1);

  assert.equal(s.updateCustomFood(a.id, { kcal: 65 }), true);
  assert.equal(s.findFood(a.id).kcal, 65);
  assert.equal(s.findFood(a.id).name, '自制酸奶');
  assert.equal(s.updateCustomFood('nope', { kcal: 1 }), false);

  assert.equal(s.removeCustomFood(a.id), true);
  assert.equal(s.state.foods.length, 0);
  assert.equal(s.removeCustomFood(a.id), false);
  assert.equal(s.allFoods().length, Foods.BUILTIN.length + Chains.foods().length);
});

test('自定义食物：内置食物不能被改或删', () => {
  const s = Store.create(fakeStorage());
  const id = Foods.BUILTIN[0].id;
  assert.equal(s.updateCustomFood(id, { kcal: 9999 }), false);
  assert.equal(s.removeCustomFood(id), false);
  assert.equal(s.findFood(id).kcal, Foods.BUILTIN[0].kcal);
});

test('食物使用次数：累加', () => {
  const s = Store.create(fakeStorage());
  s.recordFoodUse('egg');
  s.recordFoodUse('egg');
  s.recordFoodUse('rice');
  assert.deepEqual(s.state.foodUsage, { egg: 2, rice: 1 });
  s.recordFoodUse('不存在的食物');
  assert.equal(s.state.foodUsage['不存在的食物'], undefined);
});

test('个人资料：只更新传入的字段', () => {
  const s = Store.create(fakeStorage());
  s.updateProfile({ height: 170, setupDone: true });
  s.updateProfile({ weight: 62 });
  assert.equal(s.state.profile.height, 170);
  assert.equal(s.state.profile.weight, 62);
  assert.equal(s.state.profile.setupDone, true);
  assert.equal(s.state.profile.goalType, 'lose');
  s.updateProfile({ calorieGoal: 1428 });
  s.updateProfile({ macroGoals: { p: 90, c: 214.2, f: 24.3 } });
  assert.deepEqual(s.state.profile.macroGoals, { p: 90, c: 214.2, f: 24.3 });
  assert.equal(Core.calcGoals(s.state.profile).calorieGoal, 1428);
});

test('记下的最大份量导出后还能导入回来', () => {
  const oil = Foods.BUILTIN.find((f) => f.id === 'cooking_oil');
  const grams = 5000;
  const n = Core.scaleNutrients(oil, grams);
  assert.ok(n.kcal > 20000, '5000 克食用油应超过 2 万大卡，实际 ' + n.kcal);

  const a = Store.create(fakeStorage());
  assert.ok(a.addEntry('2026-12-22', 'lunch', { foodId: oil.id, name: oil.name, grams, kcal: n.kcal, p: n.p, c: n.c, f: n.f }));
  const b = Store.create(fakeStorage());
  assert.deepEqual(b.importJSON(a.exportJSON()), { ok: true });
  assert.equal(b.getDay('2026-12-22').meals.lunch[0].kcal, n.kcal);
});

test('自定义食物：不能和内置食物重名', () => {
  const s = Store.create(fakeStorage());
  assert.equal(s.addCustomFood({ name: '米饭', kcal: 100, p: 2, c: 22, f: 0.3 }), null);
  assert.equal(s.addCustomFood({ name: ' 米饭 ', kcal: 100, p: 2, c: 22, f: 0.3 }), null, '前后空格也算重名');
  const a = s.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  const b = s.addCustomFood({ name: '自制米糊', kcal: 60, p: 3.5, c: 5, f: 3 });
  assert.ok(a && b);
  assert.equal(s.updateCustomFood(a.id, { name: '米饭' }), false);
  assert.equal(s.updateCustomFood(b.id, { name: '自制酸奶' }), false);
  assert.equal(s.findFood(a.id).name, '自制酸奶');
  assert.equal(s.findFood(b.id).name, '自制米糊');
  assert.equal(s.allFoods().filter((f) => f.name === '米饭').length, 1);
});

test('记体重：记最新一天时，同步更新资料里的当前体重', () => {
  const s = Store.create(fakeStorage());
  s.updateProfile({ weight: 60 });
  s.setWeight('2026-12-20', 62.4);
  assert.equal(s.state.profile.weight, 62.4);
  s.setWeight('2026-12-22', 62.0);
  assert.equal(s.state.profile.weight, 62);
  s.setWeight('2026-12-21', 63.0); // 补记以前的一天
  assert.equal(s.state.profile.weight, 62, '补记旧日期不改动当前体重');
  s.setWeight('2026-12-22', 61.5); // 修改最新一天
  assert.equal(s.state.profile.weight, 61.5);
  // 最新的那条被删掉后，资料里保留最后一次的值
  s.removeWeight('2026-12-22');
  assert.equal(s.state.profile.weight, 61.5);
  // 被拒绝的体重不改动资料
  s.setWeight('2026-12-23', 500);
  assert.equal(s.state.profile.weight, 61.5);
});

test('导入：数值离谱的备份被拒绝，原数据不变', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'breakfast', entry());
  s.setWeight('2026-12-22', 62.4);
  const before = JSON.stringify(s.state);
  const tamper = (fn) => {
    const b = JSON.parse(s.exportJSON());
    fn(b);
    return JSON.stringify(b);
  };
  for (const bad of [
    tamper((b) => { b.days['2026-12-22'].meals.breakfast[0].kcal = 1e12; }),
    tamper((b) => { b.days['2026-12-22'].meals.breakfast[0].grams = 1e9; }),
    tamper((b) => { b.days['2026-12-22'].meals.breakfast[0].name = ''; }),
    tamper((b) => { b.foods.push({ id: 'c9', name: 'x', kcal: 1e9, p: 0, c: 0, f: 0 }); }),
    tamper((b) => { b.weights[0].kg = 1e308; }),
    tamper((b) => { b.weights.push({ date: '2026-12-22', kg: 61 }); }),
  ]) {
    const r = s.importJSON(bad);
    assert.equal(r.ok, false);
    assert.ok(r.error.length > 0);
  }
  assert.equal(JSON.stringify(s.state), before);
});

test('清空数据：回到空状态', () => {
  const storage = fakeStorage();
  const s = Store.create(storage);
  s.addEntry('2026-12-22', 'breakfast', entry());
  s.setWeight('2026-12-22', 62.4);
  s.clearAll();
  assert.deepEqual(s.state, Core.createEmptyState());
  const again = Store.create(storage);
  again.load();
  assert.deepEqual(again.state, Core.createEmptyState());
});

test('状态里没有多余字段（导出结构稳定）', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'breakfast', entry());
  const parsed = JSON.parse(s.exportJSON());
  assert.deepEqual(Object.keys(parsed).sort(), ['days', 'foodEdits', 'foodUsage', 'foods', 'profile', 'weights']);
  assert.deepEqual(Object.keys(parsed.days['2026-12-22']).sort(), ['burned', 'meals']);
});

test('修改内置食物：只改这一份，不动原始表', () => {
  const s = Store.create(fakeStorage());
  const id = Foods.BUILTIN[0].id;
  const orig = s.findFood(id);

  assert.equal(s.editFood(id, { kcal: 120, p: 3, c: 26, f: 0.5 }), true);
  const edited = s.findFood(id);
  assert.equal(edited.kcal, 120);
  assert.equal(edited.p, 3);
  assert.equal(edited.name, orig.name, '名称不变');
  assert.equal(edited.id, id);
  assert.equal(edited.edited, true);
  assert.equal(edited.custom, false);
  assert.equal(Foods.BUILTIN[0].kcal, orig.kcal, '内置表本身不被改动');
  assert.equal(s.allFoods().length, Foods.BUILTIN.length + Chains.foods().length);
  assert.deepEqual(s.state.foods, []);
  assert.equal(s.state.foodEdits[id].kcal, 120);

  assert.equal(s.editFood(id, { unitGrams: 180, unitName: '大碗' }), true);
  assert.equal(s.findFood(id).unit.grams, 180);
  assert.equal(s.findFood(id).unit.name, '大碗');
  assert.equal(s.findFood(id).kcal, 120, '没传的字段保持不变');

  for (const bad of [{ kcal: 5000 }, { kcal: -1 }, { p: NaN }, { unitGrams: -5 }, { kcal: 'abc' }, null, 'x']) {
    assert.equal(s.editFood(id, bad), false, JSON.stringify(bad));
  }
  assert.equal(s.editFood('不存在的id', { kcal: 1 }), false);
  assert.equal(s.findFood(id).kcal, 120);

  assert.equal(s.resetFoodEdit(id), true);
  assert.deepEqual(s.findFood(id), orig);
  assert.equal(s.state.foodEdits[id], undefined);
  assert.equal(s.resetFoodEdit(id), false);
});

test('修改内置食物：保存后重新打开仍在', () => {
  const storage = fakeStorage();
  const a = Store.create(storage);
  a.editFood(Foods.BUILTIN[0].id, { kcal: 120 });
  const b = Store.create(storage);
  b.load();
  assert.equal(b.findFood(Foods.BUILTIN[0].id).kcal, 120);
  assert.equal(b.state.foodEdits[Foods.BUILTIN[0].id].kcal, 120);
});

test('修改自定义食物：走自定义列表，不进 foodEdits', () => {
  const s = Store.create(fakeStorage());
  const c = s.addCustomFood({ name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3 });
  assert.equal(s.editFood(c.id, { kcal: 65 }), true);
  assert.equal(s.findFood(c.id).kcal, 65);
  assert.equal(s.state.foods[0].kcal, 65);
  assert.deepEqual(s.state.foodEdits, {});
  assert.equal(s.resetFoodEdit(c.id), false, '自定义食物没有可恢复的默认值');
});

test('导入含内置食物修改的备份能恢复；foodEdits 不合格则拒绝', () => {
  const a = Store.create(fakeStorage());
  a.editFood(Foods.BUILTIN[0].id, { kcal: 120 });
  const json = a.exportJSON();
  const b = Store.create(fakeStorage());
  assert.deepEqual(b.importJSON(json), { ok: true });
  assert.equal(b.findFood(Foods.BUILTIN[0].id).kcal, 120);

  const bad = JSON.parse(json);
  bad.foodEdits[Foods.BUILTIN[0].id] = { kcal: 'x' };
  const r = b.importJSON(JSON.stringify(bad));
  assert.equal(r.ok, false);
  assert.equal(b.findFood(Foods.BUILTIN[0].id).kcal, 120, '原数据不变');
});

test('超大数和超长名称：拒绝或截断，界面不会出现离谱数字', () => {
  const s = Store.create(fakeStorage());
  assert.equal(s.addEntry('2026-12-22', 'breakfast', entry({ grams: 1e9 })), null);
  assert.equal(s.addEntry('2026-12-22', 'breakfast', entry({ kcal: 1e9 })), null);
  assert.equal(s.addEntry('2026-12-22', 'breakfast', entry({ p: Infinity })), null);

  const long = s.addEntry('2026-12-22', 'breakfast', entry({ name: '饭'.repeat(200) }));
  assert.equal(long.name.length, 60, '名称截断到 60 字');
  assert.equal(long.name, '饭'.repeat(60));

  const e = s.addEntry('2026-12-22', 'lunch', entry());
  assert.equal(s.updateEntry('2026-12-22', 'lunch', e.id, { grams: 1e9 }), false);
  assert.equal(s.updateEntry('2026-12-22', 'lunch', e.id, { kcal: -5 }), false);
  assert.equal(s.updateEntry('2026-12-22', 'lunch', e.id, { name: '' }), false);
  assert.equal(s.getDay('2026-12-22').meals.lunch[0].grams, 50, '被拒绝的修改不应生效');

  // 自定义食物按每 100 克计，热量超过 1000 大卡不合理
  assert.equal(s.addCustomFood({ name: 'x', kcal: 5000, p: 0, c: 0, f: 0 }), null);
  assert.equal(s.addCustomFood({ name: 'y', kcal: 100, p: 500, c: 0, f: 0 }), null);
  const g = s.addCustomFood({ name: '蛋'.repeat(200), kcal: 100, p: 1, c: 1, f: 1 });
  assert.equal(g.name.length, 60);
  assert.equal(s.updateCustomFood(g.id, { kcal: 5000 }), false);
  assert.equal(s.findFood(g.id).kcal, 100);
});

test('个人资料：离谱的数值被限制，垃圾值被忽略', () => {
  const s = Store.create(fakeStorage());
  const before = JSON.stringify(s.state.profile);
  s.updateProfile({ height: 'abc', weight: null, sex: 'x', goalType: 'y', macroGoals: 'z', age: NaN });
  s.updateProfile(null);
  s.updateProfile('abc');
  assert.equal(JSON.stringify(s.state.profile), before, '垃圾输入不应改动资料');

  s.updateProfile({ height: 1e9, weight: 1e9, age: 1e9, targetWeight: 1e9, calorieGoal: 1e9 });
  const p = s.state.profile;
  assert.equal(p.height, 250);
  assert.equal(p.weight, 300);
  assert.equal(p.age, 100);
  assert.equal(p.targetWeight, 300);
  assert.equal(p.calorieGoal, 8000);
  const g = Core.calcGoals(p);
  for (const k of ['calorieGoal', 'p', 'c', 'f']) assert.ok(Number.isFinite(g[k]));

  // 表单传来的数字字符串可以接受
  s.updateProfile({ height: '170', weight: '62.5', macroGoals: { p: '90', c: '214.2', f: '24.3' } });
  assert.equal(s.state.profile.height, 170);
  assert.equal(s.state.profile.weight, 62.5);
  assert.deepEqual(s.state.profile.macroGoals, { p: 90, c: 214.2, f: 24.3 });
});

test('损坏的数据保留原文，供界面提示和导出', () => {
  const raw = '{"days": {"2026-12-22"';
  const s = Store.create(fakeStorage({ [KEY]: raw }));
  s.load();
  assert.equal(s.corrupted, true);
  assert.equal(s.corruptedRaw, raw);
});

test('记录可以带照片编号；不带也行；乱写的照片编号拒绝', () => {
  const s = Store.create(fakeStorage());
  const a = s.addEntry('2026-12-22', 'lunch', entry({ photo: 'pabc123' }));
  assert.equal(a.photo, 'pabc123');
  const b = s.addEntry('2026-12-22', 'lunch', entry());
  assert.equal('photo' in b, false);
  assert.equal(s.addEntry('2026-12-22', 'lunch', entry({ photo: '../etc/passwd' })), null);
  assert.equal(s.getDay('2026-12-22').meals.lunch.length, 2);
  // 修改：换照片、去掉照片
  assert.equal(s.updateEntry('2026-12-22', 'lunch', a.id, { photo: 'pnew1' }), true);
  assert.equal(s.getDay('2026-12-22').meals.lunch[0].photo, 'pnew1');
  assert.equal(s.updateEntry('2026-12-22', 'lunch', a.id, { photo: null }), true);
  assert.equal('photo' in s.getDay('2026-12-22').meals.lunch[0], false);
  // 不合法的照片编号不让保存
  assert.equal(s.updateEntry('2026-12-22', 'lunch', a.id, { photo: 'bad id!' }), false);
});

test('备份校验：带照片编号的记录可以通过，照片编号不对的拒绝', () => {
  const s = Store.create(fakeStorage());
  s.addEntry('2026-12-22', 'lunch', entry({ photo: 'pabc123' }));
  const ok = Core.validateBackup(JSON.parse(s.exportJSON()));
  assert.equal(ok.ok, true);
  const bad = JSON.parse(s.exportJSON());
  bad.days['2026-12-22'].meals.lunch[0].photo = '../x';
  assert.equal(Core.validateBackup(bad).ok, false);
});

test('连锁食物：在 allFoods 里，能像内置食物一样改和恢复', () => {
  const list = Chains.foods();
  if (!list.length) return; // 连锁库还没有数据时没有可测的
  const s = Store.create(fakeStorage());
  const cf = list[0];
  assert.equal(s.findFood(cf.id).name, cf.name);
  assert.equal(s.allFoods().filter((f) => f.id === cf.id).length, 1);
  assert.equal(s.editFood(cf.id, { kcal: 123 }), true);
  assert.equal(s.findFood(cf.id).kcal, 123);
  assert.equal(s.findFood(cf.id).edited, true);
  assert.equal(s.findFood(cf.id).brand, cf.brand, '改过之后品牌还在');
  assert.equal(s.resetFoodEdit(cf.id), true);
  assert.equal(s.findFood(cf.id).kcal, cf.kcal);
  // 自定义食物不能和连锁菜品重名
  assert.equal(s.addCustomFood({ name: cf.name, kcal: 10, p: 0, c: 0, f: 0 }), null);
});
