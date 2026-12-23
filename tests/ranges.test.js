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
    ...[...INDEX.matchAll(/候補の数<span class="v3-sub">(\d+)〜(\d+) 日が答えやすい</g)],
    ...[...INDEX.matchAll(/候補日の数は (\d+)〜(\d+) 日が目安/g)],
    ...[...GUIDE.matchAll(/目安は <strong>(\d+)〜(\d+) 日<\/strong>/g)],
  ].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(found.length, 3, '画面 2・使い方 1');
  for (const r of found) {
    assert.deepEqual(r, found[0]);
    assert.ok(r[0] >= K.COUNT.min && r[1] <= K.COUNT.max, '目安は入れられる範囲の中');
  }
});

test('開いた時の既定（Q-440）: 候補の数と期間は芯の DEFAULT から。main.js に直書きの 6・27 が無い', () => {
  assert.equal((MAIN.match(/K\.DEFAULT\.count/g) || []).length, 2, '既定と、読み込んだ値が数でないとき');
  assert.equal((MAIN.match(/Calc\.addDays\((start|d\.start), K\.DEFAULT\.span\)/g) || []).length, 2, '既定と、終わりの日が無いとき');
  assert.doesNotMatch(MAIN, /count:\s*\d|\|\|\s*\d+\)\)|addDays\((start|d\.start), \d+\)/);
  assert.ok(K.DEFAULT.count >= K.COUNT.min && K.DEFAULT.count <= K.COUNT.max);
  assert.ok(K.DEFAULT.span < K.MAX_DAYS);
});

test('例「4 週間で 6 候補なら、同じ週は 2 日まで」: 画面と使い方の 2 か所が、芯の既定と、分散させたときの結果に合う', () => {
  const C = require('../calc.js');
  const found = [INDEX, GUIDE].map((t) => t.match(/（例：(\d+) 週間で (\d+) 候補なら、同じ週は (\d+) 日まで）/));
  found.forEach((m) => assert.ok(m, '例の文が無い'));
  for (const m of found) {
    const [weeks, count, perWeek] = m.slice(1).map(Number);
    assert.equal(weeks * 7, K.DEFAULT.span + 1, '既定の期間（始まりの日をふくめて）');
    assert.equal(count, K.DEFAULT.count, '既定の候補の数');
    // 月曜から既定の期間の平日（祝日なし）を分散させて選ぶと、同じ週は perWeek 日まで
    const days = C.eligibleDays({ start: '2026-10-05', end: C.addDays('2026-10-05', K.DEFAULT.span), weekdays: [false, true, true, true, true, true, false], holidays: {}, skipHolidays: true, ng: [] });
    assert.equal(C.maxPerWeek(C.pick(days, count, 'spread')), perWeek);
  }
});
