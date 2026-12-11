// quotes_mode.test.js -- "Quis dīxit?: class relay" (live/modes/quotes.js), with no browser.
"use strict";
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.Live = require("../live/common.js");
const D = require("../live/modes/derivatives.js");
const Q = require("../live/modes/quotes.js");
const bot = require("../tools/bot_strategies/quotes.js");
const RAW = fs.readFileSync(path.join(__dirname, "..", "data", "quotes.json"), "utf8");
const SET = JSON.parse(RAW).sets[0];
const KIT = Q.QUOTE_KIT;
const uids = (n) => Array.from({ length: n }, (_, i) => "u" + i);

describe("Quis dīxit?", () => {
  test("six quotations by five scientists, and nothing else from the answer key", () => {
    assert.equal(SET.quotes.length, 6);
    assert.equal(new Set(SET.quotes.map((q) => q.speaker)).size, 5);
    assert.doesNotMatch(RAW, /significance|Roughly|accept|source/);
  });
  for (const n of [1, 2, 3, 4]) {
    test(n + " devices, many seeds: each answer column has exactly one right card, and the right taps finish all six", () => {
      for (let seed = 1; seed <= 60; seed++) {
        const g = D.createGame(SET.quotes, { kit: KIT, count: 0, penalty: 5, prompt: "rotate", uids: uids(n), rng: Live.rng(seed * 31 + n) });
        const prompts = new Set();
        let rows = 0;
        while (g.deal()) {
          rows++;
          const c = g.cur;
          prompts.add(c.pk);
          for (const k of c.cols) {
            const col = uids(n).flatMap((u) => c.meaning[u]).filter((f) => f.k === k);
            assert.ok(col.length >= 2);
            assert.equal(new Set(col.map((f) => f.t)).size, col.length, "no card twice");
            assert.equal(col.filter((f) => bot.isRight(c.pk, c.row[c.pk], f)).length, 1, col.map((f) => f.t).join(" | "));
          }
          if (n === 3) for (const u of uids(3)) assert.ok(c.meaning[u].length >= 2, "everybody has a choice to make");
          let last = null;
          for (const u of uids(n)) g.handFor(u).cards.forEach((f, i) => { if (bot.isRight(c.pk, c.row[c.pk], f)) last = g.tap(u, i, 1000); });
          assert.ok(last && last.completed);
        }
        assert.equal(rows, 6);
        assert.deepEqual([...prompts].sort(), ["english", "latin"], "a scientist's name is never the prompt");
      }
    });
  }
  test("the mode registers, and the database rules allow it", () => {
    const def = Live.modes.quotes;
    assert.ok(def && def.host.nextRound && def.player.render);
    const rules = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "database.rules.json"), "utf8")).rules;
    assert.match(rules.games.$code.meta.mode[".validate"], /\|quotes\)/);
  });
});
