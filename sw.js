/* 离线缓存：第一次打开后，断网也能用。
   页面和脚本用「先给缓存里的，同时在后台更新」；图标用「先给缓存里的」。
   数据存在 localStorage 里，和这里无关，不受缓存影响。

   只接管两类请求：安装时列出的那些文件，以及网址带查询参数的首页
   （比如分享链接带 ?from=xxx）。别的同站请求一律不碰，交给浏览器。 */
'use strict';

var CACHE = 'diet-tracker-v1';

var FILES = [
  './',
  './index.html',
  './css/style.css',
  './js/core.js',
  './js/foods.js',
  './js/dishes.js',
  './js/chains.js',
  './js/store.js',
  './js/chart.js',
  './js/bridge.js',
  './js/lookup.js',
  './js/photos.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

var INDEX = './index.html';
var SAME_PATH = { ignoreSearch: true };

// 安装时列出的文件（不带参数）：按路径认
function isListed(pathname) {
  for (var i = 0; i < FILES.length; i++) {
    if (new URL(FILES[i], self.location.origin).pathname === pathname) return true;
  }
  return false;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // 逐个添加：个别文件缺失时其余仍能缓存
      return Promise.all(FILES.map(function (f) {
        return cache.add(new Request(f, { cache: 'reload' })).catch(function () { return null; });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  var listed = isListed(url.pathname);
  // 带参数的首页：只认 index.html（和根路径）这两个地址
  var entry = !listed && url.search && new URL(INDEX, self.location.origin).pathname === url.pathname;
  if (!listed && !entry) return;

  var isDocument = req.mode === 'navigate' || /\.(html)$/.test(url.pathname);

  if (isDocument || entry) {
    // 页面：按完整网址存取。带参数的那份只给带参数的网址用，
    // 不然它会一直读到不带参数那份留下的旧副本。
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) {
          // 后台更新这份网址自己的缓存，下次打开就是新的
          fetch(req).then(function (res) {
            if (res && res.ok) {
              var copy = res.clone();
              caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
            }
          }).catch(function () { /* 断网：保持缓存里的 */ });
          return cached;
        }
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        }).catch(function () {
          // 断网时退回缓存里的首页；连缓存都没有就让浏览器自己报错
          return caches.match(INDEX);
        });
      })
    );
    return;
  }

  // 脚本、样式、清单、图标：缓存优先，后台更新
  event.respondWith(
    caches.match(req, SAME_PATH).then(function (cached) {
      var fresh = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return cached || new Response('', { status: 504, statusText: 'Offline' });
      });
      return cached || fresh;
    })
  );
});
