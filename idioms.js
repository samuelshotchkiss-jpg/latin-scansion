// idioms.js -- Idioms: match cards into rows (Latin > word for word > natural English). AGPL-3.0.
//
// The Literary devices page (devices.js) with idiom cards. Each row is one idiom from the owner's
// "Idioms to watch out for" handouts: the LATIN phrase (pedem referre), what it says WORD FOR WORD
// (carry back the foot) and what it means in NATURAL ENGLISH (retreat). One column is given; the
// student places the other two. The point (owner, 2026-11-08): get used to Latin that "sounds more
// Latin-y", and see how the words get from the one meaning to the other.
//
// The cards are data/idioms.json, the same file the live game's idiom modes deal from (made by
// tools/export_idioms.py), so the self-study page and the class game cannot drift apart.
//
// A PAGE OF ITS OWN, like devices.js: it touches no scansion state and STORES NOTHING (no
// localStorage), so the scansion page's privacy notice stays true.
//
// TWO ROWS ON ONE BOARD MUST NEVER BOTH FIT A CARD. Some idioms mean nearly the same ("make an
// attack" / "start fighting"); the exporter lists them in each idiom's `near`, and a round never
// deals two near idioms, or two with a card's text in common, together -- the live game's mayDecoy
// rule. Otherwise a right answer could be marked wrong.
"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const board = $("dv-board"), tray = $("dv-tray"), feedback = $("dv-feedback");
  const COLS = [["latin", "Latin"], ["literal", "Word for word"], ["english", "Natural English"]];
  const LABEL = Object.fromEntries(COLS);
  let SETS = [], rows = [], cards = [], selected = null, checked = false;

  const glide = (el) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const bottom = window.innerHeight - ($("dv-side").classList.contains("dv-drawer")
      ? $("dv-side").offsetHeight : 0);
    if (r.top < 0 || r.bottom > bottom) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // May idioms a and b share a board? Not near (either way), and no card text in common.
  const apart = (a, b) => !((a.near || []).includes(b.key) || (b.near || []).includes(a.key)) &&
    !COLS.some(([k]) => a[k] === b[k]);

  // Where the class met the idiom. The handouts cite Via Latina by chapter and line ("XI 129") and
  // Cornelia's letter by section ("2.5"); name the book, or a bare "2.5" means nothing.
  const source = (where) => (/^[IVXL]+ /.test(where) ? "Via Latina " : "Cornelia ") + where;

  // ---- a card's face ---------------------------------------------------------------------------
  function face(kind, idiom) {
    const el = document.createElement("span");
    el.className = "dv-face";
    if (kind === "latin") {
      const l = document.createElement("span");
      l.className = "dv-latin";
      l.lang = "la";
      l.textContent = idiom.latin;
      el.appendChild(l);
    } else {
      el.textContent = idiom[kind];
    }
    return el;
  }

  function cardButton(card) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `dv-card id-${card.kind}`;
    if (card === selected) b.classList.add("selected");
    if (checked && card.slot) b.classList.add(card.slot.row.key === card.key ? "ok" : "bad");
    b.setAttribute("aria-label", `${LABEL[card.kind]} card: ${card.idiom[card.kind]}`);
    const tag = document.createElement("span");
    tag.className = "dv-tag";
    tag.textContent = LABEL[card.kind];
    b.appendChild(tag);
    b.appendChild(face(card.kind, card.idiom));
    b.addEventListener("click", () => tapCard(card));
    return b;
  }

  // ---- drawing ---------------------------------------------------------------------------------
  function draw() {
    const hints = $("id-groups").checked;
    board.replaceChildren();
    const head = document.createElement("div");
    head.className = "dv-row dv-head id-row";
    head.setAttribute("role", "row");
    for (const [, label] of COLS) {
      const h = document.createElement("div");
      h.className = "dv-cell";
      h.setAttribute("role", "columnheader");
      h.textContent = label;
      head.appendChild(h);
    }
    board.appendChild(head);

    for (const row of rows) {
      const r = document.createElement("div");
      r.className = "dv-row id-row";
      r.setAttribute("role", "row");
      for (const [kind, label] of COLS) {
        const c = document.createElement("div");
        c.className = `dv-cell id-col-${kind}`;
        c.setAttribute("role", "cell");
        const lab = document.createElement("span");
        lab.className = "dv-slot-label";
        lab.textContent = label;
        c.appendChild(lab);
        const placed = row.slots[kind];
        if (row.given === kind) {
          const fixed = document.createElement("div");
          fixed.className = `dv-fixed id-fixed id-fixed-${kind}`;
          fixed.appendChild(face(kind, row.idiom));
          c.appendChild(fixed);
        } else if (placed) {
          c.appendChild(cardButton(placed));
        } else {
          const s = document.createElement("button");
          s.type = "button";
          s.className = "dv-slot";
          if (selected && selected.kind === kind) s.classList.add("ready");
          s.setAttribute("aria-label", `empty ${label.toLowerCase()} space`);
          s.textContent = selected && selected.kind === kind ? "place here" : "";
          s.addEventListener("click", () => tapSlot(row, kind));
          c.appendChild(s);
        }
        r.appendChild(c);
      }
      // the handout's heading for the row: a hint, and after Check, where the idiom was met
      if (hints || checked) {
        const g = document.createElement("div");
        g.className = "id-hint";
        g.textContent = (hints ? row.idiom.group : "") +
          (checked && row.idiom.where ? (hints ? " · " : "") + source(row.idiom.where) : "");
        r.appendChild(g);
      }
      board.appendChild(r);
    }

    tray.replaceChildren();
    const loose = cards.filter((c) => !c.slot);
    for (const c of loose) tray.appendChild(cardButton(c));
    $("dv-count").textContent = loose.length ? `(${loose.length} to place)` : "(all placed)";
    if (!loose.length) {
      const done = document.createElement("p");
      done.className = "dv-done";
      done.textContent = checked ? "" : "Every card is placed. Check your rows!";
      tray.appendChild(done);
    }
  }

  // ---- moves -----------------------------------------------------------------------------------
  function tapCard(card) {
    if (card.slot) {                               // a placed card goes back to the tray
      card.slot.row.slots[card.kind] = null;
      card.slot = null;
      selected = null;
      checked = false;
      feedback.textContent = "";
    } else {
      selected = selected === card ? null : card;
    }
    draw();
    if (selected) glide(board.querySelector(".dv-slot.ready"));
  }

  function tapSlot(row, kind) {
    if (!selected) {
      feedback.textContent = "Tap a card first, then the space where it belongs.";
      return;
    }
    if (selected.kind !== kind) {
      feedback.textContent = `That is a ${LABEL[selected.kind]} card: it goes in the ${LABEL[selected.kind]} column.`;
      return;
    }
    selected.slot = { row };
    row.slots[kind] = selected;
    selected = null;
    checked = false;
    feedback.textContent = "";
    draw();
  }

  function check() {
    const placed = cards.filter((c) => c.slot);
    if (!placed.length) {
      feedback.textContent = "Place some cards first.";
      return;
    }
    checked = true;
    selected = null;
    const right = placed.filter((c) => c.slot.row.key === c.key).length;
    const total = cards.length;
    draw();
    feedback.replaceChildren();
    const p = document.createElement("div");
    const n = document.createElement("div");
    n.className = "note";
    if (right === total) {
      const b = document.createElement("b");
      b.textContent = `All ${rows.length} rows right!`;
      p.appendChild(b);
      n.textContent = $("id-given").value === "none"
        ? "Try New round."
        : "Try New round, or set Given to “nothing” for a harder one.";
    } else {
      p.textContent = `${right} of ${total} cards in the right row.` +
        (placed.length < total ? ` ${total - placed.length} still to place.` : "");
      n.textContent = "Red cards are in the wrong row: tap one to take it back.";
    }
    feedback.append(p, n);
  }

  function reveal() {
    for (const c of cards) {
      if (c.slot) c.slot.row.slots[c.kind] = null;
      c.slot = null;
    }
    for (const c of cards) {
      const row = rows.find((r) => r.key === c.key);
      row.slots[c.kind] = c;
      c.slot = { row };
    }
    selected = null;
    checked = true;
    draw();
    feedback.textContent = "Here is every row. New round when you are ready.";
  }

  function newRound() {
    const set = SETS.find((s) => s.id === $("id-set").value) || SETS[SETS.length - 1];
    const n = Number($("dv-rows").value);
    const given = $("id-given").value;             // latin | literal | english | none
    const picked = [];
    for (const w of shuffle(set.idioms.slice())) {
      if (picked.length === n) break;
      if (picked.every((p) => apart(p, w))) picked.push(w);
    }
    rows = picked.map((w) => ({
      key: w.key, idiom: w, given: given === "none" ? null : given,
      slots: { latin: null, literal: null, english: null },
    }));
    cards = [];
    for (const w of picked) {
      for (const [kind] of COLS) {
        if (kind !== given) cards.push({ key: w.key, kind, idiom: w });
      }
    }
    shuffle(cards);
    selected = null;
    checked = false;
    feedback.textContent = "";
    draw();
  }

  // ---- start -----------------------------------------------------------------------------------
  const NARROW = window.matchMedia("(max-width: 60rem)");
  const side = $("dv-side"), toggle = $("dv-side-toggle");
  const placeSide = () => side.classList.toggle("dv-drawer", NARROW.matches);
  placeSide();
  NARROW.addEventListener("change", placeSide);
  toggle.addEventListener("click", () => {
    const open = side.classList.toggle("dv-folded") === false;
    toggle.setAttribute("aria-expanded", String(open));
  });
  $("dv-check").addEventListener("click", check);
  $("dv-reveal").addEventListener("click", reveal);
  $("dv-new").addEventListener("click", newRound);
  for (const id of ["id-set", "dv-rows", "id-given"]) $(id).addEventListener("change", newRound);
  $("id-groups").addEventListener("change", draw);

  fetch("data/idioms.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => {
      SETS = d.sets;
      const sel = $("id-set");
      for (const s of SETS) {
        const o = document.createElement("option");
        o.value = s.id;
        o.textContent = `${s.title} (${s.idioms.length})`;
        sel.appendChild(o);
      }
      sel.value = SETS[SETS.length - 1].id;        // the newest set (the exporter appends)
      newRound();
    })
    .catch(() => { feedback.textContent = "The idioms could not be loaded. Try reloading the page."; });
})();
