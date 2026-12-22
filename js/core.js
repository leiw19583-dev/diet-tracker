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

  // 照片编号（可选）：小写字母和数字，最多 40 个
  var PHOTO_ID = /^[a-z0-9]{1,40}$/;

  function isEntry(e) {
    return (
      isPlainObject(e) &&
      typeof e.id === 'string' && e.id.length > 0 &&
      (e.photo === undefined || (typeof e.photo === 'string' && PHOTO_ID.test(e.photo))) &&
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

  // ---------- 按食物交换份估算 ----------
  // 依据《中国居民膳食指南（2022）》配套的 T/CNSS 020-2023《食物交换份》：1 个交换份约 90 千卡。
  // 每份重量：谷薯杂豆类 25 克（生重），蔬菜类 250 克，水果类 150 克，畜禽肉蛋类 50 克，
  // 水产品类 90 克，大豆类 20 克，奶及制品类 150 克，坚果类 20 克，油脂类 10 克。
  // 中国营养学会的科普页另外给出：馒头 35 克、土豆 125 克约 1 份；熟米饭、熟面条按生重的 3 倍算 75 克（本书的近似值）。
  var EXCHANGE_KCAL = 90;
  var EXCHANGE = [
    { key: 'oil', name: '油脂类', grams: 10, kw: ['油', '黄油', '猪油', '奶油', '植物油', '橄榄油', '香油', '麻油'] },
    { key: 'nut', name: '坚果类', grams: 20, kw: ['坚果', '花生', '核桃', '杏仁', '腰果', '瓜子', '葵花籽', '芝麻', '松子', '开心果', '榛子', '巴旦木', '栗子'] },
    { key: 'dairy', name: '奶及制品类', grams: 150, kw: ['奶', '奶酪', '芝士', '炼乳'] },
    { key: 'soy', name: '大豆类', grams: 20, kw: ['豆腐', '豆浆', '豆干', '豆皮', '腐竹', '黄豆', '黑豆', '毛豆', '千张', '素鸡', '腐乳', '纳豆', '豆豉'] },
    { key: 'fish', name: '水产品类', grams: 90, kw: ['鱼', '虾', '蟹', '贝', '蛤', '牡蛎', '生蚝', '鱿鱼', '墨鱼', '海参', '海蜇', '螺', '鳗', '鳝'] },
    { key: 'meat', name: '畜禽肉蛋类', grams: 50, kw: ['肉', '牛肉', '羊肉', '猪肉', '鸡肉', '鸭肉', '鹅肉', '牛排', '鸡腿', '鸡翅', '鸡胸', '鸭腿', '排骨', '里脊', '牛腩', '培根', '火腿', '香肠', '腊肠', '蛋'] },
    { key: 'fruit', name: '水果类', grams: 150, kw: ['水果', '苹果', '梨', '桃', '葡萄', '提子', '香蕉', '橙', '橘', '桔', '柚', '柠檬', '芒果', '菠萝', '凤梨', '荔枝', '龙眼', '樱桃', '车厘子', '草莓', '蓝莓', '树莓', '猕猴桃', '奇异果', '火龙果', '哈密瓜', '西瓜', '香瓜', '甜瓜', '木瓜', '石榴', '柿子', '枣', '杏', '李', '梅', '山楂', '榴莲', '椰子', '无花果'] },
    { key: 'veg', name: '蔬菜类', grams: 250, kw: ['蔬菜', '青菜', '白菜', '菠菜', '生菜', '油麦菜', '芹菜', '韭菜', '西兰花', '花菜', '菜花', '黄瓜', '冬瓜', '南瓜', '苦瓜', '丝瓜', '西葫芦', '茄子', '番茄', '西红柿', '萝卜', '豆角', '四季豆', '豇豆', '豌豆', '青椒', '辣椒', '彩椒', '椒', '洋葱', '葱', '姜', '蒜', '菇', '木耳', '银耳', '海带', '紫菜', '笋', '藕', '豆芽', '空心菜', '上海青', '娃娃菜', '包菜', '卷心菜', '甘蓝', '秋葵', '香菜', '茼蒿', '菜'] },
    { key: 'staple', name: '谷薯杂豆类', grams: 25, kw: ['饭', '粥', '面', '粉', '米', '麦', '燕麦', '荞麦', '馒头', '饼', '面包', '年糕', '玉米', '薯', '土豆', '山药', '芋', '豆沙', '红豆', '绿豆', '芸豆'] },
  ];
  // 谷薯类常见熟食每份的重量和生重不同，先按这张表认，认不到再按生重 25 克
  var EXCHANGE_COOKED = [
    { key: 'staple', name: '谷薯杂豆类（薯类、玉米）', grams: 125, kw: ['土豆', '马铃薯', '红薯', '紫薯', '山药', '芋头', '芋', '玉米'] },
    { key: 'staple', name: '谷薯杂豆类（馒头、面包、饼）', grams: 35, kw: ['馒头', '花卷', '面包', '烧饼', '烙饼', '煎饼', '油条', '蛋糕', '饼', '包子', '饺子', '馄饨', '汤圆'] },
    { key: 'staple', name: '谷薯杂豆类（熟米饭、面条）', grams: 75, kw: ['饭', '粥', '面', '粉', '米线', '米粉', '河粉', '粉丝', '凉皮', '肠粉', '年糕'] },
  ];

  function hasKw(text, kw) {
    for (var i = 0; i < kw.length; i++) if (text.indexOf(kw[i]) !== -1) return true;
    return false;
  }

  // 按名称里的关键词归类，粗略估算热量。认不出类别、份量不对时返回 null。
  // 名称里同时出现几类（如「番茄炒蛋」）时，份量平分给这几类。
  function exchangeEstimate(name, grams) {
    var text = typeof name === 'string' ? name : '';
    var g = num(grams, NaN);
    if (!text || !(g > 0 && g <= 5000)) return null;
    var hits = [];
    var i, j;
    for (i = 0; i < EXCHANGE_COOKED.length; i++) {
      if (hasKw(text, EXCHANGE_COOKED[i].kw)) { hits.push(EXCHANGE_COOKED[i]); break; }
    }
    for (i = 0; i < EXCHANGE.length; i++) {
      var c = EXCHANGE[i];
      if (c.key === 'staple') {
        if (!hits.length && hasKw(text, c.kw)) hits.push(c);
        continue;
      }
      if (hasKw(text, c.kw)) hits.push(c);
    }
    // 油类只在没有别的类别时才算：油条、奶油这类词里有「油」，但不是油
    if (hits.length > 1) {
      var noOil = hits.filter(function (h) { return h.key !== 'oil'; });
      if (noOil.length) hits = noOil;
    }
    if (!hits.length) return null;
    var share = g / hits.length;
    var kcal = 0;
    var parts = [];
    for (j = 0; j < hits.length; j++) {
      var k = share / hits[j].grams * EXCHANGE_KCAL;
      kcal += k;
      parts.push({ key: hits[j].key, name: hits[j].name, grams: round1(share), kcal: round1(k) });
    }
    return { kcal: round1(kcal), parts: parts };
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
    EXCHANGE_KCAL: EXCHANGE_KCAL,
    EXCHANGE: EXCHANGE,
    exchangeEstimate: exchangeEstimate,
    esc: esc,
  };
});
