/* Đoạn "chạy ra tung mũ": CapToss.play(canvas, { onDone }). Cần boss-ascend.js nạp trước. */
(function () {
  "use strict";
  const PARTS = ["hairback", "torso", "armhand", "armwave", "headbare", "cap", "tassel", "armright"];
  const END = 10100, RELEASE = 2870, LAND = 4600;
  /* sau khi mũ rơi lại đầu: bong bóng thoại hiện ra, chữ gõ từng chữ, miệng nhép theo,
     rồi nhân vật chào một nhịp và chạy vụt ra ngoài sân khấu */
  const SPEAK_START = 4800, TYPE_START = 5000, TYPE_END = 7500, EXIT_START = 8200, EXIT_END = 9900;
  const SAY = "Cảm ơn mọi người đã theo dõi hành trình 4 năm đại học của Hoàng! Hẹn gặp mọi người ở lễ tốt nghiệp nhé.";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const soft = k => k * k * (3 - 2 * k);
  const mix = (a, b, k) => a + (b - a) * k;
  const hump = (t, a, b) => Math.sin(ramp(t, a, b) * Math.PI);
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const KK = 196 / 450; // hệ số SVG → toạ độ nhân vật, khớp boss-ascend
  /* giày tĩnh: dựng Path2D một lần dùng mãi, khỏi parse chuỗi path mỗi frame */
  const SHOE_R = new Path2D("M233 457 h-28 q-3 19 12 19 h32 q14 -3 4 -12 q-8 -7 -20 -7 z");
  const SHOE_L = new Path2D("M167 457 h28 q3 19 -12 19 h-32 q-14 -3 -4 -12 q8 -7 20 -7 z");
  let bubbleCache = { key: "", lines: [], tw: 0 }; // cách dòng bong bóng đo 1 lần theo cỡ canvas
  /* tay trái: [mốc ms, góc vai, góc khuỷu, độ vươn] */
  const ARM = [[1500, .75, .4, 1], [1800, .5, .2, 1], [2200, 2.4, 0, 1.3], [2420, 2.4, 0, 1.3],
    [2750, .95, .35, 1.2], [2900, 2.6, 0, 1.3], [3150, 2.3, .15, 1]];

  function arm(t) {
    if (t < 1500) return [.75 + .55 * Math.sin(t / 85), .4, 1];
    for (let i = 1; i < ARM.length; i++) {
      const a = ARM[i - 1], b = ARM[i];
      if (t < b[0]) { const k = soft(ramp(t, a[0], b[0])); return [1, 2, 3].map(j => mix(a[j], b[j], k)); }
    }
    if (t >= EXIT_START) { // chạy ra ngoài: tay trái thả xuống vung theo nhịp chân
      const k = soft(ramp(t, EXIT_START, EXIT_START + 350));
      const wave = [2.3 + Math.sin(t / 150) * .12, .15 + Math.sin(t / 110) * .18, 1];
      const swing = [.75 + .55 * Math.sin(t / 85), .4, 1];
      return [1, 2, 3].map(j => mix(wave[j - 1], swing[j - 1], k));
    }
    return [2.3 + Math.sin(t / 150) * .12, .15 + Math.sin(t / 110) * .18, 1];
  }

  function load(asset) {
    const url = asset || (p => p);
    const im = {};
    return Promise.all(PARTS.map(n => new Promise((ok, fail) => {
      im[n] = new Image();
      im[n].onload = ok;
      im[n].onerror = () => fail(new Error("Không tải được " + n + ".svg"));
      im[n].src = url("assets/hero/" + n + ".svg");
    }))).then(() => {
      /* nung mỗi lớp SVG thành bitmap một lần: vẽ SVG xoay/phóng mỗi frame khiến
         trình duyệt phát lại toàn bộ path lên GPU — bitmap chỉ tốn 1 quad/frame */
      const SS = 3, out = {};
      for (const n of PARTS) {
        const c = document.createElement("canvas");
        c.width = Math.round(400 * KK * SS); c.height = Math.round(500 * KK * SS);
        const g = c.getContext("2d");
        g.scale(SS, SS);
        g.drawImage(im[n], 0, 0, 400 * KK, 500 * KK);
        out[n] = c;
      }
      return out;
    });
  }

  /* vẽ khung hình tại thời điểm t (ms) */
  function render(rig, ctx, im, t, W, H) {
    const { K, X, Y, rot, layer, face, leftSleeve, rightSleeve, SHOULDER, ELBOW, WRIST } = rig;
    const s = Math.min(W / 300, H / 460), ground = H * .9;
    const runIn = 1 - ramp(t, 1350, 1700);
    const runOut = t > EXIT_START ? 1 - ramp(t, EXIT_END - 400, EXIT_END) : 0;
    const running = Math.max(runIn, runOut), phase = t / 85;
    const enterK = Math.sin(ramp(t, 0, 1700) * Math.PI / 2), exitK = soft(ramp(t, EXIT_START, EXIT_END));
    const x = t < EXIT_START ? mix(-90 * s, W / 2, enterK) : mix(W / 2, -90 * s, exitK);
    const jump = Math.abs(Math.sin(phase)) * 7 * running + hump(t, 2830, 3450) * 46 + hump(t, 3650, 4100) * 20;
    const crouch = hump(t, 2400, 2880) + hump(t, 3430, 3650) * .7 + hump(t, LAND, LAND + 260) * .6;
    const sx = 1 + .07 * crouch, sy = 1 - .1 * crouch;
    const lean = .11 * runIn - .11 * runOut - .09 * hump(t, 1400, 1850);
    const toScreen = p => {
      const q = rot([X(p[0]) * sx, Y(p[1]) * sy], [0, 0], lean);
      return [x + q[0] * s, ground - jump * s + q[1] * s];
    };

    const [a, bend, st] = arm(t);
    const elbow0 = [mix(SHOULDER[0], ELBOW[0], st), mix(SHOULDER[1], ELBOW[1], st)];
    const wrist0 = [elbow0[0] + (WRIST[0] - ELBOW[0]) * st, elbow0[1] + (WRIST[1] - ELBOW[1]) * st];
    const wrist = rot(rot(wrist0, elbow0, bend), SHOULDER, a);
    const dir = rot([-.18, .98], [0, 0], a + bend);
    const palm = [wrist[0] + dir[0] * 26, wrist[1] + dir[1] * 26];
    const cheering = t > RELEASE;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(20,12,34,.35)";
    ctx.beginPath(); ctx.ellipse(x, ground, Math.max(20, 96 - jump) * K * s, 12 * K * s, 0, 0, 6.29); ctx.fill();
    for (let i = 0; i < 9; i++) { // bụi khi chạy và phanh
      const born = 300 + i * 165, k = ramp(t, born, born + 450);
      if (k <= 0 || k >= 1) continue;
      const bx = mix(-90 * s, W / 2, Math.sin(ramp(born, 0, 1700) * Math.PI / 2));
      ctx.fillStyle = "rgba(255,240,220," + (.45 * (1 - k)) + ")";
      ctx.beginPath(); ctx.arc(bx - (25 + 30 * k) * s, ground - 8 * k * s, (4 + 9 * k) * s, 0, 6.29); ctx.fill();
    }
    for (let i = 0; i < 9; i++) { // bụi khi chạy ra ngoài
      const born = EXIT_START + 150 + i * 165, k = ramp(t, born, born + 450);
      if (k <= 0 || k >= 1) continue;
      const bx = mix(W / 2, -90 * s, soft(ramp(born, EXIT_START, EXIT_END)));
      ctx.fillStyle = "rgba(255,240,220," + (.45 * (1 - k)) + ")";
      ctx.beginPath(); ctx.arc(bx + (25 + 30 * k) * s, ground - 8 * k * s, (4 + 9 * k) * s, 0, 6.29); ctx.fill();
    }

    /* mũ: trên đầu → vào tay → bay lên → rơi lại đúng đầu */
    const capAt = (pos, angle, flip) => {
      ctx.save(); ctx.translate(pos[0], pos[1]); ctx.rotate(angle); ctx.scale(s, s * flip);
      ctx.drawImage(im.cap, -200 * K, -58 * K, 400 * K, 500 * K);
      ctx.translate((130.6 - 200) * K, (71.5 - 58) * K);
      ctx.rotate(-angle * (t > RELEASE && t < LAND ? .3 : 0) + Math.sin(t / 130) * .3 * (running + .3));
      ctx.drawImage(im.tassel, -130.6 * K, -71.5 * K, 400 * K, 500 * K);
      ctx.restore();
    };

    ctx.save();
    ctx.translate(x, ground - jump * s); ctx.scale(s, s); ctx.rotate(lean); ctx.scale(sx, sy);

    ctx.save(); // hai chân
    ctx.scale(K, K); ctx.translate(-200, -476);
    ctx.strokeStyle = "#33201a"; ctx.lineWidth = 5; ctx.lineJoin = "round";
    [-1, 1].forEach(side => {
      const cx = 200 + side * 19.5;
      const dx = -side * 28 * Math.sin(phase) * running;
      const lift = Math.max(0, -side * Math.cos(phase)) * 24 * running;
      ctx.beginPath();
      ctx.moveTo(cx - 16.5, 390); ctx.lineTo(cx + 16.5, 390);
      ctx.lineTo(cx + dx + 14, 462 - lift); ctx.lineTo(cx + dx - 14, 462 - lift); ctx.closePath();
      ctx.fillStyle = "#343746"; ctx.fill(); ctx.stroke();
      const out = side > 0 || running > 0; // đang chạy thì cả hai mũi giày hướng tới trước
      const shoe = out ? SHOE_R : SHOE_L;
      ctx.save(); ctx.translate(dx + (out && side < 0 ? -39 : 0), -lift);
      ctx.fillStyle = "#1f1b24"; ctx.fill(shoe); ctx.stroke(shoe); ctx.restore();
    });
    ctx.restore();

    const hand = () => {
      ctx.save(); ctx.translate((wrist[0] - WRIST[0]) * K, (wrist[1] - WRIST[1]) * K);
      layer(cheering ? im.armwave : im.armhand, WRIST[0], WRIST[1], a + bend + (cheering ? Math.sin(t / 70) * .18 : 0));
      ctx.restore();
    };
    const raised = a > 1.5;
    layer(im.hairback);
    layer(im.torso);
    if (!raised) { hand(); leftSleeve(a, bend, wrist, st); }
    const rArm = t >= EXIT_START ? .16 + Math.sin(phase + 3.14) * .16
      : cheering ? -.28 + Math.sin(t / 150) * .12 : .16 + Math.sin(phase + 3.14) * .16 * running;
    rightSleeve(rArm);
    layer(im.headbare);
    const speaking = t >= SPEAK_START && t < TYPE_END;
    face(t < 1700 || t >= EXIT_START ? "open" : speaking ? "calm" : t < 2750 ? "calm" : "joy");
    if (speaking) { // miệng nhép theo nhịp gõ chữ
      const flap = Math.abs(Math.sin(t / 95));
      ctx.fillStyle = "#8E2F38"; ctx.strokeStyle = "#6C2A28"; ctx.lineWidth = 3 * K;
      ctx.beginPath();
      ctx.ellipse(X(200), Y(213), (5 + 5 * flap) * K, (1.6 + 6.5 * flap) * K, 0, 0, 6.29);
      ctx.fill(); ctx.stroke();
    }
    layer(im.armright, 256, 262, rArm);
    ctx.restore();

    const onHead = toScreen([200, 58]), inHand = toScreen(palm);
    if (t < 2200) capAt(onHead, lean, 1);
    else if (t >= LAND) capAt(onHead, 0, 1);
    else if (t < RELEASE) {
      const k = soft(ramp(t, 2200, 2420));
      capAt([mix(onHead[0], inHand[0], k), mix(onHead[1], inHand[1], k)], mix(lean, -.5, k), 1);
    }
    if (raised || (t >= 2200 && t < RELEASE)) { // tay cầm mũ nằm trước mũ
      ctx.save();
      ctx.translate(x, ground - jump * s); ctx.scale(s, s); ctx.rotate(lean); ctx.scale(sx, sy);
      hand(); leftSleeve(a, bend, wrist, st);
      ctx.restore();
    }
    if (t >= RELEASE && t < LAND) {
      const k = ramp(t, RELEASE, LAND), from = [W * .24, ground - 200 * s], to = [W / 2, ground - (476 - 58) * K * s];
      const pos = [mix(from[0], to[0], k), mix(from[1], to[1], k) - 4 * (H * .41) * k * (1 - k)];
      capAt(pos, mix(-.5, Math.PI * 4, k), 1 - .55 * Math.abs(Math.sin(k * Math.PI * 3)));
    }

    if (t > RELEASE) { // hoa giấy
      const dt = (t - RELEASE) / 1000, col = ["#FFD257", "#7FE9FF", "#ff7b7b", "#fffdf4"];
      for (let i = 0; i < 70; i++) {
        const vx = (rnd(i) - .5) * 330, vy = -160 - 330 * rnd(i + 5);
        const px = W / 2 + vx * s * (1 - Math.exp(-dt)) + Math.sin(dt * 5 + i) * 7;
        const py = ground - 190 * s + (vy * (1 - Math.exp(-2 * dt)) / 2 + 105 * dt) * s;
        ctx.save(); ctx.translate(px, py); ctx.rotate(dt * 6 * (rnd(i + 9) - .5) + i);
        ctx.globalAlpha = 1 - ramp(t, END - 800, END);
        ctx.fillStyle = col[i % 4]; ctx.fillRect(-4 * s, -2.5 * s, 8 * s, 5 * s * Math.abs(Math.cos(dt * 7 + i)));
        ctx.restore();
      }
    }

    /* bong bóng thoại: bật ra từ đầu nhân vật, chữ gõ từng chữ, biến mất khi bắt đầu chạy ra */
    if (t > SPEAK_START && t < EXIT_START) {
      const pop = soft(ramp(t, SPEAK_START, SPEAK_START + 280));
      if (pop > 0) {
        const fontPx = Math.max(12.5, Math.min(16.5, W * .04));
        ctx.font = "700 " + fontPx + "px 'Be Vietnam Pro', Arial, sans-serif";
        const bKey = Math.round(W) + "|" + fontPx;
        if (bubbleCache.key !== bKey) {
          const maxW = Math.min(340, W * .8) - 28, lines = [];
          let cur = "";
          for (const w of SAY.split(" ")) {
            const cand = cur ? cur + " " + w : w;
            if (cur && ctx.measureText(cand).width > maxW) { lines.push(cur); cur = w; } else cur = cand;
          }
          if (cur) lines.push(cur);
          let tw = 0;
          for (const ln of lines) tw = Math.max(tw, ctx.measureText(ln).width);
          bubbleCache = { key: bKey, lines, tw };
        }
        const lines = bubbleCache.lines, tw = bubbleCache.tw;
        const padX = 14, padY = 10, lh = fontPx * 1.35;
        const bw = tw + padX * 2, bh = lines.length * lh + padY * 2;
        const headTop = toScreen([200, 58]), mouth = toScreen([202, 208]);
        const cx = clamp(mouth[0] + 30 * s, bw / 2 + 10, W - bw / 2 - 10);
        const bottom = Math.max(bh + 10, headTop[1] - 30 * s - 12);
        const shown = Math.floor(ramp(t, TYPE_START, TYPE_END) * SAY.length);
        ctx.save();
        ctx.translate(cx, bottom); ctx.scale(pop, pop);
        ctx.beginPath(); // đuôi bong bóng chĩa xuống miệng
        ctx.moveTo(-12, -2); ctx.lineTo(mouth[0] - cx, mouth[1] - bottom); ctx.lineTo(26, -2); ctx.closePath();
        ctx.fillStyle = "#FFFDF4"; ctx.fill();
        ctx.strokeStyle = "#33201a"; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-bw / 2, -bh, bw, bh, 14); else ctx.rect(-bw / 2, -bh, bw, bh);
        ctx.fillStyle = "#FFFDF4"; ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#173F2A"; ctx.textAlign = "left"; ctx.textBaseline = "top";
        let used = 0;
        lines.forEach((ln, i) => {
          const n = clamp(shown - used, 0, ln.length);
          if (n > 0) ctx.fillText(ln.slice(0, n), -bw / 2 + padX, -bh + padY + i * lh);
          used += ln.length;
        });
        ctx.restore();
      }
    }
  }

  function play(canvas, opts) {
    const o = opts || {}, ctx = canvas.getContext("2d");
    const rig = window.BossAscend.create({ ctx, clamp, reduced: () => false, hero: () => null }).rig;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, t0 = 0, stopped = false;
    load(o.asset).then(im => {
      const tick = now => {
        if (stopped) return;
        t0 = t0 || now;
        const t = still ? END : now - t0;
        /* trần DPR 1.5: canvas phủ kín màn, DPR 2 tốn gấp ~1,8 lần điểm ảnh để vẽ lại mỗi frame */
        const W = canvas.clientWidth, H = canvas.clientHeight, d = Math.min(1.5, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(W * d)) canvas.width = Math.round(W * d);
        if (canvas.height !== Math.round(H * d)) canvas.height = Math.round(H * d);
        ctx.setTransform(d, 0, 0, d, 0, 0);
        render(rig, ctx, im, Math.min(t, END), W, H);
        if (t < END) raf = requestAnimationFrame(tick);
        else if (o.onDone) o.onDone();
      };
      raf = requestAnimationFrame(tick);
    }).catch(e => console.warn(e.message));
    return { stop() { stopped = true; cancelAnimationFrame(raf); } };
  }

  window.CapToss = { play, load, render, END };
})();
