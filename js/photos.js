/* 照片：只作记录用，不识别热量。
   上层用同一套接口（save / load / remove / list）；下面两种存法：
   - App 里：交给 Java 存到应用私有目录（DietApp.savePhoto / loadPhoto / deletePhoto / listPhotos）
   - 网页里：存 IndexedDB
   浏览器里挑图片、压缩也在这个文件（compress）。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Photos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DB_NAME = 'diet-tracker-photos';
  var STORE = 'photos';
  var MAX_SIDE = 1280; // 最长边压到这个像素数
  var QUALITY = 0.8; // JPEG 质量
  var MAX_BYTES = 300 * 1024; // 压完大约不超过这么大

  // 编号：p + 时间 + 随机，只用小写字母和数字（记录校验里也是这个规则）
  function newId() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function isBackend(b) {
    return !!b && typeof b.put === 'function' && typeof b.get === 'function' &&
      typeof b.del === 'function' && typeof b.keys === 'function';
  }

  function bridgeBackend(app) {
    return {
      put: function (id, dataUrl) {
        try {
          app.savePhoto(id, dataUrl);
        } catch (e) { /* 存不下就算了 */ }
        return Promise.resolve();
      },
      get: function (id) {
        var v = '';
        try { v = app.loadPhoto(id); } catch (e) { v = ''; }
        return Promise.resolve(v ? v : null);
      },
      del: function (id) {
        try { app.deletePhoto(id); } catch (e) { /* 本来就没有 */ }
        return Promise.resolve();
      },
      keys: function () {
        var arr = [];
        try { arr = JSON.parse(app.listPhotos() || '[]'); } catch (e) { arr = []; }
        return Promise.resolve(Array.isArray(arr) ? arr : []);
      },
    };
  }

  function idbBackend(idb) {
    function open() {
      return new Promise(function (resolve, reject) {
        var req = idb.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    }
    function run(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE, mode);
          var store = tx.objectStore(STORE);
          var req = fn(store);
          tx.oncomplete = function () { db.close(); resolve(req ? req.result : undefined); };
          tx.onerror = function () { db.close(); reject(tx.error); };
        });
      });
    }
    return {
      put: function (id, dataUrl) { return run('readwrite', function (s) { return s.put(dataUrl, id); }); },
      get: function (id) {
        return run('readonly', function (s) { return s.get(id); }).then(function (v) { return v === undefined ? null : v; });
      },
      del: function (id) { return run('readwrite', function (s) { return s.delete(id); }); },
      keys: function () { return run('readonly', function (s) { return s.getAllKeys(); }); },
    };
  }

  // 有完整的桥就用桥，否则有 IndexedDB 就用它，都没有返回 null
  function backendFor(app, idb) {
    var a = app || null;
    if (a && typeof a.savePhoto === 'function' && typeof a.loadPhoto === 'function' &&
        typeof a.deletePhoto === 'function' && typeof a.listPhotos === 'function') {
      return 'bridge';
    }
    if (idb && typeof idb.open === 'function') return 'indexeddb';
    return null;
  }

  function pickBackend(app, idb) {
    var kind = backendFor(app, idb);
    if (kind === 'bridge') return bridgeBackend(app);
    if (kind === 'indexeddb') return idbBackend(idb);
    return null;
  }

  function create(backend) {
    if (!isBackend(backend)) {
      return {
        available: false,
        save: function () { return Promise.resolve(null); },
        load: function () { return Promise.resolve(null); },
        remove: function () { return Promise.resolve(false); },
        list: function () { return Promise.resolve([]); },
      };
    }
    return {
      available: true,
      save: function (dataUrl) {
        var id = newId();
        return Promise.resolve(backend.put(id, dataUrl)).then(function () { return id; });
      },
      load: function (id) {
        if (typeof id !== 'string' || !id) return Promise.resolve(null);
        return Promise.resolve(backend.get(id)).then(function (v) { return v || null; }, function () { return null; });
      },
      remove: function (id) {
        if (typeof id !== 'string' || !id) return Promise.resolve(false);
        return Promise.resolve(backend.del(id)).then(function () { return true; }, function () { return false; });
      },
      list: function () {
        return Promise.resolve(backend.keys()).then(function (v) { return Array.isArray(v) ? v : []; }, function () { return []; });
      },
    };
  }

  // 挑了一张图片之后：缩小、转成 JPEG。只含浏览器里用的 API（Image、canvas）
  function compress(file, opts) {
    opts = opts || {};
    var maxSide = opts.maxSide || MAX_SIDE;
    var quality = opts.quality || QUALITY;
    var maxBytes = opts.maxBytes || MAX_BYTES;
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('没有选到图片')); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { reject(new Error('图片读不出来')); return; }
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
        // 太大就降一点质量，最多降两次
        var q = quality;
        var dataUrl = canvas.toDataURL('image/jpeg', q);
        for (var i = 0; i < 2 && Math.floor(dataUrl.length * 0.75) > maxBytes && q > 0.4; i++) {
          q = Math.max(0.4, q - 0.15);
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        resolve({ dataUrl: dataUrl, width: cw, height: ch });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('不是能打开的图片'));
      };
      img.src = url;
    });
  }

  return {
    newId: newId,
    create: create,
    backendFor: backendFor,
    pickBackend: pickBackend,
    bridgeBackend: bridgeBackend,
    idbBackend: idbBackend,
    compress: compress,
    MAX_SIDE: MAX_SIDE,
  };
});
