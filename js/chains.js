/* 连锁店菜品库：按品牌收录外卖、套餐和茶饮。
   每条记录二选一：
   - 官方：品牌自己公布的数值（每份），照录，带来源链接和日期
   - 估算：按配料拆成现有食物库里的条目和克数，热量由程序加总，不手写数字
   品牌大多不公开每道菜的营养，所以「估算」占多数，界面上会分别标出来。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foods.js'));
  else root.Chains = factory(root.Foods);
})(typeof self !== 'undefined' ? self : this, function (Foods) {
  'use strict';

  var CATEGORY = '连锁餐饮';
  var MAX_KCAL = 1000; // 每 100 克
  var MAX_MACRO = 100; // 每 100 克

  // 品牌：id、显示名、分组
  var BRANDS = [];

  // 菜品：
  //   官方：{ id, brand, name, grams, official: { kcal, p, c, f, url, date } } —— kcal 等是「这一份」的数值，grams 是这一份的重量
  //   估算：{ id, brand, name, parts: [['食物id', 克数], ...] }
  var ITEMS = [];

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function brandName(id, brands) {
    for (var i = 0; i < brands.length; i++) if (brands[i].id === id) return brands[i].name;
    return '';
  }

  function findFood(id) {
    for (var i = 0; i < Foods.BUILTIN.length; i++) if (Foods.BUILTIN[i].id === id) return Foods.BUILTIN[i];
    return null;
  }

  // 检查数据有没有问题，返回问题描述列表（空数组表示没问题）
  function validate(items, brands) {
    var problems = [];
    var seen = {};
    items.forEach(function (it, idx) {
      var tag = (it && it.id) || ('第 ' + (idx + 1) + ' 条');
      if (!it || typeof it !== 'object') { problems.push(tag + '：不是对象'); return; }
      if (typeof it.id !== 'string' || !it.id) problems.push(tag + '：缺少 id');
      else if (seen[it.id]) problems.push(tag + '：id 重复');
      else seen[it.id] = true;
      if (typeof it.name !== 'string' || !it.name.trim()) problems.push(tag + '：缺少菜名');
      if (!brandName(it.brand, brands)) problems.push(tag + '：品牌 "' + it.brand + '" 不在品牌表里');

      var total = null;
      if (it.official) {
        var o = it.official;
        if (!(isNum(it.grams) && it.grams > 0)) problems.push(tag + '：官方条目缺少每份克数');
        if (!(isNum(o.kcal) && o.kcal >= 0) || !(isNum(o.p) && o.p >= 0) || !(isNum(o.c) && o.c >= 0) || !(isNum(o.f) && o.f >= 0)) {
          problems.push(tag + '：官方数值不完整');
        }
        if (typeof o.url !== 'string' || !/^https?:\/\//.test(o.url)) problems.push(tag + '：官方数据缺少来源链接');
        if (typeof o.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) problems.push(tag + '：官方数据缺少日期');
        if (it.grams > 0 && isNum(o.kcal)) total = { kcal: o.kcal, p: o.p || 0, c: o.c || 0, f: o.f || 0, grams: it.grams };
      }
      if (it.parts) {
        if (it.official) problems.push(tag + '：official 和 parts 只能有一个');
        var sum = { kcal: 0, p: 0, c: 0, f: 0, grams: 0 };
        var ok = Array.isArray(it.parts) && it.parts.length > 0;
        if (!ok) problems.push(tag + '：parts 为空');
        (it.parts || []).forEach(function (p) {
          if (!Array.isArray(p) || typeof p[0] !== 'string' || !(isNum(p[1]) && p[1] > 0 && p[1] <= 5000)) {
            problems.push(tag + '：配料格式不对 ' + JSON.stringify(p));
            ok = false;
            return;
          }
          var f = findFood(p[0]);
          if (!f) { problems.push(tag + '：配料 ' + p[0] + ' 不在食物库里'); ok = false; return; }
          sum.kcal += f.kcal * p[1] / 100;
          sum.p += f.p * p[1] / 100;
          sum.c += f.c * p[1] / 100;
          sum.f += f.f * p[1] / 100;
          sum.grams += p[1];
        });
        if (ok && sum.grams > 0) total = sum;
      }
      if (!it.official && !it.parts) problems.push(tag + '：既没有 official 也没有 parts');
      if (total) {
        var k100 = total.kcal / total.grams * 100;
        if (!(k100 <= MAX_KCAL)) problems.push(tag + '：每 100 克 ' + round1(k100) + ' 大卡，超过上限');
        if (total.p / total.grams * 100 > MAX_MACRO || total.c / total.grams * 100 > MAX_MACRO || total.f / total.grams * 100 > MAX_MACRO) {
          problems.push(tag + '：每 100 克的蛋白质、碳水或脂肪超过 100 克');
        }
      }
    });
    return problems;
  }

  // 把数据整理成和 Foods.BUILTIN 一样的食物对象（每 100 克的数值 + 常用份量「份」）
  function build(items, brands) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var bn = brandName(it.brand, brands);
      var kcal = 0, p = 0, c = 0, f = 0, grams = 0;
      var chain = { origin: it.official ? 'official' : 'estimate' };
      if (it.official) {
        var o = it.official;
        grams = it.grams;
        kcal = o.kcal; p = o.p; c = o.c; f = o.f;
        chain.url = o.url;
        chain.date = o.date;
      } else {
        chain.parts = [];
        for (var j = 0; j < it.parts.length; j++) {
          var food = findFood(it.parts[j][0]);
          var g = it.parts[j][1];
          if (!food) continue;
          kcal += food.kcal * g / 100;
          p += food.p * g / 100;
          c += food.c * g / 100;
          f += food.f * g / 100;
          grams += g;
          chain.parts.push({ name: food.name, grams: g });
        }
      }
      if (!(grams > 0)) continue;
      out.push({
        id: 'chain_' + it.id,
        name: bn + ' ' + it.name,
        brand: bn,
        category: CATEGORY,
        kcal: round1(kcal / grams * 100),
        p: round1(p / grams * 100),
        c: round1(c / grams * 100),
        f: round1(f / grams * 100),
        unit: { name: '份', grams: Math.round(grams * 10) / 10 },
        custom: false,
        chain: chain,
      });
    }
    return out;
  }

  var cache = null;
  function foods() {
    if (!cache) cache = build(ITEMS, BRANDS);
    return cache;
  }

  return {
    CATEGORY: CATEGORY,
    BRANDS: BRANDS,
    ITEMS: ITEMS,
    validate: validate,
    build: build,
    foods: foods,
  };
});
