/* 体重趋势曲线：纯函数，输入数据、输出 SVG 字符串。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.Chart = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  var esc = Core.esc;
  var INK = '#2E5C9A';
  var SIZE = { axis: 11, date: 11, target: 11, value: 14 };

  function num(v, fallback) {
    return typeof v === 'number' && isFinite(v) ? v : fallback;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // 坐标保留 1 位小数，不出现科学计数法
  function f1(v) {
    return (Math.round(v * 10) / 10).toFixed(1);
  }

  // 数值标签：62.0 → "62"，62.4 → "62.4"
  function fmt(v) {
    return String(Core.round1(v));
  }

  // 日期 → 距 1970-01-01 的整天数；非法日期返回 null
  function dayNum(s) {
    if (!Core.isValidDate(s)) return null;
    var p = s.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }

  function shortDate(s) {
    if (Core.isValidDate(s)) {
      var p = s.split('-');
      return +p[1] + '/' + +p[2];
    }
    return String(s).slice(0, 12);
  }

  function dotPath(x, y, r) {
    return (
      'M' + f1(x - r) + ' ' + f1(y) +
      'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0' +
      'a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z'
    );
  }

  // ---- 文字标签的占位与避让 ----

  // 粗略估计标签宽度：中文按整字宽，其余按 0.6 字宽
  function textWidth(text, size) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += text.charCodeAt(i) > 255 ? size : size * 0.6;
    return w;
  }

  function boxOf(x, y, anchor, text, size) {
    var w = textWidth(text, size);
    var x1 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    return { x: x, y: y, anchor: anchor, text: text, x1: x1, x2: x1 + w };
  }

  // 两个字在同一行（基线相差不到 12）且横向有重叠，就算压在一起
  function overlaps(a, b) {
    return a.x1 < b.x2 && b.x1 < a.x2 && Math.abs(a.y - b.y) < 12;
  }

  function fits(box, others, H) {
    if (box.y < 9 || box.y > H - 3) return false;
    for (var i = 0; i < others.length; i++) {
      if (overlaps(box, others[i])) return false;
    }
    return true;
  }

  function textEl(cls, box) {
    return (
      '<text class="' + cls + '" x="' + f1(box.x) + '" y="' + f1(box.y) + '"' +
      (box.anchor !== 'start' ? ' text-anchor="' + box.anchor + '"' : '') + '>' + esc(box.text) + '</text>'
    );
  }

  /**
   * @param {{width:number, height:number, points:{date:string,kg:number}[], target?:number}} opts
   * @returns {string} SVG 字符串
   */
  function line(opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    var W = clamp(num(opts.width, 320), 80, 4000);
    var H = clamp(num(opts.height, 180), 80, 4000);
    var padL = 6, padR = 6, padT = 26, padB = 34;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var target = num(opts.target, 0);
    var hasTarget = target > 0;

    var pts = [];
    (Array.isArray(opts.points) ? opts.points : []).forEach(function (p) {
      if (p && typeof p === 'object' && typeof p.kg === 'number' && isFinite(p.kg)) pts.push(p);
    });
    var n = pts.length;

    var out =
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" ' +
      'aria-label="' + (n ? '体重趋势，共 ' + n + ' 次记录' : '体重趋势，暂无记录') + '">';

    if (n === 0) {
      out +=
        '<text class="chart-empty" x="' + f1(W / 2) + '" y="' + f1(H / 2) +
        '" text-anchor="middle" dominant-baseline="middle">还没有体重记录</text>';
      return out + '</svg>';
    }

    // ---- 横向：日期都合法就按真实间隔排，否则按先后顺序等距排 ----
    var days = pts.map(function (p) { return dayNum(p.date); });
    var byTime = days.every(function (d) { return d !== null; }) && days[n - 1] > days[0];
    function xOf(i) {
      if (n === 1) return padL + plotW / 2;
      if (byTime) return padL + ((days[i] - days[0]) / (days[n - 1] - days[0])) * plotW;
      return padL + (i / (n - 1)) * plotW;
    }

    // ---- 纵向：以数据的最高、最低为界；目标超出范围时贴边显示，不压扁曲线 ----
    var lo = Infinity, hi = -Infinity;
    pts.forEach(function (p) {
      if (p.kg < lo) lo = p.kg;
      if (p.kg > hi) hi = p.kg;
    });
    if (hi - lo < 1) {
      var mid = (hi + lo) / 2;
      lo = mid - 0.5;
      hi = mid + 0.5;
    }
    var gap = Math.max(0.3, (hi - lo) * 0.12);
    var yMin = lo - gap;
    var yMax = hi + gap;
    function yOf(v) {
      return padT + ((yMax - v) / (yMax - yMin)) * plotH;
    }

    var xs = [], ys = [];
    for (var i = 0; i < n; i++) {
      xs.push(clamp(xOf(i), 0, W));
      ys.push(clamp(yOf(pts[i].kg), 0, H));
    }
    var ex = xs[n - 1], ey = ys[n - 1];

    // ---- 位置固定的标签：最高、最低、日期 ----
    var placed = [];
    var fixed = '';

    if (n >= 2) {
      var yHi = clamp(yOf(hi), 0, H);
      var yLo = clamp(yOf(lo), 0, H);
      fixed += '<line class="chart-grid" x1="' + padL + '" y1="' + f1(yHi) + '" x2="' + (W - padR) + '" y2="' + f1(yHi) + '"/>';
      fixed += '<line class="chart-grid" x1="' + padL + '" y1="' + f1(yLo) + '" x2="' + (W - padR) + '" y2="' + f1(yLo) + '"/>';
      [boxOf(padL, yHi - 5, 'start', fmt(hi), SIZE.axis), boxOf(padL, yLo + 13, 'start', fmt(lo), SIZE.axis)].forEach(function (b) {
        placed.push(b);
        fixed += textEl('chart-axis', b);
      });
    }

    var dateY = H - 8;
    var dateBoxes = [];
    if (n === 1) {
      dateBoxes.push(boxOf(ex, dateY, 'middle', shortDate(pts[0].date), SIZE.date));
    } else if (xs[n - 1] - xs[0] >= 60) {
      dateBoxes.push(boxOf(xs[0], dateY, 'start', shortDate(pts[0].date), SIZE.date));
      dateBoxes.push(boxOf(xs[n - 1], dateY, 'end', shortDate(pts[n - 1].date), SIZE.date));
    } else {
      dateBoxes.push(boxOf(W / 2, dateY, 'middle', shortDate(pts[n - 1].date), SIZE.date));
    }

    // ---- 目标线和最新体重：两个标签都可能压住对方，按顺序试，试到不压为止 ----
    var targetY = null;
    var targetText = '';
    if (hasTarget) {
      var off = target < yMin ? -1 : target > yMax ? 1 : 0;
      targetY = clamp(yOf(target), padT, H - padB);
      targetText = '目标 ' + fmt(target) + (off < 0 ? ' ↓' : off > 0 ? ' ↑' : '');
    }
    var endText = fmt(pts[n - 1].kg);
    var endAnchor = n === 1 ? 'middle' : ex > W - 40 ? 'end' : ex < 40 ? 'start' : 'middle';
    // [目标标签在线上/线下, 最新值在点上/点下]，优先挪目标标签
    var tries = [[0, 0], [1, 0], [0, 1], [1, 1]];
    var chosen = null;
    for (var t = 0; t < tries.length && !chosen; t++) {
      var tb = hasTarget ? boxOf(W - padR, tries[t][0] ? targetY + 13 : targetY - 5, 'end', targetText, SIZE.target) : null;
      var eb = boxOf(ex, tries[t][1] ? ey + 20 : ey - 9, endAnchor, endText, SIZE.value);
      if (tb && !fits(tb, placed, H)) continue;
      if (!fits(eb, tb ? placed.concat([tb]) : placed, H)) continue;
      chosen = { tb: tb, eb: eb };
    }
    if (!chosen) {
      chosen = {
        tb: hasTarget ? boxOf(W - padR, targetY - 5, 'end', targetText, SIZE.target) : null,
        eb: boxOf(ex, ey - 9, endAnchor, endText, SIZE.value),
      };
    }

    // ---- 拼图：参考线 → 目标线 → 曲线 → 圆点 → 文字 ----
    out += fixed;

    if (hasTarget) {
      out +=
        '<line class="chart-target" x1="' + padL + '" y1="' + f1(targetY) + '" x2="' + (W - padR) +
        '" y2="' + f1(targetY) + '" stroke-dasharray="4 4"/>';
      out += textEl('chart-target-label', chosen.tb);
    }

    if (n >= 2) {
      var d = '';
      for (var j = 0; j < n; j++) {
        d += (j === 0 ? 'M' : ' L') + f1(xs[j]) + ' ' + f1(ys[j]);
      }
      var baseY = f1(clamp(yOf(yMin), 0, H));
      out +=
        '<defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + INK + '" stop-opacity="0.22"/>' +
        '<stop offset="1" stop-color="' + INK + '" stop-opacity="0"/>' +
        '</linearGradient></defs>';
      out +=
        '<path class="chart-area" d="' + d + ' L' + f1(xs[n - 1]) + ' ' + baseY +
        ' L' + f1(xs[0]) + ' ' + baseY + ' Z" fill="url(#chartFill)"/>';
      out += '<path class="chart-line" d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    }

    if (n === 1) {
      out += '<circle class="chart-dot" cx="' + f1(ex) + '" cy="' + f1(ey) + '" r="4.5" fill="' + INK + '"/>';
    } else {
      out += '<path class="chart-dot" d="' + dotPath(ex, ey, 4.5) + '" fill="' + INK + '" stroke="#fff" stroke-width="1.5"/>';
    }
    out += textEl('chart-value', chosen.eb);

    dateBoxes.forEach(function (b) { out += textEl('chart-date', b); });

    return out + '</svg>';
  }

  return { line: line };
});
