// quotes.js -- "Quis dīxit?: class relay", for Latin II. AGPL-3.0.
//
// Three cards belong together: a Latin QUOTATION, the SCIENTIST who wrote it and its TRANSLATION. One is
// the prompt; the other two columns are dealt out across the devices with wrong cards, so the class has to
// talk. Made for a class of three (owner, 2026-12-11), all on one side: the whole class races its own best
// time, and a wrong card adds seconds. It is derivatives.js's relayMode with other cards.
//
// The prompt is the Latin or the translation, never the scientist: Newton wrote two of the six, so a name
// alone does not say which sentence is wanted. For the same reason the other Newton sentence may be a
// wrong card, but a second "Isaac Newton" card is never dealt (the engine skips a card with the same text).
//
// The data is data/quotes.json, made by tools/export_quotes.py from the final exam's file.
(function () {
  "use strict";
  const KINDS = ["latin", "speaker", "english"];
  const KIND_LABEL = { latin: "Latin", speaker: "Who said it", english: "In English" };

  const QUOTE_KIT = {
    KINDS, KIND_LABEL,
    promptKinds: ["latin", "english"],
    mayDecoy: (w, x) => x.key !== w.key && x.latin !== w.latin && x.english !== w.english,
    perShare: 2,
    noun: "quotation", nouns: "quotations", Noun: "Quotation",
    usable: (w) => !!(w.latin && w.speaker && w.english),
    variant: () => null,
    text: (w, kind) => w[kind],
    heads: ["Who said it", "Latin"],
    cells: (r) => [r.row.speaker, r.row.latin],
    last: (c) => c.row.speaker + " · " + c.row.latin,
  };

  if (typeof module === "object" && module.exports) module.exports = { QUOTE_KIT, KINDS, KIND_LABEL };
  if (typeof Live === "undefined" || !Live.Deriv) return;   // (a test with no page: only the kit is wanted)

  Live.Deriv.relayMode({
    id: "quotes",
    title: "Quis dīxit?: class relay",
    blurb: "The whole class matches each Latin quotation with who said it and what it means, racing its own best time. Best with three devices.",
    kit: QUOTE_KIT,
    data: Live.Deriv.dataSource("data/quotes.json", "Quotation set"),
    rows: "quotes",
    setDefault: ["newlatinii", "Newest Latin II"],
    countOptions: [0, 3],
    promptOptions: [["rotate", "Take turns: Latin or English"], ["latin", "Always the Latin"], ["english", "Always the English"]],
    lobbyNote: (n) => (n === 1 ? "One device holds both answer columns." :
      n === 2 ? "Each device holds one of the two answer columns." :
      "The devices share the two answer columns. The column a device holds moves on every quotation."),
  });
})();
