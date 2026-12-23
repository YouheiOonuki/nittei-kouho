'use strict';
// 出力を作る画面の形（yorozu-plans Q-2570・D2191）: 面（1 行と主のボタン 1 つ）→ 主な入力 → 見本 → 折りたたみの設定
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const url = require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

test('面 → 主な入力 → 見本 → 折りたたみの設定 → そのほかの順。主のボタンは 1 つで面の中。h1 と JSON-LD の name が同じ', () => {
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set"', 'id="start"', 'id="end"', 'id="count"', 'class="v3-sample"', 'id="output"', 'class="v3-fold"', 'id="opt-days"', 'class="v3-rest"'].map((s) => html.indexOf(s));
  assert.ok(at[0] > 0);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.equal(html.split('btn-primary').length - 1, 1);
  assert.equal(html.match(/<h1>([^<]+)<\/h1>/)[1], html.match(/"name": "([^"]+)"/)[1]);
  assert.ok(html.indexOf('./skin-v3.css') > html.indexOf('./style.css'));
  assert.doesNotMatch(html, /app-header|app-main|app-footer/);
});
test('面の字: 候補の数・期間・曜日・時間帯', () => {
  const w = (s) => [...'日月火水木金土'].map((c) => s.includes(c));
  assert.equal(C.madeText(6), '候補日 6日の文面');
  const s = { start: '2026-12-28', end: '2027-01-24', weekdays: w('月火水木金'), time: { kind: 'night' } };
  assert.equal(C.madeBy(s), '12/28〜1/24 の平日・19:00〜');
  assert.equal(C.madeBy({ ...s, weekdays: w('土日'), time: { kind: 'none' } }), '12/28〜1/24 の土日');
  assert.equal(C.madeBy({ ...s, weekdays: w('日水月'), time: { kind: 'custom', from: '18:30', to: '20:00' } }), '12/28〜1/24 の月水日・18:30〜20:00');
  assert.equal(C.weekdaysName(w('日月火水木金土')), '毎日');
});

let hasPw = true;
try { require.resolve('playwright'); } catch (e) { hasPw = false; }
// 本物の画面: NODE_PATH=<playwright を入れた node_modules> node --test tests/v3-make.test.js
test('触っている所が動かない（ブラウザの位置の直しを切って見る）。面の数と文面の候補の数が同じ', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 664], [390, 844], [800, 900], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.clock.setFixedTime(new Date('2026-12-24T03:00:00Z'));
      await p.goto(url);
      await p.addStyleTag({ content: '* { overflow-anchor: none !important }' });
      const top = (s) => p.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, s);
      const same = async (name) => {
        const [made, out] = await p.evaluate(() => [document.getElementById('made').textContent, document.getElementById('output').value]);
        const n = (out.match(/^・?\d+\/\d+（/gm) || []).length;
        assert.equal(made, n ? C.madeText(n) : made, name);
        assert.equal(await p.locator('#copy').isDisabled(), !n, name);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width} ${name}: 横にはみ出さない`);
      };
      const still = async (see, act, name) => {
        await p.locator(see).scrollIntoViewIfNeeded();
        await p.waitForTimeout(50);
        const y = await top(see);
        await act();
        await p.waitForTimeout(100);
        assert.ok(Math.abs(await top(see) - y) <= 1, `${width}x${height} ${name}: ${y} → ${await top(see)}`);
        await same(name);
      };
      const set = (s, v, ev) => p.evaluate(([q, t, e]) => { const x = document.querySelector(q); x.value = t; x.dispatchEvent(new Event(e, { bubbles: true })); }, [s, v, ev]);
      const open = (id) => p.evaluate((i) => { document.getElementById(i).open = true; }, id);
      await same('開いた時');
      await still('#count', () => set('#count', '12', 'input'), '候補を 12 に');
      await still('#end', () => set('#end', '2026-12-01', 'change'), '終わりが始まりより前');
      assert.equal(await p.textContent('#made'), '期間の終わりが始まりより前になっています。');
      await still('#end', () => set('#end', '2027-01-24', 'change'), '終わりを戻す');
      for (const id of ['opt-days', 'opt-time', 'opt-cal', 'opt-format', 'opt-two']) await open(id);
      await still('#weekdays .dow:nth-child(5) input', () => p.click('#weekdays .dow:nth-child(5) input'), '金曜を外す');
      await still('#time-kind', () => p.selectOption('#time-kind', 'none'), '時間帯を書かない');
      await still('#kind', () => p.selectOption('#kind', 'line'), 'LINE の短い版');
      await still('#kind', () => p.selectOption('#kind', 'forms'), 'Forms の選択肢');
      await still('#calendar', () => p.click('#calendar .is-pick'), 'カレンダーで NG');
      await still('#two-stage', () => p.click('#two-stage'), '2 段階');
      await p.close();
    }
  } finally { await b.close(); }
});
