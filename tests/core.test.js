'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');

const near = (a, b) => Math.abs(a - b) < 0.051;

test('日期：加减天数跨月、跨年、跨闰年', () => {
  assert.equal(Core.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(Core.addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(Core.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(Core.addDays('2024-03-01', -1), '2024-02-29');
  assert.equal(Core.addDays('2026-12-22', 0), '2026-12-22');
});

test('日期：今天、格式化、星期', () => {
  const t = Core.todayStr();
  assert.match(t, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(Core.formatDateCN('2026-12-22'), '12月22日');
  assert.equal(Core.formatDateCN('2026-01-05'), '1月5日');
  assert.equal(Core.weekdayCN('2026-12-20'), '日');
  assert.equal(Core.weekdayCN('2026-12-21'), '一');
  assert.equal(Core.weekdayCN('2026-12-26'), '六');
});

test('日期：一周从周日开始且连续', () => {
  const w = Core.weekOf('2026-12-22');
  assert.equal(w.length, 7);
  assert.equal(w[0], '2026-12-20');
  assert.equal(w[6], '2026-12-26');
  const cross = Core.weekOf('2026-12-31');
  assert.equal(cross[0], '2026-12-27');
  assert.equal(cross[6], '2027-01-02');
  for (let i = 1; i < 7; i++) assert.equal(Core.addDays(w[i - 1], 1), w[i]);
});

test('目标：60kg/165cm/28 岁女性减脂得到合理热量', () => {
  const g = Core.calcGoals({ sex: 'female', age: 28, height: 165, weight: 60, goalType: 'lose' });
  assert.ok(Number.isInteger(g.calorieGoal), '热量应为整数');
  assert.ok(g.calorieGoal >= 1200 && g.calorieGoal <= 1800, '实际 ' + g.calorieGoal);
  assert.ok(g.p > 0 && g.c > 0 && g.f > 0);
  // 三大营养素热量之和应接近总热量
  const sum = g.p * 4 + g.c * 4 + g.f * 9;
  assert.ok(Math.abs(sum - g.calorieGoal) < 15, '营养素合计 ' + sum);
});

test('目标：维持比减脂多，增肌比维持多', () => {
  const base = { sex: 'female', age: 28, height: 165, weight: 60 };
  const lose = Core.calcGoals({ ...base, goalType: 'lose' }).calorieGoal;
  const keep = Core.calcGoals({ ...base, goalType: 'maintain' }).calorieGoal;
  const gain = Core.calcGoals({ ...base, goalType: 'gain' }).calorieGoal;
  assert.ok(lose < keep && keep < gain);
});

test('目标：手动热量和手动营养素原样使用', () => {
  const g = Core.calcGoals({
    sex: 'female', age: 28, height: 165, weight: 60, goalType: 'lose',
    calorieGoal: 1428, macroGoals: { p: 90, c: 214.2, f: 24.3 },
  });
  assert.equal(g.calorieGoal, 1428);
  assert.equal(g.p, 90);
  assert.equal(g.c, 214.2);
  assert.equal(g.f, 24.3);
});

test('目标：非法输入不产生 NaN', () => {
  for (const bad of [
    { height: 0, weight: 60 }, { height: NaN, weight: 60 }, { height: 'abc', weight: 'x' },
    { height: -5, weight: -5, age: -1 }, {}, null, undefined,
  ]) {
    const g = Core.calcGoals(bad);
    for (const k of ['calorieGoal', 'p', 'c', 'f']) {
      assert.ok(Number.isFinite(g[k]), k + ' 不是有限数：' + g[k]);
    }
    assert.ok(g.calorieGoal >= 1200);
  }
});

test('营养素：按克数换算并保留 1 位小数', () => {
  const r = Core.scaleNutrients({ kcal: 116, p: 2.6, c: 25.9, f: 0.3 }, 150);
  assert.ok(near(r.kcal, 174), 'kcal ' + r.kcal);
  assert.ok(near(r.p, 3.9), 'p ' + r.p);
  assert.ok(near(r.c, 38.9), 'c ' + r.c);
  assert.ok(near(r.f, 0.5), 'f ' + r.f);
  // 100 克就是原值
  assert.deepEqual(Core.scaleNutrients({ kcal: 116, p: 2.6, c: 25.9, f: 0.3 }, 100),
    { kcal: 116, p: 2.6, c: 25.9, f: 0.3 });
});

test('营养素：克数为 0、负数、NaN、缺食物时全为 0', () => {
  const z = { kcal: 0, p: 0, c: 0, f: 0 };
  const food = { kcal: 116, p: 2.6, c: 25.9, f: 0.3 };
  assert.deepEqual(Core.scaleNutrients(food, 0), z);
  assert.deepEqual(Core.scaleNutrients(food, -5), z);
  assert.deepEqual(Core.scaleNutrients(food, NaN), z);
  assert.deepEqual(Core.scaleNutrients(food, 'abc'), z);
  assert.deepEqual(Core.scaleNutrients(null, 100), z);
  assert.deepEqual(Core.scaleNutrients(food), z);
});

test('合计：sumItems 汇总多条记录', () => {
  const s = Core.sumItems([
    { kcal: 100, p: 10, c: 10, f: 2 },
    { kcal: 50.4, p: 5.2, c: 6.1, f: 1.1 },
  ]);
  assert.ok(near(s.kcal, 150.4));
  assert.ok(near(s.p, 15.2));
  assert.ok(near(s.c, 16.1));
  assert.ok(near(s.f, 3.1));
  assert.deepEqual(Core.sumItems([]), { kcal: 0, p: 0, c: 0, f: 0 });
  assert.deepEqual(Core.sumItems(undefined), { kcal: 0, p: 0, c: 0, f: 0 });
});

test('合计：没有记录的一天全为 0', () => {
  assert.deepEqual(Core.dayTotals(undefined), { kcal: 0, p: 0, c: 0, f: 0, burned: 0 });
  assert.deepEqual(Core.dayTotals({}), { kcal: 0, p: 0, c: 0, f: 0, burned: 0 });
  assert.deepEqual(Core.dayTotals({ meals: { lunch: [] } }), { kcal: 0, p: 0, c: 0, f: 0, burned: 0 });
});

test('合计：一天四餐加消耗', () => {
  const day = {
    meals: {
      breakfast: [{ kcal: 351, p: 20, c: 40, f: 12 }],
      lunch: [{ kcal: 500, p: 30, c: 60, f: 15 }, { kcal: 13, p: 2, c: 1, f: 0 }],
      dinner: [],
      snack: [{ kcal: 0, p: 0, c: 0, f: 0 }],
    },
    burned: 200,
  };
  const t = Core.dayTotals(day);
  assert.ok(near(t.kcal, 864));
  assert.ok(near(t.p, 52));
  assert.ok(near(t.c, 101));
  assert.ok(near(t.f, 27));
  assert.equal(t.burned, 200);
});

test('剩余：摄入小于、超过目标', () => {
  assert.equal(Core.remaining(1428, 864, 0), 564);
  assert.equal(Core.remaining(1428, 1600, 0), -172);
  assert.equal(Core.remaining(1428, 864, 100), 664);
  assert.equal(Core.remaining(1428, 0, 0), 1428);
  assert.equal(Core.remaining(0, 0, 0), 0);
});

test('体重：序列按日期升序、窗口外不含、同一天取最后一条', () => {
  const w = [
    { date: '2026-12-01', kg: 63 },
    { date: '2026-12-20', kg: 62.4 },
    { date: '2026-12-22', kg: 62.1 },
    { date: '2026-12-22', kg: 62.0 },
    { date: '2026-12-25', kg: 61 },
  ];
  const s = Core.weightSeries(w, 7, '2026-12-22');
  assert.deepEqual(s, [{ date: '2026-12-20', kg: 62.4 }, { date: '2026-12-22', kg: 62.0 }]);
  assert.deepEqual(Core.weightSeries(w, 7, '2026-12-19'), []);
  assert.deepEqual(Core.weightSeries([], 30, '2026-12-22'), []);
  assert.deepEqual(Core.weightSeries(undefined, 30, '2026-12-22'), []);
});

test('体重：期间变化', () => {
  const w = [{ date: '2026-12-20', kg: 62.4 }, { date: '2026-12-22', kg: 62.0 }];
  assert.ok(near(Core.weightChange(w, 7, '2026-12-22'), -0.4));
  assert.equal(Core.weightChange(w, 7, '2026-12-21'), null, '窗口内不足两条');
  assert.equal(Core.weightChange([], 7, '2026-12-22'), null);
});

test('BMI：数值和分级', () => {
  assert.ok(near(Core.bmi(165, 60), 22.0));
  assert.equal(Core.bmiLabel(18.4), '偏瘦');
  assert.equal(Core.bmiLabel(18.5), '正常');
  assert.equal(Core.bmiLabel(23.9), '正常');
  assert.equal(Core.bmiLabel(24), '超重');
  assert.equal(Core.bmiLabel(27.9), '超重');
  assert.equal(Core.bmiLabel(28), '肥胖');
  assert.equal(Core.bmi(0, 60), 0);
});

function goodBackup() {
  return {
    profile: { sex: 'female', age: 28, height: 165, weight: 60, targetWeight: 55, goalType: 'lose', calorieGoal: 0, macroGoals: { p: 0, c: 0, f: 0 }, setupDone: true },
    days: {
      '2026-12-22': {
        meals: { breakfast: [{ id: 'a1', foodId: 'egg', name: '鸡蛋', grams: 50, kcal: 72, p: 6.7, c: 1.4, f: 4.4 }], lunch: [], dinner: [], snack: [] },
        burned: 0,
      },
    },
    weights: [{ date: '2026-12-22', kg: 62.4 }],
    foods: [{ id: 'c1', name: '自制酸奶', kcal: 60, p: 3.5, c: 5, f: 3, custom: true }],
    foodUsage: { egg: 3 },
  };
}

test('备份校验：合法备份通过', () => {
  assert.deepEqual(Core.validateBackup(goodBackup()), { ok: true });
  assert.deepEqual(Core.validateBackup(Core.createEmptyState()), { ok: true });
  const withEdits = goodBackup();
  withEdits.foodEdits = { rice: { kcal: 120, p: 3, c: 26, f: 0.5, unitName: '碗', unitGrams: 180 } };
  assert.deepEqual(Core.validateBackup(withEdits), { ok: true });
  const emptyEdits = goodBackup();
  emptyEdits.foodEdits = {};
  assert.deepEqual(Core.validateBackup(emptyEdits), { ok: true });
});

test('备份校验：不合格的备份被拒绝并给出中文原因', () => {
  const cases = [
    ['不是对象', null],
    ['是数组', []],
    ['是字符串', 'abc'],
    ['缺 days', (() => { const b = goodBackup(); delete b.days; return b; })()],
    ['缺 profile', (() => { const b = goodBackup(); delete b.profile; return b; })()],
    ['某餐不是数组', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.lunch = {}; return b; })()],
    ['缺餐次', (() => { const b = goodBackup(); delete b.days['2026-12-22'].meals.snack; return b; })()],
    ['记录缺 kcal', (() => { const b = goodBackup(); delete b.days['2026-12-22'].meals.breakfast[0].kcal; return b; })()],
    ['记录 kcal 是字符串', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].kcal = '72'; return b; })()],
    ['记录缺 name', (() => { const b = goodBackup(); delete b.days['2026-12-22'].meals.breakfast[0].name; return b; })()],
    ['记录克数为负', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].grams = -1; return b; })()],
    ['days 键不是日期', (() => { const b = goodBackup(); b.days['昨天'] = b.days['2026-12-22']; return b; })()],
    ['days 键是假日期', (() => { const b = goodBackup(); b.days['2026-02-31'] = b.days['2026-12-22']; return b; })()],
    ['weights 不是数组', (() => { const b = goodBackup(); b.weights = {}; return b; })()],
    ['kg 是字符串', (() => { const b = goodBackup(); b.weights[0].kg = '62.4'; return b; })()],
    ['kg 为 0', (() => { const b = goodBackup(); b.weights[0].kg = 0; return b; })()],
    ['体重日期非法', (() => { const b = goodBackup(); b.weights[0].date = '2026-13-01'; return b; })()],
    ['foods 不是数组', (() => { const b = goodBackup(); b.foods = 'x'; return b; })()],
    ['食物缺 name', (() => { const b = goodBackup(); delete b.foods[0].name; return b; })()],
    ['食物热量为负', (() => { const b = goodBackup(); b.foods[0].kcal = -1; return b; })()],
    ['foodUsage 值不是数字', (() => { const b = goodBackup(); b.foodUsage.egg = 'x'; return b; })()],
    ['burned 是字符串', (() => { const b = goodBackup(); b.days['2026-12-22'].burned = '0'; return b; })()],
    ['记录热量超大', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].kcal = 1e12; return b; })()],
    ['记录克数超大', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].grams = 1e9; return b; })()],
    ['记录蛋白超大', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].p = 1e9; return b; })()],
    ['记录名字为空', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].name = ''; return b; })()],
    ['记录名字只有空格', (() => { const b = goodBackup(); b.days['2026-12-22'].meals.breakfast[0].name = '   '; return b; })()],
    ['食物热量超大', (() => { const b = goodBackup(); b.foods[0].kcal = 1e9; return b; })()],
    ['食物蛋白超大', (() => { const b = goodBackup(); b.foods[0].p = 500; return b; })()],
    ['食物名字为空', (() => { const b = goodBackup(); b.foods[0].name = ''; return b; })()],
    ['体重超大', (() => { const b = goodBackup(); b.weights[0].kg = 1e308; return b; })()],
    ['体重过轻', (() => { const b = goodBackup(); b.weights[0].kg = 10; return b; })()],
    ['体重日期重复', (() => { const b = goodBackup(); b.weights.push({ date: '2026-12-22', kg: 61 }); return b; })()],
    ['foodEdits 是数组', (() => { const b = goodBackup(); b.foodEdits = []; return b; })()],
    ['foodEdits 的值缺 kcal', (() => { const b = goodBackup(); b.foodEdits = { rice: { p: 3 } }; return b; })()],
    ['foodEdits 的值热量为负', (() => { const b = goodBackup(); b.foodEdits = { rice: { kcal: -1, p: 0, c: 0, f: 0 } }; return b; })()],
  ];
  for (const [label, bad] of cases) {
    const r = Core.validateBackup(bad);
    assert.equal(r.ok, false, label + ' 应被拒绝');
    assert.equal(typeof r.error, 'string', label + ' 应有错误文字');
    assert.ok(r.error.length > 0, label + ' 错误文字不应为空');
  }
});

test('备份校验：数值正好在上限上可以通过', () => {
  const b = goodBackup();
  const e = b.days['2026-12-22'].meals.breakfast[0];
  e.grams = 5000;
  e.kcal = 50000; // 5000 克食用油约 44950 大卡，要容得下
  e.p = 20000;
  b.foods[0].kcal = 1000;
  b.foods[0].p = 100;
  b.weights[0].kg = 300;
  assert.deepEqual(Core.validateBackup(b), { ok: true });
  b.weights[0].kg = 30;
  assert.deepEqual(Core.validateBackup(b), { ok: true });
});

test('备份校验：提示里用中文餐次名，不露英文键名', () => {
  for (const [key, name] of [['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐'], ['snack', '加餐']]) {
    const b = goodBackup();
    delete b.days['2026-12-22'].meals[key];
    const r = Core.validateBackup(b);
    assert.equal(r.ok, false);
    assert.ok(r.error.includes(name), r.error);
    assert.ok(!/breakfast|lunch|dinner|snack/.test(r.error), r.error);
  }
});

test('目标：手动营养素在 2000 克以内原样使用，不被悄悄改小', () => {
  const g = Core.calcGoals({ height: 165, weight: 60, calorieGoal: 3000, macroGoals: { p: 1200, c: 1800, f: 600 } });
  assert.equal(g.p, 1200);
  assert.equal(g.c, 1800);
  assert.equal(g.f, 600);
});

test('转义：HTML 特殊字符被转义', () => {
  const out = Core.esc('<a href="x">&\'</a>');
  assert.ok(!out.includes('<'), out);
  assert.ok(!out.includes('>'), out);
  assert.equal(out, '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(Core.esc(123), '123');
  assert.equal(Core.esc(null), '');
  assert.equal(Core.esc(undefined), '');
});

test('餐次定义：四餐且占比之和为 1', () => {
  assert.deepEqual(Core.MEALS.map((m) => m.key), ['breakfast', 'lunch', 'dinner', 'snack']);
  const sum = Core.MEALS.reduce((a, m) => a + m.share, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test('空状态：形状正确且各部分互不共享', () => {
  const a = Core.createEmptyState();
  const b = Core.createEmptyState();
  assert.deepEqual(Object.keys(a).sort(), ['days', 'foodEdits', 'foodUsage', 'foods', 'profile', 'weights']);
  assert.equal(a.profile.setupDone, false);
  a.days['2026-12-22'] = { meals: {} };
  assert.deepEqual(b.days, {});
});

test('交换份估算：按类别每份 90 千卡', () => {
  // 每份 (90 千卡) 的重量：米饭熟重 75 克、馒头 35 克、水果 150 克、奶 150 克、肉蛋 50 克、蔬菜 250 克、油 10 克
  assert.ok(near(Core.exchangeEstimate('米饭', 200).kcal, 240));
  assert.ok(near(Core.exchangeEstimate('馒头', 100).kcal, 100 / 35 * 90));
  assert.ok(near(Core.exchangeEstimate('苹果', 200).kcal, 120));
  assert.ok(near(Core.exchangeEstimate('牛奶', 250).kcal, 150));
  assert.ok(near(Core.exchangeEstimate('鸡蛋', 100).kcal, 180));
  assert.ok(near(Core.exchangeEstimate('清炒西兰花', 250).kcal, 90));
  assert.ok(near(Core.exchangeEstimate('食用油', 10).kcal, 90));
});

test('交换份估算：名称里有两类时份量平分给两类', () => {
  const r = Core.exchangeEstimate('番茄炒蛋', 200);
  assert.equal(r.parts.length, 2);
  // 番茄 100 克（蔬菜 250 克/份）+ 蛋 100 克（肉蛋 50 克/份）= 36 + 180
  assert.ok(near(r.kcal, 100 / 250 * 90 + 100 / 50 * 90));
  assert.equal(r.parts.reduce((a, p) => a + p.kcal, 0) > 0, true);
});

test('交换份估算：油条只按主食算，不按油算', () => {
  const r = Core.exchangeEstimate('油条', 100);
  assert.equal(r.parts.length, 1);
  assert.equal(r.parts[0].key, 'staple');
  assert.ok(near(r.kcal, 100 / 35 * 90));
});

test('交换份估算：认不出类别或份量不对时不给数字', () => {
  assert.equal(Core.exchangeEstimate('神秘料理', 100), null);
  assert.equal(Core.exchangeEstimate('', 100), null);
  assert.equal(Core.exchangeEstimate('苹果', 0), null);
  assert.equal(Core.exchangeEstimate('苹果', 6000), null);
  assert.equal(Core.exchangeEstimate('苹果', 'abc'), null);
});

test('交换份估算：每份 90 千卡，各大类都有每份重量', () => {
  assert.equal(Core.EXCHANGE_KCAL, 90);
  const keys = Core.EXCHANGE.map((c) => c.key).sort();
  assert.deepEqual(keys, ['dairy', 'fish', 'fruit', 'meat', 'nut', 'oil', 'soy', 'staple', 'veg']);
  for (const c of Core.EXCHANGE) {
    assert.ok(c.grams > 0 && c.grams <= 250);
    assert.ok(Array.isArray(c.kw) && c.kw.length > 0 && c.name && c.name.length > 1);
  }
});
