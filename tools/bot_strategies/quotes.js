// How a simulated device plays "quotes" (Quis dīxit?): the derivatives relay's strategy with the
// quotation cards. It reads data/quotes.json, the public data a student could read, to know which of its
// cards belong to the prompt's quotation. Environment: BLUNDER, DELAY_SCALE (as derivatives.js).
"use strict";
const path = require("node:path");
const QUOTES = require(path.join(__dirname, "..", "..", "data", "quotes.json")).sets.flatMap((s) => s.quotes);
const asList = (x) => (Array.isArray(x) ? x : x ? Object.values(x) : []);
const BLUNDER = Number(process.env.BLUNDER === undefined ? 0.1 : process.env.BLUNDER);
const SCALE = Number(process.env.DELAY_SCALE || 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the prompt is the Latin or the English, so it names one quotation
exports.isRight = (pk, p, f) => f.k !== pk && QUOTES.some((q) => q[pk] === p && q[f.k] === f.t);

exports.run = async ({ round, hand, rng, tap }) => {
  const n = round && round.n;
  for (let tries = 0; tries < 6; tries++) {
    await sleep((800 + rng() * 2400) * SCALE);
    const h = hand();
    if (!h || h.n !== n || !h.p) return;                  // the quotation has moved on
    const cards = asList(h.cards), res = h.res || {};
    const open = cards.map((f, i) => i).filter((i) => res[i] === undefined);
    const right = open.filter((i) => exports.isRight(h.pk, h.p, cards[i]));
    if (!right.length) return;                            // nothing of mine left to find
    const i = rng() < BLUNDER ? open[Math.floor(rng() * open.length)] : right[0];
    if (!(await tap(i))) return;
    await sleep(700);
  }
};
