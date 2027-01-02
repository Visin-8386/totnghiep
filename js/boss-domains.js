/* ============================================================
   BA LÃNH ĐỊA của đấu trường — chỉ vẽ, không đổi luật chơi.
   01 Toà án Keynote  (Thầy Hiền)  → nổi giận: PHÁN QUYẾT TỐI CAO
   02 Điện dữ liệu    (Thầy Trí)   → nổi giận: DROP TABLE
   03 Rừng server     (Thầy Wolf)  → nổi giận: HUYẾT NGUYỆT
   Lớp tĩnh (trời, kiến trúc, sàn) được vẽ sẵn vào canvas phụ để nhẹ máy;
   mỗi khung hình chỉ vẽ phần chuyển động.
   ============================================================ */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = x => { const c = clamp(x, 0, 1); return c * c * (3 - 2 * c); };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* trộn 2 màu #rrggbb theo k, trả rgba */
  function mix(a, b, k, alpha) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = sh => Math.round(lerp((pa >> sh) & 255, (pb >> sh) & 255, k));
    return "rgba(" + c(16) + "," + c(8) + "," + c(0) + "," + (alpha == null ? 1 : alpha) + ")";
  }
  function vGrad(g, y0, y1, stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    return gr;
  }
  function poly(g, pts, fill, stroke, lw) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function line(g, x0, y0, x1, y1, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw || 1;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  function box(g, x, y, w, h, r, fill, stroke, lw) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function label(g, txt, x, y, px, col, font, weight) {
    g.font = (weight || 700) + " " + px.toFixed(1) + "px " + (font || "Oswald, 'Be Vietnam Pro', sans-serif");
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = col; g.fillText(txt, x, y);
  }

  function create(deps) {
    const ctx = deps.ctx, IMG = deps.images || {};
    const isReduced = deps.reduced || (() => false);

    /* ---------- quầng sáng vẽ sẵn (tránh tạo gradient mỗi khung) ---------- */
    const sprites = new Map();
    function glowSprite(rgb) {
      let c = sprites.get(rgb);
      if (c) return c;
      c = document.createElement("canvas"); c.width = c.height = 128;
      const g = c.getContext("2d");
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(.35, "rgba(" + rgb + ",.45)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      sprites.set(rgb, c);
      return c;
    }
    function glow(g, x, y, rx, ry, rgb, alpha, add) {
      if (alpha <= .005 || rx <= 0 || ry <= 0) return;
      g.save();
      if (add !== false) g.globalCompositeOperation = "lighter";
      g.globalAlpha *= clamp(alpha, 0, 1);
      g.drawImage(glowSprite(rgb), x - rx, y - ry, rx * 2, ry * 2);
      g.restore();
    }

    /* ---------- bộ đệm lớp tĩnh (LRU, đủ cho cả crossfade 10 lớp của rừng sói) ---------- */
    const cache = new Map();
    const CACHE_MAX = 12;
    function layer(key, v, painter) {
      const full = [
        key, v.W, v.H, Math.round(v.gy), Math.round(v.hud || 0),
        Math.round(v.bx || 0), Math.round(v.stageW || 0), v.dpr
      ].join("|");
      let c = cache.get(full);
      if (c) {
        cache.delete(full);
        cache.set(full, c);
        return c;
      }
      c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(v.W * v.dpr));
      c.height = Math.max(1, Math.round(v.H * v.dpr));
      const g = c.getContext("2d");
      g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      painter(g, v);
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(full, c);
      return c;
    }
    function blit(c, v, alpha, dx, dy) {
      if (alpha <= .005) return;
      ctx.save(); ctx.globalAlpha *= Math.min(1, alpha);
      ctx.drawImage(c, dx || 0, dy || 0, v.W, v.H);
      ctx.restore();
    }
    /* vẽ bản bình thường rồi phủ dần bản nổi giận */
    function crossfade(id, v, painter) {
      if (v.rage < .999) blit(layer(id + "0", v, (g, vv) => painter(g, vv, false)), v, 1);
      if (v.rage > .001) blit(layer(id + "1", v, (g, vv) => painter(g, vv, true)), v, v.rage);
    }

    /* đồng hồ hiểm hoạ: chạy nhanh hơn khi sắp hết giờ trả lời */
    let clock = 0, lastT = 0;
    function tick(v) {
      const dt = clamp(v.t - lastT, 0, .05);
      lastT = v.t;
      clock += dt * (1 + v.urgency * .9);
    }

    /* ---------- nét chung ---------- */
    function crackPath(g, x, y, ang, len, R, depth, squash) {
      let px = x, py = y, a = ang;
      g.moveTo(px, py);
      const n = 5;
      for (let i = 0; i < n; i++) {
        a += (R() - .5) * 1.0;
        px += Math.cos(a) * len / n; py += Math.sin(a) * len / n * squash;
        g.lineTo(px, py);
        if (depth > 0 && R() < .35) {
          crackPath(g, px, py, a + (R() < .5 ? -1 : 1) * (.6 + R() * .6), len * .42, R, depth - 1, squash);
          g.moveTo(px, py);
        }
      }
    }
    function floorCracks(g, v, cx, seed, outer, inner) {
      const R = rng(seed), y = v.gy + 26 * v.k;
      g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath();
      for (let i = 0; i < 11; i++) {
        crackPath(g, cx, y, i / 11 * TAU + R() * .3, (150 + R() * 240) * v.k, R, 2, .3);
      }
      g.strokeStyle = outer; g.lineWidth = 7 * v.k; g.stroke();
      g.strokeStyle = inner; g.lineWidth = 2 * v.k; g.stroke();
    }
    function bolt(x0, y0, x1, y1, seed, w, col, alpha) {
      const R = rng(seed);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.beginPath(); ctx.moveTo(x0, y0);
      const n = 9, len = Math.hypot(x1 - x0, y1 - y0);
      for (let i = 1; i < n; i++) {
        const k = i / n, j = (R() - .5) * len * .14;
        ctx.lineTo(lerp(x0, x1, k) + j, lerp(y0, y1, k) + j * .4);
      }
      ctx.lineTo(x1, y1);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.globalAlpha = alpha * .45; ctx.strokeStyle = col; ctx.lineWidth = w * 4; ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = "#FFF6EE"; ctx.lineWidth = w; ctx.stroke();
      ctx.restore();
    }
    /* đường chân trời + các vạch sàn hội tụ */
    function floorGrid(g, v, col, step, rows) {
      const y0 = v.gy + 4, fh = v.H - y0, vpY = y0 - v.gy * .34, cx = v.W / 2;
      const spread = (v.H - vpY) / (y0 - vpY);
      g.strokeStyle = col; g.lineWidth = 1;
      const n = Math.ceil(v.W / 2 / step) + 1;
      for (let i = -n; i <= n; i++) {
        g.beginPath(); g.moveTo(cx + i * step, y0); g.lineTo(cx + i * step * spread, v.H); g.stroke();
      }
      for (let j = 1; j <= rows; j++) {
        const y = y0 + Math.pow(j / rows, 1.8) * fh;
        g.beginPath(); g.moveTo(0, y); g.lineTo(v.W, y); g.stroke();
      }
      return { y0, fh, vpY, cx, spread };
    }

    /* =========================================================
       01 · TOÀ ÁN KEYNOTE — Thầy Hiền
       ========================================================= */
    function hallBack(g, v, angry) {
      const W = v.W, gy = v.gy, k = v.k;
      g.fillStyle = vGrad(g, 0, gy, angry
        ? ["#0B0205", "#2A0509", "#6E0F10", "#C23A14"]
        : ["#120813", "#2E1220", "#572632", "#9C5A34"]);
      g.fillRect(0, 0, W, v.H);

      /* vòm cửa cao phía xa, sáng từ bên trong */
      const n = Math.max(5, Math.round(W / (150 * k))) | 1;
      const pitch = W / n, aw = pitch * .56, ah = gy * .66;
      for (let i = 0; i < n; i++) {
        const x = pitch * (i + .5), top = gy - ah + Math.abs(i - (n - 1) / 2) * 6 * k;
        g.beginPath();
        g.moveTo(x - aw / 2, gy); g.lineTo(x - aw / 2, top + aw / 2);
        g.arc(x, top + aw / 2, aw / 2, Math.PI, 0); g.lineTo(x + aw / 2, gy); g.closePath();
        g.fillStyle = vGrad(g, top, gy, angry
          ? ["rgba(255,120,40,.62)", "rgba(190,24,14,.4)", "rgba(40,0,0,.1)"]
          : ["rgba(255,206,122,.42)", "rgba(190,100,70,.22)", "rgba(40,10,20,.06)"]);
        g.fill();
        g.strokeStyle = angry ? "rgba(255,110,50,.5)" : "rgba(232,193,106,.34)"; g.lineWidth = 2 * k; g.stroke();
        line(g, x, top + 4 * k, x, gy, "rgba(20,6,10,.6)", 3 * k);
        line(g, x - aw / 2, top + aw / 2, x + aw / 2, top + aw / 2, "rgba(20,6,10,.6)", 3 * k);
        for (const a of [-.75 * Math.PI, -.25 * Math.PI]) {
          line(g, x, top + aw / 2, x + Math.cos(a) * aw / 2, top + aw / 2 + Math.sin(a) * aw / 2, "rgba(20,6,10,.55)", 2 * k);
        }
      }
      /* sương ấm ở chân vòm */
      g.fillStyle = vGrad(g, gy - 120 * k, gy, ["rgba(255,150,60,0)", angry ? "rgba(255,90,20,.5)" : "rgba(255,190,110,.28)"]);
      g.fillRect(0, gy - 120 * k, W, 120 * k);

      /* xoáy mây thịnh nộ */
      if (angry) {
        const R = rng(11), cx = W / 2, cy = gy * .3;
        g.lineCap = "round";
        for (let i = 0; i < 60; i++) {
          const r = (60 + R() * R() * 620) * k, a = R() * TAU, span = .35 + R() * 1.1;
          g.save(); g.translate(cx, cy); g.scale(1, .5);
          g.strokeStyle = R() < .3 ? "rgba(255,130,40," + (.08 + R() * .18) + ")" : "rgba(8,0,2," + (.22 + R() * .35) + ")";
          g.lineWidth = (4 + R() * 20) * k;
          g.beginPath(); g.arc(0, 0, r, a, a + span); g.stroke();
          g.restore();
        }
      }

      /* cột đá có rãnh hai bên: càng gần mép càng to */
      const cols = W > 760 ? [[.035, 58], [.15, 40]] : [[.015, 36]];
      for (const [fx, wdt] of cols) {
        for (const side of [0, 1]) {
          const w = wdt * k, x = side ? W * (1 - fx) : W * fx;
          const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
          gr.addColorStop(0, "#150A10"); gr.addColorStop(side ? .25 : .75, angry ? "#6A2418" : "#6B4A47"); gr.addColorStop(1, "#150A10");
          g.fillStyle = gr; g.fillRect(x - w / 2, 0, w, gy);
          for (let f = -2; f <= 2; f++) line(g, x + f * w / 6, 0, x + f * w / 6, gy, "rgba(10,3,6,.45)", 2 * k);
          const gold = angry ? "#B5632A" : "#C9A15A";
          for (const [yy, hh, ex] of [[gy - 20 * k, 20 * k, 10], [gy - 30 * k, 10 * k, 5], [gy * .14, 12 * k, 9], [gy * .14 + 12 * k, 7 * k, 4]]) {
            g.fillStyle = gold; g.fillRect(x - w / 2 - ex * k, yy, w + ex * 2 * k, hh);
            g.fillStyle = "rgba(20,6,6,.45)"; g.fillRect(x - w / 2 - ex * k, yy + hh * .6, w + ex * 2 * k, hh * .4);
          }
          if (angry) {
            const R = rng(31 + side + wdt);
            g.beginPath(); crackPath(g, x + (R() - .5) * w * .5, gy * .2, Math.PI / 2, gy * .6, R, 2, 1);
            g.strokeStyle = "rgba(255,120,30,.75)"; g.lineWidth = 2.2 * k; g.stroke();
          }
        }
      }
    }

    function hallFloor(g, v, angry) {
      const W = v.W, k = v.k, y0 = v.gy + 4;
      g.fillStyle = vGrad(g, y0, v.H, angry ? ["#4A130E", "#1E0708", "#080204"] : ["#6A3D34", "#2B151B", "#0B0509"]);
      g.fillRect(0, y0, W, v.H - y0);
      /* gạch cẩm thạch ô bàn cờ theo phối cảnh */
      const step = 74 * k, rows = 7, fh = v.H - y0, vpY = y0 - v.gy * .34, cx = W / 2;
      const at = (i, y) => cx + i * step * ((y - vpY) / (y0 - vpY));
      const n = Math.ceil(W / 2 / step) + 1;
      for (let j = 0; j < rows; j++) {
        const ya = y0 + Math.pow(j / rows, 1.8) * fh, yb = y0 + Math.pow((j + 1) / rows, 1.8) * fh;
        for (let i = -n; i < n; i++) {
          if ((i + j) & 1) continue;
          poly(g, [[at(i, ya), ya], [at(i + 1, ya), ya], [at(i + 1, yb), yb], [at(i, yb), yb]],
            angry ? "rgba(255,120,60,.08)" : "rgba(255,228,196,.085)");
        }
      }
      floorGrid(g, v, angry ? "rgba(255,120,50,.16)" : "rgba(232,193,106,.2)", step, rows);
      /* thảm đỏ viền vàng dẫn vào ghế phán quyết */
      const cw = 58 * k, wide = cw * ((v.H - vpY) / (y0 - vpY));
      poly(g, [[cx - cw, y0], [cx + cw, y0], [cx + wide, v.H], [cx - wide, v.H]], angry ? "rgba(120,8,8,.7)" : "rgba(130,22,30,.62)");
      line(g, cx - cw, y0, cx - wide, v.H, "#C9A15A", 2.5 * k);
      line(g, cx + cw, y0, cx + wide, v.H, "#C9A15A", 2.5 * k);
      /* nẹp vàng chân trời */
      g.fillStyle = angry ? "#FF8A2A" : "#E8C16A"; g.fillRect(0, y0, W, 2.5 * k);
      g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(0, y0 + 2.5 * k, W, 5 * k);
      if (angry) floorCracks(g, v, cx, 7, "rgba(255,90,10,.45)", "#FFD27A");
    }

    /* mắt AI phán quyết: nhắm hờ khi bình thường, mở trừng và dõi theo người chơi khi giận */
    function oracleEye(v, x, y, r) {
      const a = v.rage, t = v.t;
      glow(ctx, x, y, r * 2.2, r * 2.2, a > .5 ? "255,60,20" : "255,196,110", .32 + .24 * a);
      ctx.save(); ctx.translate(x, y);
      const rings = [[1.34, .10, [2, 10]], [1.12, -.16, [26, 12]], [.94, .24, [4, 7]]];
      rings.forEach(([f, sp, dash], i) => {
        ctx.save(); ctx.rotate(t * sp * (1 + a * 4));
        ctx.strokeStyle = mix("#E8C16A", "#FF5A1E", a, .8 - i * .18);
        ctx.lineWidth = (i === 1 ? 5 : 2.5) * v.k;
        ctx.setLineDash(dash.map(d => d * v.k));
        ctx.beginPath(); ctx.arc(0, 0, r * f, 0, TAU); ctx.stroke();
        ctx.restore();
      });
      ctx.setLineDash([]);
      ctx.save(); ctx.rotate(-t * (.07 + a * .25));
      const marks = "§ ĐIỀU 1 § ĐIỀU 2 § ĐIỀU 3 § LUẬT LÀ LUẬT ".split("");
      ctx.font = "700 " + (r * .11).toFixed(1) + "px Oswald, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = mix("#F6DFA6", "#FFC08A", a, .85);
      marks.forEach((ch, i) => {
        ctx.save(); ctx.rotate(i / marks.length * TAU); ctx.fillText(ch, 0, -r * 1.23); ctx.restore();
      });
      ctx.restore();

      const open = lerp(.34, .62, a) + (isReduced() ? 0 : Math.sin(t * 1.3) * .02);
      ctx.beginPath();
      ctx.moveTo(-r * .86, 0);
      ctx.quadraticCurveTo(0, -r * open * 1.5, r * .86, 0);
      ctx.quadraticCurveTo(0, r * open * 1.5, -r * .86, 0);
      ctx.closePath();
      ctx.fillStyle = mix("#1A0C18", "#2A0200", a, .95); ctx.fill();
      ctx.save(); ctx.clip();
      const look = a * -r * .2 + (isReduced() ? 0 : Math.sin(t * .7) * r * .08);
      const ir = r * .46;
      const ig = ctx.createRadialGradient(look, 0, 1, look, 0, ir);
      ig.addColorStop(0, mix("#FFF4D0", "#FFF0A0", a));
      ig.addColorStop(.35, mix("#F2B63D", "#FF6A10", a));
      ig.addColorStop(1, mix("#5A2A10", "#7A0000", a));
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(look, 0, ir, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,236,190,.55)"; ctx.lineWidth = 1.2 * v.k;
      for (let i = 0; i < 12; i++) {
        const an = i / 12 * TAU + t * .2;
        const x1 = look + Math.cos(an) * ir * .42, y1 = Math.sin(an) * ir * .42;
        const x2 = look + Math.cos(an) * ir * .8, y2 = Math.sin(an) * ir * .8;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.fillStyle = "rgba(255,236,190,.8)"; ctx.beginPath(); ctx.arc(x2, y2, 1.8 * v.k, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = "#0B0306";
      ctx.beginPath(); ctx.ellipse(look, 0, ir * lerp(.3, .12, a), ir * lerp(.3, .66, a), 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = mix("#E8C16A", "#FF7A2A", a); ctx.lineWidth = 3.5 * v.k; ctx.stroke();
      ctx.restore();
    }

    function scales(v, x, y, half) {
      const a = v.rage, k = v.k, t = v.t;
      const tilt = isReduced() ? -.1 * a : Math.sin(t * .8) * .03 * (1 - a) + a * (-.13 + Math.sin(t * 4.2) * .05);
      const gold = mix("#F2CF7A", "#FF8A3A", a), dark = mix("#8A6A2E", "#7A2408", a);
      const dx = Math.cos(tilt) * half, dy = Math.sin(tilt) * half;
      ctx.save(); ctx.lineCap = "round";
      line(ctx, x, 0, x, y, dark, 5 * k);
      line(ctx, x - dx, y - dy, x + dx, y + dy, dark, 11 * k);
      line(ctx, x - dx, y - dy - 2 * k, x + dx, y + dy - 2 * k, gold, 5 * k);
      [-1, 1].forEach(side => {
        const ex = x + side * dx, ey = y + side * dy, drop = 62 * k, pw = 34 * k;
        const sway = isReduced() ? 0 : Math.sin(t * 1.4 + side) * (2 + a * 9) * k;
        line(ctx, ex, ey, ex - pw + sway, ey + drop, gold, 1.6 * k);
        line(ctx, ex, ey, ex + pw + sway, ey + drop, gold, 1.6 * k);
        line(ctx, ex, ey, ex + sway, ey + drop, dark, 1.2 * k);
        ctx.fillStyle = gold;
        ctx.beginPath(); ctx.ellipse(ex + sway, ey + drop, pw, 15 * k, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.ellipse(ex + sway, ey + drop, pw, 4 * k, 0, 0, TAU); ctx.fill();
        if (a > .05) glow(ctx, ex + sway, ey + drop - 8 * k, 26 * k, 38 * k, "255,110,20", a * .75);
        ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(ex, ey, 6 * k, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x, y, 11 * k, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function banner(v, x, words, phase) {
      const k = v.k, w = 44 * k, h = Math.min(v.gy * .56, words.length * 28 * k + 48 * k), t = v.t;
      const sway = isReduced() ? 0 : Math.sin(t * (1.1 + v.rage * 3.5) + phase) * (3 + v.rage * 10) * k;
      const y = Math.max(v.gy * .14 + 16 * k, v.hud + 8);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
      ctx.quadraticCurveTo(x + w / 2 + sway * .3, y + h * .5, x + w / 2 + sway, y + h);
      ctx.lineTo(x + sway, y + h - 18 * k);
      ctx.lineTo(x - w / 2 + sway, y + h + (v.rage > .5 ? -12 * k : 0));
      ctx.quadraticCurveTo(x - w / 2 + sway * .3, y + h * .5, x - w / 2, y);
      ctx.fillStyle = mix("#8E1E2A", "#3A0305", v.rage, .96); ctx.fill();
      ctx.strokeStyle = mix("#E8C16A", "#FF7A2A", v.rage); ctx.lineWidth = 2 * k; ctx.stroke();
      ctx.fillStyle = "#E8C16A"; ctx.fillRect(x - w / 2 - 6 * k, y - 4 * k, w + 12 * k, 6 * k);
      words.forEach((ch, i) => label(ctx, ch, x + sway * (i / words.length) * .7, y + 22 * k + i * 26 * k, 18 * k, mix("#F8E3AC", "#FFB27A", v.rage)));
      ctx.restore();
    }

    /* búa phán quyết khổng lồ giáng xuống hai mép sàn */
    function gavel(v, side) {
      const k = v.k, dir = side ? -1 : 1, period = 2.9;
      const p = ((clock + side * period / 2) % period) / period;
      let ang;
      if (p < .5) ang = lerp(.25, 1.15, ease(p / .5));
      else if (p < .58) ang = lerp(1.15, 0, Math.pow((p - .5) / .08, 2));
      else if (p < .74) ang = 0;
      else ang = lerp(0, .25, ease((p - .74) / .26));
      const tx = side ? Math.min(v.W - 30 * k, v.bx + 150 * v.s) : Math.max(30 * k, v.px - 150 * v.s);
      const L = 150 * k, hw = 58 * k, hh = 96 * k, hy = v.gy - hh / 2 + 6 * k;
      ctx.save();
      ctx.globalAlpha = ease((v.rage - .35) / .65);
      ctx.translate(tx - dir * L, hy);
      ctx.rotate(-dir * ang);
      box(ctx, Math.min(0, dir * L), -9 * k, L, 18 * k, 6 * k, "#5A2E14", "#1A0A04", 2 * k);
      const hx = dir * L - hw / 2;
      box(ctx, hx, -hh / 2, hw, hh, 12 * k, "#7A3E1A", "#1A0A04", 3 * k);
      ctx.fillStyle = "rgba(255,190,120,.22)"; ctx.fillRect(hx + 8 * k, -hh / 2 + 4 * k, 9 * k, hh - 8 * k);
      for (const yy of [-hh / 2 + 12 * k, hh / 2 - 24 * k]) {
        ctx.fillStyle = "#F2B63D"; ctx.fillRect(hx - 3 * k, yy, hw + 6 * k, 12 * k);
      }
      ctx.restore();
      if (p >= .58 && p < .86) {
        const q = (p - .58) / .28;
        ctx.save(); ctx.translate(tx, v.gy + 8 * k); ctx.scale(1, .26);
        ctx.globalAlpha = (1 - q) * v.rage;
        ctx.strokeStyle = "#FFC061"; ctx.lineWidth = 10 * k * (1 - q) + 2;
        ctx.beginPath(); ctx.arc(0, 0, (24 + q * 190) * k, 0, TAU); ctx.stroke();
        ctx.restore();
        glow(ctx, tx, v.gy, 100 * k, 34 * k, "255,150,40", (1 - q) * v.rage);
        const R = rng(side + 3);
        ctx.fillStyle = "#FFB45A";
        for (let i = 0; i < 12; i++) {
          const an = -Math.PI * R(), sp = (60 + R() * 120) * k;
          ctx.globalAlpha = (1 - q) * v.rage;
          ctx.fillRect(tx + Math.cos(an) * sp * q, v.gy + Math.sin(an) * sp * q + 90 * k * q * q, 4 * k, 4 * k);
        }
        ctx.globalAlpha = 1;
      }
    }

    function hall(v) {
      const W = v.W, gy = v.gy, k = v.k, a = v.rage, t = v.t, cx = W / 2;
      crossfade("hallB", v, hallBack);

      const er = Math.min(86 * k, gy * .2, W * (v.narrow ? .135 : .17));
      const ey = Math.max(v.safe + er * .9, gy * .34);
      oracleEye(v, cx, ey, er);

      const half = Math.min(W * .38, v.stageW * .44, 300 * k, v.narrow ? W : Math.max(150, W / 2 - 335));
      scales(v, cx, v.narrow ? v.safe + 2 : Math.max(48, ey - er * 1.55), half);

      const bx = W > 760 ? W * .095 : W * .085;
      banner(v, bx, ["L", "U", "Ậ", "T"], 0);
      banner(v, W - bx, ["A", "I"], 1.8);

      /* xích buông xuống khi nổi giận */
      if (a > .05) {
        ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = "#2A1712"; ctx.lineWidth = 4 * k;
        [[.22, .42], [.3, .24], [.7, .28], [.79, .46]].forEach(([fx, len], i) => {
          const L = gy * len * ease(a), sw = isReduced() ? 0 : Math.sin(t * 2.2 + i) * 7 * k;
          for (let y = 0; y < L; y += 13 * k) {
            const x = W * fx + sw * (y / Math.max(1, L));
            ctx.beginPath(); ctx.ellipse(x, y, (i + (y / (13 * k) | 0)) & 1 ? 2 * k : 5 * k, 8 * k, 0, 0, TAU); ctx.stroke();
          }
          glow(ctx, W * fx + sw, L, 14 * k, 14 * k, "255,90,20", .8);
        });
        ctx.restore();
      }

      crossfade("hallF", v, hallFloor);

      /* bục phán quyết + MacBook chiếu mạng nơ-ron */
      const mw = Math.min(v.stageW * .3, 176 * v.s, 340), mh = mw * 643 / 800;
      const base = gy + 2, step = 9 * k;
      for (let i = 0; i < 3; i++) {
        const w = mw * (1.16 - i * .12), y = base - (i + 1) * step;
        box(ctx, cx - w / 2, y, w, step, 2, mix("#3B1A18", "#220605", a), mix("#C9A15A", "#FF7A2A", a), 1.4 * k);
      }
      const mx = cx - mw / 2, my = base - 3 * step - mh * .93;
      glow(ctx, cx, my + mh * .35, mw * .8, mh * .65, a > .5 ? "255,70,20" : "255,200,120", .38);
      if (IMG.macbook && IMG.macbook.complete && IMG.macbook.naturalWidth) ctx.drawImage(IMG.macbook, mx, my, mw, mh);
      const sx = mx + mw * .095, sy = my + mh * .075, sw = mw * .63, sh = mh * .47;
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
      ctx.fillStyle = mix("#081428", "#2A0200", a, .82); ctx.fillRect(sx, sy, sw, sh);
      const node = (l, i) => [sx + sw * (.16 + l * .34), sy + sh * (.2 + i * .3)];
      ctx.strokeStyle = mix("#7FD8FF", "#FF9A3A", a, .6); ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let l = 0; l < 2; l++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const p = node(l, i), q = node(l + 1, j);
        ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
      ctx.fillStyle = mix("#C4EEFF", "#FFD27A", a);
      for (let l = 0; l < 3; l++) for (let i = 0; i < 3; i++) {
        const p = node(l, i), pulse = isReduced() ? 1 : .75 + .25 * Math.sin(t * (4 + a * 6) + l * 2 + i);
        ctx.beginPath(); ctx.arc(p[0], p[1], mw * .017 * (1 + pulse * .4), 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (a > .5) {
        ctx.fillStyle = "rgba(150,10,4," + a * .92 + ")"; ctx.fillRect(sx, sy + sh * .34, sw, sh * .32);
        label(ctx, "PHÁN QUYẾT", sx + sw / 2, sy + sh / 2, mw * .075, "rgba(255,240,220," + a + ")");
      }

      if (a > .05) {
        gavel(v, 0); gavel(v, 1);
        /* bia luật đổ xuống */
        const tabs = ["ĐIỀU 1", "ĐIỀU 2", "ĐIỀU 3", "§"];
        tabs.forEach((txt, i) => {
          const R = rng(90 + i);
          const p = isReduced() ? .3 + i * .1 : (clock * (.13 + R() * .06) + R()) % 1;
          const x = W * [.19, .34, .67, .83][i] + Math.sin(p * 5 + i) * 10 * k;
          const y = -50 * k + p * (gy + 20 * k);
          ctx.save(); ctx.globalAlpha = a * (1 - ease((p - .82) / .18));
          ctx.translate(x, y); ctx.rotate((R() - .5) * .8 + p * (R() < .5 ? -1.4 : 1.4));
          box(ctx, -26 * k, -17 * k, 52 * k, 34 * k, 4 * k, "#6B4A42", "#2A120C", 2.5 * k);
          label(ctx, txt, 0, 1, 12 * k, "#FFD9A0");
          ctx.restore();
        });
        glow(ctx, cx, gy + 22 * k, W * .42, 46 * k, "255,90,10", a * (.5 + (isReduced() ? 0 : .18 * Math.sin(t * 5))));
      }
    }

    /* =========================================================
       02 · ĐIỆN DỮ LIỆU — Thầy Trí
       ========================================================= */
    function dataBack(g, v, angry) {
      const W = v.W, gy = v.gy, k = v.k, cx = W / 2;
      g.fillStyle = vGrad(g, 0, gy, angry
        ? ["#07030F", "#1B0630", "#4A0E45", "#B4224A"]
        : ["#03081A", "#0A1A42", "#12427A", "#2C8DB4"]);
      g.fillRect(0, 0, W, v.H);
      const R = rng(21);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = "rgba(190,235,255," + (.12 + R() * .4) + ")";
        g.fillRect(R() * W, R() * gy * .65, 1.6 * k, 1.6 * k);
      }
      /* hai lớp tháp dữ liệu phía xa */
      [[.5, angry ? "#3A0F35" : "#123A66", 34], [.36, angry ? "#1C0720" : "#0A2246", 52]].forEach(([hf, col, wd], L) => {
        let x = -10;
        while (x < W) {
          const w = (wd * .6 + R() * wd * .7) * k;
          const near = 1 - Math.min(1, Math.abs(x + w / 2 - cx) / (W / 2));
          const h = gy * hf * (.45 + R() * .75) * (1 - near * .35);
          g.fillStyle = col; g.fillRect(x, gy - h, w, h);
          g.fillStyle = angry ? "rgba(255,110,130,.5)" : "rgba(140,225,255,.45)";
          g.fillRect(x, gy - h, w, 1.5 * k);
          for (let yy = gy - h + 7 * k; yy < gy - 8 * k; yy += 9 * k) {
            for (let xx = x + 4 * k; xx < x + w - 5 * k; xx += 8 * k) {
              if (R() < (L ? .18 : .26)) g.fillRect(xx, yy, 3 * k, 2 * k);
            }
          }
          x += w + 5 * k;
        }
      });
      g.fillStyle = vGrad(g, gy - 90 * k, gy, ["rgba(0,0,0,0)", angry ? "rgba(255,50,90,.5)" : "rgba(90,220,255,.38)"]);
      g.fillRect(0, gy - 90 * k, W, 90 * k);

      /* tường rack máy chủ chạy sâu vào trong */
      for (const side of [0, 1]) {
        const dir = side ? -1 : 1, edge = side ? W : 0;
        const depth = Math.min(W * .22, 250 * k), X = q => edge + dir * depth * q;
        const T = q => lerp(gy * .06, gy * .5, q), B = q => lerp(gy + 14 * k, gy - 6 * k, q);
        const bays = 4;
        for (let i = 0; i < bays; i++) {
          const a = i / bays, b = (i + .88) / bays;
          poly(g, [[X(a), T(a)], [X(b), T(b)], [X(b), B(b)], [X(a), B(a)]],
            angry ? "#16040F" : "#06122A", angry ? "rgba(255,80,110,.6)" : "rgba(110,220,255,.5)", 1.5 * k);
          for (let r = 1; r < 13; r++) {
            const f = r / 13;
            const ya = lerp(T(a), B(a), f), yb = lerp(T(b), B(b), f);
            line(g, X(a + .025), ya, X(b - .025), yb, angry ? "rgba(255,120,140,.14)" : "rgba(150,220,255,.14)", 4 * k * (1 - a * .6));
            if (R() < .75) {
              const u = .1 + R() * .8, q = lerp(a, b, u);
              g.fillStyle = angry ? (R() < .75 ? "#FF4466" : "#FFC04A") : (R() < .75 ? "#7FF3FF" : "#8CFFB0");
              g.fillRect(X(q), lerp(ya, yb, u) - 1.5 * k, 5 * k * (1 - q * .5), 3 * k * (1 - q * .5));
            }
          }
        }
      }
    }

    function dataFloor(g, v, angry) {
      const W = v.W, k = v.k, y0 = v.gy + 4, cx = W / 2;
      g.fillStyle = vGrad(g, y0, v.H, angry ? ["#3A0A30", "#16041A", "#040109"] : ["#0F4A78", "#081C3E", "#030916"]);
      g.fillRect(0, y0, W, v.H - y0);
      const R = rng(5);
      for (let i = 0; i < 16; i++) {
        const x = R() * W, w = (8 + R() * 30) * k;
        g.fillStyle = vGrad(g, y0, y0 + 110 * k, [angry ? "rgba(255,70,110,.2)" : "rgba(120,230,255,.2)", "rgba(0,0,0,0)"]);
        g.fillRect(x, y0, w, 110 * k);
      }
      floorGrid(g, v, angry ? "rgba(255,80,120,.32)" : "rgba(110,225,255,.34)", 58 * k, 8);
      g.fillStyle = angry ? "#FF4466" : "#7FE9FF"; g.fillRect(0, y0, W, 2.5 * k);
      if (angry) {
        /* mảng sàn sập, lộ khoảng không đầy dữ liệu rơi */
        const holes = [[-.34, 24, 62], [.31, 40, 78], [-.08, 78, 104], [.46, 14, 40], [-.47, 66, 70]];
        holes.forEach(([fx, dy, r], i) => {
          const Q = rng(40 + i), pts = [], x = cx + fx * W, y = y0 + dy * k;
          for (let j = 0; j < 9; j++) {
            const an = j / 9 * TAU, rr = r * k * (.6 + Q() * .6);
            pts.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr * .3]);
          }
          poly(g, pts, "#010004", "#FF5A7A", 2.5 * k);
          g.fillStyle = "rgba(255,90,140,.55)";
          for (let j = 0; j < 14; j++) g.fillRect(x + (Q() - .5) * r * k, y + (Q() - .5) * r * k * .26, 2 * k, (2 + Q() * 5) * k);
        });
      }
    }

    function gate(v, x, y, r, letter, i) {
      const a = v.rage, t = v.t, k = v.k;
      const col = mix("#7FE9FF", "#FF3D68", a);
      const bob = isReduced() ? 0 : Math.sin(t * 1.2 + i * 2) * 5 * k;
      const jit = isReduced() ? 0 : a * Math.sin(t * 23 + i * 9) * 2 * k;
      ctx.save();
      ctx.translate(x + jit, y + bob);
      glow(ctx, 0, 0, r * 1.9, r * 1.9, a > .5 ? "255,40,90" : "70,200,255", .36);
      const hex = rr => {
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          const an = -Math.PI / 2 + j / 6 * TAU;
          ctx[j ? "lineTo" : "moveTo"](Math.cos(an) * rr, Math.sin(an) * rr);
        }
        ctx.closePath();
      };
      ctx.rotate(a * [-.16, .05, .18][i]);
      hex(r); ctx.fillStyle = mix("#07224A", "#24040F", a, .9); ctx.fill();
      ctx.lineWidth = 4 * k; ctx.strokeStyle = col; ctx.stroke();
      hex(r * .78); ctx.lineWidth = 1.2 * k; ctx.stroke();
      ctx.save(); ctx.rotate(t * (i === 1 ? -.4 : .3) * (1 + a * 3));
      ctx.setLineDash([10 * k, 14 * k]); ctx.lineWidth = 2 * k;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.stroke();
      ctx.restore(); ctx.setLineDash([]);
      label(ctx, a > .6 ? "✕" : letter, 0, 2 * k, r * .86, mix("#E8FBFF", "#FFD0DA", a));
      ctx.restore();
    }

    function sqlPanel(v, cx, y, w, h) {
      const a = v.rage, k = v.k;
      const col = mix("#7FE9FF", "#FF3D68", a);
      glow(ctx, cx, y + h / 2, w * .75, h, a > .5 ? "255,40,90" : "70,200,255", .24);
      box(ctx, cx - w / 2, y, w, h, 8 * k, mix("#041634", "#1C030C", a, .92), col, 1.8 * k);
      ctx.fillStyle = mix("#7FE9FF", "#FF3D68", a, .18); ctx.fillRect(cx - w / 2 + 2, y + 2, w - 4, h * .17);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx - w / 2 + (10 + i * 9) * k, y + h * .095, 2.6 * k, 0, TAU); ctx.fill();
      }
      const rows = a > .5
        ? ["DROP TABLE SINH_VIEN;", "-- đơn nghỉ: TỪ CHỐI", "DELETE FROM DIEM;", "ERROR 1142: DENIED"]
        : ["SELECT * FROM LOP", "WHERE attend = 'YES'", "ORDER BY ten ASC;", "-- 3 tiết · 1 thầy nghỉ"];
      const fs = Math.min(h * .125, w / 15);
      ctx.font = "600 " + fs.toFixed(1) + "px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const typed = a > .5 && !isReduced() ? Math.floor(Math.max(0, v.rageAge - .5) * 34) : 999;
      let used = 0;
      rows.forEach((s, i) => {
        const part = s.slice(0, Math.max(0, typed - used)); used += s.length;
        ctx.fillStyle = i === 3 ? mix("#FFB0B0", "#FFC04A", a) : mix("#CFF3FF", "#FFD5DD", a);
        ctx.fillText(part, cx - w / 2 + 10 * k, y + h * (.3 + i * .19));
      });
    }

    function table(v, x, y, name, cols, i) {
      const k = v.k, a = v.rage, w = 84 * k, h = (18 + cols.length * 13) * k;
      const bob = isReduced() ? 0 : Math.sin(v.t * .9 + i * 2.4) * 6 * k;
      ctx.save(); ctx.translate(x, y + bob); ctx.rotate(a * (i ? .22 : -.2));
      box(ctx, -w / 2, -h / 2, w, h, 5 * k, mix("#0A2450", "#26040F", a, .88), mix("#6FD8FF", "#FF4A70", a), 1.4 * k);
      ctx.fillStyle = mix("#2A7FC8", "#B01E3C", a); ctx.fillRect(-w / 2, -h / 2, w, 15 * k);
      label(ctx, name, 0, -h / 2 + 8 * k, 9 * k, "#fff");
      cols.forEach((c, j) => {
        const fall = a > .5 && j === cols.length - 1 && !isReduced() ? (v.t * .6 + i * .4) % 1 : 0;
        ctx.globalAlpha = 1 - fall;
        label(ctx, c, fall * 14 * k, -h / 2 + (24 + j * 13) * k + fall * 60 * k, 8.5 * k, mix("#BFEAFF", "#FFC2CE", a), "ui-monospace, monospace", 600);
      });
      ctx.restore();
    }

    /* con dấu TỪ CHỐI khổng lồ đóng xuống sàn */
    function stamp(v) {
      const k = v.k, period = 3.2, p = (clock % period) / period, n = Math.floor(clock / period);
      const x = n % 2 ? Math.min(v.W - 70 * k, v.bx + 110 * v.s) : Math.max(70 * k, v.px - 110 * v.s);
      const a = ease((v.rage - .35) / .65);
      let drop;
      if (p < .42) drop = lerp(-1.15, -.55, ease(p / .42));
      else if (p < .5) drop = lerp(-.55, 0, Math.pow((p - .42) / .08, 2));
      else if (p < .64) drop = 0;
      else drop = lerp(0, -1.25, ease((p - .64) / .36));
      const y = v.gy + 6 * k + drop * v.gy;
      if (p >= .5) {
        const q = (p - .5) / .5;
        ctx.save(); ctx.translate(x, v.gy + 20 * k); ctx.scale(1, .34); ctx.rotate(-.18);
        ctx.globalAlpha = a * (1 - ease(q));
        ctx.strokeStyle = "#FF3D5E"; ctx.lineWidth = 7 * k;
        ctx.beginPath(); ctx.arc(0, 0, 76 * k, 0, TAU); ctx.stroke();
        label(ctx, "TỪ CHỐI", 0, 0, 34 * k, "#FF5A74");
        if (q < .4) {
          ctx.lineWidth = 5 * k * (1 - q / .4);
          ctx.beginPath(); ctx.arc(0, 0, (80 + q * 400) * k, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
      box(ctx, -13 * k, -118 * k, 26 * k, 62 * k, 9 * k, "#5A1828", "#1A040A", 2 * k);
      ctx.fillStyle = "#8E2038"; ctx.beginPath(); ctx.arc(0, -124 * k, 22 * k, 0, TAU); ctx.fill();
      box(ctx, -56 * k, -58 * k, 112 * k, 40 * k, 8 * k, "#7A1830", "#FF6A80", 2 * k);
      box(ctx, -66 * k, -18 * k, 132 * k, 18 * k, 4 * k, "#FF3D5E", "#3A0410", 2 * k);
      label(ctx, "TỪ CHỐI", 0, -38 * k, 18 * k, "#FFE4E8");
      ctx.restore();
    }

    function glitch(v) {
      if (isReduced() || v.rage < .6) return;
      const p = (clock % 2.4) / 2.4;
      if (p > .07) return;
      const R = rng(Math.floor(clock * 22)), cv = ctx.canvas;
      for (let i = 0; i < 5; i++) {
        const y = R() * v.gy * .9, h = (4 + R() * 18) * v.k, off = (R() - .5) * 38 * v.k;
        ctx.drawImage(cv, 0, Math.round(y * v.dpr), cv.width, Math.max(1, Math.round(h * v.dpr)), off, y, v.W, h);
        ctx.fillStyle = i & 1 ? "rgba(255,50,100,.22)" : "rgba(60,220,255,.18)";
        ctx.fillRect(off, y, v.W, h);
      }
    }

    function data(v) {
      const W = v.W, gy = v.gy, k = v.k, a = v.rage, t = v.t, cx = W / 2;
      crossfade("dataB", v, dataBack);

      const gr = Math.min(44 * k, gy * .11, W * .085);
      const gapX = v.narrow ? gr * 2.4 : Math.min(gr * 3.3, W * .29, v.stageW * .27);
      const gyG = Math.max(v.safe + gr * 1.15, gr * 1.5 + 30, gy * .25);
      const pw = Math.min(236 * k, v.stageW * .36, W * .6), ph = pw * .44;
      const py = Math.min(gy - ph - 22 * k, Math.max(gyG + gr * 2.1, gy - ph - 70 * k));
      const dip = gr * (v.narrow ? .15 : .7);
      const pos = [[cx - gapX, gyG + dip], [cx, gyG], [cx + gapX, gyG + dip]];

      /* dây quan hệ nối cổng với bảng truy vấn + gói dữ liệu chạy trên dây */
      pos.forEach(([x, y], i) => {
        const mx = x, my = (y + py) / 2, ex = cx + (i - 1) * pw * .28;
        ctx.strokeStyle = mix("#6FD8FF", "#FF4A70", a, .5); ctx.lineWidth = 1.6 * k;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my + 24 * k, ex, py); ctx.stroke();
        const u = isReduced() ? .5 : (t * (.4 + a * .8) + i * .33) % 1, w = 1 - u;
        glow(ctx, w * w * x + 2 * w * u * mx + u * u * ex, w * w * y + 2 * w * u * (my + 24 * k) + u * u * py,
          9 * k, 9 * k, a > .5 ? "255,90,130" : "160,240,255", 1);
      });
      pos.forEach(([x, y], i) => gate(v, x, y, i === 1 ? gr * 1.18 : gr, "ABC"[i], i));

      if (W > 620) {
        table(v, Math.max(70 * k, cx - v.stageW * .47), gy * .46, "SINH_VIEN", ["id  PK", "ho_ten", "attend"], 0);
        table(v, Math.min(W - 70 * k, cx + v.stageW * .47), gy * .5, "DON_NGHI", ["id  PK", "thay_id", "ly_do"], 1);
      }

      if (a > .05 && !isReduced()) {
        const n = Math.floor(clock * 1.7), p = (clock * 1.7) % 1;
        if (p < .3) {
          const R = rng(n), i = n % 3;
          bolt(R() * W, -10, pos[i][0], pos[i][1], n * 7 + Math.floor(t * 30), 1.8 * k,
            i === 1 ? "#FF3D68" : "#B45CFF", a * (1 - p / .3));
        }
      }

      crossfade("dataF", v, dataFloor);
      sqlPanel(v, cx, py, pw, ph);

      /* xung dữ liệu chạy trên sàn về phía người xem */
      const y0 = gy + 4, vpY = y0 - gy * .34, spread = (v.H - vpY) / (y0 - vpY);
      for (let i = -5; i <= 5; i++) {
        const u = isReduced() ? .25 : (t * (.22 + a * .3) + (i + 5) * .173) % 1;
        const y = y0 + u * u * (v.H - y0), f = (y - vpY) / (y0 - vpY);
        glow(ctx, cx + i * 58 * k * Math.min(f, spread), y, 9 * k * f, 4 * k * f, a > .5 ? "255,90,130" : "140,240,255", (1 - u) * .9);
      }

      /* mảnh sàn vỡ trôi ngược lên + con dấu */
      if (a > .05) {
        const R = rng(61);
        for (let i = 0; i < 16; i++) {
          const x = R() * W, sp = .07 + R() * .12, size = (5 + R() * 12) * k;
          const p = isReduced() ? R() : (clock * sp + R()) % 1;
          ctx.save(); ctx.translate(x, gy + 20 * k - p * gy * .9); ctx.rotate(p * 7 + i);
          ctx.globalAlpha = a * (1 - p) * .9;
          poly(ctx, [[-size, -size * .3], [size * .6, -size * .7], [size, size * .5], [-size * .4, size * .8]],
            "#3A0A2C", "#FF5A7A", 1.4 * k);
          ctx.restore();
        }
        stamp(v);
      }
    }

    /* =========================================================
       03 · RỪNG SERVER — Thầy Wolf
       ========================================================= */
    function wolfSky(g, v, angry) {
      const W = v.W, gy = v.gy, k = v.k;
      g.fillStyle = vGrad(g, 0, gy, angry
        ? ["#080102", "#230307", "#55080F", "#A81C18"]
        : ["#040B16", "#0B2032", "#174050", "#4D7C78"]);
      g.fillRect(0, 0, W, v.H);
      const R = rng(77);
      for (let i = 0; i < 130; i++) {
        g.fillStyle = angry ? "rgba(255,170,150," + (.08 + R() * .3) + ")" : "rgba(220,245,255," + (.15 + R() * .6) + ")";
        const r = (R() < .92 ? .8 : 1.7) * k;
        g.beginPath(); g.arc(R() * W, R() * gy * .72, r, 0, TAU); g.fill();
      }
    }
    function wolfRidge(g, v, angry) {
      const W = v.W, gy = v.gy, k = v.k;
      [[.30, angry ? "#3A0A10" : "#1C4350", 3], [.20, angry ? "#27060B" : "#12303C", 9]].forEach(([hf, col, seed]) => {
        const R = rng(seed), pts = [[0, gy]];
        for (let x = 0; x <= W + 60 * k; x += 60 * k) pts.push([x, gy - gy * hf * (.4 + R() * .75)]);
        pts.push([W, gy]);
        poly(g, pts, col);
      });
      g.fillStyle = vGrad(g, gy - 110 * k, gy, ["rgba(0,0,0,0)", angry ? "rgba(255,60,40,.38)" : "rgba(160,230,220,.24)"]);
      g.fillRect(0, gy - 110 * k, W, 110 * k);
    }
    function pine(g, x, base, h, w, col) {
      const pts = [[x, base - h]], tiers = 6;
      for (let i = 1; i <= tiers; i++) {
        const y = base - h + h * .92 * i / tiers, half = w * (.16 + .84 * i / tiers) / 2;
        pts.push([x + half, y], [x + half * .42, y - h * .045]);
      }
      pts.push([x + w * .06, base], [x - w * .06, base]);
      for (let i = tiers; i >= 1; i--) {
        const y = base - h + h * .92 * i / tiers, half = w * (.16 + .84 * i / tiers) / 2;
        pts.push([x - half * .42, y - h * .045], [x - half, y]);
      }
      poly(g, pts, col);
    }
    /* rừng thông: lớp xa dày, lớp gần chỉ ôm hai mép để chừa chỗ cho mặt trăng */
    function wolfPines(g, v, angry, near) {
      const W = v.W, gy = v.gy, k = v.k, R = rng(near ? 15 : 14);
      const col = near ? (angry ? "#0A0103" : "#050F14") : (angry ? "#1A0307" : "#0B212A");
      if (near) {
        const span = Math.min(W * .19, 210 * k);
        for (const side of [0, 1]) {
          for (let i = 0; i < 5; i++) {
            const d = span * i / 5 + (R() - .5) * 14 * k;
            const h = gy * (.82 - i * .11) * (.85 + R() * .28);
            pine(g, side ? W - d : d, gy + 12 * k, h, h * .36, col);
          }
        }
      } else {
        for (let x = -20; x < W + 20; x += (20 + R() * 20) * k) {
          const mid = Math.min(1, Math.abs(x - W / 2) / (W * .34));
          const h = gy * (.14 + .26 * mid) * (.7 + R() * .6);
          pine(g, x, gy + 4 * k, h, h * .42, col);
        }
      }
    }
    function wolfFloor(g, v, angry) {
      const W = v.W, k = v.k, y0 = v.gy + 4;
      g.fillStyle = vGrad(g, y0, v.H, angry ? ["#3C0A0C", "#190406", "#060102"] : ["#1D3B36", "#0C1B1C", "#03080A"]);
      g.fillRect(0, y0, W, v.H - y0);
      const R = rng(8);
      for (let i = 0; i < 90; i++) {
        const y = y0 + 6 * k + R() * R() * (v.H - y0), f = 1 + (y - y0) / (90 * k);
        g.fillStyle = angry ? "rgba(255,90,70," + (.05 + R() * .1) + ")" : "rgba(170,220,200," + (.05 + R() * .1) + ")";
        g.beginPath(); g.ellipse(R() * W, y, (1.5 + R() * 5) * k * f, (.8 + R() * 1.6) * k * f, 0, 0, TAU); g.fill();
      }
      g.strokeStyle = angry ? "#5A1414" : "#2E5A4A"; g.lineWidth = 1.6 * k;
      for (let x = 0; x < W; x += 13 * k) {
        const h = (4 + R() * 11) * k;
        g.beginPath(); g.moveTo(x - 4 * k, y0 + 2); g.lineTo(x - 1 * k, y0 - h); g.lineTo(x + 2 * k, y0 + 2);
        g.lineTo(x + 5 * k, y0 - h * .6); g.stroke();
      }
      g.fillStyle = angry ? "rgba(255,80,60,.65)" : "rgba(150,230,200,.4)"; g.fillRect(0, y0, W, 1.6 * k);
      if (angry) floorCracks(g, v, v.bx, 13, "rgba(255,20,30,.4)", "#FF8A6A");
    }

    function moon(v, x, y, r) {
      const a = v.rage, t = v.t, k = v.k;
      glow(ctx, x, y, r * 2.7, r * 2.7, a > .5 ? "255,30,30" : "170,235,225", .34 + .18 * a);
      if (a > .05 && !isReduced()) {
        /* sóng tru lan ra từ trăng */
        ctx.save(); ctx.strokeStyle = "#FF5A4A";
        for (let i = 0; i < 3; i++) {
          const p = (clock * .55 + i / 3) % 1;
          ctx.globalAlpha = a * (1 - p) * .6; ctx.lineWidth = (4 - p * 3) * k;
          ctx.beginPath(); ctx.arc(x, y, r * (1.05 + p * 1.5), 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      const mg = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
      mg.addColorStop(0, mix("#FFFFF4", "#FF8A5A", a));
      mg.addColorStop(.65, mix("#D8EDE0", "#D81E1E", a));
      mg.addColorStop(1, mix("#9CC4BC", "#6E0410", a));
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = mix("#6A9A94", "#4A0008", a, .24);
      [[-.5, -.2, .2], [.42, -.46, .13], [.5, .3, .22], [-.24, .55, .15], [.08, -.62, .08]].forEach(([dx, dy, rr]) => {
        ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); ctx.fill();
      });
      if (IMG.wolf && IMG.wolf.complete && IMG.wolf.naturalWidth) {
        ctx.save(); ctx.globalAlpha = .68 + .27 * a;
        const ws = r * 1.36;
        ctx.drawImage(IMG.wolf, x - ws / 2, y - ws / 2, ws, ws);
        ctx.restore();
        if (a > .5) {
          for (const ex of [-.2, .2]) {
            glow(ctx, x + ex * r, y - r * .02, r * .17, r * .1, "255,220,80", (a - .5) * 2 * (isReduced() ? 1 : .8 + .2 * Math.sin(t * 7)));
          }
        }
      }
    }

    function terminal(v, x, y, w, h, title, rows, accent) {
      const k = v.k, a = v.rage;
      box(ctx, x, y, w, h, 6 * k, "rgba(3,10,14,.86)", a > .5 ? "#FF4A4A" : accent, 1.4 * k);
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(x + 1.5, y + 1.5, w - 3, 13 * k);
      label(ctx, title, x + w / 2, y + 8 * k, 8.5 * k, "#E8F4F0");
      ctx.font = "600 " + (8 * k).toFixed(1) + "px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      rows.forEach((s, i) => {
        ctx.fillStyle = a > .5 ? "#FF9A90" : "#A8F0C4";
        ctx.fillText(s, x + 7 * k, y + 24 * k + i * 14 * k);
      });
    }

    function wolfEyes(v) {
      const W = v.W, gy = v.gy, k = v.k;
      const spots = [[.07, .74], [.17, .86], [.29, .8], [.64, .84], [.83, .78], [.93, .68], [.12, .52], [.9, .9]];
      spots.forEach(([fx, fy], i) => {
        const born = ease((v.rageAge - .5 - i * .22) / .3) * v.rage;
        if (born <= 0) return;
        const blink = !isReduced() && ((v.t * .7 + i * .37) % 1) > .95 ? .1 : 1;
        const x = W * fx, y = gy * fy, sz = (i % 3 === 0 ? 1.35 : 1) * k;
        for (const side of [-1, 1]) {
          glow(ctx, x + side * 8 * sz, y, 12 * sz, 9 * sz * blink, "255,40,20", born);
          ctx.save(); ctx.globalAlpha = born; ctx.translate(x + side * 8 * sz, y); ctx.rotate(side * -.32);
          ctx.fillStyle = "#FFE27A"; ctx.beginPath(); ctx.ellipse(0, 0, 4.6 * sz, 2 * sz * blink, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
      });
    }

    function claws(v) {
      if (isReduced() || v.rage < .6) return;
      const period = 3.1, n = Math.floor(clock / period), p = (clock % period) / period;
      if (p > .3) return;
      const W = v.W, gy = v.gy, k = v.k, left = n % 2;
      const x0 = W * (left ? .06 : .58), len = Math.min(W * .36, 320 * k);
      const grow = ease(p / .07), fade = 1 - ease((p - .1) / .2);
      ctx.save(); ctx.globalAlpha = fade * v.rage;
      for (let i = 0; i < 3; i++) {
        const sx = x0 + i * 30 * k, sy = gy * .16 + i * 6 * k;
        const ex = sx + len * grow * (left ? 1 : .9), ey = sy + gy * .5 * grow;
        const mx = (sx + ex) / 2 + 26 * k, my = (sy + ey) / 2 - 26 * k;
        const blade = (wd, col) => {
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(mx + wd, my - wd, ex, ey);
          ctx.quadraticCurveTo(mx - wd, my + wd, sx, sy); ctx.fill();
        };
        blade(11 * k, "rgba(255,30,30,.85)");
        blade(3.5 * k, "#FFF0E6");
      }
      ctx.restore();
    }

    function forest(v) {
      const W = v.W, gy = v.gy, k = v.k, a = v.rage, t = v.t;
      crossfade("wolfS", v, wolfSky);

      const grow = 1 + .22 * ease(a);
      const r = Math.min(74 * k, gy * .18, W * (v.narrow ? .135 : .17)) * grow;
      const mx = v.narrow ? W / 2 : W / 2 + v.stageW * .1;
      const myy = Math.max(v.safe + r * .8, r + 40, gy * .34);
      moon(v, mx, myy, r);

      /* mây trôi, nổi giận thì cuồn cuộn */
      const R = rng(4);
      for (let i = 0; i < 7; i++) {
        const sp = (.008 + R() * .012) * (1 + a * 5);
        const x = ((R() + (isReduced() ? 0 : t * sp)) % 1.4 - .2) * W;
        const y = gy * (.08 + R() * .42);
        glow(ctx, x, y, (90 + R() * 110) * k, (14 + R() * 16) * k, a > .5 ? "40,0,4" : "6,22,34", .56, false);
      }

      crossfade("wolfR", v, wolfRidge);

      /* chớp đỏ sau núi: thưa, không loé toàn màn */
      if (a > .05 && !isReduced()) {
        const n = Math.floor(clock / 2.3), p = (clock % 2.3) / 2.3;
        if (p < .11) {
          const Q = rng(n + 2), x = W * (n % 2 ? .12 + Q() * .2 : .7 + Q() * .2);
          bolt(x, 0, x + (Q() - .5) * 120 * k, gy * .72, n * 13 + Math.floor(t * 24), 2 * k, "#FF2A3A", a * (1 - p / .11));
          glow(ctx, x, gy * .4, 190 * k, 200 * k, "255,40,40", a * .3 * (1 - p / .11));
        }
      }

      /* thông nghiêng ngả theo gió (nghiêng cả lớp quanh chân cây) */
      const wind = isReduced() ? 0 : (a * .045 * Math.sin(t * 2.6) + .006 * Math.sin(t * .9));
      const sway = (id, near, f) => {
        const skew = wind * f, dx = skew * gy;
        ctx.save(); ctx.transform(1, 0, -skew, 1, dx, 0);
        if (a < .999) blit(layer(id + "0", v, (g, vv) => wolfPines(g, vv, false, near)), v, 1);
        if (a > .001) blit(layer(id + "1", v, (g, vv) => wolfPines(g, vv, true, near)), v, a);
        ctx.restore();
      };
      sway("wolfP", false, .5);
      for (let i = 0; i < 2; i++) {
        const x = ((i * .55 + (isReduced() ? 0 : t * .012 * (i ? -1 : 1))) % 1 + 1) % 1 * W;
        glow(ctx, x, gy - 26 * k, W * .34, 30 * k, a > .5 ? "150,20,26" : "130,200,196", .34, false);
      }
      sway("wolfN", true, 1);

      if (W > 620) {
        const tw = 140 * k;
        terminal(v, Math.max(8, W / 2 - v.stageW * .57), gy * .42, tw, 70 * k, "cmd.exe",
          a > .5 ? ["C:\\WOLF> del diem.txt", "> RỚT MÔN :(", "> rớt thật đấy"] : ["C:\\WOLF> dir *.exe", "C:\\WOLF> build.bat", "> OK · 0 error"], "#5AA8FF");
        terminal(v, Math.min(W - tw - 8, W / 2 + v.stageW * .37), gy * .5, tw, 70 * k, "root@wolf",
          a > .5 ? ["$ ./wolf --root", "kernel panic", "$ kill -9 sinhvien"] : ["$ sudo make le", "$ chmod +x on_thi.sh", "$ ./wolf --calm"], "#7BF59A");
      }

      crossfade("wolfF", v, wolfFloor);
      if (a > .05) {
        glow(ctx, v.bx, gy + 22 * k, 210 * k, 44 * k, "255,30,30", a * .7);
        wolfEyes(v);
      }

      /* đom đóm mã nhị phân → mưa mã đỏ khi giận */
      const Q = rng(55);
      ctx.font = "700 " + (10 * k).toFixed(1) + "px ui-monospace, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = 0; i < 26; i++) {
        const fx = Q(), fy = Q(), sp = .04 + Q() * .08, ch = Q() < .5 ? "0" : "1";
        if (a < .5) {
          const x = fx * W + (isReduced() ? 0 : Math.sin(t * .5 + i) * 18 * k);
          const y = gy * (.45 + fy * .52) + (isReduced() ? 0 : Math.cos(t * .7 + i * 2) * 10 * k);
          ctx.globalAlpha = (1 - a * 2) * (.35 + .45 * Math.abs(Math.sin(t * 1.6 + i)));
          ctx.fillStyle = "#A8FFCB"; ctx.fillText(ch, x, y);
        } else {
          const p = isReduced() ? fy : (t * sp * 3.4 + fy) % 1;
          ctx.globalAlpha = (a - .5) * 2 * (1 - p) * .8;
          ctx.fillStyle = "#FF5A4A";
          for (let j = 0; j < 3; j++) ctx.fillText((i + j) & 1 ? "1" : "0", fx * W, p * gy - j * 12 * k);
        }
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- API ---------- */
    function prep(v) {
      v.k = clamp(Math.min(v.gy / 390, v.W / 400), .55, 1.75);
      v.narrow = v.W < 700;                  // thanh máu chiếm gần hết bề ngang
      v.safe = v.narrow ? v.hud : 24;        // mép trên an toàn cho kiến trúc trung tâm
      return v;
    }
    const SCENES = [hall, data, forest];
    const TINT = [["28,6,10", "120,10,0"], ["2,8,28", "90,0,40"], ["2,10,16", "90,0,4"]];

    /* phía sau nhân vật */
    function drawBack(d, view) {
      const v = prep(view);
      tick(v);
      ctx.save();
      SCENES[d](v);
      /* tối nhẹ sau HUD trên cùng để chữ luôn đọc được */
      ctx.fillStyle = vGrad(ctx, 0, 150, ["rgba(4,2,8,.55)", "rgba(4,2,8,0)"]);
      ctx.fillRect(0, 0, v.W, 150);
      ctx.restore();
    }

    /* phía trước nhân vật: viền tối, tàn lửa, nhịp tim khi sắp hết giờ, khoảnh khắc lãnh địa vỡ */
    function drawFront(d, view) {
      const v = prep(view), a = v.rage, W = v.W, H = v.H, k = v.k;
      ctx.save();
      if (d === 2) claws(v);
      if (d === 1) glitch(v);
      const edge = a > .5 ? TINT[d][1] : TINT[d][0];
      const reach = Math.max(70, W * .16);
      for (const side of [0, 1]) {
        const gr = ctx.createLinearGradient(side ? W : 0, 0, side ? W - reach : reach, 0);
        const beat = isReduced() ? 0 : v.urgency * a * Math.pow(Math.max(0, Math.sin(v.t * 7)), 6) * .3;
        gr.addColorStop(0, "rgba(" + edge + "," + (.5 + .22 * a + beat) + ")");
        gr.addColorStop(1, "rgba(" + edge + ",0)");
        ctx.fillStyle = gr; ctx.fillRect(side ? W - reach : 0, 0, reach, H);
      }
      if (a > .05 && !isReduced()) {
        const R = rng(101 + d), col = ["255,150,50", "255,90,160", "255,70,50"][d];
        for (let i = 0; i < 22; i++) {
          const x = R() * W, sp = .1 + R() * .22, size = (1.5 + R() * 2.6) * k;
          const p = (clock * sp + R()) % 1;
          glow(ctx, x + Math.sin(p * 9 + i) * 16 * k, v.gy + 40 * k - p * (v.gy + 40 * k), size * 3, size * 3, col, a * (1 - p));
        }
      }
      if (!isReduced() && v.rageAge < .7 && a > 0) {
        const q = v.rageAge / .7, R = rng(5 + d), x = v.bx, y = v.gy - 110 * v.s;
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - q;
        ctx.beginPath();
        for (let i = 0; i < 14; i++) crackPath(ctx, x, y, i / 14 * TAU + R() * .3, Math.max(W, v.gy) * (.25 + .6 * ease(q * 2.4)), R, 1, 1);
        ctx.strokeStyle = "rgba(" + ["255,170,70", "255,120,170", "255,80,70"][d] + ",.6)"; ctx.lineWidth = 5 * k; ctx.stroke();
        ctx.strokeStyle = "#FFF8F0"; ctx.lineWidth = 1.4 * k; ctx.stroke();
        ctx.restore();
        glow(ctx, x, y, 260 * k, 260 * k, "255,235,215", (1 - q) * .7);
      }
      ctx.restore();
    }

    return { drawBack, drawFront, clear: () => cache.clear() };
  }

  window.BossDomains = { create };
})();
