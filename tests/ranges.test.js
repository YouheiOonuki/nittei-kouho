'use strict';
// 入力の範囲の数を、HTML の属性・JS・文で突き合わせる（Q-421。web-metronome の Q-366 と同じ型）
// 芯は constants.js の COUNT・MAX_DAYS。HTML の min・max は JS が無くても効く値なので直書きのまま持ち、ここで芯と結ぶ
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../constants.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const INDEX = read('index.html');
const GUIDE = read('guide.html');
const MAIN = read('main.js');

function inputTag(id) {
  const tag = INDEX.match(new RegExp(`<input[^>]*\\bid="${id}"[^>]*>`));
  assert.ok(tag, `index.html に #${id} が無い`);
  return (name) => Number((tag[0].match(new RegExp(`\\b${name}="(\\d+)"`)) || [])[1]);
}

test('HTML の min・max: 候補の数は芯の COUNT.min〜COUNT.max', () => {
  const attr = inputTag('count');
  assert.deepEqual([attr('min'), attr('max')], [K.COUNT.min, K.COUNT.max]);
});

test('main.js は候補の数と期間の上限を芯から取る（直書きの数が無い）', () => {
  assert.match(MAIN, /Math\.max\(K\.COUNT\.min, Math\.min\(K\.COUNT\.max,/, '読み込んだ値の丸め');
  assert.match(MAIN, /n >= K\.COUNT\.min && n <= K\.COUNT\.max/, '入力の受け付け');
  assert.match(MAIN, />= K\.MAX_DAYS\)/, '期間の上限');
  assert.doesNotMatch(MAIN, /MAX_DAYS\s*=/, 'main.js に期間の上限を別に持たない');
});

test('会の名前の字数: 1 段目と 2 段目の欄の maxlength が同じ', () => {
  const a = inputTag('title')('maxlength'), b = inputTag('title2')('maxlength');
  assert.ok(a > 0, '#title に maxlength が無い');
  assert.equal(b, a);
});

test('候補の数の目安「5〜8 日」: 画面のラベル・画面の紹介文・使い方の 3 か所で同じ', () => {
  const found = [
    ...[...INDEX.matchAll(/候補の数（(\d+)〜(\d+) 日が答えやすい）/g)],
    ...[...INDEX.matchAll(/候補日の数は (\d+)〜(\d+) 日が目安/g)],
    ...[...GUIDE.matchAll(/目安は <strong>(\d+)〜(\d+) 日<\/strong>/g)],
  ].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(found.length, 3, '画面 2・使い方 1');
  for (const r of found) {
    assert.deepEqual(r, found[0]);
    assert.ok(r[0] >= K.COUNT.min && r[1] <= K.COUNT.max, '目安は入れられる範囲の中');
  }
});
