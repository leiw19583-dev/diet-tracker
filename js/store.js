/* 数据存取：localStorage 读写、饮食记录、体重、自定义食物、备份导入导出。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'), require('./foods.js'), require('./chains.js'));
  } else {
    root.Store = factory(root.Core, root.Foods, root.Chains);
  }
})(typeof self !== 'undefined' ? self : this, function (Core, Foods, Chains) {
  'use strict';

  var KEY = 'diet-tracker-v1';
  var MEAL_KEYS = Core.MEAL_KEYS;
  var round1 = Core.round1;

  // 上限：防止手滑输入离谱的数字
  var MAX_NAME = 60;
  var MAX_GRAMS = 5000;
  var MAX_NUTRIENT = 50000; // 一条记录的热量上限：5000 克食用油约 4.5 万大卡，要容得下
  var MAX_FOOD_KCAL = 1000; // 每 100 克
  var MAX_FOOD_MACRO = 100; // 每 100 克
  var WEIGHT_MIN = 30;
  var WEIGHT_MAX = 300;

  var seq = 0;
  function newId() {
    seq += 1;
    return Date.now().toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  // 接受数字或数字字符串；其余一律当作无效
  function toNum(v) {
    return Core.num(v, NaN);
  }

  function nonNeg(v) {
    return isNum(v) && v >= 0;
  }

  function cleanName(v) {
    return typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '';
  }

  function emptyDay() {
    return { meals: { breakfast: [], lunch: [], dinner: [], snack: [] }, burned: 0 };
  }

  // 照片编号：小写字母和数字，最多 40 个（和 core.js 的规则一致）
  var PHOTO_ID = /^[a-z0-9]{1,40}$/;

  function isValidEntry(e) {
    return (
      !!e && typeof e === 'object' && !Array.isArray(e) &&
      (e.photo === undefined || (typeof e.photo === 'string' && PHOTO_ID.test(e.photo))) &&
      typeof e.name === 'string' && e.name.trim().length > 0 &&
      isNum(e.grams) && e.grams > 0 && e.grams <= MAX_GRAMS &&
      nonNeg(e.kcal) && e.kcal <= MAX_NUTRIENT &&
      nonNeg(e.p) && e.p <= MAX_NUTRIENT &&
      nonNeg(e.c) && e.c <= MAX_NUTRIENT &&
      nonNeg(e.f) && e.f <= MAX_NUTRIENT
    );
  }

  function isValidFood(f) {
    return (
      !!f && typeof f === 'object' && !Array.isArray(f) &&
      typeof f.name === 'string' && f.name.trim().length > 0 &&
      nonNeg(f.kcal) && f.kcal <= MAX_FOOD_KCAL &&
      nonNeg(f.p) && f.p <= MAX_FOOD_MACRO &&
      nonNeg(f.c) && f.c <= MAX_FOOD_MACRO &&
      nonNeg(f.f) && f.f <= MAX_FOOD_MACRO
    );
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // 只接受已知字段，数值限制在合理范围内，垃圾值保持原样
  function sanitizeProfile(patch, base) {
    var p = Object.assign({}, base);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return p;

    if (patch.sex === 'male' || patch.sex === 'female') p.sex = patch.sex;
    if (['lose', 'maintain', 'gain'].indexOf(patch.goalType) !== -1) p.goalType = patch.goalType;

    var age = toNum(patch.age);
    if (age > 0) p.age = Math.round(clamp(age, 10, 100));

    var height = toNum(patch.height);
    if (height > 0) p.height = round1(clamp(height, 100, 250));

    var weight = toNum(patch.weight);
    if (weight > 0) p.weight = round1(clamp(weight, WEIGHT_MIN, WEIGHT_MAX));

    var target = toNum(patch.targetWeight);
    if (target > 0) p.targetWeight = round1(clamp(target, WEIGHT_MIN, WEIGHT_MAX));

    var cal = toNum(patch.calorieGoal);
    if (cal >= 0) p.calorieGoal = Math.round(clamp(cal, 0, 8000));

    if (patch.macroGoals && typeof patch.macroGoals === 'object' && !Array.isArray(patch.macroGoals)) {
      var mg = Object.assign({}, p.macroGoals);
      ['p', 'c', 'f'].forEach(function (k) {
        var v = toNum(patch.macroGoals[k]);
        if (v >= 0) mg[k] = round1(clamp(v, 0, 2000));
      });
      p.macroGoals = mg;
    }

    if (typeof patch.setupDone === 'boolean') p.setupDone = patch.setupDone;
    return p;
  }

  function normalize(obj) {
    var weights = obj.weights.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    return {
      profile: sanitizeProfile(obj.profile, Core.defaultProfile()),
      days: obj.days,
      weights: weights,
      foods: obj.foods,
      foodUsage: obj.foodUsage,
      foodEdits: isPlainObject(obj.foodEdits) ? obj.foodEdits : {},
    };
  }

  function create(storage) {
    var hasStorage = !!storage && typeof storage.setItem === 'function';

    var store = {
      state: Core.createEmptyState(),
      corrupted: false,
      corruptedRaw: '',
      persistent: hasStorage,
    };

    function save() {
      if (!hasStorage) {
        store.persistent = false;
        return false;
      }
      try {
        storage.setItem(KEY, JSON.stringify(store.state));
        store.persistent = true;
        return true;
      } catch (e) {
        store.persistent = false;
        return false;
      }
    }

    function ensureDay(date) {
      var day = store.state.days[date];
      if (!day) {
        day = emptyDay();
        store.state.days[date] = day;
      }
      // 补齐可能缺失的餐次
      for (var i = 0; i < MEAL_KEYS.length; i++) {
        if (!Array.isArray(day.meals[MEAL_KEYS[i]])) day.meals[MEAL_KEYS[i]] = [];
      }
      return day;
    }

    // 一天里既没有记录也没有消耗，就不留在数据里
    function pruneDay(date) {
      var day = store.state.days[date];
      if (!day) return;
      var empty = MEAL_KEYS.every(function (k) { return day.meals[k].length === 0; });
      if (empty && !(day.burned > 0)) delete store.state.days[date];
    }

    function findCustom(id) {
      var foods = store.state.foods;
      for (var i = 0; i < foods.length; i++) {
        if (foods[i].id === id) return foods[i];
      }
      return null;
    }

    function sameName(list, name, exceptId) {
      var lower = name.toLowerCase();
      return list.some(function (f) {
        return f.id !== exceptId && typeof f.name === 'string' && f.name.trim().toLowerCase() === lower;
      });
    }

    function has(obj, key) {
      return Object.prototype.hasOwnProperty.call(obj, key);
    }

    // 内置食物 + 连锁店菜品（都算「基础食物」，可以改、可以恢复默认）
    function baseFoods() {
      return Foods.BUILTIN.concat(Chains.foods());
    }

    function findBuiltin(id) {
      var base = baseFoods();
      for (var i = 0; i < base.length; i++) {
        if (base[i].id === id) return base[i];
      }
      return null;
    }

    store.save = save;

    store.load = function () {
      var raw = null;
      if (storage && typeof storage.getItem === 'function') {
        try {
          raw = storage.getItem(KEY);
        } catch (e) {
          store.persistent = false;
        }
      }
      if (raw === null || raw === undefined || raw === '') {
        store.state = Core.createEmptyState();
        store.corrupted = false;
        store.corruptedRaw = '';
        return;
      }
      var obj = null;
      var ok = false;
      try {
        obj = JSON.parse(raw);
        ok = Core.validateBackup(obj).ok;
      } catch (e) {
        ok = false;
      }
      if (!ok) {
        // 旧数据读不懂：先用空状态，但不覆盖原文，等用户下次保存时才写
        store.corrupted = true;
        store.corruptedRaw = String(raw);
        store.state = Core.createEmptyState();
        return;
      }
      store.state = normalize(obj);
      store.corrupted = false;
      store.corruptedRaw = '';
    };

    store.getDay = function (date) {
      var day = store.state.days[date];
      if (!day) return emptyDay();
      var out = emptyDay();
      for (var i = 0; i < MEAL_KEYS.length; i++) {
        var k = MEAL_KEYS[i];
        out.meals[k] = Array.isArray(day.meals[k]) ? clone(day.meals[k]) : [];
      }
      out.burned = nonNeg(day.burned) ? day.burned : 0;
      return out;
    };

    store.addEntry = function (date, meal, data) {
      if (!Core.isValidDate(date) || MEAL_KEYS.indexOf(meal) === -1) return null;
      if (!isValidEntry(data)) return null;
      var entry = {
        id: newId(),
        foodId: typeof data.foodId === 'string' ? data.foodId : null,
        name: cleanName(data.name),
        grams: round1(data.grams),
        kcal: round1(data.kcal),
        p: round1(data.p),
        c: round1(data.c),
        f: round1(data.f),
      };
      if (typeof data.photo === 'string') entry.photo = data.photo;
      ensureDay(date).meals[meal].push(entry);
      save();
      return clone(entry);
    };

    store.updateEntry = function (date, meal, entryId, patch) {
      if (!Core.isValidDate(date) || MEAL_KEYS.indexOf(meal) === -1) return false;
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
      var day = store.state.days[date];
      if (!day || !Array.isArray(day.meals[meal])) return false;
      var list = day.meals[meal];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== entryId) continue;
        var merged = Object.assign({}, list[i]);
        ['foodId', 'name', 'grams', 'kcal', 'p', 'c', 'f'].forEach(function (k) {
          if (Object.prototype.hasOwnProperty.call(patch, k)) merged[k] = patch[k];
        });
        // photo：传 null 或空串表示去掉照片；传别的必须是合法的编号
        if (Object.prototype.hasOwnProperty.call(patch, 'photo')) {
          if (patch.photo === null || patch.photo === '') delete merged.photo;
          else if (typeof patch.photo === 'string' && PHOTO_ID.test(patch.photo)) merged.photo = patch.photo;
          else return false;
        }
        if (!isValidEntry(merged)) return false;
        merged.name = cleanName(merged.name);
        merged.grams = round1(merged.grams);
        merged.kcal = round1(merged.kcal);
        merged.p = round1(merged.p);
        merged.c = round1(merged.c);
        merged.f = round1(merged.f);
        list[i] = merged;
        save();
        return true;
      }
      return false;
    };

    store.removeEntry = function (date, meal, entryId) {
      if (!Core.isValidDate(date) || MEAL_KEYS.indexOf(meal) === -1) return false;
      var day = store.state.days[date];
      if (!day || !Array.isArray(day.meals[meal])) return false;
      var list = day.meals[meal];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== entryId) continue;
        list.splice(i, 1);
        pruneDay(date);
        save();
        return true;
      }
      return false;
    };

    store.setBurned = function (date, kcal) {
      if (!Core.isValidDate(date)) return false;
      var v = toNum(kcal);
      if (!(v >= 0)) return false;
      ensureDay(date).burned = round1(Math.min(v, MAX_NUTRIENT));
      pruneDay(date);
      save();
      return true;
    };

    store.setWeight = function (date, kg) {
      if (!Core.isValidDate(date)) return false;
      var v = toNum(kg);
      if (!(v >= WEIGHT_MIN && v <= WEIGHT_MAX)) return false;
      var rec = { date: date, kg: round1(v) };
      var weights = store.state.weights;
      var replaced = false;
      for (var i = 0; i < weights.length; i++) {
        if (weights[i].date === date) {
          weights[i] = rec;
          replaced = true;
          break;
        }
      }
      if (!replaced) weights.push(rec);
      weights.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      // 记的是最新一天时，资料里的「当前体重」跟着变，基础代谢才不会一直按旧体重算
      if (weights[weights.length - 1].date === date) store.state.profile.weight = rec.kg;
      save();
      return true;
    };

    store.removeWeight = function (date) {
      var weights = store.state.weights;
      for (var i = 0; i < weights.length; i++) {
        if (weights[i].date === date) {
          weights.splice(i, 1);
          save();
          return true;
        }
      }
      return false;
    };

    store.latestWeight = function (date) {
      var weights = store.state.weights;
      var best = null;
      for (var i = 0; i < weights.length; i++) {
        if (weights[i].date <= date && (!best || weights[i].date > best.date)) best = weights[i];
      }
      return best ? { date: best.date, kg: best.kg } : null;
    };

    store.addCustomFood = function (data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      var name = cleanName(data.name);
      if (!name) return null;
      if (sameName(store.state.foods, name, null) || sameName(baseFoods(), name, null)) return null;
      var candidate = { name: name, kcal: toNum(data.kcal), p: toNum(data.p), c: toNum(data.c), f: toNum(data.f) };
      if (!isValidFood(candidate)) return null;

      var unitName = typeof data.unitName === 'string' ? data.unitName.trim().slice(0, 10) : '';
      var unitGrams = toNum(data.unitGrams);
      var food = {
        id: 'c' + newId(),
        name: name,
        category: '自定义',
        kcal: round1(candidate.kcal),
        p: round1(candidate.p),
        c: round1(candidate.c),
        f: round1(candidate.f),
        unit: {
          name: unitName || '份',
          grams: unitGrams > 0 ? round1(Math.min(unitGrams, MAX_GRAMS)) : 100,
        },
        custom: true,
      };
      store.state.foods.push(food);
      save();
      return clone(food);
    };

    store.updateCustomFood = function (id, patch) {
      var food = findCustom(id);
      if (!food || !patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
      var merged = {
        name: Object.prototype.hasOwnProperty.call(patch, 'name') ? cleanName(patch.name) : food.name,
        kcal: Object.prototype.hasOwnProperty.call(patch, 'kcal') ? toNum(patch.kcal) : food.kcal,
        p: Object.prototype.hasOwnProperty.call(patch, 'p') ? toNum(patch.p) : food.p,
        c: Object.prototype.hasOwnProperty.call(patch, 'c') ? toNum(patch.c) : food.c,
        f: Object.prototype.hasOwnProperty.call(patch, 'f') ? toNum(patch.f) : food.f,
      };
      if (!isValidFood(merged)) return false;
      if (sameName(store.state.foods, merged.name, id) || sameName(baseFoods(), merged.name, id)) return false;

      // 单位：传了就必须是有效值，不能悄悄丢掉
      var unitName = food.unit ? food.unit.name : '份';
      var unitGrams = food.unit ? food.unit.grams : 100;
      if (Object.prototype.hasOwnProperty.call(patch, 'unitName')) {
        if (typeof patch.unitName !== 'string' || !patch.unitName.trim()) return false;
        unitName = patch.unitName.trim().slice(0, 10);
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'unitGrams')) {
        var g = toNum(patch.unitGrams);
        if (!(g > 0)) return false;
        unitGrams = round1(Math.min(g, MAX_GRAMS));
      }

      food.name = merged.name;
      food.kcal = round1(merged.kcal);
      food.p = round1(merged.p);
      food.c = round1(merged.c);
      food.f = round1(merged.f);
      food.unit = { name: unitName, grams: unitGrams };
      save();
      return true;
    };

    store.removeCustomFood = function (id) {
      var foods = store.state.foods;
      for (var i = 0; i < foods.length; i++) {
        if (foods[i].id === id) {
          foods.splice(i, 1);
          save();
          return true;
        }
      }
      return false;
    };

    store.recordFoodUse = function (foodId) {
      if (!store.findFood(foodId)) return false;
      var usage = store.state.foodUsage;
      usage[foodId] = (isNum(usage[foodId]) ? usage[foodId] : 0) + 1;
      save();
      return true;
    };

    store.updateProfile = function (patch) {
      store.state.profile = sanitizeProfile(patch, store.state.profile);
      save();
      return store.state.profile;
    };

    store.allFoods = function () {
      var edits = store.state.foodEdits || {};
      var builtin = baseFoods().map(function (f) {
        var e = edits[f.id];
        if (!e) return f;
        // 基础食物被用户改过：返回改后的副本，原始表不动
        return Object.assign({}, f, {
          kcal: e.kcal,
          p: e.p,
          c: e.c,
          f: e.f,
          unit: {
            name: typeof e.unitName === 'string' && e.unitName ? e.unitName : f.unit.name,
            grams: e.unitGrams > 0 ? e.unitGrams : f.unit.grams,
          },
          custom: false,
          edited: true,
        });
      });
      return builtin.concat(store.state.foods);
    };

    // 修改食物的营养素（每 100 克）和份量单位。内置食物的修改单独存放，可恢复默认。
    store.editFood = function (id, patch) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
      if (findCustom(id)) return store.updateCustomFood(id, patch);
      var base = findBuiltin(id);
      if (!base) return false;

      var edits = store.state.foodEdits;
      var cur = edits[id] || {
        kcal: base.kcal, p: base.p, c: base.c, f: base.f,
        unitName: base.unit.name, unitGrams: base.unit.grams,
      };
      var merged = { name: base.name };
      ['kcal', 'p', 'c', 'f'].forEach(function (k) {
        merged[k] = has(patch, k) ? toNum(patch[k]) : cur[k];
      });
      if (!isValidFood(merged)) return false;

      var unitName = cur.unitName;
      var unitGrams = cur.unitGrams;
      if (has(patch, 'unitName')) {
        if (typeof patch.unitName !== 'string' || !patch.unitName.trim()) return false;
        unitName = patch.unitName.trim().slice(0, 10);
      }
      if (has(patch, 'unitGrams')) {
        var g = toNum(patch.unitGrams);
        if (!(g > 0)) return false;
        unitGrams = round1(Math.min(g, MAX_GRAMS));
      }

      edits[id] = {
        kcal: round1(merged.kcal),
        p: round1(merged.p),
        c: round1(merged.c),
        f: round1(merged.f),
        unitName: unitName,
        unitGrams: unitGrams,
      };
      save();
      return true;
    };

    store.resetFoodEdit = function (id) {
      var edits = store.state.foodEdits;
      if (!edits || !has(edits, id)) return false;
      delete edits[id];
      save();
      return true;
    };

    store.findFood = function (id) {
      var all = store.allFoods();
      for (var i = 0; i < all.length; i++) {
        if (all[i].id === id) return all[i];
      }
      return null;
    };

    store.exportJSON = function () {
      return JSON.stringify(store.state);
    };

    store.importJSON = function (text) {
      var obj;
      try {
        obj = JSON.parse(text);
      } catch (e) {
        return { ok: false, error: '这不是一个有效的备份文件。' };
      }
      var r = Core.validateBackup(obj);
      if (!r.ok) return r;
      store.state = normalize(obj);
      store.corrupted = false;
      store.corruptedRaw = '';
      save();
      return { ok: true };
    };

    store.clearAll = function () {
      store.state = Core.createEmptyState();
      store.corrupted = false;
      store.corruptedRaw = '';
      save();
    };

    return store;
  }

  return { create: create, KEY: KEY };
});
