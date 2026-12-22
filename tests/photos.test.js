'use strict';
// 照片存取：真机的后端（App 桥）和网页的后端（IndexedDB）都按同一套接口给上层用。
// 这里用内存里的假后端测上层逻辑；桥后端用假的 DietApp 对象测。
const test = require('node:test');
const assert = require('node:assert/strict');
const Photos = require('../js/photos.js');

function fakeBackend() {
  const m = new Map();
  return {
    map: m,
    put: async (id, dataUrl) => { m.set(id, dataUrl); },
    get: async (id) => (m.has(id) ? m.get(id) : null),
    del: async (id) => { m.delete(id); },
    keys: async () => [...m.keys()],
  };
}

test('照片：保存后能读回，删除后读不到', async () => {
  const P = Photos.create(fakeBackend());
  const id = await P.save('data:image/jpeg;base64,AAAA');
  assert.match(id, /^p[a-z0-9]+$/);
  assert.equal(await P.load(id), 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(await P.list(), [id]);
  assert.equal(await P.remove(id), true);
  assert.equal(await P.load(id), null);
  assert.deepEqual(await P.list(), []);
  const id2 = await P.save('data:image/jpeg;base64,BBBB');
  const id3 = await P.save('data:image/jpeg;base64,CCCC');
  assert.notEqual(id2, id3);
  assert.equal((await P.list()).length, 2);
});

test('照片：编号只含小写字母和数字，长度不超过 40（记录校验也认这个格式）', () => {
  for (let i = 0; i < 50; i++) {
    const id = Photos.newId();
    assert.match(id, /^[a-z0-9]{1,40}$/);
  }
});

test('照片：App 的桥后端', async () => {
  const calls = [];
  const app = {
    savePhoto: (id, dataUrl) => { calls.push(['save', id, dataUrl]); return true; },
    loadPhoto: (id) => (id === 'p1' ? 'data:x' : ''),
    deletePhoto: (id) => { calls.push(['del', id]); return true; },
    listPhotos: () => JSON.stringify(['p1', 'p2']),
  };
  const b = Photos.bridgeBackend(app);
  await b.put('p1', 'data:x');
  assert.deepEqual(calls[0], ['save', 'p1', 'data:x']);
  assert.equal(await b.get('p1'), 'data:x');
  assert.equal(await b.get('missing'), null, '空串当作没有');
  await b.del('p1');
  assert.deepEqual(calls[1], ['del', 'p1']);
  assert.deepEqual(await b.keys(), ['p1', 'p2']);
});

test('照片：有完整的桥用桥，否则用网页存储，都没有就没有', () => {
  const app = {
    savePhoto() {}, loadPhoto() {}, deletePhoto() {}, listPhotos() { return '[]'; },
  };
  assert.equal(Photos.backendFor(app, null), 'bridge');
  assert.equal(Photos.backendFor(null, { open() {} }), 'indexeddb');
  assert.equal(Photos.backendFor(null, null), null);
  assert.equal(Photos.backendFor({ savePhoto() {} }, null), null, '桥不完整就不用');
});
