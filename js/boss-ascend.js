/* ============================================================
   ĐỘT PHÁ CẢNH GIỚI — màn thắng trận (vẽ canvas)
   Mốc thời gian (ms): tụ khí → rạn bình cảnh → thiên lôi → bùng nổ → dư âm
   ============================================================ */
(function () {
  "use strict";

  const T = {
    GATHER: 600,   // bắt đầu hút linh khí
    CRACK: 2100,   // bình cảnh rạn nứt
    BOLTS: [2450, 2750, 3000], // ba đạo thiên lôi
    BURST: 3200,   // đột phá
    RISE: 3450,    // thầy đầu tiên đứng dậy
    RISE_GAP: 180,
    RISE_MS: 650,
    END: 5000      // trả lại nút bấm
  };

  function create(api) {
    const { ctx, clamp } = api;
    const ease = k => 1 - Math.pow(1 - k, 3);
    const ramp = (el, a, b) => clamp((el - a) / (b - a), 0, 1);
    const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

    /* ---------- nhân vật cử động: ghép từ các lớp trong assets/hero/ ---------- */
    const K = 196 / 450; // đổi toạ độ SVG (400×500, chân ở y=476) sang toạ độ nhân vật
    const X = v => (v - 200) * K, Y = v => (v - 476) * K;
    /* khớp nối tay trái: vai → khuỷu → cổ tay (toạ độ SVG) */
    const SHOULDER = [150, 268], ELBOW = [137, 308], WRIST = [126, 368];
    const rot = (p, c, a) => {
      const dx = p[0] - c[0], dy = p[1] - c[1], cs = Math.cos(a), sn = Math.sin(a);
      return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs];
    };

    /* dáng tại thời điểm el: vận công → chịu thiên kiếp → bật dậy → ăn mừng lặp lại */
    function moves(el, now) {
      const m = { jump: 0, sx: 1, sy: 1, dx: 0, head: 0, upper: 0, elbow: 0, hand: 0, armR: 0, tassel: Math.sin(now / 420) * .08, face: "" };
      if (api.reduced()) return Object.assign(m, { upper: 2.3, elbow: .15, hand: .15, armR: -.28, tassel: 0, face: "joy" });
      if (el < T.GATHER) return m;
      if (el < T.CRACK) {
        const k = ease(ramp(el, T.GATHER, T.GATHER + 500));
        m.upper = .45 * k; m.elbow = .12 * k; m.armR = .22 * k; m.sy = 1 + Math.sin(now / 260) * .014; m.face = "calm";
      } else if (el < T.BURST) {
        const k = ramp(el, T.CRACK, T.BURST);
        m.upper = .45 + .20 * k; m.elbow = .12 + .13 * k; m.armR = .22 + .12 * k;
        m.dx = Math.sin(now / 17) * 2.4 * k; m.head = Math.sin(now / 23) * .04 * k;
        m.sy = 1 - .07 * k; m.sx = 1 + .05 * k; m.face = "strain";
      } else {
        const up = ease(ramp(el, T.BURST, T.BURST + 260));
        const wave = ramp(el, T.BURST + 260, T.BURST + 600);
        /* cả tay vung thẳng lên cao, khuỷu hơi đưa, bàn tay vẫy quanh cổ tay */
        m.upper = .65 + (2.30 - .65) * up + Math.sin(now / 420) * .10 * wave;
        m.elbow = .25 + (.15 - .25) * up + Math.sin(now / 230) * .16 * wave;
        m.hand = .15 * up + Math.sin(now / 145) * .18 * wave;
        m.armR = .34 + (-.28 - .34) * up + Math.sin(now / 150) * .12 * wave;
        m.head = Math.sin(now / 330) * .07 * wave;
        m.face = "joy";
        const c = ((el - T.BURST) % 1500) / 1500; // một nhịp: nhảy → tiếp đất nhún → đứng vẫy
        if (c < .42) {
          const a = Math.sin(c / .42 * Math.PI);
          m.jump = a * 30; m.sy = 1 + .07 * a; m.sx = 1 - .04 * a;
        } else if (c < .58) {
          const a = Math.sin((c - .42) / .16 * Math.PI);
          m.sy = 1 - .11 * a; m.sx = 1 + .08 * a;
        } else if (c > .68) m.face = "open";
        m.tassel = Math.sin(now / 130) * .3 - m.jump * .012;
      }
      return m;
    }

    function layer(img, px, py, angle) {
      ctx.save();
      if (angle) { ctx.translate(X(px), Y(py)); ctx.rotate(angle); ctx.translate(-X(px), -Y(py)); }
      ctx.drawImage(img, -200 * K, -476 * K, 400 * K, 500 * K);
      ctx.restore();
    }

    /* ---------- tay áo liền vai: vẽ trực tiếp, uốn theo góc tay, không có mảnh rời ---------- */
    const INK = "#33201a";
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
    const unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    const M = (g, p) => g.moveTo(X(p[0]), Y(p[1]));
    const L = (g, p) => g.lineTo(X(p[0]), Y(p[1]));
    const Q = (g, c, p) => g.quadraticCurveTo(X(c[0]), Y(c[1]), X(p[0]), Y(p[1]));
    const C = (g, c, d, p) => g.bezierCurveTo(X(c[0]), Y(c[1]), X(d[0]), Y(d[1]), X(p[0]), Y(p[1]));

    /* trùng dải màu của thân trong body.svg, nên chỗ tay áo chồng lên thân không lộ mép */
    function gownPaint() {
      const g = ctx.createLinearGradient(X(118), Y(240), X(300.9), Y(402.9));
      g.addColorStop(0, "#4658a6"); g.addColorStop(.55, "#2d3a78"); g.addColorStop(1, "#1f2856");
      return g;
    }
    function paintSleeve(outline, root) {
      const area = new Path2D(); outline(area);
      root.forEach(p => L(area, p)); // phần khép kín nằm trong thân, không kẻ viền
      area.closePath();
      ctx.fillStyle = gownPaint(); ctx.fill(area);
      return area;
    }
    function inkStroke(outline) {
      ctx.strokeStyle = INK; ctx.lineWidth = 5 * K; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); outline(ctx); ctx.stroke();
    }

    /* tay trái: a = góc giơ ở vai, bend = góc gập khuỷu, wrist = cổ tay đã xoay */
    function leftSleeve(a, bend, wrist, stretch = 1) {
      const elbow = rot(lerp(SHOULDER, ELBOW, stretch), SHOULDER, a);
      const u = unit(elbow, wrist), n = [-u[1], u[0]];
      const end = add(wrist, u, -2), out = add(end, n, 20), inn = add(end, n, -19);
      const t = clamp((a - .15) / 1.9, 0, 1), k = t * t * (3 - 2 * t);
      const neck = [165.5, 243.5];                              // điểm trên viền vai của thân
      const c0 = lerp([149, 249], [157, 240], k);               // tay hạ: trùng đúng đường vai
      const cap = lerp([137, 262], [149, 235], k);              // bắp vai nhô lên khi giơ tay
      const pit = lerp([155, 297], [135, 300], clamp(a / .7, 0, 1)); // nách
      const side = rot([-.96, -.24], [0, 0], a + bend / 2);
      const outline = g => {
        M(g, neck); Q(g, c0, cap);
        C(g, add(cap, unit(c0, cap), 24 - 8 * k), add(out, u, -(50 - 18 * k)), out);
        Q(g, add(end, u, 5), inn);
        Q(g, add(elbow, side, -19), pit);
      };
      const area = paintSleeve(outline, [[163, 283], [162, 252]]);

      /* nẹp vàng ở cổ tay áo */
      ctx.save();
      ctx.clip(area);
      const top = add(end, u, -10), g = ctx.createLinearGradient(X(top[0]), Y(top[1]), X(end[0]), Y(end[1]));
      g.addColorStop(0, "#ffe08a"); g.addColorStop(1, "#eaa62e");
      ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 3.5 * K;
      ctx.beginPath();
      M(ctx, add(top, n, 32)); Q(ctx, add(top, u, 5), add(top, n, -32));
      L(ctx, add(add(end, u, 20), n, -32)); L(ctx, add(add(end, u, 20), n, 32));
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();

      inkStroke(outline);
    }

    /* tay phải: khuỷu xoay theo a, còn vai và nách gắn cố định vào thân */
    function rightSleeve(a) {
      const R = (p, k) => rot(p, [256, 262], a * (k === undefined ? 1 : k));
      const outline = g => {
        M(g, [234.5, 243.5]); Q(g, [253, 249], [265, 263]);
        Q(g, [273, 272], R([276, 286]));
        L(g, R([292, 258])); L(g, R([322, 272]));
        Q(g, R([312, 318]), R([288, 330]));
        Q(g, R([262, 336], .6), [248, 304]);
      };
      paintSleeve(outline, [[237, 283], [238, 252]]);
      inkStroke(outline);
    }

    /* mắt nhắm / cười / nghiến răng và miệng, vẽ đè lên lớp đầu */
    function face(kind) {
      if (!kind) return;
      const skin = "#FEDFC7", ink = "#21141A";
      const oval = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(X(x), Y(y), rx * K, ry * K, 0, 0, 6.29); ctx.fill(); };
      const line = (pts, curve) => {
        ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[1]));
        if (curve) ctx.quadraticCurveTo(X(pts[2]), Y(pts[3]), X(pts[4]), Y(pts[5]));
        else for (let i = 2; i < pts.length; i += 2) ctx.lineTo(X(pts[i]), Y(pts[i + 1]));
        ctx.stroke();
      };
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = ink; ctx.lineWidth = 4.6 * K;
      if (kind !== "open") {
        ctx.fillStyle = skin; oval(175, 172, 18, 11.5); oval(225, 172, 18, 11.5);
        for (const d of [-1, 1]) {
          const cx = 200 + d * 25;
          if (kind === "joy") line([cx - 12, 175, cx, 159, cx + 12, 175], true);
          else if (kind === "calm") line([cx - 12, 170, cx, 181, cx + 12, 170], true);
          else line([cx + d * 11, 164, cx - d * 8, 172, cx + d * 11, 179]);
        }
      }
      if (kind === "joy" || kind === "open") {
        ctx.fillStyle = skin; oval(201, 211, 17, 9);
        ctx.fillStyle = "#A83A44"; ctx.strokeStyle = "#6C2A28"; ctx.lineWidth = 3 * K;
        ctx.beginPath(); ctx.moveTo(X(185), Y(204));
        ctx.quadraticCurveTo(X(200), Y(209), X(216), Y(203));
        ctx.quadraticCurveTo(X(212), Y(228), X(200), Y(228));
        ctx.quadraticCurveTo(X(188), Y(227), X(185), Y(204));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (kind === "strain") {
        ctx.fillStyle = skin; oval(201, 211, 17, 9);
        ctx.strokeStyle = "#9A453E"; ctx.lineWidth = 3.6 * K;
        line([187, 212, 193, 207, 200, 212, 207, 207, 214, 212]);
      }
    }

    /* vẽ tại gốc = chỗ đặt chân; trả false nếu hình chưa tải xong để vẽ hình tĩnh thay thế */
    function drawHero(el, now) {
      const im = api.hero();
      if (!im || !Object.keys(im).every(n => im[n].complete && im[n].naturalWidth)) return false;
      const m = moves(el, now);
      ctx.save();
      ctx.fillStyle = "rgba(20,12,34," + (.45 - m.jump * .006).toFixed(3) + ")";
      ctx.beginPath(); ctx.ellipse(0, Y(474), (96 - m.jump) * K, 12 * K, 0, 0, 6.29); ctx.fill();
      ctx.translate(m.dx, -m.jump);
      ctx.scale(m.sx, m.sy);
      const headTurn = fn => {
        ctx.save(); ctx.translate(X(200), Y(232)); ctx.rotate(m.head); ctx.translate(-X(200), -Y(232)); fn(); ctx.restore();
      };
      // cổ tay: gập khuỷu trước rồi mới xoay cả tay quanh vai, để bàn tay khớp với cổ tay áo
      const wrist = rot(rot(WRIST, ELBOW, m.elbow), SHOULDER, m.upper);
      headTurn(() => layer(im.hairback));
      layer(im.body);
      ctx.save(); ctx.translate((wrist[0] - WRIST[0]) * K, (wrist[1] - WRIST[1]) * K);
      layer(m.upper > 1.3 && im.armwave ? im.armwave : im.armhand, WRIST[0], WRIST[1], m.upper + m.elbow + m.hand);
      ctx.restore();
      leftSleeve(m.upper, m.elbow, wrist);
      rightSleeve(m.armR);
      headTurn(() => { layer(im.head); face(m.face); layer(im.tassel, 130.6, 71.5, m.tassel); });
      layer(im.armright, 256, 262, m.armR);
      ctx.restore();
      return true;
    }

    /* chỗ đứng sau khi đột phá: nhân vật ở trên, ba thầy ở dưới;
       màn ngang thấp thì ba thầy đứng hàng bên trái nhân vật */
    function layout(scene, textBottom, H) {
      const cx = scene.x0 + scene.stageW / 2;
      const room = Math.max(80, scene.bottom - textBottom);
      if (H < 520) {
        const hs = Math.max(.25, Math.min(room / 292, scene.stageW / 560, 1.7));
        const feet = textBottom + room / 2 + 110 * hs;
        const ts = hs * .85, sp = Math.max(112 * ts, 84); // tối thiểu để bảng tên không đè nhau
        return {
          hero: { x: cx, y: feet, s: hs },
          teachers: [3, 2, 1].map(n => ({ x: cx - sp * n - 24 * hs, y: feet + 16 * ts, s: ts }))
        };
      }
      const hs = Math.max(.25, Math.min((room - 34) / 400, scene.stageW / 330, 1.6));
      const ts = hs * .72;
      const top = textBottom + Math.max(0, room - 34 - 400 * hs) / 2;
      const feet = top + 250 * hs;
      const sp = Math.min(scene.stageW * .31, 175 * ts);
      return {
        hero: { x: cx, y: feet, s: hs },
        teachers: [-1, 0, 1].map(n => ({ x: cx + sp * n, y: feet + 150 * hs, s: ts }))
      };
    }

    /* trượt từ chỗ đứng lúc đánh tới chỗ đột phá rồi bay lên */
    function pose(el, scene, to, now) {
      const from = { x: scene.px, y: scene.groundY, s: scene.s };
      const k = ease(ramp(el, 0, 700));
      const lift = ease(ramp(el, T.GATHER, T.CRACK)) * 24;
      const bob = el > T.GATHER ? Math.sin(now / 420) * 4 : 0;
      const s = from.s + (to.s - from.s) * k;
      const gy = from.y + (to.y - from.y) * k;
      return {
        x: from.x + (to.x - from.x) * k,
        y: gy - (lift + bob) * s,
        groundY: gy,
        s
      };
    }

    function shake(el) {
      let a = 0;
      if (el > T.CRACK && el < T.BURST) a = 2 + 3 * ramp(el, T.CRACK, T.BURST);
      for (const b of T.BOLTS) if (el >= b && el < b + 180) a = 9 * (1 - (el - b) / 180);
      if (el >= T.BURST && el < T.BURST + 420) a = 12 * (1 - (el - T.BURST) / 420);
      return { x: Math.sin(el * .11) * a, y: Math.cos(el * .137) * a * .7 };
    }

    function ellipseRing(x, y, rx, col, lw, alpha) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(x, y, rx, rx * .28, 0, 0, 6.29); ctx.stroke();
    }

    /* pháp trận dưới chân */
    function formation(el, now, p) {
      const k = ease(ramp(el, 200, 1100));
      if (k <= 0) return;
      const gold = el >= T.BURST;
      const col = gold ? "#FFD257" : "#7FE9FF";
      const R = 112 * p.s * k * (gold ? 1.18 : 1);
      const x = p.x, y = p.groundY + 4 * p.s;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ellipseRing(x, y, R, col, 2.5, .9);
      ellipseRing(x, y, R * .82, col, 1.2, .65);
      ellipseRing(x, y, R * .42, col, 1.5, .55);
      const spin = now / 1400;
      ctx.globalAlpha = .75; ctx.strokeStyle = col; ctx.lineWidth = 1.4;
      for (let tri = 0; tri < 2; tri++) {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const a = spin * (tri ? -1 : 1) + tri * .785 + i * 1.5708;
          const px = x + Math.cos(a) * R * .82, py = y + Math.sin(a) * R * .82 * .28;
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = col;
      for (let i = 0; i < 12; i++) {
        const a = -spin * .7 + i * .5236;
        ctx.globalAlpha = .9;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * R * .91, y + Math.sin(a) * R * .91 * .28, 2.6 * p.s, 0, 6.29);
        ctx.fill();
      }
      ctx.restore();
    }

    /* cột sáng xuyên trời lúc đột phá */
    function pillar(el, p) {
      if (el < T.BURST) return;
      const k = ease(ramp(el, T.BURST, T.BURST + 260));
      const settle = ramp(el, T.BURST + 500, T.END);
      const w = (150 - 70 * settle) * p.s * k;
      const a = .85 - .55 * settle;
      const g = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
      g.addColorStop(0, "rgba(255,190,60,0)");
      g.addColorStop(.35, "rgba(255,210,87," + (a * .6).toFixed(3) + ")");
      g.addColorStop(.5, "rgba(255,250,225," + a.toFixed(3) + ")");
      g.addColorStop(.65, "rgba(255,210,87," + (a * .6).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,190,60,0)");
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g;
      ctx.fillRect(p.x - w, 0, w * 2, p.groundY + 6 * p.s);
      ctx.restore();
    }

    /* lớp phía sau nhân vật */
    function drawBack(el, now, p, W, H) {
      /* trời tối lại để hiệu ứng nổi lên */
      const dim = .6 * ramp(el, 0, 600) * (1 - .45 * ramp(el, T.BURST, T.END));
      ctx.fillStyle = "rgba(5,6,18," + dim.toFixed(3) + ")";
      ctx.fillRect(-20, -20, W + 40, H + 40);
      formation(el, now, p);
      pillar(el, p);

      const cy = p.y - 105 * p.s;
      const power = ramp(el, T.GATHER, T.BURST);
      if (power <= 0) return;
      const gold = el >= T.BURST;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      /* tia hào quang xoay sau lưng */
      if (gold) {
        const k = ease(ramp(el, T.BURST, T.BURST + 500));
        const reach = Math.max(W, H) * k;
        ctx.globalAlpha = .17;
        ctx.fillStyle = "#FFD257";
        for (let i = 0; i < 14; i++) {
          const a = now / 5200 + i * (6.283 / 14);
          ctx.beginPath(); ctx.moveTo(p.x, cy);
          ctx.arc(p.x, cy, reach, a, a + .13);
          ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const pulse = 1 + Math.sin(now / 110) * .06;
      const R = (60 + 80 * power) * p.s * pulse;
      const g = ctx.createRadialGradient(p.x, cy, 6, p.x, cy, R);
      g.addColorStop(0, gold ? "rgba(255,244,200,.75)" : "rgba(190,245,255,.6)");
      g.addColorStop(.45, gold ? "rgba(255,196,60,.4)" : "rgba(70,170,255,.32)");
      g.addColorStop(1, "rgba(40,80,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, cy, R, 0, 6.29); ctx.fill();
      ctx.restore();
    }

    function bolt(x0, y0, x1, y1, seed, alpha, s) {
      const pts = [[x0, y0]];
      const N = 11;
      for (let i = 1; i < N; i++) {
        const k = i / N;
        pts.push([x0 + (x1 - x0) * k + (rnd(seed + i) - .5) * 56 * s, y0 + (y1 - y0) * k]);
      }
      pts.push([x1, y1]);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      [[14, "rgba(120,110,255,.35)"], [6, "rgba(160,215,255,.8)"], [2.4, "#FFFFFF"]].forEach(([lw, col]) => {
        ctx.globalAlpha = alpha; ctx.lineWidth = lw * s; ctx.strokeStyle = col;
        ctx.beginPath();
        pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        ctx.stroke();
      });
    }

    /* lớp phía trước nhân vật */
    function drawFront(el, now, p, W, H) {
      const cy = p.y - 105 * p.s;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      /* linh khí xoáy vào đan điền */
      if (el > T.GATHER && el < T.BURST) {
        const power = ramp(el, T.GATHER, T.CRACK);
        const count = Math.round(20 + 55 * power);
        const far = Math.max(W, H) * .58;
        for (let i = 0; i < count; i++) {
          const k = ((el - T.GATHER) / (900 - 350 * power) + rnd(i)) % 1;
          const a = rnd(i + 99) * 6.283 + k * 2.1;
          const d = far * (1 - k) + 14 * p.s;
          const d2 = d + 24 * p.s + 40 * k;
          ctx.globalAlpha = Math.min(1, k * 2.2) * .85;
          ctx.strokeStyle = i % 4 ? "#7FE9FF" : "#FFFDF4";
          ctx.lineWidth = (1 + 2.2 * k) * p.s;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(a - .09) * d2, cy + Math.sin(a - .09) * d2);
          ctx.lineTo(p.x + Math.cos(a) * d, cy + Math.sin(a) * d);
          ctx.stroke();
        }
      }

      /* bình cảnh: lồng sáng rạn dần rồi vỡ */
      if (el > T.CRACK - 300 && el < T.BURST + 500) {
        const grow = ramp(el, T.CRACK, T.BURST - 100);
        const broke = ramp(el, T.BURST, T.BURST + 500);
        const R = 128 * p.s;
        ctx.strokeStyle = "#DDF6FF";
        if (!broke) {
          ctx.globalAlpha = .55 * ramp(el, T.CRACK - 300, T.CRACK); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, cy, R, 0, 6.29); ctx.stroke();
          ctx.globalAlpha = .95; ctx.lineWidth = 2.2;
          for (let i = 0; i < 9; i++) {
            const a = rnd(i + 7) * 6.283;
            let x = p.x + Math.cos(a) * R, y = cy + Math.sin(a) * R;
            ctx.beginPath(); ctx.moveTo(x, y);
            for (let j = 1; j <= Math.ceil(grow * 5); j++) {
              x += (p.x - x) * .11 + (rnd(i * 13 + j) - .5) * 30 * p.s;
              y += (cy - y) * .11 + (rnd(i * 17 + j) - .5) * 30 * p.s;
              ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        } else {
          /* mảnh vỡ văng ra */
          ctx.fillStyle = "#BFEFFF";
          for (let i = 0; i < 26; i++) {
            const a = i * .2417 + rnd(i) * .2;
            const d = R + ease(broke) * (120 + 220 * rnd(i + 3)) * p.s;
            const sz = (6 + 12 * rnd(i + 5)) * p.s * (1 - broke * .5);
            ctx.globalAlpha = 1 - broke;
            ctx.save();
            ctx.translate(p.x + Math.cos(a) * d, cy + Math.sin(a) * d);
            ctx.rotate(a + broke * 5);
            ctx.beginPath(); ctx.moveTo(-sz, sz * .5); ctx.lineTo(0, -sz); ctx.lineTo(sz * .7, sz * .6);
            ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        }
      }

      /* thiên lôi */
      T.BOLTS.forEach((b, n) => {
        const d = el - b;
        if (d < 0 || d > 240) return;
        const alpha = 1 - d / 240;
        const x0 = p.x + [-.34, .36, 0][n] * W;
        bolt(x0, -10, p.x, p.y - 190 * p.s, n * 41 + Math.floor(d / 60) * 7, alpha, Math.max(.7, p.s) * (n === 2 ? 1.5 : 1));
      });

      /* sóng xung kích */
      if (el >= T.BURST) {
        for (let i = 0; i < 3; i++) {
          const k = ramp(el, T.BURST + i * 120, T.BURST + i * 120 + 800);
          if (k <= 0 || k >= 1) continue;
          ctx.globalAlpha = (1 - k) * .9; ctx.lineWidth = 8 * (1 - k) + 1;
          ctx.strokeStyle = i === 1 ? "#7FE9FF" : "#FFE9A3";
          ctx.beginPath(); ctx.arc(p.x, cy, 20 + ease(k) * Math.max(W, H) * .6, 0, 6.29); ctx.stroke();
        }
        /* đom đóm vàng bay lên, giữ mãi để màn thắng không đứng hình */
        for (let i = 0; i < 34; i++) {
          const k = (now / (2600 + 1800 * rnd(i)) + rnd(i + 11)) % 1;
          const x = p.x + (rnd(i + 23) - .5) * 240 * p.s + Math.sin(now / 700 + i) * 8;
          const y = p.groundY - k * 300 * p.s;
          ctx.globalAlpha = Math.sin(k * Math.PI) * .9;
          ctx.fillStyle = i % 3 ? "#FFD257" : "#FFFDF4";
          ctx.beginPath(); ctx.arc(x, y, (1.2 + 2 * rnd(i + 31)) * p.s, 0, 6.29); ctx.fill();
        }
      }
      ctx.restore();

      /* chớp trắng */
      let flash = 0;
      /* chỉ chớp ở đạo lôi đầu và lúc đột phá: tránh nháy dồn dập gây chói mắt */
      const b0 = T.BOLTS[0];
      if (el >= b0 && el < b0 + 130) flash = .32 * (1 - (el - b0) / 130);
      if (el >= T.BURST && el < T.BURST + 380) flash = .92 * (1 - (el - T.BURST) / 380);
      if (flash > 0) {
        ctx.fillStyle = "rgba(255,252,235," + flash.toFixed(3) + ")";
        ctx.fillRect(-20, -20, W + 40, H + 40);
      }
    }

    const rig = { K, X, Y, rot, layer, face, leftSleeve, rightSleeve, SHOULDER, ELBOW, WRIST };
    return { T, layout, pose, shake, drawHero, drawBack, drawFront, rig };
  }

  window.BossAscend = { create, T };
})();
