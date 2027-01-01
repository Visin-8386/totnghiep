/* ============================================================
   BOSS-MOVES — vẽ chiêu & va chạm của nhân vật trong Đấu trường
   Phụ thuộc: window.BossMoves.create(env), env gồm ctx, scene(),
   reduced(), clamp, easeOut3, heroFlash, drawStar4, windupMs.
   Không dùng ES module để giữ nguyên cách tải script tĩnh của thiệp.
   ============================================================ */
(function () {
  "use strict";

  const THEME = [
    { accent: "#F2B63D", light: "#FFF3C4", trail: "#B4834C", arc: 72 },  // 0 · ĐÁ LĂN NÚI
    { accent: "#50FFD8", light: "#D9FFF6", trail: "#1EAE96", arc: 82 },  // 1 · CODE BÃO
    { accent: "#50FFD8", light: "#F2FFFB", trail: "#7FE4FF", arc: 0 },   // 2 · QUÉT MẶT
    { accent: "#FF9A3C", light: "#FFE0A3", trail: "#C24617", arc: 128 }, // 3 · NÉM BÓNG 3 ĐIỂM
    { accent: "#FF3131", light: "#FFF1E8", trail: "#FF8A6B", arc: 0 }    // 4 · TIA LAZE KÍNH CẬN
  ];
  const IMPACT_MS = 370; // 90ms hit-stop + 370ms <= 90ms + 380ms trước khi mở câu hỏi mới

  function create(env) {
    const { ctx, scene, reduced, clamp, easeOut3, heroFlash, drawStar4, windupMs } = env;

    function drawAttack(now, anim, pX, pY, bX, groundY, s) {
      const kind = anim.kind || 0;
      const th = THEME[kind] || THEME[0];
      const wu = reduced() ? 0 : windupMs;
      const el = now - anim.t0;
      if (el < wu) {
        if (reduced()) return;
        /* gồng: tia năng lượng hút về đầu bút, một nguồn sáng duy nhất */
        const k = clamp(el / wu, 0, 1);
        const hx = pX + 28 * s, hy = groundY - 62 * s;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * 6.283 + now / 110;
          const d = (1 - k) * 54 * s + 6 * s;
          ctx.globalAlpha = (1 - k * .4) * .62;
          ctx.strokeStyle = i % 2 ? th.light : th.accent;
          ctx.lineWidth = 2 * s; ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(hx + Math.cos(a) * d, hy + Math.sin(a) * d * .75);
          ctx.lineTo(hx + Math.cos(a) * (d - 14 * s), hy + Math.sin(a) * (d - 14 * s) * .75);
          ctx.stroke();
        }
        const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, (10 + 22 * k) * s);
        g.addColorStop(0, th.light); g.addColorStop(.4, th.accent); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = .8 * k; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(hx, hy, (10 + 22 * k) * s, 0, 6.29); ctx.fill();
        ctx.restore();
        return;
      }
      const u = clamp((el - wu) / Math.max(1, anim.dur - wu), 0, 1);
      const k = Math.pow(u, 1.12);
      const hero = heroFlash(u, anim.dur - wu);
      /* chùm tia từ tròng kính tới tròng kính thầy: quét mặt / laze */
      if (kind === 2 || kind === 4) {
        const ox = pX + 7 * s, oy = pY - 66 * s;
        const tx = bX - 8 * s, ty = groundY - 156 * s;
        const ex = ox + (tx - ox) * k, ey = oy + (ty - oy) * k;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        if (kind === 2) {
          const grad = ctx.createLinearGradient(ox, oy, tx + 80 * s, ty);
          grad.addColorStop(0, "rgba(80,255,220,.05)");
          grad.addColorStop(.65, "rgba(80,255,220,.24)");
          grad.addColorStop(1, "rgba(80,255,220,.5)");
          const spread = (10 + 46 * k) * s;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(ox, oy - 4 * s); ctx.lineTo(ex, ey - spread);
          ctx.lineTo(ex, ey + spread); ctx.lineTo(ox, oy + 4 * s);
          ctx.closePath(); ctx.fill();
          if (!reduced()) {
            for (let i = 0; i < 4; i++) {
              const lu = ((now / 220 + i / 4) % 1) * k;
              const lx = ox + (tx - ox) * lu, ly = oy + (ty - oy) * lu;
              ctx.globalAlpha = (1 - lu) * .55;
              ctx.strokeStyle = "#D9FFF6"; ctx.lineWidth = 1.6 * s;
              ctx.beginPath(); ctx.moveTo(lx - 12 * s, ly - 8 * s); ctx.lineTo(lx + 12 * s, ly + 8 * s); ctx.stroke();
            }
          }
          ctx.globalAlpha = 1; ctx.strokeStyle = hero > .2 ? "#FFFFFF" : "#50FFD8";
          ctx.lineWidth = (2.6 + hero * 3) * s;
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
          if (k > .4) {
            const ba = clamp((k - .4) / .6, 0, 1);
            const half = (28 - 8 * ba) * s;
            ctx.strokeStyle = "#F2B63D"; ctx.lineWidth = 2.8 * s;
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(tx + sx * half, ty + sy * (half - 9 * s));
              ctx.lineTo(tx + sx * half, ty + sy * half);
              ctx.lineTo(tx + sx * (half - 9 * s), ty + sy * half);
              ctx.stroke();
            }
          }
        } else {
          const seg = 11, fl = reduced() ? 1 : .7 + .3 * Math.sin(now / 26);
          for (const [wd, col, al] of [[7 * s, "#FF3131", .55 * fl], [2.6 * s, "#FFFFFF", .95 * fl]]) {
            ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineJoin = "round";
            ctx.beginPath(); ctx.moveTo(ox, oy);
            for (let i = 1; i <= seg; i++) {
              const f = i / seg;
              const jx = ox + (ex - ox) * f, jy = oy + (ey - oy) * f;
              const off = reduced() ? 0 : (i % 2 ? -1 : 1) * (9 + 5 * Math.sin(now / 38 + i)) * s * (1 - f * .5);
              ctx.lineTo(jx, jy + off);
            }
            ctx.stroke();
          }
          const lg = ctx.createRadialGradient(ox, oy, 1, ox, oy, 28 * s);
          lg.addColorStop(0, "#FFFFFF"); lg.addColorStop(.35, "#FF6B5E"); lg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = .85; ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(ox, oy, 28 * s, 0, 6.29); ctx.fill();
        }
        ctx.restore();
        return;
      }
      /* vật thể bay: vệt kéo dài theo tốc độ + mảnh rơi phía sau */
      const sx0 = pX + 30 * s, sy0 = groundY - 74 * s;
      const tx0 = bX - 30 * s, ty0 = groundY - 112 * s;
      const arcH = (th.arc || 60) * s;
      const at = (u2) => {
        const uu = clamp(u2, 0, 1);
        return { x: sx0 + (tx0 - sx0) * uu, y: sy0 + (ty0 - sy0) * uu - Math.sin(uu * Math.PI) * arcH };
      };
      const pos = at(k);
      if (!reduced()) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 1; i <= 6; i++) {
          const u2 = k - i * .035;
          if (u2 <= 0) break;
          const q = at(u2), tr = 1 - i / 7;
          ctx.globalAlpha = tr * .55;
          ctx.strokeStyle = i % 2 ? th.accent : th.trail;
          ctx.lineWidth = Math.max(1, (8 - i) * s * tr); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(pos.x, pos.y); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        for (let i = 1; i <= 5; i++) {
          const u2 = k - i * .06;
          if (u2 <= 0) break;
          const q = at(u2), sz = Math.max(1.5, (5 - i * .7) * s);
          ctx.globalAlpha = (1 - i / 6) * .7;
          ctx.fillStyle = i % 2 ? th.accent : th.light;
          ctx.fillRect(q.x - sz / 2, q.y + i * i * 3 * s - sz / 2, sz, sz);
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(pos.x, pos.y);
      if (kind === 0) { /* ĐÁ LĂN NÚI */
        ctx.scale(s, s); ctx.rotate(now / 85);
        const rg = ctx.createRadialGradient(-7, -8, 3, 0, 0, 23);
        rg.addColorStop(0, "#D9C19B"); rg.addColorStop(1, "#6F5A3E");
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.29); ctx.fill();
        ctx.strokeStyle = hero > .2 ? "#FFFDF4" : "rgba(40,28,14,.65)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-3, 2); ctx.lineTo(-9, 13);
        ctx.moveTo(6, -15); ctx.lineTo(11, -4); ctx.lineTo(4, 8); ctx.stroke();
      } else if (kind === 1) { /* CODE BÃO */
        ["<>", "{}", "bug", "</>"].forEach((lab, i) => {
          ctx.save(); ctx.scale(s, s); ctx.rotate(now / 300 + i * .8);
          ctx.translate(-i * 28, Math.sin(now / 90 + i * 2) * 10);
          ctx.fillStyle = hero > .2 ? "#FFFFFF" : "#EAF7FF"; ctx.fillRect(-19, -12, 38, 24);
          ctx.strokeStyle = th.accent; ctx.lineWidth = 2; ctx.strokeRect(-19, -12, 38, 24);
          ctx.fillStyle = "#181209"; ctx.font = "700 13px Oswald, sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(lab, 0, 1);
          ctx.restore();
        });
      } else { /* NÉM BÓNG 3 ĐIỂM */
        ctx.scale(s, s); ctx.rotate(now / 110);
        const bg = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18);
        bg.addColorStop(0, "#FFB45C"); bg.addColorStop(1, "#D95A1E");
        ctx.fillStyle = hero > .2 ? "#FFFDF4" : bg;
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#5A2C08"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.moveTo(0, -17); ctx.lineTo(0, 17);
        ctx.moveTo(-12, -12); ctx.quadraticCurveTo(0, 0, -12, 12); ctx.moveTo(12, -12); ctx.quadraticCurveTo(0, 0, 12, 12); ctx.stroke();
      }
      ctx.restore();
    }

    /* trả về false khi hiệu ứng kết thúc để BossGame dọn trạng thái */
    function drawImpact(now, imp) {
      const k = clamp((now - imp.t0) / IMPACT_MS, 0, 1);
      if (k >= 1) return false;
      const { x, y, s, kind } = imp;
      const th = THEME[kind] || THEME[0];
      const e = easeOut3(k), fade = 1 - k;
      const hero = heroFlash(k, IMPACT_MS);
      /* lõi trắng bùng lên rồi nguội dần (fast in, slow out) */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(x, y, 1, x, y, (44 + 54 * e) * s);
      g.addColorStop(0, "rgba(255,255,255," + (.85 * hero + .25 * fade).toFixed(3) + ")");
      g.addColorStop(.35, th.accent); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = fade; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, (44 + 54 * e) * s, 0, 6.29); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.283 + .3;
        const r1 = (16 + 40 * e) * s, r2 = (70 + 110 * e) * s;
        ctx.globalAlpha = .7 * fade; ctx.strokeStyle = i % 2 ? th.light : th.accent;
        ctx.lineWidth = (1.5 + (i % 3)) * s * fade + .5;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .8);
        ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2 * .8);
        ctx.stroke();
      }
      ctx.restore();
      /* dấu ấn riêng cho từng chiêu */
      if (kind === 0) {
        ctx.save();
        ctx.translate(x, scene().groundY + 5 * s); ctx.scale(1, .24);
        ctx.globalAlpha = .8 * fade; ctx.strokeStyle = "#F2B63D"; ctx.lineWidth = 4 * s * fade + 1;
        ctx.beginPath(); ctx.arc(0, 0, (20 + 155 * e) * s, 0, 6.283); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.globalAlpha = fade;
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * 6.283 + .4, d = (30 + 90 * e) * s;
          ctx.fillStyle = i % 2 ? "#C9B18C" : "#6F5A3E";
          ctx.fillRect(x + Math.cos(a) * d - 4 * s, y + Math.sin(a) * d * .7 + 20 * s * e - 4 * s, 8 * s, 8 * s);
        }
        ctx.restore();
      } else if (kind === 1) {
        ctx.save();
        ctx.fillStyle = "#50FFD8"; ctx.strokeStyle = "#D9FFF6"; ctx.lineWidth = 1.6 * s;
        ctx.globalAlpha = fade;
        for (let i = 0; i < 4; i++) {
          const dx = (i % 2 ? 1 : -1) * (26 + 66 * e) * s;
          const dy = (i < 2 ? -1 : 1) * (18 + 42 * e) * s;
          ctx.fillRect(x + dx - 16 * s, y + dy - 7 * s, 32 * s, 14 * s);
          ctx.strokeRect(x + dx - 16 * s, y + dy - 7 * s, 32 * s, 14 * s);
        }
        ctx.restore();
      } else if (kind === 2) {
        ctx.save(); ctx.globalAlpha = fade;
        ctx.strokeStyle = "#50FFD8"; ctx.lineWidth = 2.4 * s;
        for (let i = 0; i < 4; i++) {
          const yy = y - 30 * s + i * 20 * s;
          ctx.beginPath(); ctx.moveTo(x - 46 * s, yy); ctx.lineTo(x + 46 * s, yy); ctx.stroke();
        }
        ctx.strokeStyle = "#F2B63D"; ctx.lineWidth = 3 * s;
        const r = (38 - 10 * e) * s;
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + sx * r, y + sy * (r - 12 * s));
          ctx.lineTo(x + sx * r, y + sy * r);
          ctx.lineTo(x + sx * (r - 12 * s), y + sy * r);
          ctx.stroke();
        }
        ctx.restore();
      } else if (kind === 3) {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade;
        ctx.strokeStyle = "#FFD257"; ctx.lineWidth = 4 * s;
        ctx.beginPath(); ctx.arc(x, y + 62 * s, (70 + 60 * e) * s, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        ctx.strokeStyle = "#FFFDF4"; ctx.lineWidth = 1.6 * s;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 12 * s, y + 12 * s);
          ctx.lineTo(x + i * 22 * s, y + 48 * s);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade;
        const cr = ctx.createRadialGradient(x, y, 1, x, y, 58 * s);
        cr.addColorStop(0, "#FFFDF4"); cr.addColorStop(.3, "#FF3131"); cr.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = cr; ctx.beginPath(); ctx.arc(x, y, 58 * s, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#FF6B5E"; ctx.lineWidth = 2.6 * s;
        ctx.beginPath(); ctx.moveTo(x - 90 * s, y); ctx.lineTo(x + 90 * s, y);
        ctx.moveTo(x, y - 64 * s); ctx.lineTo(x, y + 64 * s); ctx.stroke();
        ctx.restore();
      }
      if (imp.crit) {
        ctx.save();
        ctx.translate(x, y - 30 * s); ctx.scale(1 + .2 * Math.sin(k * Math.PI), 1 + .2 * Math.sin(k * Math.PI));
        drawStar4(0, 0, 26 * s, k * 3, "#FFD257", fade);
        ctx.restore();
      }
      return true;
    }

    return { THEME, drawAttack, drawImpact };
  }

  window.BossMoves = { create };
})();
