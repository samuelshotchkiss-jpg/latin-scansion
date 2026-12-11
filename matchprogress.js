// matchprogress.js -- progress for the row-matching games: mastery, points, streaks, badges,
// best times and a downloadable report. AGPL-3.0 (see COPYRIGHT.md).
//
// Used by the Literary devices page here (devices.js) and by Latin III's Idioms page
// (latindictionary-latiniii2627/idioms.js). THE TRUE COPY IS latin-scansion/matchprogress.js, with
// its tests (tests/matchprogress.test.js); the dictionary keeps a byte-identical copy. Change it
// here, then copy it over.
//
// EVERYTHING LIVES IN THIS BROWSER'S localStorage, under the key each page passes in, and nowhere
// else: nothing is sent anywhere. Each page's footer says so; keep the two in step.
//
// MASTERY is a Leitner box per row (a device, an idiom), keyed by the row's stable key, never by a
// position in a file, so a regenerated list keeps every student's progress:
//   box 0  never judged          a row is JUDGED at the first Check where all its cards sit on the
//   box 1  missed last time      board (right if every one is in its own row) or one of them sits in
//   box 2..5  right 1..4 times   another row (missed), or at Show answer (missed). Right moves it up
//             running            a box; a miss drops it to box 1. MASTERED = box 4 or 5.
// A new round deals the rows a student most needs: those never seen, those missed, and those whose
// time has come round again (box 2 after a day, 3 after two, 4 after four, 5 after eight); rows
// already known come up now and then, so they are not forgotten.
'use strict';

(function (root) {
  const INTERVAL = [0, 0, 1, 2, 4, 8];             // days before a row in box b is due again
  const MASTERED = 4;
  const POINTS_RIGHT = 10, POINTS_PERFECT = 20, PENALTY_MS = 10000;

  // ---- pure helpers (tested) ------------------------------------------------------------------
  const dayOf = (d) => {                           // the LOCAL date: a streak is the student's day
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 864e5);

  // How much a row is needed today (a weight for the draw).
  function need(rec, today) {
    if (!rec || !rec.box) return 4;                // never judged
    if (rec.box === 1) return 6;                   // missed last time
    const due = daysBetween(rec.last, today) >= INTERVAL[rec.box];
    return due ? 7 - rec.box : 0.15;               // known and not yet due: now and then
  }

  // Draw up to n rows, weighted by need, keeping only rows that may share a board (apart(a, b)).
  function pick(pool, n, items, today, apart, rand) {
    rand = rand || Math.random;
    apart = apart || (() => true);
    const left = pool.map((w) => ({ w, need: need(items[w.key], today) }));
    const out = [];
    while (out.length < n && left.length) {
      const total = left.reduce((s, x) => s + x.need, 0);
      let r = rand() * total, i = 0;
      while (i < left.length - 1 && r >= left[i].need) { r -= left[i].need; i++; }
      const [x] = left.splice(i, 1);
      if (out.every((o) => apart(o, x.w))) out.push(x.w);
    }
    return out;
  }

  // One row's verdict into its record.
  function judge(rec, right, today) {
    rec = Object.assign({ box: 0, seen: 0, right: 0 }, rec);
    rec.seen += 1;
    if (right) { rec.right += 1; rec.box = Math.min(5, Math.max(1, rec.box) + 1); }
    else rec.box = 1;
    rec.last = today;
    return rec;
  }

  // The streak after playing on `today`.
  function streakAfter(st, today) {
    st = Object.assign({ current: 0, best: 0, day: null }, st);
    if (st.day === today) return st;
    st.current = st.day && daysBetween(st.day, today) === 1 ? st.current + 1 : 1;
    st.day = today;
    st.best = Math.max(st.best, st.current);
    return st;
  }

  // Two tabs, one storage: fold another copy in. Each row keeps its LATER record; totals keep the
  // larger; best times keep the smaller; badges keep the earlier date. Reset is stamped (resetAt), so
  // a copy older than a reset cannot bring back what it erased.
  function merge(S, o) {
    if (!o || typeof o !== 'object') return S;
    if ((o.resetAt || '') > (S.resetAt || '')) return JSON.parse(JSON.stringify(o));
    if ((o.resetAt || '') < (S.resetAt || '')) return S;
    for (const [k, b] of Object.entries(o.items || {})) {
      const a = S.items[k];
      if (!a || (b.seen || 0) > (a.seen || 0)) S.items[k] = b;
    }
    S.points = Math.max(S.points || 0, o.points || 0);
    S.perfect = Math.max(S.perfect || 0, o.perfect || 0);
    for (const [k, t] of Object.entries(o.best || {})) S.best[k] = S.best[k] ? Math.min(S.best[k], t) : t;
    for (const [k, d] of Object.entries(o.badges || {})) S.badges[k] = S.badges[k] && S.badges[k] < d ? S.badges[k] : d;
    for (const [k, n] of Object.entries(o.days || {})) S.days[k] = Math.max(S.days[k] || 0, n);
    if (o.streak && (o.streak.day || '') > (S.streak.day || '')) S.streak = Object.assign({}, o.streak, { best: Math.max(o.streak.best || 0, S.streak.best || 0) });
    else S.streak.best = Math.max(S.streak.best || 0, (o.streak && o.streak.best) || 0);
    if (!S.name && o.name) S.name = o.name;
    return S;
  }

  const blank = () => ({ v: 1, items: {}, points: 0, perfect: 0, best: {}, badges: {}, days: {}, streak: { current: 0, best: 0, day: null } });
  const fill = (S) => Object.assign(blank(), S || {});

  // ---- the store ------------------------------------------------------------------------------
  // open(key, opts): opts.badges(S, lists) -> [[id, label], ...] earned so far (the page's own); the
  // general ones (streaks, perfect rounds, mastery counts) are built in.
  function open(KEY, opts) {
    opts = opts || {};
    let storageOK = true;
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
    let S = fill(read());
    try { localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe'); } catch (e) { storageOK = false; }
    let onChange = null;
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY || e.newValue === null) return;
      try { S = merge(S, fill(JSON.parse(e.newValue))); } catch (err) { return; }
      if (onChange) onChange();
    });
    function save() {
      S = merge(S, fill(read()));
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { storageOK = false; }
    }
    const today = () => dayOf(new Date());

    // Built-in badges, plus the page's; returns the ones newly earned, as labels.
    const LISTS = [];                              // [{id, title, keys}] set by the page (setLists)
    function award() {
      const mastered = Object.values(S.items).filter((r) => r.box >= MASTERED).length;
      const have = [
        ['perfect1', 'A perfect round', S.perfect >= 1],
        ['perfect10', '10 perfect rounds', S.perfect >= 10],
        ['streak3', '3 days in a row', S.streak.best >= 3],
        ['streak7', '7 days in a row', S.streak.best >= 7],
        ['master10', '10 mastered', mastered >= 10],
        ['master25', '25 mastered', mastered >= 25],
      ];
      for (const L of LISTS) {
        if (L.keys.length >= 4) have.push([`all:${L.id}`, `All of ${L.title} mastered`, L.keys.every((k) => (S.items[k] || {}).box >= MASTERED)]);
      }
      const fresh = [];
      for (const [id, label, ok] of have) {
        if (ok && !S.badges[id]) { S.badges[id] = today(); fresh.push(label); }
      }
      return fresh;
    }
    const badgeLabel = (id) => {
      const fixed = { perfect1: 'A perfect round', perfect10: '10 perfect rounds', streak3: '3 days in a row', streak7: '7 days in a row', master10: '10 mastered', master25: '25 mastered' };
      if (fixed[id]) return fixed[id];
      const L = LISTS.find((l) => `all:${l.id}` === id);
      return L ? `All of ${L.title} mastered` : null;
    };

    // ---- a round -----------------------------------------------------------------------------
    // A page starts a round with its row keys; then reports each Check (which rows have all their
    // cards placed, and which of those are right) and Show answer. The round hands back what to say.
    function round(keys, config) {
      const verdict = {};                          // key -> true/false once judged
      let started = null, penalty = 0, done = false;
      return {
        tap() { if (started === null) started = Date.now(); },
        // complete: keys judged now (see the top); right: those with every card in their own row; wrong:
        // whether any placed card is in a wrong row (on the clock, that costs PENALTY_MS)
        check(complete, right, wrong) {
          if (done) return null;
          const t = today(), gained = { points: 0, judged: [] };
          for (const k of complete) {
            if (k in verdict) continue;
            verdict[k] = right.includes(k);
            S.items[k] = judge(S.items[k], verdict[k], t);
            if (verdict[k]) gained.points += POINTS_RIGHT;
            gained.judged.push(k);
          }
          if (gained.judged.length) {
            S.days[t] = (S.days[t] || 0) + gained.judged.length;
            S.streak = streakAfter(S.streak, t);
          }
          const allRight = right.length === keys.length;
          if (wrong) penalty += PENALTY_MS;
          if (allRight) {
            done = true;
            if (keys.every((k) => verdict[k])) { gained.perfect = true; gained.points += POINTS_PERFECT; S.perfect += 1; }
            if (config && started !== null) {
              const ms = Date.now() - started + penalty;
              gained.time = ms;
              if (!S.best[config] || ms < S.best[config]) { gained.record = !!S.best[config] || 'first'; S.best[config] = ms; }
            }
          }
          S.points += gained.points;
          gained.badges = award();
          save();
          return gained;
        },
        reveal() {
          if (done) return null;
          done = true;
          const t = today(), missed = keys.filter((k) => !(k in verdict));
          for (const k of missed) { verdict[k] = false; S.items[k] = judge(S.items[k], false, t); }
          if (missed.length) { S.days[t] = (S.days[t] || 0) + missed.length; S.streak = streakAfter(S.streak, t); }
          save();
          return { missed };
        },
        elapsed() { return started === null ? 0 : Date.now() - started + penalty; },
        penalty() { return penalty; },
        get done() { return done; },
      };
    }

    // ---- reading it --------------------------------------------------------------------------
    const level = (k) => (S.items[k] || {}).box || 0;
    function summary(keys) {
      const n = keys.length;
      const m = keys.filter((k) => level(k) >= MASTERED).length;
      const seen = keys.filter((k) => level(k) > 0).length;
      return { total: n, mastered: m, seen };
    }

    // ---- the report: a page the student saves and hands in (Canvas) ----------------------------
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fmtTime = (ms) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`;
    function reportHTML(title, name, rowsByList, configLabel) {
      const lists = rowsByList.map(({ title: lt, rows }) => {
        const s = summary(rows.map((r) => r.key));
        const trs = rows.map((r) => {
          const rec = S.items[r.key] || {};
          return `<tr><td>${esc(r.label)}</td><td>${'●'.repeat(Math.max(0, (rec.box || 1) - 1))}${'○'.repeat(4 - Math.min(4, Math.max(0, (rec.box || 1) - 1)))}</td><td>${rec.right || 0} / ${rec.seen || 0}</td><td>${rec.last || '—'}</td></tr>`;
        }).join('');
        return `<h2>${esc(lt)}: ${s.mastered} of ${s.total} mastered</h2><table><tr><th>Row</th><th>Mastery</th><th>Right / tries</th><th>Last</th></tr>${trs}</table>`;
      }).join('');
      const badges = Object.entries(S.badges).map(([id, d]) => badgeLabel(id) && `<li>${esc(badgeLabel(id))} (${d})</li>`).filter(Boolean).join('') || '<li>None yet</li>';
      const bests = Object.entries(S.best).map(([c, ms]) => `<li>${esc(configLabel ? configLabel(c) : c)}: ${fmtTime(ms)}</li>`).join('') || '<li>None yet</li>';
      const days = Object.keys(S.days).sort();
      return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)} report — ${esc(name || 'student')}</title>
<style>body{font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#222}table{border-collapse:collapse;width:100%;margin-bottom:1.5rem}td,th{border-bottom:1px solid #ddd;padding:.3rem .5rem;text-align:left;font-size:.92rem}h1{margin-bottom:.2rem}.m{color:#666}</style></head><body>
<h1>${esc(title)} report</h1><p class="m">${esc(name || '(no name given)')} · made ${dayOf(new Date())}</p>
<p><b>${S.points}</b> points · <b>${S.perfect}</b> perfect rounds · days played: <b>${days.length}</b> (first ${days[0] || '—'}, last ${days[days.length - 1] || '—'}) · longest streak: <b>${S.streak.best}</b> days</p>
<h2>Badges</h2><ul>${badges}</ul><h2>Best times</h2><ul>${bests}</ul>${lists}
<p class="m">Made by the page itself from what this browser kept. Mastery: ●●●● = right four times running.</p></body></html>`;
    }
    function downloadReport(title, name, rowsByList, configLabel) {
      if (name !== undefined) { S.name = name; save(); }
      const blob = new Blob([reportHTML(title, name, rowsByList, configLabel)], { type: 'text/html' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const safe = (name || 'student').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'student';
      a.download = `${title} report - ${safe} - ${dayOf(new Date())}.html`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    function reset() { S = blank(); S.resetAt = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { storageOK = false; } }

    return {
      get state() { return S; },
      storageOK: () => storageOK,
      onChange: (fn) => { onChange = fn; },
      setLists: (ls) => { LISTS.splice(0, LISTS.length, ...ls); },
      pick: (pool, n, apart) => pick(pool, n, S.items, today(), apart),
      round, level, summary, badgeLabel, reportHTML, downloadReport, reset, fmtTime, MASTERED,
      // ●●○○: how many times running the row has been right (box 2..5 = 1..4)
      dots: (k) => { const n = Math.min(4, Math.max(0, level(k) - 1)); return '●'.repeat(n) + '○'.repeat(4 - n); },
    };
  }

  // ---- what the student sees: a bar over the board, and a "My progress" panel -------------------
  // ui(P, {bar, title, lists, current, configLabel}): bar = the element to fill; lists() =
  // [{id, title, rows: [{key, label}]}]; current() = the id of the list on the board. Returns
  // {refresh, clock(ms|null)}. Built with DOM calls only (text is always text).
  function ui(P, o) {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const bar = o.bar;
    bar.classList.add('mp-bar');
    const stats = el('span', 'mp-stats');
    const clock = el('span', 'mp-clock');
    clock.hidden = true;
    const btn = el('button', 'mp-open', 'My progress');
    btn.type = 'button';
    bar.replaceChildren(stats, clock, btn);

    const dlg = el('dialog', 'mp-dialog');
    dlg.setAttribute('aria-label', 'My progress');
    document.body.appendChild(dlg);
    btn.addEventListener('click', () => { fillPanel(); dlg.showModal(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });   // a tap outside closes

    function refresh() {
      const S = P.state, L = o.lists().find((l) => l.id === o.current());
      const s = L ? P.summary(L.rows.map((r) => r.key)) : null;
      const bits = [`★ ${S.points} points`];
      if (S.streak.current && S.streak.day && daysBetween(S.streak.day, dayOf(new Date())) <= 1) bits.push(`🔥 ${S.streak.current}-day streak`);
      if (s) bits.push(`${s.mastered} of ${s.total} mastered`);
      stats.textContent = bits.join(' · ');
      if (!P.storageOK()) stats.textContent += ' · ⚠ this browser is not saving progress';
    }

    function fillPanel() {
      const S = P.state;
      const head = el('div', 'mp-head');
      head.append(el('h2', null, 'My progress'));
      const x = el('button', 'mp-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', () => dlg.close());
      head.append(x);
      const body = el('div', 'mp-body');
      body.append(el('p', 'mp-big', `★ ${S.points} points · ${S.perfect} perfect rounds · longest streak ${S.streak.best} day${S.streak.best === 1 ? '' : 's'}`));
      for (const L of o.lists()) {
        const s = P.summary(L.rows.map((r) => r.key));
        const row = el('div', 'mp-list');
        row.append(el('span', null, L.title));
        const meter = el('span', 'mp-meter');
        const fillm = el('span', 'mp-fill'); fillm.style.width = `${s.total ? (100 * s.mastered / s.total) : 0}%`;
        const fills = el('span', 'mp-seen'); fills.style.width = `${s.total ? (100 * (s.seen - s.mastered) / s.total) : 0}%`;
        meter.append(fillm, fills);
        row.append(meter, el('span', 'mp-n', `${s.mastered} / ${s.total}`));
        body.append(row);
      }
      body.append(el('p', 'mp-note', 'Dark: mastered (right four times running). Light: practised. A row you miss comes back soon; one you know comes back after a few days.'));
      const ids = Object.keys(S.badges).filter((id) => P.badgeLabel(id));
      body.append(el('h3', null, 'Badges'));
      const ul = el('ul', 'mp-badges');
      if (!ids.length) ul.append(el('li', 'mp-none', 'None yet: a perfect round earns the first.'));
      for (const id of ids) ul.append(el('li', null, `🏅 ${P.badgeLabel(id)}`));
      body.append(ul);
      const bests = Object.entries(S.best);
      if (bests.length) {
        body.append(el('h3', null, 'Best times'));
        const bl = el('ul', 'mp-bests');
        for (const [c, ms] of bests) bl.append(el('li', null, `${o.configLabel ? o.configLabel(c) : c}: ${P.fmtTime(ms)}`));
        body.append(bl);
      }
      body.append(el('h3', null, 'Hand it in'));
      const lab = el('label', 'mp-name', 'Your name, for the report ');
      const name = el('input'); name.type = 'text'; name.value = S.name || ''; name.maxLength = 60; name.autocomplete = 'name';
      lab.append(name);
      const dl = el('button', 'mp-primary', 'Download my report'); dl.type = 'button';
      dl.addEventListener('click', () => P.downloadReport(o.title, name.value.trim(), o.lists().map((l) => ({ title: l.title, rows: l.rows })), o.configLabel));
      body.append(lab, dl, el('p', 'mp-note', 'The report is a page saved to your device. Upload it where your teacher asks.'));
      const foot = el('div', 'mp-foot');
      foot.append(el('p', 'mp-note', 'Kept only in this browser, on this device: nothing is sent anywhere. Another device or browser starts fresh, and so does private browsing.'));
      const rs = el('button', 'mp-reset', 'Reset my progress'); rs.type = 'button';
      rs.addEventListener('click', () => {
        if (!window.confirm('Erase all your progress on this page? This cannot be undone.')) return;
        P.reset(); refresh(); fillPanel();
      });
      foot.append(rs);
      dlg.replaceChildren(head, body, foot);
    }

    P.onChange(refresh);
    refresh();
    return {
      refresh,
      clock(ms) {
        clock.hidden = ms == null;
        if (ms != null) clock.textContent = `⏱ ${P.fmtTime(ms)}`;
      },
    };
  }

  // What a Check earned, in words (for the page's feedback line).
  function praise(g, P) {
    if (!g) return '';
    const bits = [];
    if (g.points) bits.push(`+${g.points} points`);
    if (g.time != null) bits.push(`time ${P.fmtTime(g.time)}` + (g.record === true ? ' — a new best!' : g.record === 'first' ? ' (your first on the clock)' : ''));
    for (const b of g.badges || []) bits.push(`🏅 ${b}`);
    return bits.join(' · ');
  }

  const api = { open, ui, praise, pick, need, judge, streakAfter, merge, dayOf, daysBetween, INTERVAL, MASTERED };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MatchProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
