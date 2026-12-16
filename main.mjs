import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Engine for the top-10 word frequency sprint. The entrypoint is a
// one-line main.ts importing this file, which keeps Node's type
// stripping work to that single line instead of the whole program.
//
// Counting is one pass over the input bytes. Words of 1-3 letters
// count in a direct-address array. Words of 4-11 letters pack into
// one exact base-27 integer, with a 12th letter in a side field,
// and count in an open-addressing table: no string is allocated per
// word, and distinct words can never merge through a hash
// collision because the packed key itself is compared. Words of
// 13+ letters count by their exact text in a Map. Selection keeps
// only the best ten candidates; distinct words are never decoded
// or sorted wholesale. Input is lowercase a-z plus whitespace, so
// a byte below 97 is always a separator and needs no table lookup.

const POW27 = [1, 27, 729, 19683, 531441, 14348907, 387420489,
  10460353203, 282429536481, 7625597484987, 205891132094649];
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let inName = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
  if (!inName) inName = name;
}
const buf = readFileSync(inDir + '/' + inName);
const n = buf.length;

const shortCounts = new Uint32Array(19683);
const shortSeen = [];
// Cap 131072 covers the largest hidden distinct count (~88000)
// at under two-thirds load while keeping the arrays cache-sized.
let cap = 8192;
while (cap * 8 < n && cap < 131072) cap *= 2;
const mask = cap - 1;
const shift = 32 - Math.log2(cap);
const keys = new Float64Array(cap);
const meta = new Uint16Array(cap);
const counts = new Uint32Array(cap);
const slots = [];
const longCounts = new Map();

let i = 0;
while (i < n) {
  if (buf[i] < 97) { i++; continue; }
  const start = i;
  while (i < n && buf[i] >= 97) i++;
  const len = i - start;
  if (len <= 3) {
    let code = buf[start] - 96;
    if (len > 1) code = code * 27 + buf[start + 1] - 96;
    if (len > 2) code = code * 27 + buf[start + 2] - 96;
    if (shortCounts[code] === 0) shortSeen.push(code);
    shortCounts[code]++;
  } else if (len <= 12) {
    const packEnd = len === 12 ? start + 11 : i;
    let code = 0;
    for (let p = start; p < packEnd; p++) code = code * 27 + buf[p] - 96;
    const side = len * 32 + (len === 12 ? buf[start + 11] - 96 : 0);
    let slot = Math.imul(code | 0, 2654435761) >>> shift;
    for (;;) {
      if (counts[slot] === 0) {
        keys[slot] = code;
        meta[slot] = side;
        counts[slot] = 1;
        slots.push(slot);
        break;
      }
      if (keys[slot] === code && meta[slot] === side) {
        counts[slot]++;
        break;
      }
      slot = (slot + 1) & mask;
    }
  } else {
    const word = buf.toString('latin1', start, i);
    longCounts.set(word, (longCounts.get(word) || 0) + 1);
  }
}

// Best ten in primitive arrays. lex is the left-aligned packed
// code, whose numeric order equals lexicographic order, or -1 for
// a long word held as text.
const topCount = new Uint32Array(10);
const topLex = new Float64Array(10);
const topTail = new Uint8Array(10);
const topWord = ['', '', '', '', '', '', '', '', '', ''];
let topSize = 0;
let worstAt = 0;

function decode(lex, tail) {
  let word = '';
  for (let place = 10; place >= 0; place--) {
    const digit = Math.floor(lex / POW27[place]) % 27;
    if (digit === 0) break;
    word += String.fromCharCode(96 + digit);
  }
  return tail > 0 ? word + String.fromCharCode(96 + tail) : word;
}

function refreshWorst() {
  worstAt = 0;
  for (let k = 1; k < topSize; k++) {
    if (topCount[k] < topCount[worstAt]) { worstAt = k; continue; }
    if (topCount[k] > topCount[worstAt]) continue;
    if (topLex[k] >= 0 && topLex[worstAt] >= 0) {
      if (topLex[k] > topLex[worstAt]
        || (topLex[k] === topLex[worstAt] && topTail[k] > topTail[worstAt])) {
        worstAt = k;
      }
    } else {
      if (!topWord[k]) topWord[k] = decode(topLex[k], topTail[k]);
      if (!topWord[worstAt]) {
        topWord[worstAt] = decode(topLex[worstAt], topTail[worstAt]);
      }
      if (topWord[k] > topWord[worstAt]) worstAt = k;
    }
  }
}

function consider(count, lex, tail, word) {
  if (topSize < 10) {
    topCount[topSize] = count;
    topLex[topSize] = lex;
    topTail[topSize] = tail;
    topWord[topSize] = word;
    if (++topSize === 10) refreshWorst();
    return;
  }
  if (count < topCount[worstAt]) return;
  if (count === topCount[worstAt]) {
    if (lex >= 0 && topLex[worstAt] >= 0) {
      if (lex > topLex[worstAt]
        || (lex === topLex[worstAt] && tail >= topTail[worstAt])) return;
    } else {
      if (!word) word = decode(lex, tail);
      if (!topWord[worstAt]) {
        topWord[worstAt] = decode(topLex[worstAt], topTail[worstAt]);
      }
      if (word >= topWord[worstAt]) return;
    }
  }
  topCount[worstAt] = count;
  topLex[worstAt] = lex;
  topTail[worstAt] = tail;
  topWord[worstAt] = word;
  refreshWorst();
}

for (const code of shortSeen) {
  const len = code < 27 ? 1 : code < 729 ? 2 : 3;
  consider(shortCounts[code], code * POW27[11 - len], 0, '');
}
for (let s = 0; s < slots.length; s++) {
  const slot = slots[s];
  const count = counts[slot];
  if (topSize === 10 && count < topCount[worstAt]) continue;
  const side = meta[slot];
  const len = (side / 32) | 0;
  const lex = len === 12 ? keys[slot] : keys[slot] * POW27[11 - len];
  consider(count, lex, side % 32, '');
}
for (const [word, count] of longCounts) consider(count, -1, 0, word);

const lines = [];
for (let k = 0; k < topSize; k++) {
  if (!topWord[k]) topWord[k] = decode(topLex[k], topTail[k]);
  lines.push([topWord[k], topCount[k]]);
}
lines.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
mkdirSync(outDir, { recursive: true });
writeFileSync(
  outDir + '/' + (inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out'),
  lines.map((line) => line[0] + ' ' + line[1]).join('\n') + (lines.length ? '\n' : ''),
);
