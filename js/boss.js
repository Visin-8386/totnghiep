/* ============================================================
   BOSS — Đấu trường tốt nghiệp (game nhỏ 3 thầy)
   Phụ thuộc: window.BossMoves, assets/player-graduate.svg.
   Xuất window.BossGame = { init, enter, leave }.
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
      quote: "\"Muốn qua ải của thầy thì phải trả lời đúng đấy!\"",
      special: { kind: "rule", name: "LUẬT LÀ LUẬT", line: "Luật là luật!" },
      enrage: "Luật là luật, lần này trừ điểm thật đấy!"
    },
    {
      name: "THẦY PHAN ĐỨC TRÍ", short: "THẦY TRÍ", max: 40,
      quote: "\"Trang trọng đấy... nhưng đề của thầy hôm nay khó hơn đấy em.\"",
      special: { kind: "choice", name: "LỰA CHỌN CỦA BẠN", line: "Đó là sự lựa chọn của các bạn..." },
      enrage: "Đó là sự lựa chọn của các bạn... lần này!"
    },
    {
      name: "THẦY WOLF", short: "THẦY WOLF", max: 20, enrageOnEnter: true,
      quote: "\"Sói già rừng thông đây. Qua được ải cuối thì cổng lễ mở!\"",
      special: { kind: "fail", name: "RỚT MÔN", line: "Rớt môn!" },
      enrage: "Gừ... rớt môn thật đấy!"
    }
  ];

  const ARENA_IMG = { macbook: null, apple: null, siri: null, wolf: null };
  function loadArenaImg(key, path, cfg) {
    const im = new Image();
    im.onload = drawStill;
    ARENA_IMG[key] = im;
    im.src = typeof cfg.asset === "function"
      ? cfg.asset(path)
      : path + (cfg.version ? "?v=" + encodeURIComponent(cfg.version) : "");
  }

  const REALM = [
    { kicker: "LÃNH ĐỊA 01 · KEYNOTE COURT", title: "THẦY VŨ THANH HIỀN", sub: "AI · LUẬT LÀ LUẬT" },
    { kicker: "LÃNH ĐỊA 02 · DATABASE WARD", title: "THẦY PHAN ĐỨC TRÍ", sub: "SQL · ĐƠN NGHỈ BỊ TỪ CHỐI" },
    { kicker: "LÃNH ĐỊA 03 · BLOOD MOON SERVER", title: "THẦY WOLF", sub: "CMD · LINUX · RỚT MÔN" }
  ];

  const ENRAGE_THEME = [
    { id: "law", kicker: "⚠ AI QUÁ TẢI · LUẬT LÀ LUẬT", burst: "#FFB347", tone: [220, 80, .42, "sawtooth", .14], noise: [.28, .18, 900] },
    { id: "choice", kicker: "⚠ ĐƠN NGHỈ BỊ TỪ CHỐI!", burst: "#7FE9FF", tone: [660, 1320, .38, "sine", .12], noise: [.18, .1, 2600] },
    { id: "wolf", kicker: "⚠ ROOT RỚT MÔN · SÓI MÁU", burst: "#FF3B3B", tone: [140, 55, .5, "sawtooth", .15], noise: [.32, .2, 520] }
  ];

  const QUESTIONS = [
    { q: "Trong vali kỷ niệm, cả nhóm đã đi dã ngoại ở đâu?", move: "ĐÁ LĂN NÚI",
      opts: [{ t: "Đi biển tắm nắng", ok: false }, { t: "Leo núi ngắm cảnh", ok: true }, { t: "Về quê thăm họ hàng", ok: false }] },
    { q: "Ngành học ghi trong hồ sơ là gì?", move: "CODE BÃO",
      opts: [{ t: "Kiến trúc", ok: false }, { t: "Ngôn ngữ Anh", ok: false }, { t: "Công nghệ thông tin", ok: true }] },
    { q: "Hồ sơ ghi trạng thái gì?", move: "QUÉT MẶT",
      opts: [{ t: "Đã tốt nghiệp", ok: false }, { t: "Sắp tốt nghiệp", ok: true }, { t: "Đang thực tập", ok: false }] },
    { q: "Môn thể thao nào có trong ảnh ở vali kỷ niệm?", move: "NÉM BÓNG 3 ĐIỂM",
      opts: [{ t: "Bóng đá", ok: false }, { t: "Cầu lông", ok: false }, { t: "Bóng rổ", ok: true }] },
    { q: "Vật gì luôn đi cùng Hoàng trong các bức ảnh?", move: "TIA LAZE KÍNH CẬN",
      opts: [{ t: "Mũ lưỡi trai", ok: false }, { t: "Tai nghe chụp tai", ok: false }, { t: "Cặp kính cận", ok: true }] }
  ];

  const VOICE_FILES = [
    "assets/voice-hien.mp3",
    "assets/voice-tri.mp3",
    "assets/voice-wolf.mp3"
  ];

  const Q_SECONDS = 20;
  const IDLE_SUB = "Trả lời 5 câu hỏi vui để hạ 3 thầy. Đúng thì thầy mất máu; sai hoặc hết giờ thì bạn mất 1 tim (có 3 tim). Đúng 3 câu liên tiếp sẽ hồi 1 tim. Không chơi cũng không sao, cứ bỏ qua.";
  const GAMEOVER_SUB = "Hết tim rồi! Bấm “Đánh lại từ đầu” để phục thù 3 thầy nhé.";

  /* ---------- Chiêu cuối của 3 thầy ---------- */
  const ULT_THEME = {
    rule: {
      c1: "#7A1510", c2: "#FFD257", c3: "#FF5A3C", glow: "rgba(255,96,60,.52)",
      flash: "255,233,163", spark1: "#FFD257", spark2: "#FF5A3C", ring: "#FFD257"
    },
    choice: {
      c1: "#12306E", c2: "#9FE8FF", c3: "#3C8CFF", glow: "rgba(80,170,255,.52)",
      flash: "210,244,255", spark1: "#9FE8FF", spark2: "#4D9BFF", ring: "#7FE4FF"
    },
    fail: {
      c1: "#3D0D2A", c2: "#FFB05C", c3: "#FF3D5E", glow: "rgba(255,72,98,.5)",
      flash: "255,224,206", spark1: "#FFB05C", spark2: "#FF3D5E", ring: "#FF8A6B"
    }
  };
  const BOSS_ATK_MS = 950;       // gồng + phóng chiêu tới lúc trúng đòn (bình thường)
  const BOSS_ATK_AFTER_MS = 520; // diễn hoạt va chạm trước khi mở câu tiếp theo
  const BOSS_INTRO_MS = 1500;    // thầy xuất hiện + biểu diễn tuyệt kỹ (bình thường)
  const ULT_CHARGE = .42;        // tỉ lệ thời gian gồng chiêu trong một chiêu cuối
  const ULT_IMPACT_MS = 820;     // thời gian hiệu ứng va chạm
  const KO_FALL_MS = 900;        // thời gian thầy ngã gục xuống sàn
  const KO_DUR = 980;            // thời lượng cắt cảnh hạ gục (bình thường)
  /* Nhịp "act" theo PixelFX: gồng ngược hướng → buông → đứng hình lúc trúng → hồi */
  const PLAYER_WINDUP_MS = 170;  // gồng trước khi phóng chiêu
  const PLAYER_FLIGHT_MS = 430;  // chiêu bay tới mục tiêu (tổng 600ms như trước)
  const HIT_STOP_PLAYER_MS = 90; // đứng hình khi đòn người chơi trúng boss (hits[].stop)
  const HIT_STOP_BOSS_MS = 110;  // đứng hình khi tuyệt kỹ boss trúng người chơi
  const HERO_FRAME_MS = 60;      // một khoảnh khắc trắng duy nhất cho mọi cú buông/va chạm

  /* ---------- Trạng thái module ---------- */
  let els = null, cfg = {};
  let active = false, reduced = false, rafId = 0, lastDraw = 0, idlePaceId = 0;
  let battling = false, won = false, retry = false, attacking = false;
  let attackAnim = null, introAnim = null;
  let introTimerId = 0, attackHitTimerId = 0, attackAfterTimerId = 0;
  let bossHP = 40, hearts = 3, qIdx = 0, combo = 0, qTimeLeft = Q_SECONDS;
  let stage = 0, bossMax = 40, bossEnterAt = 0, bossDeadAt = 0;
  let bossShake = 0, playerShake = 0, bossFlash = 0, playerFlash = 0;
  let bSparks = [], bFloats = [], rings = [], bStars = [], bPapers = [];
  let ultImpact = null, koFx = null, playerImpact = null, hitFreeze = null, bossHitAt = 0;
  const enragedShown = new Set();
  let ctx = null, moves = null, ascend = null, ascendAt = 0, ascending = false, heroImgs = null, playerImg = null, BW = 0, BH = 0, dpr = 0;
  let scene = { px: 0, bx: 0, groundY: 0, s: 1, top: 0, bottom: 0, x0: 0, stageW: 0, availH: 0 };
  let sceneDirty = true;
  let timers = new Set(), qTimerId = null, talkTimerId = null, qLast = 0;
  let lastFrameNow = 0;
  let talkingUntil = 0;
  let gen = 0;
  let mq = null, mqHandler = null, resizeHandler = null;

  /* ---------- Tiện ích ---------- */
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function every(fn, ms) {
    const id = setInterval(fn, ms);
    timers.add(id);
    return id;
  }
  function clearTimers() {
    for (const id of timers) { clearTimeout(id); clearInterval(id); }
    timers.clear();
    introTimerId = 0; attackHitTimerId = 0; attackAfterTimerId = 0;
    qTimerId = null; talkTimerId = null; idlePaceId = 0;
    hitFreeze = null;
  }
  function cancelTimer(id) {
    if (!id) return;
    clearTimeout(id); clearInterval(id);
    timers.delete(id);
  }
  /* Dời toàn bộ mốc thời gian hiệu ứng sang phải sau hit-stop để chúng
     tiếp tục từ khung hình va chạm thay vì bị nhảy mất đoạn đầu */
  function shiftFxTime(d) {
    if (ultImpact) ultImpact.t0 += d;
    if (playerImpact) playerImpact.t0 += d;
    if (bossHitAt) bossHitAt += d;
    if (bossFlash) bossFlash += d;
    if (playerFlash) playerFlash += d;
    for (const rg of rings) if (rg.t0 > 0) rg.t0 += d;
  }
  function announceArena(msg) {
    if (els && els.arenaLive) els.arenaLive.textContent = msg;
  }
  function sfx(name, a, b, c, d, e, f) {
    if (!cfg.sfx) return;
    try {
      if (typeof cfg.sfx[name] === "function") cfg.sfx[name](a, b, c, d, e, f);
    } catch (err) { /* âm thanh lỗi không được làm hỏng game */ }
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /* hero frame: 1-2 khung hình trắng tính theo thời gian thực của mỗi hiệu ứng */
  function heroFlash(progress, effectMs) {
    return clamp(1 - (progress * effectMs) / HERO_FRAME_MS, 0, 1);
  }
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
      els.start.textContent = retry ? "↻ Đánh lại từ đầu" : "Vào trận";
      els.introSub.textContent = retry ? GAMEOVER_SUB : IDLE_SUB;
      els.introSub.classList.toggle("is-warn", !!retry);
    }
    syncArenaLayout();
    sceneDirty = true;
  }

  function hudTop(stageR) {
    let top = 8;
    [els.hudLeft, els.hudRight].forEach(h => {
      if (!h) return;
      const r = h.getBoundingClientRect();
      if (r.height > 0) top = Math.max(top, r.bottom - stageR.top + 8);
    });
    return top;
  }
  /* Đo HUD trên & khay đáp án dưới để đặt lời thoại / băng tuyệt kỹ vào đúng dải trống */
  function syncArenaLayout() {
    if (!els || !els.sec || !els.stage) return;
    const stageR = els.stage.getBoundingClientRect();
    const H = stageR.height || window.innerHeight || 1;
    const W = stageR.width || window.innerWidth || 1;
    const fighting = battling || won;
    const top = fighting ? hudTop(stageR) : 8;
    let limit = H - 8;
    if (!els.bottom.hidden) {
      const br = els.bottom.getBoundingClientRect();
      if (br.height > 0) limit = Math.min(limit, br.top - stageR.top - 8);
    }
    if (limit < top) limit = top; // không đẩy băng tuyệt kỹ xuống đè khay đáp án
    els.sec.style.setProperty("--arena-top", Math.round(top) + "px");
    if (!els.ult) return;
    // bbox sau khi xoay + biên an toàn cho nhịp scale của animation, lấy banner cao nhất
    const halfOf = (el, varName, defRot) => {
      if (!el) return 0;
      const rot = Math.abs(parseFloat(getComputedStyle(el).getPropertyValue(varName)));
      const rad = (isFinite(rot) ? rot : defRot) * Math.PI / 180;
      const bw = Math.min(el.offsetWidth || W, W);
      const bh = el.offsetHeight || 0;
      return ((bh + bw * Math.sin(rad)) / 2) * 1.06 + 2;
    };
    const half = Math.max(
      halfOf(els.ult, "--ult-rot", 3.2),
      halfOf(els.ko, "--ko-rot", 2.4)
    );
    let mid = (top + limit) / 2;
    if (els.speech && els.speech.classList.contains("show")) {
      const sr = els.speech.getBoundingClientRect();
      if (sr.height > 0) mid = Math.max(mid, sr.bottom - stageR.top + 6 + half);
    }
    const lo = top + half, hi = limit - half;
    mid = hi >= lo ? clamp(mid, lo, hi) : (top + limit) / 2;
    els.sec.style.setProperty("--ult-mid", Math.round(mid) + "px");
  }

  function resetVisualFx() {
    bSparks = []; bFloats = []; rings = [];
    bossShake = playerShake = 0; bossFlash = playerFlash = 0;
    ultImpact = null; playerImpact = null; hitFreeze = null; bossHitAt = 0;
    hideUltBanner(); clearKoFx();
  }

  function ultKind(kind) {
    if (typeof kind === "number") return (BOSSES[kind] && BOSSES[kind].special.kind) || "rule";
    return kind === "choice" || kind === "fail" ? kind : "rule";
  }
  function hideUltBanner() {
    if (els && els.ult) els.ult.classList.remove("show");
  }
  function showUltBanner(kind) {
    if (!els || !els.ult || reduced) return;
    const k = ultKind(kind);
    const boss = BOSSES.find(b => b.special.kind === k) || BOSSES[0];
    els.ult.setAttribute("data-kind", k);
    if (els.ultKicker) els.ultKicker.textContent = boss.short + " · TUYỆT KỸ";
    if (els.ultName) els.ultName.textContent = boss.special.name;
    /* các băng chữ chỉ hiện một cái một lúc — tránh đè chữ lên nhau */
    if (els.realmCard) els.realmCard.classList.remove("show");
    if (els.enrage) els.enrage.classList.remove("show");
    if (els.ko) els.ko.classList.remove("show");
    els.ult.classList.remove("show");
    syncArenaLayout();
    void els.ult.offsetWidth;
    els.ult.classList.add("show");
  }
  function hideKoBanner() {
    if (els && els.ko) els.ko.classList.remove("show");
  }
  function showKoBanner(idx) {
    if (!els || !els.ko || reduced) return;
    const boss = BOSSES[idx] || BOSSES[0];
    if (els.koKicker) els.koKicker.textContent = boss.short + " · ẢI " + (idx + 1) + "/" + BOSSES.length;
    if (els.koName) els.koName.textContent = "K.O.!";
    if (els.ult) els.ult.classList.remove("show");
    if (els.enrage) els.enrage.classList.remove("show");
    if (els.realmCard) els.realmCard.classList.remove("show");
    els.ko.classList.remove("show");
    syncArenaLayout();
    void els.ko.offsetWidth;
    els.ko.classList.add("show");
  }
  function clearKoFx() {
    koFx = null; bPapers = []; bFloats = [];
    hideKoBanner();
  }
  function ultSfxStart(kind, durSec) {
    const k = ultKind(kind);
    const launchAt = Math.max(0, durSec * ULT_CHARGE);
    if (k === "rule") {
      sfx("tone", 120, 360, .4, "sawtooth", .06);
      sfx("tone", 70, 180, .38, "square", .04);
      sfx("noise", .2, .06, 1400, launchAt);
      sfx("tone", 420, 900, .22, "triangle", .08, launchAt);
    } else if (k === "choice") {
      sfx("tone", 280, 880, .4, "sine", .06);
      sfx("tone", 420, 1320, .34, "triangle", .05, .05);
      sfx("noise", .22, .07, 2600, launchAt);
      sfx("tone", 1320, 520, .26, "sine", .08, launchAt);
    } else {
      sfx("tone", 160, 70, .32, "sawtooth", .08);
      sfx("tone", 90, 240, .38, "square", .05, .08);
      sfx("noise", .2, .1, 900, launchAt);
      sfx("tone", 700, 180, .28, "sawtooth", .08, launchAt);
    }
  }
  function ultSfxImpact(kind) {
    const k = ultKind(kind);
    if (k === "rule") {
      sfx("tone", 170, 34, .5, "square", .14);
      sfx("tone", 90, 28, .48, "sine", .22);
      sfx("noise", .4, .2, 650);
    } else if (k === "choice") {
      sfx("tone", 1320, 180, .34, "sawtooth", .12);
      sfx("tone", 220, 60, .3, "square", .1);
      sfx("noise", .3, .16, 2800);
    } else {
      sfx("tone", 220, 46, .45, "sawtooth", .15);
      sfx("tone", 110, 36, .4, "square", .12);
      sfx("noise", .38, .2, 1100);
    }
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
    clearAscension();
    if (!els) return;
    els.opts.textContent = "";
    els.result.textContent = "";
    els.status.textContent = "";
    if (els.arenaLive) els.arenaLive.textContent = "";
    els.quote.textContent = BOSSES[0].quote;
    els.q.textContent = "Bấm “Vào trận” để bắt đầu, 3 thầy đang chờ!";
    els.skipBattle.hidden = false;
    els.next.disabled = true;
    els.sec.classList.remove("introing", "enrage-flash");
    delete els.sec.dataset.enrage;
    delete els.sec.dataset.enraged;
    if (els.realmCard) els.realmCard.classList.remove("show");
    if (els.enrage) els.enrage.classList.remove("show");
    els.bossName.classList.remove("enraged");
    els.hpShell.classList.remove("enraged");
    els.speech.classList.remove("show");
    els.speechText.textContent = "";
    els.qTimer.setAttribute("aria-valuenow", String(Q_SECONDS));
    els.qTimerFill.style.width = "100%";
    els.qNum.textContent = Q_SECONDS + "s";
    els.bossName.textContent = "BOSS 1/" + BOSSES.length + " · " + BOSSES[0].name;
    if (els.canvas) els.canvas.setAttribute("aria-label",
      "Sân đấu trường: Lê Hoàng đối mặt ba thầy Vũ Thanh Hiền, Phan Đức Trí và Wolf");
    updBoss();
  }

  function updBossTitle() {
    els.bossName.textContent = "BOSS " + (stage + 1) + "/" + BOSSES.length + " · " + BOSSES[stage].name;
    els.hpShell.setAttribute("aria-label", "Máu " + BOSSES[stage].name);
    if (els.canvas) els.canvas.setAttribute("aria-label",
      "Sân đấu trường: Lê Hoàng đối mặt " + BOSSES[stage].name);
    const angry = enragedShown.has(stage) && bossHP > 0 && !won;
    els.quote.textContent = angry ? BOSSES[stage].enrage : BOSSES[stage].quote;
    els.bossName.classList.toggle("enraged", angry);
    els.hpShell.classList.toggle("enraged", angry);
    if (!angry) {
      if (els.enrage) els.enrage.classList.remove("show");
      delete els.sec.dataset.enrage;
      delete els.sec.dataset.enraged;
    } else {
      const th = ENRAGE_THEME[stage] || ENRAGE_THEME[0];
      els.sec.dataset.enrage = th.id;
      if (els.enrageKicker) els.enrageKicker.textContent = th.kicker;
    }
  }

  /* Thẻ mở màn lãnh địa — chỉ hiệu ứng, không chặn thao tác */
  function showRealmCard() {
    if (!els || !els.realmCard || reduced || stage < 0 || stage >= REALM.length) return;
    const r = REALM[stage];
    const th = ENRAGE_THEME[stage] || ENRAGE_THEME[0];
    els.sec.dataset.enrage = th.id;
    if (els.realmKicker) els.realmKicker.textContent = r.kicker;
    if (els.realmTitle) els.realmTitle.textContent = r.title;
    if (els.realmSub) els.realmSub.textContent = r.sub;
    if (els.ult) els.ult.classList.remove("show");
    if (els.enrage) els.enrage.classList.remove("show");
    if (els.ko) els.ko.classList.remove("show");
    els.realmCard.classList.remove("show");
    void els.realmCard.offsetWidth;
    els.realmCard.classList.add("show");
    later(() => els.realmCard.classList.remove("show"), 1300);
  }

  /* Chỉ hiệu ứng/âm thanh/thông báo — không đổi HP, tim hay luật chơi */
  function showEnrage() {
    if (!els || !els.enrage) return;
    const th = ENRAGE_THEME[stage] || ENRAGE_THEME[0];
    ensureScene();
    els.sec.dataset.enrage = th.id;
    els.sec.dataset.enraged = "1";
    if (els.realmCard) els.realmCard.classList.remove("show");
    if (els.ult) els.ult.classList.remove("show");
    if (els.ko) els.ko.classList.remove("show");
    if (els.enrageKicker) els.enrageKicker.textContent = th.kicker;
    els.bossName.classList.add("enraged");
    els.hpShell.classList.add("enraged");
    if (els.enrageName) els.enrageName.textContent = BOSSES[stage].short + " NỔI GIẬN!";
    els.enrage.classList.remove("show");
    void els.enrage.offsetWidth;
    els.enrage.classList.add("show");
    els.sec.classList.remove("enrage-flash");
    void els.sec.offsetWidth;
    els.sec.classList.add("enrage-flash");
    later(() => els.sec.classList.remove("enrage-flash"), 720);
    if (!reduced) burstAt(scene.bx, scene.groundY - 120 * scene.s, 22, th.burst);
    sfx("tone", th.tone[0], th.tone[1], th.tone[2], th.tone[3], th.tone[4]);
    sfx("noise", th.noise[0], th.noise[1], th.noise[2]);
    announceArena(BOSSES[stage].short + " nổi giận! " + BOSSES[stage].enrage);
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
    els.hearts.setAttribute("aria-label", "Còn " + h + " trên 3 tim");
    els.segs.forEach((el, i) => el.classList.toggle("off", i >= h));
    els.comboTxt.textContent = combo >= 2 ? "COMBO x" + combo : "";
    if (battling && !won && bossHP > 0 && bossHP <= bossMax / 2 && !enragedShown.has(stage)) {
      enragedShown.add(stage);
      updBossTitle();
      showEnrage();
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
    BW = w; BH = h; dpr = d; sceneDirty = true;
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
      // Desktop giữ nguyên 92 như cũ; chỉ đẩy xuống dưới HUD trên màn hình hẹp/thấp.
      const hud = hudTop(wrapRect);
      top = Math.min(92, hud);
      if (BW <= 480 || BH < 560) top = Math.min(hud, Math.min(BH * 0.34, 145));
      const bh = els.bottom.hidden ? 0 : els.bottom.getBoundingClientRect().height;
      bottom = BH - bh - 10;
    } else {
      const head = els.introHead.getBoundingClientRect();
      const acts = els.introActions.getBoundingClientRect();
      top = Math.max(58, head.bottom - wrapRect.top + 6);
      bottom = Math.min(BH - 6, acts.top - wrapRect.top - 6);
    }
    /* không bao giờ vượt quá khay đáp án; khi thiếu chiều cao thì co s, không đè khay */
    bottom = Math.max(top + 24, bottom);
    const availH = bottom - top;
    const stageW = Math.min(BW, fighting ? 880 : 660);
    const x0 = (BW - stageW) / 2;

    if (fighting) {
      const s = clamp(Math.min(availH / 255, stageW / 470), 0.06, 1.9);
      const figH = 198 * s;
      let groundY = top + (availH + figH) / 2;
      groundY = Math.min(bottom, Math.max(top + figH, groundY));
      scene = { px: x0 + stageW * .22, bx: x0 + stageW * .76, groundY, s, top, bottom, x0, stageW, availH };
    } else {
      const labelH = 30;
      const s = clamp(Math.min(Math.max(8, availH - labelH) / 205, stageW / 470), 0.06, 1.35);
      const blockH = 196 * s + labelH;
      const groundY = Math.min(bottom, top + Math.max(0, (availH - blockH) / 2) + 196 * s);
      scene = { px: 0, bx: 0, groundY, s, top, bottom, x0, stageW, availH };
    }
    return scene;
  }
  function ensureScene() { fitBattle(); computeScene(); sceneDirty = false; return scene; }

  /* ---------- Hiệu ứng hạt / chữ ---------- */
  function addFloat(x, y, txt, col, size) {
    if (reduced) return;
    if (scene && scene.top) y = Math.max(scene.top + 22, y);
    bFloats.push({ x, y, txt, life: 1.35, col: col || "#FFE9A3", size: size || 1 });
  }
  function burstAt(x, y, n, color) {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = 50 + Math.random() * 170;
      bSparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: 1,
        sz: 2 + Math.random() * 3.2, c: color || "#F2B63D"
      });
    }
  }
  function scatterPapers(x, y, s, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = (90 + Math.random() * 190) * s;
      bPapers.push({
        x: x + (Math.random() - .5) * 70 * s,
        y: y + (Math.random() - .5) * 90 * s,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130 * s,
        rot: Math.random() * 6.28, vr: (Math.random() - .5) * 9,
        w: (14 + Math.random() * 8) * s, h: (19 + Math.random() * 9) * s,
        s: s, life: 1.7 + Math.random() * .7
      });
    }
  }

  /* ---------- Vẽ nhân vật (nguồn gốc tại chân, đơn vị "world") ---------- */
  /* SVG 400×500: người cao từ y=26 (mũ) tới y=476 (chân); scale để cao ~196px
     bằng thầy chibi, neo chân tại (0,0) */
  const PLAYER_SVG_K = 196 / 450;
  const PLAYER_EYE_X = [-10, 10], PLAYER_EYE_Y = -133;

  function drawPlayer(x, y, lunge, pose, nowArg) {
    const now = nowArg || performance.now();
    const crouch = (pose && !reduced) ? pose.crouch : 0;
    const lean = (pose && !reduced) ? pose.lean : 0;
    const hero = (pose && !reduced) ? pose.hero : 0;
    const bob = reduced ? 0 : Math.sin(now / 2800 * 6.283) * 2.5;
    ctx.save(); ctx.translate(x + (lunge || 0), y + bob);
    ctx.save();
    ctx.translate(0, crouch); ctx.rotate(lean);
    /* khung hình trắng 1-2 frame lúc buông chiêu (hero frame) */
    if (hero > .02 && !reduced) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const hg = ctx.createRadialGradient(0, -106, 8, 0, -106, 108);
      hg.addColorStop(0, "rgba(255,255,255," + (.42 * hero).toFixed(3) + ")");
      hg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -106, 108, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    if (playerImg && playerImg.complete && playerImg.naturalWidth) {
      ctx.drawImage(playerImg, -200 * PLAYER_SVG_K, -476 * PLAYER_SVG_K, 400 * PLAYER_SVG_K, 500 * PLAYER_SVG_K);
    } else {
      /* dự phòng khi ảnh chưa tải xong */
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath(); ctx.ellipse(0, 6, 50, 9, 0, 0, 6.29); ctx.fill();
      const g = ctx.createLinearGradient(0, -120, 0, 0);
      g.addColorStop(0, "#4658A6"); g.addColorStop(1, "#1F2856");
      ctx.fillStyle = g; ctx.strokeStyle = "#3B2418"; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(-26, -118); ctx.lineTo(26, -118); ctx.lineTo(56, 2); ctx.lineTo(-56, 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#FDD5B6"; ctx.beginPath(); ctx.ellipse(0, -152, 42, 40, 0, 0, 6.29); ctx.fill(); ctx.stroke();
    }
    /* lóa tròng kính khi phóng chiêu */
    if (attacking && attackAnim && attackAnim.from === "player") {
      const acc = (pose && pose.theme) ? pose.theme.accent : "#FFFDF4";
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = hero > .2 ? "#FFFDF4" : acc;
      ctx.lineWidth = 2.2 + hero * 1.8; ctx.lineCap = "round";
      for (const ex of PLAYER_EYE_X) {
        ctx.beginPath(); ctx.moveTo(ex - 9, PLAYER_EYE_Y - 9); ctx.lineTo(ex + 8, PLAYER_EYE_Y + 8); ctx.stroke();
      }
      ctx.restore();
    }
    /* biểu cảm trúng đòn: mắt X như thầy */
    if (playerFlash && now - playerFlash < 780) {
      ctx.save(); ctx.strokeStyle = "#7A1F16"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
      for (const ex of PLAYER_EYE_X) {
        ctx.beginPath();
        ctx.moveTo(ex - 8, PLAYER_EYE_Y - 8); ctx.lineTo(ex + 8, PLAYER_EYE_Y + 8);
        ctx.moveTo(ex + 8, PLAYER_EYE_Y - 8); ctx.lineTo(ex - 8, PLAYER_EYE_Y + 8);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  }

  /* Ba hào quang RIÊNG cho ba thầy — chỉ vẽ, không đổi trạng thái/trạng thái game */
  /* 1) Thầy Hiền · PHÁN QUYẾT: đỏ-vàng, gai vuông góc, vòng luật, ký hiệu §/= */
  function drawLawAura(now, calm) {
    const t = calm ? 0 : now / 1000, cx = 0, cy = -98;
    const pulse = calm ? 1 : .9 + .1 * Math.sin(t * 9);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const bloom = ctx.createRadialGradient(cx, cy, 8, cx, cy, 128 * pulse);
    bloom.addColorStop(0, "rgba(255,226,140,.55)");
    bloom.addColorStop(.4, "rgba(220,62,28,.34)");
    bloom.addColorStop(1, "rgba(150,20,10,0)");
    ctx.fillStyle = bloom; ctx.beginPath(); ctx.arc(cx, cy, 128 * pulse, 0, 6.29); ctx.fill();
    const beam = ctx.createLinearGradient(0, -260, 0, 0);
    beam.addColorStop(0, "rgba(255,210,87,0)");
    beam.addColorStop(.5, "rgba(255,180,60,.22)");
    beam.addColorStop(1, "rgba(200,40,20,0)");
    ctx.fillStyle = beam; ctx.fillRect(-58, -260, 116, 260);
    for (let i = 0; i < 12; i++) {
      const a = i * (6.28318 / 12) + (calm ? 0 : t * .28);
      const len = 86 + (calm ? 0 : 20 * Math.abs(Math.sin(t * 7 + i * 1.3)));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      const g = ctx.createLinearGradient(0, -26, 0, -len);
      g.addColorStop(0, "rgba(255,210,87,.7)"); g.addColorStop(1, "rgba(214,48,28,0)");
      ctx.fillStyle = g; ctx.fillRect(-7, -len, 14, len - 22);
      ctx.restore();
    }
    ctx.setLineDash([13, 9]);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(calm ? 0 : t * .6);
    ctx.strokeStyle = "rgba(255,215,87,.85)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 88, 0, 6.29); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(calm ? 0 : -t * .9);
    ctx.strokeStyle = "rgba(255,140,70,.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 64, 0, 6.29); ctx.stroke(); ctx.restore();
    ctx.setLineDash([]);
    if (!calm) {
      const glyphs = ["§", "=", "!", "¶"];
      ctx.font = "700 20px Oswald, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = 0; i < 4; i++) {
        const a = t * .8 + i * 1.57, r = 76 + 10 * Math.sin(t * 4 + i);
        ctx.globalAlpha = .75; ctx.fillStyle = "#FFD257";
        ctx.fillText(glyphs[i], cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = "rgba(255,217,87,.85)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -2, 50 + (calm ? 0 : 5 * Math.sin(t * 8)), 10, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }

  /* 2) Thầy Trí · LỰA CHỌN TÂM TRÍ: xanh dương–cyan, vòng xoay, 3 thẻ A/B/C, tia điện */
  function drawChoiceAura(now, calm) {
    const t = calm ? 0 : now / 1000, cx = 0, cy = -98;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const bloom = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130);
    bloom.addColorStop(0, "rgba(190,245,255,.58)");
    bloom.addColorStop(.42, "rgba(42,120,232,.34)");
    bloom.addColorStop(1, "rgba(20,60,160,0)");
    ctx.fillStyle = bloom; ctx.beginPath(); ctx.arc(cx, cy, 130, 0, 6.29); ctx.fill();
    const rings = [
      { r: 58, w: 2.4, sp: .7, a0: 0, span: 4.2, col: "rgba(200,248,255,.9)" },
      { r: 82, w: 3, sp: -1.05, a0: 1.1, span: 3.5, col: "rgba(120,220,255,.8)" },
      { r: 108, w: 2, sp: .45, a0: 2.4, span: 4.6, col: "rgba(70,150,255,.7)" }
    ];
    for (const R of rings) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(calm ? 0 : t * R.sp);
      ctx.strokeStyle = R.col; ctx.lineWidth = R.w;
      ctx.beginPath(); ctx.arc(0, 0, R.r, R.a0, R.a0 + R.span); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R.r, R.a0 + Math.PI, R.a0 + Math.PI + R.span * .6); ctx.stroke();
      ctx.restore();
    }
    const labels = ["A", "B", "C"];
    for (let i = 0; i < 3; i++) {
      const a = (calm ? 0 : t * .55) + i * (6.28318 / 3) - Math.PI / 2;
      const x = cx + Math.cos(a) * 96, y = cy + Math.sin(a) * 96;
      ctx.fillStyle = "rgba(20,70,150,.85)"; rrPath(x - 12, y - 12, 24, 24, 6); ctx.fill();
      ctx.strokeStyle = "#9FE8FF"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#FFFDF4"; ctx.font = "700 15px Oswald, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(labels[i], x, y + 1);
    }
    if (!calm) {
      const seed = Math.floor(now / 100);
      for (let k = 0; k < 3; k++) {
        const a = (seed * 1.3 + k * 2.1) % 6.28318;
        let px = cx + Math.cos(a) * 56, py = cy + Math.sin(a) * 56;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let j = 1; j <= 4; j++) {
          const aa = a + Math.sin(seed * 2 + k * 4 + j) * .22;
          px = cx + Math.cos(aa) * (56 + j * 15); py = cy + Math.sin(aa) * (56 + j * 15);
          ctx.lineTo(px, py);
        }
        ctx.strokeStyle = "rgba(90,200,255,.7)"; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = "#FFFDF4"; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    ctx.strokeStyle = "rgba(159,232,255,.9)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -2, 54 + (calm ? 0 : 5 * Math.sin(t * 7)), 10, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }

  /* 3) Thầy Wolf · SÓI MÁU: trăng máu, gai lông dựng bất đối xứng, vệt vuốt, tàn than */
  function drawWolfAura(now, calm) {
    const t = calm ? 0 : now / 1000, cx = 0, cy = -100;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const moon = ctx.createRadialGradient(0, -152, 8, 0, -152, 62);
    moon.addColorStop(0, "rgba(180,26,42,.8)");
    moon.addColorStop(.78, "rgba(120,12,28,.62)");
    moon.addColorStop(1, "rgba(90,8,20,0)");
    ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(0, -152, 62, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(255,90,74,.85)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -152, 56, 0, 6.29); ctx.stroke();
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + (i - 8.5) * .29 + (calm ? 0 : .04 * Math.sin(t * 11 + i));
      const len = 74 + ((i * 37) % 48) + (calm ? 0 : 10 * Math.sin(t * 12 + i * 2.1));
      const w = (i % 3 === 0) ? .12 : .07;
      const tx = cx + Math.cos(a) * len, ty = cy + Math.sin(a) * len;
      const g = ctx.createLinearGradient(cx, cy, tx, ty);
      g.addColorStop(0, "rgba(220,38,50,.78)"); g.addColorStop(1, "rgba(140,10,30,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - w) * 30, cy + Math.sin(a - w) * 30);
      ctx.lineTo(tx, ty);
      ctx.lineTo(cx + Math.cos(a + w) * 30, cy + Math.sin(a + w) * 30);
      ctx.closePath(); ctx.fill();
    }
    if (!calm) {
      const seed = Math.floor(now / 130);
      for (let k = 0; k < 3; k++) {
        const off = (seed * 2 + k * 17) % 40 - 20;
        const y = -112 + k * 34 + off * .3;
        ctx.beginPath(); ctx.moveTo(-76, y + 26); ctx.lineTo(76, y - 26);
        ctx.strokeStyle = "rgba(255,52,64,.7)"; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = "rgba(255,220,210,.75)"; ctx.lineWidth = 1.8; ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const p = (t * .7 + i * .19) % 1;
        const x = Math.sin(i * 3.1 + t) * (40 + (i % 4) * 10);
        const y = -12 - p * 200;
        ctx.globalAlpha = (1 - p) * .85;
        ctx.fillStyle = i % 2 ? "#FF9A6A" : "#FF3B3B";
        ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = "rgba(255,72,80,.85)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -2, 52 + (calm ? 0 : 7 * Math.sin(t * 9)), 11, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }

  function drawEnrageAura(now, calm) {
    if (stage === 0) drawLawAura(now, calm);
    else if (stage === 1) drawChoiceAura(now, calm);
    else drawWolfAura(now, calm);
  }

  /* clap: undefined = dáng thường; số 0..1 = đang vỗ tay (0 là hai tay chạm nhau) */
  function drawChibiFigure(variant, nowArg, calm, clap) {
    const cheer = clap !== undefined;
    const now = nowArg || performance.now();
    const enragedStatic = bossHP > 0 && (bossHP <= bossMax * .5 || enragedShown.has(stage));
    if (enragedStatic) drawEnrageAura(now, calm);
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
    if (cheer) { /* tay vỗ vẽ sau cùng để nằm trước thân */
    } else if (variant === 0) { /* Thầy Hiền: tay phải giơ dấu V */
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
    /* lông mày + dấu gân giận (hào quang đã vẽ phía sau thân ở đầu hàm) */
    const enraged = enragedStatic;
    if (enraged) {
      ctx.save();
      ctx.strokeStyle = "#FF5540"; ctx.lineWidth = 3; ctx.lineCap = "round";
      [-1, 1].forEach(dir => {
        const vx = dir * 31, vy = hy - 24;
        ctx.beginPath();
        ctx.moveTo(vx - 6, vy - 4); ctx.lineTo(vx + 1, vy + 2);
        ctx.moveTo(vx + 1, vy - 6); ctx.lineTo(vx - 5, vy + 3);
        ctx.stroke();
      });
      ctx.restore();
    }
    ctx.strokeStyle = enraged ? "#7A1F16" : "#3A2517"; ctx.lineWidth = enraged ? 5.5 : 4; ctx.lineCap = "round";
    const browOut = enraged ? 17 : cheer ? 14 : 13, browIn = enraged ? 5 : cheer ? 16 : 8; // vui thì mày giãn ra
    ctx.beginPath(); ctx.moveTo(-24, hy - browOut); ctx.lineTo(-7, hy - browIn); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, hy - browOut); ctx.lineTo(7, hy - browIn); ctx.stroke();
    /* mắt */
    const hurtNow = bossFlash && now - bossFlash < 450;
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
    const talkingNow = (talkingUntil && now < talkingUntil) || false;
    ctx.strokeStyle = "#6C3C28"; ctx.lineWidth = 2.8;
    if (cheer) { /* cười tươi */
      ctx.fillStyle = "#A83A44";
      ctx.beginPath(); ctx.moveTo(-11, hy + 20); ctx.quadraticCurveTo(0, hy + 37, 11, hy + 20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#4A3228"; ctx.lineWidth = 2; ctx.stroke();
    } else if (talkingNow) {
      const oh = reduced ? 6 : 4.5 + 3.5 * Math.abs(Math.sin(now / 75));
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
    if (cheer) drawClapArms(torsoCols[variant], skin, clap);
  }
  function drawClapArms(sleeve, skin, clap) {
    const gap = 3 + 17 * clap;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const d of [-1, 1]) {
      for (const [lw, col] of [[17, "rgba(20,14,10,.85)"], [12.5, sleeve]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(d * 30, -115); ctx.quadraticCurveTo(d * 49, -86, d * (gap + 8), -95); ctx.stroke();
      }
      ctx.save(); ctx.translate(d * gap, -101); ctx.rotate(d * .22);
      ctx.fillStyle = skin; ctx.strokeStyle = "rgba(74,50,40,.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 12, 0, 0, 6.29); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (clap < .2) { /* tia "bốp" lúc hai tay chạm nhau */
      ctx.strokeStyle = "#FFE9A3"; ctx.lineWidth = 3;
      for (const [x1, y1, x2, y2] of [[-9, -119, -16, -129], [0, -121, 0, -133], [9, -119, 16, -129]]) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
    ctx.restore();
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

  /* ---------- Nền đấu trường: mỗi thầy một "lãnh địa" riêng ---------- */
  const DOMAINS = [
    { top: "#47212C", mid: "#2A1420", bot: "#140F1D", beam: "rgba(255,180,80,.16)",
      floor: "rgba(255,200,120,.22)", floorMid: "rgba(110,32,30,.32)", edge: "rgba(255,210,87,.5)", grid: "rgba(255,210,87,.12)" },   // Thầy Hiền · Phòng phán quyết
    { top: "#1D335E", mid: "#152344", bot: "#0D1426", beam: "rgba(120,220,255,.15)",
      floor: "rgba(120,220,255,.2)", floorMid: "rgba(20,66,138,.34)", edge: "rgba(159,232,255,.5)", grid: "rgba(159,232,255,.11)" }, // Thầy Trí · Thư viện tâm trí
    { top: "#451423", mid: "#2A0E19", bot: "#120A11", beam: "rgba(255,90,74,.16)",
      floor: "rgba(255,90,80,.2)", floorMid: "rgba(88,14,32,.36)", edge: "rgba(255,90,90,.5)", grid: "rgba(255,90,90,.11)" }          // Thầy Wolf · Rừng máu
  ];

  /* Khung cửa sổ kính mờ dùng cho các "dấu ấn" riêng của từng thầy */
  function drawGlassWin(x, y, w, h, border, dots) {
    ctx.fillStyle = "rgba(10,8,16,.72)";
    rrPath(x, y, w, h, 7 * (scene.s || 1)); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 1.4; ctx.stroke();
    const bh = Math.max(10, 14 * (scene.s || 1));
    ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(x, y, w, bh);
    const cols = dots || ["#FF6B6B", "#FFD257", "#5DFF8A"];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(x + (8 + i * 9) * (scene.s || 1), y + bh / 2, 2.4 * (scene.s || 1), 0, 6.29); ctx.fill();
    }
    return y + bh;
  }

  function drawDomainScenery(d, t, angry) {
    const gy = scene.groundY + 4, s = scene.s || 1;
    ctx.save();
    if (d === 0) {
      /* THẦY HIỀN · Phòng phán quyết + đồ Apple + AI */
      const cols = [.07, .28, .72, .93];
      for (const fx of cols) {
        const x = BW * fx - 14 * s;
        const cg = ctx.createLinearGradient(x, 0, x + 28 * s, 0);
        cg.addColorStop(0, "rgba(18,7,12,.05)");
        cg.addColorStop(.5, "rgba(18,7,12,.62)");
        cg.addColorStop(1, "rgba(18,7,12,.05)");
        ctx.fillStyle = cg; ctx.fillRect(x, 0, 28 * s, gy);
        ctx.fillStyle = "rgba(232,238,248,.06)"; ctx.fillRect(x + 11 * s, 0, 3 * s, gy);
        ctx.strokeStyle = angry ? "rgba(255,210,87,.32)" : "rgba(255,210,87,.16)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + 28 * s, 0); ctx.lineTo(x + 28 * s, gy); ctx.stroke();
      }
      const lintel = Math.max(28, scene.top - 6);
      ctx.fillStyle = "rgba(20,8,12,.5)"; ctx.fillRect(0, lintel, BW, 14);
      ctx.strokeStyle = angry ? "rgba(255,210,87,.35)" : "rgba(255,210,87,.18)";
      ctx.beginPath(); ctx.moveTo(0, lintel + 14); ctx.lineTo(BW, lintel + 14); ctx.stroke();

      /* MacBook Pro THẬT (PNG nền trong suốt) + mạng AI chiếu ngay trong màn hình */
      const mw = Math.min(292 * s, BW * .5, 500), mh = mw * 643 / 800;
      const mx = BW * .5 - mw / 2, my = Math.max(lintel + 16 * s, gy - mh - 22 * s);
      if (ARENA_IMG.macbook && ARENA_IMG.macbook.complete && ARENA_IMG.macbook.naturalWidth) {
        ctx.globalAlpha = angry ? .92 : .75;
        ctx.drawImage(ARENA_IMG.macbook, mx, my, mw, mh);
        ctx.globalAlpha = 1;
      }
      /* chiếu mạng nơ-ron AI vào đúng vùng màn hình đen của MacBook */
      const sx = mx + mw * .095, sy = my + mh * .075, sw = mw * .63, sh = mh * .47;
      ctx.save();
      ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
      ctx.fillStyle = "rgba(8,14,26,.55)"; ctx.fillRect(sx, sy, sw, sh);
      const nodes = [];
      for (let layer = 0; layer < 3; layer++) {
        for (let k = 0; k < 3; k++) {
          nodes.push({ x: sx + sw * (.18 + layer * .32), y: sy + sh * (.2 + k * .3), layer, k });
        }
      }
      ctx.strokeStyle = angry ? "rgba(255,217,87,.85)" : "rgba(159,232,255,.65)"; ctx.lineWidth = 1.4;
      for (const a of nodes) for (const b of nodes) {
        if (b.layer !== a.layer + 1) continue;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = reduced ? 1 : .6 + .4 * Math.sin(t * 4 + i * .9);
        ctx.globalAlpha = .65 + .35 * pulse;
        ctx.fillStyle = angry ? "#FFD257" : "#9FE8FF";
        ctx.beginPath(); ctx.arc(n.x, n.y, (3.2 + pulse * 1.6) * s, 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      /* logo Apple thật + biểu tượng Siri thật (SVG cục bộ) */
      ctx.save();
      if (ARENA_IMG.apple && ARENA_IMG.apple.complete && ARENA_IMG.apple.naturalWidth) {
        ctx.globalAlpha = angry ? .42 : .26;
        const asz = 58 * s;
        ctx.drawImage(ARENA_IMG.apple, BW * .09, gy * .42 - asz / 2, asz * .84, asz);
      }
      if (ARENA_IMG.siri && ARENA_IMG.siri.complete && ARENA_IMG.siri.naturalWidth) {
        const ssz = (angry ? 48 : 36) * s;
        const pulse = reduced ? 1 : 1 + .08 * Math.sin(t * 7);
        ctx.globalAlpha = angry ? .95 : .6;
        ctx.drawImage(ARENA_IMG.siri, BW * .9 - ssz / 2, my + 22 * s - ssz / 2, ssz * pulse, ssz * pulse);
      }
      ctx.restore();

      /* sân khấu Keynote: vòng đèn đồng tâm phía sau MacBook */
      const kc = BW * .5, ky = gy - 130 * s;
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(kc, ky); ctx.rotate(reduced ? 0 : t * (i % 2 ? .12 : -.08));
        ctx.strokeStyle = angry ? "rgba(255,210,87," + (.3 - i * .07) + ")" : "rgba(235,240,250," + (.16 - i * .04) + ")";
        ctx.lineWidth = 2; ctx.setLineDash([24 * s, 16 * s]);
        ctx.beginPath(); ctx.arc(0, 0, (108 + i * 46) * s, 0, 6.29); ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);

      /* chip Apple Silicon "M · AI" (phải) + cân công lý "Luật là luật" (trái) */
      const chipS = 58 * s, chipX = Math.min(BW * .84, mx + mw + 26 * s), chipY = my + 34 * s;
      ctx.save(); ctx.globalAlpha = angry ? .95 : .65;
      ctx.strokeStyle = angry ? "#FFD257" : "rgba(235,240,250,.6)"; ctx.lineWidth = 1.6;
      for (let i = 1; i <= 5; i++) {
        const off = chipS * i / 6;
        ctx.beginPath();
        ctx.moveTo(chipX + off, chipY - 7 * s); ctx.lineTo(chipX + off, chipY);
        ctx.moveTo(chipX + off, chipY + chipS); ctx.lineTo(chipX + off, chipY + chipS + 7 * s);
        ctx.moveTo(chipX - 7 * s, chipY + off); ctx.lineTo(chipX, chipY + off);
        ctx.moveTo(chipX + chipS, chipY + off); ctx.lineTo(chipX + chipS + 7 * s, chipY + off);
        ctx.stroke();
      }
      ctx.fillStyle = angry ? "rgba(90,22,20,.78)" : "rgba(16,20,32,.75)";
      rrPath(chipX, chipY, chipS, chipS, 8 * s); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = angry ? "rgba(255,210,87,.7)" : "rgba(159,232,255,.5)";
      rrPath(chipX + 9 * s, chipY + 9 * s, chipS - 18 * s, chipS - 18 * s, 4 * s); ctx.stroke();
      ctx.fillStyle = angry ? "#FFD257" : "#E6EEF8";
      ctx.font = "700 " + Math.max(8, Math.round(11 * s)) + "px Oswald, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("M · AI", chipX + chipS / 2, chipY + chipS / 2);

      const jx = Math.max(BW * .1, mx - 78 * s), jy = my + 42 * s, jh = 60 * s;
      ctx.strokeStyle = "#FFD257"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(jx, jy); ctx.lineTo(jx, jy + jh);
      ctx.moveTo(jx - 28 * s, jy + 12 * s); ctx.lineTo(jx + 28 * s, jy + 12 * s);
      ctx.moveTo(jx - 28 * s, jy + 12 * s); ctx.lineTo(jx - 34 * s, jy + 33 * s); ctx.lineTo(jx - 22 * s, jy + 33 * s); ctx.closePath();
      ctx.moveTo(jx + 28 * s, jy + 12 * s); ctx.lineTo(jx + 22 * s, jy + 33 * s); ctx.lineTo(jx + 34 * s, jy + 33 * s); ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (d === 1) {
      /* THẦY TRÍ · Lãnh địa dữ liệu + bánh xe lựa chọn + tháp SQL + đơn nghỉ */
      const cx = scene.bx, cy = gy - 150 * s;
      /* bánh xe 3 lựa chọn A/B/C quay sau lưng thầy */
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(reduced ? 0 : t * (angry ? .28 : .08));
      ctx.strokeStyle = angry ? "rgba(159,232,255,.42)" : "rgba(159,232,255,.2)";
      ctx.lineWidth = 3;
      const wr = 114 * s;
      for (let i = 0; i < 3; i++) {
        const a0 = i * 2.094 + .1, a1 = a0 + 1.86;
        ctx.beginPath(); ctx.arc(0, 0, wr, a0, a1); ctx.stroke();
        const am = (a0 + a1) / 2;
        ctx.fillStyle = angry ? "rgba(159,232,255,.7)" : "rgba(159,232,255,.38)";
        ctx.font = "700 " + Math.max(9, Math.round(13 * s)) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("ABC"[i], Math.cos(am) * (wr + 16 * s), Math.sin(am) * (wr + 16 * s));
      }
      ctx.setLineDash([6 * s, 8 * s]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, wr * .74, 0, 6.29); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
      /* hai tháp cơ sở dữ liệu SQL hai bên */
      for (const fx of [.075, .925]) {
        const dx = BW * fx, dy = gy * .46, dw = 34 * s, dh = 86 * s;
        ctx.save();
        ctx.fillStyle = "rgba(20,70,145,.32)"; ctx.strokeStyle = angry ? "rgba(159,232,255,.62)" : "rgba(159,232,255,.32)";
        ctx.lineWidth = 1.5;
        ctx.fillRect(dx - dw / 2, dy, dw, dh);
        ctx.beginPath(); ctx.ellipse(dx, dy, dw / 2, 7 * s, 0, 0, 6.29); ctx.fill(); ctx.stroke();
        for (let k = 1; k <= 3; k++) {
          const yy = dy + k * dh / 3.5;
          ctx.beginPath(); ctx.ellipse(dx, yy, dw / 2, 7 * s, 0, 0, Math.PI); ctx.stroke();
        }
        ctx.beginPath(); ctx.ellipse(dx, dy + dh, dw / 2, 7 * s, 0, 0, Math.PI); ctx.stroke();
        if (!reduced) {
          for (let k = 0; k < 4; k++) {
            const p = (t * .45 + k * .25) % 1;
            ctx.globalAlpha = (1 - p) * .7;
            ctx.fillStyle = "#9FE8FF";
            ctx.beginPath(); ctx.arc(dx + Math.sin(k * 2 + t) * 6 * s, dy + dh - p * dh, 1.8 * s, 0, 6.29); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(120,200,255,.09)"; ctx.lineWidth = 1;
      for (let i = 1; i <= 6; i++) {
        const x = BW * i / 7;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, gy); ctx.stroke();
      }
      for (let i = 1; i <= 4; i++) {
        const y = gy * i / 5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(BW, y); ctx.stroke();
      }
      /* bảng truy vấn SQL đặt nửa dưới để bong bóng thoại không che */
      const tx = BW * .5 - 120 * s, ty = Math.max(gy - 112 * s, scene.top + 40 * s), tw = 240 * s, th = 88 * s;
      drawGlassWin(tx, ty, tw, th, angry ? "rgba(159,232,255,.45)" : "rgba(159,232,255,.22)", ["#9FE8FF", "#5AA8FF", "#2A5FA8"]);
      ctx.font = "600 " + Math.max(8, Math.round(9.2 * s)) + "px ui-monospace, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const rows = ["SELECT * FROM LOP", "WHERE attend='YES'", "ORDER BY ten ASC;", "3 tiết · 1 thầy nghỉ"];
      const rowH = (th - 18 * s) / 4;
      for (let i = 0; i < rows.length; i++) {
        const ry = ty + 18 * s + i * rowH;
        if (i % 2 === 0) { ctx.fillStyle = "rgba(159,232,255,.07)"; ctx.fillRect(tx, ry, tw, rowH); }
        ctx.fillStyle = i === 3 ? "rgba(255,143,143,.55)" : "rgba(180,235,255,.48)";
        ctx.fillText(rows[i], tx + 10 * s, ry + rowH / 2);
      }
      /* giấy "ĐƠN NGHỈ" bay lơ lửng — nổi giận bị đóng dấu TỪ CHỐI */
      const notes = [
        { x: BW * .12, y: gy * .66, rot: -.12, w: 78, h: 48, main: true },
        { x: BW * .82, y: gy * .24, rot: .16, w: 52, h: 32, main: false },
        { x: BW * .2, y: gy * .26, rot: .08, w: 46, h: 28, main: false }
      ];
      for (let ni = 0; ni < notes.length; ni++) {
        const nt = notes[ni];
        const drift = reduced ? 0 : Math.sin(t * 1.5 + ni * 2) * 5 * s;
        ctx.save();
        ctx.translate(nt.x, nt.y + drift); ctx.rotate(nt.rot);
        ctx.fillStyle = "rgba(255,253,244," + (nt.main ? .24 : .13) + ")";
        rrPath(0, 0, nt.w * s, nt.h * s, 4 * s); ctx.fill();
        ctx.strokeStyle = "rgba(255,253,244,.4)"; ctx.lineWidth = 1; ctx.stroke();
        if (nt.main) {
          ctx.fillStyle = "rgba(255,110,110,.8)";
          ctx.fillRect(8 * s, 8 * s, 11 * s, 3.5 * s); ctx.fillRect(11.75 * s, 4.25 * s, 3.5 * s, 11 * s);
          ctx.fillStyle = "rgba(255,253,244,.75)";
          ctx.font = "700 " + Math.max(8, Math.round(9 * s)) + "px Oswald, sans-serif";
          ctx.fillText("ĐƠN NGHỈ", 25 * s, 14 * s);
          ctx.font = "600 " + Math.max(7, Math.round(7.5 * s)) + "px 'Be Vietnam Pro', sans-serif";
          ctx.fillText("thầy xin nghỉ", 8 * s, 34 * s);
          if (angry) {
            ctx.save(); ctx.rotate(-.22);
            ctx.strokeStyle = "rgba(255,80,80,.85)"; ctx.lineWidth = 2;
            ctx.strokeRect(2 * s, 16 * s, 74 * s, 20 * s);
            ctx.fillStyle = "rgba(255,90,90,.9)";
            ctx.font = "700 " + Math.max(9, Math.round(12 * s)) + "px Oswald, sans-serif";
            ctx.fillText("TỪ CHỐI!", 6 * s, 27 * s);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = "rgba(255,110,110,.6)";
          ctx.fillRect(6 * s, 6 * s, 8 * s, 2.5 * s); ctx.fillRect(8.75 * s, 3.25 * s, 2.5 * s, 8 * s);
          ctx.fillStyle = "rgba(255,253,244,.5)";
          ctx.font = "700 " + Math.max(7, Math.round(7.5 * s)) + "px Oswald, sans-serif";
          ctx.fillText("NGHỈ", 20 * s, 12 * s);
        }
        ctx.restore();
      }
    } else {
      /* THẦY WOLF · Rừng máu + trăng sói + giá server + mưa code + CMD/Linux */
      const mx = scene.bx, my = Math.max(80, scene.top + 92), mr = 74 * s;
      const moon = ctx.createRadialGradient(mx, my, 6, mx, my, mr * 1.45);
      moon.addColorStop(0, angry ? "rgba(232,52,58,.5)" : "rgba(198,42,54,.32)");
      moon.addColorStop(.6, "rgba(140,18,36,.16)");
      moon.addColorStop(1, "rgba(100,8,20,0)");
      ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(mx, my, mr * 1.45, 0, 6.29); ctx.fill();
      ctx.fillStyle = angry ? "rgba(150,18,30,.42)" : "rgba(110,16,30,.3)";
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.29); ctx.fill();
      ctx.strokeStyle = angry ? "rgba(255,100,90,.7)" : "rgba(255,100,90,.4)";
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.29); ctx.stroke();
      /* đầu sói thật khắc trong trăng máu */
      if (ARENA_IMG.wolf && ARENA_IMG.wolf.complete && ARENA_IMG.wolf.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = angry ? .82 : .58;
        const ws = mr * 1.32;
        ctx.drawImage(ARENA_IMG.wolf, mx - ws / 2, my - ws / 2, ws, ws);
        ctx.restore();
      }
      ctx.fillStyle = "rgba(12,4,9,.62)";
      for (const side of [0, 1]) {
        for (let i = 0; i < 5; i++) {
          const baseX = side ? BW - i * 34 * s : i * 34 * s;
          const h = gy * (.55 + (i % 3) * .16);
          const peak = baseX + (side ? -12 : 12) * s;
          ctx.beginPath();
          ctx.moveTo(baseX - 20 * s, gy);
          ctx.lineTo(peak, gy - h);
          ctx.lineTo(baseX + 20 * s, gy);
          ctx.closePath(); ctx.fill();
        }
      }
      const mist = ctx.createLinearGradient(0, gy - 90 * s, 0, gy);
      mist.addColorStop(0, "rgba(255,60,60,0)");
      mist.addColorStop(1, angry ? "rgba(220,40,50,.22)" : "rgba(170,30,45,.12)");
      ctx.fillStyle = mist; ctx.fillRect(0, gy - 90 * s, BW, 90 * s);
      /* giá server hai bên nháy đèn + màn hình xanh "RỚT MÔN" */
      for (const side of [0, 1]) {
        const rx = side ? BW * .9 : BW * .02, ry = gy * .24, rw = 46 * s, rh = gy * .52;
        ctx.fillStyle = "rgba(8,10,14,.72)";
        ctx.strokeStyle = angry ? "rgba(255,80,80,.45)" : "rgba(120,160,190,.28)";
        ctx.lineWidth = 1.3;
        rrPath(rx, ry, rw, rh, 4 * s); ctx.fill(); ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const ky2 = ry + (10 + k * 11) * s;
          if (ky2 + 5 * s > ry + rh) break;
          ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(rx + 5 * s, ky2, rw - 10 * s, 5 * s);
          const blink = reduced ? .7 : .45 + .55 * Math.sin(t * 6 + k * 1.7 + side * 3);
          ctx.globalAlpha = blink;
          ctx.fillStyle = (k + side) % 3 === 0 ? "#FF5A5A" : "#7BF59A";
          ctx.beginPath(); ctx.arc(rx + rw - 9 * s, ky2 + 2.5 * s, 1.8 * s, 0, 6.29); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      if (angry) {
        const bx = BW * .9 + 3 * s, by = gy * .24 + 4 * s;
        ctx.fillStyle = "rgba(0,72,190,.9)";
        ctx.fillRect(bx, by, 40 * s, 24 * s);
        ctx.fillStyle = "#FFFDF4";
        ctx.font = "700 " + Math.max(6, Math.round(7.2 * s)) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("RỚT MÔN :(", bx + 20 * s, by + 12 * s);
      }
      /* mưa code 0/1 rơi giữa rừng server */
      if (!reduced) {
        ctx.font = "600 " + Math.max(7, Math.round(9 * s)) + "px ui-monospace, monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (let c = 0; c < 7; c++) {
          const colX = BW * (.2 + c * .1);
          for (let k = 0; k < 4; k++) {
            const p = (t * .38 + c * .17 + k * .25) % 1;
            ctx.globalAlpha = (1 - p) * (angry ? .34 : .18);
            ctx.fillStyle = c % 2 ? "#FF6B6B" : "#7BF59A";
            ctx.fillText((c + k) % 2 ? "1" : "0", colX, gy * .16 + p * gy * .62);
          }
        }
        ctx.globalAlpha = 1;
      }
      /* CMD Windows */
      const cw = 132 * s, ch = 76 * s, cx0 = BW * .09, cy0 = Math.max(scene.top + 24 * s, 64);
      drawGlassWin(cx0, cy0, cw, ch, angry ? "rgba(255,120,110,.45)" : "rgba(140,190,255,.25)", ["#4A90E2", "#4A90E2", "#4A90E2"]);
      ctx.font = "600 " + Math.max(7, Math.round(8 * s)) + "px ui-monospace, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const cmd = ["C:\\WOLF> dir /s *.exe", "C:\\WOLF> build.bat", "> OK · 0 error"];
      ctx.fillText(cmd[0], cx0 + 7 * s, cy0 + 22 * s);
      ctx.fillStyle = "rgba(235,240,255,.5)"; ctx.fillText(cmd[1], cx0 + 7 * s, cy0 + 40 * s);
      ctx.fillStyle = "rgba(255,217,87,.6)"; ctx.fillText(cmd[2], cx0 + 7 * s, cy0 + 58 * s);
      /* Terminal Linux */
      const lx = BW * .65, ly = Math.max(scene.top + 46 * s, 84), lw = 138 * s, lh = 78 * s;
      drawGlassWin(lx, ly, lw, lh, angry ? "rgba(255,90,90,.48)" : "rgba(123,245,154,.25)", ["#FF5F56", "#FFBD2E", "#27C93F"]);
      const sh = ["root@wolf:~$ sudo make le", "$ chmod +x rot_mon.sh", "$ ./wolf --root"];
      ctx.fillStyle = "rgba(123,245,154,.62)"; ctx.fillText(sh[0], lx + 7 * s, ly + 22 * s);
      ctx.fillStyle = "rgba(200,245,210,.5)"; ctx.fillText(sh[1], lx + 7 * s, ly + 40 * s);
      ctx.fillStyle = "rgba(123,245,154,.62)"; ctx.fillText(sh[2], lx + 7 * s, ly + 58 * s);
    }
    ctx.restore();
  }

  function drawArenaBg(t, beams, domain) {
    const d = (domain == null) ? -1 : domain;
    const pal = d >= 0 ? DOMAINS[d] : null;
    const angry = d >= 0 && enragedShown.has(d);
    const bg = ctx.createLinearGradient(0, 0, 0, BH);
    if (pal) {
      bg.addColorStop(0, pal.top);
      bg.addColorStop(.55, pal.mid);
      bg.addColorStop(1, pal.bot);
    } else {
      bg.addColorStop(0, "#3A2B52"); bg.addColorStop(.55, "#241A35"); bg.addColorStop(1, "#140F1D");
    }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, BW, BH);
    if (pal) drawDomainScenery(d, t, angry);
    /* hai chùm đèn sân khấu quét chậm theo nhịp lãnh địa */
    if (pal) {
      const sweep = reduced ? 0 : Math.sin(t * .55) * BW * .16;
      const gy0 = scene.groundY + 14;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const side of [0, 1]) {
        const ox = side ? BW * .92 : BW * .08;
        const tx = (side ? BW * .62 : BW * .38) + (side ? -sweep : sweep);
        const g = ctx.createLinearGradient(ox, 0, tx, gy0);
        g.addColorStop(0, pal.beam); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(ox - 12, 0); ctx.lineTo(ox + 12, 0);
        ctx.lineTo(tx + 110 * scene.s, gy0); ctx.lineTo(tx - 110 * scene.s, gy0);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    /* nón đèn neo thẳng vào vị trí nhân vật, không theo tỉ lệ cố định của khung */
    ctx.fillStyle = pal ? pal.beam : "rgba(255,255,255,.07)";
    const gy = scene.groundY + 14;
    for (const b of (beams || [])) {
      const half = 86 * b.s;
      ctx.beginPath();
      ctx.moveTo(b.top, 0);
      ctx.lineTo(b.x + half, gy);
      ctx.lineTo(b.x - half, gy);
      ctx.closePath(); ctx.fill();
    }
    if (angry && pal) {
      const halo = ctx.createRadialGradient(scene.bx, gy - 130 * scene.s, 10, scene.bx, gy - 130 * scene.s, 190 * scene.s);
      halo.addColorStop(0, pal.beam);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(scene.bx, gy - 130 * scene.s, 190 * scene.s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "#fff";
    const starT = reduced ? 0 : t;
    for (const b of bStars) {
      ctx.globalAlpha = .22 + .22 * Math.sin(starT * 2 + b.ph);
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const floorY = scene.groundY + 4;
    if (floorY < BH) {
      const fh = BH - floorY, s = scene.s || 1;
      const fg = ctx.createLinearGradient(0, floorY, 0, BH);
      fg.addColorStop(0, pal ? pal.floor : "rgba(255,235,190,.12)");
      fg.addColorStop(.42, pal ? pal.floorMid : "rgba(60,45,80,.26)");
      fg.addColorStop(1, "rgba(6,4,10,.72)");
      ctx.fillStyle = fg; ctx.fillRect(0, floorY, BW, fh);
      /* lưới phối cảnh trên sàn lãnh địa */
      ctx.strokeStyle = pal ? pal.grid : "rgba(255,255,255,.06)";
      ctx.lineWidth = 1;
      const vp = BW * .5;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath(); ctx.moveTo(vp + i * 46 * s, floorY); ctx.lineTo(vp + i * 190 * s, BH); ctx.stroke();
      }
      for (let j = 1; j <= 6; j++) {
        const y = floorY + Math.pow(j / 6, 1.7) * fh;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(BW, y); ctx.stroke();
      }
      /* vệt sáng đường chân trời + vầng đèn phản chiếu dưới chân nhân vật */
      ctx.strokeStyle = pal ? pal.edge : "rgba(255,255,255,.22)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(BW, floorY); ctx.stroke();
      for (const b of (beams || [])) {
        const pool = ctx.createRadialGradient(b.x, floorY + 14, 4, b.x, floorY + 14, 120 * b.s);
        pool.addColorStop(0, pal ? pal.beam : "rgba(255,235,190,.14)");
        pool.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pool;
        ctx.beginPath(); ctx.ellipse(b.x, floorY + 14, 120 * b.s, 26 * b.s, 0, 0, 6.29); ctx.fill();
      }
      if (pal) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const ped = ctx.createRadialGradient(scene.bx, floorY, 6, scene.bx, floorY, 160 * s);
        ped.addColorStop(0, angry ? pal.beam : "rgba(255,255,255,.1)");
        ped.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ped;
        ctx.beginPath(); ctx.ellipse(scene.bx, floorY, 160 * s, 36 * s, 0, 0, 6.29); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawIdle(now) {
    const t = reduced ? 0 : now / 1000;
    const { s, groundY, stageW, x0 } = scene;
    const xs = [x0 + stageW * .17, x0 + stageW * .5, x0 + stageW * .83];
    drawArenaBg(t, xs.map((x, i) => ({ x, s, top: x + (i - 1) * 60 * s })));
    for (let i = BOSSES.length - 1; i >= 0; i--) {
      const bob = Math.sin(t * 1.6 + i * 1.4) * 2.4;
      ctx.save(); ctx.translate(xs[i], groundY + bob);
      ctx.fillStyle = "rgba(0,0,0,.42)";
      ctx.beginPath(); ctx.ellipse(0, 8, 46 * s, 9 * s, 0, 0, 6.29); ctx.fill();
      ctx.scale(s, s);
      drawChibiFigure(i, undefined, true); // màn hình chờ luôn bình tĩnh, không lây trạng thái giận của trận trước
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) drawNamePlate(xs[i], groundY + 9, BOSSES[i].short, s);
  }

  function drawBossFigure(x, y, t, lunge, s, pose, nowArg) {
    const now = nowArg || performance.now();
    const eK = bossEnterAt ? Math.min((now - bossEnterAt) / 700, 1) : 1;
    const easeOut = 1 - Math.pow(1 - eK, 3);
    const enterX = (1 - easeOut) * 260;
    const deadK = bossDeadAt ? clamp((now - bossDeadAt) / KO_FALL_MS, 0, 1) : 0;
    const fall = easeOut3(deadK);
    const impact = deadK > 0 && deadK < .35 ? Math.sin(deadK / .35 * Math.PI) : 0;
    const deadAlpha = deadK > 0 ? 1 - .72 * smooth(clamp((deadK - .5) / .5, 0, 1)) : 1;
    const bob = reduced ? 0 : Math.sin(t * 1.7) * 3 * (1 - deadK);
    const rotK = 1.32 * fall;
    /* bóng đổ vẽ ở toạ độ màn hình */
    ctx.save();
    ctx.globalAlpha = deadAlpha;
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.beginPath(); ctx.ellipse(x + enterX * s + 72 * s * fall, scene.groundY + 8 + 14 * s * fall, (56 + 34 * fall) * s, 11 * s, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = deadAlpha;
    ctx.translate(x + enterX * s + 8 * s * fall, y + bob + 10 * s * fall);
    ctx.scale(s * (1 + .1 * impact), s * (1 - .14 * impact - .08 * fall));
    ctx.rotate(rotK);
    /* giấy bay hai bên (chỉ khi còn đứng) */
    if (!deadK) {
      for (const [ox, oy, rr] of reduced
        ? [[-86, -150, 0], [88, -118, 0]]
        : [[-86, -150, Math.sin(t * 2.4) * .3], [88, -118, Math.cos(t * 2.1) * .3]]) {
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(rr);
        ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-11, -14, 22, 28);
        ctx.strokeStyle = "rgba(23,19,12,.6)"; ctx.lineWidth = 1.2;
        for (let l = -8; l <= 8; l += 6) { ctx.beginPath(); ctx.moveTo(-7, l); ctx.lineTo(7, l); ctx.stroke(); }
        ctx.restore();
      }
    }
    ctx.save();
    const lungeNow = (attacking && attackAnim && attackAnim.from === "boss") ? lunge : 0;
    /* phản ứng khi dính đòn: hất lùi + bóp méo rồi bật lại (target reaction) */
    const hitK = bossHitAt ? clamp((now - bossHitAt) / 280, 0, 1) : 1;
    const recoil = (!reduced && hitK < 1) ? Math.sin(hitK * Math.PI) : 0;
    ctx.translate(lungeNow - recoil * 15, recoil * 3);
    ctx.scale(1 + recoil * .1, 1 - recoil * .09);
    /* gồng/bung tuyệt kỹ: thay đổi silhouette + mắt phát sáng theo màu chiêu */
    const ch = (pose && !reduced) ? pose.charge : 0;
    const sw = (pose && !reduced) ? pose.swing : 0;
    if (ch > .01 || sw > .01) {
      ctx.translate(0, ch * 6 - sw * 3);
      ctx.rotate(-ch * .09 + sw * .12);
      ctx.scale(1 + ch * .05, 1 - ch * .06 + sw * .04);
    }
    if (pose && pose.kind && !reduced) {
      const th = ULT_THEME[pose.kind];
      const glow = Math.max(ch, sw * .7);
      if (glow > .02) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const eg = ctx.createRadialGradient(0, -154, 2, 0, -154, 118);
        eg.addColorStop(0, th.glow); eg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = .55 * glow; ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(0, -154, 118, 0, 6.29); ctx.fill();
        for (const ex of [-14, 14]) {
          const r = (3.5 + 6 * glow);
          const og = ctx.createRadialGradient(ex, -154, 0, ex, -154, r);
          og.addColorStop(0, "#FFFDF4"); og.addColorStop(.45, th.c2); og.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = .9 * glow; ctx.fillStyle = og;
          ctx.beginPath(); ctx.arc(ex, -154, r, 0, 6.29); ctx.fill();
        }
        ctx.restore();
      }
    }
    drawChibiFigure(stage, now);
    /* chớp trắng khi trúng đòn */
    if (bossFlash && now - bossFlash < 220) {
      ctx.globalAlpha = deadAlpha * .45 * (1 - (now - bossFlash) / 220);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.ellipse(0, -100, 56, 98, 0, 0, 6.29); ctx.fill();
      ctx.globalAlpha = deadAlpha;
    }
    ctx.restore();
    ctx.restore();
    if (deadK < 1) drawNamePlate(x + enterX * s, scene.groundY + 9, BOSSES[stage].short, s, 1 - smooth(clamp(deadK / .3, 0, 1)));
  }

  /* ---------- Diễn hoạt tuyệt kỹ của các thầy ---------- */
  function smooth(x) { const c = clamp(x, 0, 1); return c * c * (3 - 2 * c); }
  function easeOut3(x) { const c = clamp(x, 0, 1); return 1 - Math.pow(1 - c, 3); }
  function qbez(a, b, c, t) { const u = 1 - t; return u * u * a + 2 * u * t * b + t * t * c; }

  function drawGavel(x, y, rot, sz, th, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sz, sz);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * .55; ctx.fillStyle = th.glow;
    ctx.beginPath(); ctx.ellipse(0, -4, 76, 56, 0, 0, 6.29); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = alpha;
    /* cán búa */
    const hg = ctx.createLinearGradient(0, 24, 0, 120);
    hg.addColorStop(0, "#7A1E14"); hg.addColorStop(1, "#350B08");
    ctx.fillStyle = hg; ctx.strokeStyle = "#181209"; ctx.lineWidth = 3;
    rrPath(-9, 22, 18, 98, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = th.c2; rrPath(-9, 90, 18, 13, 3); ctx.fill(); ctx.stroke();
    /* đầu búa */
    const head = ctx.createLinearGradient(0, -34, 0, 34);
    head.addColorStop(0, "#E05A3E"); head.addColorStop(.55, th.c1); head.addColorStop(1, "#3E0B08");
    ctx.fillStyle = head; ctx.strokeStyle = "#181209"; ctx.lineWidth = 4;
    rrPath(-56, -34, 112, 68, 16); ctx.fill(); ctx.stroke();
    const cap = ctx.createLinearGradient(0, -34, 0, 34);
    cap.addColorStop(0, "#FFE79A"); cap.addColorStop(.5, th.c2); cap.addColorStop(1, "#A06A12");
    ctx.fillStyle = cap; ctx.strokeStyle = "#181209"; ctx.lineWidth = 3;
    rrPath(-62, -34, 20, 68, 8); ctx.fill(); ctx.stroke();
    rrPath(42, -34, 20, 68, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,226,130,.75)"; ctx.lineWidth = 2;
    rrPath(-36, -24, 72, 48, 9); ctx.stroke();
    ctx.fillStyle = "#FFF3C4"; ctx.font = "900 20px Oswald, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(24,12,8,.85)"; ctx.lineWidth = 4;
    ctx.strokeText("LUẬT", 0, 1); ctx.fillText("LUẬT", 0, 1);
    ctx.restore();
  }

  function drawXSlash(x, y, rot, half, th, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * .45; ctx.strokeStyle = th.c3; ctx.lineWidth = Math.max(1.5, 1.5 + half * .04);
    ctx.beginPath(); ctx.arc(0, 0, half * 1.08, 0, 6.29); ctx.stroke();
    for (const ang of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save(); ctx.rotate(ang);
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha * .5; ctx.strokeStyle = th.c3; ctx.lineWidth = half * .42;
      ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
      ctx.globalAlpha = alpha * .85; ctx.strokeStyle = th.c2; ctx.lineWidth = half * .24;
      ctx.beginPath(); ctx.moveTo(-half * .96, 0); ctx.lineTo(half * .96, 0); ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = Math.max(2, half * .085);
      ctx.beginPath(); ctx.moveTo(-half * .86, 0); ctx.lineTo(half * .86, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSlashCurve(x0, y0, cx, cy, x1, y1, maxT, s, alpha, col, width) {
    if (maxT <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const steps = 16;
    let prevX = x0, prevY = y0;
    for (let i = 1; i <= steps; i++) {
      const tt = (i / steps) * maxT;
      const x = qbez(x0, cx, x1, tt), y = qbez(y0, cy, y1, tt);
      const taper = Math.sin(clamp(tt / maxT, 0, 1) * Math.PI);
      ctx.lineWidth = Math.max(.8, width * s * (.16 + .84 * taper));
      ctx.beginPath(); ctx.moveTo(prevX, prevY); ctx.lineTo(x, y); ctx.stroke();
      prevX = x; prevY = y;
    }
    ctx.restore();
  }

  function drawUltBackdrop(now, uKind, ch, sw, bX, groundY, s, fade) {
    const th = ULT_THEME[uKind];
    const darkIn = Math.sin(clamp(ch * 1.35, 0, 1) * Math.PI / 2);
    const dark = (.56 * darkIn + .08 * sw) * fade;
    /* phủ tối + sắc màu tuyệt kỹ */
    const bg = ctx.createLinearGradient(0, 0, 0, BH);
    bg.addColorStop(0, "rgba(8,4,16," + (dark * .86).toFixed(3) + ")");
    bg.addColorStop(1, "rgba(4,2,8," + dark.toFixed(3) + ")");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, BW, BH);
    /* đèn sân khấu rọi vào thầy */
    const spotX = bX, spotY = groundY - 108 * s;
    const rad = Math.max(BW, BH) * .62;
    const spot = ctx.createRadialGradient(spotX, spotY, 24 * s, spotX, spotY, rad);
    spot.addColorStop(0, th.glow); spot.addColorStop(.34, "rgba(0,0,0,0)");
    spot.addColorStop(1, "rgba(0,0,0,.5)");
    ctx.save();
    ctx.globalAlpha = (.62 * darkIn + .2 * sw) * fade;
    ctx.fillStyle = spot; ctx.fillRect(0, 0, BW, BH);
    ctx.restore();
    /* thanh điện ảnh trên/dưới */
    const barH = Math.min(46, BH * .075) * smooth((ch + sw * .5) / .25) * fade;
    if (barH > .5) {
      ctx.fillStyle = "rgba(3,2,7,.92)";
      ctx.fillRect(0, 0, BW, barH); ctx.fillRect(0, BH - barH, BW, barH);
      ctx.save();
      ctx.globalAlpha = .55; ctx.fillStyle = th.c2;
      ctx.fillRect(0, barH - 1.5, BW, 1.5); ctx.fillRect(0, BH - barH, BW, 1.5);
      ctx.restore();
    }
    /* vòng trận pháp dưới sàn */
    const arenaCx = scene.x0 + scene.stageW * .5;
    const gy = groundY + 6 * s;
    const mr = Math.max(120 * s, scene.stageW * .42);
    ctx.save();
    ctx.translate(arenaCx, gy); ctx.scale(1, .22);
    ctx.globalAlpha = (.5 * darkIn + .25 * sw) * fade;
    ctx.strokeStyle = th.c2; ctx.lineWidth = 4 * s;
    ctx.setLineDash([22 * s, 14 * s]); ctx.lineDashOffset = -now / 22;
    ctx.beginPath(); ctx.arc(0, 0, mr, 0, 6.29); ctx.stroke();
    ctx.setLineDash([6 * s, 10 * s]); ctx.lineDashOffset = now / 30;
    ctx.strokeStyle = th.c3; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.arc(0, 0, mr * .76, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + now / 2600;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * mr * .5, Math.sin(a) * mr * .5);
      ctx.lineTo(Math.cos(a) * mr * .98, Math.sin(a) * mr * .98);
      ctx.stroke();
    }
    ctx.restore();
    const floor = ctx.createLinearGradient(0, gy - 10 * s, 0, gy + 18 * s);
    floor.addColorStop(0, "rgba(0,0,0,0)"); floor.addColorStop(.5, th.glow); floor.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.globalAlpha = .55 * darkIn * fade; ctx.fillStyle = floor;
    ctx.fillRect(0, gy - 10 * s, BW, 28 * s); ctx.restore();
    /* tia năng lượng hội tụ + cột khí thế khi gồng */
    if (ch > .02 && sw < .25) {
      const ca = (1 - sw / .25) * fade;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const focusX = bX - 62 * s, focusY = groundY - 124 * s;
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * 6.283 + .4;
        const pr = clamp(ch * 1.3 - (i % 4) * .11, 0, 1);
        if (pr <= 0 || pr >= 1) continue;
        const dist = (1 - pr) * 330 * s + 28 * s;
        const x = focusX + Math.cos(a) * dist * 1.25;
        const y = focusY + Math.sin(a) * dist * .78;
        const len = (18 + 26 * (1 - pr)) * s;
        ctx.strokeStyle = i % 2 ? th.c2 : th.c3;
        ctx.globalAlpha = Math.sin(pr * Math.PI) * .55 * ca;
        ctx.lineWidth = (1.6 + 2.6 * pr) * s; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x - Math.cos(a) * len * 1.25, y - Math.sin(a) * len * .78);
        ctx.stroke();
      }
      const pillarW = (54 + 60 * ch) * s;
      const pg = ctx.createLinearGradient(0, groundY, 0, groundY - 300 * s);
      pg.addColorStop(0, th.glow); pg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = (.45 + .3 * Math.sin(now / 70)) * ch * ca;
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(bX - pillarW * .5, groundY + 2 * s);
      ctx.lineTo(bX - pillarW * .9, groundY - 300 * s);
      ctx.lineTo(bX + pillarW * .9, groundY - 300 * s);
      ctx.lineTo(bX + pillarW * .5, groundY + 2 * s);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* tốc độ khi phóng chiêu */
    if (sw > .02) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const cx0 = scene.x0 + scene.stageW * .5, cy0 = groundY - 90 * s;
      const ca = Math.sin(clamp(sw, 0, 1) * Math.PI) * .26 * fade;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283 + .2;
        const inner = (170 + 120 * ((i * 7) % 5) / 5) * s * (1.25 - .35 * sw);
        const outer = Math.max(BW, BH) * .8;
        ctx.strokeStyle = i % 2 ? th.c2 : "#FFFDF4";
        ctx.globalAlpha = ca; ctx.lineWidth = (1.5 + (i % 3)) * s;
        ctx.beginPath();
        ctx.moveTo(cx0 + Math.cos(a) * inner, cy0 + Math.sin(a) * inner * .7);
        ctx.lineTo(cx0 + Math.cos(a) * outer, cy0 + Math.sin(a) * outer * .7);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawUltBossAura(now, uKind, ch, sw, bX, groundY, s, fade) {
    const th = ULT_THEME[uKind];
    const alpha = Math.min(1, ch * 1.2) * fade;
    if (alpha <= .02) return;
    const cx = bX, cy = groundY - 108 * s;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const pr = ((now / 900) + i / 3) % 1;
      ctx.globalAlpha = (1 - pr) * .5 * alpha;
      ctx.strokeStyle = i % 2 ? th.c2 : th.c3; ctx.lineWidth = 2.2 * s;
      ctx.beginPath(); ctx.arc(cx, cy, (58 + pr * 78 + ch * 18) * s, 0, 6.29); ctx.stroke();
    }
    const ox = bX - 62 * s, oy = groundY - 124 * s;
    const orbR = (9 + 26 * smooth(ch)) * s;
    const og = ctx.createRadialGradient(ox, oy, 2 * s, ox, oy, orbR * 2.6);
    og.addColorStop(0, "#FFFDF4"); og.addColorStop(.28, th.c2); og.addColorStop(.62, th.c3); og.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = (.85 + .15 * Math.sin(now / 45)) * alpha;
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ox, oy, orbR * 2.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#FFFDF4"; ctx.lineWidth = 1.6 * s; ctx.globalAlpha = .7 * alpha;
    ctx.beginPath(); ctx.arc(ox, oy, orbR * .72, now / 160, now / 160 + 4.4); ctx.stroke();
    ctx.restore();
    const appear = clamp((ch - .12) * 1.6, 0, 1) * fade;
    if (appear <= .02) return;
    const count = uKind === "choice" ? 3 : 5;
    const orbitR = (88 - 30 * ch) * s;
    ctx.save();
    ctx.globalAlpha = appear;
    for (let i = 0; i < count; i++) {
      const a = now / 360 + i * 6.283 / count;
      const ex = cx + Math.cos(a) * orbitR * 1.15;
      const ey = cy + Math.sin(a) * orbitR * .55 - 18 * s;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.cos(a) * .35 + Math.sin(now / 200 + i) * .18);
      if (uKind === "choice") {
        ctx.fillStyle = "#F4FBFF"; ctx.strokeStyle = th.c2; ctx.lineWidth = 2.4;
        rrPath(-16 * s, -20 * s, 32 * s, 40 * s, 5 * s); ctx.fill(); ctx.stroke();
        ctx.fillStyle = th.c1; ctx.font = "700 " + Math.max(8, 20 * s).toFixed(1) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABC"[i], 0, 1 * s);
        ctx.strokeStyle = i === 1 ? "#1F8A4C" : "#C23423"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        if (i === 1) { ctx.moveTo(-7 * s, 30 * s); ctx.lineTo(-2 * s, 35 * s); ctx.lineTo(8 * s, 22 * s); }
        else { ctx.moveTo(-5 * s, 26 * s); ctx.lineTo(5 * s, 36 * s); ctx.moveTo(5 * s, 26 * s); ctx.lineTo(-5 * s, 36 * s); }
        ctx.stroke();
      } else if (uKind === "rule") {
        ctx.fillStyle = "#FFFDF4"; ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.6;
        ctx.fillRect(-13 * s, -17 * s, 26 * s, 34 * s); ctx.strokeRect(-13 * s, -17 * s, 26 * s, 34 * s);
        ctx.strokeStyle = "rgba(24,18,9,.45)"; ctx.lineWidth = 1.2;
        for (let l = -9; l <= 1; l += 5) { ctx.beginPath(); ctx.moveTo(-8 * s, l * s); ctx.lineTo(8 * s, l * s); ctx.stroke(); }
        ctx.fillStyle = "#C23423"; ctx.font = "900 " + Math.max(5, 8 * s).toFixed(1) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("LUẬT", 0, 10 * s);
      } else {
        ctx.fillStyle = "rgba(255,61,94,.85)"; ctx.strokeStyle = th.c2; ctx.lineWidth = 2;
        rrPath(-11 * s, -14 * s, 22 * s, 28 * s, 4 * s); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#FFF1E8"; ctx.font = "900 " + Math.max(8, 17 * s).toFixed(1) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("F", 0, 1 * s);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawUltAttack(now, uKind, sw, pX, bX, groundY, s) {
    const th = ULT_THEME[uKind];
    if (uKind === "rule") {
      const e = Math.pow(sw, 1.25);
      const sx = bX - 62 * s, sy = groundY - 270 * s; // khớp tâm cầu tụ năng lượng lúc gồng
      const mx = (sx + pX) * .5 + 10 * s, my = groundY - 340 * s;
      const tx = pX + 4 * s, ty = groundY - 120 * s;
      for (let g = 3; g >= 1; g--) {
        const u = e - g * .07;
        if (u <= 0) continue;
        drawGavel(qbez(sx, mx, tx, u), qbez(sy, my, ty, u),
          -.95 + u * 1.45, s * (.85 + .55 * u), th, .16 * (4 - g));
      }
      const gx = qbez(sx, mx, tx, e), gy = qbez(sy, my, ty, e);
      for (let i = 0; i < 5; i++) {
        const u = clamp(e - .08 - i * .06, 0, 1);
        const pxp = qbez(sx, mx, tx, u) + (i - 2) * 16 * s;
        const pyp = qbez(sy, my, ty, u) - 28 * s + Math.sin(now / 120 + i) * 12 * s;
        ctx.save();
        ctx.translate(pxp, pyp); ctx.rotate(now / 180 + i);
        ctx.globalAlpha = .85 * (1 - sw * .25);
        ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-11 * s, -15 * s, 22 * s, 30 * s);
        ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.4; ctx.strokeRect(-11 * s, -15 * s, 22 * s, 30 * s);
        ctx.fillStyle = "#C23423"; ctx.font = "900 " + Math.max(6, 8 * s).toFixed(1) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("LUẬT", 0, 0);
        ctx.restore();
      }
      drawGavel(gx, gy, -.95 + e * 1.45, s * (.85 + .55 * e), th, 1);
      const pre = clamp((sw - .7) / .3, 0, 1);
      if (pre > 0) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = pre * .85; ctx.strokeStyle = th.c2; ctx.lineWidth = 4 * s;
        ctx.beginPath(); ctx.ellipse(pX, groundY + 4 * s, (60 - 20 * pre) * s, (15 - 5 * pre) * s, 0, 0, 6.29); ctx.stroke();
        ctx.restore();
      }
    } else if (uKind === "choice") {
      const e = smooth(sw);
      const endX = pX + 4 * s;
      function xAt(u) { return (bX - 50 * s) + (endX - (bX - 50 * s)) * u; }
      function yAt(u) { return groundY - 150 * s - Math.sin(u * Math.PI) * 46 * s + 52 * s * u; }
      const xrot = -.12 + Math.sin(now / 130) * .07;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let g = 2; g >= 1; g--) {
        const u = clamp(sw - g * .09, 0, 1), ue = smooth(u);
        drawXSlash(xAt(ue), yAt(ue), xrot, (52 + 58 * ue) * s, th, .16 * (3 - g));
      }
      ctx.restore();
      const x = xAt(e), y = yAt(e), half = (52 + 58 * e) * s;
      drawXSlash(x, y, xrot, half, th, 1);
      for (let i = 0; i < 6; i++) {
        const a = now / 150 + i * 6.283 / 6;
        const rr = half * 1.28;
        ctx.save();
        ctx.translate(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .8);
        ctx.rotate(a + now / 300); ctx.scale(s, s); ctx.globalAlpha = .9;
        ctx.fillStyle = "#F4FBFF"; ctx.strokeStyle = i % 2 ? th.c2 : th.c3; ctx.lineWidth = 2.4;
        rrPath(-13, -17, 26, 34, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0F2A5E"; ctx.font = "700 15px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABC"[i % 3], 0, 0);
        ctx.restore();
      }
      const pre = clamp((sw - .72) / .28, 0, 1);
      if (pre > .05) {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = pre * .8;
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = i ? th.c2 : "#FFFDF4"; ctx.lineWidth = (2.2 - i * .4) * s;
          ctx.beginPath();
          const a0 = now / 300 + i * 2.1;
          ctx.moveTo(pX + Math.cos(a0) * 46 * s, groundY - 105 * s + Math.sin(a0) * 30 * s);
          for (let j = 1; j <= 4; j++) {
            const a = a0 + j * .55, ar = (44 + (j % 2 ? 18 : -8)) * s;
            ctx.lineTo(pX + Math.cos(a) * ar, groundY - 105 * s + Math.sin(a) * ar * .7);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const start = i * .07;
        const p = clamp((sw - start) / (1 - .14), 0, 1);
        const pe = smooth(p);
        const x0 = bX + 130 * s, y0 = groundY - 300 * s - i * 8 * s;
        const x1 = pX - 120 * s, y1 = groundY + 8 * s + i * 12 * s;
        const cx = (x0 + x1) * .5 - 20 * s + i * 8 * s;
        const cy = groundY - 250 * s + i * 46 * s;
        if (pe > .01) {
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          drawSlashCurve(x0, y0, cx, cy, x1, y1, pe, s, .35, th.c3, 20);
          drawSlashCurve(x0, y0, cx, cy, x1, y1, pe, s, .85, th.c2, 10);
          drawSlashCurve(x0, y0, cx, cy, x1, y1, pe, s, 1, "#FFFDF4", 3.6);
          if (pe < 1) {
            const hx = qbez(x0, cx, x1, pe), hy = qbez(y0, cy, y1, pe);
            const hg = ctx.createRadialGradient(hx, hy, 1, hx, hy, 34 * s);
            hg.addColorStop(0, "#FFFDF4"); hg.addColorStop(.35, th.c2); hg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = .95; ctx.fillStyle = hg;
            ctx.beginPath(); ctx.arc(hx, hy, 34 * s, 0, 6.29); ctx.fill();
          }
          for (let j = 1; j <= 4; j++) {
            const tp = clamp(pe - j * .07, 0, 1);
            const tx = qbez(x0, cx, x1, tp), ty = qbez(y0, cy, y1, tp);
            ctx.globalAlpha = (1 - j / 5) * .7; ctx.fillStyle = j % 2 ? th.c2 : th.c3;
            ctx.beginPath(); ctx.arc(tx + (j % 2 ? 6 : -6) * s, ty + j * 3 * s, (5 - j) * s * .8, 0, 6.29); ctx.fill();
          }
          ctx.restore();
        }
      }
      const fe = smooth(clamp(sw * 1.2, 0, 1));
      ctx.save();
      ctx.translate(bX + (pX - bX) * fe + 12 * s, groundY - 185 * s - Math.sin(fe * Math.PI) * 30 * s);
      ctx.rotate(-.2);
      const fs = clamp(150 * s, 80, 200);
      ctx.font = "900 " + fs.toFixed(0) + "px Oswald, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = fe * .5;
      ctx.lineWidth = Math.max(3, 6 * s); ctx.strokeStyle = "#FFE7D6"; ctx.strokeText("F", 0, 0);
      ctx.fillStyle = th.c3; ctx.fillText("F", 0, 0);
      ctx.restore();
    }
  }

  function drawUltImpact(now, uKind, ik, pX, groundY, s) {
    const th = ULT_THEME[uKind];
    const e = easeOut3(ik), fade = 1 - ik;
    const cx = pX, cy = groundY - 105 * s;
    /* chớp trắng 1-2 khung hình lúc va chạm rồi tắt nhanh (hero frame) */
    const fa = Math.pow(1 - ik, 2.4);
    const heroFrame = heroFlash(ik, ULT_IMPACT_MS);
    ctx.save();
    ctx.fillStyle = "rgba(" + th.flash + "," + (.5 * fa + .22 * heroFrame).toFixed(3) + ")";
    ctx.fillRect(0, 0, BW, BH);
    ctx.fillStyle = "rgba(0,0,0," + (.22 * fa).toFixed(3) + ")";
    ctx.fillRect(0, 0, BW, BH);
    ctx.restore();
    /* vòng xung kích nằm phẳng trên sàn (band trên mặt phẳng nghiêng, PixelFX) */
    ctx.save();
    ctx.translate(cx, groundY + 5 * s); ctx.scale(1, .24);
    ctx.globalAlpha = .8 * Math.pow(fade, 1.3);
    ctx.strokeStyle = th.ring; ctx.lineWidth = Math.max(1, 7 * s * fade);
    ctx.beginPath(); ctx.arc(0, 0, (24 + 230 * e) * s, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = .45 * Math.pow(fade, 1.5);
    ctx.strokeStyle = "#FFFDF4"; ctx.lineWidth = Math.max(1, 3 * s * fade);
    ctx.beginPath(); ctx.arc(0, 0, (12 + 150 * e) * s, 0, 6.283); ctx.stroke();
    ctx.restore();
    /* vòng xung kích + tia va chạm */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const rr = ((i ? 18 : 36) + (i ? 160 : 250) * e) * s;
      ctx.globalAlpha = (i ? .55 : .85) * Math.pow(fade, 1.2);
      ctx.strokeStyle = i ? "#FFFDF4" : th.c2; ctx.lineWidth = ((i ? 3 : 7) * fade + 1) * s;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.29); ctx.stroke();
    }
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283 + .2;
      const r1 = (34 + 60 * e) * s, r2 = (100 + 170 * e) * s;
      ctx.globalAlpha = .7 * fade; ctx.strokeStyle = i % 2 ? th.c2 : "#FFFDF4";
      ctx.lineWidth = (1.5 + 2.5 * (i % 3)) * s * fade + .6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * .8);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * .8);
      ctx.stroke();
    }
    /* cột sáng trung tâm */
    const pillar = ctx.createLinearGradient(cx - 46 * s, 0, cx + 46 * s, 0);
    pillar.addColorStop(0, "rgba(0,0,0,0)"); pillar.addColorStop(.5, th.glow); pillar.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = fade * .9; ctx.fillStyle = pillar;
    ctx.fillRect(cx - 46 * s, 0, 92 * s, groundY + 10 * s);
    ctx.restore();
    if (uKind === "rule") {
      /* búa luật giáng xuống + giấy luật bay tứ tán */
      drawGavel(cx, groundY - 112 * s - 26 * e * s, .55, s * (1.62 + .22 * Math.sin(Math.min(ik * 3, 1) * Math.PI)), th, clamp(fade * 1.7, 0, 1));
      ctx.save();
      ctx.strokeStyle = th.c2; ctx.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.283 + .3;
        const r1 = 20 * s, r2 = (70 + (i % 2 ? 60 : 95) * e) * s;
        ctx.globalAlpha = .75 * fade; ctx.lineWidth = (2 + (i % 3)) * s * fade + .5;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, groundY + 6 * s + Math.sin(a) * r1 * .25);
        ctx.lineTo(cx + Math.cos(a) * r2, groundY + 6 * s + Math.sin(a) * r2 * .25); ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.283 + .6, dist = (50 + 190 * e) * s;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * .75 - 20 * s * e);
        ctx.rotate(a * 2 + ik * 5);
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-12 * s, -16 * s, 24 * s, 32 * s);
        ctx.strokeStyle = "#181209"; ctx.lineWidth = 1.6; ctx.strokeRect(-12 * s, -16 * s, 24 * s, 32 * s);
        ctx.fillStyle = "#C23423"; ctx.font = "900 " + Math.max(6, 9 * s).toFixed(1) + "px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("LUẬT", 0, 0);
        ctx.restore();
      }
    } else if (uKind === "choice") {
      /* dấu X khổng lồ + thẻ đáp án văng ra + tia điện */
      drawXSlash(cx, cy, -.12 + Math.sin(ik * 10) * .06 * (1 - ik * .6), (84 + 46 * e) * s, th, fade);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const a0 = i * 2.1 + .4;
        ctx.strokeStyle = i ? th.c2 : "#FFFFFF"; ctx.lineJoin = "round";
        ctx.lineWidth = (3.4 - i * .7) * s * fade + 1; ctx.globalAlpha = .8 * fade;
        ctx.beginPath();
        for (let j = 0; j <= 7; j++) {
          const rr = (20 + j * 34) * s, aa = a0 + Math.sin(j * 2.3 + i + ik * 6) * .32;
          const bx0 = cx + Math.cos(aa) * rr, by0 = cy + Math.sin(aa) * rr * .8;
          if (j === 0) ctx.moveTo(bx0, by0); else ctx.lineTo(bx0, by0);
        }
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.283 + .2, dist = (48 + 200 * e) * s;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * .8 - 12 * s * e);
        ctx.rotate(a + ik * 4.2); ctx.scale(s, s); ctx.globalAlpha = fade;
        ctx.fillStyle = "#F4FBFF"; ctx.strokeStyle = i % 2 ? th.c2 : th.c3; ctx.lineWidth = 2.6;
        rrPath(-14, -18, 28, 36, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0F2A5E"; ctx.font = "700 16px Oswald, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABC"[i % 3], 0, 0);
        ctx.restore();
      }
    } else {
      /* 3 vệt vuốt sói rực lửa + con dấu F */
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const x0 = cx + (170 - i * 14) * s, y0 = cy - (170 - i * 8) * s;
        const x1 = cx - (170 + i * 10) * s, y1 = cy + (150 + i * 14) * s;
        const mx = cx - 20 * s + i * 18 * s, my = cy - 130 * s + i * 34 * s;
        const a = fade * (1 - i * .12);
        drawSlashCurve(x0, y0, mx, my, x1, y1, 1, s, a * .36, th.c3, 22);
        drawSlashCurve(x0, y0, mx, my, x1, y1, 1, s, a * .88, th.c2, 11);
        drawSlashCurve(x0, y0, mx, my, x1, y1, 1, s, a, "#FFFDF4", 4);
      }
      ctx.restore();
      const pop = 1 + .28 * Math.sin(Math.min(ik / .3, 1) * Math.PI);
      ctx.save();
      ctx.translate(cx + 14 * s, cy - 12 * s); ctx.rotate(-.16);
      ctx.scale(pop, pop);
      const fs = clamp(160 * s, 92, 210);
      ctx.font = "900 " + fs.toFixed(0) + "px Oswald, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = Math.pow(fade, 1.25);
      ctx.lineJoin = "round"; ctx.lineWidth = Math.max(6, 14 * s); ctx.strokeStyle = "#2B070C";
      ctx.strokeText("F", 0, 0);
      ctx.fillStyle = "#FF3D5E"; ctx.fillText("F", 0, 0);
      ctx.globalAlpha = Math.pow(fade, 1.25) * .8;
      ctx.lineWidth = Math.max(2, 4 * s); ctx.strokeStyle = "#FFF1E8";
      ctx.strokeText("F", 0, 0);
      ctx.restore();
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * 6.283 + .4, dist = (44 + 180 * e) * s;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * .8);
        ctx.rotate(a + ik * 5);
        ctx.globalAlpha = fade;
        ctx.fillStyle = i % 3 ? "#FFFDF4" : "#FFB05C";
        ctx.fillRect(-9 * s, -12 * s, 18 * s, 24 * s);
        ctx.restore();
      }
      /* vết vuốt sói lưu lại trên sàn rồi nguội dần */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = fade * .75 * (1 - i * .15);
        ctx.strokeStyle = i === 1 ? "#FFFDF4" : th.c2;
        ctx.lineWidth = (4 - i) * s * fade + .8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx + (110 - i * 12) * s, groundY + (8 + i * 9) * s);
        ctx.quadraticCurveTo(cx, groundY - (6 - i * 8) * s, cx - (120 + i * 10) * s, groundY + (10 + i * 11) * s);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------- Hiệu ứng hạ gục boss ---------- */
  function drawStar4(x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr = i % 2 ? r * .38 : r;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawKoBackdrop(now) {
    if (!koFx || reduced) return;
    const el = now - koFx.t0;
    if (el >= koFx.dur) return;
    const { x, y, s } = koFx;
    const th = ULT_THEME[koFx.kind] || ULT_THEME.rule;
    /* tia sáng bung ra từ cú đánh hạ gục */
    const rayA = Math.pow(1 - clamp(el / 520, 0, 1), 1.5);
    if (rayA > .01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const reach = Math.max(BW, BH) * .95;
      const k = el / koFx.dur;
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * 6.283 + .18;
        const r0 = (32 + 110 * k) * s;
        ctx.strokeStyle = i % 2 ? th.c2 : "#FFFDF4";
        ctx.globalAlpha = rayA * (i % 3 ? .3 : .5);
        ctx.lineWidth = (1.6 + (i % 3) * 1.2) * s;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .78);
        ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach * .78);
        ctx.stroke();
      }
      ctx.restore();
    }
    /* sóng xung kích trên mặt sàn */
    const gk = clamp(el / 620, 0, 1);
    if (gk < 1) {
      ctx.save();
      ctx.translate(x, scene.groundY + 6);
      ctx.scale(1, .24);
      ctx.globalAlpha = (1 - gk) * .8;
      ctx.strokeStyle = th.ring; ctx.lineWidth = Math.max(1, 5 * s * (1 - gk * .5));
      ctx.beginPath(); ctx.arc(0, 0, (20 + 260 * gk) * s, 0, 6.283); ctx.stroke();
      ctx.restore();
    }
  }
  function drawKoOverlay(now, dt) {
    if (koFx) {
      const el = now - koFx.t0;
      if (el >= koFx.dur) koFx = null;
      else {
        const { x, y, s } = koFx;
        /* chớp sáng toàn sân trong thoáng khắc (tắt khi giảm chuyển động) */
        const flash = Math.pow(1 - clamp(el / 300, 0, 1), 2);
        if (flash > .01 && !reduced) {
          ctx.save();
          const fg = ctx.createRadialGradient(x, y, 0, x, y, Math.max(BW, BH) * .85);
          fg.addColorStop(0, "rgba(255,250,225," + (.7 * flash).toFixed(3) + ")");
          fg.addColorStop(.42, "rgba(255,210,90," + (.26 * flash).toFixed(3) + ")");
          fg.addColorStop(1, "rgba(255,210,90,0)");
          ctx.fillStyle = fg; ctx.fillRect(0, 0, BW, BH);
          ctx.restore();
        }
        /* sao lộn xộn trên đầu thầy vừa ngã */
        const deadK = bossDeadAt ? clamp((now - bossDeadAt) / KO_FALL_MS, 0, 1) : 0;
        if (!reduced && deadK > .3) {
          const rot = 1.32 * easeOut3(deadK);
          const hx = x + 8 * s + Math.sin(rot) * 156 * s;
          const hy = scene.groundY - 2 + 10 * s - Math.cos(rot) * 156 * s;
          const sa = clamp((deadK - .3) / .3, 0, 1) * clamp((1 - deadK) / .2, 0, 1);
          for (let i = 0; i < 3; i++) {
            const a = now / 230 + i * 2.094;
            drawStar4(hx + Math.cos(a) * 24 * s, hy + Math.sin(a) * 9 * s, 6 * s, a, "#FFD257", sa * .95);
          }
        }
      }
    }
    /* giấy bài bay tản khỏi người thầy (dt lấy từ khung hình, 0 lúc hit-stop) */
    for (let i = bPapers.length - 1; i >= 0; i--) {
      const p = bPapers[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 280 * p.s * dt; p.vx *= .99;
      p.rot += p.vr * dt; p.life -= dt;
      if (p.life <= 0 || p.y > BH + 40) { bPapers.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = clamp(p.life / .5, 0, 1);
      ctx.fillStyle = "#FFFDF4"; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = "rgba(23,19,12,.55)"; ctx.lineWidth = 1;
      for (let l = -p.h / 2 + 4; l <= p.h / 2 - 4; l += 5) {
        ctx.beginPath(); ctx.moveTo(-p.w / 2 + 3, l); ctx.lineTo(p.w / 2 - 3, l); ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------- Đột phá cảnh giới (màn thắng) ---------- */
  /* ba thầy lần lượt đứng dậy rồi vỗ tay chúc mừng */
  function drawCheeringTeachers(el, now, slots) {
    slots.forEach((q, i) => {
      const t0 = ascend.T.RISE + i * ascend.T.RISE_GAP;
      if (el < t0) return;
      const k = easeOut3(clamp((el - t0) / ascend.T.RISE_MS, 0, 1));
      const stood = k > .96;
      const phase = reduced ? .6 : Math.abs(Math.sin((now / 360 + i * .17) * Math.PI));
      const hop = (reduced || !stood) ? 0 : Math.max(0, Math.sin(now / 230 + i * 2.1)) * 5;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.translate(q.x, q.y);
      ctx.fillStyle = "rgba(0,0,0,.42)";
      ctx.beginPath(); ctx.ellipse(0, 6 * q.s, 48 * q.s, 9 * q.s, 0, 0, 6.29); ctx.fill();
      ctx.scale(q.s, q.s);
      ctx.translate(0, -hop);
      ctx.rotate((1 - k) * (i === 0 ? -1.25 : 1.25));
      drawChibiFigure(i, now, true, stood ? phase : 1);
      ctx.restore();
      if (stood) drawNamePlate(q.x, q.y + 9, BOSSES[i].short, q.s);
    });
  }
  function drawAscension(now, dt) {
    const el = now - ascendAt;
    const W = BW, H = BH;
    const textBottom = els.ascendCard ? els.ascendCard.offsetTop + els.ascendCard.offsetHeight + 8 : H * .25;
    /* màn ngang thấp: khay nút nằm bên phải nên nhân vật được dùng hết chiều cao */
    const sideTray = els.bottom.offsetWidth < W * .6;
    const view = sideTray ? Object.assign({}, scene, { bottom: H - 8 }) : scene;
    const plan = ascend.layout(view, textBottom, H);
    const p = ascend.pose(el, scene, plan.hero, now);
    const sh = ascend.shake(el);
    ctx.save();
    ctx.translate(sh.x, sh.y);
    drawArenaBg(now / 1000, [
      { x: p.x, s: p.s, top: p.x - 60 * p.s },
      { x: p.x, s: p.s, top: p.x + 60 * p.s }
    ], stage);
    ascend.drawBack(el, now, p, W, H);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s);
    if (!ascend.drawHero(el, now)) drawPlayer(0, 0, 0, null, now);
    ctx.restore();
    drawCheeringTeachers(el, now, plan.teachers);
    ascend.drawFront(el, now, p, W, H);
    ctx.restore();
  }
  function ascendText(kicker, title, sub, phase) {
    const card = els.ascendCard;
    if (!card) return;
    els.ascendKicker.textContent = kicker;
    els.ascendTitle.textContent = title;
    els.ascendSub.textContent = sub;
    card.className = "";
    void card.offsetWidth;
    card.className = "show " + phase;
  }
  function ascendFinalText() {
    const grade = hearts >= 3 ? "Thiên phẩm" : hearts === 2 ? "Địa phẩm" : "Huyền phẩm";
    ascendText("Đột phá thành công", "Cử Nhân Kỳ", grade + " đạo cơ", "final");
  }
  function startAscension() {
    ascending = true;
    ascendAt = performance.now();
    clearKoFx(); resetVisualFx(); bFloats = [];
    els.sec.classList.add("ascending");
    sceneDirty = true;
    const T = ascend.T, token = gen;
    const at = (ms, fn) => later(() => { if (token === gen && ascending) fn(); }, ms);
    ascendText("Sinh viên kỳ · Đại viên mãn", "Đột phá", "Chuẩn bị phá cảnh", "calm");
    sfx("tone", 110, 440, 2.4, "sine", .09);
    at(T.GATHER, () => {
      ascendText("Sinh viên kỳ · Đại viên mãn", "Tụ linh khí", "4 năm tích luỹ", "calm");
      sfx("tone", 220, 880, 1.5, "triangle", .06);
    });
    at(T.CRACK, () => {
      ascendText("Cảnh báo", "Bình cảnh rạn nứt", "Thiên kiếp giáng xuống", "warn");
      sfx("noise", .35, .1, 600);
    });
    T.BOLTS.forEach(ms => at(ms, () => {
      sfx("noise", .3, .22, 2200);
      sfx("tone", 160, 40, .34, "sawtooth", .14);
    }));
    at(T.BURST, () => {
      ascendFinalText();
      sfx("noise", .6, .22, 800);
      sfx("tone", 90, 30, .8, "sine", .22);
      sfx("fanfare");
    });
    at(T.RISE + 2 * T.RISE_GAP + T.RISE_MS, () => {
      announceArena("Ba thầy đứng dậy vỗ tay chúc mừng!");
      for (let i = 0; i < 20; i++) sfx("noise", .05, .07 + .05 * Math.random(), 1500 + 900 * Math.random(), i * .16 + Math.random() * .05);
    });
    at(T.END, finishAscension);
  }
  function finishAscension() {
    if (!ascending) return;
    ascending = false;
    /* dời mốc về sau đoạn cuối để bấm bỏ qua cũng ra đúng khung dư âm */
    ascendAt = Math.min(ascendAt, performance.now() - ascend.T.END);
    ascendFinalText();
    els.sec.classList.remove("ascending");
    sceneDirty = true;
    focusEl(els.next);
    drawStill();
  }
  function clearAscension() {
    ascending = false; ascendAt = 0;
    if (!els) return;
    els.sec.classList.remove("ascending");
    if (els.ascendCard) els.ascendCard.className = "";
  }

  function drawBattle(now, frameDt) {
    /* đứng hình khi trúng đòn (hit-stop): giữ khung hình tại khoảnh khắc va chạm,
       vẫn rung nhẹ, rồi buông mọi thứ tiếp tục — nguyên tắc hits[].stop của PixelFX */
    const frozen = !!(hitFreeze && now < hitFreeze.until);
    const effNow = frozen ? hitFreeze.t0 : now;
    if (hitFreeze && !frozen) {
      shiftFxTime(hitFreeze.until - hitFreeze.t0);
      hitFreeze = null;
    }
    if (ascendAt) { drawAscension(effNow, frozen ? 0 : frameDt); return; }
    const t = effNow / 1000;
    const { px, bx, groundY, s } = scene;
    drawArenaBg(t, [
      { x: px, s, top: px - 60 * s },
      { x: bx, s, top: bx + 60 * s }
    ], stage);
    drawKoBackdrop(effNow);
    const bossAtk = (attacking && attackAnim && attackAnim.from === "boss") ? attackAnim : null;
    const introK = introAnim ? clamp((effNow - introAnim.t0) / (introAnim.dur || BOSS_INTRO_MS), 0, 1) : 0;
    const atkK = bossAtk ? clamp((effNow - bossAtk.t0) / (bossAtk.dur || BOSS_ATK_MS), 0, 1) : 0;
    let uKind = null, uK = 0;
    if (bossAtk) { uKind = ultKind(bossAtk.kind); uK = atkK; }
    else if (introAnim) { uKind = introAnim.kind; uK = introK; }
    const uCh = clamp(uK / ULT_CHARGE, 0, 1);
    const uSw = clamp((uK - ULT_CHARGE) / (1 - ULT_CHARGE), 0, 1);
    const uFade = (introAnim && !bossAtk) ? 1 - clamp((uK - .88) / .12, 0, 1) : 1;
    const cinematic = !reduced && !!uKind;
    const bossPose = uKind ? { charge: uCh, swing: uSw, kind: uKind } : null;
    let curUlt = null;
    if (ultImpact) {
      const ik = clamp((effNow - ultImpact.t0) / (reduced ? 420 : ULT_IMPACT_MS), 0, 1);
      if (ik >= 1) ultImpact = null;
      else if (!reduced) curUlt = { kind: ultImpact.kind, k: ik };
    }
    /* rung lắc suy giảm (không nguội đi trong lúc đứng hình) */
    let shakeX = 0, shakeY = 0;
    if (!reduced && (bossShake > .02 || playerShake > .02)) {
      shakeX = Math.sin(now * .09) * 7 * Math.max(bossShake, playerShake) * s;
      shakeY = Math.cos(now * .11) * 5 * Math.max(bossShake, playerShake) * s;
      if (!frozen) { bossShake *= .88; playerShake *= .88; }
    } else { shakeX = 0; shakeY = 0; bossShake = 0; playerShake = 0; }

    /* né đòn khi thầy xuất hiện */
    let dodgeX = 0, dodgeY = 0;
    if (introAnim) {
      const out = clamp((introK - .34) / .14, 0, 1);
      const back = clamp((introK - .86) / .12, 0, 1);
      const env = Math.sin(out * Math.PI / 2) * (1 - Math.sin(back * Math.PI / 2));
      if (introAnim.kind === "choice") { dodgeX = env * 16 * s; dodgeY = -env * 26 * s; }
      else if (introAnim.kind === "fail") { dodgeX = -env * 22 * s; dodgeY = -env * 12 * s; }
      else { dodgeX = -env * 26 * s; dodgeY = -env * 5 * s; }
    }
    /* bị hất văng khi trúng tuyệt kỹ */
    let pKnock = 0, pTilt = 0;
    if (curUlt) {
      const kk = Math.sin(Math.min(curUlt.k * 1.15, 1) * Math.PI);
      pKnock = -kk * 24 * s * (curUlt.kind === "fail" ? 1.25 : 1);
      pTilt = -kk * .16;
    }
    const pX = px + dodgeX + pKnock + (playerShake ? shakeX * .8 : 0);
    const pY = groundY + dodgeY;
    const bX = bx + (bossShake ? shakeX * .8 : 0);
    const bY = groundY - 2;
    let pLunge = 0, bLunge = 0, pPose = null;
    if (attackAnim) {
      if (attackAnim.from === "player") {
        const wu = reduced ? 0 : PLAYER_WINDUP_MS;
        const el = effNow - attackAnim.t0;
        const theme = moves.THEME[attackAnim.kind || 0] || moves.THEME[0];
        if (el < wu) {
          const wk = clamp(el / wu, 0, 1);
          pLunge = -6 * Math.sin(wk * Math.PI / 2); // lùi nhẹ để gồng
          pPose = { phase: "windup", k: wk, theme, crouch: 7 * smooth(wk), lean: -.16 * smooth(wk), hero: 0 };
        } else {
          const fk = clamp((el - wu) / Math.max(1, (attackAnim.dur || 600) - wu), 0, 1);
          pLunge = Math.sin(fk * Math.PI) * 24;
          pPose = {
            phase: "flight", k: fk, theme,
            crouch: 5 * (1 - fk * .6), lean: .2 * (1 - fk * .45),
            hero: heroFlash(fk, PLAYER_FLIGHT_MS)
          };
        }
      } else {
        if (atkK < ULT_CHARGE) {
          bLunge = Math.sin(atkK / ULT_CHARGE * Math.PI) * 9;
        } else {
          const sk = clamp((atkK - ULT_CHARGE) / (1 - ULT_CHARGE), 0, 1);
          bLunge = -(0.35 + Math.sin(sk * Math.PI) * .65) * 26;
        }
      }
    }
    /* điểm phát chiêu đi theo đúng phép biến đổi tư thế của nhân vật,
       không để tia/laze hay vật thể bay lệch khỏi tròng kính/tay khi tiến tới */
    const crouch = pPose ? pPose.crouch : 0, lean = pPose ? pPose.lean : 0;
    const bob = reduced ? 0 : Math.sin(effNow / 2800 * 6.283) * 2.5;
    const cl = Math.cos(lean), sl = Math.sin(lean);
    const mapPlayer = (lx, ly) => ({
      x: pX + (pLunge + lx * cl - ly * sl) * s,
      y: pY + (bob + crouch + lx * sl + ly * cl) * s
    });
    /* hậu cảnh điện ảnh của tuyệt kỹ */
    if (cinematic) drawUltBackdrop(effNow, uKind, uCh, uSw, bX, groundY, s, uFade);
    /* đòn của người chơi đang gồng / bay */
    if (attackAnim && attackAnim.from === "player") {
      moves.drawAttack(effNow, attackAnim, {
        hand: mapPlayer(46, -98), eye: mapPlayer(10, -133), bX, groundY, s
      });
    }

    /* nhân vật */
    ctx.save();
    ctx.translate(pX, pY);
    if (pTilt) ctx.rotate(pTilt);
    ctx.scale(s, s);
    drawPlayer(0, 0, pLunge, pPose, effNow);
    ctx.restore();
    if (cinematic) drawUltBossAura(effNow, uKind, uCh, uSw, bX, groundY, s, uFade);
    drawBossFigure(bX, bY, t, bLunge, s, bossPose, effNow);

    /* chiêu cuối đang phóng tới */
    if (cinematic && uSw > 0) drawUltAttack(effNow, uKind, uSw, pX, bX, groundY, s);
    /* hậu quả va chạm */
    if (curUlt) drawUltImpact(effNow, curUlt.kind, curUlt.k, pX, groundY, s);
    if (playerImpact && !moves.drawImpact(effNow, playerImpact)) playerImpact = null;

    /* giảm chuyển động: vignette nhẹ khi thầy xuất hiện */
    if (introAnim && reduced) {
      const vg = ctx.createRadialGradient(bX, groundY - 110 * s, 80 * s, bX, groundY - 110 * s, 420 * s);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, BW, BH);
    }
    if (bossFlash && effNow - bossFlash < 220) {
      ctx.globalAlpha = .4 * (1 - (effNow - bossFlash) / 220); ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(bX, groundY - 100 * s, 80 * s, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (playerFlash && effNow - playerFlash < 220) {
      ctx.globalAlpha = .38 * (1 - (effNow - playerFlash) / 220); ctx.fillStyle = "#FF6B5E";
      ctx.beginPath(); ctx.arc(pX, groundY - 100 * s, 76 * s, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
    }
    drawKoOverlay(effNow, frozen ? 0 : frameDt);

    /* hạt (đứng im trong lúc hit-stop) */
    const dt = frozen ? 0 : frameDt;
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
      const rg = rings[i]; const rk = (effNow - rg.t0) / (rg.dur || 550);
      if (rk < 0) continue;
      if (rk >= 1) { rings.splice(i, 1); continue; }
      ctx.globalAlpha = (rg.alpha == null ? .85 : rg.alpha) * (1 - rk);
      ctx.strokeStyle = rg.col || "#FFD257"; ctx.lineWidth = Math.max(.8, (rg.lw || 4) - 2 * rk);
      ctx.beginPath(); ctx.arc(rg.x, rg.y, (rg.r0 || 12) + rk * (rg.rMax || 100 * s), 0, 6.29); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* chữ bay */
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = bFloats.length - 1; i >= 0; i--) {
      const f = bFloats[i];
      f.y = Math.max(scene.top + 18, f.y - 42 * dt);
      f.life -= dt * .9;
      if (f.life <= 0) { bFloats.splice(i, 1); continue; }
      const fs = clamp(19 * s, 13, 22) * (f.size || 1);
      ctx.font = "700 " + fs.toFixed(1) + "px Oswald, 'Be Vietnam Pro', sans-serif";
      ctx.globalAlpha = Math.min(1, f.life * 1.4);
      ctx.lineWidth = 4 + 2 * ((f.size || 1) - 1); ctx.strokeStyle = "rgba(12,8,20,.85)";
      ctx.strokeText(f.txt, f.x, f.y);
      ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawFrame(now, dt) {
    if (!fitBattle()) return;
    if (sceneDirty) { computeScene(); sceneDirty = false; }
    if (battling || won) drawBattle(now, dt);
    else drawIdle(now);
  }
  function drawStill() {
    if (!active) return;
    const now = performance.now();
    lastFrameNow = now;
    const dt = (hitFreeze && now < hitFreeze.until) ? 0 : 1 / 60;
    drawFrame(now, dt);
  }
  function loop(now) {
    rafId = 0;
    if (!active) return;
    const fighting = (battling && !won) || ascending;
    const minGap = fighting ? 0 : 50;
    if (!lastDraw || now - lastDraw >= minGap) {
      const dt = lastFrameNow ? clamp((now - lastFrameNow) / 1000, 0, .05) : 1 / 60;
      lastFrameNow = now;
      lastDraw = now;
      drawFrame(now, dt);
    }
    if (!fighting) {
      // ngoài trận đấu: vẽ ~20fps bằng setTimeout để không đốt rAF 60fps vô ích
      idlePaceId = later(() => {
        idlePaceId = 0;
        if (active && !reduced && !rafId) rafId = requestAnimationFrame(loop);
      }, 50);
    } else {
      rafId = requestAnimationFrame(loop);
    }
  }
  function startLoop() {
    if (reduced) { drawStill(); return; }
    if (rafId || idlePaceId) return;
    lastDraw = 0; lastFrameNow = 0;
    rafId = requestAnimationFrame(loop);
  }
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    cancelTimer(idlePaceId); idlePaceId = 0;
  }

  /* ---------- Hội thoại / đồng hồ câu hỏi ---------- */
  function stopSpeech() {
    cancelTimer(talkTimerId); talkTimerId = null;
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
    // đặt đủ câu trước để đo chiều cao bong bóng chính xác, rồi mới chạy hiệu ứng gõ chữ
    els.speechText.textContent = "“" + line + "”";
    syncArenaLayout();
    sceneDirty = true;
    talkingUntil = performance.now() + dur;
    if (!reduced) {
      let ci = 0;
      els.speechText.textContent = "“";
      const step = Math.max(16, Math.min(60, Math.floor(dur / Math.max(1, line.length))));
      talkTimerId = every(() => {
        ci++;
        els.speechText.textContent = "“" + line.slice(0, ci) + "”";
        if (ci >= line.length) {
          cancelTimer(talkTimerId); talkTimerId = null;
          syncArenaLayout();
        }
      }, step);
    }
  }
  function updateQTimerUI() {
    const pct = clamp(qTimeLeft / Q_SECONDS * 100, 0, 100);
    els.qTimerFill.style.width = pct.toFixed(1) + "%";
    els.qTimer.setAttribute("aria-valuenow", String(Math.ceil(qTimeLeft)));
    els.qNum.textContent = Math.max(0, Math.ceil(qTimeLeft)) + "s";
  }
  function stopQTimer() {
    cancelTimer(qTimerId); qTimerId = null;
  }
  function startQTimer() {
    stopQTimer();
    if (!battling || won || attacking || introAnim) return;
    qLast = performance.now();
    qTimerId = every(() => {
      const now = performance.now();
      const dt = Math.min((now - qLast) / 1000, 1);
      qLast = now;
      if (document.hidden) return;
      qTimeLeft = Math.max(0, qTimeLeft - dt);
      updateQTimerUI();
      if (qTimeLeft <= 0) {
        stopQTimer();
        setOptsDisabled(true);
        els.status.textContent = "Hết giờ! " + BOSSES[stage].short + " tung tuyệt kỹ " + BOSSES[stage].special.name + "!";
        bossHitPlayer();
      }
    }, 200);
  }
  function questionStatusText() {
    const q = QUESTIONS[qIdx % QUESTIONS.length];
    return "Câu " + ((qIdx % QUESTIONS.length) + 1) + " trên " + QUESTIONS.length + ": " + q.q;
  }

  function triggerBossIntro() {
    if (!battling || won || introAnim) return;
    if (!els.intro.hidden) return;
    const b = BOSSES[stage];
    const dur = reduced ? 650 : BOSS_INTRO_MS;
    introAnim = { kind: b.special.kind, t0: performance.now(), dur: dur, finish: null };
    setOptsDisabled(true);
    stopQTimer();
    els.sec.classList.add("introing");
    applyView();
    els.status.textContent = b.short + " xuất hiện! Tuyệt kỹ " + b.special.name + ": " + b.special.line;
    announceArena("");
    showSpeech(b.special.line);
    playVoice();
    if (!reduced) {
      ensureScene();
      showUltBanner(b.special.kind);
      ultSfxStart(b.special.kind, dur / 1000);
    } else {
      sfx("tone", 320, 90, .5, "sawtooth", .07);
      sfx("noise", .45, .1, 1600);
    }
    const token = gen;
    const finishIntro = () => {
      introTimerId = 0;
      if (token !== gen || !introAnim) return;
      hideUltBanner();
      ensureScene();
      burstAt(scene.px + 10, scene.groundY - 110 * scene.s, reduced ? 12 : 24, "#9ADCFF");
      addFloat(scene.px - 40 * scene.s, scene.groundY - 220 * scene.s, "HỤT!", "#9ADCFF", reduced ? 1 : 1.25);
      sfx("tone", 320, 140, .2, "sine", .06);
      introAnim = null;
      stopSpeech();
      els.sec.classList.remove("introing");
      applyView();
      if (battling && !attacking && !won) {
        els.status.textContent = questionStatusText();
        setOptsDisabled(false);
        startQTimer();
        focusFirstChoice();
      }
      syncArenaLayout();
      drawStill();
    };
    introAnim.finish = finishIntro;
    drawStill();
    introTimerId = later(finishIntro, dur);
  }

  /* ---------- Câu hỏi & đáp án ---------- */
  function renderQuestion() {
    stopVoice();
    const q = QUESTIONS[qIdx % QUESTIONS.length];
    els.q.textContent = "Câu " + ((qIdx % QUESTIONS.length) + 1) + "/" + QUESTIONS.length + ": " + q.q;
    els.opts.textContent = "";
    q.opts.forEach((o, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "choice";
      b.setAttribute("aria-keyshortcuts", "ABC"[i]);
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
    els.status.textContent = questionStatusText();
    syncArenaLayout();
  }

  function bossHitPlayer() {
    if (!battling || won || attacking) return;
    stopVoice();
    combo = 0;
    updBoss();
    startAttack("boss", () => {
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
    }, stage);
  }

  function triggerBossDefeat(idx) {
    const now = performance.now();
    const boss = BOSSES[idx] || BOSSES[0];
    const uk = ultKind(idx);
    const th = ULT_THEME[uk];
    // khi giảm chuyển động: đặt thầy ở trạng thái đã ngã hẳn để không đứng hình giữa cú ngã
    bossDeadAt = reduced ? now - KO_FALL_MS : now;
    ensureScene();
    const cx = scene.bx, cy = scene.groundY - 100 * scene.s, s = scene.s;
    koFx = { t0: now, dur: reduced ? 380 : KO_DUR, x: cx, y: cy, s: s, kind: uk };
    bossShake = reduced ? 0 : 2.4;
    bossFlash = reduced ? 0 : now;
    rings.push({ x: cx, y: cy, t0: now, col: "#FFD257", r0: 14, rMax: 240 * s, dur: 620, lw: 7 });
    if (!reduced) {
      rings.push({ x: cx, y: cy, t0: now + 90, col: th.c2, r0: 10, rMax: 320 * s, dur: 760, lw: 4 });
      rings.push({ x: cx, y: scene.groundY + 6, t0: now + 60, col: "#FFD257", r0: 20 * s, rMax: 170 * s, dur: 520, lw: 3, alpha: .55 });
    }
    burstAt(cx, cy, reduced ? 16 : 46, "#FFD257");
    if (!reduced) {
      burstAt(cx, cy - 14 * s, 28, th.c2);
      burstAt(cx, cy + 16 * s, 18, "#FFFDF4");
      scatterPapers(cx, cy, s, 12);
    }
    bFloats = []; /* dọn chữ bay sát thương vừa rồi để "HẠ GỤC!" không đè lên */
    addFloat(cx, cy - 150 * s, "HẠ GỤC!", "#FFD257", reduced ? 1.35 : 1.8);
    if (!reduced) addFloat(cx, cy - 105 * s, boss.short + " · ẢI " + (idx + 1), "#FFFDF4", .85);
    showKoBanner(idx);
    announceArena(boss.short + " bị hạ gục! Ải " + (idx + 1) + " hoàn thành.");
    /* cú ngã nặng + hợp âm chiến thắng */
    sfx("tone", 240, 42, .55, "sawtooth", .16);
    sfx("tone", 110, 30, .6, "sine", .22);
    sfx("noise", .46, .2, 900);
    if (!reduced) {
      sfx("tone", 523, 523, .22, "triangle", .12, .26);
      sfx("tone", 659, 659, .24, "triangle", .12, .34);
      sfx("tone", 784, 784, .36, "triangle", .14, .42);
    }
    /* đợt tia lửa thứ hai sau cú ngã */
    if (!reduced) {
      const token = gen;
      later(() => {
        if (token !== gen) return;
        const p = performance.now();
        burstAt(scene.bx, scene.groundY - 42 * scene.s, 22, "#FFFDF4");
        rings.push({ x: scene.bx, y: scene.groundY - 42 * scene.s, t0: p, col: th.c3, r0: 8, rMax: 150 * scene.s, dur: 480, lw: 3, alpha: .65 });
      }, 190);
    }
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
      addFloat(scene.px + 30, scene.groundY - 224 * scene.s, q.move + "!", "#FFE9A3");
      sfx("tone", 520, 880, .16, "triangle", .09);
      const willHeal = crit && hearts < 3;
      const applied = Math.min(dmg, Math.max(0, bossHP));
      els.status.textContent = "Chính xác! " + q.move + " gây " + applied + " sát thương." +
        (crit ? " Đòn chí mạng!" : "") + (willHeal ? " Hồi 1 tim!" : "");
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
            addFloat(scene.px + 20, scene.groundY - 250 * scene.s, "+1 TIM", "#FF9A8A");
            announceArena("Chí mạng! Hồi 1 tim. Còn " + hearts + " trên 3 tim.");
          }
        }
        updBoss();
        drawStill();
        if (bossHP <= 0) {
          const defIdx = stage;
          triggerBossDefeat(defIdx);
          if (defIdx < BOSSES.length - 1) {
            later(() => {
              if (token !== gen) return;
              clearKoFx();
              stage++;
              bossMax = BOSSES[stage].max; bossHP = bossMax;
              bossDeadAt = 0; bossEnterAt = performance.now();
              /* boss cuối một đòn hạ gục: nổi giận ngay khi vào trận để enrage không chết */
              if (BOSSES[stage].enrageOnEnter) enragedShown.add(stage);
              updBossTitle(); updBoss();
              /* ẩn khay đáp án ngay từ lúc thẻ lãnh địa mở màn, thay vì chờ tới màn tuyệt kỹ */
              els.sec.classList.add("introing");
              showRealmCard();
              ensureScene();
              addFloat(BW / 2, scene.groundY - 250 * scene.s, BOSSES[stage].short + " XUẤT HIỆN!", "#FFE9A3");
              sfx("tone", 440, 880, .3, "triangle", .1);
              qIdx++;
              renderQuestion();
              setOptsDisabled(true);
              focusEl(els.q);
              drawStill();
              /* xếp hàng nối tiếp: thẻ lãnh địa (1,25s) → nổi giận nếu có → tuyệt kỹ, không bắn cùng lúc */
              if (BOSSES[stage].enrageOnEnter) {
                if (reduced) showEnrage();
                else later(() => { if (token === gen) showEnrage(); }, 1400);
              }
              later(triggerBossIntro, reduced ? 300 : (BOSSES[stage].enrageOnEnter ? 2650 : 1400));
            }, reduced ? 260 : 980);
          } else {
            later(() => { if (token === gen) winBattle(false); }, reduced ? 260 : 1100);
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
      els.status.textContent = "Chưa đúng! " + BOSSES[stage].short + " tung tuyệt kỹ " + BOSSES[stage].special.name + "!";
      bossHitPlayer();
    }
  }

  function startAttack(from, after, kind, dmg, crit) {
    attacking = true;
    ultImpact = null;
    const dur = from === "boss" ? (reduced ? 240 : BOSS_ATK_MS)
      : (reduced ? 240 : PLAYER_WINDUP_MS + PLAYER_FLIGHT_MS);
    const moveCount = moves ? moves.THEME.length : QUESTIONS.length;
    const moveKind = from === "player"
      ? ((kind | 0) % moveCount + moveCount) % moveCount
      : (kind || 0);
    attackAnim = { from, t0: performance.now(), dur, kind: moveKind, dmg: dmg || 20, crit: !!crit, after, hit: null };
    const token = gen;
    if (from === "boss" && !reduced) {
      ensureScene();
      showUltBanner(kind);
      ultSfxStart(kind, dur / 1000);
    }
    const doImpact = () => {
      attackHitTimerId = 0;
      if (token !== gen) return;
      const a = attackAnim;
      if (!a) { attacking = false; return; }
      attackAnim = null;
      const now = performance.now();
      const stopMs = reduced ? 0 : (a.from === "player" ? HIT_STOP_PLAYER_MS : HIT_STOP_BOSS_MS);
      if (stopMs) hitFreeze = { t0: now, until: now + stopMs };
      if (a.from === "player") {
        bossShake = a.crit ? 1.7 : 1.15; bossFlash = now; bossHitAt = now;
        ensureScene();
        const cx = scene.bx - 20 * scene.s, cy = scene.groundY - 100 * scene.s;
        const th = moves.THEME[a.kind || 0] || moves.THEME[0];
        playerImpact = reduced ? null : { kind: a.kind || 0, t0: now, x: cx, y: cy, s: scene.s, crit: a.crit };
        burstAt(cx, cy, a.crit ? 38 : 24, th.accent);
        if (!reduced) burstAt(cx, cy - 12 * scene.s, 14, th.light);
        rings.push({ x: cx, y: cy, t0: now, col: th.accent });
        const appliedDmg = Math.min(a.dmg, Math.max(0, bossHP));
        addFloat(cx - 45 * scene.s, scene.groundY - 228 * scene.s, (a.crit ? "CHÍ MẠNG -" : "-") + appliedDmg + " HP", "#FFE9A3");
        sfx("tone", 880, 440, .18, "square", .09);
        sfx("noise", .15, .15, 1200);
      } else {
        // mất tim ngay lúc đòn đánh trúng (khớp với hiệu ứng "-1 TIM")
        hearts = Math.max(0, hearts - 1);
        updBoss();
        announceArena(hearts > 0 ? "Mất 1 tim! Còn " + hearts + " trên 3 tim." : "Mất tim cuối cùng! Hết tim.");
        if (!reduced) {
          const uk = ultKind(a.kind);
          const th = ULT_THEME[uk];
          hideUltBanner();
          playerShake = 2.3; playerFlash = now;
          ensureScene();
          ultImpact = { kind: uk, t0: now };
          ultSfxImpact(uk);
          const cx = scene.px, cy = scene.groundY - 110 * scene.s;
          burstAt(cx, cy, 34, th.spark1);
          burstAt(cx, cy - 8 * scene.s, 24, th.spark2);
          burstAt(cx, cy + 10 * scene.s, 14, "#FFFDF4");
          rings.push({ x: cx, y: cy, t0: now, col: th.ring, r0: 18, rMax: 270 * scene.s, dur: 760, lw: 6 });
          rings.push({ x: cx, y: cy, t0: now + 90, col: th.spark2, r0: 10, rMax: 190 * scene.s, dur: 700, lw: 4 });
          addFloat(cx + 10 * scene.s, scene.groundY - 215 * scene.s, "-1 TIM", "#FFE4E0", 1.45);
        } else {
          hideUltBanner();
          playerShake = 1; playerFlash = now;
          ensureScene();
          burstAt(scene.px + 14, scene.groundY - 110 * scene.s, 20, "#FF8F7D");
          addFloat(scene.px + 16, scene.groundY - 220 * scene.s, "-1 TIM", "#FF8F8F");
          sfx("tone", 220, 60, .28, "sawtooth", .12);
        }
      }
      drawStill();
      attackAfterTimerId = later(() => {
        attackAfterTimerId = 0;
        if (token !== gen) return;
        attacking = false;
        if (typeof a.after === "function") a.after();
        drawStill();
      }, (reduced ? 120 : (a.from === "boss" ? BOSS_ATK_AFTER_MS : 380)) + stopMs);
    };
    attackAnim.hit = doImpact;
    attackHitTimerId = later(doImpact, dur);
  }

  function gameOver() {
    if (won) return;
    gen++;
    clearTimers();
    stopQTimer(); stopSpeech(); stopVoice();
    battling = false; attacking = false; attackAnim = null; introAnim = null; retry = true;
    combo = 0;
    resetVisualFx();
    if (els) {
      els.sec.classList.remove("introing");
      els.status.textContent = "Hết tim! Bạn đã thua trận. Bấm Đánh lại từ đầu để chơi lại.";
      if (els.arenaLive) els.arenaLive.textContent = "";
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
    ultImpact = null; hideUltBanner();
    bPapers = []; // dọn giấy bài còn sót để màn thắng gọn
    if (skipped) {
      bossHP = 0;
      if (!bossDeadAt) bossDeadAt = performance.now(); // không làm ngã lại thầy đang hạ gục
      clearKoFx();
    } else if (reduced) {
      clearKoFx();
    }
    updBoss();
    updBossTitle();
    if (!els) return;
    els.opts.textContent = "";
    els.sec.classList.remove("introing");
    els.sec.classList.remove("battling");
    els.sec.classList.add("won");
    if (els.arenaLive) els.arenaLive.textContent = "";
    els.skipBattle.hidden = true;
    els.next.disabled = false;
    if (els.canvas) els.canvas.setAttribute("aria-label", skipped
      ? "Đã bỏ qua trận đấu trong sân đấu trường tốt nghiệp"
      : "Sân đấu trường: bạn đã thắng, ba thầy đứng vỗ tay chúc mừng");
    els.q.textContent = skipped ? "Bỏ qua trận đấu rồi, sang trang xác nhận tham dự nhé!" : "Cả 3 thầy đứng dậy chúc mừng!";
    els.result.textContent = skipped
      ? "Đã bỏ qua trò chơi, cổng vào lễ đã mở!"
      : (hearts >= 3
        ? "Hạ cả 3 thầy không mất tim nào! Cổng vào lễ đã mở."
        : "Hạ cả 3 thầy! Cổng vào lễ đã mở.");
    els.status.textContent = els.result.textContent;
    applyView();
    if (!skipped && ascend && !reduced) {
      stopLoop();
      startAscension();
      ensureScene();
      syncArenaLayout();
      startLoop();
      drawStill();
      return;
    }
    if (!skipped && ascend) { // giảm chuyển động: hiện thẳng khung cuối, không chớp/rung
      ascendAt = performance.now() - ascend.T.END;
      ascendFinalText();
    }
    ensureScene();
    focusEl(els.next);
    syncArenaLayout();
    if (!ascendAt) {
      rings.push({ x: scene.bx, y: scene.groundY - 100 * scene.s, t0: performance.now() });
      burstAt(scene.bx, scene.groundY - 90 * scene.s, 40, "#FFD257");
    }
    sfx("fanfare");
    startLoop();
    drawStill();
  }

  function startBattle() {
    if (battling || won) return;
    gen++;
    sceneDirty = true;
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
      if (els.arenaLive) els.arenaLive.textContent = "";
      els.status.textContent = "Bắt đầu trận đấu! " + BOSSES[0].name + ", " + bossMax + " HP.";
    }
    applyView();
    ensureScene();
    renderQuestion();
    setOptsDisabled(true);
    focusEl(els.q);
    updBossTitle(); updBoss();
    showRealmCard();
    els.sec.classList.add("introing");
    syncArenaLayout();
    startLoop();
    drawStill();
    const token = gen;
    /* chờ thẻ lãnh địa mở màn xong (1,25s) rồi mới tung tuyệt kỹ, tránh hai băng chữ đè nhau */
    later(() => { if (token === gen) triggerBossIntro(); }, reduced ? 300 : 1400);
  }

  /* ---------- Sự kiện ---------- */
  function isTypingTarget(t) {
    if (!t || t.nodeType !== 1) return false;
    if (t.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(t.tagName || "");
  }
  function onBossKeydown(e) {
    if (!active || !battling || won || attacking || introAnim) return;
    if (e.defaultPrevented || e.repeat || e.isComposing) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (isTypingTarget(e.target)) return;
    if (document.querySelector('[role="dialog"]:not([hidden]), dialog[open]')) return;
    if (e.target && e.target.closest && e.target.closest("[inert]")) return;
    if (els.sec && els.sec.closest("[inert]")) return;
    const buttons = qsa(".choice", els.opts);
    if (!buttons.length || buttons.some(b => b.disabled)) return;
    const code = String(e.code || "");
    const key = String(e.key || "").toLowerCase();
    let idx = -1;
    if (code === "KeyA" || key === "a") idx = 0;
    else if (code === "KeyB" || key === "b") idx = 1;
    else if (code === "KeyC" || key === "c") idx = 2;
    if (idx < 0) return;
    const btn = buttons[idx];
    if (!btn || btn.disabled) return;
    e.preventDefault();
    btn.click();
  }
  function bind() {
    els.start.addEventListener("click", startBattle);
    els.skipGame.addEventListener("click", () => winBattle(true));
    els.skipBattle.addEventListener("click", () => winBattle(true));
    els.next.addEventListener("click", () => { if (cfg.onNext) cfg.onNext(); });
    if (els.ko) els.ko.addEventListener("animationend", e => { if (e.target === els.ko) els.ko.classList.remove("show"); });
    /* chạm vào sân để bỏ qua màn đột phá */
    els.stage.addEventListener("click", finishAscension);
    document.addEventListener("keydown", e => {
      if (active && ascending && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); finishAscension(); }
    });
    document.addEventListener("keydown", onBossKeydown);
    if (mq) {
      mqHandler = () => {
        const wasReduced = reduced;
        reduced = mq.matches;
        if (reduced === wasReduced) return;
        if (!active) return;
        sceneDirty = true;
        if (reduced) {
          finishAscension();
          // đang mở băng tuyệt kỹ mà người dùng bật giảm chuyển động: gỡ băng ngay,
          // rút ngắn nốt intro/đòn đang chờ để không khoá đáp án lâu
          hideUltBanner(); clearKoFx();
          resetVisualFx();
          if (hitFreeze) { shiftFxTime(hitFreeze.until - hitFreeze.t0); hitFreeze = null; }
          playerImpact = null;
          bossShake = 0; bossFlash = 0; playerShake = 0; playerFlash = 0; bossHitAt = 0;
          stopLoop();
          if (introAnim) {
            cancelTimer(talkTimerId); talkTimerId = null;
            if (els.speech.classList.contains("show")) els.speechText.textContent = "“" + BOSSES[stage].special.line + "”";
            cancelTimer(introTimerId); introTimerId = 0;
            if (introAnim.finish) introTimerId = later(introAnim.finish, 80);
          } else if (attackAnim && attackAnim.hit) {
            cancelTimer(attackHitTimerId); attackHitTimerId = 0;
            const hit = attackAnim.hit;
            attackHitTimerId = later(hit, 60);
          }
          drawStill();
        } else {
          startLoop();
        }
        syncArenaLayout();
      };
      if (mq.addEventListener) mq.addEventListener("change", mqHandler);
      else if (mq.addListener) mq.addListener(mqHandler);
    }
    resizeHandler = () => {
      if (!active) return;
      if (koFx) koFx = null; // toạ độ hiệu ứng lấy lúc hạ gục có thể lệch sau khi đổi khung
      playerImpact = null;   // tương tự: imp.x/y là toạ độ cũ, không khớp groundY mới
      if (fitBattle()) computeScene();
      sceneDirty = false;
      syncArenaLayout();
      drawStill();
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
      hudLeft: qs(".hud-left"), hudRight: qs(".hud-right"),
      segs: qsa(".segbar i"), speech: qs("#bossSpeech"), speechText: qs("#bossSpeechText"),
      status: qs("#battleStatus"), arenaLive: qs("#arenaLive"),
      ult: qs("#bossUlt"), ultKicker: qs("#ultKicker"), ultName: qs("#ultName"),
      ko: qs("#bossKo"), koKicker: qs("#koKicker"), koName: qs("#koName"),
      enrage: qs("#bossEnrage"), enrageKicker: qs("#enrageKicker"), enrageName: qs("#enrageName"),
      realmCard: qs("#realmCard"), realmKicker: qs("#realmKicker"), realmTitle: qs("#realmTitle"), realmSub: qs("#realmSub"),
      ascendCard: qs("#ascendCard"), ascendKicker: qs("#ascendKicker"), ascendTitle: qs("#ascendTitle"), ascendSub: qs("#ascendSub")
    };
    if (els.q) els.q.tabIndex = -1;
    if (!els.sec || !els.canvas) return;
    ctx = els.canvas.getContext("2d");
    if (!ctx || !window.BossMoves) return;
    moves = window.BossMoves.create({
      ctx, scene: () => scene, reduced: () => reduced,
      clamp, easeOut3, heroFlash, drawStar4, windupMs: PLAYER_WINDUP_MS
    });
    if (window.BossAscend) ascend = window.BossAscend.create({ ctx, clamp, reduced: () => reduced, hero: () => heroImgs });
    playerImg = new Image();
    playerImg.onload = drawStill;
    playerImg.onerror = () => { console.warn("Không tải được assets/player-graduate.svg, dùng hình dự phòng."); };
    const v = cfg.version ? "?v=" + encodeURIComponent(cfg.version) : "";
    playerImg.src = typeof cfg.asset === "function"
      ? cfg.asset("assets/player-graduate.svg")
      : "assets/player-graduate.svg" + v;
    heroImgs = {};
    for (const part of ["hairback", "body", "armhand", "armwave", "head", "tassel", "armright"]) {
      const im = heroImgs[part] = new Image();
      const path = "assets/hero/" + part + ".svg";
      im.onload = drawStill;
      const heroSrc = typeof cfg.asset === "function" ? cfg.asset(path) : path + v;
      im.src = heroSrc + (heroSrc.includes("?") ? "&" : "?") + "h=20270102i";
    }
    loadArenaImg("macbook", "assets/arena/macbook-pro.png", cfg);
    loadArenaImg("apple", "assets/arena/apple-logo.svg", cfg);
    loadArenaImg("siri", "assets/arena/siri.svg", cfg);
    loadArenaImg("wolf", "assets/arena/wolf-icon.svg", cfg);
    bind();
    resetBattleState();
    applyView();
  }

  function enter() {
    if (!els) return;
    active = true;
    if (!battling && !won && !retry) {
      resetBattleState();
      applyView();
    } else {
      applyView();
    }
    lastDraw = 0;
    syncArenaLayout();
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
      introAnim = null;
      finishAscension();
      els.sec.classList.remove("introing");
      resetVisualFx();
    }
  }

  window.BossGame = { init, enter, leave };
})();
