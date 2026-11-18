// 「リンクだけの行」を 44px にする規則（style.css の :where(.link-row) > a:only-child）の当たり方（yorozu-plans QUEUE Q-582。seido-keisan の Q-560 と同じ形）
// section.card の直下の p には、使い方へのリンクだけの行と、文中にリンクを持つ行の両方が在るので、p を裸で名指しせず class link-row で名指しする。
// (1) link-row の付いた行は a 1 つだけで、その外に字を持たない（文中のリンクに 44px の箱が当たらない）
// (2) style.css の規則は .link-row を名指しし、裸の :where(p, li) > a:only-child を持たない
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

// 要素の木（tag・class・子）。script・style・コメントの中身は読まない
function parse(src) {
  src = src.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const top = { tag: '#root', cls: [], kids: [], parent: null };
  let cur = top;
  const re = /<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[3] !== undefined) { cur.kids.push(m[3]); continue; }
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') {
      let c = cur;
      while (c !== top && c.tag !== tag) c = c.parent;
      if (c !== top) cur = c.parent;
      continue;
    }
    const cm = m[2].match(/\bclass="([^"]*)"/);
    const n = { tag, cls: cm ? cm[1].split(/\s+/).filter(Boolean) : [], kids: [], parent: cur };
    cur.kids.push(n);
    if (!VOID.has(tag) && !m[2].endsWith('/')) cur = n;
  }
  return top;
}
const isEl = k => typeof k === 'object';
const outsideText = n => n.kids.filter(k => !isEl(k)).join('').trim();
const htmls = fs.readdirSync(root).filter(f => f.endsWith('.html'));

test('link-row の付いた行は、a 1 つだけで、その外に字を持たない', () => {
  const bad = [];
  let n = 0;
  for (const f of htmls) {
    (function walk(x) {
      for (const k of x.kids) {
        if (!isEl(k)) continue;
        if (k.cls.includes('link-row')) {
          n++;
          const els = k.kids.filter(isEl);
          if (els.length !== 1 || els[0].tag !== 'a' || outsideText(k)) bad.push(f + ': ' + k.tag + ' ' + outsideText(k).slice(0, 30));
        }
        walk(k);
      }
    })(parse(fs.readFileSync(path.join(root, f), 'utf8')));
  }
  assert.ok(n > 0, 'link-row の行が 1 つも無い');
  assert.deepEqual(bad, []);
});

test('section.card の直下の「リンクだけの p」には link-row が付いている', () => {
  const left = [];
  for (const f of htmls) {
    (function walk(x) {
      for (const k of x.kids) {
        if (!isEl(k)) continue;
        if (k.tag === 'p' && k.parent.tag === 'section' && k.parent.cls.includes('card')) {
          const els = k.kids.filter(isEl);
          if (els.length === 1 && els[0].tag === 'a' && !outsideText(k) && !k.cls.includes('link-row')) left.push(f);
        }
        walk(k);
      }
    })(parse(fs.readFileSync(path.join(root, f), 'utf8')));
  }
  assert.deepEqual(left, []);
});

test('style.css の規則は .link-row を名指しし、裸の :where(p, li) > a:only-child を持たない', () => {
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  assert.ok(css.includes(':where(.link-row) > a:only-child'));
  assert.ok(!/:where\(p, li\)\s*>\s*a:only-child/.test(css));
});
