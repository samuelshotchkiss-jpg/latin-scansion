// Tests for matchprogress.js (the row-matching games' progress). Plain node: node --test tests/matchprogress.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const MP = require('../matchprogress.js');

test('a row moves up a box when right, back to box 1 when missed', () => {
  let r = MP.judge(undefined, true, '2026-12-01');
  assert.strictEqual(r.box, 2);
  r = MP.judge(r, true, '2026-12-02');
  r = MP.judge(r, true, '2026-12-03');
  r = MP.judge(r, true, '2026-12-04');
  assert.strictEqual(r.box, 5);
  r = MP.judge(r, true, '2026-12-05');
  assert.strictEqual(r.box, 5, 'box 5 is the top');
  r = MP.judge(r, false, '2026-12-06');
  assert.deepStrictEqual([r.box, r.seen, r.right, r.last], [1, 6, 5, 2026 + '-12-06']);
  assert.strictEqual(MP.judge(undefined, false, '2026-12-01').box, 1);
});

test('need: missed > never seen > due > known and not due', () => {
  const t = '2026-12-10';
  const missed = MP.need({ box: 1, last: t }, t);
  const fresh = MP.need(undefined, t);
  const due = MP.need({ box: 3, last: '2026-12-08' }, t);
  const notDue = MP.need({ box: 5, last: '2026-12-09' }, t);
  assert.ok(missed > fresh && fresh > notDue && due > notDue);
  assert.ok(notDue > 0, 'a known row still comes up now and then');
});

test('pick deals the rows a student needs, and never two that may not share a board', () => {
  const pool = 'abcdefghij'.split('').map((key) => ({ key }));
  const items = {};
  for (const k of 'abcdefgh') items[k] = { box: 5, last: '2026-12-09' };    // known, not due
  let seq = 0;
  const rand = () => ((seq = (seq * 9301 + 49297) % 233280) / 233280);
  let ij = 0;
  for (let n = 0; n < 200; n++) {
    const got = MP.pick(pool, 2, items, '2026-12-10', null, rand).map((w) => w.key);
    assert.strictEqual(new Set(got).size, 2);
    if (got.includes('i') && got.includes('j')) ij++;
  }
  assert.ok(ij > 100, `the two unseen rows came together ${ij} times of 200`);
  const apart = (a, b) => !(a.key === 'a' && b.key === 'b') && !(a.key === 'b' && b.key === 'a');
  for (let n = 0; n < 300; n++) {
    const got = MP.pick(pool, 10, {}, '2026-12-10', apart, rand).map((w) => w.key);
    assert.ok(!(got.includes('a') && got.includes('b')));
    assert.strictEqual(got.length, 9);
  }
});

test('a streak counts days in a row, and starts again after a gap', () => {
  let s = MP.streakAfter(undefined, '2026-12-01');
  s = MP.streakAfter(s, '2026-12-01');
  s = MP.streakAfter(s, '2026-12-02');
  s = MP.streakAfter(s, '2026-12-03');
  assert.deepStrictEqual([s.current, s.best], [3, 3]);
  s = MP.streakAfter(s, '2026-12-06');
  assert.deepStrictEqual([s.current, s.best], [1, 3]);
  assert.strictEqual(MP.daysBetween('2026-03-07', '2026-03-09'), 2, 'across a clock change');
});

test('merge: the later record of a row wins; a reset beats an older copy', () => {
  const base = () => ({ items: {}, points: 0, perfect: 0, best: {}, badges: {}, days: {}, streak: { current: 0, best: 0, day: null } });
  const a = base(), b = base();
  a.items.x = { box: 2, seen: 1 }; b.items.x = { box: 1, seen: 2 };
  a.items.y = { box: 3, seen: 2 };
  a.best.k = 30000; b.best.k = 20000; b.best.j = 5000;
  a.badges.perfect1 = '2026-12-05'; b.badges.perfect1 = '2026-12-01';
  const m = MP.merge(a, b);
  assert.deepStrictEqual(m.items.x, { box: 1, seen: 2 });
  assert.ok(m.items.y);
  assert.deepStrictEqual(m.best, { k: 20000, j: 5000 });
  assert.strictEqual(m.badges.perfect1, '2026-12-01');
  const r = Object.assign(base(), { resetAt: '2026-12-10T10:00:00Z' });
  assert.deepStrictEqual(MP.merge(r, m).items, {}, 'an older copy cannot undo a reset');
  assert.strictEqual(MP.merge(m, r).resetAt, '2026-12-10T10:00:00Z', 'a newer reset is taken whole');
});

test('a round: judged once, points, a perfect round, a best time, badges, Show answer', () => {
  const store = {};
  global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  global.window = { addEventListener() {} };
  const P = MP.open('test.v1');
  const r = P.round(['a', 'b'], 'cfg');
  r.tap();
  let g = r.check(['a'], [], true);                     // a placed wrongly
  assert.deepStrictEqual([g.points, g.judged], [0, ['a']]);
  assert.strictEqual(P.level('a'), 1);
  assert.strictEqual(r.penalty(), 10000);
  g = r.check(['a', 'b'], ['a', 'b'], false);           // fixed: a stays missed, b is right
  assert.deepStrictEqual(g.judged, ['b']);
  assert.strictEqual(g.points, 10, 'no perfect bonus: a was missed');
  assert.ok(g.time >= 10000 && g.record === 'first');
  assert.strictEqual(P.level('b'), 2);
  assert.strictEqual(r.check(['a', 'b'], ['a', 'b'], false), null, 'a finished round counts once');

  const r2 = P.round(['c', 'd'], 'cfg');
  g = r2.check(['c', 'd'], ['c', 'd'], false);          // untimed (no tap): no time recorded
  assert.ok(g.perfect && g.points === 40 && g.time === undefined);
  assert.ok(g.badges.includes('A perfect round'));
  assert.strictEqual(P.state.points, 50);

  const r3 = P.round(['e', 'f'], null);
  r3.check(['e'], ['e'], false);
  assert.deepStrictEqual(r3.reveal().missed, ['f']);
  assert.strictEqual(P.level('f'), 1);
  assert.strictEqual(P.level('e'), 2);
  assert.deepStrictEqual(P.summary(['a', 'b', 'e', 'z']), { total: 4, mastered: 0, seen: 3 });

  const html = P.reportHTML('Idioms', 'A <b>', [{ title: 'List', rows: [{ key: 'b', label: 'pedem referre' }, { key: 'z', label: 'iam nōn' }] }], (c) => `cfg ${c}`);
  assert.ok(html.includes('A &lt;b&gt;') && !html.includes('A <b>'), 'the name is escaped');
  assert.ok(html.includes('0 of 2 mastered') && html.includes('pedem referre') && html.includes('●○○○'));
  assert.ok(html.includes('cfg cfg: 0:1') && html.includes('A perfect round'));

  const saved = JSON.parse(store['test.v1']);
  assert.strictEqual(saved.points, 60);
  P.reset();
  assert.strictEqual(P.level('b'), 0);
  assert.ok(JSON.parse(store['test.v1']).resetAt);
});
