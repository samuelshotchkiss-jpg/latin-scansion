# Copyright and licensing

This repository combines three bodies of material under three sets of terms, plus a library
and a font written by others (sections 4 and 5).

## 1. The Latin texts — public domain

The words of Ovid's *Metamorphoses* and Vergil's *Aeneid* are in the public domain. The tutorial's
worked examples (`data/examples.tsv`), lines from outside the reader, take their text from the Perseus
Digital Library's editions of Hugo Magnus (Ovid, 1914) and J. B. Greenough (Vergil, 1900), both in the
public domain; the macrons are this project's.

## 2. Editorial content — CC BY-NC-SA 4.0

Licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (see
[`LICENSE-CONTENT`](LICENSE-CONTENT)):

- The macron markings added to the texts.
- The answer keys: every line's scansion, the reason given for each syllable, and its level.
- The literary devices in `data/devices.json`: the definitions, the translations, and the choice
  of examples.
- The live game's question bank, `data/meter_questions.json`: the choice of syllables asked, their
  answers and the reasons given.
- The live game's idiom cards, `data/idioms.json`: the choice of idioms, their word-for-word and
  natural English renderings and their groups. The Latin phrases on them are short quotations (a few
  words each) from the textbook the class reads (Via Latina IX–XI), used for teaching, and from
  Cornelia's letter, which is ancient; the textbook's own text is not in this repository.
- The live game's quotation cards, `data/quotes.json`: the choice of sentences and their English
  translations. The Latin sentences (Copernicus, Galileo, Harvey, Newton, Linnaeus) are public domain.
- The hexameter jumbles' word tiles, `data/jumbles.json`: how each line is cut into tiles, the
  grammatical roles given to its words, and their scansion.
- HTML pages and the project's Markdown documentation (e.g. `README.md` and this file).

In plain terms: others may share and adapt this material, but must credit it, may not use it
commercially, and must release adaptations under the same terms. The Latin underneath remains public
domain in its own right.

Summary: https://creativecommons.org/licenses/by-nc-sa/4.0/

## 3. Code — AGPL-3.0

Licensed under the GNU Affero General Public License, version 3 (see [`LICENSE-CODE`](LICENSE-CODE)):

- `scansion/` — the scanner and its command-line tool.
- The app's JavaScript and CSS.
- The live class game: `live/` (except `live/vendor/`, below), its database rules
  (`database.rules.json`), and its tools and tests (`tools/`, `tests/`). The list of Latin codenames
  in `live/names.js` is part of the code.

In plain terms: anyone may use and modify the code, including to build scansion practice for other
texts, but must keep it open. The Affero clause covers the case this code invites: anyone who runs a
modified version as a website or other network service must offer its users the corresponding source.

## 4. The QR-code library — MIT

`live/vendor/qrcode.js` draws the square code on the projector that students scan to join a live
game. It is "QR Code Generator for JavaScript" by Kazuhiko Arase (Copyright © 2009), copied
unchanged and used under the MIT licence; its notice and the licence text are in
[`live/vendor/LICENSE-qrcode-generator.txt`](live/vendor/LICENSE-qrcode-generator.txt). The MIT
licence lets anyone use, copy and change it, provided that notice travels with it. "QR Code" is a
registered trademark of DENSO WAVE INCORPORATED.

## 5. One character of a font — SIL Open Font License

`fonts/metrical.woff` ("Jumbles Metrical") holds a single character, ⏓ (U+23D3, metrical long over
short), taken from Linux Biolinum G by Philipp H. Poll, so that Hexameter jumbles can show the mark
for a syllable that may be long or short on every device. It is a modified version — cut down to
that one character and renamed, as the licence asks — used under the SIL Open Font License 1.0;
the font's notice and the licence text are in [`fonts/OFL.txt`](fonts/OFL.txt).

## 5. Music — CC BY 4.0

The live game plays background music on the teacher's page only (never on students' devices). The two
tracks are by Kevin MacLeod, whose music is licensed Creative Commons Attribution 4.0 (CC BY 4.0): anyone
may use it, including commercially, provided the credit below travels with it. They are not part of this
project's own content or code and are not under its licences. The files are kept unchanged.

`live/audio/venus.mp3` (lobby and final breakdown):

> Vibing Over Venus Kevin MacLeod (incompetech.com)
> Licensed under Creative Commons: By Attribution 4.0
> https://creativecommons.org/licenses/by/4.0/

`live/audio/hustle.mp3` (during a game):

> Hustle Kevin MacLeod (incompetech.com)
> Licensed under Creative Commons: By Attribution 4.0
> https://creativecommons.org/licenses/by/4.0/

The teacher's page also carries a one-line credit in its footer (`host.html`). The code that plays the music
(`live/music.js`) is AGPL-3.0 like the rest of the code.

## Why this split

It follows the reasoning of this project's sibling, the Pharr *Aeneid* grammar edition. Making the
code non-commercial as well would block legitimate educational reuse — teachers at tuition-charging
schools, nonprofits, open educational-resource libraries — while the AGPL already prevents what
matters: closed, proprietary versions of the code. The content stays non-commercial; the code stays
open.

## Combining the two licenses

CC BY-NC-SA 4.0 and AGPL-3.0 are not compatible within a single file, and in this project they never
share one: content lives in HTML, JSON, TSV and Markdown; code lives in Python, JavaScript and CSS. If you
extract material, keep that boundary — reuse the code under AGPL-3.0 and the content under
CC BY-NC-SA 4.0, and attribute the Latin texts as public domain.
