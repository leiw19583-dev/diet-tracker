/* 界面层：四个标签页、添加/修改饮食、记体重、食物库、设置与备份。
   逻辑都在 core.js / store.js / chart.js 里，这里只负责显示和收集输入。 */
(function () {
  'use strict';

  var Core = window.Core;
  var Store = window.Store;
  var Chart = window.Chart;
  var Bridge = window.Bridge;
  var Chains = window.Chains;
  var Dishes = window.Dishes;
  var Lookup = window.Lookup;
  var Photos = window.Photos;
  var esc = Core.esc;

  var ICON = {
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };

  // ---------- 存储 ----------

  // 旧数据读不懂时先拦住写入，等用户决定保留哪一份
  var gate = { blocked: false };

  function safeStorage() {
    try {
      var ls = window.localStorage;
      if (!ls) return null;
      return {
        getItem: function (k) { return ls.getItem(k); },
        setItem: function (k, v) { if (!gate.blocked) ls.setItem(k, v); },
        removeItem: function (k) { ls.removeItem(k); },
      };
    } catch (e) {
      return null;
    }
  }

  var store = Store.create(safeStorage());
  store.load();
  if (store.corrupted) gate.blocked = true;

  // 联网搜索（查包装食品和常见食材的热量）。网页版走 fetch，App 里由 Java 代发。
  var lookup = Lookup.create({
    fetchText: function (url) { return Bridge.onlineGet(url); },
    storage: (function () {
      try { return window.localStorage || null; } catch (e) { return null; }
    })(),
  });
  // 照片：App 里存应用私有目录，网页版存 IndexedDB；都没有时是个空壳，不会报错
  var photos = Photos.create(Photos.pickBackend(window.DietApp, window.indexedDB));
  var photoUrls = {}; // 照片编号 → dataUrl 的内存缓存

  var ui = { tab: 'home', date: Core.todayStr(), range: 30, foodsQuery: '', foodsCat: '全部' };
  var forms = {};
  var sheets = [];

  var main = document.getElementById('main');
  var sheetRoot = document.getElementById('sheet-root');
  var toastEl = document.getElementById('toast');
  var fileInput = document.getElementById('import-file');
  var fab = document.querySelector('.fab');
  var toastTimer = null;

  // ---------- 小工具 ----------

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function kcal(v) { return String(Math.round(Core.num(v, 0))); }
  function n1(v) { return String(Core.round1(Core.num(v, 0))); }
  function g1(v) { return Core.round1(Core.num(v, 0)).toFixed(1); }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function mealDef(key) {
    for (var i = 0; i < Core.MEALS.length; i++) if (Core.MEALS[i].key === key) return Core.MEALS[i];
    return null;
  }

  function goals() { return Core.calcGoals(store.state.profile); }

  function field(label, id, value, unit, mode, opts) {
    opts = opts || {};
    return (
      '<label class="field' + (opts.wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' +
      '<input type="' + (opts.text ? 'text' : 'number') + '" id="' + id + '"' +
      (opts.text ? ' maxlength="60"' : ' inputmode="' + (mode || 'decimal') + '" step="' + (opts.step || 'any') + '"') +
      ' value="' + esc(value === null || value === undefined ? '' : value) + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') +
      (opts.disabled ? ' disabled' : '') +
      (opts.input ? ' data-input="' + opts.input + '"' : '') +
      (opts.attrs || '') +
      '>' + (unit ? '<em>' + esc(unit) + '</em>' : '') + '</label>'
    );
  }

  function segHTML(form, fieldName, options, current) {
    var isRange = form === 'range';
    return (
      '<div class="seg" role="group">' +
      options.map(function (o) {
        return (
          '<button type="button" class="seg-btn' + (o[0] === current ? ' on' : '') + '" aria-pressed="' +
          (o[0] === current ? 'true' : 'false') + '" data-act="' + (isRange ? 'range' : 'seg') + '" data-form="' + form + '" data-field="' +
          fieldName + '"' + (isRange ? ' data-range="' + o[0] + '"' : ' data-value="' + o[0] + '"') + '>' + esc(o[1]) + '</button>'
        );
      }).join('') +
      '</div>'
    );
  }

  function clearPhotos() {
    photoUrls = {};
    photos.list().then(function (ids) {
      ids.forEach(function (id) { photos.remove(id); });
    });
  }

  // ---------- 提示条 ----------

  function bannersHTML() {
    var html = '';
    if (store.corrupted) {
      html +=
        '<div class="banner"><div>之前保存的数据读不出来。为了不覆盖它，这次的修改暂时不会保存。</div>' +
        '<div class="banner-actions">' +
        '<button type="button" class="btn-mini" data-act="export-raw">导出旧数据</button>' +
        '<button type="button" class="btn-mini" data-act="start-over">放弃旧数据，重新开始</button>' +
        '</div></div>';
    } else if (!store.persistent) {
      html +=
        '<div class="banner"><div>这个浏览器现在不让网页保存数据，关掉页面后记录会丢失。</div>' +
        '<div class="banner-actions"><button type="button" class="btn-mini" data-act="export">导出备份</button></div></div>';
    }
    return html;
  }

  // ---------- 首页 ----------

  function renderHome() {
    var today = Core.todayStr();
    var date = ui.date;
    var day = store.getDay(date);
    var g = goals();
    var totals = Core.dayTotals(day);
    var budget = g.calorieGoal;
    var leftR = Math.round(Core.remaining(budget, totals.kcal, totals.burned));
    var over = leftR < 0;
    var net = totals.kcal - totals.burned;
    var progress = budget > 0 ? Math.max(0, Math.min(1, net / budget)) : 0;
    var C = 2 * Math.PI * 72;

    var html = '';
    html += '<header class="topbar">';
    html += '<button type="button" class="pill" data-act="today"' + (date === today ? ' disabled' : '') + '>今天<span class="caret"></span></button>';
    html += '<div class="datenav">';
    html += '<button type="button" class="nav-btn" data-act="prev-day" aria-label="前一天">' + ICON.left + '</button>';
    html += '<div class="date-label">' + esc(Core.formatDateCN(date)) + '<small>' + (date === today ? '今天' : '星期' + Core.weekdayCN(date)) + '</small></div>';
    html += '<button type="button" class="nav-btn" data-act="next-day" aria-label="后一天"' + (date >= today ? ' disabled' : '') + '>' + ICON.right + '</button>';
    html += '</div></header>';

    // 一周日期条：有饮食记录的那天下面有个小点
    html += '<div class="week">';
    Core.weekOf(date).forEach(function (d) {
      var rec = store.state.days[d];
      var has = !!rec && Core.MEAL_KEYS.some(function (k) { return rec.meals[k] && rec.meals[k].length > 0; });
      var future = d > today;
      var cls = 'week-day' + (d === date ? ' sel' : '') + (d === today ? ' today' : '') + (future ? ' future' : '');
      html +=
        '<button type="button" class="' + cls + '" data-act="pick-day" data-date="' + d + '"' +
        (future ? ' disabled' : '') +
        (d === date ? ' aria-current="date"' : '') + ' aria-label="' + Core.formatDateCN(d) + (has ? '，有记录' : future ? '，还没到' : '') + '">' +
        '<span class="wd">' + Core.weekdayCN(d) + '</span><span class="dd">' + (+d.slice(8)) + '</span>' +
        '<span class="dot' + (has ? ' on' : '') + '"></span></button>';
    });
    html += '</div>';

    html += bannersHTML();

    // 热量卡片
    html += '<section class="card" aria-label="热量">';
    html += '<div class="cal">';
    html += '<div class="stat"><div class="lbl">🍴 已摄入</div><div class="val">' + kcal(totals.kcal) + '</div></div>';
    html +=
      '<div class="ring-wrap' + (over ? ' over' : '') + '">' +
      '<svg class="ring" viewBox="0 0 172 172" aria-hidden="true">' +
      '<circle class="ring-track" cx="86" cy="86" r="72"/>' +
      '<circle class="ring-arc" cx="86" cy="86" r="72" transform="rotate(-90 86 86)" stroke-dasharray="' + C.toFixed(2) +
      '" stroke-dashoffset="' + (C * (1 - progress)).toFixed(2) + '"/></svg>' +
      '<div class="ring-center"><div class="ring-num">' + Math.abs(leftR) + '</div><div class="ring-lbl">' + (over ? '超出' : '剩余') + '</div></div></div>';
    html +=
      '<button type="button" class="stat tap" data-act="burned" aria-label="运动消耗 ' + kcal(totals.burned) + ' 大卡，点一下修改">' +
      '<div class="lbl">🔥 已消耗</div><div class="val">' + kcal(totals.burned) + '</div>' +
      '<span class="edit">' + (totals.burned > 0 ? '修改' : '记录') + '</span></button>';
    html += '</div>';

    html += '<div class="macros">';
    [
      ['p', '🥬', '蛋白质', totals.p, g.p],
      ['c', '🍊', '碳水化合物', totals.c, g.c],
      ['f', '💧', '脂肪', totals.f, g.f],
    ].forEach(function (m) {
      var pct = m[4] > 0 ? Math.min(100, (m[3] / m[4]) * 100) : 0;
      html +=
        '<div class="macro ' + m[0] + (m[3] > m[4] ? ' over' : '') + '">' +
        '<div class="m-lbl"><i></i>' + m[2] + '</div>' +
        '<div class="m-bar"><b style="width:' + pct.toFixed(1) + '%"></b></div>' +
        '<div class="m-val">' + g1(m[3]) + ' / ' + g1(m[4]) + '克</div></div>';
    });
    html += '</div></section>';

    // 体重卡片
    var w = store.latestWeight(date);
    var prev = null;
    if (w) {
      store.state.weights.forEach(function (x) {
        if (x.date < w.date && (!prev || x.date > prev.date)) prev = x;
      });
    }
    html += '<section class="card wcard"><div>';
    if (w) {
      var dlt = prev ? Core.round1(w.kg - prev.kg) : null;
      html += '<div class="w-lbl">体重' + (w.date !== date ? '（' + Core.formatDateCN(w.date) + '记的）' : '') + '</div>';
      html += '<div class="w-num">' + n1(w.kg) + '<small>公斤</small></div>';
      html += '<div class="w-sub">' + (prev
        ? '比上次 <span class="' + (dlt > 0 ? 'up' : dlt < 0 ? 'down' : 'flat') + '">' + (dlt > 0 ? '↑' : dlt < 0 ? '↓' : '') + n1(Math.abs(dlt)) + '</span> 公斤'
        : '第一次记录') + '</div>';
    } else {
      html += '<div class="w-lbl">体重</div><div class="w-sub" style="margin-top:8px">还没有记录</div>';
    }
    html += '</div><button type="button" class="btn-ghost" data-act="log-weight">' + (w && w.date === date ? '修改' : '记录') + '</button></section>';

    // 饮食记录
    var count = 0;
    Core.MEALS.forEach(function (m) { count += day.meals[m.key].length; });
    html += '<div class="section-title"><h2>饮食记录</h2><span>' + (count ? '共 ' + count + ' 条' : '') + '</span></div>';
    Core.MEALS.forEach(function (m) {
      html += mealCardHTML(m, day, budget);
    });
    if (!count) {
      html += '<p class="empty">这一天还没有记录。<br>点餐次旁边的「记录」，或者右下角的加号。</p>';
    }
    return html;
  }

  function mealCardHTML(m, day, budget) {
    var items = day.meals[m.key];
    var sum = Core.sumItems(items);
    var html =
      '<section class="card meal"><div class="meal-head">' +
      '<div class="meal-icon" aria-hidden="true">' + m.icon + '</div>' +
      '<div class="meal-title"><h3>' + m.name + '</h3><p><b>' + kcal(sum.kcal) + '</b> / ' + Math.round(budget * m.share) + ' 大卡</p></div>' +
      '<button type="button" class="btn-ghost" data-act="add-meal" data-meal="' + m.key + '" aria-label="记录' + m.name + '">记录</button></div>';
    if (items.length) {
      html += '<ul class="entries">';
      items.forEach(function (e) {
        var thumb = e.photo ? '<img class="e-photo" data-photo="' + esc(e.photo) + '" alt="">' : '';
        html +=
          '<li><button type="button" class="entry" data-act="edit-entry" data-meal="' + m.key + '" data-id="' + esc(e.id) + '">' +
          thumb +
          '<span><span class="e-name">' + esc(e.name) + '</span><span class="e-meta">' + n1(e.grams) + ' 克</span></span>' +
          '<span class="e-kcal">' + kcal(e.kcal) + '<small>大卡</small></span></button></li>';
      });
      html += '</ul>';
    }
    return html + '</section>';
  }

  // ---------- 体重页 ----------

  function renderWeight() {
    var today = Core.todayStr();
    var weights = store.state.weights;
    var p = store.state.profile;
    var cur = weights.length ? weights[weights.length - 1] : null;
    var change = Core.weightChange(weights, ui.range, today);
    var bmiVal = cur ? Core.bmi(p.height, cur.kg) : 0;
    var toTarget = cur ? Core.round1(cur.kg - p.targetWeight) : null;

    var html = '<div class="page-title"><h1>体重</h1><p>每天记一次，看趋势比看单次准。</p></div>';
    html += bannersHTML();

    html += '<section class="card">';
    html += segHTML('range', 'range', [['7', '7 天'], ['30', '30 天'], ['90', '90 天']], String(ui.range));
    html += '<div class="chart-box" id="chart-box"></div>';
    html += '<button type="button" class="btn-primary" data-act="log-weight-today" style="margin-top:6px">记录今天的体重</button>';
    html += '</section>';

    html += '<div class="stats">';
    html += '<div class="stat-card"><div class="sc-lbl">当前体重</div><div class="sc-val">' + (cur ? n1(cur.kg) : '—') + (cur ? '<small>公斤</small>' : '') + '</div><div class="sc-sub">' + (cur ? Core.formatDateCN(cur.date) : '还没有记录') + '</div></div>';
    html += '<div class="stat-card"><div class="sc-lbl">距目标</div><div class="sc-val">' + (cur ? n1(Math.abs(toTarget)) : '—') + (cur ? '<small>公斤</small>' : '') + '</div><div class="sc-sub">' + (cur ? (toTarget > 0 ? '目标 ' + n1(p.targetWeight) + ' 公斤' : toTarget < 0 ? '已比目标轻' : '正好达标') : '先设个目标') + '</div></div>';
    html += '<div class="stat-card"><div class="sc-lbl">近 ' + ui.range + ' 天变化</div><div class="sc-val">' + (change === null ? '—' : (change > 0 ? '+' : '') + n1(change)) + (change === null ? '' : '<small>公斤</small>') + '</div><div class="sc-sub">' + (change === null ? '至少记两次' : change > 0 ? '<span class="up">↑ 上升</span>' : change < 0 ? '<span class="down">↓ 下降</span>' : '持平') + '</div></div>';
    html += '<div class="stat-card"><div class="sc-lbl">BMI</div><div class="sc-val">' + (cur ? g1(bmiVal) : '—') + '</div><div class="sc-sub">' + (cur ? Core.bmiLabel(bmiVal) + ' · 身高 ' + n1(p.height) + ' 厘米' : '需要身高和体重') + '</div></div>';
    html += '</div>';

    html += '<div class="section-title"><h2>历史记录</h2><span>' + (weights.length ? weights.length + ' 次' : '') + '</span></div>';
    html += '<section class="card">';
    if (!weights.length) {
      html += '<p class="empty" style="padding:8px 0">还没有记录。<br>点上面的按钮记下今天的第一条。</p>';
    } else {
      html += '<ul class="hist">';
      for (var i = weights.length - 1; i >= Math.max(0, weights.length - 60); i--) {
        var rec = weights[i];
        var before = i > 0 ? weights[i - 1] : null;
        var d = before ? Core.round1(rec.kg - before.kg) : null;
        html +=
          '<li><span class="h-date">' + Core.formatDateCN(rec.date) + '<small>星期' + Core.weekdayCN(rec.date) + '</small></span>' +
          '<span class="h-right"><span class="h-kg">' + n1(rec.kg) + '</span>' +
          '<span class="h-delta' + (d > 0 ? ' up' : d < 0 ? ' down' : '') + '">' + (d === null ? '' : (d > 0 ? '+' : '') + n1(d)) + '</span>' +
          '<button type="button" class="icon-btn danger" data-act="del-weight" data-date="' + rec.date + '" aria-label="删除 ' + Core.formatDateCN(rec.date) + ' 的体重记录">' + ICON.trash + '</button></span></li>';
      }
      html += '</ul>';
    }
    html += '</section>';
    return html;
  }

  function mountWeightChart() {
    var box = document.getElementById('chart-box');
    if (!box) return;
    box.innerHTML = Chart.line({
      width: 320,
      height: 180,
      points: Core.weightSeries(store.state.weights, ui.range, Core.todayStr()),
      target: store.state.profile.targetWeight,
    });
  }

  // ---------- 食物库 ----------

  function groupFoods(list) {
    var order = [];
    var map = {};
    list.forEach(function (f) {
      var key = f.chain && f.brand ? f.brand : f.category;
      if (!map[key]) {
        map[key] = [];
        order.push(key);
      }
      map[key].push(f);
    });
    return order.map(function (c) { return { name: c, items: map[c] }; });
  }

  function searchFoods(q) {
    var lower = q.toLowerCase();
    var usage = store.state.foodUsage;
    var all = store.allFoods();
    var hit = all.filter(function (f) { return f.name.toLowerCase().indexOf(lower) !== -1; });
    if (!hit.length && lower.length >= 3) {
      // 直接搜不到时放宽一点：查询里的每个字都在名字里就算（比如「鸡腿饭」找得到「照烧鸡腿肉石锅拌饭」）
      var chars = lower.split('');
      hit = all.filter(function (f) {
        var n = f.name.toLowerCase();
        return chars.every(function (ch) { return n.indexOf(ch) !== -1; });
      });
    }
    return hit
      .sort(function (a, b) {
        var sa = a.name.indexOf(q) === 0 ? 0 : 1;
        var sb = b.name.indexOf(q) === 0 ? 0 : 1;
        if (sa !== sb) return sa - sb;
        if (a.custom !== b.custom) return a.custom ? -1 : 1;
        var ua = usage[a.id] || 0;
        var ub = usage[b.id] || 0;
        if (ua !== ub) return ub - ua;
        return a.name.localeCompare(b.name, 'zh-CN');
      });
  }

  function foodRowHTML(f, act) {
    var meta = '每 100 克 ' + kcal(f.kcal) + ' 大卡';
    if (f.unit && f.unit.grams > 0) meta += ' · 1 ' + f.unit.name + '约 ' + n1(f.unit.grams) + ' 克';
    var tag = f.custom ? '<i class="tag">自建</i>' : f.edited ? '<i class="tag changed">已改</i>' : '';
    if (f.chain) tag += f.chain.origin === 'official' ? '<i class="tag">官方</i>' : '<i class="tag">估算</i>';
    if (f.online) tag += '<i class="tag">网上</i>';
    var right = act === 'pick-food' || act === 'pick-online'
      ? '<span class="fr-plus" aria-hidden="true">+</span>'
      : '<span class="fr-kcal">' + kcal(f.kcal) + '<small>大卡/100克</small></span>';
    return (
      '<button type="button" class="food-row" data-act="' + act + '" data-id="' + esc(f.id) + '">' +
      '<span><span class="fr-name">' + esc(f.name) + tag + '</span><span class="fr-meta">' + esc(meta) + '</span></span>' + right + '</button>'
    );
  }

  function renderFoods() {
    var custom = store.state.foods;
    if (ui.foodsCat === '自定义' && !custom.length) ui.foodsCat = '全部';
    var cats = ['全部'].concat(custom.length ? ['自定义'] : [], Foods.CATEGORIES, Chains.foods().length ? [Chains.CATEGORY] : []);
    var html = '<div class="page-title"><h1>食物库</h1><p>点一种食物可以改它的热量和份量。</p></div>';
    html += bannersHTML();
    html += '<div class="search">' + ICON.search + '<input type="search" placeholder="搜索食物" value="' + esc(ui.foodsQuery) + '" data-input="foods-q" autocomplete="off" aria-label="搜索食物"></div>';
    html += '<div class="chips">';
    cats.forEach(function (c) {
      html += '<button type="button" class="chip' + (c === ui.foodsCat ? ' on' : '') + '" data-act="food-cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    });
    html += '</div>';
    html += '<section class="card" id="foods-list" style="padding-top:4px;padding-bottom:4px">' + foodsListHTML() + '</section>';
    html += '<button type="button" class="btn-primary" data-act="new-food" style="margin-top:14px">添加自定义食物</button>';
    html += '<p class="hint">内置食物的热量是近似值。连锁店菜品标「官方」的是品牌自己公布的数值，标「估算」的是按配料估算的。发现不准，点进去改成你知道的数值；改错了可以恢复默认。</p>';
    return html;
  }

  function foodsListHTML() {
    var q = ui.foodsQuery.trim();
    var list;
    if (q) {
      list = searchFoods(q);
      if (!list.length) return '<p class="empty">没有找到「' + esc(q) + '」。<br>可以添加一种自定义食物。</p>';
      return '<div class="list-title">找到 ' + list.length + ' 种</div>' + list.slice(0, 100).map(function (f) { return foodRowHTML(f, 'edit-food'); }).join('');
    }
    list = store.allFoods().filter(function (f) {
      if (ui.foodsCat === '全部') return true;
      if (ui.foodsCat === '自定义') return !!f.custom;
      return f.category === ui.foodsCat;
    });
    if (!list.length) return '<p class="empty">这个分类下还没有食物。</p>';
    return groupFoods(list).map(function (g) {
      return '<div class="list-title">' + esc(g.name) + '</div>' + g.items.map(function (f) { return foodRowHTML(f, 'edit-food'); }).join('');
    }).join('');
  }

  // ---------- 设置页 ----------

  function draftFor(prefix) {
    var p = store.state.profile;
    var mg = p.macroGoals;
    var d = forms[prefix];
    if (!d) {
      d = forms[prefix] = {
        sex: p.sex,
        goalType: p.goalType,
        manualCal: p.calorieGoal > 0,
        manualMacro: mg.p > 0 && mg.c > 0 && mg.f > 0,
        age: String(p.age),
        height: String(p.height),
        weight: String(p.weight),
        targetWeight: String(p.targetWeight),
        cal: p.calorieGoal > 0 ? String(p.calorieGoal) : '',
        mp: mg.p > 0 ? String(mg.p) : '',
        mc: mg.c > 0 ? String(mg.c) : '',
        mf: mg.f > 0 ? String(mg.f) : '',
      };
    }
    return d;
  }

  function previewGoals(d) {
    return Core.calcGoals({
      sex: d.sex,
      age: d.age,
      height: d.height,
      weight: d.weight,
      goalType: d.goalType,
      calorieGoal: d.manualCal ? d.cal : 0,
      macroGoals: d.manualMacro ? { p: d.mp, c: d.mc, f: d.mf } : { p: 0, c: 0, f: 0 },
    });
  }

  function hintText(d) {
    var g = previewGoals(d);
    var head = d.manualCal ? '热量用你填写的 ' + g.calorieGoal + ' 大卡/天，' : '自动计算：' + g.calorieGoal + ' 大卡/天，';
    return head + '蛋白质 ' + g1(g.p) + ' 克、碳水 ' + g1(g.c) + ' 克、脂肪 ' + g1(g.f) + ' 克' + (d.manualCal ? '（自动算）。' : '。');
  }

  function profileFormHTML(prefix) {
    var d = draftFor(prefix);
    var g = previewGoals(d);
    var at = ' data-input="profile" data-form="' + prefix + '"';
    var html = '';
    html += '<div class="list-title">身体情况</div>';
    html += segHTML(prefix, 'sex', [['female', '女'], ['male', '男']], d.sex);
    html += field('年龄', prefix + '-age', d.age, '岁', 'numeric', { input: 'profile', attrs: at });
    html += field('身高', prefix + '-height', d.height, '厘米', 'decimal', { input: 'profile', attrs: at });
    html += field('当前体重', prefix + '-weight', d.weight, '公斤', 'decimal', { input: 'profile', attrs: at });
    html += field('目标体重', prefix + '-target', d.targetWeight, '公斤', 'decimal', { input: 'profile', attrs: at });
    html += '<div class="list-title">目标</div>';
    html += segHTML(prefix, 'goalType', [['lose', '减脂'], ['maintain', '维持'], ['gain', '增肌']], d.goalType);

    html += '<div class="list-title">每日热量</div>';
    html += segHTML(prefix, 'manualCal', [['0', '自动'], ['1', '手动']], d.manualCal ? '1' : '0');
    html += field('热量目标', prefix + '-cal', d.manualCal ? d.cal : String(g.calorieGoal), '大卡', 'numeric', {
      input: 'profile', attrs: at, disabled: !d.manualCal, placeholder: String(g.calorieGoal),
    });

    html += '<div class="list-title">每日蛋白质、碳水、脂肪</div>';
    html += segHTML(prefix, 'manualMacro', [['0', '自动'], ['1', '手动']], d.manualMacro ? '1' : '0');
    html += field('蛋白质', prefix + '-mp', d.manualMacro ? d.mp : g1(g.p), '克', 'decimal', { input: 'profile', attrs: at, disabled: !d.manualMacro });
    html += field('碳水', prefix + '-mc', d.manualMacro ? d.mc : g1(g.c), '克', 'decimal', { input: 'profile', attrs: at, disabled: !d.manualMacro });
    html += field('脂肪', prefix + '-mf', d.manualMacro ? d.mf : g1(g.f), '克', 'decimal', { input: 'profile', attrs: at, disabled: !d.manualMacro });
    html += '<p class="hint" id="' + prefix + '-hint">' + esc(d.manualMacro ? '按你填写的数值计算。' : hintText(d)) + '</p>';
    return html;
  }

  function syncDraft(prefix) {
    var d = draftFor(prefix);
    var root = document.getElementById(prefix + '-form');
    if (!root) return d;
    ['age', 'height', 'weight', 'target', 'cal', 'mp', 'mc', 'mf'].forEach(function (name) {
      var el = document.getElementById(prefix + '-' + name);
      if (el && !el.disabled) d[name === 'target' ? 'targetWeight' : name] = el.value;
    });
    return d;
  }

  function repaintForm(prefix) {
    var box = document.getElementById(prefix + '-form');
    if (box) box.innerHTML = profileFormHTML(prefix);
  }

  function validateDraft(d) {
    var age = Core.num(d.age, NaN);
    if (!(age >= 10 && age <= 100)) return '年龄请填 10 到 100 之间';
    var height = Core.num(d.height, NaN);
    if (!(height >= 100 && height <= 250)) return '身高请填 100 到 250 厘米';
    var weight = Core.num(d.weight, NaN);
    if (!(weight >= 30 && weight <= 300)) return '当前体重请填 30 到 300 公斤';
    var target = Core.num(d.targetWeight, NaN);
    if (!(target >= 30 && target <= 300)) return '目标体重请填 30 到 300 公斤';
    if (d.manualCal) {
      var cal = Core.num(d.cal, NaN);
      if (!(cal >= 500 && cal <= 8000)) return '热量目标请填 500 到 8000 大卡';
    }
    if (d.manualMacro) {
      var names = [['mp', '蛋白质'], ['mc', '碳水'], ['mf', '脂肪']];
      for (var i = 0; i < names.length; i++) {
        var v = Core.num(d[names[i][0]], NaN);
        if (!(v > 0 && v <= 2000)) return names[i][1] + '请填 1 到 2000 克';
      }
    }
    return '';
  }

  function saveProfile(prefix) {
    var d = syncDraft(prefix);
    var err = validateDraft(d);
    if (err) {
      toast(err);
      return false;
    }
    store.updateProfile({
      sex: d.sex,
      goalType: d.goalType,
      age: d.age,
      height: d.height,
      weight: d.weight,
      targetWeight: d.targetWeight,
      calorieGoal: d.manualCal ? d.cal : 0,
      macroGoals: d.manualMacro ? { p: d.mp, c: d.mc, f: d.mf } : { p: 0, c: 0, f: 0 },
      setupDone: true,
    });
    // 第一次填的体重顺手记成今天的第一条，体重页才不会空着
    if (prefix === 'setup' && !store.state.weights.length) store.setWeight(Core.todayStr(), d.weight);
    delete forms[prefix];
    return true;
  }

  function renderSettings() {
    var html = '<div class="page-title"><h1>设置</h1><p>改完点最下面的「保存设置」。</p></div>';
    html += bannersHTML();
    html += '<section class="card form-card"><div id="set-form">' + profileFormHTML('set') + '</div>';
    html += '<button type="button" class="btn-primary" data-act="save-profile" data-form="set">保存设置</button></section>';

    html += '<div class="section-title"><h2>备份</h2></div>';
    html += '<section class="card">';
    html += '<p class="about" style="margin-bottom:12px">饮食记录、体重和照片只存在这台设备里，不会上传。搜索食物时会把搜索的词发给 Open Food Facts（一个公开的食物数据库），不会发送任何记录。清理浏览器数据、换手机之前，先导出一份备份；照片不进备份文件。</p>';
    html += '<div class="btn-row"><button type="button" class="btn-secondary" data-act="export">导出备份</button><button type="button" class="btn-secondary" data-act="import">导入备份</button></div>';
    html += '<button type="button" class="btn-danger" data-act="clear" style="margin-top:10px">清空所有数据</button>';
    html += '</section>';

    html += '<div class="section-title"><h2>关于</h2></div>';
    html += '<section class="card"><p class="about"><b>热量数据是近似值。</b>内置食物的数值来自常见的食物成分表，不同产地和做法会有出入；包装食品请以标签为准。<br><br><b>目标热量是估算。</b>自动计算按轻度活动量估算，实际需求因人而异。体重变化明显时，回来改一下。<br><br><b>网上搜到的数值</b>来自 Open Food Facts（openfoodfacts.org），由志愿者录入，按 ODbL 许可提供，可能不准。<br><br><b>照片</b>只作记录，不会自动识别热量，也不会离开这台设备。</p></section>';
    return html;
  }

  // ---------- 抽屉 ----------

  // 抽屉刚打开或刚关闭的一瞬间不接受点击：连点两下时，第二下会落在刚出现的遮罩或刚露出的页面上
  var clickGuardUntil = 0;
  var sheetOpenedAt = 0;
  var returnFocus = null;
  var returnSel = '';

  // 记下「是哪个按钮打开的抽屉」，关闭后用它把焦点还回去
  function describe(el) {
    if (!el || el === document.body || !el.getAttribute) return '';
    var act = el.getAttribute('data-act');
    if (!act) return '';
    var sel = '[data-act="' + act + '"]';
    ['meal', 'id', 'date', 'tab', 'range', 'form', 'field', 'value'].forEach(function (k) {
      var v = el.getAttribute('data-' + k);
      if (v !== null) sel += '[data-' + k + '="' + v.replace(/"/g, '\\"') + '"]';
    });
    return sel;
  }

  // 系统返回键：每开一层抽屉就压一条历史记录，按返回键时关掉最上面一层。
  // 用界面上的按钮关闭时，把压进去的记录退掉，免得之后按返回键没反应。
  var pushed = 0;
  var pendingPops = 0;

  function syncHistory(n) {
    if (pushed < n || n <= 0) return;
    pushed -= n;
    pendingPops += n;
    try {
      history.go(-n);
    } catch (e) {
      pendingPops = 0;
    }
    // 浏览器没给回 popstate（极少数情况）时，别让计数一直挂着
    setTimeout(function () { pendingPops = 0; }, 800);
  }

  function pushSheet(def) {
    sheets.push(def);
    try {
      history.pushState({ dietSheet: 1 }, '');
      pushed++;
    } catch (e) { /* 不支持时只是返回键不关抽屉 */ }
    paintSheet();
  }

  function popSheet() {
    sheets.pop();
    syncHistory(1);
    paintSheet();
  }

  function closeSheets() {
    sheets.length = 0;
    syncHistory(pushed);
    paintSheet();
  }

  function topSheet() {
    return sheets.length ? sheets[sheets.length - 1] : null;
  }

  function sheetBody() {
    return sheetRoot.querySelector('.sheet-body');
  }

  function focusables() {
    return $$('.sheet button:not(:disabled), .sheet input:not(:disabled), .sheet summary', sheetRoot)
      .filter(function (el) { return el.offsetParent !== null; });
  }

  function paintSheet() {
    var def = topSheet();
    if (!def) {
      var wasOpen = sheetRoot.classList.contains('open');
      sheetRoot.classList.remove('open');
      sheetRoot.innerHTML = '';
      document.body.classList.remove('locked');
      if (wasOpen) clickGuardUntil = Date.now() + 250;
      render();
      // 焦点还给打开抽屉之前的那个按钮。页面重画后原来的元素已经不在了，按特征重新找
      var target = returnFocus && returnFocus !== document.body && document.contains(returnFocus) ? returnFocus : null;
      if (!target && returnSel) {
        try { target = document.querySelector(returnSel); } catch (e) { target = null; }
      }
      if (target) {
        try { target.focus({ preventScroll: true }); } catch (e) { /* 元素已不可聚焦 */ }
      }
      returnFocus = null;
      returnSel = '';
      return;
    }
    if (!returnFocus && !sheetRoot.contains(document.activeElement)) {
      returnFocus = document.activeElement;
      returnSel = describe(returnFocus);
    }
    sheetOpenedAt = Date.now();
    sheetRoot.innerHTML =
      '<div class="sheet-backdrop" data-act="backdrop"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="' + esc(def.title) + '">' +
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2>' + esc(def.title) + '</h2>' +
      '<button type="button" class="icon-btn" data-act="close-sheet" aria-label="关闭">' + ICON.close + '</button></div>' +
      '<div class="sheet-body"></div></div>';
    sheetRoot.classList.add('open');
    document.body.classList.add('locked');
    repaintSheet();
    // 焦点放进抽屉里，但不落在输入框上（否则手机上会立刻弹出键盘）
    var panel = sheetRoot.querySelector('.sheet');
    if (panel) panel.focus({ preventScroll: true });
  }

  // 重画当前抽屉的内容，保留滚动位置
  function repaintSheet() {
    var def = topSheet();
    if (!def) return;
    var body = sheetBody();
    var top = body.scrollTop;
    body.innerHTML = def.body();
    body.scrollTop = top;
    if (def.mount) def.mount(body);
  }

  // ----- 选食物 -----

  function openPicker(meal, date) {
    var st = { meal: meal, q: '', online: null, timer: null };
    pushSheet({
      title: '添加饮食',
      ctx: { type: 'picker', st: st, date: date },
      body: function () {
        var chips = Core.MEALS.map(function (m) {
          return '<button type="button" class="chip' + (m.key === st.meal ? ' on' : '') + '" data-act="pick-meal" data-meal="' + m.key + '">' + m.name + '</button>';
        }).join('');
        return (
          '<div class="chips">' + chips + '</div>' +
          '<div class="search">' + ICON.search +
          '<input type="search" placeholder="搜索食物，比如 鸡蛋、米饭" value="' + esc(st.q) + '" data-input="picker-q" autocomplete="off" aria-label="搜索食物"></div>' +
          '<div id="picker-list"></div>' +
          '<div class="sheet-foot"><button type="button" class="btn-link" data-act="manual">找不到？手动添加</button></div>'
        );
      },
      mount: function (root) {
        renderPickerList(st, root.querySelector('#picker-list'));
      },
    });
  }

  function renderPickerList(st, el) {
    if (!el) return;
    var q = st.q.trim();
    var html = '';
    if (!q) {
      var usage = store.state.foodUsage;
      var used = store.allFoods()
        .filter(function (f) { return usage[f.id] > 0; })
        .sort(function (a, b) { return usage[b.id] - usage[a.id]; })
        .slice(0, 8);
      if (used.length) {
        html += '<div class="list-title">常用</div>' + used.map(function (f) { return foodRowHTML(f, 'pick-food'); }).join('');
      }
      groupFoods(store.allFoods()).forEach(function (g) {
        html += '<div class="list-title">' + esc(g.name) + '</div>' + g.items.map(function (f) { return foodRowHTML(f, 'pick-food'); }).join('');
      });
    } else {
      var hits = searchFoods(q);
      if (hits.length) {
        html += '<div class="list-title">食物库 · 找到 ' + hits.length + ' 种</div>' + hits.slice(0, 80).map(function (f) { return foodRowHTML(f, 'pick-food'); }).join('');
      }
      var on = st.online && st.online.q === q ? st.online : null;
      if (on) {
        if (on.status === 'loading') {
          html += '<p class="online-tip">正在联网搜索「' + esc(q) + '」…</p>';
        } else if (on.status === 'error') {
          html += '<p class="online-tip">联网搜索没成功（可能没网）。<button type="button" class="btn-link" data-act="online-retry">再试一次</button></p>';
        } else if (on.items.length) {
          html += '<div class="list-title">网上找到的 · ' + on.items.length + ' 条<i class="src">Open Food Facts，众包数据，可能不准</i></div>' +
            on.items.map(onlineRowHTML).join('');
        } else if (!hits.length) {
          html += '<p class="online-tip">网上也没有「' + esc(q) + '」的数据。</p>';
        }
      }
      // 都没找到、或者搜到的都不对：先按食材推算（菜名拆成常见食材），拆不出来再用食物交换份
      var dishEst = q.length >= 1 ? Dishes.estimate(q) : null;
      var canEst = !!dishEst || (q.length >= 1 && !!Core.exchangeEstimate(q, 100));
      var emptyAll = !hits.length && (!on || on.status !== 'loading') && !(on && on.items.length);
      if (emptyAll) {
        html += '<p class="empty">没有找到「' + esc(q) + '」。' + (canEst ? '' : '<br>可以点下面的「手动添加」。') + '</p>';
      }
      if (canEst) {
        html += '<div class="est-box"><button type="button" class="btn-secondary" data-act="estimate" data-name="' + esc(q) + '">' +
          (dishEst ? '按食材推算「' + esc(q) + '」的热量' : '按食物交换份估算「' + esc(q) + '」的热量') + '</button>' +
          '<p class="hint">' + (dishEst
            ? '把菜名拆成常见食材，按常见一份的克数用食物库加总。只是个大概。'
            : '按《中国居民膳食指南（2022）》的食物交换份粗略估算，只是个大概。') + '</p></div>';
      }
    }
    el.innerHTML = html;
  }

  function onlineRowHTML(it) {
    var label = (it.brand ? it.brand + ' ' : '') + it.name;
    var meta = '每 100 克 ' + kcal(it.kcal) + ' 大卡';
    return (
      '<button type="button" class="food-row" data-act="pick-online" data-id="' + esc(it.id) + '">' +
      '<span><span class="fr-name">' + esc(label) + '<i class="tag">网上</i></span><span class="fr-meta">' + esc(meta) + '</span></span>' +
      '<span class="fr-plus" aria-hidden="true">+</span></button>'
    );
  }

  // 联网搜索：停手 0.6 秒再查；同一个词只查一次（结果本身也有缓存）
  function scheduleOnline(st) {
    if (st.timer) { clearTimeout(st.timer); st.timer = null; }
    var q = st.q.trim();
    if (q.length < 2) { st.online = null; return; }
    if (st.online && st.online.q === q && st.online.status !== 'error') return;
    st.online = { q: q, status: 'loading', items: [] };
    st.timer = setTimeout(function () {
      st.timer = null;
      lookup.search(q).then(function (res) {
        if (st.q.trim() !== q) return; // 已经换了词
        st.online = { q: q, status: res.error ? 'error' : 'done', items: res.items || [] };
        var top = topSheet();
        if (top && top.ctx && top.ctx.st === st) {
          var box = sheetBody() && sheetBody().querySelector('#picker-list');
          if (box) renderPickerList(st, box);
        }
      });
    }, 600);
  }

  // ----- 份量 -----

  function quickGrams(food) {
    var out = [];
    var seen = {};
    function add(label, grams) {
      grams = Core.round1(grams);
      if (!(grams > 0 && grams <= 5000) || seen[grams]) return;
      seen[grams] = true;
      out.push({ label: label, grams: grams });
    }
    if (food.unit && food.unit.grams > 0) {
      var u = food.unit;
      add('1 ' + u.name, u.grams);
      add('半' + u.name, u.grams / 2);
      add('2 ' + u.name, u.grams * 2);
    }
    [50, 100, 150, 200, 250, 300].forEach(function (g) { add(g + ' 克', g); });
    return out.slice(0, 8);
  }

  function photoHTML(st) {
    if (st.photo) {
      return (st.photoData ? '<img class="photo-prev" src="' + esc(st.photoData) + '" alt="这一餐的照片">' : '<div class="photo-loading">照片读取中…</div>') +
        '<button type="button" class="btn-link" data-act="photo-remove">移除照片</button>';
    }
    return '<label class="photo-add"><input type="file" accept="image/*" id="photo-input" hidden>＋ 添加照片<small>只作记录，不会识别热量</small></label>';
  }

  // 记到记录上的照片：载入内存后重画抽屉
  function loadPhotoInto(st) {
    if (!st.photo || st.photoData) return;
    var id = st.photo;
    if (photoUrls[id]) { st.photoData = photoUrls[id]; repaintSheet(); return; }
    photos.load(id).then(function (url) {
      var top = topSheet();
      var mine = top && top.ctx && top.ctx.st === st;
      if (!url) { st.photo = null; if (mine) repaintSheet(); return; }
      photoUrls[id] = url;
      if (st.photo !== id) return;
      st.photoData = url;
      if (mine) repaintSheet();
    });
  }

  function addPhoto(file, st) {
    Photos.compress(file).then(function (res) {
      return photos.save(res.dataUrl).then(function (id) {
        if (!id) { toast('没能保存照片'); return; }
        photoUrls[id] = res.dataUrl;
        st.photo = id;
        st.photoData = res.dataUrl;
        repaintSheet();
      });
    }).catch(function () { toast('这张照片读不出来，换一张试试'); });
  }

  function openPortion(food, opts) {
    var st = {
      grams: String(opts.grams),
      photo: opts.entry && opts.entry.photo ? opts.entry.photo : null,
      photoData: null,
      keep: true,
    };
    var m = mealDef(opts.meal);
    pushSheet({
      title: opts.entry ? '修改这一条' : '添加到' + (m ? m.name : ''),
      ctx: { type: 'portion', st: st, food: food, meal: opts.meal, date: opts.date, entry: opts.entry || null },
      body: function () {
        var html = '<div class="portion-food"><div class="pf-name">' + esc(food.name) + '</div><div class="pf-meta">每 100 克 ' + kcal(food.kcal) + ' 大卡</div></div>';
        html += field('份量', 'portion-grams', st.grams, '克', 'decimal', { input: 'grams', attrs: ' min="1" max="5000" step="1"' });
        html += '<div class="chips">' + quickGrams(food).map(function (q) {
          return '<button type="button" class="chip" data-act="quick-grams" data-grams="' + q.grams + '">' + esc(q.label) + '<small>' + q.grams + '克</small></button>';
        }).join('') + '</div>';
        html += '<div class="portion-live" id="portion-live" aria-live="polite"></div>';
        html += '<div class="photo-row" id="portion-photo">' + photoHTML(st) + '</div>';
        if (food.online && !opts.entry) {
          html += '<label class="check"><input type="checkbox" id="p-keep"' + (st.keep ? ' checked' : '') + '>同时存入食物库，下次直接搜</label>';
        }
        html += '<div class="sheet-actions"><button type="button" class="btn-primary" id="portion-save" data-act="portion-save">' + (opts.entry ? '保存修改' : '添加到' + (m ? m.name : '')) + '</button>';
        if (opts.entry) html += '<button type="button" class="btn-danger" data-act="portion-delete">删除这一条</button>';
        return html + '</div>';
      },
      mount: function (root) {
        updatePortionLive(root, { st: st, food: food });
        var input = root.querySelector('#photo-input');
        if (input) input.addEventListener('change', function () {
          var f = input.files && input.files[0];
          if (f) addPhoto(f, st);
        });
        var keep = root.querySelector('#p-keep');
        if (keep) keep.addEventListener('change', function () { st.keep = keep.checked; });
        loadPhotoInto(st);
      },
    });
  }

  function updatePortionLive(root, c) {
    var live = root.querySelector('#portion-live');
    var save = root.querySelector('#portion-save');
    if (!live || !save) return;
    var g = Core.num(c.st.grams, NaN);
    if (!(g > 0 && g <= 5000)) {
      live.className = 'portion-live invalid';
      live.textContent = '请输入 1 到 5000 之间的克数';
      save.disabled = true;
      return;
    }
    var n = Core.scaleNutrients(c.food, g);
    live.className = 'portion-live';
    live.innerHTML =
      '<div class="pl-kcal">' + kcal(n.kcal) + '<small>大卡</small></div>' +
      '<div class="pl-macros"><div><b>' + g1(n.p) + '</b><span>蛋白质</span></div><div><b>' + g1(n.c) + '</b><span>碳水</span></div><div><b>' + g1(n.f) + '</b><span>脂肪</span></div></div>';
    save.disabled = false;
  }

  function savePortion() {
    var c = topSheet().ctx;
    var g = Core.num(c.st.grams, NaN);
    if (!(g > 0 && g <= 5000)) return;
    var n = Core.scaleNutrients(c.food, g);
    var m = mealDef(c.meal);
    var photo = c.st.photo || null;
    if (c.entry) {
      var ok = store.updateEntry(c.date, c.meal, c.entry.id, {
        foodId: c.food.id, name: c.food.name, grams: g, kcal: n.kcal, p: n.p, c: n.c, f: n.f, photo: photo,
      });
      if (!ok) {
        toast('没能保存，请重开再试');
        return;
      }
      if (c.entry.photo && c.entry.photo !== photo) photos.remove(c.entry.photo);
      toast('已修改');
    } else {
      var e = store.addEntry(c.date, c.meal, {
        foodId: c.food.id, name: c.food.name, grams: g, kcal: n.kcal, p: n.p, c: n.c, f: n.f, photo: photo || undefined,
      });
      if (!e) {
        toast('没能添加，请检查份量');
        return;
      }
      store.recordFoodUse(c.food.id);
      var extra = '';
      if (c.food.online && c.st.keep) {
        var added = store.addCustomFood({ name: c.food.name, kcal: c.food.kcal, p: c.food.p, c: c.food.c, f: c.food.f, unitName: c.food.unit.name, unitGrams: c.food.unit.grams });
        if (added) { store.recordFoodUse(added.id); extra = '，并存入食物库'; }
      }
      toast('已添加到' + (m ? m.name : '') + extra);
    }
    closeSheets();
  }

  // ----- 按食物交换份估算 -----

  function openEstimate(name, meal, date) {
    var dish = Dishes.estimate(name);
    var st = { name: name, grams: dish ? String(dish.grams) : '100' };
    var m = mealDef(meal);
    pushSheet({
      title: dish ? '按食材推算' : '按食物交换份估算',
      ctx: { type: 'estimate', st: st, meal: meal, date: date },
      body: function () {
        return (
          '<p class="hint" style="margin-top:0">' + (dish
            ? '把菜名拆成常见食材，按常见一份的克数用食物库加总。只是个大概，差得多的话请手动改。'
            : '按《中国居民膳食指南（2022）》配套的食物交换份粗略估算：每份约 90 千卡。只是个大概，差得多的话请手动改。') + '</p>' +
          '<div class="portion-food"><div class="pf-name">' + esc(st.name) + '</div></div>' +
          field('份量', 'est-grams', st.grams, '克', 'decimal', { input: 'est-grams', attrs: ' min="1" max="5000" step="1"' }) +
          '<div class="portion-live" id="est-live" aria-live="polite"></div>' +
          '<div class="sheet-actions"><button type="button" class="btn-primary" id="est-save" data-act="estimate-save">添加到' + (m ? m.name : '') + '</button>' +
          '<button type="button" class="btn-secondary" data-act="close-sheet">取消</button></div>'
        );
      },
      mount: function (root) { updateEstimateLive(root, st); },
    });
  }

  function updateEstimateLive(root, st) {
    var live = root.querySelector('#est-live');
    var save = root.querySelector('#est-save');
    if (!live || !save) return;
    var g = Core.num(st.grams, NaN);
    if (!(g > 0 && g <= 5000)) {
      live.className = 'portion-live invalid';
      live.textContent = '请输入 1 到 5000 之间的克数';
      save.disabled = true;
      return;
    }
    var r = Dishes.estimate(st.name, g) || Core.exchangeEstimate(st.name, g);
    if (!r) {
      live.className = 'portion-live invalid';
      live.textContent = '「' + st.name + '」认不出是哪类食物';
      save.disabled = true;
      return;
    }
    live.className = 'portion-live';
    live.innerHTML =
      '<div class="pl-kcal">' + kcal(r.kcal) + '<small>大卡（估算）</small></div>' +
      '<div class="est-parts">' + r.parts.map(function (p) { return '<span>' + esc(p.name) + ' ' + n1(p.grams) + ' 克</span>'; }).join('') + '</div>';
    save.disabled = false;
  }

  function saveEstimate() {
    var c = topSheet().ctx;
    var st = c.st;
    var g = Core.num(st.grams, NaN);
    if (!(g > 0 && g <= 5000)) return;
    var r = Dishes.estimate(st.name, g) || Core.exchangeEstimate(st.name, g);
    if (!r) { toast('认不出是哪类食物'); return; }
    var e = store.addEntry(c.date, c.meal, { foodId: null, name: st.name, grams: g, kcal: r.kcal, p: 0, c: 0, f: 0 });
    if (!e) { toast('没能添加，请检查份量'); return; }
    var m = mealDef(c.meal);
    toast('已添加到' + (m ? m.name : '') + '（按食材估算）');
    closeSheets();
  }

  // ----- 手动添加 -----

  function openManual(meal, date) {
    var st = { name: '', kcal: '', grams: '100', p: '', c: '', f: '', keep: true };
    pushSheet({
      title: '手动添加',
      ctx: { type: 'manual', st: st, meal: meal, date: date },
      body: function () {
        var m = mealDef(meal);
        return (
          '<p class="hint" style="margin-top:0">记到' + (m ? m.name : '') + '。包装食品的热量看标签上的「每份」或「每 100 克」。</p>' +
          field('食物名称', 'm-name', st.name, '', null, { text: true, input: 'm-name', placeholder: '比如 妈妈做的红烧肉' }) +
          field('热量', 'm-kcal', st.kcal, '大卡', 'decimal', { input: 'm-kcal', placeholder: '这一份的热量' }) +
          field('份量', 'm-grams', st.grams, '克', 'decimal', { input: 'm-grams' }) +
          '<details style="margin-top:10px"><summary class="btn-link" style="padding:6px 2px">蛋白质、碳水、脂肪（可不填）</summary>' +
          field('蛋白质', 'm-p', st.p, '克', 'decimal', { input: 'm-p' }) +
          field('碳水', 'm-c', st.c, '克', 'decimal', { input: 'm-c' }) +
          field('脂肪', 'm-f', st.f, '克', 'decimal', { input: 'm-f' }) +
          '</details>' +
          '<label class="check"><input type="checkbox" id="m-keep"' + (st.keep ? ' checked' : '') + '>同时存入食物库，下次直接搜</label>' +
          '<div class="sheet-actions"><button type="button" class="btn-primary" data-act="manual-save">添加</button></div>'
        );
      },
      mount: function (root) {
        var keep = root.querySelector('#m-keep');
        keep.addEventListener('change', function () { st.keep = keep.checked; });
      },
    });
  }

  function saveManual() {
    var c = topSheet().ctx;
    var st = c.st;
    var name = st.name.trim();
    var kcal = Core.num(st.kcal, NaN);
    var grams = Core.num(st.grams, NaN);
    if (!name) { toast('请先填食物名称'); return; }
    if (!(kcal >= 0 && kcal <= 50000)) { toast('热量请填 0 到 50000 大卡'); return; }
    if (!(grams > 0 && grams <= 5000)) { toast('份量请填 1 到 5000 克'); return; }
    var p = Core.num(st.p, 0), cc = Core.num(st.c, 0), f = Core.num(st.f, 0);
    if (!(p >= 0 && cc >= 0 && f >= 0)) { toast('蛋白质、碳水、脂肪请填不小于 0 的数'); return; }
    if (p + cc + f > grams) { toast('蛋白质、碳水、脂肪加起来不能超过份量的克数'); return; }

    var entry = store.addEntry(c.date, c.meal, { foodId: null, name: name, grams: grams, kcal: kcal, p: p, c: cc, f: f });
    if (!entry) { toast('没能添加，请检查填写的数值'); return; }

    var m = mealDef(c.meal);
    if (st.keep) {
      var k = 100 / grams;
      var per100 = { name: name, kcal: kcal * k, p: p * k, c: cc * k, f: f * k, unitName: '份', unitGrams: grams };
      // 没存进去时告诉用户原因
      var why = '';
      if (store.allFoods().some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) {
        why = '食物库里已有同名食物';
      } else if (per100.kcal > 1000 || per100.p > 100 || per100.c > 100 || per100.f > 100) {
        why = '每 100 克的热量超过 1000 大卡';
      }
      var food = why ? null : store.addCustomFood(per100);
      if (food) {
        store.recordFoodUse(food.id);
        toast('已添加，并存入食物库');
      } else {
        toast('已添加到' + (m ? m.name : '') + '（' + (why || '没存进食物库') + '）');
      }
    } else {
      toast('已添加到' + (m ? m.name : ''));
    }
    closeSheets();
  }

  // ----- 体重 -----

  function openWeight(date) {
    var w = store.latestWeight(date);
    var st = { kg: w ? String(w.kg) : '' };
    pushSheet({
      title: '记录体重 · ' + Core.formatDateCN(date),
      ctx: { type: 'weight', st: st, date: date },
      body: function () {
        var html = '<div class="stepper">';
        html += '<button type="button" data-act="w-step" data-d="-0.1" aria-label="减 0.1 公斤">-0.1</button>';
        html += field('', 'w-kg', st.kg, '公斤', 'decimal', { input: 'weight', placeholder: '体重', attrs: ' min="30" max="300" step="0.1"' });
        html += '<button type="button" data-act="w-step" data-d="0.1" aria-label="加 0.1 公斤">+0.1</button>';
        html += '</div>';
        if (w && w.date !== date) {
          html += '<div class="chips"><button type="button" class="chip" data-act="w-use" data-kg="' + w.kg + '">用上次体重 ' + n1(w.kg) + '</button></div>';
        }
        html += '<p class="hint" id="w-bmi"></p>';
        html += '<div class="sheet-actions"><button type="button" class="btn-primary" id="w-save" data-act="weight-save">保存</button></div>';
        return html;
      },
      mount: function (root) {
        updateWeightLive(root, st);
      },
    });
  }

  function updateWeightLive(root, st) {
    var bmiEl = root.querySelector('#w-bmi');
    var save = root.querySelector('#w-save');
    if (!bmiEl || !save) return;
    var kg = Core.num(st.kg, NaN);
    var ok = kg >= 30 && kg <= 300;
    save.disabled = !ok;
    if (!ok) {
      bmiEl.textContent = '请填 30 到 300 公斤之间的体重';
      return;
    }
    var b = Core.bmi(store.state.profile.height, kg);
    bmiEl.textContent = '身高 ' + n1(store.state.profile.height) + ' 厘米 · BMI ' + g1(b) + ' ' + Core.bmiLabel(b);
  }

  // ----- 运动消耗 -----

  function openBurned(date) {
    var st = { kcal: String(store.getDay(date).burned || '') };
    pushSheet({
      title: '运动消耗 · ' + Core.formatDateCN(date),
      ctx: { type: 'burned', st: st, date: date },
      body: function () {
        return (
          '<p class="hint" style="margin-top:0">' + Core.formatDateCN(date) + '运动大约消耗了多少大卡。填了之后，这部分会加回「剩余」里。</p>' +
          field('消耗', 'b-kcal', st.kcal, '大卡', 'numeric', { input: 'burned', placeholder: '0' }) +
          '<div class="sheet-actions"><button type="button" class="btn-primary" id="b-save" data-act="burned-save">保存</button></div>'
        );
      },
      mount: function (root) {
        updateBurnedLive(root, st);
      },
    });
  }

  function updateBurnedLive(root, st) {
    var save = root.querySelector('#b-save');
    if (!save) return;
    var v = Core.num(st.kcal, NaN);
    save.disabled = !(v >= 0 && v <= 20000);
  }

  // ----- 食物库：新建 / 修改 -----

  function openFoodEditor(food) {
    var isNew = !food;
    var isCustom = !!food && !!food.custom;
    var st = {
      name: food ? food.name : '',
      kcal: food ? String(food.kcal) : '',
      p: food ? String(food.p) : '0',
      c: food ? String(food.c) : '0',
      f: food ? String(food.f) : '0',
      unitName: food && food.unit ? food.unit.name : '份',
      unitGrams: food && food.unit ? String(food.unit.grams) : '100',
    };
    pushSheet({
      title: isNew ? '添加自定义食物' : '修改食物',
      ctx: { type: 'food', st: st, id: food ? food.id : null },
      body: function () {
        var html = '';
        if (!isNew && !isCustom) {
          var chainNote = food && food.chain
            ? (food.chain.origin === 'official'
              ? '这是连锁店的菜品（官方数值，' + esc(food.chain.date) + ' 取自品牌官网）。改动只影响你这份，可以随时恢复默认。'
              : '这是连锁店的菜品（按配料估算）。改动只影响你这份，可以随时恢复默认。')
            : '这是内置食物。改动只影响你这份，可以随时恢复默认。';
          html += '<p class="hint" style="margin-top:0">' + chainNote + '</p>';
          if (food && food.chain) {
            html += food.chain.origin === 'official'
              ? '<p class="hint">来源：' + esc(food.chain.url) + '</p>'
              : '<p class="hint">配料：' + esc(food.chain.parts.map(function (p) { return p.name + ' ' + n1(p.grams) + ' 克'; }).join(' + ')) + '</p>';
          }
        }
        if (isNew || isCustom) html += field('名称', 'f-name', st.name, '', null, { text: true, input: 'f-name', placeholder: '比如 自制酸奶', wide: true });
        html += '<p class="hint">每 100 克的营养成分</p>';
        html += field('热量', 'f-kcal', st.kcal, '大卡', 'decimal', { input: 'f-kcal', placeholder: '0' });
        html += field('蛋白质', 'f-p', st.p, '克', 'decimal', { input: 'f-p' });
        html += field('碳水', 'f-c', st.c, '克', 'decimal', { input: 'f-c' });
        html += field('脂肪', 'f-f', st.f, '克', 'decimal', { input: 'f-f' });
        html += '<p class="hint">常用份量（添加饮食时可以一键选）</p>';
        html += field('单位名称', 'f-unit', st.unitName, '', null, { text: true, input: 'f-unit', placeholder: '碗 / 个 / 份' });
        html += field('一份多少克', 'f-grams', st.unitGrams, '克', 'decimal', { input: 'f-grams' });
        html += '<div class="sheet-actions"><button type="button" class="btn-primary" data-act="food-save">' + (isNew ? '添加' : '保存') + '</button>';
        if (!isNew && isCustom) html += '<button type="button" class="btn-danger" data-act="food-delete">删除这种食物</button>';
        if (!isNew && !isCustom) html += '<button type="button" class="btn-secondary" data-act="food-reset">恢复默认数值</button>';
        return html + '</div>';
      },
    });
  }

  function saveFood() {
    var c = topSheet().ctx;
    var st = c.st;
    var payload = {
      name: st.name.trim(),
      kcal: Core.num(st.kcal, NaN),
      p: Core.num(st.p, NaN),
      c: Core.num(st.c, NaN),
      f: Core.num(st.f, NaN),
      unitName: st.unitName.trim(),
      unitGrams: Core.num(st.unitGrams, NaN),
    };
    // 新建和修改用同一套检查，提示语直接说哪里不对
    var isNew = c.id === null;
    if (isNew && !payload.name) { toast('请先填名称'); return; }
    if (!(payload.kcal >= 0 && payload.kcal <= 1000)) { toast('每 100 克的热量请填 0 到 1000 大卡'); return; }
    if (!(payload.p >= 0 && payload.p <= 100 && payload.c >= 0 && payload.c <= 100 && payload.f >= 0 && payload.f <= 100)) {
      toast('每 100 克的蛋白质、碳水、脂肪请填 0 到 100 克');
      return;
    }
    if (!payload.unitName) { toast('请填单位名称，比如 碗、个、份'); return; }
    if (!(payload.unitGrams > 0 && payload.unitGrams <= 5000)) { toast('一份的克数请填 1 到 5000 克'); return; }
    if (store.allFoods().some(function (x) { return x.id !== c.id && x.name.toLowerCase() === payload.name.toLowerCase(); })) {
      toast('食物库里已经有同名的食物了');
      return;
    }
    if (isNew) {
      var food = store.addCustomFood(payload);
      if (!food) { toast('没能添加，请检查填写的数值'); return; }
      toast('已添加 ' + food.name);
    } else {
      if (!store.editFood(c.id, payload)) { toast('没能保存，请检查填写的数值'); return; }
      toast('已保存');
    }
    closeSheets();
  }

  // ----- 确认 -----

  function confirmSheet(title, text, yesLabel, onYes) {
    pushSheet({
      title: title,
      ctx: { type: 'confirm', onYes: onYes },
      body: function () {
        return (
          '<p class="hint" style="margin-top:0;font-size:15px">' + esc(text) + '</p>' +
          '<div class="sheet-actions"><button type="button" class="btn-danger" data-act="confirm-yes">' + esc(yesLabel) + '</button>' +
          '<button type="button" class="btn-secondary" data-act="close-sheet">取消</button></div>'
        );
      },
    });
  }

  // ----- 首次引导 -----

  function openSetup() {
    pushSheet({
      title: '先填几项',
      ctx: { type: 'setup' },
      body: function () {
        return (
          '<p class="hint" style="margin-top:0">用来算你每天该吃多少。数字只是估算，之后随时能改。</p>' +
          '<div id="setup-form">' + profileFormHTML('setup') + '</div>' +
          '<div class="sheet-actions"><button type="button" class="btn-primary" data-act="setup-save">保存并开始</button>' +
          '<button type="button" class="btn-secondary" data-act="setup-skip">先跳过</button></div>'
        );
      },
    });
  }

  // ---------- 备份 ----------

  function browserDownload(name, text) {
    try {
      var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      return true;
    } catch (e) {
      return false;
    }
  }

  // 保存一个文件。在 App 里交给 App 写进手机；否则用浏览器下载。
  // kind 只是为了提示语：'backup' 备份，'old' 读不出来的旧数据。
  function saveFile(name, text, kind) {
    var old = kind === 'old';
    if (Bridge.available()) {
      // App 里没有浏览器下载可用：原生保存失败就明说失败，不能假装导出成功
      if (Bridge.exportFile(name, text)) {
        toast(old ? '正在保存旧数据…' : '正在保存备份…');
        return true;
      }
      toast('保存失败，请重试');
      return false;
    }
    if (browserDownload(name, text)) {
      toast(old ? '旧数据已导出' : '备份已导出：' + name);
      return true;
    }
    toast('导出失败，这个浏览器不支持下载文件');
    return false;
  }

  function exportBackup() {
    saveFile('wahaw-备份-' + Core.todayStr() + '.json', store.exportJSON(), 'backup');
  }

  // 拿到备份内容后导入。浏览器选的文件和 App 选的文件都走这里。
  function readBackupText(text) {
    text = text === null || text === undefined ? '' : String(text);
    text = text.replace(/^﻿/, ''); // 用记事本另存过的文件开头会多一个看不见的字符
    if (text.length > Bridge.MAX_BYTES) {
      toast('这个文件太大了，不像是备份文件');
      return false;
    }
    // 旧数据读不懂时写入是被拦住的；导入一份好的备份正是要替换它，所以先放行再导入。
    // 顺序不能反：反过来的话界面会说成功，但数据没落盘。
    var wasBlocked = gate.blocked;
    gate.blocked = false;
    var r = store.importJSON(text);
    if (!r.ok) {
      gate.blocked = wasBlocked;
      toast(r.error);
      return false;
    }
    forms = {};
    ui.date = Core.todayStr();
    toast('备份已导入');
    render();
    return true;
  }

  function importBackup(file) {
    if (!file) return;
    if (file.size > Bridge.MAX_BYTES) {
      toast('这个文件太大了，不像是备份文件');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () { readBackupText(reader.result); };
    reader.onerror = function () { toast('文件读取失败'); };
    reader.readAsText(file);
  }

  // ---------- 渲染 ----------

  // 把列表里带 data-photo 的缩略图补上地址
  function hydratePhotos(root) {
    if (!root || !root.querySelectorAll) return;
    var imgs = root.querySelectorAll('img[data-photo]');
    Array.prototype.forEach.call(imgs, function (img) {
      var id = img.getAttribute('data-photo');
      if (!id) return;
      if (photoUrls[id]) { img.src = photoUrls[id]; return; }
      photos.load(id).then(function (url) {
        if (!url) return;
        photoUrls[id] = url;
        img.src = url;
      });
    });
  }

  function render() {
    var html;
    if (ui.tab === 'home') html = renderHome();
    else if (ui.tab === 'weight') html = renderWeight();
    else if (ui.tab === 'foods') html = renderFoods();
    else html = renderSettings();
    main.innerHTML = html;
    hydratePhotos(main);

    $$('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === ui.tab;
      t.classList.toggle('active', on);
      if (on) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    fab.classList.toggle('hide', !(ui.tab === 'home' || ui.tab === 'foods'));
    if (ui.tab === 'weight') mountWeightChart();
  }

  // ---------- 事件 ----------

  function guessMeal() {
    var h = new Date().getHours() + new Date().getMinutes() / 60;
    if (h < 10.5) return 'breakfast';
    if (h < 15.5) return 'lunch';
    if (h < 20.5) return 'dinner';
    return 'snack';
  }

  function openEntryEditor(meal, id, date) {
    var items = store.getDay(date).meals[meal] || [];
    var entry = null;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) entry = items[i];
    if (!entry) return;
    var food = entry.foodId ? store.findFood(entry.foodId) : null;
    if (!food) {
      // 食物已从库里删掉：按这条记录反推每 100 克的数值
      var k = 100 / entry.grams;
      food = {
        id: entry.foodId || entry.id,
        name: entry.name,
        kcal: entry.kcal * k,
        p: entry.p * k,
        c: entry.c * k,
        f: entry.f * k,
        unit: { name: '份', grams: entry.grams },
      };
    }
    openPortion(food, { meal: meal, date: date, grams: entry.grams, entry: entry });
  }

  function onClick(e) {
    if (Date.now() < clickGuardUntil) return;
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    var s = topSheet();
    var c = s ? s.ctx : null;

    switch (act) {
      case 'tab':
        ui.tab = el.getAttribute('data-tab');
        window.scrollTo(0, 0);
        render();
        break;

      case 'fab':
        openPicker(guessMeal(), ui.date);
        break;

      case 'today':
        ui.date = Core.todayStr();
        render();
        break;
      case 'prev-day':
        ui.date = Core.addDays(ui.date, -1);
        render();
        break;
      case 'next-day':
        // 只能看到今天为止：未来的饮食和体重没法记
        if (ui.date < Core.todayStr()) ui.date = Core.addDays(ui.date, 1);
        render();
        break;
      case 'pick-day':
        if (el.getAttribute('data-date') <= Core.todayStr()) {
          ui.date = el.getAttribute('data-date');
          render();
        }
        break;

      case 'burned':
        openBurned(ui.date);
        break;
      case 'log-weight':
        openWeight(ui.date);
        break;
      case 'log-weight-today':
        // 体重页的按钮写的是「今天」，就记到今天，不跟着首页选中的日期走
        openWeight(Core.todayStr());
        break;
      case 'add-meal':
        openPicker(el.getAttribute('data-meal'), ui.date);
        break;
      case 'edit-entry':
        openEntryEditor(el.getAttribute('data-meal'), el.getAttribute('data-id'), ui.date);
        break;

      case 'range':
        ui.range = +el.getAttribute('data-range') === 7 ? 7 : +el.getAttribute('data-range') === 90 ? 90 : 30;
        render();
        break;
      case 'del-weight': {
        var delDate = el.getAttribute('data-date');
        var delRec = store.state.weights.filter(function (x) { return x.date === delDate; })[0];
        if (!delRec) break;
        confirmSheet('删除体重记录', Core.formatDateCN(delDate) + '的体重 ' + n1(delRec.kg) + ' 公斤，删掉后找不回来。', '删除', function () {
          store.removeWeight(delDate);
          toast('已删除');
        });
        break;
      }

      case 'food-cat':
        // 点了分类就按分类看，搜索框里的词不再生效
        ui.foodsCat = el.getAttribute('data-cat');
        ui.foodsQuery = '';
        render();
        break;
      case 'edit-food':
        openFoodEditor(store.findFood(el.getAttribute('data-id')));
        break;
      case 'new-food':
        openFoodEditor(null);
        break;

      case 'seg':
        handleSeg(el);
        break;
      case 'save-profile':
        if (saveProfile(el.getAttribute('data-form'))) toast('设置已保存');
        render();
        break;
      case 'export':
        exportBackup();
        break;
      case 'export-raw':
        saveFile('旧数据-' + Core.todayStr() + '.json', store.corruptedRaw, 'old');
        break;
      case 'start-over':
        confirmSheet('放弃旧数据', '读不出来的旧数据会被清空，清空后找不回来。建议先「导出旧数据」留一份。', '放弃旧数据，重新开始', function () {
          gate.blocked = false;
          store.clearAll();
          clearPhotos();
          toast('已重新开始');
        });
        break;
      case 'import':
        // 在 App 里用系统的文件选择器；否则用浏览器的
        if (Bridge.pickFile()) break;
        fileInput.value = '';
        fileInput.click();
        break;
      case 'clear':
        confirmSheet('清空所有数据', '这会删掉全部饮食记录、体重和自定义食物，删掉后找不回来。建议先导出备份。', '确认清空', function () {
          gate.blocked = false;
          store.clearAll();
          clearPhotos();
          forms = {};
          ui.date = Core.todayStr();
          toast('已清空');
        });
        break;

      // ---- 抽屉内 ----
      case 'backdrop':
        if (Date.now() - sheetOpenedAt >= 250) popSheet();
        break;
      case 'close-sheet':
        closeSheets();
        break;
      case 'pick-meal':
        c.st.meal = el.getAttribute('data-meal');
        repaintSheet();
        break;
      case 'pick-food': {
        var food = store.findFood(el.getAttribute('data-id'));
        if (food) openPortion(food, { meal: c.st.meal, date: c.date, grams: food.unit && food.unit.grams > 0 ? food.unit.grams : 100 });
        break;
      }
      case 'pick-online': {
        var oit = null;
        if (c.st.online && c.st.online.items) {
          c.st.online.items.forEach(function (x) { if (x.id === el.getAttribute('data-id')) oit = x; });
        }
        if (oit) {
          openPortion({
            id: oit.id,
            name: (oit.brand ? oit.brand + ' ' : '') + oit.name,
            kcal: oit.kcal, p: oit.p, c: oit.c, f: oit.f,
            unit: oit.unit || { name: '份', grams: 100 },
            online: true,
          }, { meal: c.st.meal, date: c.date, grams: 100 });
        }
        break;
      }
      case 'estimate':
        openEstimate(el.getAttribute('data-name'), c.st.meal, c.date);
        break;
      case 'estimate-save':
        saveEstimate();
        break;
      case 'photo-remove':
        c.st.photo = null;
        c.st.photoData = null;
        repaintSheet();
        break;
      case 'online-retry':
        c.st.online = null;
        scheduleOnline(c.st);
        renderPickerList(c.st, sheetBody().querySelector('#picker-list'));
        break;
      case 'manual':
        openManual(c.st.meal, c.date);
        break;
      case 'quick-grams':
        c.st.grams = el.getAttribute('data-grams');
        $('#portion-grams').value = c.st.grams;
        updatePortionLive(sheetBody(), c);
        break;
      case 'portion-save':
        savePortion();
        break;
      case 'portion-delete': {
        var del = c.entry;
        confirmSheet('删除这一条', '「' + del.name + '」' + n1(del.grams) + ' 克，删掉后找不回来。', '删除', function () {
          if (store.removeEntry(c.date, c.meal, del.id)) {
            if (del.photo) photos.remove(del.photo);
            toast('已删除');
          }
        });
        break;
      }
      case 'manual-save':
        saveManual();
        break;
      case 'w-step': {
        var base = Core.num(c.st.kg, NaN);
        if (!(base >= 30 && base <= 300)) base = Core.num(store.state.profile.weight, 60);
        var next = Math.round((base + Core.num(el.getAttribute('data-d'), 0)) * 10) / 10;
        c.st.kg = String(Math.max(30, Math.min(300, next)));
        $('#w-kg').value = c.st.kg;
        updateWeightLive(sheetBody(), c.st);
        break;
      }
      case 'w-use':
        c.st.kg = el.getAttribute('data-kg');
        $('#w-kg').value = c.st.kg;
        updateWeightLive(sheetBody(), c.st);
        break;
      case 'weight-save':
        if (store.setWeight(c.date, c.st.kg)) toast('已记录体重');
        closeSheets();
        break;
      case 'burned-save':
        if (store.setBurned(c.date, c.st.kcal)) toast('已保存');
        closeSheets();
        break;
      case 'food-save':
        saveFood();
        break;
      case 'food-delete': {
        var delFood = store.findFood(c.id);
        if (!delFood) { closeSheets(); break; }
        confirmSheet('删除这种食物', '「' + delFood.name + '」会从食物库里删掉。已经记过的饮食不受影响。', '删除', function () {
          if (store.removeCustomFood(delFood.id)) toast('已删除');
        });
        break;
      }
      case 'food-reset':
        if (store.resetFoodEdit(c.id)) toast('已恢复默认');
        closeSheets();
        break;
      case 'confirm-yes':
        closeSheets();
        c.onYes();
        render();
        break;
      case 'setup-save':
        if (saveProfile('setup')) {
          closeSheets();
          toast('设置已保存');
        }
        break;
      case 'setup-skip':
        store.updateProfile({ setupDone: true });
        delete forms.setup;
        closeSheets();
        break;
    }
  }

  function handleSeg(el) {
    var form = el.getAttribute('data-form');
    var name = el.getAttribute('data-field');
    var value = el.getAttribute('data-value');
    var d = syncDraft(form);
    if (name === 'sex') d.sex = value;
    else if (name === 'goalType') d.goalType = value;
    else if (name === 'manualCal') d.manualCal = value === '1';
    else if (name === 'manualMacro') d.manualMacro = value === '1';
    repaintForm(form);
  }

  function onInput(e) {
    var el = e.target;
    var kind = el.getAttribute('data-input');
    if (!kind) return;
    var s = topSheet();
    var c = s ? s.ctx : null;

    switch (kind) {
      case 'picker-q':
        c.st.q = el.value;
        scheduleOnline(c.st);
        renderPickerList(c.st, sheetBody().querySelector('#picker-list'));
        break;
      case 'est-grams':
        c.st.grams = el.value;
        updateEstimateLive(sheetBody(), c.st);
        break;
      case 'grams':
        c.st.grams = el.value;
        updatePortionLive(sheetBody(), c);
        break;
      case 'm-name':
      case 'm-kcal':
      case 'm-grams':
      case 'm-p':
      case 'm-c':
      case 'm-f':
        c.st[kind.slice(2)] = el.value;
        break;
      case 'weight':
        c.st.kg = el.value;
        updateWeightLive(sheetBody(), c.st);
        break;
      case 'burned':
        c.st.kcal = el.value;
        updateBurnedLive(sheetBody(), c.st);
        break;
      case 'f-name':
      case 'f-kcal':
      case 'f-p':
      case 'f-c':
      case 'f-f':
      case 'f-unit':
      case 'f-grams':
        c.st[kind.slice(2) === 'grams' ? 'unitGrams' : kind.slice(2) === 'unit' ? 'unitName' : kind.slice(2)] = el.value;
        break;
      case 'foods-q':
        ui.foodsQuery = el.value;
        var box = document.getElementById('foods-list');
        if (box) box.innerHTML = foodsListHTML();
        break;
      case 'profile': {
        var form = el.getAttribute('data-form');
        var d = syncDraft(form);
        var hint = document.getElementById(form + '-hint');
        if (hint && !d.manualMacro) hint.textContent = hintText(d);
        break;
      }
    }
  }

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', function (e) {
    if (!sheets.length) return;
    if (e.key === 'Escape') {
      popSheet();
      return;
    }
    if (e.key !== 'Tab') return;
    // Tab 键只能在抽屉里转，出不去
    var list = focusables();
    if (!list.length) return;
    var first = list[0];
    var last = list[list.length - 1];
    var active = document.activeElement;
    var panel = sheetRoot.querySelector('.sheet');
    if (!sheetRoot.contains(active)) {
      e.preventDefault();
      first.focus();
    } else if (active === panel) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });
  window.addEventListener('popstate', function () {
    // 我们自己退回去的记录，不当作用户按了返回键
    if (pendingPops > 0) {
      pendingPops--;
      return;
    }
    if (!sheets.length) return;
    if (pushed > 0) pushed--;
    sheets.pop();
    paintSheet();
  });
  fileInput.addEventListener('change', function () {
    importBackup(fileInput.files && fileInput.files[0]);
  });

  // ---------- App 调网页的入口 ----------
  // 没有 App 时这些回调不会被调用，不影响浏览器里的行为。

  Bridge.on('file', readBackupText);
  Bridge.on('fileError', function (message) { toast(message || '文件读取失败'); });
  Bridge.on('saved', function (ok, message) {
    toast(message || (ok ? '备份已保存到手机的「下载」文件夹' : '保存失败'));
  });
  Bridge.on('reading', function () {
    toast('正在读取备份…');
  });
  Bridge.on('back', function () {
    // 返回 true 表示网页处理了（关掉一层抽屉）；false 表示没东西可关，App 自行退出
    if (!sheets.length) return false;
    popSheet();
    return true;
  });

  // ---------- 启动 ----------

  render();
  if (!store.state.profile.setupDone && !store.corrupted) openSetup();

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* 离线缓存不可用不影响使用 */ });
  }
})();
