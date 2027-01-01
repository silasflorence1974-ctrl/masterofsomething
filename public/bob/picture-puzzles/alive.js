/* Picture puzzles: the solved picture comes alive (Bob's Workshop, 2027-01-01).
   The inked squares break into ember dust, the dust gathers into a smooth creature, and it leaves in character.
   Technique after "The Same Water" (Silas, 2026-12-24): one cloud of WebGL points, morphed in the vertex shader.
   Here: ~14-24k points, the site's orange on its near-black, and only while a celebration is running.
   window.PPAlive = { has(name), tip(name), play(opts) -> bool, stop(), playing(), calm }.
   No WebGL 2, or "reduce motion" switched on: play() returns false and the page keeps its plain ending.

   Five ways to be alive (mode):  0 swimmer (fish, duck, sailboat)   1 rocket   2 floater (heart, umbrella)
                                  3 hopper (cat, robot, dog, mushroom)   4 scenery (tree, house: it settles back into the board)
   Extra dust (fx):  1 bubbles  2 exhaust  3 sparks on a beat  4 rain  5 smoke  6 falling leaves  7 spores */
(function () {
  'use strict';
  const TAU = Math.PI * 2, T_MORPH = 2.2;
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

  /* ---- shapes: drawn once into a small canvas, then sampled. Unit box, x right, y down; swimmers face +x. ---- */
  function pen(c) {
    const P = {
      solid(build) { c.beginPath(); build(c); c.fillStyle = 'rgba(255,255,255,.34)'; c.fill(); c.strokeStyle = '#fff'; c.stroke(); },
      line(build) { c.beginPath(); build(c); c.strokeStyle = '#fff'; c.stroke(); },
      hole(x, y, r) {
        c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#000'; c.fill(); c.restore();
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = '#fff'; c.stroke();
      },
      dot(x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill(); },
      oval(x, y, rx, ry) { P.solid(k => k.ellipse(x, y, rx, ry, 0, 0, TAU)); },
      box(x, y, w, h) { P.solid(k => k.rect(x, y, w, h)); },
      tri(a, b, d) { P.solid(k => { k.moveTo(a[0], a[1]); k.lineTo(b[0], b[1]); k.lineTo(d[0], d[1]); k.closePath(); }); },
    };
    return P;
  }
  const SHAPES = {
    fish: { mode: 0, face: -1, wag: 0.12, fx: 1, fp: [0.76, 0.02, 0, 0], tip: 'It follows your finger. Tap it.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.42, 0); c.quadraticCurveTo(-0.62, -0.1, -0.96, -0.42); c.quadraticCurveTo(-0.78, 0, -0.96, 0.42); c.quadraticCurveTo(-0.62, 0.1, -0.42, 0); });
        p.solid(c => { c.moveTo(0.12, -0.3); c.quadraticCurveTo(-0.05, -0.66, -0.34, -0.6); c.quadraticCurveTo(-0.22, -0.4, -0.26, -0.24); c.closePath(); });
        p.solid(c => { c.moveTo(0.02, 0.3); c.quadraticCurveTo(-0.1, 0.56, -0.3, 0.5); c.quadraticCurveTo(-0.2, 0.36, -0.2, 0.26); c.closePath(); });
        p.solid(c => { c.moveTo(0.78, 0); c.bezierCurveTo(0.6, -0.42, -0.1, -0.46, -0.5, -0.04); c.lineTo(-0.5, 0.04); c.bezierCurveTo(-0.1, 0.46, 0.6, 0.42, 0.78, 0); });
        p.line(c => { c.arc(0.06, 0, 0.3, -0.9, 0.9); });
        p.hole(0.5, -0.1, 0.075); p.dot(0.51, -0.1, 0.03);
      } },
    duck: { mode: 0, face: 1, wag: 0.025, level: 0.05, fx: 0, fp: [0, 0, 0, 0], tip: 'It paddles after your finger. Tap it.',
      draw(p) {
        p.tri([-0.66, 0.1], [-0.98, -0.2], [-0.5, -0.04]);
        p.oval(-0.1, 0.27, 0.68, 0.37);
        p.tri([0.58, -0.4], [0.97, -0.28], [0.6, -0.18]);
        p.oval(0.36, -0.33, 0.27, 0.27);
        p.line(c => { c.moveTo(-0.5, 0.2); c.quadraticCurveTo(-0.2, 0.52, 0.2, 0.22); });
        p.hole(0.44, -0.4, 0.05);
      } },
    sailboat: { mode: 0, face: 1, wag: 0, level: 0.09, fx: 0, fp: [0, 0, 0, 0], tip: 'It sails after your finger. Tap for a gust.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.82, 0.38); c.lineTo(0.82, 0.38); c.quadraticCurveTo(0.7, 0.72, 0.5, 0.74); c.lineTo(-0.5, 0.74); c.quadraticCurveTo(-0.7, 0.72, -0.82, 0.38); });
        p.line(c => { c.moveTo(-0.05, 0.38); c.lineTo(-0.05, -0.93); });
        p.solid(c => { c.moveTo(0.03, -0.88); c.quadraticCurveTo(0.5, -0.3, 0.72, 0.27); c.lineTo(0.03, 0.27); c.closePath(); });
        p.solid(c => { c.moveTo(-0.13, -0.6); c.quadraticCurveTo(-0.3, -0.1, -0.64, 0.27); c.lineTo(-0.13, 0.27); c.closePath(); });
        p.tri([-0.05, -0.93], [0.2, -0.87], [-0.05, -0.8]);
      } },
    rocket: { mode: 1, face: 1, fx: 2, fp: [0, 0.64, 0, 0], tip: 'Tap to launch.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.26, 0.12); c.quadraticCurveTo(-0.62, 0.3, -0.6, 0.72); c.lineTo(-0.26, 0.5); c.closePath(); });
        p.solid(c => { c.moveTo(0.26, 0.12); c.quadraticCurveTo(0.62, 0.3, 0.6, 0.72); c.lineTo(0.26, 0.5); c.closePath(); });
        p.solid(c => { c.moveTo(0, -0.96); c.bezierCurveTo(0.24, -0.72, 0.3, -0.4, 0.28, -0.1); c.lineTo(0.28, 0.5); c.lineTo(-0.28, 0.5); c.lineTo(-0.28, -0.1); c.bezierCurveTo(-0.3, -0.4, -0.24, -0.72, 0, -0.96); });
        p.solid(c => { c.moveTo(-0.16, 0.5); c.lineTo(0.16, 0.5); c.lineTo(0.22, 0.64); c.lineTo(-0.22, 0.64); c.closePath(); });
        p.line(c => { c.moveTo(-0.27, -0.46); c.quadraticCurveTo(0, -0.38, 0.27, -0.46); });
        p.hole(0, -0.16, 0.13); p.line(c => { c.moveTo(0, 0.14); c.lineTo(0, 0.5); });
      } },
    heart: { mode: 2, face: 1, pulse: 1, fx: 3, fp: [0, -0.1, 0.62, 1], tip: 'Tap it.',
      draw(p) {
        p.solid(c => { c.moveTo(0, 0.82); c.bezierCurveTo(-1.28, 0.0, -0.62, -0.98, 0, -0.34); c.bezierCurveTo(0.62, -0.98, 1.28, 0.0, 0, 0.82); });
        p.line(c => { c.moveTo(-0.52, -0.3); c.quadraticCurveTo(-0.44, -0.5, -0.24, -0.5); });
      } },
    umbrella: { mode: 2, face: 1, pulse: 0, sway: 0.14, fx: 4, fp: [0, 0, 0, 0], tip: 'Tap to twirl it.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.9, -0.05); c.bezierCurveTo(-0.85, -1.0, 0.85, -1.0, 0.9, -0.05); c.quadraticCurveTo(0.68, -0.27, 0.45, -0.05);
          c.quadraticCurveTo(0.22, -0.27, 0, -0.05); c.quadraticCurveTo(-0.22, -0.27, -0.45, -0.05); c.quadraticCurveTo(-0.68, -0.27, -0.9, -0.05); });
        p.line(c => { c.moveTo(0, -0.76); c.quadraticCurveTo(-0.3, -0.5, -0.45, -0.05); });
        p.line(c => { c.moveTo(0, -0.76); c.quadraticCurveTo(0.3, -0.5, 0.45, -0.05); });
        p.line(c => { c.moveTo(0, -0.95); c.lineTo(0, -0.76); });
        p.line(c => { c.moveTo(0, -0.12); c.lineTo(0, 0.72); c.arc(0.15, 0.72, 0.15, Math.PI, 0, true); });
      } },
    mushroom: { mode: 3, face: 1, fx: 7, fp: [0, -0.45, 0, 0], tip: 'Tap it.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.22, 0.05); c.quadraticCurveTo(-0.28, 0.5, -0.38, 0.88); c.lineTo(0.38, 0.88); c.quadraticCurveTo(0.28, 0.5, 0.22, 0.05); c.closePath(); });
        p.solid(c => { c.moveTo(-0.86, 0.02); c.bezierCurveTo(-0.86, -1.02, 0.86, -1.02, 0.86, 0.02); c.quadraticCurveTo(0, 0.2, -0.86, 0.02); });
        p.hole(-0.4, -0.36, 0.13); p.hole(0.3, -0.5, 0.11); p.hole(0.08, -0.2, 0.08); p.hole(0.55, -0.17, 0.07);
      } },
    cat: { mode: 3, face: 1, fx: 0, fp: [0, 0, 0, 0], tip: 'Tap it.',
      draw(p) {
        p.tri([-0.7, -0.05], [-0.64, -0.9], [-0.18, -0.42]); p.tri([0.7, -0.05], [0.64, -0.9], [0.18, -0.42]);
        p.oval(0, 0.14, 0.74, 0.62);
        p.hole(-0.29, 0.02, 0.11); p.hole(0.29, 0.02, 0.11); p.dot(-0.29, 0.02, 0.035); p.dot(0.29, 0.02, 0.035);
        p.tri([-0.07, 0.24], [0.07, 0.24], [0, 0.33]);
        p.line(c => { c.moveTo(0, 0.33); c.quadraticCurveTo(-0.1, 0.47, -0.22, 0.38); });
        p.line(c => { c.moveTo(0, 0.33); c.quadraticCurveTo(0.1, 0.47, 0.22, 0.38); });
        for (const s of [-1, 1]) { p.line(c => { c.moveTo(s * 0.38, 0.27); c.lineTo(s * 0.95, 0.17); }); p.line(c => { c.moveTo(s * 0.38, 0.34); c.lineTo(s * 0.95, 0.42); }); }
      } },
    robot: { mode: 3, face: 1, fx: 3, fp: [0, -0.93, 0.03, 0.4], tip: 'Tap it.',
      draw(p) {
        p.line(c => { c.moveTo(0, -0.9); c.lineTo(0, -0.7); }); p.dot(0, -0.92, 0.055);
        p.box(-0.48, -0.7, 0.96, 0.6); p.hole(-0.22, -0.44, 0.1); p.hole(0.22, -0.44, 0.1);
        p.line(c => { c.moveTo(-0.24, -0.22); c.lineTo(0.24, -0.22); });
        p.box(-0.1, -0.1, 0.2, 0.12);
        p.box(-0.84, 0.06, 0.18, 0.46); p.box(0.66, 0.06, 0.18, 0.46);
        p.box(-0.58, 0.02, 1.16, 0.56); p.line(c => { c.rect(-0.3, 0.14, 0.6, 0.26); }); p.dot(-0.15, 0.27, 0.04); p.dot(0.05, 0.27, 0.04);
        p.box(-0.42, 0.58, 0.26, 0.34); p.box(0.16, 0.58, 0.26, 0.34);
      } },
    dog: { mode: 3, face: 1, fx: 0, fp: [0, 0, 0, 0], tip: 'Tap it.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.46, -0.6); c.bezierCurveTo(-1.08, -0.66, -1.02, 0.28, -0.74, 0.4); c.quadraticCurveTo(-0.56, 0.05, -0.44, -0.3); c.closePath(); });
        p.solid(c => { c.moveTo(0.46, -0.6); c.bezierCurveTo(1.08, -0.66, 1.02, 0.28, 0.74, 0.4); c.quadraticCurveTo(0.56, 0.05, 0.44, -0.3); c.closePath(); });
        p.oval(0, -0.06, 0.58, 0.62);
        p.oval(0, 0.3, 0.33, 0.25);
        p.hole(-0.24, -0.2, 0.085); p.hole(0.24, -0.2, 0.085); p.dot(-0.24, -0.2, 0.03); p.dot(0.24, -0.2, 0.03);
        p.solid(c => { c.ellipse(0, 0.17, 0.11, 0.075, 0, 0, TAU); }); p.dot(0, 0.17, 0.07);
        p.line(c => { c.moveTo(0, 0.25); c.lineTo(0, 0.34); });
        p.solid(c => { c.moveTo(-0.08, 0.36); c.quadraticCurveTo(0, 0.66, 0.08, 0.36); c.closePath(); });
      } },
    tree: { mode: 4, face: 1, sway: 0.05, fx: 6, fp: [0, 0, 0, 0], tip: 'Tap to shake it.',
      draw(p) {
        p.solid(c => { c.moveTo(-0.11, 0.3); c.quadraticCurveTo(-0.1, 0.7, -0.22, 0.92); c.lineTo(0.22, 0.92); c.quadraticCurveTo(0.1, 0.7, 0.11, 0.3); c.closePath(); });
        p.oval(-0.36, -0.06, 0.38, 0.36); p.oval(0.36, -0.06, 0.38, 0.36); p.oval(0, -0.5, 0.44, 0.42); p.oval(0, 0.02, 0.34, 0.3);
      } },
    house: { mode: 4, face: 1, sway: 0, fx: 5, fp: [0.52, -0.86, 0, 0], tip: 'Tap it.',
      draw(p) {
        p.box(0.42, -0.84, 0.2, 0.5);
        p.tri([-0.94, -0.1], [0, -0.88], [0.94, -0.1]);
        p.box(-0.72, -0.1, 1.44, 0.98);
        p.line(c => { c.rect(-0.14, 0.38, 0.3, 0.5); }); p.dot(0.1, 0.64, 0.025);
        for (const x of [-0.56, 0.3]) p.line(c => { c.rect(x, 0.06, 0.28, 0.26); c.moveTo(x + 0.14, 0.06); c.lineTo(x + 0.14, 0.32); c.moveTo(x, 0.19); c.lineTo(x + 0.28, 0.19); });
      } },
  };

  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // A picture with no creature of its own (the daily ones, the bigger book, anything a visitor drew) still gets an ending:
  // the dust gathers into the picture itself, soft-filled and outlined, which floats, sways, twirls when tapped and drifts up.
  const GENERIC = { mode: 2, face: 1, pulse: 0, sway: 0.1, fx: 3, fp: [0, 0, 1.12, 0.6], tip: 'Tap to twirl it.' };
  function drawGrid(c, g) {
    const h = g.length, w = g[0].length, u = 1.8 / Math.max(w, h), x0 = -w * u / 2, y0 = -h * u / 2, at = (x, y) => y >= 0 && y < h && x >= 0 && x < w && g[y][x] === 1;
    c.fillStyle = 'rgba(255,255,255,.34)'; c.strokeStyle = '#fff'; c.lineWidth = Math.min(0.034, u * 0.3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      const px = x0 + x * u, py = y0 + y * u;
      c.fillRect(px, py, u + 0.002, u + 0.002);
      c.beginPath();                                    // only the edges that face a blank square: the outline of the picture
      if (!at(x, y - 1)) { c.moveTo(px, py); c.lineTo(px + u, py); }
      if (!at(x, y + 1)) { c.moveTo(px, py + u); c.lineTo(px + u, py + u); }
      if (!at(x - 1, y)) { c.moveTo(px, py); c.lineTo(px, py + u); }
      if (!at(x + 1, y)) { c.moveTo(px + u, py); c.lineTo(px + u, py + u); }
      c.stroke();
    }
  }

  const cache = {};
  function sampler(name, grid) {
    const own = !!SHAPES[name]; if (!own) name = 'grid:' + grid.map(r => r.join('')).join('/');
    if (cache[name]) return cache[name];
    if (!own) for (const k of Object.keys(cache)) if (k.indexOf('grid:') === 0) delete cache[k];       // keep one drawn picture, not every one ever played
    const S = 256, K = 118, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.translate(S / 2, S / 2); c.scale(K, K); c.lineWidth = 0.034; c.lineJoin = 'round'; c.lineCap = 'round';
    if (own) SHAPES[name].draw(pen(c)); else drawGrid(c, grid);
    const d = c.getImageData(0, 0, S, S).data, cum = new Float32Array(S * S); let tot = 0;
    for (let i = 0; i < S * S; i++) { tot += d[i * 4 + 3]; cum[i] = tot; }
    return (cache[name] = { cum, tot, S, K });
  }
  function pick(sm, r) {
    const v = r() * sm.tot; let lo = 0, hi = sm.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sm.cum[m] < v) lo = m + 1; else hi = m; }
    return [((lo % sm.S) + r() - sm.S / 2) / sm.K, (Math.floor(lo / sm.S) + r() - sm.S / 2) / sm.K];
  }

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_from; layout(location=1) in vec2 a_to; layout(location=2) in vec4 a_seed; layout(location=3) in float a_kind;
uniform vec2 u_res, u_pos, u_c0; uniform vec4 u_fp; uniform int u_mode, u_fx;
uniform float u_t, u_m, u_ang, u_flip, u_size, u_ph, u_burst, u_alpha, u_dpr, u_pw, u_age, u_wag, u_sq, u_sway;
out float v_a; out float v_hot;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main(){
  vec2 L = a_to, wo = vec2(0.0); float al = 1.0, ps = 1.0;
  if (u_mode == 0) { float w = smoothstep(0.35, -1.0, L.x); L.y += sin(u_ph * 6.5 + L.x * 3.2) * u_wag * (1.0 + 1.7 * u_burst) * w; }
  else if (u_mode == 1) { L += 0.012 * u_burst * vec2(sin(u_t * 47.0 + a_seed.x * 6.283), cos(u_t * 53.0 + a_seed.y * 6.283)); }
  else if (u_mode == 2) { L *= 1.0 + 0.13 * u_pw; }
  else if (u_mode == 3) { L.y = 0.9 - (0.9 - L.y) * (1.0 - u_sq); L.x *= 1.0 + u_sq * 0.8; }
  else { L.x += (sin(u_t * 1.3) * u_sway + sin(u_t * 19.0) * 0.035 * u_burst) * (0.92 - L.y); }
  L += 0.009 * vec2(sin(u_t * 2.1 + a_seed.x * 40.0), cos(u_t * 2.6 + a_seed.y * 40.0));
  if (a_kind > 0.5) {
    float age = fract(u_t * (0.3 + 0.45 * a_seed.x) + a_seed.z);
    if (u_fx == 1) {            // bubbles from the mouth, rising whatever way the fish points
      L = u_fp.xy; wo = vec2(sin(age * 7.0 + a_seed.y * 6.283) * (6.0 + 22.0 * age) + (a_seed.y - 0.5) * 30.0 * age, -age * (40.0 + 80.0 * a_seed.x));
      al = (1.0 - age) * step(0.9, a_seed.w) * 1.2; ps = 2.3;
    } else if (u_fx == 2) {     // exhaust
      float a2 = fract(u_t * (1.2 + 1.5 * a_seed.x) + a_seed.z);
      L = u_fp.xy + vec2((a_seed.y - 0.5) * 0.3, 0.0);
      wo = vec2((a_seed.y - 0.5) * a2 * u_size * (0.25 + 0.5 * u_burst), a2 * u_size * (0.25 + 1.9 * u_burst));
      al = (1.0 - a2) * u_burst * 1.3; ps = 1.9;
    } else if (u_fx == 3) {     // sparks thrown out on each beat
      float g = a_seed.x * 6.283; L = u_fp.xy + vec2(cos(g), sin(g) * 0.9) * (u_fp.z + u_age * (0.5 + 0.9 * a_seed.y) * u_fp.w);
      al = (1.0 - u_age) * (1.0 - u_age); ps = 1.3;
    } else if (u_fx == 4) {     // rain, and none of it under the umbrella
      vec2 q = vec2((a_seed.x - 0.5) * 3.6, -1.9 + age * 3.4);
      al = (abs(q.x) < 0.95 && q.y > -0.6) ? 0.0 : 0.6; L = vec2(0.0); wo = q * u_size; ps = 1.15;
    } else if (u_fx == 5) {     // chimney smoke
      L = u_fp.xy + vec2((a_seed.y - 0.5) * 0.16, 0.0);
      wo = vec2(sin(age * 5.0 + a_seed.y * 6.283) * (5.0 + 26.0 * age) + (a_seed.w - 0.5) * 70.0 * age + age * age * 60.0, -age * u_size * (0.45 + 0.4 * a_seed.x));
      al = (1.0 - age) * (0.32 + 0.7 * u_burst); ps = 2.0 + age * 3.0;
    } else if (u_fx == 6) {     // leaves: a few all the time, a shower when shaken
      wo = vec2(sin(age * 6.0 + a_seed.y * 6.283) * 18.0, age * u_size * 1.5);
      al = (1.0 - age) * (0.22 + 1.0 * u_burst) * step(a_to.y, 0.2); ps = 1.9;
    } else if (u_fx == 7) {     // spores
      L = u_fp.xy + vec2((a_seed.y - 0.5) * 1.3, 0.0); wo = vec2(sin(age * 4.0 + a_seed.x * 6.283) * 14.0, -age * u_size * 0.9);
      al = (1.0 - age) * 0.65 * step(0.45, a_seed.w); ps = 1.4;
    } else al = 0.0;
  }
  L.x *= u_flip;
  vec2 W = u_pos + rot(u_ang) * (L * u_size) + wo;
  float mi = clamp(u_m * 1.7 - a_seed.w * 0.7, 0.0, 1.0), e = mi * mi * (3.0 - 2.0 * mi);
  vec2 d = a_from - u_c0; vec2 n = d / (length(d) + 0.001), tg = vec2(-n.y, n.x);
  float arc = sin(3.14159 * e);
  vec2 P = mix(a_from, W, e) + n * arc * (18.0 + 64.0 * a_seed.x) + tg * arc * (a_seed.y - 0.5) * 170.0;
  if (a_kind > 0.5) al *= e;
  gl_Position = vec4(P.x / u_res.x * 2.0 - 1.0, 1.0 - P.y / u_res.y * 2.0, 0.0, 1.0);
  gl_PointSize = u_dpr * ps * (1.3 + 2.4 * a_seed.z * a_seed.z) * (1.0 + (1.0 - e) * 0.9);
  v_a = al * u_alpha * (0.3 + 0.7 * a_seed.x); v_hot = a_seed.y;
}`;
  const FS = `#version 300 es
precision mediump float; in float v_a; in float v_hot; out vec4 o;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.08, d) * v_a;
  vec3 c = mix(vec3(0.91, 0.486, 0.18), vec3(1.0, 0.86, 0.62), v_hot * v_hot * 0.85); o = vec4(c * a, a * 0.55); }`;
  const UNIFORMS = ['res', 'pos', 'c0', 'fp', 'mode', 'fx', 't', 'm', 'ang', 'flip', 'size', 'ph', 'burst', 'alpha', 'dpr', 'pw', 'age', 'wag', 'sq', 'sway'];

  let cv = null, gl = null, prog = null, U = {}, vao = null, buf = null, run = null;

  function setup() {
    if (gl) return true;
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    cv.setAttribute('aria-hidden', 'true');
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { cv = null; return false; }
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (err) { console.warn('picture puzzles: animation off:', err.message); gl = null; cv = null; return false; }
    for (const k of UNIFORMS) U[k] = gl.getUniformLocation(prog, 'u_' + k);
    vao = gl.createVertexArray(); buf = gl.createBuffer();
    return true;
  }

  function stop(finished) {
    if (!run) return;
    const r = run; run = null;
    cancelAnimationFrame(r.raf);
    window.removeEventListener('pointerdown', r.onDown, true); window.removeEventListener('pointermove', r.onMove, true);
    window.removeEventListener('resize', r.onResize);
    if (cv && cv.parentNode && !r.freeze) cv.parentNode.removeChild(cv);
    if (r.o.onGhost) r.o.onGhost(1);
    if (r.o.onDone) r.o.onDone(!!finished);
  }

  function startHop(s, height, dx) { s.hopT = 0; s.hopH = height * s.size; s.hopX0 = s.p[0]; s.hopDX = dx; s.hopDur = 0.36 + 0.3 * height; }

  function play(o) {
    if (calm && !o.force) return false;
    if (!o.grid || !o.grid.length) return false;
    const shape = SHAPES[o.name] || GENERIC;
    stop(false);
    if (!setup()) return false;
    const r = rng(o.seed || 20270101), N = o.n || (coarse ? 14000 : 24000), sm = sampler(o.name, o.grid);
    const g = o.grid, h = g.length, w = g[0].length, R = o.rect, inked = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x]) inked.push([x, y]);
    if (!inked.length) return false;
    const data = new Float32Array(N * 9);
    for (let i = 0; i < N; i++) {
      const c = inked[Math.floor(r() * inked.length)], t = pick(sm, r);
      data.set([R.x + (c[0] + r()) * R.cell, R.y + (c[1] + r()) * R.cell, t[0], t[1], r(), r(), r(), r(), i > N * 0.9 ? 1 : 0], i * 9);
    }
    document.body.appendChild(cv);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[0, 2, 0], [1, 2, 8], [2, 4, 16], [3, 1, 32]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 36, a[2]); });

    const bw = w * R.cell, bh = h * R.cell, VW = window.innerWidth, VH = window.innerHeight;
    // The creature gathers where the person can see all of it: the board is often part-way below the screen's edge
    // (David 2027-01-01: "they start a little low on the screen"). Small enough to fit, and clear of every edge.
    const size = Math.max(30, Math.min(Math.min(bw, bh) * 0.5, VH * 0.3, VW * 0.42));
    const clampTo = (v, lo, hi) => (hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    const home = [clampTo(R.x + bw / 2, size * 1.1, VW - size * 1.1), clampTo(R.y + bh / 2, size * 1.15, VH - size * 1.2)];
    const s = run = { o, N, shape, freeze: o.freeze != null, t: 0, last: 0, raf: 0, m: 0, back: 0,
      c0: [R.x + bw / 2, R.y + bh / 2], p: home.slice(), home, size,
      face: shape.face, fx: shape.face, pitch: 0, speed: 0, burst: 0, ph: 0, alpha: 1, idle: 0, leaving: false, ptr: null, ptrAge: 99,
      beat: 0, pw: 0, age: 1, kick: 0, launched: false, launchAt: T_MORPH + 2.6, vy: 0, count: '', ang2: 0, spin: -1,
      hopT: -1, hopH: 0, hopX0: 0, hopDX: 0, hopDur: 0.5, rest: 0, land: 9, sq: 0, dir: 0 };
    s.onMove = ev => { s.ptr = [ev.clientX, ev.clientY]; s.ptrAge = 0; };
    s.onDown = ev => {
      s.ptr = [ev.clientX, ev.clientY]; s.ptrAge = 0; if (s.t < T_MORPH * 0.8 || s.leaving) return;
      const dx = ev.clientX - s.p[0], dy = ev.clientY - s.p[1], near = Math.hypot(dx, dy) < s.size * 1.05, mode = shape.mode;
      s.idle = 0;
      if (mode === 0 && near) { s.burst = 1; s.speed = shape.level ? 380 : 560; s.face = dx > 0 ? -1 : 1; if (!shape.level) { s.fx = s.face * 0.35; s.pitch = dy > 0 ? -0.45 : 0.45; } s.ptr = null; s.ptrAge = 99; }
      if (mode === 1 && !s.launched) s.launchAt = Math.min(s.launchAt, s.t);
      if (mode === 2 && near) { if (shape.pulse) { s.beat = 0; s.kick = 1; } else if (s.spin < 0) s.spin = 0; }
      if (mode === 3 && near && s.hopT < 0) { startHop(s, 0.75, 0); s.burst = 1; s.beat = 0; }
      if (mode === 4 && near) s.burst = 1;
    };
    s.onResize = () => stop(false);
    if (!s.freeze) {
      window.addEventListener('pointerdown', s.onDown, true); window.addEventListener('pointermove', s.onMove, true); window.addEventListener('resize', s.onResize);
      const loop = now => { if (run !== s) return; const dt = Math.min(0.05, s.last ? (now - s.last) / 1000 : 0.016); s.last = now;
        step(s, dt); if (run !== s) return; render(s); s.raf = requestAnimationFrame(loop); };
      s.raf = requestAnimationFrame(loop);
    } else { for (let t = 0; t < o.freeze && run === s; t += 1 / 60) step(s, 1 / 60); if (run === s) render(s); }
    return true;
  }

  function step(s, dt) {
    const W = window.innerWidth, H = window.innerHeight, o = s.o, sh = s.shape, mode = sh.mode;
    s.t += dt; s.ptrAge += dt;
    const ease = x => x * x * (3 - 2 * x);
    s.m = Math.min(1, s.t / T_MORPH) * (1 - ease(Math.min(1, s.back)));
    if (o.onGhost) o.onGhost(1 - 0.88 * Math.min(1, s.m * 1.6));
    if (s.t < T_MORPH * 0.75) return;                       // still gathering
    s.idle += dt;
    s.burst = Math.max(0, s.burst - dt * (mode === 1 ? 0 : 1.4));
    const goAway = () => { if (!s.leaving) { s.leaving = true; if (o.onText) o.onText('away'); } };
    s.beat += dt; if (s.beat > 1.15) s.beat = 0;
    s.age = Math.min(1, s.beat / 0.9);

    if (mode === 0) {
      if (s.idle > 9 || s.t > 45) goAway();
      let tx, ty, sp;
      if (s.leaving) { tx = s.p[0] + s.face * 2000; ty = s.p[1]; sp = sh.level ? 300 : 420; }
      else if (s.ptr && s.ptrAge < 3 && Math.hypot(s.ptr[0] - s.p[0], s.ptr[1] - s.p[1]) > s.size * 0.7) { tx = s.ptr[0]; ty = s.ptr[1]; sp = 150; }
      else { tx = W / 2 + Math.cos(s.t * 0.31) * W * 0.3; ty = Math.min(H * 0.55, s.home[1]) + Math.sin(s.t * 0.47) * H * 0.18; sp = sh.level ? 60 : 80; }
      const dx = tx - s.p[0], dy = ty - s.p[1];
      if (s.burst < 0.3 && Math.abs(dx) > s.size * 0.45) s.face = dx >= 0 ? 1 : -1;      // a fish turns round; it does not swim up a wall
      s.fx += (s.face - s.fx) * Math.min(1, dt * 5);
      s.speed += (sp - s.speed) * Math.min(1, dt * (s.speed > sp ? 1.6 : 2.5));
      if (sh.level) {                                     // things that float stay on their waterline and rock
        s.pitch = Math.sin(s.t * 1.8) * sh.level * (1 + s.burst);
        s.p[0] += s.fx * s.speed * dt; s.p[1] = s.home[1] + Math.sin(s.t * 1.8 + 1.2) * s.size * 0.035;
      } else {
        const wantPitch = Math.max(-0.7, Math.min(0.7, Math.atan2(dy, Math.abs(dx) + 1)));
        s.pitch += Math.max(-1.5 * dt, Math.min(1.5 * dt, wantPitch - s.pitch));
        s.p[0] += s.fx * Math.cos(s.pitch) * s.speed * dt; s.p[1] += Math.sin(s.pitch) * Math.abs(s.fx) * s.speed * dt;
        if (!s.leaving) s.p[1] = Math.max(s.size * 0.5, Math.min(H - s.size * 0.5, s.p[1]));
      }
      s.ph += dt * (0.55 + s.speed / 95);
      if (s.leaving && (s.p[0] < -s.size * 1.6 || s.p[0] > W + s.size * 1.6)) return stop(true);
    } else if (mode === 1) {
      const left = s.launchAt - s.t;
      if (!s.launched) {
        s.burst = Math.max(0.06, Math.min(0.55, 0.55 - left * 0.2));
        const c = left > 1.7 ? '3' : left > 0.85 ? '2' : left > 0 ? '1' : 'go';
        if (c !== s.count) { s.count = c; if (o.onText) o.onText(c); }
        if (left <= 0) s.launched = true;
      } else {
        s.burst = Math.min(1, s.burst + dt * 2.5); s.vy -= (500 + 900 * Math.min(1, (s.t - s.launchAt))) * dt; s.p[1] += s.vy * dt;
        s.p[0] += Math.sin(s.t * 3.0) * 6 * dt;
        if (s.p[1] < -s.size * 3.2) return stop(true);
      }
    } else if (mode === 2) {
      const pl = x => (x >= 0 ? Math.exp(-x * 13) : 0);
      s.kick = Math.max(0, s.kick - dt * 2.5);
      s.pw = sh.pulse ? pl(s.beat) + 0.7 * pl(s.beat - 0.3) + s.kick * 0.9 : 0;
      if (s.spin >= 0) { s.spin += dt / 0.9; if (s.spin >= 1) s.spin = -1; }
      s.ang2 = Math.sin(s.t * 1.1) * (sh.sway || 0) + (s.spin >= 0 ? ease(s.spin) * TAU : 0);
      if (s.idle > 8 || s.t > 40) goAway();
      if (s.leaving) { s.vy -= 150 * dt; s.p[1] += s.vy * dt; s.p[0] += Math.sin(s.t * 1.7) * 26 * dt; s.alpha = Math.max(0, s.alpha - dt * 0.28);
        if (s.alpha <= 0 || s.p[1] < -s.size * 1.5) return stop(true); }
      else if (!sh.pulse) s.p[1] = s.home[1] + Math.sin(s.t * 1.4) * s.size * 0.04;
    } else if (mode === 3) {
      if (s.idle > 8 || s.t > 40) { goAway(); if (!s.dir) s.dir = s.p[0] < W / 2 ? -1 : 1; }
      if (s.hopT < 0) {
        s.rest += dt; s.land += dt;
        s.sq = 0.2 * Math.exp(-s.land * 9) + Math.sin(s.t * 2.2) * 0.022;
        if (s.leaving) { if (s.rest > 0.1) startHop(s, 0.5, s.dir * s.size * 1.5); }
        else if (s.rest > 2.3) startHop(s, 0.2, 0);
      } else {
        s.hopT += dt / s.hopDur; const u = Math.min(1, s.hopT);
        s.p[1] = s.home[1] - 4 * s.hopH * u * (1 - u); s.p[0] = s.hopX0 + s.hopDX * u; s.sq = -0.08 * Math.sin(Math.PI * u);
        if (u >= 1) { s.hopT = -1; s.rest = 0; s.land = 0; s.p[1] = s.home[1]; }
      }
      if (s.leaving && (s.p[0] < -s.size * 1.5 || s.p[0] > W + s.size * 1.5)) return stop(true);
    } else {
      if (s.idle > 8 || s.t > 40) goAway();
      if (s.leaving) { s.back += dt / 1.8; if (s.back >= 1) return stop(true); }     // the dust settles back into the picture
    }
  }

  function render(s) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight, sh = s.shape, mode = sh.mode;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform2f(U.res, W, H); gl.uniform2f(U.pos, s.p[0], s.p[1]); gl.uniform2f(U.c0, s.c0[0], s.c0[1]);
    gl.uniform4f(U.fp, sh.fp[0], sh.fp[1], sh.fp[2], sh.fp[3]); gl.uniform1i(U.mode, mode); gl.uniform1i(U.fx, sh.fx);
    gl.uniform1f(U.t, s.t); gl.uniform1f(U.m, s.m);
    gl.uniform1f(U.ang, mode === 0 ? s.pitch * (s.fx >= 0 ? 1 : -1) : mode === 2 ? s.ang2 : 0);
    gl.uniform1f(U.flip, mode === 0 ? s.fx : 1);
    gl.uniform1f(U.size, s.size); gl.uniform1f(U.ph, s.ph); gl.uniform1f(U.burst, s.burst); gl.uniform1f(U.alpha, s.alpha);
    gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.pw, s.pw); gl.uniform1f(U.age, s.age);
    gl.uniform1f(U.wag, sh.wag || 0); gl.uniform1f(U.sq, s.sq); gl.uniform1f(U.sway, sh.sway || 0);
    gl.drawArrays(gl.POINTS, 0, s.N);
  }

  window.PPAlive = { has: n => !!SHAPES[n], tip: n => (SHAPES[n] || GENERIC).tip, names: () => Object.keys(SHAPES), play, stop: () => stop(false), playing: () => !!run, calm };
})();
