/* 核心逻辑：日期、热量计算、体重、备份校验。不依赖浏览器，Node 里可直接测试。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MEALS = [
    { key: 'breakfast', name: '早餐', icon: '🍣', share: 0.25 },
    { key: 'lunch', name: '午餐', icon: '🍱', share: 0.35 },
    { key: 'dinner', name: '晚餐', icon: '🍲', share: 0.28 },
    { key: 'snack', name: '加餐', icon: '🍎', share: 0.12 },
  ];
  var MEAL_KEYS = MEALS.map(function (m) { return m.key; });

  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  // ---------- 数值工具 ----------

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return typeof n === 'number' && isFinite(n) ? n : fallback;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // 加一个极小量再取整：38.85 在二进制里是 38.84999…，不加会向下取成 38.8
  function round1(v) {
    var r = Math.round((v + 1e-9) * 10) / 10;
    return r === 0 ? 0 : r; // 避免出现 -0
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function isNonNeg(v) {
    return isNum(v) && v >= 0;
  }

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  // ---------- 日期（一律本地时区的 YYYY-MM-DD） ----------

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function formatDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseDate(s) {
    if (typeof s !== 'string' || !DATE_RE.test(s)) return null;
    var p = s.split('-');
    var y = +p[0], m = +p[1], d = +p[2];
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, m - 1, d);
    // 用本地年月日回写，防止 2 月 31 日这类假日期被自动进位
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function isValidDate(s) {
    return parseDate(s) !== null;
  }

  function todayStr() {
    return formatDate(new Date());
  }

  function addDays(dateStr, n) {
    var d = parseDate(dateStr);
    if (!d) return null;
    return formatDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + num(n, 0)));
  }

  function formatDateCN(dateStr) {
    var d = parseDate(dateStr);
    if (!d) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function weekdayCN(dateStr) {
    var d = parseDate(dateStr);
    if (!d) return '';
    return '日一二三四五六'.charAt(d.getDay());
  }

  function weekOf(dateStr) {
    var d = parseDate(dateStr);
    if (!d) return [];
    var start = addDays(dateStr, -d.getDay());
    var out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(start, i));
    return out;
  }

  // ---------- 默认数据 ----------

  function defaultProfile() {
    return {
      sex: 'female',
      age: 28,
      height: 165,
      weight: 60,
      targetWeight: 55,
      goalType: 'lose',
      calorieGoal: 0, // 0 = 自动计算
      macroGoals: { p: 0, c: 0, f: 0 }, // 0 = 自动计算
      setupDone: false,
    };
  }

  function createEmptyState() {
    return {
      profile: defaultProfile(),
      days: {},
      weights: [],
      foods: [],
      foodUsage: {},
      foodEdits: {}, // 用户对内置食物的修改：{ 食物id: { kcal, p, c, f, unitName, unitGrams } }
    };
  }

  // ---------- 目标计算 ----------

  // Mifflin-St Jeor 基础代谢 × 1.375（轻度活动），再按目标增减
  function calcGoals(profile) {
    var p = isPlainObject(profile) ? profile : {};
    var sex = p.sex === 'male' ? 'male' : 'female';
    var age = clamp(num(p.age, 28), 10, 100);
    var height = clamp(num(p.height, 165), 100, 250);
    var weight = clamp(num(p.weight, 60), 30, 300);
    var goalType = p.goalType === 'maintain' || p.goalType === 'gain' ? p.goalType : 'lose';

    var bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161);
    var factor = goalType === 'lose' ? 0.8 : goalType === 'gain' ? 1.1 : 1;
    var auto = Math.max(1200, Math.round((bmr * 1.375 * factor) / 10) * 10);

    var calorieGoal = num(p.calorieGoal, 0);
    calorieGoal = calorieGoal > 0 ? Math.round(clamp(calorieGoal, 500, 8000)) : auto;

    var mg = isPlainObject(p.macroGoals) ? p.macroGoals : {};
    var mp = num(mg.p, 0), mc = num(mg.c, 0), mf = num(mg.f, 0);
    if (mp > 0 && mc > 0 && mf > 0) {
      // 手动填写的营养素原样使用（界面已限制在 2000 克以内），不再悄悄改小
      return {
        calorieGoal: calorieGoal,
        p: round1(clamp(mp, 0, 2000)),
        c: round1(clamp(mc, 0, 2000)),
        f: round1(clamp(mf, 0, 2000)),
      };
    }
    // 25% 蛋白 / 50% 碳水 / 25% 脂肪
    return {
      calorieGoal: calorieGoal,
      p: round1((calorieGoal * 0.25) / 4),
      c: round1((calorieGoal * 0.5) / 4),
      f: round1((calorieGoal * 0.25) / 9),
    };
  }

  // ---------- 营养素 ----------

  // food 的 kcal/p/c/f 按每 100 克计
  function scaleNutrients(food, grams) {
    var zero = { kcal: 0, p: 0, c: 0, f: 0 };
    var g = num(grams, 0);
    if (!isPlainObject(food) || !(g > 0)) return zero;
    var k = g / 100;
    return {
      kcal: round1(num(food.kcal, 0) * k),
      p: round1(num(food.p, 0) * k),
      c: round1(num(food.c, 0) * k),
      f: round1(num(food.f, 0) * k),
    };
  }

  function sumItems(items) {
    var t = { kcal: 0, p: 0, c: 0, f: 0 };
    if (!Array.isArray(items)) return t;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!isPlainObject(it)) continue;
      t.kcal += num(it.kcal, 0);
      t.p += num(it.p, 0);
      t.c += num(it.c, 0);
      t.f += num(it.f, 0);
    }
    return { kcal: round1(t.kcal), p: round1(t.p), c: round1(t.c), f: round1(t.f) };
  }

  function dayTotals(day) {
    var t = { kcal: 0, p: 0, c: 0, f: 0, burned: 0 };
    if (!isPlainObject(day)) return t;
    var meals = isPlainObject(day.meals) ? day.meals : {};
    for (var i = 0; i < MEAL_KEYS.length; i++) {
      var s = sumItems(meals[MEAL_KEYS[i]]);
      t.kcal += s.kcal;
      t.p += s.p;
      t.c += s.c;
      t.f += s.f;
    }
    t.kcal = round1(t.kcal);
    t.p = round1(t.p);
    t.c = round1(t.c);
    t.f = round1(t.f);
    t.burned = round1(Math.max(0, num(day.burned, 0)));
    return t;
  }

  // 剩余 = 目标 - 摄入 + 运动消耗（可为负，表示超标）
  function remaining(goal, intake, burned) {
    return round1(num(goal, 0) - num(intake, 0) + num(burned, 0));
  }

  // ---------- 体重 ----------

  function bmi(heightCm, kg) {
    var h = num(heightCm, 0), w = num(kg, 0);
    if (!(h > 0) || !(w > 0)) return 0;
    var m = h / 100;
    return round1(w / (m * m));
  }

  function bmiLabel(v) {
    if (!(v >= 18.5)) return '偏瘦';
    if (v < 24) return '正常';
    if (v < 28) return '超重';
    return '肥胖';
  }

  // 窗口 [endDate - days + 1, endDate] 内每天至多一条，同一天取数组里最后一条
  function weightSeries(weights, days, endDate) {
    if (!Array.isArray(weights) || !isValidDate(endDate)) return [];
    var n = Math.max(1, Math.floor(num(days, 1)));
    var start = addDays(endDate, -n + 1);
    var byDate = {};
    for (var i = 0; i < weights.length; i++) {
      var w = weights[i];
      if (!isPlainObject(w) || !isValidDate(w.date) || !isNum(w.kg)) continue;
      if (w.date < start || w.date > endDate) continue;
      byDate[w.date] = { date: w.date, kg: w.kg };
    }
    return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
  }

  function weightChange(weights, days, endDate) {
    var s = weightSeries(weights, days, endDate);
    if (s.length < 2) return null;
    return round1(s[s.length - 1].kg - s[0].kg);
  }

  // ---------- 备份校验 ----------

  // 上限和 store.js 保持一致：导入一份手工改过的备份时，离谱的数值不能进来。
  // 记录的热量上限要容得下最大份量（5000 克食用油约 4.5 万大卡），否则会「能记、导回来被拒」。
  var LIMIT = { grams: 5000, nutrient: 50000, foodKcal: 1000, foodMacro: 100, weightMin: 30, weightMax: 300 };

  function isEntry(e) {
    return (
      isPlainObject(e) &&
      typeof e.id === 'string' && e.id.length > 0 &&
      typeof e.name === 'string' && e.name.trim().length > 0 &&
      isNum(e.grams) && e.grams > 0 && e.grams <= LIMIT.grams &&
      isNonNeg(e.kcal) && e.kcal <= LIMIT.nutrient &&
      isNonNeg(e.p) && e.p <= LIMIT.nutrient &&
      isNonNeg(e.c) && e.c <= LIMIT.nutrient &&
      isNonNeg(e.f) && e.f <= LIMIT.nutrient
    );
  }

  function isFood(f) {
    return (
      isPlainObject(f) &&
      typeof f.id === 'string' && f.id.length > 0 &&
      typeof f.name === 'string' && f.name.trim().length > 0 &&
      isNonNeg(f.kcal) && f.kcal <= LIMIT.foodKcal &&
      isNonNeg(f.p) && f.p <= LIMIT.foodMacro &&
      isNonNeg(f.c) && f.c <= LIMIT.foodMacro &&
      isNonNeg(f.f) && f.f <= LIMIT.foodMacro
    );
  }

  function validateBackup(obj) {
    if (!isPlainObject(obj)) return { ok: false, error: '备份文件的格式不对，应为一段 JSON 对象。' };
    if (!isPlainObject(obj.profile)) return { ok: false, error: '备份里缺少个人资料。' };
    if (!isPlainObject(obj.days)) return { ok: false, error: '备份里缺少饮食记录。' };
    if (!Array.isArray(obj.weights)) return { ok: false, error: '备份里的体重记录格式不对。' };
    if (!Array.isArray(obj.foods)) return { ok: false, error: '备份里的自定义食物格式不对。' };
    if (!isPlainObject(obj.foodUsage)) return { ok: false, error: '备份里的食物使用次数格式不对。' };

    var dates = Object.keys(obj.days);
    for (var i = 0; i < dates.length; i++) {
      var date = dates[i];
      if (!isValidDate(date)) return { ok: false, error: '备份里有不是日期的记录：' + date };
      var day = obj.days[date];
      if (!isPlainObject(day) || !isPlainObject(day.meals)) {
        return { ok: false, error: date + ' 的饮食记录格式不对。' };
      }
      if (day.burned !== undefined && !isNonNeg(day.burned)) {
        return { ok: false, error: date + ' 的运动消耗不是数字。' };
      }
      for (var m = 0; m < MEAL_KEYS.length; m++) {
        var key = MEAL_KEYS[m];
        var items = day.meals[key];
        if (!Array.isArray(items)) return { ok: false, error: date + ' 缺少「' + MEALS[m].name + '」这一餐的记录。' };
        for (var j = 0; j < items.length; j++) {
          if (!isEntry(items[j])) return { ok: false, error: date + ' 有一条饮食记录不完整。' };
        }
      }
    }

    var seenDates = {};
    for (var w = 0; w < obj.weights.length; w++) {
      var rec = obj.weights[w];
      if (!isPlainObject(rec) || !isValidDate(rec.date) || !isNum(rec.kg) ||
          !(rec.kg >= LIMIT.weightMin && rec.kg <= LIMIT.weightMax)) {
        return { ok: false, error: '备份里有一条体重记录不正确。' };
      }
      if (seenDates[rec.date]) return { ok: false, error: '备份里 ' + rec.date + ' 有两条体重记录。' };
      seenDates[rec.date] = true;
    }

    for (var f = 0; f < obj.foods.length; f++) {
      if (!isFood(obj.foods[f])) return { ok: false, error: '备份里有一条自定义食物不正确。' };
    }

    var usageKeys = Object.keys(obj.foodUsage);
    for (var u = 0; u < usageKeys.length; u++) {
      if (!isNum(obj.foodUsage[usageKeys[u]])) return { ok: false, error: '备份里的食物使用次数不是数字。' };
    }

    if (obj.foodEdits !== undefined) {
      if (!isPlainObject(obj.foodEdits)) return { ok: false, error: '备份里的食物修改记录格式不对。' };
      var editKeys = Object.keys(obj.foodEdits);
      for (var e = 0; e < editKeys.length; e++) {
        var ed = obj.foodEdits[editKeys[e]];
        var okEdit =
          isPlainObject(ed) &&
          isNonNeg(ed.kcal) && ed.kcal <= 1000 &&
          isNonNeg(ed.p) && ed.p <= 100 &&
          isNonNeg(ed.c) && ed.c <= 100 &&
          isNonNeg(ed.f) && ed.f <= 100 &&
          (ed.unitName === undefined || typeof ed.unitName === 'string') &&
          (ed.unitGrams === undefined || (isNum(ed.unitGrams) && ed.unitGrams > 0 && ed.unitGrams <= 5000));
        if (!okEdit) return { ok: false, error: '备份里有一条食物修改记录不正确。' };
      }
    }

    return { ok: true };
  }

  // ---------- 转义 ----------

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return {
    MEALS: MEALS,
    MEAL_KEYS: MEAL_KEYS,
    num: num,
    round1: round1,
    isValidDate: isValidDate,
    todayStr: todayStr,
    addDays: addDays,
    formatDateCN: formatDateCN,
    weekdayCN: weekdayCN,
    weekOf: weekOf,
    defaultProfile: defaultProfile,
    createEmptyState: createEmptyState,
    calcGoals: calcGoals,
    scaleNutrients: scaleNutrients,
    sumItems: sumItems,
    dayTotals: dayTotals,
    remaining: remaining,
    bmi: bmi,
    bmiLabel: bmiLabel,
    weightSeries: weightSeries,
    weightChange: weightChange,
    validateBackup: validateBackup,
    esc: esc,
  };
});
