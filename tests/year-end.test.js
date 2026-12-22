// 年末年始（12/29〜1/3）を既定で外す（yorozu-plans QUEUE Q-2271）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js');
const K = require('../constants.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const MAIN = read('main.js');
const WEEKDAYS = [false, true, true, true, true, true, false];
const ALL = Array(7).fill(true);
const days = (start, end, over) => C.eligibleDays(Object.assign({ start, end, weekdays: WEEKDAYS, holidays: K.HOLIDAYS, skipHolidays: true, yearEnd: K.YEAR_END, ng: [] }, over));

test('12/28〜1/24: 外すと 15 日、戻すと 18 日。差は 12/29・12/30・12/31', () => {
  const off = days('2026-12-28', '2027-01-24');
  const on = days('2026-12-28', '2027-01-24', { yearEnd: null });
  assert.equal(off.length, 15);
  assert.equal(on.length, 18);
  assert.deepEqual(on.filter((d) => !off.includes(d)), ['2026-12-29', '2026-12-30', '2026-12-31']);
});

test('境目: 12/28 と 1/4 は残り、12/29〜1/3 の 6 日だけが外れる（祝日を外さない時も）', () => {
  assert.deepEqual(days('2026-12-27', '2027-01-05', { weekdays: ALL, skipHolidays: false }), ['2026-12-27', '2026-12-28', '2027-01-04', '2027-01-05']);
});

test('年末年始を外さなくても、元日は祝日として外れる', () => {
  assert.deepEqual(days('2026-12-31', '2027-01-02', { weekdays: ALL, yearEnd: null }), ['2026-12-31', '2027-01-02']);
});

test('12/29〜1/3 だけの期間は、選べる日が 0', () => {
  const d = days('2026-12-29', '2027-01-03', { weekdays: ALL });
  assert.deepEqual(d, []);
  assert.deepEqual(C.pick(d, 6, 'spread'), []);
});

test('2 回の年末年始をまたぐ期間でも、年ごとに外れる。ほかの月日は変わらない', () => {
  const span = ['2025-12-25', '2026-12-31'];
  const gone = C.range(...span).filter((d) => C.isYearEnd(d, K.YEAR_END));
  assert.deepEqual(gone, ['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-12-29', '2026-12-30', '2026-12-31']);
});

// main.js の defaults・normalize をそのまま切り出して動かす（テストに DOM は無い）
function loadNormalize() {
  const m = MAIN.match(/\n  function today\(\) \{[\s\S]*?\n  function normalize\(s\) \{[\s\S]*?\n  \}\n/);
  assert.ok(m, 'main.js に today〜normalize が無い');
  return new Function('Calc', 'K', m[0] + '\nreturn normalize;')(C, K);
}

test('保存・リンク: 何も無ければ外す。選びが無い頃の物は「外さない」と読み、在る物はそのまま', () => {
  const normalize = loadNormalize();
  assert.equal(normalize(null).skipYearEnd, true);
  const old = { start: '2026-12-28', end: '2027-01-24', count: 6, skipHolidays: true };
  assert.equal(normalize(old).skipYearEnd, false);
  assert.equal(normalize(Object.assign({ skipYearEnd: true }, old)).skipYearEnd, true);
  assert.equal(normalize(Object.assign({ skipYearEnd: false }, old)).skipYearEnd, false);
});

test('画面と使い方の「12/29〜1/3」は、芯の YEAR_END と同じ', () => {
  const md = (s) => s.split('-').map(Number).join('/');
  const want = `年末年始（${md(K.YEAR_END.from)}〜${md(K.YEAR_END.to)}）`;
  for (const p of ['index.html', 'guide.html']) {
    const found = read(p).match(/年末年始（[^）]*）/g) || [];
    assert.ok(found.length > 0, `${p} に年末年始の日が無い`);
    for (const f of found) assert.equal(f, want, p);
  }
});
