'use strict';
// 离线缓存（sw.js）的测试：在 Node 里用假的浏览器环境把它跑起来。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ORIGIN = 'https://example.com';
const CACHE = 'diet-tracker-v1';
const SW_CODE = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const FILES = [
  './', './index.html', './css/style.css', './js/core.js', './js/foods.js', './js/dishes.js', './js/chains.js', './js/store.js',
  './js/chart.js', './js/bridge.js', './js/lookup.js', './js/photos.js', './js/app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png',
];
const abs = (p) => new URL(p, ORIGIN).href;

function samePath(a, b) {
  const ua = new URL(a), ub = new URL(b);
  return ua.origin === ub.origin && ua.pathname === ub.pathname;
}

class FakeRequest {
  constructor(input, init) {
    this.url = abs(typeof input === 'string' ? input : input.url);
    this.method = (init && init.method) || 'GET';
    this.mode = (init && init.mode) || 'cors';
  }
}

function boot(opts) {
  opts = opts || {};
  const server = new Map();
  for (const f of FILES) server.set(new URL(f, ORIGIN).pathname, 'v1:' + f);
  const stores = new Map();
  const log = { fetched: [], handled: [], skipWaiting: false, claimed: false };

  async function fetch(req) {
    const url = new URL(typeof req === 'string' ? abs(req) : req.url);
    log.fetched.push(url.pathname + url.search);
    if (opts.offline) throw new TypeError('Failed to fetch');
    if (!server.has(url.pathname)) return new Response('not found', { status: 404 });
    return new Response(server.get(url.pathname), { status: 200 });
  }

  function makeCache() {
    const map = new Map();
    return {
      map,
      async put(req, res) { map.set(new URL(req.url).href, res.clone()); },
      async add(req) {
        const res = await fetch(req);
        if (!res.ok) throw new Error('add failed: ' + req.url);
        await this.put(req, res);
      },
      async match(req, o) {
        const url = typeof req === 'string' ? abs(req) : req.url;
        for (const [key, res] of map) {
          const hit = o && o.ignoreSearch ? samePath(key, url) : key === url;
          if (hit) return res.clone();
        }
        return undefined;
      },
      async keys() { return [...map.keys()].map((u) => new FakeRequest(u)); },
    };
  }
  const get = (name) => {
    if (!stores.has(name)) stores.set(name, makeCache());
    return stores.get(name);
  };
  const caches = {
    open: async (name) => get(name),
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req, o) => {
      for (const c of stores.values()) {
        const hit = await c.match(req, o);
        if (hit) return hit;
      }
      return undefined;
    },
  };

  const handlers = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: async () => { log.skipWaiting = true; },
    clients: { claim: async () => { log.claimed = true; } },
  };
  vm.runInNewContext(SW_CODE, { self, caches, fetch, Request: FakeRequest, Response, URL, console, setTimeout });

  const tick = () => new Promise((r) => setTimeout(r, 0));

  async function fire(type, request) {
    const waits = [];
    const event = {
      waitUntil: (p) => waits.push(p),
      respondWith: (p) => { event.response = p; },
    };
    if (request) event.request = request;
    handlers[type](event);
    await Promise.all(waits);
    if (event.response) {
      event.result = await event.response;
      await tick(); // 等后台更新写完缓存
      await tick();
    }
    return event;
  }

  return {
    server, stores, caches, log, fire, get,
    deploy: () => { for (const k of server.keys()) server.set(k, server.get(k).replace('v1:', 'v2:')); },
    cached: async (p) => { const r = await get(CACHE).match(new FakeRequest(p)); return r ? r.text() : null; },
    text: async (res) => (res && typeof res.text === 'function' ? res.text() : res),
  };
}

const nav = (p) => new FakeRequest(p, { mode: 'navigate' });
const get = (p) => new FakeRequest(p);

test('安装：所有文件都进缓存，并立即接管', async () => {
  const e = boot();
  await e.fire('install');
  const keys = (await e.get(CACHE).keys()).map((r) => new URL(r.url).pathname).sort();
  assert.deepEqual(keys, FILES.map((f) => new URL(f, ORIGIN).pathname).sort());
  assert.equal(e.log.skipWaiting, true);
});

test('安装：个别文件缺失时其余仍能缓存', async () => {
  const e = boot();
  e.server.delete('/icons/icon-512.png');
  await e.fire('install');
  const keys = (await e.get(CACHE).keys()).map((r) => new URL(r.url).pathname);
  assert.ok(!keys.includes('/icons/icon-512.png'));
  assert.ok(keys.includes('/js/app.js'));
  assert.ok(keys.includes('/index.html'));
});

test('启用：删掉旧版本缓存并接管页面', async () => {
  const e = boot();
  await e.fire('install'); // 安装在前：当前版本的缓存先建好
  await e.caches.open('diet-tracker-v0');
  await e.fire('activate');
  assert.deepEqual(await e.caches.keys(), [CACHE]);
  assert.equal(e.log.claimed, true);
});

test('页面：先给缓存里的，同时后台更新；再打开一次就是新版', async () => {
  const e = boot();
  await e.fire('install');
  e.deploy();
  e.log.fetched.length = 0;

  const first = await e.fire('fetch', nav('/index.html'));
  assert.equal(await e.text(first.result), 'v1:./index.html', '第一次打开应拿到缓存里的旧版');
  assert.equal(await e.cached('/index.html'), 'v2:./index.html', '后台应已把新版写进缓存');

  const second = await e.fire('fetch', nav('/index.html'));
  assert.equal(await e.text(second.result), 'v2:./index.html', '第二次打开应是新版');
  // 每次打开都会在后台再查一次有没有新版，但页面不等它
  assert.deepEqual(e.log.fetched, ['/index.html', '/index.html']);
});

test('脚本：同样先给缓存再后台更新', async () => {
  const e = boot();
  await e.fire('install');
  e.deploy();
  const first = await e.fire('fetch', get('/js/core.js'));
  assert.equal(await e.text(first.result), 'v1:./js/core.js');
  const second = await e.fire('fetch', get('/js/core.js'));
  assert.equal(await e.text(second.result), 'v2:./js/core.js');
});

test('带参数的网址：不会拿到别的网址留下的旧副本', async () => {
  const e = boot();
  await e.fire('install'); // 缓存里有 /index.html 的 v1
  e.deploy();

  const r = await e.fire('fetch', nav('/index.html?v=1'));
  assert.equal(await e.text(r.result), 'v2:./index.html', '应从服务器取新版，而不是 /index.html 的旧缓存');
  assert.equal(await e.cached('/index.html?v=1'), 'v2:./index.html', '这份带参数的网址应有自己的缓存');
  assert.equal(await e.cached('/index.html'), 'v1:./index.html', '不带参数的那份没被访问过，仍是旧版');

  const again = await e.fire('fetch', nav('/index.html?v=1'));
  assert.equal(await e.text(again.result), 'v2:./index.html');
});

test('带参数的网址：断网时退回缓存里的首页', async () => {
  const e = boot();
  await e.fire('install');
  const online = await e.fire('fetch', nav('/index.html?v=1'));
  assert.equal(await e.text(online.result), 'v1:./index.html');

  e.server.clear();
  const offline = boot({ offline: true });
  await offline.get(CACHE).put(new FakeRequest('/index.html'), new Response('v1:./index.html'));
  const r = await offline.fire('fetch', nav('/index.html?v=9'));
  assert.equal(await e.text(r.result), 'v1:./index.html');
});

test('断网：已缓存的页面和脚本照常返回', async () => {
  const e = boot();
  await e.fire('install');
  e.server.clear();
  e.log.fetched.length = 0;

  const page = await e.fire('fetch', nav('/index.html'));
  assert.equal(await e.text(page.result), 'v1:./index.html');
  const script = await e.fire('fetch', get('/js/app.js'));
  assert.equal(await e.text(script.result), 'v1:./js/app.js');
  assert.equal(await e.text((await e.fire('fetch', nav('/'))).result), 'v1:./');
});

test('图标：命中缓存立即返回，同时后台更新', async () => {
  const e = boot();
  await e.fire('install');
  e.deploy(); // 服务器上已是新版，缓存里还是旧版

  const hit = await e.fire('fetch', get('/icons/icon-192.png'));
  assert.equal(await e.text(hit.result), 'v1:./icons/icon-192.png', '应立即拿到缓存里的版本');
  assert.equal(await e.cached('/icons/icon-192.png'), 'v2:./icons/icon-192.png', '后台应已更新');

  const again = await e.fire('fetch', get('/icons/icon-192.png'));
  assert.equal(await e.text(again.result), 'v2:./icons/icon-192.png');
});

test('图标：断网且没有缓存时返回 504，不抛错', async () => {
  const e = boot({ offline: true });
  const r = await e.fire('fetch', get('/icons/icon-192.png'));
  assert.equal(r.result.status, 504);
});

test('不处理：非 GET 请求、别的网站、没缓存又断网的图标', async () => {
  const e = boot();
  await e.fire('install');

  const post = await e.fire('fetch', new FakeRequest('/index.html', { method: 'POST', mode: 'navigate' }));
  assert.equal(post.response, undefined, 'POST 不应被接管');

  const cross = await e.fire('fetch', new FakeRequest('https://cdn.example.net/lib.js'));
  assert.equal(cross.response, undefined, '别的网站不应被接管');

  const other = await e.fire('fetch', new FakeRequest('/api/thing'));
  assert.equal(other.response, undefined, '同站但不是页面、脚本、图标的请求不应被接管');
});

test('没有任何缓存又断网：页面交给浏览器报错，不抛异常', async () => {
  const e = boot({ offline: true });
  const r = await e.fire('fetch', nav('/index.html'));
  assert.equal(r.result, undefined);
});
