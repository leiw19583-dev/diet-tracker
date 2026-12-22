/* 联网搜索：用 Open Food Facts 的搜索服务（search.openfoodfacts.org）查包装食品和常见食材。
   数据是志愿者录入的，界面上必须标明来源、让用户能改。
   这个文件只管：拼网址、把返回整理干净、限速、缓存。真正发请求的地方由调用方给（网页版用 fetch，App 里由 Java 代发）。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Lookup = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ENDPOINT = 'https://search.openfoodfacts.org/search';
  var FIELDS = 'code,product_name,brands,nutriments';
  var CACHE_KEY = 'diet-tracker-lookup-v1';
  var MAX_CACHE = 200;
  var CACHE_TTL = 7 * 24 * 3600 * 1000; // 缓存 7 天
  var MIN_GAP = 6000; // 服务限流 10 次/分钟，两次请求至少隔 6 秒
  var MAX_RESULTS = 15;
  var MAX_KCAL = 900; // 每 100 克超过这个数的当作数据错误

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function buildUrl(q) {
    return ENDPOINT + '?q=' + encodeURIComponent(q) + '&page_size=20&fields=' + encodeURIComponent(FIELDS);
  }

  function cleanName(v) {
    return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  }

  function cleanBrand(v) {
    var s = Array.isArray(v) ? v[0] : v;
    if (typeof s !== 'string') return '';
    s = s.replace(/^[a-z]{2}:/i, ''); // 数据里的品牌常带语言前缀，比如 xx:德青源
    return s.replace(/\s+/g, ' ').trim().slice(0, 30);
  }

  function macro(v) {
    return isNum(v) && v >= 0 && v <= 100 ? round1(v) : 0;
  }

  function hash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h).toString(36);
  }

  // 查询词和商品名是否相关：查询里的每个汉字都要出现在名字里；英文单词（至少 2 个字母）要整词出现。
  // 比如搜「沙县鸡腿饭」，只有名字里带「沙」「县」「鸡」「腿」「饭」的才算，火腿肠、三明治就被滤掉了。
  function isRelevant(name, query) {
    var n = String(name || '').toLowerCase();
    var q = String(query || '').toLowerCase();
    if (!n || !q) return false;
    var cjk = q.match(/[\u4e00-\u9fff]/g) || [];
    var words = q.match(/[a-z]{2,}/g) || [];
    if (!cjk.length && !words.length) return false;
    var i;
    for (i = 0; i < cjk.length; i++) if (n.indexOf(cjk[i]) === -1) return false;
    for (i = 0; i < words.length; i++) if (n.indexOf(words[i]) === -1) return false;
    return true;
  }

  // 把搜索服务的返回变成能用的结果列表。丢掉没有名字、没有热量、热量离谱的；
  // 同名同品牌同热量的只留一条；最多 15 条。
  function parse(json) {
    var hits = json && Array.isArray(json.hits) ? json.hits : [];
    var out = [];
    var seen = {};
    for (var i = 0; i < hits.length && out.length < MAX_RESULTS; i++) {
      var p = hits[i] && hits[i].product ? hits[i].product : hits[i];
      if (!p || typeof p !== 'object') continue;
      var name = cleanName(p.product_name);
      if (!name) continue;
      var n = p.nutriments && typeof p.nutriments === 'object' ? p.nutriments : {};
      var kcal = n['energy-kcal_100g'];
      if (!isNum(kcal) || kcal < 0 || kcal > MAX_KCAL) continue;
      var brand = cleanBrand(p.brands);
      var key = (name + '|' + brand + '|' + Math.round(kcal)).toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      var code = typeof p.code === 'string' ? p.code.replace(/[^0-9A-Za-z]/g, '').slice(0, 24) : '';
      out.push({
        id: 'off_' + (code || 'h' + hash(key)),
        name: name,
        brand: brand,
        kcal: round1(kcal),
        p: macro(n.proteins_100g),
        c: macro(n.carbohydrates_100g),
        f: macro(n.fat_100g),
        unit: { name: '份', grams: 100 },
        online: true,
        source: 'off',
      });
    }
    return out;
  }

  // opts：fetchText(url) → Promise<string>（必须给）；storage（localStorage 一类，可不给）；
  // now()、sleep(ms)、minGap 只在测试里替换
  function create(opts) {
    opts = opts || {};
    var fetchText = opts.fetchText;
    var storage = opts.storage || null;
    var now = opts.now || function () { return Date.now(); };
    var sleep = opts.sleep || function (ms) {
      return new Promise(function (resolve) { setTimeout(resolve, ms); });
    };
    var minGap = typeof opts.minGap === 'number' ? opts.minGap : MIN_GAP;
    var lastAt = -Infinity;
    var cache = loadCache();

    function loadCache() {
      if (!storage) return {};
      try {
        var raw = storage.getItem(CACHE_KEY);
        var obj = raw ? JSON.parse(raw) : null;
        return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
      } catch (e) {
        return {};
      }
    }

    function saveCache() {
      if (!storage) return;
      var keys = Object.keys(cache);
      if (keys.length > MAX_CACHE) {
        keys.sort(function (a, b) { return (cache[a].at || 0) - (cache[b].at || 0); });
        for (var i = 0; i < keys.length - MAX_CACHE; i++) delete cache[keys[i]];
      }
      try {
        storage.setItem(CACHE_KEY, JSON.stringify(cache));
      } catch (e) {
        // 存不下就算了，下次再查就是
      }
    }

    // 返回 Promise<{ items, cached, error?, skipped? }>，永远不 reject
    function search(q) {
      var text = typeof q === 'string' ? q.trim() : '';
      if (text.length < 2) return Promise.resolve({ items: [], skipped: true });
      var key = text.toLowerCase();
      var hit = cache[key];
      if (hit && Array.isArray(hit.items) && now() - (hit.at || 0) < CACHE_TTL) {
        return Promise.resolve({ items: hit.items, cached: true });
      }
      var wait = lastAt + minGap - now();
      return (wait > 0 ? sleep(wait) : Promise.resolve())
        .then(function () {
          lastAt = now();
          if (typeof fetchText !== 'function') throw new Error('没有联网的办法');
          return fetchText(buildUrl(text));
        })
        .then(function (body) {
          var items = parse(JSON.parse(body)).filter(function (x) { return isRelevant(x.name, text); });
          cache[key] = { items: items, at: now() };
          saveCache();
          return { items: items, cached: false };
        })
        .catch(function () {
          // 超时、503、限流、返回的不是 JSON：都当作这次没搜到，不报错卡住
          return { items: [], error: true };
        });
    }

    return { search: search };
  }

  return {
    ENDPOINT: ENDPOINT,
    CACHE_KEY: CACHE_KEY,
    MAX_RESULTS: MAX_RESULTS,
    buildUrl: buildUrl,
    parse: parse,
    isRelevant: isRelevant,
    create: create,
  };
});
