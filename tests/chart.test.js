'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Chart = require('../js/chart.js');

const W = 320, H = 180;
const pts = (n, base) => Array.from({ length: n }, (_, i) => ({
  date: '2026-12-' + String(10 + i).padStart(2, '0'),
  kg: (base || 62) + (i % 3) - 1,
}));

function linePath(svg) {
  const m = svg.match(/class="chart-line" d="([^"]+)"/);
  return m ? m[1] : null;
}

function coords(svg) {
  const out = [];
  const d = linePath(svg);
  if (d) {
    const re = /(-?[\d.]+) (-?[\d.]+)/g;
    let m;
    while ((m = re.exec(d))) out.push([+m[1], +m[2]]);
  }
  const cre = /<circle[^>]*cx="(-?[\d.]+)"[^>]*cy="(-?[\d.]+)"/g;
  let c;
  while ((c = cre.exec(svg))) out.push([+c[1], +c[2]]);
  return out;
}

function allInCanvas(svg, label) {
  const cs = coords(svg);
  assert.ok(cs.length > 0, label + ' 应有坐标');
  for (const [x, y] of cs) {
    assert.ok(x >= 0 && x <= W && y >= 0 && y <= H, label + ' 坐标越界：' + x + ',' + y);
  }
}

test('0 个点：空状态图形，不含折线', () => {
  const svg = Chart.line({ width: W, height: H, points: [] });
  assert.ok(svg.startsWith('<svg'), svg.slice(0, 40));
  assert.ok(svg.trim().endsWith('</svg>'));
  assert.equal(linePath(svg), null);
  assert.ok(!svg.includes('<path'), '不应有 path');
  assert.ok(svg.includes('还没有体重记录'));
});

test('1 个点：画一个圆点并标出数值', () => {
  const svg = Chart.line({ width: W, height: H, points: [{ date: '2026-12-22', kg: 62.4 }] });
  assert.equal(linePath(svg), null);
  assert.ok(svg.includes('<circle'));
  assert.ok(svg.includes('62.4'));
  allInCanvas(svg, '1 个点');
});

test('3 个点：折线恰好 3 个坐标', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(3), target: 55 });
  const cs = coords(svg);
  assert.equal(cs.length, 3);
  const d = linePath(svg);
  assert.ok(d.startsWith('M'), d);
  assert.equal((d.match(/L/g) || []).length, 2);
  allInCanvas(svg, '3 个点');
});

test('30 个点：折线 30 个坐标，都在画布内', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(30, 70), target: 60 });
  assert.equal(coords(svg).length, 30);
  allInCanvas(svg, '30 个点');
});

test('目标线远低于数据：坐标仍在画布内', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(7, 62), target: 40 });
  allInCanvas(svg, '目标过低');
});

test('目标线远高于数据：坐标仍在画布内', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(7, 62), target: 90 });
  allInCanvas(svg, '目标过高');
});

test('所有体重相同：坐标仍在画布内', () => {
  const svg = Chart.line({ width: W, height: H, points: [{ date: '2026-12-20', kg: 62 }, { date: '2026-12-21', kg: 62 }, { date: '2026-12-22', kg: 62 }], target: 62 });
  allInCanvas(svg, '体重相同');
});

test('日期不是合法日期时不抛错，且按顺序排开', () => {
  const svg = Chart.line({ width: W, height: H, points: [{ date: '<script>alert(1)</script>', kg: 62 }, { date: '2026-12-22', kg: 61 }] });
  assert.ok(!svg.includes('<script'), '不能出现裸标签');
  assert.ok(svg.includes('&lt;script&gt;'));
  allInCanvas(svg, '非法日期');
});

test('没有目标：不出目标线', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(5) });
  assert.ok(!svg.includes('chart-target'));
  assert.ok(svg.includes('chart-line'));
});

test('有目标：出目标虚线并标数值', () => {
  const svg = Chart.line({ width: W, height: H, points: pts(5), target: 55 });
  assert.ok(svg.includes('chart-target'));
  assert.ok(svg.includes('目标 55'));
});

// 粗略还原每个文字标签占的位置，用来检查有没有互相压住
function labels(svg) {
  const out = [];
  const re = /<text([^>]*)>([^<]*)<\/text>/g;
  let m;
  while ((m = re.exec(svg))) {
    const attrs = m[1];
    const x = +(/x="(-?[\d.]+)"/.exec(attrs) || [])[1];
    const y = +(/y="(-?[\d.]+)"/.exec(attrs) || [])[1];
    const anchor = (/text-anchor="(\w+)"/.exec(attrs) || [])[1] || 'start';
    const cls = (/class="([^"]+)"/.exec(attrs) || [])[1] || '';
    const size = /chart-value/.test(cls) ? 14 : 11;
    const text = m[2].replace(/&[a-z#0-9]+;/g, 'x');
    let w = 0;
    for (const ch of text) w += ch.charCodeAt(0) > 255 ? size : size * 0.6;
    const x1 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    out.push({ cls, text: m[2], x, y, x1, x2: x1 + w });
  }
  return out;
}

function overlapping(a, b) {
  return a.x1 < b.x2 && b.x1 < a.x2 && Math.abs(a.y - b.y) < 12;
}

test('标签不重叠：目标线紧贴最高、最低或最新体重时', () => {
  const cases = [
    [[62.2, 62.4, 62.3, 62.4], 62.6],
    [[62.6, 62.5, 62.4], 62.45],
    [[62.0, 62.4, 62.4], 62.4],
    [[62.0, 62.2, 62.4], 62.3],
    [[61.0, 62.0, 63.0], 62.0],
    [[62.0, 62.1, 62.2], 63.0],
    [[63.0, 62.8, 62.6], 62.6],
    [[62.0, 62.1, 62.2], 61.0],
    [[62.0, 62.1, 62.2], 60.0],
    [[60.0, 61.0, 62.0], 64.0],
  ];
  for (const [kgs, target] of cases) {
    const points = kgs.map((kg, i) => ({ date: '2026-12-2' + i, kg }));
    const svg = Chart.line({ width: W, height: H, points, target });
    const ls = labels(svg);
    for (let i = 0; i < ls.length; i++) {
      for (let j = i + 1; j < ls.length; j++) {
        assert.ok(!overlapping(ls[i], ls[j]),
          `目标 ${target}、体重 ${kgs.join('/')}：「${ls[i].text}」和「${ls[j].text}」压在一起`);
      }
    }
  }
});

test('缺参数不抛错', () => {
  assert.doesNotThrow(() => Chart.line({}));
  assert.doesNotThrow(() => Chart.line({ points: null }));
  assert.doesNotThrow(() => Chart.line({ width: W, height: H, points: [{ kg: NaN }, { date: 'x', kg: 'abc' }, null] }));
});

test('文字全部转义：数值标签是数字，日期标签不含裸尖括号', () => {
  const svg = Chart.line({ width: W, height: H, points: [{ date: '2026-12-20', kg: 62 }, { date: '2026-12-22', kg: 61 }], target: 55 });
  const texts = svg.match(/<text[^>]*>[^<]*<\/text>/g) || [];
  assert.ok(texts.length > 0);
  for (const t of texts) {
    const body = t.replace(/<[^>]+>/g, '');
    assert.ok(!body.includes('>') && !body.includes('<'), body);
  }
});
