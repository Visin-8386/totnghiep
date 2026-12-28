/* ============================================================
   BOSS — Đấu trường tốt nghiệp (game nhỏ 3 thầy)
   Phụ thuộc: không. Xuất window.BossGame = { init, enter, leave }.
   Ba thầy: Thầy Vũ Thanh Hiền, Thầy Phan Đức Trí, Thầy Wolf.
   ============================================================ */
(function () {
  "use strict";

  const qs = (s, r) => (r || document).querySelector(s);
  const qsa = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- Nội dung game ---------- */
  const BOSSES = [
    {
      name: "THẦY VŨ THANH HIỀN", short: "THẦY HIỀN", max: 40,
      quote: "\"Muốn qua ải của thầy thì phải trả lời đúng đấy!\" — Trả lời đúng gây sát thương, sai 3 lần là thua.",
      special: { kind: "rule", name: "LUẬT LÀ LUẬT", line: "Luật là luật!" },
      enrage: "Luật là luật — lần này trừ điểm thật!"
    },
    {
      name: "THẦY PHAN ĐỨC TRÍ", short: "THẦY TRÍ", max: 40,
      quote: "\"Trang trọng đấy... nhưng đề của thầy hôm nay khó hơn đấy em.\" — Cố lên, sắp tới boss cuối rồi!",
      special: { kind: "choice", name: "LỰA CHỌN CỦA BẠN", line: "Đó là sự lựa chọn của các bạn..." },
      enrage: "Đó là sự lựa chọn của các bạn... lần này!"
    },
    {
      name: "THẦY WOLF", short: "THẦY WOLF", max: 20,
      quote: "\"Sói già rừng thông đây. Ải cuối cùng — qua được thì cổng lễ mở!\"",
      special: { kind: "fail", name: "RỚT MÔN", line: "Rớt môn!" },
      enrage: "Gừ... rớt môn thật đấy!"
    }
  ];

  const QUESTIONS = [
    { q: "Chuyến dã ngoại trong vali kỷ niệm: cả nhóm đã đi đâu?", move: "ĐÁ LĂN NÚI",
      opts: [{ t: "Đi biển tắm nắng", ok: false }, { t: "Leo núi ngắm cảnh", ok: true }, { t: "Về quê thăm họ hàng", ok: false }] },
    { q: "Ngành học của nhân vật trong hồ sơ là gì?", move: "CODE BÃO",
      opts: [{ t: "Kiến trúc", ok: false }, { t: "Ngôn ngữ Anh", ok: false }, { t: "Công nghệ thông tin", ok: true }] },
    { q: "Đồ án trên màn hình laptop của nhân vật là về…?", move: "QUÉT MẶT",
      opts: [{ t: "Nhận diện khuôn mặt", ok: true }, { t: "Chấm công vân tay", ok: false }, { t: "Dịch ngôn ngữ tự động", ok: false }] },
    { q: "Môn thể thao nào xuất hiện trong ảnh vali kỷ niệm?", move: "NÉM BÓNG 3 ĐIỂM",
      opts: [{ t: "Bóng đá", ok: false }, { t: "Cầu lông", ok: false }, { t: "Bóng rổ", ok: true }] },
    { q: "Vật gì gắn liền với tân cử nhân trong mọi bức ảnh?", move: "TIA LAZE KÍNH CẬN",
      opts: [{ t: "Mũ lưỡi trai", ok: false }, { t: "Tai nghe chụp tai", ok: false }, { t: "Cặp kính cận", ok: true }] }
  ];

  const VOICE_FILES = [
    "assets/voice-hien.mp3",
    "assets/voice-tri.mp3",
    "assets/voice-wolf.mp3"
  ];

  const Q_SECONDS = 20;
  const IDLE_SUB = "Vượt qua 3 thầy bằng 5 câu hỏi vui. Sai 3 lần là thua — hoặc bỏ qua để tới trang đăng ký.";
  const GAMEOVER_SUB = "💀 Hết tim rồi! Bấm “Đánh lại từ đầu” để phục thù 3 thầy nhé.";

  /* ---------- Trạng thái module ---------- */
  let els = null, cfg = {};
  let active = false, reduced = false, rafId = 0, lastDraw = 0;
  let battling = false, won = false, retry = false, attacking = false;
  let attackAnim = null, introAnim = null;
  let bossHP = 40, hearts = 3, qIdx = 0, combo = 0, qTimeLeft = Q_SECONDS;
  let stage = 0, bossMax = 40, bossEnterAt = 0, bossDeadAt = 0;
  let bossShake = 0, playerShake = 0, bossFlash = 0, playerFlash = 0;
  let bSparks = [], bFloats = [], rings = [], bStars = [];
  const enragedShown = new Set();
  let ctx = null, BW = 0, BH = 0, dpr = 0;
  let scene = { px: 0, bx: 0, groundY: 0, s: 1, top: 0, bottom: 0, x0: 0, stageW: 0, availH: 0 };
  let timers = new Set(), qTimerId = null, talkTimerId = null, qLast = 0;
  let talkingUntil = 0;
  let gen = 0;
  let mq = null, mqHandler = null, resizeHandler = null;

  /* ---------- Tiện ích ---------- */
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
  }
  function sfx(name, a, b, c, d, e) {
    if (!cfg.sfx) return;
    try {
      if (typeof cfg.sfx[name] === "function") cfg.sfx[name](a, b, c, d, e);
    } catch (err) { /* âm thanh lỗi không được làm hỏng game */ }
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rrPath(x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") { ctx.roundRect(x, y, w, h, r); return; }
    const rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function setOptsDisabled(flag) {
    if (!els) return;
    qsa(".choice", els.opts).forEach(b => { b.disabled = !!flag; });
  }
  /* Focus bàn phím: đưa focus vào câu hỏi/đáp án đang dùng được */
  function focusEl(el) {
    if (!el || !active) return;
    try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (e2) { /* bỏ qua */ } }
  }
  function focusFirstChoice() {
    if (!active || !battling || won || !els) return;
    focusEl(qs(".choice:not(:disabled)", els.opts));
  }

  /* ---------- Khung nhìn / trạng thái ---------- */
  function applyView() {
    if (!els) return;
    const idle = !battling && !won;
    els.sec.classList.toggle("battling", battling && !won);
    els.sec.classList.toggle("won", !!won);
    els.intro.hidden = !idle;
    els.bottom.hidden = idle;
    if (idle) {
      els.start.style.display = "";
      els.start.disabled = false;
      els.start.textContent = retry ? "↻ ĐÁNH LẠI TỪ ĐẦU" : "⚔ VÀO TRẬN";
      els.introSub.textContent = retry ? GAMEOVER_SUB : IDLE_SUB;
      els.introSub.classList.toggle("is-warn", !!retry);
    }
  }

  function resetVisualFx() {
    bSparks = []; bFloats = []; rings = [];
    bossShake = playerShake = 0; bossFlash = playerFlash = 0;
  }

  function resetBattleState() {
    gen++;
    clearTimers();
    stopQTimer();
    stopSpeech();
    stopVoice();
    attacking = false; attackAnim = null; introAnim = null;
    battling = false; retry = false;
    stage = 0; bossMax = BOSSES[0].max; bossHP = bossMax; bossEnterAt = 0; bossDeadAt = 0;
    qIdx = 0; hearts = 3; combo = 0; qTimeLeft = Q_SECONDS;
    enragedShown.clear();
    resetVisualFx();
    if (!els) return;
    els.opts.textContent = "";
    els.result.textContent = "";
    els.status.textContent = "";
    els.quote.textContent = BOSSES[0].quote;
    els.q.textContent = "Bấm VÀO TRẬN để bắt đầu — 3 thầy đang chờ!";
    els.skipBattle.hidden = false;
    els.next.disabled = true;
    els.speech.classList.remove("show");
    els.speechText.textContent = "";
    els.qTimer.setAttribute("aria-valuenow", String(Q_SECONDS));
    els.qTimerFill.style.width = "100%";
    els.qNum.textContent = Q_SECONDS + "s";
    els.bossName.textContent = "BOSS 1/" + BOSSES.length + " · " + BOSSES[0].name;
    updBoss();
  }

  function updBossTitle() {
    els.bossName.textContent = "BOSS " + (stage + 1) + "/" + BOSSES.length + " · " + BOSSES[stage].name;
    els.quote.textContent = enragedShown.has(stage) ? BOSSES[stage].enrage : BOSSES[stage].quote;
  }

  function updBoss() {
    if (!els) return;
    const hp = Math.max(0, bossHP);
    els.hpFill.style.width = clamp(hp / bossMax * 100, 0, 100) + "%";
    els.hpTxt.textContent = hp + " HP";
    els.hpShell.setAttribute("aria-valuemax", String(bossMax));
    els.hpShell.setAttribute("aria-valuenow", String(hp));
    const h = Math.max(0, hearts);
    els.hearts.textContent = "♥".repeat(h) + "♡".repeat(Math.max(0, 3 - h));
    els.segs.forEach((el, i) => el.classList.toggle("off", i >= h));
    els.comboTxt.textContent = combo >= 2 ? "COMBO x" + combo : "";
    if (battling && !won && bossHP > 0 && bossHP <= bossMax / 2 && !enragedShown.has(stage)) {
      enragedShown.add(stage);
      updBossTitle();
      ensureScene();
      addFloat(scene.bx, scene.groundY - 230 * scene.s, "NỔI GIẬN!", "#FF9A8A");
      sfx("tone", 180, 90, .3, "sawtooth", .1);
    }
  }

  /* ---------- Căn khung vẽ ---------- */
  function fitBattle() {
    if (!els) return false;
    const r = els.canvas.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return false;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (w === BW && h === BH && d === dpr) return true;
    BW = w; BH = h; dpr = d;
    els.canvas.width = Math.round(w * d);
    els.canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    bStars = Array.from({ length: 46 }, () => ({
      x: Math.random() * BW, y: Math.random() * BH,
      r: .7 + Math.random() * 1.5, ph: Math.random() * 6.28
    }));
    return true;
  }

  function computeScene() {
    const wrapRect = els.stage.getBoundingClientRect();
    const fighting = battling || won;
    let top, bottom;
    if (fighting) {
      top = 92;
      const bh = els.bottom.hidden ? 0 : els.bottom.getBoundingClientRect().height;
      bottom = BH - bh - 10;
    } else {
      const head = els.introHead.getBoundingClientRect();
      const acts = els.introActions.getBoundingClientRect();
      top = Math.max(58, head.bottom - wrapRect.top + 6);
      bottom = Math.min(BH - 6, acts.top - wrapRect.top - 6);
    }
    if (bottom - top < 110) bottom = Math.min(BH - 4, top + 110);
    const availH = Math.max(100, bottom - top);
    const stageW = Math.min(BW, fighting ? 880 : 660);
    const x0 = (BW - stageW) / 2;

    if (fighting) {
      const s = clamp(Math.min(availH / 255, stageW / 470), 0.3, 1.9);
      const figH = 198 * s;
      let groundY = top + (availH + figH) / 2;
      groundY = Math.min(bottom, Math.max(top + figH, groundY));
      scene = { px: x0 + stageW * .22, bx: x0 + stageW * .76, groundY, s, top, bottom, x0, stageW, availH, lineup: false };
    } else {
      const labelH = 30;
      const s = clamp(Math.min((availH - labelH) / 205, stageW / 470), 0.26, 1.35);
      const blockH = 196 * s + labelH;
      const groundY = top + Math.max(0, (availH - blockH) / 2) + 196 * s;
      scene = { px: 0, bx: 0, groundY, s, top, bottom, x0, stageW, availH, lineup: true };
    }
    return scene;
  }
  function ensureScene() { fitBattle(); computeScene(); return scene; }

  /* ---------- Hiệu ứng hạt / chữ ---------- */
  function addFloat(x, y, txt, col) {
    bFloats.push({ x, y, txt, life: 1.35, col: col || "#FFE9A3" });
  }
  function burstAt(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = 50 + Math.random() * 170;
      bSparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: 1,
        sz: 2 + Math.random() * 3.2, c: color || "#F2B63D"
      });
    }
  }

  /* ---------- Vẽ nhân vật (nguồn gốc tại chân, đơn vị "world") ---------- */
  function drawPlayer(x, y, t, lunge) {
    const bob = Math.sin(t * 2.2) * 3;
    ctx.save(); ctx.translate(x + (lunge || 0), y + bob);
    /* bóng đổ */
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(0, 6, 30, 7, 0, 0, 6.29); ctx.fill();
    /* áo choàng cử nhân */
    const gown = ctx.createLinearGradient(0, -56, 0, 0);
    gown.addColorStop(0, "#2A3768"); gown.addColorStop(1, "#141A33");
    ctx.fillStyle = gown; ctx.strokeStyle = "#D9B44A"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-13, -54); ctx.lineTo(13, -54); ctx.lineTo(26, 2); ctx.lineTo(-26, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, -54); ctx.lineTo(7, -54); ctx.lineTo(3, -30); ctx.lineTo(-3, -30); ctx.closePath();
    ctx.fillStyle = "#FFFDF4"; ctx.fill();
    /* đầu + tóc + kính */
    ctx.beginPath(); ctx.arc(0, -66, 15, 0, 6.29); ctx.fillStyle = "#F2C79B"; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -70, 15, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(15, -66); ctx.arc(0, -68, 15, 0, Math.PI, true);
    ctx.fillStyle = "#181209"; ctx.fill();
    ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-6, -66, 5.2, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -66, 5.2, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1, -66); ctx.lineTo(1, -66); ctx.stroke();
    if (attacking && attackAnim && attackAnim.from === "player") {
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -71); ctx.lineTo(-3, -61); ctx.moveTo(4, -71); ctx.lineTo(11, -61); ctx.stroke();
    }
    /* mũ cử nhân */
    ctx.save(); ctx.rotate(-.1);
    ctx.beginPath(); ctx.moveTo(0, -98); ctx.lineTo(30, -86); ctx.lineTo(0, -74); ctx.lineTo(-30, -86); ctx.closePath();
    ctx.fillStyle = "#181209"; ctx.fill(); ctx.strokeStyle = "#D9B44A"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = "#FFD257"; ctx.lineWidth = 2.6; ctx.beginPath();
    const tx = 15 + Math.sin(t * 6) * 4;
    ctx.moveTo(4, -86); ctx.quadraticCurveTo(16, -78, tx, -64); ctx.stroke();
    ctx.fillStyle = "#FFD257"; ctx.beginPath(); ctx.arc(tx, -62, 3.6, 0, 6.29); ctx.fill();
    ctx.restore();
    /* bằng cuộn trên tay */
    const now = performance.now();
    const raise = Math.max(
      attacking && attackAnim && attackAnim.from === "player" ? Math.sin(Math.min((now - attackAnim.t0) / 600, 1) * Math.PI) : 0,
      introAnim && introAnim.kind === "fail" ? Math.sin(Math.min((now - introAnim.t0) / 1100, 1) * Math.PI) : 0
    );
    ctx.save(); ctx.translate(24, -40 - raise * 16); ctx.rotate(-.5 - raise * .8);
    ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-4, -16, 9, 32);
    ctx.strokeStyle = "#C23423"; ctx.lineWidth = 1.4; ctx.strokeRect(-4, -16, 9, 32);
    ctx.fillStyle = "#C23423"; ctx.fillRect(-4, 6, 9, 5);
    ctx.restore();
    ctx.restore();
  }

  function drawChibiFigure(variant, t) {
    const skin = "#F5C6A8", skinD = "#E0A07D";
    const legCols = ["#31353C", "#2E4A8F", "#274A75"][variant];
    const torsoCols = ["#BCD6F2", "#2E4A8F", "#66705E"];
    /* giày */
    ctx.fillStyle = variant === 2 ? "#F2F2F2" : "#1E2026";
    ctx.beginPath(); ctx.ellipse(-17, -4, 17, 7, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -4, 17, 7, 0, 0, 6.29); ctx.fill();
    if (variant === 2) {
      ctx.fillStyle = "#5AA2E8";
      ctx.fillRect(-30, -8, 24, 4); ctx.fillRect(7, -8, 24, 4);
    }
    /* quần */
    ctx.fillStyle = legCols;
    rrPath(-27, -76, 22, 68, 8); ctx.fill();
    rrPath(5, -76, 22, 68, 8); ctx.fill();
    if (variant === 2) {
      ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-24, -66); ctx.lineTo(-9, -62); ctx.moveTo(9, -62); ctx.lineTo(24, -66); ctx.stroke();
    }
    /* tay */
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (variant === 0) { /* Thầy Hiền: tay phải giơ dấu V */
      ctx.strokeStyle = torsoCols[0]; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(-28, -118); ctx.quadraticCurveTo(-52, -128, -56, -146); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-58, -148); ctx.lineTo(-64, -164); ctx.moveTo(-52, -150); ctx.lineTo(-48, -166); ctx.stroke();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-55, -146, 8, 0, 6.29); ctx.fill();
    } else if (variant === 1) { /* Thầy Trí: hai tay chắp trước bụng */
      ctx.strokeStyle = torsoCols[1]; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(-30, -116); ctx.quadraticCurveTo(-36, -94, -8, -84); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -116); ctx.quadraticCurveTo(36, -94, 8, -84); ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(-5, -82, 7.5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -82, 7.5, 0, 6.29); ctx.fill();
    } else { /* Thầy Wolf: tay đút túi hoodie */
      ctx.strokeStyle = torsoCols[2]; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(-30, -116); ctx.quadraticCurveTo(-38, -96, -22, -74); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -116); ctx.quadraticCurveTo(38, -96, 22, -74); ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(-20, -72, 6.5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(20, -72, 6.5, 0, 6.29); ctx.fill();
    }
    /* thân */
    const tg = ctx.createLinearGradient(0, -126, 0, -72);
    tg.addColorStop(0, torsoCols[variant]);
    tg.addColorStop(1, variant === 0 ? "#98B7DE" : variant === 1 ? "#223863" : "#4D5747");
    ctx.fillStyle = tg;
    rrPath(-32, -126, 64, 56, 14); ctx.fill();
    ctx.strokeStyle = "rgba(20,14,10,.85)"; ctx.lineWidth = 2.4; ctx.stroke();
    if (variant === 2) {
      ctx.strokeStyle = "#454F3E"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, -122, 19, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = "#22271F"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, -120); ctx.lineTo(0, -76); ctx.stroke();
      ctx.fillStyle = "#FFFDF4";
      ctx.beginPath(); ctx.moveTo(-7, -124); ctx.lineTo(7, -124); ctx.lineTo(0, -110); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2B4A8F";
      ctx.fillRect(-27, -122, 9, 42); ctx.fillRect(18, -122, 9, 42);
    } else {
      ctx.fillStyle = "#FFFDF4";
      ctx.beginPath(); ctx.moveTo(-13, -126); ctx.lineTo(0, -108); ctx.lineTo(13, -126); ctx.lineTo(6, -132); ctx.lineTo(-6, -132); ctx.closePath(); ctx.fill();
      const tieCol = variant === 0 ? "#B5261C" : "#33507E";
      ctx.fillStyle = tieCol;
      ctx.beginPath(); ctx.moveTo(-5.5, -124); ctx.lineTo(5.5, -124); ctx.lineTo(8, -92); ctx.lineTo(0, -84); ctx.lineTo(-8, -92); ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-5.5, -124); ctx.lineTo(5.5, -124); ctx.lineTo(8, -92); ctx.lineTo(0, -84); ctx.lineTo(-8, -92); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = variant === 0 ? "#CFD0DA" : "#DFE9F5"; ctx.lineWidth = 3.4;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-12, -108 + i * 9); ctx.lineTo(12, -118 + i * 9); ctx.stroke(); }
      ctx.restore();
      if (variant === 0) {
        ctx.strokeStyle = "#7D9CC4"; ctx.lineWidth = 1.8;
        ctx.strokeRect(14, -112, 15, 13);
      }
    }
    if (variant !== 2) {
      ctx.fillStyle = "#322D2B"; ctx.fillRect(-32, -76, 64, 9);
      ctx.fillStyle = "#CBD5E1"; ctx.fillRect(-6, -77, 12, 11);
      ctx.fillStyle = "#322D2B"; ctx.fillRect(-2.5, -74.5, 5, 6);
    }
    /* đầu to chibi */
    const hy = -156;
    ctx.fillStyle = skinD;
    ctx.beginPath(); ctx.arc(-37, hy + 6, 8, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(37, hy + 6, 8, 0, 6.29); ctx.fill();
    const hg = ctx.createRadialGradient(-12, hy - 14, 6, 0, hy, 44);
    hg.addColorStop(0, "#FDE8D8"); hg.addColorStop(1, skin);
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(0, hy, 38, 36, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(74,50,40,.85)"; ctx.lineWidth = 2.6; ctx.stroke();
    if (variant === 0) {
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.ellipse(-14, hy - 22, 15, 7, -.4, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-24, hy - 12, 7, 3.4, -.7, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(203,144,114,.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, hy - 16); ctx.quadraticCurveTo(0, hy - 21, 16, hy - 16); ctx.stroke();
    } else {
      ctx.fillStyle = "#241A14";
      ctx.beginPath(); ctx.ellipse(0, hy - 24, 37, 18, 0, Math.PI, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, hy - 26, 37, 15, 0, Math.PI, 6.29); ctx.fill();
      if (variant === 1) {
        ctx.fillStyle = skin;
        ctx.beginPath(); ctx.ellipse(0, hy - 30, 12, 4.5, .25, 0, 6.29); ctx.fill();
      }
    }
    ctx.fillStyle = "rgba(244,123,123,.5)";
    ctx.beginPath(); ctx.ellipse(-23, hy + 15, 8.5, 5, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(23, hy + 15, 8.5, 5, 0, 0, 6.29); ctx.fill();
    /* lông mày */
    const enraged = bossHP > 0 && bossHP <= bossMax * .5;
    ctx.strokeStyle = enraged ? "#7A1F16" : "#3A2517"; ctx.lineWidth = enraged ? 5.5 : 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-24, hy - (enraged ? 17 : 13)); ctx.lineTo(-7, hy - (enraged ? 5 : 8)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, hy - (enraged ? 17 : 13)); ctx.lineTo(7, hy - (enraged ? 5 : 8)); ctx.stroke();
    /* mắt */
    const hurtNow = bossFlash && performance.now() - bossFlash < 450;
    for (const ex of [-14, 14]) {
      if (hurtNow) {
        ctx.strokeStyle = "#7A1F16"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex - 6, hy - 5); ctx.lineTo(ex + 6, hy + 7);
        ctx.moveTo(ex + 6, hy - 5); ctx.lineTo(ex - 6, hy + 7);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.ellipse(ex, hy + 1, 9.5, 11, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(58,34,21,.85)"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = enraged ? "#C22E1A" : "#5A331D";
      ctx.beginPath(); ctx.arc(ex - 2.5, hy + 2, 6, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#231208";
      ctx.beginPath(); ctx.arc(ex - 2.5, hy + 2.5, 3.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(ex - 4.5, hy - 1.5, 2.4, 0, 6.29); ctx.fill();
    }
    /* kính */
    if (variant === 0) {
      ctx.strokeStyle = "#9AA4B2"; ctx.lineWidth = 3;
      rrPath(-25, hy - 10, 22, 19, 6); ctx.stroke();
      rrPath(3, hy - 10, 22, 19, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, hy - 3); ctx.quadraticCurveTo(0, hy - 7, 3, hy - 3); ctx.stroke();
      ctx.fillStyle = "rgba(230,244,255,.35)";
      rrPath(-25, hy - 10, 22, 19, 6); ctx.fill();
      rrPath(3, hy - 10, 22, 19, 6); ctx.fill();
    } else if (variant === 1) {
      ctx.strokeStyle = "#181209"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-14, hy + 1, 11, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.arc(14, hy + 1, 11, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, hy - 1); ctx.lineTo(3, hy - 1); ctx.stroke();
    }
    /* mũi + miệng */
    ctx.strokeStyle = "#BF7E5C"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-3.4, hy + 12); ctx.quadraticCurveTo(0, hy + 15.5, 3.4, hy + 12); ctx.stroke();
    const bossAtk = attacking && attackAnim && attackAnim.from === "boss";
    const talkingNow = (talkingUntil && performance.now() < talkingUntil) || false;
    ctx.strokeStyle = "#6C3C28"; ctx.lineWidth = 2.8;
    if (talkingNow) {
      const oh = 4.5 + 3.5 * Math.abs(Math.sin(performance.now() / 75));
      ctx.fillStyle = "#A83A44";
      ctx.beginPath(); ctx.ellipse(0, hy + 24, 9.5, oh, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#4A3228"; ctx.lineWidth = 2; ctx.stroke();
    } else if (bossAtk) {
      ctx.fillStyle = "#C94F56";
      ctx.beginPath(); ctx.ellipse(0, hy + 24, 9, 7, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#4A3228"; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-11, hy + 23);
      for (let i = 1; i <= 4; i++) ctx.lineTo(-11 + i * 5.5, hy + 23 + (i % 2 ? 3.6 : 0));
      ctx.stroke();
    }
  }

  function drawNamePlate(x, y, text, s, alpha) {
    const fs = clamp(13 * s, 10.5, 15);
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.font = "700 " + fs.toFixed(1) + "px Oswald, 'Be Vietnam Pro', sans-serif";
    const tw = ctx.measureText(text).width;
    const w = tw + fs * 1.5, h = fs + 9;
    const rx = clamp(x - w / 2, 4, BW - w - 4);
    ctx.fillStyle = "#C23423"; ctx.strokeStyle = "#181209"; ctx.lineWidth = 2;
    rrPath(rx, y, w, h, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, rx + w / 2, y + h / 2 + .5);
    ctx.restore();
  }

  /* ---------- Nền đấu trường ---------- */
  function drawArenaBg(t) {
    const bg = ctx.createLinearGradient(0, 0, 0, BH);
    bg.addColorStop(0, "#3A2B52"); bg.addColorStop(.55, "#241A35"); bg.addColorStop(1, "#140F1D");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, BW, BH);
    ctx.fillStyle = "rgba(255,255,255,.07)";
    const gy = scene.groundY + 14;
    ctx.beginPath(); ctx.moveTo(BW * .18, 0); ctx.lineTo(BW * .36, gy); ctx.lineTo(BW * .04, gy); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(BW * .82, 0); ctx.lineTo(BW * .96, gy); ctx.lineTo(BW * .64, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    for (const b of bStars) {
      ctx.globalAlpha = .22 + .22 * Math.sin(t * 2 + b.ph);
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const floorY = scene.groundY + 4;
    if (floorY < BH) {
      const fg = ctx.createLinearGradient(0, floorY, 0, BH);
      fg.addColorStop(0, "rgba(255,235,190,.10)"); fg.addColorStop(1, "rgba(0,0,0,.28)");
      ctx.fillStyle = fg; ctx.fillRect(0, floorY, BW, BH - floorY);
      ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(BW, floorY); ctx.stroke();
    }
  }

  function drawIdle(now) {
    const t = now / 1000;
    drawArenaBg(t);
    const { s, groundY, stageW, x0 } = scene;
    const xs = [x0 + stageW * .17, x0 + stageW * .5, x0 + stageW * .83];
    for (let i = BOSSES.length - 1; i >= 0; i--) {
      const bob = Math.sin(t * 1.6 + i * 1.4) * 2.4;
      ctx.save(); ctx.translate(xs[i], groundY + bob);
      ctx.fillStyle = "rgba(0,0,0,.42)";
      ctx.beginPath(); ctx.ellipse(0, 8, 46 * s, 9 * s, 0, 0, 6.29); ctx.fill();
      ctx.scale(s, s);
      drawChibiFigure(i, t);
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) drawNamePlate(xs[i], groundY + 9, BOSSES[i].short, s);
  }

  function drawBossFigure(x, y, t, lunge, s) {
    const now = performance.now();
    const eK = bossEnterAt ? Math.min((now - bossEnterAt) / 700, 1) : 1;
    const easeOut = 1 - Math.pow(1 - eK, 3);
    const enterX = (1 - easeOut) * 260;
    const deadK = bossDeadAt ? Math.min((now - bossDeadAt) / 650, 1) : 0;
    const bob = Math.sin(t * 1.7) * 3 * (1 - deadK);
    const rotK = deadK <= 0 ? 0 : Math.min(1.12, 1 + 2.3 * Math.pow(deadK - 1, 3) + 1.3 * Math.pow(deadK - 1, 2)) * 1.15;
    /* bóng đổ vẽ ở toạ độ màn hình */
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.beginPath(); ctx.ellipse(x + enterX * s, scene.groundY + 8 + 60 * s * deadK, 56 * s, 11 * s, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(x + enterX * s, y + bob);
    ctx.scale(s, s);
    ctx.rotate(rotK);
    /* giấy bay hai bên (chỉ khi còn đứng) */
    if (!deadK) {
      for (const [ox, oy, rr] of [[-86, -150, Math.sin(t * 2.4) * .3], [88, -118, Math.cos(t * 2.1) * .3]]) {
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(rr);
        ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-11, -14, 22, 28);
        ctx.strokeStyle = "rgba(23,19,12,.6)"; ctx.lineWidth = 1.2;
        for (let l = -8; l <= 8; l += 6) { ctx.beginPath(); ctx.moveTo(-7, l); ctx.lineTo(7, l); ctx.stroke(); }
        ctx.restore();
      }
    }
    ctx.save();
    const lungeNow = (attacking && attackAnim && attackAnim.from === "boss") ? lunge : 0;
    ctx.translate(lungeNow, 0);
    drawChibiFigure(stage, t);
    /* chớp trắng khi trúng đòn */
    if (bossFlash && now - bossFlash < 220) {
      ctx.globalAlpha = .45 * (1 - (now - bossFlash) / 220);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.ellipse(0, -100, 56, 98, 0, 0, 6.29); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.restore();
    if (!deadK) drawNamePlate(x + enterX * s, scene.groundY + 9, BOSSES[stage].short, s, deadK ? 1 - deadK : 1);
  }

  function drawBattle(now) {
    const t = now / 1000;
    drawArenaBg(t);
    const { px, bx, groundY, s } = scene;
    /* rung lắc suy giảm */
    let shakeX = 0, shakeY = 0;
    if (bossShake > .02 || playerShake > .02) {
      shakeX = Math.sin(now * .09) * 7 * Math.max(bossShake, playerShake) * s;
      shakeY = Math.cos(now * .11) * 5 * Math.max(bossShake, playerShake) * s;
      bossShake *= .88; playerShake *= .88;
    } else { bossShake = 0; playerShake = 0; }

    /* dodge khi intro */
    let dodgeX = 0, dodgeY = 0;
    if (introAnim) {
      const ik = Math.min((now - introAnim.t0) / 1100, 1);
      const sw = Math.sin(ik * Math.PI);
      dodgeX = introAnim.kind === "choice" ? sw * 14 * s : -sw * 16 * s;
      dodgeY = introAnim.kind === "choice" ? sw * 8 * s : 0;
    }
    const pX = px + dodgeX + (playerShake ? shakeX * .8 : 0);
    const pY = groundY + dodgeY;
    const bX = bx + (bossShake ? shakeX * .8 : 0);
    const bY = groundY - 2;
    let pLunge = 0, bLunge = 0;
    if (attackAnim) {
      const k = Math.min((now - attackAnim.t0) / 600, 1);
      const amp = Math.sin(k * Math.PI);
      if (attackAnim.from === "player") pLunge = amp * 22;
      else bLunge = -amp * 18;
    }
    /* đạn đang bay */
    if (attackAnim) {
      const k = Math.min((now - attackAnim.t0) / 600, 1);
      const fromPlayer = attackAnim.from === "player";
      const sx = fromPlayer ? pX + 30 * s : bX - 84 * s;
      const sy = groundY - 74 * s;
      const txp = fromPlayer ? bX - 30 * s : pX + 10 * s;
      const typ = fromPlayer ? groundY - 112 * s : groundY - 66 * s;
      const arcH = (fromPlayer && attackAnim.kind === 3) ? 115 * s : 55 * s;
      const x = sx + (txp - sx) * k, y = sy + (typ - sy) * k - Math.sin(k * Math.PI) * arcH;
      ctx.save();
      ctx.translate(x, y);
      if (fromPlayer) {
        const kind = attackAnim.kind || 0;
        if (kind === 2) { /* QUÉT MẶT */
          ctx.scale(s, s);
          const ex = 12, ey = 0;
          const grad = ctx.createLinearGradient(ex, ey, 400, ey);
          grad.addColorStop(0, "rgba(80,255,220,.06)"); grad.addColorStop(1, "rgba(80,255,220,.42)");
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.moveTo(ex, ey - 5); ctx.lineTo(ex, ey + 5); ctx.lineTo(400, ey + 54); ctx.lineTo(400, ey - 32); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "#50FFD8"; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(10, ey + 6); ctx.lineTo(120, ey + 6); ctx.stroke();
          ctx.strokeStyle = "#F2B63D"; ctx.lineWidth = 4;
          for (const [cx, cy, dx, dy] of [[310, 14, 1, 1], [470, 14, -1, 1], [310, 134, 1, -1], [470, 134, -1, -1]]) {
            ctx.beginPath(); ctx.moveTo(cx + dx * 24, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 24); ctx.stroke();
          }
        } else if (kind === 4) { /* TIA LAZE KÍNH CẬN */
          ctx.scale(s, s);
          const fl = .55 + .45 * Math.sin(now / 28);
          for (const [wd, col, al] of [[6, "#FF3131", .6 * fl], [2.2, "#fff", .95 * fl]]) {
            ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineJoin = "round";
            ctx.beginPath(); ctx.moveTo(0, 0);
            for (let i = 1; i <= 7; i++) {
              const f = i / 8, off = (i % 2 ? -1 : 1) * 13 * Math.sin(now / 45 + i);
              ctx.lineTo(390 * f, -8 * f + off);
            }
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (kind === 0) { /* ĐÁ LĂN NÚI */
          ctx.scale(s, s); ctx.rotate(now / 85);
          const rg = ctx.createRadialGradient(-7, -8, 3, 0, 0, 23);
          rg.addColorStop(0, "#C9B18C"); rg.addColorStop(1, "#6F5A3E");
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.29); ctx.fill();
          ctx.strokeStyle = "rgba(40,28,14,.65)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-3, 2); ctx.lineTo(-9, 13);
          ctx.moveTo(6, -15); ctx.lineTo(11, -4); ctx.lineTo(4, 8); ctx.stroke();
        } else if (kind === 1) { /* CODE BÃO */
          ["<>", "{}", "bug"].forEach((lab, i) => {
            ctx.save(); ctx.scale(s, s); ctx.rotate(now / 300 + i);
            ctx.translate(-i * 34, Math.sin(now / 90 + i * 2) * 10);
            ctx.fillStyle = "#EAF7FF"; ctx.fillRect(-19, -12, 38, 24);
            ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.8; ctx.strokeRect(-19, -12, 38, 24);
            ctx.fillStyle = "#181209"; ctx.font = "700 13px Oswald, sans-serif";
            ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(lab, 0, 1);
            ctx.restore();
          });
        } else { /* NÉM BÓNG 3 ĐIỂM */
          ctx.scale(s, s); ctx.rotate(now / 110);
          ctx.fillStyle = "#E8762C"; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
          ctx.strokeStyle = "#5A2C08"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.moveTo(0, -17); ctx.lineTo(0, 17);
          ctx.moveTo(-12, -12); ctx.quadraticCurveTo(0, 0, -12, 12); ctx.moveTo(12, -12); ctx.quadraticCurveTo(0, 0, 12, 12); ctx.stroke();
        }
      } else {
        ctx.scale(s, s); ctx.rotate(now / 160);
        ctx.fillStyle = "#FFD9D2"; ctx.fillRect(-20, -13, 40, 26);
        ctx.strokeStyle = "#C23423"; ctx.lineWidth = 2; ctx.strokeRect(-20, -13, 40, 26);
        ctx.fillStyle = "#C23423"; ctx.font = "900 11px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("DEADLINE", 0, 1);
      }
      ctx.restore();
    }

    /* nhân vật */
    ctx.save();
    ctx.translate(pX, pY);
    ctx.scale(s, s);
    drawPlayer(0, 0, t, pLunge);
    ctx.restore();
    drawBossFigure(bX, bY, t, bLunge, s);

    /* đòn đặc biệt khi boss xuất hiện */
    if (introAnim) {
      const ik = Math.min((now - introAnim.t0) / 1100, 1);
      const isx = bX - 80 * s, isy = groundY - 98 * s;
      const dX = px + 10 * s, dY = groundY - 66 * s;
      if (introAnim.kind === "rule") {
        for (let i = 0; i < 5; i++) {
          const pr = clamp(ik * 1.3 - i * .08, 0, 1);
          const X = isx + ((dX + (i - 2) * 17 * s) - isx) * pr;
          const Y = isy + ((dY + (i % 2) * 22 * s) - isy) * pr - Math.sin(pr * Math.PI) * 42 * s;
          ctx.save(); ctx.translate(X, Y); ctx.rotate(now / 260 + i); ctx.scale(s, s);
          ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-16, -20, 32, 40);
          ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.8; ctx.strokeRect(-16, -20, 32, 40);
          ctx.strokeStyle = "rgba(24,18,9,.55)"; ctx.lineWidth = 1.4;
          for (let l = -12; l <= 4; l += 7) { ctx.beginPath(); ctx.moveTo(-10, l); ctx.lineTo(10, l); ctx.stroke(); }
          ctx.fillStyle = "#C23423"; ctx.font = "900 9px Oswald, sans-serif"; ctx.textAlign = "center"; ctx.fillText("LUẬT", 0, 15);
          ctx.restore();
        }
      } else if (introAnim.kind === "choice") {
        for (let i = 0; i < 3; i++) {
          const pr = clamp(ik * 1.25 - i * .12, 0, 1);
          const X = isx + ((dX + (i - 1) * 32 * s) - isx) * pr;
          const Y = isy + ((dY + (i - 1) * 16 * s) - isy) * pr - Math.sin(pr * Math.PI) * 46 * s;
          ctx.save(); ctx.translate(X, Y); ctx.rotate(now / 220 + i * 1.3); ctx.scale(s, s);
          ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-17, -21, 34, 42);
          ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.8; ctx.strokeRect(-17, -21, 34, 42);
          ctx.strokeStyle = "#C23423"; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-2, 8); ctx.lineTo(10, -9); ctx.stroke();
          ctx.restore();
        }
      } else {
        const X = isx + (dX + 10 * s - isx) * ik;
        const Y = isy + (dY - isy) * ik - Math.sin(ik * Math.PI) * 72 * s;
        ctx.save(); ctx.translate(X, Y); ctx.rotate(now / 180); ctx.scale(s, s);
        ctx.fillStyle = "#FFD9D2"; ctx.fillRect(-33, -42, 66, 84);
        ctx.strokeStyle = "#C23423"; ctx.lineWidth = 3.4; ctx.strokeRect(-33, -42, 66, 84);
        ctx.fillStyle = "#C23423"; ctx.font = "700 52px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("F", 0, -6);
        ctx.font = "900 13px Oswald, sans-serif"; ctx.fillText("RỚT MÔN", 0, 27);
        ctx.restore();
      }
    }
    if (introAnim) {
      const vg = ctx.createRadialGradient(bX, groundY - 110 * s, 80 * s, bX, groundY - 110 * s, 420 * s);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, BW, BH);
    }
    if (bossFlash && now - bossFlash < 220) {
      ctx.globalAlpha = .4 * (1 - (now - bossFlash) / 220); ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(bX, groundY - 70 * s, 80 * s, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (playerFlash && now - playerFlash < 220) {
      ctx.globalAlpha = .38 * (1 - (now - playerFlash) / 220); ctx.fillStyle = "#FF6B5E";
      ctx.beginPath(); ctx.arc(pX, groundY - 52 * s, 44 * s, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
    }

    /* hạt */
    const dt = 1 / 60;
    ctx.globalCompositeOperation = "lighter";
    for (let i = bSparks.length - 1; i >= 0; i--) {
      const p = bSparks[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt * 1.5;
      if (p.life <= 0) { bSparks.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(p.life, 0); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.sz, 0, 6.29); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    /* vòng tròn */
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i]; const rk = (now - rg.t0) / 550;
      if (rk >= 1) { rings.splice(i, 1); continue; }
      ctx.globalAlpha = .85 * (1 - rk); ctx.strokeStyle = "#FFD257"; ctx.lineWidth = 4 - 2 * rk;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, 12 + rk * 100 * s, 0, 6.29); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* chữ bay */
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = bFloats.length - 1; i >= 0; i--) {
      const f = bFloats[i]; f.y -= 42 * dt; f.life -= dt * .9;
      if (f.life <= 0) { bFloats.splice(i, 1); continue; }
      const fs = clamp(19 * s, 13, 22);
      ctx.font = "700 " + fs.toFixed(1) + "px Oswald, 'Be Vietnam Pro', sans-serif";
      ctx.globalAlpha = Math.min(1, f.life * 1.4);
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(12,8,20,.85)";
      ctx.strokeText(f.txt, f.x, f.y);
      ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawFrame(now) {
    if (!fitBattle()) return;
    computeScene();
    if (battling || won) drawBattle(now);
    else drawIdle(now);
  }
  function drawStill() {
    if (!active) return;
    drawFrame(performance.now());
  }
  function loop(now) {
    rafId = 0;
    if (!active) return;
    const minGap = (battling && !won) ? 0 : 33;
    if (!lastDraw || now - lastDraw >= minGap) {
      lastDraw = now;
      drawFrame(now);
    }
    rafId = requestAnimationFrame(loop);
  }
  function startLoop() {
    if (reduced) { drawStill(); return; }
    if (rafId) return;
    lastDraw = 0;
    rafId = requestAnimationFrame(loop);
  }
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  /* ---------- Hội thoại / đồng hồ câu hỏi ---------- */
  function stopSpeech() {
    if (talkTimerId) { clearInterval(talkTimerId); talkTimerId = null; }
    talkingUntil = 0;
    if (els) {
      els.speech.classList.remove("show");
      els.speechText.textContent = "";
    }
  }
  function stopVoice() {
    const vp = qs("#voicePlayer");
    if (!vp) return;
    try { vp.pause(); vp.currentTime = 0; } catch (err) { /* bỏ qua */ }
  }
  function playVoice() {
    const vp = qs("#voicePlayer");
    if (!vp) return;
    const enabled = cfg.sfx && typeof cfg.sfx.isEnabled === "function" ? cfg.sfx.isEnabled() : true;
    if (!enabled) { stopVoice(); return; }
    const file = VOICE_FILES[stage] || "";
    if (!file) return;
    const src = typeof cfg.asset === "function" ? cfg.asset(file) : file;
    try {
      vp.pause();
      vp.currentTime = 0;
      vp.src = src;
      vp.playbackRate = 1;
      const p = vp.play();
      if (p && typeof p.catch === "function") p.catch(() => { /* trình duyệt chặn tự phát */ });
    } catch (err) { /* bỏ qua */ }
  }
  function showSpeech(line) {
    stopSpeech();
    els.speech.classList.add("show");
    const dur = clamp(line.length * 80 + 500, 1100, 1700);
    if (reduced) {
      els.speechText.textContent = "“" + line + "”";
    } else {
      let ci = 0;
      els.speechText.textContent = "“";
      talkTimerId = setInterval(() => {
        ci++;
        els.speechText.textContent = "“" + line.slice(0, ci) + "”";
        if (ci >= line.length) { clearInterval(talkTimerId); talkTimerId = null; }
      }, 60);
    }
    talkingUntil = performance.now() + dur;
  }
  function updateQTimerUI() {
    const pct = clamp(qTimeLeft / Q_SECONDS * 100, 0, 100);
    els.qTimerFill.style.width = pct.toFixed(1) + "%";
    els.qTimer.setAttribute("aria-valuenow", String(Math.ceil(qTimeLeft)));
    els.qNum.textContent = Math.max(0, Math.ceil(qTimeLeft)) + "s";
  }
  function stopQTimer() {
    if (qTimerId) { clearInterval(qTimerId); qTimerId = null; }
  }
  function startQTimer() {
    stopQTimer();
    if (!battling || won || attacking || introAnim) return;
    qLast = performance.now();
    qTimerId = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - qLast) / 1000, 1);
      qLast = now;
      if (document.hidden) return;
      qTimeLeft = Math.max(0, qTimeLeft - dt);
      updateQTimerUI();
      if (qTimeLeft <= 0) {
        stopQTimer();
        setOptsDisabled(true);
        els.status.textContent = "Hết giờ! Thầy ra đòn.";
        bossHitPlayer();
      }
    }, 200);
  }
  function triggerBossIntro() {
    if (!battling || won || introAnim) return;
    if (!els.intro.hidden) return;
    const b = BOSSES[stage];
    introAnim = { kind: b.special.kind, t0: performance.now(), done: false };
    setOptsDisabled(true);
    stopQTimer();
    showSpeech(b.special.line);
    playVoice();
    sfx("tone", 320, 90, .5, "sawtooth", .07);
    sfx("noise", .45, .1, 1600);
    const token = gen;
    drawStill();
    later(() => {
      if (token !== gen) return;
      if (introAnim) {
        ensureScene();
        burstAt(scene.px + 10, scene.groundY - 60 * scene.s, 12, "#9ADCFF");
        addFloat(scene.px + 16, scene.groundY - 128 * scene.s, "HỤT!", "#9ADCFF");
        sfx("tone", 320, 140, .2, "sine", .06);
      }
      introAnim = null;
      stopSpeech();
      if (battling && !attacking && !won) {
        setOptsDisabled(false);
        startQTimer();
        focusFirstChoice();
      }
      drawStill();
    }, reduced ? 650 : 1500);
  }

  /* ---------- Câu hỏi & đáp án ---------- */
  function renderQuestion() {
    stopVoice();
    const q = QUESTIONS[qIdx % QUESTIONS.length];
    els.q.textContent = "Câu " + ((qIdx % QUESTIONS.length) + 1) + "/" + QUESTIONS.length + " — " + q.q;
    els.opts.textContent = "";
    q.opts.forEach((o, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "choice";
      const k = document.createElement("span");
      k.className = "key"; k.setAttribute("aria-hidden", "true"); k.textContent = "ABC"[i];
      const t = document.createElement("span");
      t.className = "txt"; t.textContent = o.t;
      b.append(k, t);
      b.addEventListener("click", () => answer(b, o));
      els.opts.appendChild(b);
    });
    qTimeLeft = Q_SECONDS;
    updateQTimerUI();
    els.status.textContent = "Câu " + ((qIdx % QUESTIONS.length) + 1) + " trên " + QUESTIONS.length + ": " + q.q;
  }

  function bossHitPlayer() {
    if (!battling || won || attacking) return;
    stopVoice();
    combo = 0;
    updBoss();
    startAttack("boss", () => {
      hearts--;
      updBoss();
      drawStill();
      if (hearts <= 0) {
        const token = gen;
        later(() => { if (token === gen) gameOver(); }, 550);
      } else {
        renderQuestion();
        setOptsDisabled(false);
        startQTimer();
        focusFirstChoice();
      }
    });
  }

  function answer(btn, opt) {
    if (!battling || won || attacking) return;
    stopVoice();
    setOptsDisabled(true);
    stopQTimer();
    const q = QUESTIONS[qIdx % QUESTIONS.length];
    if (opt.ok) {
      btn.classList.add("right");
      combo++;
      const crit = combo % 3 === 0;
      const dmg = crit ? 30 : 20;
      ensureScene();
      addFloat(scene.px + 30, scene.groundY - 150 * scene.s, q.move + "!", "#FFE9A3");
      sfx("tone", 520, 880, .16, "triangle", .09);
      els.status.textContent = "Chính xác! " + q.move + " gây " + dmg + " sát thương.";
      const token = gen;
      startAttack("player", () => {
        if (token !== gen) return;
        bossHP -= dmg;
        if (crit) {
          sfx("tone", 660, 1320, .3, "triangle", .14);
          sfx("noise", .2, .16, 2400);
          if (hearts < 3) {
            hearts++;
            ensureScene();
            addFloat(scene.px + 20, scene.groundY - 190 * scene.s, "+1 TIM", "#FF9A8A");
          }
        }
        updBoss();
        drawStill();
        if (bossHP <= 0) {
          bossDeadAt = performance.now();
          ensureScene();
          rings.push({ x: scene.bx, y: scene.groundY - 100 * scene.s, t0: performance.now() });
          burstAt(scene.bx, scene.groundY - 100 * scene.s, 36, "#FFD257");
          if (stage < BOSSES.length - 1) {
            later(() => {
              if (token !== gen) return;
              stage++;
              bossMax = BOSSES[stage].max; bossHP = bossMax;
              bossDeadAt = 0; bossEnterAt = performance.now();
              updBossTitle(); updBoss();
              ensureScene();
              addFloat(BW / 2, clamp(scene.groundY - 250 * scene.s, 96, BH), BOSSES[stage].short + " XUẤT HIỆN!", "#FFE9A3");
              sfx("tone", 440, 880, .3, "triangle", .1);
              qIdx++;
              renderQuestion();
              setOptsDisabled(true);
              focusEl(els.q);
              drawStill();
              later(triggerBossIntro, 500);
            }, reduced ? 250 : 800);
          } else {
            later(() => { if (token === gen) winBattle(false); }, reduced ? 250 : 650);
          }
        } else {
          qIdx++;
          renderQuestion();
          setOptsDisabled(false);
          startQTimer();
          focusFirstChoice();
        }
      }, qIdx, dmg, crit);
    } else {
      btn.classList.add("wrong");
      els.status.textContent = "Chưa đúng! Thầy ra đòn.";
      bossHitPlayer();
    }
  }

  function startAttack(from, after, kind, dmg, crit) {
    attacking = true;
    attackAnim = { from, t0: performance.now(), kind: kind || 0, dmg: dmg || 20, crit: !!crit, after };
    const token = gen;
    later(() => {
      if (token !== gen) return;
      const a = attackAnim;
      if (!a) { attacking = false; return; }
      attackAnim = null;
      const now = performance.now();
      if (a.from === "player") {
        bossShake = a.crit ? 1.5 : 1; bossFlash = now;
        ensureScene();
        burstAt(scene.bx - 20, scene.groundY - 100 * scene.s, a.crit ? 38 : 24, "#F2B63D");
        rings.push({ x: scene.bx - 20, y: scene.groundY - 100 * scene.s, t0: now });
        addFloat(scene.bx - 20, scene.groundY - 160 * scene.s, (a.crit ? "CHÍ MẠNG -" : "-") + a.dmg + " HP", "#FFE9A3");
        sfx("tone", 880, 440, .18, "square", .09);
        sfx("noise", .15, .15, 1200);
      } else {
        playerShake = 1; playerFlash = now;
        ensureScene();
        burstAt(scene.px + 14, scene.groundY - 60 * scene.s, 20, "#FF8F7D");
        addFloat(scene.px + 16, scene.groundY - 118 * scene.s, "-1 TIM", "#FF8F8F");
        sfx("tone", 220, 60, .28, "sawtooth", .12);
      }
      drawStill();
      later(() => {
        if (token !== gen) return;
        attacking = false;
        if (typeof a.after === "function") a.after();
        drawStill();
      }, reduced ? 120 : 380);
    }, reduced ? 240 : 600);
  }

  function gameOver() {
    if (won) return;
    gen++;
    clearTimers();
    stopQTimer(); stopSpeech(); stopVoice();
    battling = false; attacking = false; attackAnim = null; introAnim = null; retry = true;
    combo = 0;
    if (els) {
      els.status.textContent = "Hết tim! Bạn đã thua trận. Bấm Đánh lại từ đầu để chơi lại.";
      els.result.textContent = "";
      els.opts.textContent = "";
    }
    applyView();
    focusEl(els.start);
    sfx("tone", 200, 50, .5, "sawtooth", .1);
    drawStill();
  }

  function winBattle(skipped) {
    if (won) return;
    gen++;
    clearTimers();
    stopQTimer(); stopSpeech(); stopVoice();
    won = true; battling = false; attacking = false; attackAnim = null; introAnim = null; combo = 0;
    if (skipped) { bossHP = 0; bossDeadAt = performance.now(); }
    updBoss();
    if (!els) return;
    els.opts.textContent = "";
    els.sec.classList.remove("battling");
    els.sec.classList.add("won");
    applyView();
    els.skipBattle.hidden = true;
    els.next.disabled = false;
    els.q.textContent = skipped ? "Bỏ qua trận đấu — tới trang đăng ký nhé!" : "Cả 3 thầy đều gục ngã!";
    els.result.textContent = skipped
      ? "Đã bỏ qua trò chơi — cổng vào lễ đã mở!"
      : (hearts >= 3
        ? "🎉 Hạ cả 3 thầy tuyệt đối — không mất tim nào! Cổng đăng ký đã mở!"
        : "🎉 Hạ cả 3 thầy! Cổng đăng ký đã mở!");
    els.status.textContent = els.result.textContent;
    focusEl(els.next);
    ensureScene();
    rings.push({ x: scene.bx, y: scene.groundY - 100 * scene.s, t0: performance.now() });
    burstAt(scene.bx, scene.groundY - 90 * scene.s, 40, "#FFD257");
    sfx("fanfare");
    startLoop();
    drawStill();
  }

  function startBattle() {
    if (battling || won) return;
    gen++;
    clearTimers();
    stopQTimer(); stopSpeech(); stopVoice();
    retry = false;
    stage = 0; bossMax = BOSSES[0].max; bossHP = bossMax;
    hearts = 3; qIdx = 0; combo = 0; qTimeLeft = Q_SECONDS;
    enragedShown.clear(); resetVisualFx();
    bossDeadAt = 0; bossEnterAt = performance.now();
    battling = true; attacking = false; attackAnim = null; introAnim = null;
    if (els) {
      els.result.textContent = "";
      els.skipBattle.hidden = false;
      els.next.disabled = true;
      els.quote.textContent = BOSSES[0].quote;
      updBossTitle(); updBoss();
      els.status.textContent = "Bắt đầu trận đấu! " + BOSSES[0].name + " — " + bossMax + " HP.";
    }
    applyView();
    ensureScene();
    renderQuestion();
    setOptsDisabled(true);
    focusEl(els.q);
    updBossTitle(); updBoss();
    startLoop();
    drawStill();
    const token = gen;
    later(() => { if (token === gen) triggerBossIntro(); }, reduced ? 300 : 650);
  }

  /* ---------- Sự kiện ---------- */
  function bind() {
    els.start.addEventListener("click", startBattle);
    els.skipGame.addEventListener("click", () => winBattle(true));
    els.skipBattle.addEventListener("click", () => winBattle(true));
    els.next.addEventListener("click", () => { if (cfg.onNext) cfg.onNext(); });
    if (mq) {
      mqHandler = () => {
        reduced = mq.matches;
        if (!active) return;
        if (reduced) { stopLoop(); drawStill(); }
        else startLoop();
      };
      if (mq.addEventListener) mq.addEventListener("change", mqHandler);
      else if (mq.addListener) mq.addListener(mqHandler);
    }
    resizeHandler = () => {
      if (!active) return;
      if (fitBattle()) { computeScene(); drawStill(); }
    };
    window.addEventListener("resize", resizeHandler);
  }

  /* ---------- API công khai ---------- */
  function init(options) {
    cfg = options || {};
    reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    els = {
      sec: qs("#dau-truong"), stage: qs("#arenaStage"), canvas: qs("#starCanvas"),
      intro: qs("#arenaIntro"), introHead: qs(".arena-head"), introSub: qs(".arena-sub"),
      introActions: qs(".arena-actions"), start: qs("#starStart"),
      skipGame: qs("#skipGame"), skipBattle: qs("#skipBattle"),
      bottom: qs("#battleBottom"), quote: qs("#bossQuote"),
      q: qs("#quizQ"), opts: qs("#quizOpts"), qTimer: qs("#qTimer"), qTimerFill: qs("#qTimerFill"),
      qNum: qs("#qNum"), result: qs("#bossResult"), next: qs("#bossNext"),
      bossName: qs("#bossName"), hpShell: qs("#bossHpShell"), hpFill: qs("#bossHpFill"),
      hpTxt: qs("#hpTxt"), hearts: qs("#hearts"), comboTxt: qs("#comboTxt"),
      segs: qsa(".segbar i"), speech: qs("#bossSpeech"), speechText: qs("#bossSpeechText"),
      status: qs("#battleStatus")
    };
    if (els.q) els.q.tabIndex = -1;
    if (!els.sec || !els.canvas) return;
    ctx = els.canvas.getContext("2d");
    if (!ctx) return;
    bind();
    resetBattleState();
    applyView();
  }

  function enter() {
    if (!els) return;
    active = true;
    if (!battling && !won) {
      resetBattleState();
      applyView();
    } else {
      applyView();
    }
    lastDraw = 0;
    startLoop();
    drawStill();
  }

  function leave() {
    if (!els) return;
    active = false;
    stopLoop();
    if (battling) {
      resetBattleState();
      applyView();
    } else {
      clearTimers();
      stopQTimer();
      stopSpeech();
      stopVoice();
      if (introAnim) introAnim = null;
    }
  }

  window.BossGame = { init, enter, leave };
})();
