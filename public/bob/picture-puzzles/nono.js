/* Picture puzzles: the logic solver and the share-link code, in the browser (Bob's Workshop, 2027-01-01).
   A port of C:\Silas\projects\picture_puzzles\nono.py; test_nono_js.py there runs both on the same grids and
   fails if they ever disagree. Used by the make-your-own page (is this drawing solvable without guessing?) and
   by the play page (open a puzzle from a link).
   Grid: array of rows, each an array of 1 (inked) / 0 (blank). While solving, -1 = not known yet.
   window.PPNono = { runs, clues, solveLine, solve, unknown, repair, encode, decode, MAX }. Also loads in Node. */
(function (root) {
  'use strict';
  const MAX = 20;                       // widest or tallest grid: a line's placements are 32-bit masks

  function runs(line) {
    const out = []; let n = 0;
    for (const c of line) { if (c === 1) n++; else if (n) { out.push(n); n = 0; } }
    if (n) out.push(n);
    return out;
  }
  function clues(g) {
    return { rows: g.map(r => runs(r)), cols: g[0].map((_, x) => runs(g.map(r => r[x]))) };
  }

  // Every way to lay the runs of `clue` in a line of n cells, folded straight into "always inked" / "never inked".
  function solveLine(known, clue) {
    const n = known.length, full = n >= 32 ? -1 : (1 << n) - 1;
    let must = 0, mustnot = 0;
    for (let i = 0; i < n; i++) { if (known[i] === 1) must |= 1 << i; else if (known[i] === 0) mustnot |= 1 << i; }
    let always = full, never = full, fit = false;
    const need = clue.reduce((a, b) => a + b, 0) + clue.length - 1;
    (function go(k, pos, mask, left) {
      if (k === clue.length) {
        if ((mask & mustnot) || (must & ~mask)) return;
        fit = true; always &= mask; never &= ~mask; return;
      }
      const size = clue[k];
      for (let start = pos; start <= n - left; start++) {
        const m = mask | (((1 << size) - 1) << start);
        if (m & mustnot) continue;                                        // this run already sits on a blank
        if (must & ((1 << start) - 1) & ~m) break;                        // an inked cell was left behind: so are all later starts
        go(k + 1, start + size + 1, m, left - size - 1);
      }
    })(0, 0, 0, clue.length ? need : 0);
    if (!fit) return null;
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = (always >> i & 1) ? 1 : (never >> i & 1) ? 0 : -1;
    return out;
  }

  // Line logic to a fixpoint. -> { grid, solved, sweeps, first, contradiction }
  function solve(rc, cc) {
    const h = rc.length, w = cc.length, g = rc.map(() => new Array(w).fill(-1));
    let sweeps = 0, first = 0;
    for (;;) {
      let changed = false;
      for (let y = 0; y < h; y++) {
        const nw = solveLine(g[y], rc[y]);
        if (!nw) return { grid: g, solved: false, sweeps, first, contradiction: true };
        for (let x = 0; x < w; x++) if (nw[x] !== g[y][x]) { g[y][x] = nw[x]; changed = true; }
      }
      for (let x = 0; x < w; x++) {
        const col = g.map(r => r[x]), nw = solveLine(col, cc[x]);
        if (!nw) return { grid: g, solved: false, sweeps, first, contradiction: true };
        for (let y = 0; y < h; y++) if (nw[y] !== col[y]) { g[y][x] = nw[y]; changed = true; }
      }
      if (!changed) break;
      sweeps++;
      if (sweeps === 1) first = g.reduce((a, r) => a + r.filter(c => c !== -1).length, 0) / (w * h);
    }
    return { grid: g, solved: g.every(r => r.every(c => c !== -1)), sweeps, first, contradiction: false };
  }

  // The cells logic cannot work out for this picture: [[x, y], ...]. Empty = solvable with no guessing.
  function unknown(g) {
    const c = clues(g), s = solve(c.rows, c.cols).grid, out = [];
    s.forEach((r, y) => r.forEach((v, x) => { if (v === -1) out.push([x, y]); }));
    return out;
  }
  // Same grade as nono.py: { ok, score, word, stars }.
  function grade(g) {
    const c = clues(g), r = solve(c.rows, c.cols);
    if (!r.solved) return { ok: false };
    const score = Math.round((g.length * g[0].length / 25 + 2 * r.sweeps + 6 * (1 - r.first)) * 10) / 10;
    const word = score < 10 ? 'easy' : score < 16 ? 'medium' : 'hard';
    return { ok: true, score, word, stars: word === 'easy' ? 1 : word === 'medium' ? 2 : 3 };
  }
  // One step toward a solvable picture: the single square whose change leaves the fewest unknown cells.
  // Only squares next to an unknown cell are tried. -> { x, y, v, left } or null when nothing helps.
  function repair(g) {
    const un = unknown(g); if (!un.length) return null;
    const h = g.length, w = g[0].length, near = new Set();
    for (const [x, y] of un) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h) near.add(b * w + a);
    }
    let best = null;
    for (const k of near) {
      const x = k % w, y = (k - x) / w;
      g[y][x] ^= 1; const left = unknown(g).length; g[y][x] ^= 1;
      if (left < un.length && (!best || left < best.left)) best = { x, y, v: g[y][x] ^ 1, left };
    }
    return best;
  }

  /* ---- share links: version byte, width, height, the squares as bits, then "name\0hint" in UTF-8; base64url ---- */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function utf8(s) {
    const o = [];
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c < 0x80) o.push(c); else if (c < 0x800) o.push(0xC0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) o.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else o.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return o;
  }
  function unutf8(b) {
    let s = '';
    for (let i = 0; i < b.length;) {
      const c = b[i++]; let cp, more;
      if (c < 0x80) { cp = c; more = 0; } else if (c >> 5 === 6) { cp = c & 31; more = 1; } else if (c >> 4 === 14) { cp = c & 15; more = 2; }
      else if (c >> 3 === 30) { cp = c & 7; more = 3; } else return null;
      for (; more > 0; more--) { if (i >= b.length || b[i] >> 6 !== 2) return null; cp = cp << 6 | b[i++] & 63; }
      if (cp < 32 || cp > 0x10FFFF || (cp >= 0xD800 && cp < 0xE000)) return null;      // no control characters, no broken pairs
      s += String.fromCodePoint(cp);
    }
    return s;
  }
  const clip = (s, n) => [...String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim()].slice(0, n).join('');
  function encode(p) {
    const h = p.g.length, w = p.g[0].length, bytes = [1, w, h];
    let acc = 0, nb = 0;
    for (const r of p.g) for (const c of r) { acc = acc << 1 | (c === 1 ? 1 : 0); if (++nb === 8) { bytes.push(acc); acc = 0; nb = 0; } }
    if (nb) bytes.push(acc << (8 - nb));
    bytes.push(...utf8(clip(p.name, 30)), 0, ...utf8(clip(p.hint, 80)));
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      out += B64[a >> 2] + B64[(a & 3) << 4 | (b || 0) >> 4];
      if (i + 1 < bytes.length) out += B64[(b & 15) << 2 | (c || 0) >> 6];
      if (i + 2 < bytes.length) out += B64[c & 63];
    }
    return out;
  }
  // -> { w, h, g, name, hint } or null. Never throws: a link is text from a stranger.
  function decode(code) {
    if (typeof code !== 'string' || code.length < 6 || code.length > 400 || /[^A-Za-z0-9_-]/.test(code) || code.length % 4 === 1) return null;
    const bytes = [];
    for (let i = 0; i < code.length; i += 4) {
      const v = [0, 1, 2, 3].map(k => i + k < code.length ? B64.indexOf(code[i + k]) : -1);
      bytes.push(v[0] << 2 | v[1] >> 4);
      if (v[2] >= 0) bytes.push((v[1] & 15) << 4 | v[2] >> 2);
      if (v[3] >= 0) bytes.push((v[2] & 3) << 6 | v[3]);
    }
    const w = bytes[1], h = bytes[2];
    if (bytes[0] !== 1 || !(w >= 2 && w <= MAX && h >= 2 && h <= MAX)) return null;
    const nbytes = Math.ceil(w * h / 8);
    if (bytes.length < 3 + nbytes + 1) return null;
    const g = []; let ink = 0;
    for (let y = 0; y < h; y++) { const r = []; for (let x = 0; x < w; x++) { const k = y * w + x, v = bytes[3 + (k >> 3)] >> (7 - (k & 7)) & 1; ink += v; r.push(v); } g.push(r); }
    if (!ink) return null;
    const rest = bytes.slice(3 + nbytes), z = rest.indexOf(0);
    if (z < 0) return null;
    const name = unutf8(rest.slice(0, z)), hint = unutf8(rest.slice(z + 1));
    if (name === null || hint === null) return null;
    return { w, h, g, name: clip(name, 30), hint: clip(hint, 80) };
  }

  const api = { runs, clues, solveLine, solve, unknown, grade, repair, encode, decode, MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PPNono = api;
})(typeof window !== 'undefined' ? window : globalThis);
