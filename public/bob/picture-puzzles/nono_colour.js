/* Colour picture puzzles: clues and the line-by-line solver (Bob's Workshop, 2027-01-01).
   The same code as projects/picture_puzzles/nono_colour.py on the box, kept in step by test_nono_colour_js.py.
   A cell is 0 (blank) or 1..K (a colour). A clue is a list of [length, colour]. Two runs of the same colour need a
   blank between them; runs of different colours may touch. The solver never guesses. */
(function (root) {
  'use strict';
  function runs(line) {
    const out = []; let i = 0; const n = line.length;
    while (i < n) { if (!line[i]) { i++; continue; } let j = i; while (j < n && line[j] === line[i]) j++; out.push([j - i, line[i]]); i = j; }
    return out;
  }
  function clues(g) {
    return { rows: g.map(runs), cols: g[0].map((_, x) => runs(g.map(r => r[x]))) };
  }
  // cand: one bitmask per cell (bit c = the cell may still be c; bit 0 = blank). -> tightened masks, or null if nothing fits.
  function solveLine(cand, clue) {
    const n = cand.length, m = clue.length, ok = {};
    for (const [, c] of clue) if (!ok[c]) { const a = ok[c] = new Int32Array(n + 1); for (let i = 0; i < n; i++) a[i + 1] = a[i] + ((cand[i] >> c) & 1); }
    const fits = (s, L, c) => s >= 0 && s + L <= n && ok[c][s + L] - ok[c][s] === L;
    const W = m + 1, at = (i, j) => i * W + j;
    const F = new Uint8Array((n + 1) * W), E = new Uint8Array((n + 1) * W), S = new Uint8Array((n + 1) * W), T = new Uint8Array((n + 1) * W);
    F[0] = E[0] = 1;
    for (let i = 1; i <= n; i++) { const blank = cand[i - 1] & 1;
      for (let j = 0; j <= m; j++) { const e = blank && F[at(i - 1, j)] ? 1 : 0; let r = 0;
        if (j) { const L = clue[j - 1][0], c = clue[j - 1][1];
          if (fits(i - L, L, c)) r = (j > 1 && clue[j - 2][1] === c ? E : F)[at(i - L, j - 1)]; }
        E[at(i, j)] = e; F[at(i, j)] = e || r ? 1 : 0; } }
    if (!F[at(n, m)]) return null;
    S[at(n, m)] = T[at(n, m)] = 1;
    for (let i = n - 1; i >= 0; i--) { const blank = cand[i] & 1;
      for (let j = m; j >= 0; j--) { const t = blank && S[at(i + 1, j)] ? 1 : 0; let r = 0;
        if (j < m) { const L = clue[j][0], c = clue[j][1];
          if (fits(i, L, c)) r = (j + 1 < m && clue[j + 1][1] === c ? T : S)[at(i + L, j + 1)]; }
        T[at(i, j)] = t; S[at(i, j)] = t || r ? 1 : 0; } }
    const out = new Array(n).fill(0);
    for (let i = 0; i < n; i++) if (cand[i] & 1) for (let j = 0; j <= m; j++) if (F[at(i, j)] && S[at(i + 1, j)]) { out[i] |= 1; break; }
    for (let j = 0; j < m; j++) { const L = clue[j][0], c = clue[j][1];
      const before = j > 0 && clue[j - 1][1] === c ? E : F, after = j + 1 < m && clue[j + 1][1] === c ? T : S, mark = new Int32Array(n + 1);
      for (let s = 0; s + L <= n; s++) if (fits(s, L, c) && before[at(s, j)] && after[at(s + L, j + 1)]) { mark[s]++; mark[s + L]--; }
      let depth = 0; for (let i = 0; i < n; i++) { depth += mark[i]; if (depth) out[i] |= 1 << c; } }
    return out;
  }
  const single = v => v && (v & (v - 1)) === 0;
  // -> { solved, grid (0..K, or -1 where still open), masks, sweeps, first, contradiction }
  function solve(rowClues, colClues, k) {
    const h = rowClues.length, w = colClues.length, full = (1 << (k + 1)) - 1;
    const g = Array.from({ length: h }, () => new Array(w).fill(full));
    let sweeps = 0, first = 0, bad = false, changed = true;
    while (changed && !bad) {
      changed = false; sweeps++;
      for (let y = 0; y < h && !bad; y++) { const nw = solveLine(g[y], rowClues[y]); if (!nw) { bad = true; break; }
        for (let x = 0; x < w; x++) if (nw[x] !== g[y][x]) { g[y][x] = nw[x]; changed = true; } }
      for (let x = 0; x < w && !bad; x++) { const nw = solveLine(g.map(r => r[x]), colClues[x]); if (!nw) { bad = true; break; }
        for (let y = 0; y < h; y++) if (nw[y] !== g[y][x]) { g[y][x] = nw[y]; changed = true; } }
      if (sweeps === 1) { let c = 0; for (const r of g) for (const v of r) if (single(v)) c++; first = c / (w * h); }
    }
    const grid = g.map(r => r.map(v => (single(v) ? 31 - Math.clz32(v) : -1)));
    return { solved: !bad && grid.every(r => r.every(v => v >= 0)), grid, masks: g, sweeps: bad ? sweeps : sweeps - 1, first, contradiction: bad };
  }
  function grade(g) {
    const c = clues(g), k = Math.max(1, ...g.map(r => Math.max(...r))), r = solve(c.rows, c.cols, k);
    if (!r.solved) return { ok: false, score: null, word: 'not solvable by logic', stars: 0 };
    const score = Math.round((g.length * g[0].length / 25 + 2 * r.sweeps + 6 * (1 - r.first)) * 10) / 10;
    return { ok: true, score, word: score < 10 ? 'easy' : score < 16 ? 'medium' : 'hard', stars: score < 10 ? 1 : score < 16 ? 2 : 3 };
  }
  const api = { runs, clues, solveLine, solve, grade };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.PPColour = api;
})(typeof self !== 'undefined' ? self : this);
