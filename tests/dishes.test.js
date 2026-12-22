'use strict';
// 按菜名推算（规则智能体）：菜名 → 常见食材 + 一份的常见克数 → 用食物库的数值加总。
const test = require('node:test');
const assert = require('node:assert/strict');
const Dishes = require('../js/dishes.js');
const Foods = require('../js/foods.js');

const names = (r) => r.parts.map((p) => p.name);
const part = (r, name) => r.parts.find((p) => p.name === name);

test('按食材推算：沙县鸡腿饭 → 米饭 + 鸡腿肉 + 油', () => {
  const r = Dishes.estimate('沙县鸡腿饭');
  assert.ok(r, '应能推算');
  assert.ok(names(r).includes('米饭'));
  assert.ok(names(r).includes('鸡腿肉'));
  assert.ok(names(r).includes('食用油'));
  assert.equal(part(r, '米饭').grams, 250);
  assert.equal(part(r, '鸡腿肉').grams, 150);
  assert.equal(part(r, '食用油').grams, 8);
  assert.equal(r.grams, 408);
  const want = 116 * 2.5 + 181 * 1.5 + 899 * 0.08;
  assert.ok(Math.abs(r.kcal - want) < 0.2, '热量应等于各食材加总：' + r.kcal + ' vs ' + want);
  assert.ok(r.kcal > 500 && r.kcal < 800);
});

test('按食材推算：常见菜的拆法', () => {
  const a = Dishes.estimate('番茄炒蛋');
  assert.deepEqual([part(a, '番茄').grams, part(a, '鸡蛋').grams, part(a, '食用油').grams], [150, 100, 10]);

  const b = Dishes.estimate('青椒肉丝');
  assert.ok(names(b).includes('青椒'));
  assert.ok(names(b).includes('猪瘦肉'));
  assert.ok(names(b).includes('食用油'));

  const c = Dishes.estimate('红烧肉');
  assert.ok(names(c).includes('猪五花'));
  assert.ok(names(c).includes('酱油'));

  const d = Dishes.estimate('牛肉面');
  assert.ok(names(d).includes('面条'));
  assert.ok(names(d).includes('牛肉'));
  assert.equal(part(d, '面条').grams, 250);

  const e = Dishes.estimate('蛋炒饭');
  assert.ok(names(e).includes('米饭'));
  assert.ok(names(e).includes('鸡蛋'));

  const f = Dishes.estimate('炸鸡腿');
  assert.ok(names(f).includes('炸鸡腿'));
  assert.equal(part(f, '食用油').grams, 25, '炸的油多');
});

test('按食材推算：鱼香肉丝里没有鱼', () => {
  const r = Dishes.estimate('鱼香肉丝');
  assert.ok(r);
  assert.ok(!names(r).includes('草鱼'), '鱼香不是鱼：' + names(r).join('、'));
  assert.ok(names(r).includes('猪瘦肉'));
});

test('按食材推算：改名、加字、换小写都不影响', () => {
  const a = Dishes.estimate('沙县鸡腿饭');
  const b = Dishes.estimate(' 正宗 沙县鸡腿饭 ');
  const c = Dishes.estimate('沙县鸡腿饭（大份）');
  assert.equal(b.kcal, a.kcal);
  assert.equal(c.kcal, a.kcal);
});

test('按食材推算：改克数按比例缩放', () => {
  const a = Dishes.estimate('沙县鸡腿饭');
  const b = Dishes.estimate('沙县鸡腿饭', 816);
  assert.equal(b.grams, 816);
  assert.ok(Math.abs(b.kcal - a.kcal * 2) < 0.5);
  assert.equal(part(b, '米饭').grams, 500);
  assert.equal(part(b, '鸡腿肉').grams, 300);
});

test('按食材推算：认不出的名字、坏份量返回 null（交给食物交换份兜底）', () => {
  assert.equal(Dishes.estimate('苹果'), null);
  assert.equal(Dishes.estimate('神秘料理'), null);
  assert.equal(Dishes.estimate(''), null);
  assert.equal(Dishes.estimate(null), null);
  assert.equal(Dishes.estimate('沙县鸡腿饭', 0), null);
  assert.equal(Dishes.estimate('沙县鸡腿饭', 6000), null);
  assert.equal(Dishes.estimate('沙县鸡腿饭', 'abc'), null);
});

test('按食材推算：规则里用到的食物都在食物库里', () => {
  for (const id of Dishes.usedFoodIds()) {
    assert.ok(Foods.BUILTIN.some((f) => f.id === id), '食物库里没有 ' + id);
  }
});
