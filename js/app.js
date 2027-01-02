/* ============================================================
   THIỆP MỜI TỐT NGHIỆP — app.js
   Điều phối 7 bước, hiệu ứng, RSVP (RsvpCore) và game (BossGame).
   Không dùng innerHTML với dữ liệu người dùng; không inline script.
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const Rsvp = window.RsvpCore;
  const Sfx = window.Sfx || {
    warm() {}, setEnabled() {}, isEnabled() { return false; },
    tone() {}, noise() {}, stamp() {}, scan() {}, fanfare() {}
  };
  const BossGame = window.BossGame;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad2 = n => String(n).padStart(2, "0");
  const SV = String(CFG.version || "20261238"); // phiên bản tài nguyên (cache-busting)
  const asset = p => p + "?v=" + SV;
  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/; // khớp backend/Code.gs

  /* ---------- phần tử chung ---------- */
  const story = $("#story");
  if (!story) return;
  const screens = $$(".screen", story);
  const bars = $$("#progress .bar", story);
  const backBtn = $("#backBtn"), soundBtn = $("#soundBtn");
  const wipe = $("#wipe"), wipeTxt = $("#wipeTxt");
  const ambC = $("#ambient");

  const SLUGS = ["mo-ho-so", "ho-so", "vali", "ky-niem", "dau-truong", "dang-ky", "le"];
  const WIPE_LABELS = ["MỞ HỒ SƠ", "MỞ HỒ SƠ", "VALI KỶ NIỆM", "MÁY THỜI GIAN", "BOSS CUỐI", "ĐĂNG KÝ DANH DỰ", "CỔNG LỄ MỞ"];

  /* ---------- giảm chuyển động ---------- */
  const reducedMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  let REDUCED = !!(reducedMQ && reducedMQ.matches);
  let FLY_DAYS = 1460;

  /* ---------- trạng thái điều hướng ---------- */
  let currentStep = -1, maxStep = 0, quickReturn = null;
  let wipeBusy = false, pendingHash = null;
  function wipeLater(fn, ms) {
    return setTimeout(fn, ms);
  }

  /* ============================================================
     FIT MÀN HÌNH THẺ VÀO 1 KHUNG (không cuộn dọc)
     Đo chiều cao thật của .screen-fit, nếu vượt khung thì thu nhỏ
     bằng transform:scale() để vừa khít mọi kích thước thiết bị.
     ============================================================ */
  const fitWraps = new Map();
  screens.forEach(sec => {
    const wrap = Array.from(sec.children).find(c => c.classList.contains("screen-fit"));
    if (wrap) fitWraps.set(sec, wrap);
  });
  function fitScreen(sec) {
    const wrap = sec && fitWraps.get(sec);
    if (!wrap || !sec.classList.contains("active")) return;
    if (sec.clientHeight < 2 || sec.clientWidth < 2) return;
    const cs = getComputedStyle(sec);
    const avail = sec.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    if (avail <= 0) return;
    const natural = wrap.offsetHeight;
    if (natural <= 0) return;
    const s = Math.min(1, avail / natural);
    wrap.style.setProperty("--fit", String(Math.floor(s * 10000) / 10000));
    sec.classList.add("fit-on");
  }
  function fitActiveScreen() {
    if (currentStep >= 0 && screens[currentStep]) fitScreen(screens[currentStep]);
  }

  /* ============================================================
     CẤU HÌNH → DOM
     ============================================================ */
  function applyConfig() {
    $$("[data-c]").forEach(el => {
      const k = el.getAttribute("data-c");
      if (k && Object.prototype.hasOwnProperty.call(CFG, k) && CFG[k] != null && typeof CFG[k] !== "object") {
        el.textContent = String(CFG[k]);
      }
    });
    const gn = $("#glitchName");
    if (gn) {
      if (CFG.name) gn.textContent = String(CFG.name);
      gn.setAttribute("data-text", gn.textContent || "");
    }
    const mrz = $("#mrzLine");
    if (mrz && Array.isArray(CFG.mrzLines) && CFG.mrzLines.length) {
      mrz.textContent = "";
      CFG.mrzLines.forEach((line, i) => {
        if (i) mrz.appendChild(document.createElement("br"));
        mrz.appendChild(document.createTextNode(String(line)));
      });
    }
    const mapLink = $("#mapLink");
    if (mapLink) {
      const customMap = String(CFG.mapsUrl || "").trim();
      mapLink.href = /^https:\/\//i.test(customMap)
        ? customMap
        : "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(String(CFG.mapsQuery || CFG.venueName || "HUTECH Khu E"));
      mapLink.target = "_blank";
      mapLink.rel = "noopener noreferrer";
    }
    const calLink = $("#calendarLink");
    if (calLink) {
      const calUrl = buildCalendarUrl();
      if (calUrl) {
        calLink.href = calUrl;
        calLink.hidden = false;
      } else {
        calLink.hidden = true;
        calLink.removeAttribute("href");
      }
    }
    const phoneRaw = String(CFG.contactPhone || "").replace(/[^\d+]/g, "");
    const phoneDigits = phoneRaw.replace(/\D+/g, "");
    const telLink = $("#contactTel");
    if (telLink) {
      if (phoneRaw) telLink.href = "tel:" + phoneRaw;
      else telLink.hidden = true;
    }
    const zaloLink = $("#contactZalo");
    if (zaloLink) {
      if (phoneDigits) zaloLink.href = "https://zalo.me/" + phoneDigits;
      else zaloLink.hidden = true;
    }
    const dressCard = $("#dressCard");
    if (dressCard && Object.prototype.hasOwnProperty.call(CFG, "dressCode") && !String(CFG.dressCode || "").trim()) {
      dressCard.hidden = true;
    }
    if (typeof CFG.days === "number" && isFinite(CFG.days) && CFG.days > 0) {
      FLY_DAYS = Math.round(CFG.days);
    }
  }
  function buildCalendarUrl() {
    const startMs = new Date(String(CFG.ceremonyISO || "")).getTime();
    if (!isFinite(startMs)) return "";
    const rawDur = Number(CFG.eventDurationMinutes);
    const dur = isFinite(rawDur) && rawDur > 0 ? Math.round(rawDur) : 120;
    const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const title = String(CFG.eventTitle || ("Lễ tốt nghiệp của " + (CFG.name || "Lê Hoàng"))).trim();
    const invite = String(CFG.inviteUrl || "").trim();
    const arrival = String(CFG.arrivalLabel || "").trim();
    const details = title + (arrival ? ". " + arrival : "") + (invite ? ". Thiệp mời: " + invite : "");
    const location = [CFG.venueName, CFG.venueAddress].filter(Boolean).join(", ");
    const params = new URLSearchParams();
    params.set("action", "TEMPLATE");
    params.set("text", title);
    params.set("dates", stamp(startMs) + "/" + stamp(startMs + dur * 60000));
    params.set("details", details);
    if (location) params.set("location", location);
    return "https://calendar.google.com/calendar/render?" + params.toString();
  }

  /* ============================================================
     BỤI VÀNG (ambient)
     ============================================================ */
  const ambX = ambC ? ambC.getContext("2d") : null;
  let ambParts = [], ambW = 1, ambH = 1, ambDpr = 1, ambRAF = 0, ambRunning = false;

  function sizeAmbient() {
    if (!ambC || !ambX) return;
    const r = story.getBoundingClientRect();
    ambDpr = Math.min(window.devicePixelRatio || 1, 2);
    ambW = Math.max(1, Math.round(r.width));
    ambH = Math.max(1, Math.round(r.height));
    ambC.width = Math.max(1, Math.round(ambW * ambDpr));
    ambC.height = Math.max(1, Math.round(ambH * ambDpr));
    ambX.setTransform(ambDpr, 0, 0, ambDpr, 0, 0);
    const count = clamp(Math.round(ambW * ambH / 15000), 24, 64);
    ambParts = Array.from({ length: count }, () => ({
      x: Math.random() * ambW, y: Math.random() * ambH,
      r: 0.8 + Math.random() * 2, s: 0.18 + Math.random() * 0.4,
      ph: Math.random() * 6.283, a: 0.25 + Math.random() * 0.55
    }));
    if (REDUCED) ambX.clearRect(0, 0, ambW, ambH);
  }
  function ambTick(ts) {
    ambRAF = 0;
    if (!ambX) return;
    if (REDUCED || document.hidden) {
      ambRunning = false;
      ambX.clearRect(0, 0, ambW, ambH);
      return;
    }
    ambRunning = true;
    ambX.clearRect(0, 0, ambW, ambH);
    ambX.fillStyle = "#c9a227";
    for (const p of ambParts) {
      p.y -= p.s;
      p.x += Math.sin(ts / 900 + p.ph) * 0.3;
      if (p.y < -4) { p.y = ambH + 4; p.x = Math.random() * ambW; }
      const tw = 0.55 + 0.45 * Math.sin(ts / 480 + p.ph * 3);
      ambX.globalAlpha = Math.max(p.a * tw, 0.04);
      ambX.beginPath();
      ambX.arc(p.x, p.y, p.r, 0, 6.283);
      ambX.fill();
    }
    ambX.globalAlpha = 1;
    ambRAF = requestAnimationFrame(ambTick);
  }
  function startAmbient() {
    if (!ambX || REDUCED || ambRunning || document.hidden) return;
    if (currentStep === 3 || currentStep === 4) return; // S4/S5 full-bleed có hiệu ứng riêng
    ambRunning = true;
    ambRAF = requestAnimationFrame(ambTick);
  }
  function stopAmbient() {
    if (ambRAF) cancelAnimationFrame(ambRAF);
    ambRAF = 0;
    ambRunning = false;
    if (ambX) ambX.clearRect(0, 0, ambW, ambH);
  }

  /* ============================================================
     ÂM THANH
     ============================================================ */
  function applySoundUI() {
    const on = Sfx.isEnabled();
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.textContent = on ? "ÂM: BẬT" : "ÂM: TẮT";
  }
  soundBtn.addEventListener("click", () => {
    const on = !Sfx.isEnabled();
    Sfx.setEnabled(on);
    applySoundUI();
    if (on) { Sfx.warm(); Sfx.scan(); }
    else {
      const vp = $("#voicePlayer");
      if (vp) { try { vp.pause(); vp.currentTime = 0; } catch (err) { /* bỏ qua */ } }
    }
  });
  document.addEventListener("pointerdown", () => Sfx.warm(), { passive: true });
  document.addEventListener("keydown", () => Sfx.warm());

  /* ============================================================
     ĐIỀU HƯỚNG (hash + wipe)
     ============================================================ */
  function stepFromHash() {
    let raw = location.hash.replace(/^#/, "");
    try { raw = decodeURIComponent(raw); } catch (err) { /* giữ nguyên */ }
    const key = raw.trim().toLowerCase().split(/[?&]/)[0];
    const idx = SLUGS.indexOf(key);
    return idx >= 0 ? idx : 0;
  }
  function flushPendingHash() {
    if (pendingHash == null) return;
    const s = pendingHash;
    pendingHash = null;
    if (s !== currentStep) {
      quickReturn = null;
      go(s, { fromHash: true, instant: true });
    }
  }
  function go(n, opts) {
    opts = opts || {};
    n = Number(n);
    if (!isFinite(n)) return;
    n = clamp(Math.round(n), 0, 6);
    if (wipeBusy) return;
    if (n === currentStep) return;
    if (n > currentStep && !REDUCED && !opts.instant) {
      wipeBusy = true;
      wipeTxt.textContent = WIPE_LABELS[n] || "ĐANG MỞ…";
      wipe.classList.add("show");
      wipeLater(() => {
        switchScreen(n, opts);
        wipeLater(() => {
          wipe.classList.remove("show");
          wipeBusy = false;
          flushPendingHash();
        }, 140);
      }, 440);
      return;
    }
    switchScreen(n, opts);
  }
  function switchScreen(n, opts) {
    opts = opts || {};
    const old = currentStep;
    if (old === n && !opts.initial) return;
    if (old >= 0 && old !== n) leaveStep(old);
    currentStep = n;
    if (opts.initial || opts.fromHash || !opts.quick) maxStep = Math.max(maxStep, n);
    if (n === 3 || n === 4) stopAmbient(); else startAmbient();
    closeClip(true);
    screens.forEach((sec, i) => sec.classList.toggle("active", i === n));
    story.dataset.step = String(n);
    story.classList.toggle("wide-full", n === 3 || n === 4 || n === 6);
    const quickBars = quickReturn != null;
    bars.forEach((b, i) => {
      b.classList.toggle("done", i < n);
      b.classList.toggle("now", i === n);
      b.disabled = i > maxStep && i !== n && !(quickBars && (i === quickReturn || i === 6));
      if (i === n) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    backBtn.hidden = n === 0;
    const target = screens[n];
    if (target) target.scrollTop = 0;
    sizeAmbient();
    enterStep(n, opts);
    fitActiveScreen();
    if (!opts.fromHash) {
      const want = "#" + SLUGS[n];
      if (location.hash !== want) {
        try { location.hash = SLUGS[n]; } catch (err) { console.warn("Không cập nhật được hash:", err); }
      }
    }
    // Đặt focus SAU khi đổi hash: trình duyệt có thể tự dời focus về phần tử đích của hash.
    focusStep(n);
  }
  function focusStep(n) {
    let el = null;
    if (n === 3 && s4Done) {
      el = $("#finaleHead");
    } else if (n === 4 && arenaIntro && arenaIntro.hidden) {
      el = $("#bossNext");
      if (el && el.disabled) el = $("#quizOpts .choice:not(:disabled)") || $("#quizQ");
    }
    if (!el) {
      const sec = screens[n];
      if (sec) el = sec.querySelector("h1, h2");
    }
    if (!el) return;
    if (!el.hasAttribute("tabindex") && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      el.setAttribute("tabindex", "-1");
    }
    try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (err2) { /* bỏ qua */ } }
  }
  function enterStep(n, opts) {
    if (n === 0) resetS1();
    else if (n === 1) resetS2();
    else if (n === 2) resetS3();
    else if (n === 3) enterS4();
    else if (n === 4) { if (BossGame && BossGame.enter) BossGame.enter(); }
    else if (n === 5) enterS6();
    else if (n === 6) enterS7();
  }
  function leaveStep(n) {
    if (n === 0) {
      clearTimeout(s1Timer); s1Timer = null;
      cancelAnimationFrame(s1RAF); s1RAF = 0;
      s1HoldStart = null;
    } else if (n === 1) {
      clearTimeout(s2Timer); s2Timer = null;
    } else if (n === 2) {
      s3Gen++;
      cancelAnimationFrame(s3RAF); s3RAF = 0;
      s3Drag = null;
      try { if (s3Handle.hasPointerCapture && s3Handle.releasePointerCapture && s3DragId != null) s3Handle.releasePointerCapture(s3DragId); } catch (err) { /* bỏ qua */ }
      s3DragId = null;
    } else if (n === 3) {
      leaveS4();
    } else if (n === 4) {
      if (BossGame && BossGame.leave) BossGame.leave();
    } else if (n === 6) {
      leaveS7();
    }
  }

  window.addEventListener("hashchange", () => {
    // Đổi hash trên thanh địa chỉ sang #admin (không tải lại trang) vẫn phải mở trang quản trị.
    if (location.hash.replace(/^#\/?/, "").toLowerCase() === "admin") {
      try { location.replace("admin.html"); return; } catch (err) { /* bỏ qua */ }
    }
    const s = stepFromHash();
    if (s === currentStep) return;
    if (wipeBusy) { pendingHash = s; return; }
    quickReturn = null;
    go(s, { fromHash: true, instant: true });
  });
  backBtn.addEventListener("click", () => {
    if (quickReturn != null && currentStep === 6) {
      const t = quickReturn;
      quickReturn = null;
      go(t, { instant: true });
      return;
    }
    // Ở chế độ xem nhanh: S7 → S6 (xác nhận) → "Quay lại" về S7, rồi S7 → S1.
    if (quickReturn != null && currentStep === 5) {
      go(6, { instant: true, quick: true });
      return;
    }
    quickReturn = null;
    if (currentStep > 0) go(currentStep - 1, { instant: true });
  });
  bars.forEach((b, i) => {
    b.addEventListener("click", () => {
      if (b.disabled || i === currentStep || wipeBusy) return;
      quickReturn = null;
      go(i);
    });
  });

  /* ============================================================
     BƯỚC 1 · QUÉT VÂN TAY
     ============================================================ */
  const s1Wrap = $("#fingerWrap"), s1Ring = $("#fingerRing"), s1Btn = $("#fingerBtn");
  const s1Hint = $("#fingerHint"), s1Status = $("#fingerStatus");
  const HOLD_MS = 1200;
  let s1HoldStart = null, s1RAF = 0, s1Timer = null, s1Unlocked = false, s1Finishing = false, s1CurP = 0;

  function setScanP(p) {
    p = clamp(p, 0, 1);
    s1CurP = p;
    if (s1Ring) s1Ring.style.setProperty("--p", p.toFixed(3));
    s1Hint.textContent = "ĐANG QUÉT… " + Math.round(p * 100) + "%";
  }
  function resetS1() {
    clearTimeout(s1Timer); s1Timer = null;
    cancelAnimationFrame(s1RAF); s1RAF = 0;
    s1Unlocked = false; s1Finishing = false; s1HoldStart = null; s1CurP = 0;
    s1Wrap.classList.remove("scanning", "unlocked");
    s1Ring.style.setProperty("--p", "0");
    s1Btn.disabled = false;
    s1Btn.removeAttribute("aria-busy");
    s1Hint.textContent = "CHẠM HOẶC GIỮ ĐỂ QUÉT";
    s1Status.textContent = "";
  }
  function s1HoldBegin(e) {
    if (currentStep !== 0 || s1Unlocked || s1Finishing || s1HoldStart != null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    try { s1Btn.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
    s1HoldStart = performance.now();
    s1Wrap.classList.add("scanning");
    s1Status.textContent = "Đang quét vân tay…";
    s1HoldTick();
  }
  function s1HoldTick() {
    if (s1HoldStart == null) return;
    const p = Math.min((performance.now() - s1HoldStart) / HOLD_MS, 1);
    setScanP(p);
    if (p >= 1) { finishScan(); return; }
    s1RAF = requestAnimationFrame(s1HoldTick);
  }
  function unlockS1() {
    if (s1Unlocked || currentStep !== 0) return;
    s1Unlocked = true; s1Finishing = false;
    cancelAnimationFrame(s1RAF); s1RAF = 0;
    setScanP(1);
    s1Wrap.classList.remove("scanning");
    s1Wrap.classList.add("unlocked");
    s1Hint.textContent = "✓ ĐÃ MỞ KHÓA SINH TRẮC HỌC";
    s1Status.textContent = "Đã mở khóa sinh trắc học. Đang chuyển tới hồ sơ.";
    s1Btn.disabled = true;
    Sfx.scan();
    clearTimeout(s1Timer);
    s1Timer = setTimeout(() => {
      s1Timer = null;
      if (currentStep === 0 && s1Unlocked) go(1);
    }, 650);
  }
  function finishScan() {
    if (currentStep !== 0 || s1Unlocked || s1Finishing) return;
    s1Finishing = true;
    s1HoldStart = null;
    cancelAnimationFrame(s1RAF); s1RAF = 0;
    s1Wrap.classList.add("scanning");
    const p0 = s1CurP;
    if (REDUCED) { setScanP(1); unlockS1(); return; }
    const t0 = performance.now();
    (function anim() {
      if (currentStep !== 0 || !s1Finishing) return;
      const k = Math.min((performance.now() - t0) / 300, 1);
      setScanP(p0 + (1 - p0) * k);
      if (k < 1) s1RAF = requestAnimationFrame(anim);
      else unlockS1();
    })();
  }
  function s1HoldCancel() {
    if (s1HoldStart == null) return;
    if (performance.now() - s1HoldStart > 200) { finishScan(); return; }
    s1HoldStart = null;
    cancelAnimationFrame(s1RAF); s1RAF = 0;
    s1Wrap.classList.remove("scanning");
    s1Ring.style.setProperty("--p", "0");
    s1CurP = 0;
    s1Hint.textContent = "CHẠM HOẶC GIỮ ĐỂ QUÉT";
    s1Status.textContent = "";
  }
  s1Wrap.addEventListener("pointerdown", s1HoldBegin);
  s1Wrap.addEventListener("pointerup", () => { if (currentStep === 0 && !s1Unlocked) finishScan(); });
  s1Wrap.addEventListener("pointercancel", s1HoldCancel);
  s1Btn.addEventListener("click", () => { if (currentStep === 0) finishScan(); });
  $("#quickBtn").addEventListener("click", () => {
    if (wipeBusy) return;
    quickReturn = 0;
    go(6, { quick: true });
  });

  /* ============================================================
     BƯỚC 2 · HỒ SƠ ĐỐI TƯỢNG
     ============================================================ */
  const s2Card = $("#dossierCard"), s2Glitch = $("#glitchName"), s2Stamp = $("#stampVerify"), s2Verify = $("#verifyBtn");
  const s2Bars = $$(".redact", s2Card);
  let s2Timer = null;

  function resetS2() {
    clearTimeout(s2Timer); s2Timer = null;
    s2Bars.forEach(b => {
      b.classList.remove("open");
      b.setAttribute("aria-expanded", "false");
      b.tabIndex = 0;
      b.textContent = "BẤM ĐỂ MỞ";
    });
    s2Glitch.classList.remove("reveal");
    s2Stamp.classList.remove("on");
    s2Card.classList.remove("shake");
    s2Card.style.transition = "";
    s2Card.style.transform = "";
    s2Verify.disabled = false;
    s2Verify.textContent = "Đóng dấu xác thực";
  }
  function openBar(b) {
    if (b.classList.contains("open")) return;
    b.classList.add("open");
    b.setAttribute("aria-expanded", "true");
    b.tabIndex = -1;
    b.textContent = "ĐÃ MỞ";
    s2Glitch.classList.remove("reveal");
    void s2Glitch.offsetWidth;
    s2Glitch.classList.add("reveal");
  }
  s2Bars.forEach(b => b.addEventListener("click", () => openBar(b)));
  let s2TiltRaf = 0, s2TiltEv = null;
  s2Card.addEventListener("pointermove", e => {
    if (REDUCED || currentStep !== 1 || e.pointerType === "touch" || s2Verify.disabled) return;
    s2TiltEv = e;
    if (s2TiltRaf) return;
    s2TiltRaf = requestAnimationFrame(() => {
      s2TiltRaf = 0;
      const ev = s2TiltEv;
      if (!ev || REDUCED || currentStep !== 1 || s2Verify.disabled) return;
      const r = s2Card.getBoundingClientRect();
      const px = (ev.clientX - r.left) / r.width - 0.5;
      const py = (ev.clientY - r.top) / r.height - 0.5;
      s2Card.style.transition = "transform .12s ease-out";
      s2Card.style.transform = "perspective(900px) rotateX(" + (-py * 9).toFixed(2) + "deg) rotateY(" + (px * 11).toFixed(2) + "deg)";
    });
  });
  s2Card.addEventListener("pointerleave", () => {
    if (REDUCED) return;
    s2Card.style.transition = "transform .45s ease-out";
    s2Card.style.transform = "";
  });
  s2Verify.addEventListener("click", () => {
    if (s2Verify.disabled || currentStep !== 1) return;
    s2Bars.forEach(b => openBar(b));
    Sfx.stamp();
    s2Stamp.classList.remove("on");
    void s2Stamp.offsetWidth;
    s2Stamp.classList.add("on");
    s2Card.classList.remove("shake");
    void s2Card.offsetWidth;
    s2Card.classList.add("shake");
    s2Verify.disabled = true;
    s2Verify.textContent = "✓ Đã xác thực, chuyển hồ sơ…";
    s2Card.style.transform = "";
    fitActiveScreen();
    clearTimeout(s2Timer);
    s2Timer = setTimeout(() => {
      s2Timer = null;
      if (currentStep === 1) go(2);
    }, 800);
  });

  /* ============================================================
     BƯỚC 3 · VALI KỶ NIỆM
     ============================================================ */
  const s3Zone = $("#caseZone"), s3Case = $("#suitcase"), s3Handle = $("#zipHandle");
  const s3Stamp = $("#stampBich"), s3Hint = $("#caseHint"), s3Next = $("#caseNext");
  let s3CaseDone = false, s3Drag = null, s3DragMoved = false, s3DragId = null, s3Gen = 0, s3RAF = 0;
  const S3_HANDLE_MIN = 8, S3_HANDLE_MAX = 204, S3_TRAVEL = 210;

  function s3SetOpen(p) {
    p = clamp(p, 0, 1);
    s3Zone.style.setProperty("--open", p.toFixed(3));
    s3Handle.style.left = (S3_HANDLE_MIN + p * (S3_HANDLE_MAX - S3_HANDLE_MIN)).toFixed(1) + "px";
    if (s3CaseDone) return;
    if (p >= 0.95) { s3OpenCase(); return; }
    const hint = p > 0.25 ? "Kéo tiếp… vali sắp mở!" : "Kéo cần kéo sang phải…";
    if (s3Hint.textContent !== hint) s3Hint.textContent = hint;
  }
  function resetS3() {
    s3Gen++;
    cancelAnimationFrame(s3RAF); s3RAF = 0;
    s3CaseDone = false; s3Drag = null; s3DragMoved = false; s3DragId = null;
    s3Zone.style.setProperty("--open", "0");
    s3Handle.style.left = "";
    s3Case.classList.remove("opened");
    s3Stamp.classList.remove("on");
    s3Next.disabled = true;
    s3Hint.textContent = "Kéo cần kéo sang phải…";
  }
  function s3OpenCase() {
    if (s3CaseDone) return;
    s3CaseDone = true;
    s3Gen++;
    cancelAnimationFrame(s3RAF); s3RAF = 0;
    s3Zone.style.setProperty("--open", "1");
    s3Handle.style.left = S3_HANDLE_MAX + "px";
    s3Case.classList.add("opened");
    s3Stamp.classList.remove("on");
    void s3Stamp.offsetWidth;
    s3Stamp.classList.add("on");
    s3Hint.textContent = "BỊCH! Kỷ niệm bay ra đầy vali!";
    s3Next.disabled = false;
    Sfx.stamp();
  }
  function s3AutoOpen() {
    if (s3CaseDone || currentStep !== 2) return;
    const from = parseFloat(s3Zone.style.getPropertyValue("--open")) || 0;
    if (REDUCED) { s3SetOpen(1); return; }
    const token = ++s3Gen;
    const t0 = performance.now();
    (function anim() {
      if (token !== s3Gen || currentStep !== 2 || s3CaseDone) return;
      const k = Math.min((performance.now() - t0) / 700, 1);
      s3SetOpen(from + (1 - from) * k);
      if (k < 1 && !s3CaseDone) s3RAF = requestAnimationFrame(anim);
      else if (!s3CaseDone) s3OpenCase();
    })();
  }
  s3Handle.addEventListener("pointerdown", e => {
    if (s3CaseDone || currentStep !== 2) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    s3Drag = { x: e.clientX, p: parseFloat(s3Zone.style.getPropertyValue("--open")) || 0 };
    s3DragMoved = false;
    s3DragId = e.pointerId;
    try { s3Handle.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
  });
  s3Handle.addEventListener("pointermove", e => {
    if (!s3Drag) return;
    const dx = e.clientX - s3Drag.x;
    if (Math.abs(dx) > 12) s3DragMoved = true;
    const fit = parseFloat(getComputedStyle(s3Zone.parentElement).getPropertyValue("--fit")) || 1;
    s3SetOpen(s3Drag.p + dx / (S3_TRAVEL * fit));
  });
  function s3DragEnd() { s3Drag = null; s3DragId = null; }
  s3Handle.addEventListener("pointerup", s3DragEnd);
  s3Handle.addEventListener("pointercancel", s3DragEnd);
  s3Handle.addEventListener("click", e => {
    const afterDrag = s3DragMoved;
    s3DragMoved = false;
    if (afterDrag && e.detail !== 0) return;
    if (!s3CaseDone) s3AutoOpen();
  });
  s3Next.addEventListener("click", () => { if (!s3Next.disabled) go(3); });

  /* ============================================================
     BƯỚC 4 · TUA MÁY THỜI GIAN (video ảnh bay + 15 clip nổi)
     ============================================================ */
  const s4Sec = $("#ky-niem"), flyVideo = $("#flyVideo");
  const tlNum = $("#tlNum"), tlBar = $("#tlBar"), tlBarFill = $("#tlBarFill");
  const tlPlay = $("#tlPlay"), flyOverlay = $("#flyOverlay"), tlSkip = $("#tlSkip");
  const finaleClips = $("#finaleClips"), finaleHead = $("#finaleHead"), flyStatus = $("#flyStatus");

  let s4Done = false;
  let s4FlyClipsStarted = false, s4FinaleStarted = false;
  let s4Watchdog = 0, s4PlayToken = 0, s4LastProgressTime = -1, s4LastProgressAt = 0, s4Stalled = false;
  const S4_WATCHDOG_MS = 9000;
  const FLY_POSTER_WIDE = asset("assets/bay-poster-wide.jpg");
  const FLY_POSTER_TALL = asset("assets/bay-poster.jpg");

  function syncFlyPoster() {
    const want = window.innerWidth >= window.innerHeight ? FLY_POSTER_WIDE : FLY_POSTER_TALL;
    if (flyVideo.getAttribute("poster") !== want) flyVideo.setAttribute("poster", want);
  }
  // 15 ảnh poster clip chỉ được tải khi vào S4, không giành băng thông lúc mở thiệp.
  function hydrateS4Posters() {
    $$(".fly-clip video, .fin-card video", s4Sec).forEach(v => {
      if (!v.getAttribute("poster")) {
        const p = v.getAttribute("data-poster");
        if (p) v.setAttribute("poster", p);
      }
    });
  }
  function tryPlayVideo(v) {
    if (!v) return;
    try {
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (err) { /* bỏ qua */ }
  }
  function showFinale(show) {
    s4Sec.classList.toggle("finale-on", show);
    finaleClips.classList.toggle("show", show);
    if (show) {
      finaleClips.removeAttribute("inert");
      finaleClips.removeAttribute("aria-hidden");
    } else {
      finaleClips.setAttribute("inert", "");
      finaleClips.setAttribute("aria-hidden", "true");
    }
    // Hai khung clip góc dưới bị ẩn khi hiện 9 clip cuối — bỏ khỏi thứ tự Tab và cây trợ năng.
    $$(".fc-bl, .fc-br", s4Sec).forEach(b => {
      if (show) {
        b.setAttribute("inert", "");
        b.setAttribute("aria-hidden", "true");
      } else {
        b.removeAttribute("inert");
        b.removeAttribute("aria-hidden");
      }
    });
    const cnt = $("#tlCount", flyOverlay);
    if (cnt) {
      if (show) cnt.setAttribute("aria-hidden", "true");
      else cnt.removeAttribute("aria-hidden");
    }
  }
  function markS4Progress() {
    const t = flyVideo.currentTime || 0;
    if (Math.abs(t - s4LastProgressTime) > 0.04) {
      s4LastProgressTime = t;
      s4LastProgressAt = performance.now();
    }
  }
  function clearS4Watchdog() {
    if (s4Watchdog) { clearInterval(s4Watchdog); s4Watchdog = 0; }
  }
  function armS4Watchdog() {
    if (s4Watchdog) return;
    s4Watchdog = setInterval(() => {
      if (currentStep !== 3 || s4Done || flyVideo.ended) { clearS4Watchdog(); return; }
      if (performance.now() - s4LastProgressAt >= S4_WATCHDOG_MS) {
        clearS4Watchdog();
        handleS4Stall();
      }
    }, 1000);
  }
  function setFlyPausedUI(stalled) {
    flyOverlay.classList.remove("playing");
    const t = flyVideo.currentTime || 0;
    tlPlay.disabled = false;
    tlPlay.textContent = stalled
      ? "▶ Thử thả ảnh bay lại"
      : (t > 0.2 ? "▶ Bay tiếp (9 giây)" : "▶ Thả toàn bộ ảnh bay (9 giây)");
    if (tlSkip) tlSkip.hidden = false;
  }
  function handleS4Stall() {
    if (currentStep !== 3 || s4Done) return;
    clearS4Watchdog();
    clearFlyClipTimer();
    s4PlayToken++;
    s4Stalled = true;
    try { flyVideo.pause(); } catch (err) { /* bỏ qua */ }
    setFlyPausedUI(true);
    flyStatus.textContent = "Video ảnh bay tải lâu quá. Bạn có thể bấm thử lại hoặc bỏ qua để xem 15 clip.";
  }
  function needsFlyReload() {
    return flyVideo.networkState === 0 || flyVideo.networkState === 3 || !!flyVideo.error;
  }
  function playFlyClips() {
    if (REDUCED) return; // giảm chuyển động: không tự phát clip, chỉ hiện poster tĩnh
    s4FlyClipsStarted = true;
    $$(".fly-clip video", s4Sec).forEach(v => { if (v.paused) tryPlayVideo(v); });
  }
  let flyClipTimer = 0;
  function clearFlyClipTimer() {
    if (flyClipTimer) { clearTimeout(flyClipTimer); flyClipTimer = 0; }
  }
  // Video ảnh bay được ưu tiên băng thông; 6 clip nổi (bản xem trước nhẹ) bắt đầu sau 1 nhịp ngắn.
  // Chỉ tự phát một lần đầu; khi quay lại S4 không phát lại toàn bộ clip.
  function startFlyClipsOnce(delay) {
    if (REDUCED || s4FlyClipsStarted) return;
    clearFlyClipTimer();
    if (delay <= 0) { playFlyClips(); return; }
    flyClipTimer = setTimeout(() => {
      flyClipTimer = 0;
      if (currentStep === 3 && !s4Done && !REDUCED) playFlyClips();
    }, delay);
  }
  function pauseS4Clips() {
    $$(".fly-clip video, .fin-card video", s4Sec).forEach(v => {
      try { v.pause(); } catch (err) { /* bỏ qua */ }
    });
  }
  function attemptFlyPlay() {
    if (s4Done || currentStep !== 3) return;
    syncFlyPoster();
    const needsReload = needsFlyReload();
    try { if (needsReload) flyVideo.load(); } catch (err) { /* bỏ qua */ }
    s4Stalled = false;
    s4PlayToken++;
    const token = s4PlayToken;
    clearS4Watchdog();
    s4LastProgressTime = -1;
    markS4Progress();
    armS4Watchdog();
    if (tlSkip) tlSkip.hidden = false;
    tlPlay.disabled = true;
    tlPlay.textContent = "Ảnh đang bay chậm…";
    flyStatus.textContent = "Đang phát video 4 năm đại học.";
    let p;
    try { p = flyVideo.play(); } catch (err) { p = null; }
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (token !== s4PlayToken || currentStep !== 3 || s4Done) return;
        markS4Progress();
        armS4Watchdog();
      }).catch(() => {
        if (token !== s4PlayToken || currentStep !== 3 || s4Done) return;
        clearS4Watchdog();
        setFlyPausedUI(true);
        flyStatus.textContent = "Không tự phát được video ảnh bay. Bấm nút để thả ảnh bay hoặc bỏ qua để xem 15 clip.";
      });
    } else if (!p && flyVideo.paused) {
      clearS4Watchdog();
      setFlyPausedUI(true);
      flyStatus.textContent = "Không phát được video ảnh bay. Thử lại hoặc bỏ qua để xem 15 clip.";
    }
  }
  function finishFly(skipped) {
    if (s4Done) return;
    s4Done = true;
    clearFlyClipTimer();
    clearS4Watchdog();
    s4PlayToken++;
    flyOverlay.classList.remove("playing");
    try { flyVideo.pause(); } catch (err) { /* bỏ qua */ }
    pauseS4Clips();
    showFinale(true);
    const firstFinale = !s4FinaleStarted;
    s4FinaleStarted = true;
    if (!REDUCED && firstFinale) {
      $$(".fin-card video", finaleClips).forEach(v => { if (v.paused) tryPlayVideo(v); });
    }
    tlNum.textContent = FLY_DAYS.toLocaleString("vi-VN");
    tlBarFill.style.width = "100%";
    tlBar.setAttribute("aria-valuenow", "100");
    tlPlay.disabled = false;
    tlPlay.textContent = "✓ Xem xong 4 năm, vào đấu trường →";
    if (tlSkip) tlSkip.hidden = true;
    flyStatus.textContent = skipped
      ? "Đã bỏ qua video ảnh bay. 15 clip kỷ niệm đã sẵn sàng."
      : "Đã phát xong video 4 năm đại học. 15 clip kỷ niệm đã sẵn sàng.";
    if (currentStep === 3 && !clipOpen) {
      try { finaleHead.focus({ preventScroll: true }); } catch (err) { /* bỏ qua */ }
    }
    Sfx.scan();
  }
  function enterS4() {
    syncFlyPoster();
    hydrateS4Posters();
    if (s4Done) {
      clearFlyClipTimer();
      clearS4Watchdog();
      s4PlayToken++;
      showFinale(true);
      flyOverlay.classList.remove("playing");
      try { flyVideo.pause(); } catch (err) { /* bỏ qua */ }
      tlPlay.disabled = false;
      tlPlay.textContent = "✓ Xem xong 4 năm, vào đấu trường →";
      if (tlSkip) tlSkip.hidden = true;
      // Quay lại S4 sau khi đã xong: giữ nguyên 15 clip, không tự phát lại.
      return;
    }
    if (REDUCED) {
      // Giảm chuyển động: dừng ở poster tĩnh, không tự tải/phát video ảnh bay hay clip.
      clearFlyClipTimer();
      clearS4Watchdog();
      s4PlayToken++;
      flyOverlay.classList.remove("playing");
      const t = flyVideo.currentTime || 0;
      tlPlay.disabled = false;
      tlPlay.textContent = t > 0.2 ? "▶ Bay tiếp (9 giây)" : "▶ Thả toàn bộ ảnh bay (9 giây)";
      if (tlSkip) tlSkip.hidden = false;
      flyStatus.textContent = "Chế độ giảm chuyển động: video ảnh bay không tự phát. Bấm nút để phát khi bạn muốn.";
      return;
    }
    if (flyVideo.ended) { try { flyVideo.currentTime = 0; } catch (err) { /* bỏ qua */ } }
    const firstLoad = needsFlyReload();
    if (!s4FlyClipsStarted) startFlyClipsOnce(firstLoad ? 1200 : 0);
    attemptFlyPlay();
  }
  function leaveS4() {
    clearFlyClipTimer();
    clearS4Watchdog();
    s4PlayToken++;
    s4Stalled = false;
    if (!flyVideo.paused) { try { flyVideo.pause(); } catch (err) { /* bỏ qua */ } }
    pauseS4Clips();
    if (s4Done) {
      flyOverlay.classList.remove("playing");
      if (tlSkip) tlSkip.hidden = true;
      return;
    }
    if (!flyVideo.ended) {
      const t = flyVideo.currentTime || 0;
      flyOverlay.classList.remove("playing");
      tlPlay.disabled = false;
      tlPlay.textContent = t > 0.2 ? "▶ Bay tiếp (9 giây)" : "▶ Thả toàn bộ ảnh bay (9 giây)";
      if (tlSkip) tlSkip.hidden = false;
    }
  }
  flyVideo.addEventListener("timeupdate", () => {
    if (s4Done) return;
    markS4Progress();
    const dur = flyVideo.duration;
    if (!isFinite(dur) || dur <= 0) return;
    const p = Math.min(flyVideo.currentTime / dur, 1);
    tlNum.textContent = Math.floor(FLY_DAYS * p).toLocaleString("vi-VN");
    tlBarFill.style.width = (p * 100) + "%";
    tlBar.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    if (flyVideo.currentTime >= dur - 0.35) finishFly(false);
  });
  flyVideo.addEventListener("playing", () => {
    if (s4Done) return;
    markS4Progress();
    showFinale(false);
    if (document.activeElement === tlPlay && tlSkip) tlSkip.focus({ preventScroll: true });
    flyOverlay.classList.add("playing");
    tlPlay.disabled = true;
    tlPlay.textContent = "Ảnh đang bay chậm…";
    if (tlSkip) tlSkip.hidden = false;
    flyStatus.textContent = "Đang phát video 4 năm đại học.";
    armS4Watchdog();
  });
  flyVideo.addEventListener("pause", () => {
    flyOverlay.classList.remove("playing");
    if (s4Done || flyVideo.ended) return;
    clearS4Watchdog();
    setFlyPausedUI(s4Stalled);
  });
  flyVideo.addEventListener("ended", () => finishFly(false));
  // Lỗi của <source> không nổi bọt lên <video>: bắt ở pha capture và chỉ báo lỗi khi
  // không còn nguồn dự phòng nào (networkState = NETWORK_NO_SOURCE = 3).
  flyVideo.addEventListener("error", e => {
    if (e.target !== flyVideo && flyVideo.networkState !== 3) return;
    clearS4Watchdog();
    s4PlayToken++;
    flyOverlay.classList.remove("playing");
    if (s4Done) return;
    tlPlay.disabled = false;
    tlPlay.textContent = "▶ Thử thả ảnh bay lại";
    if (tlSkip) tlSkip.hidden = false;
    flyStatus.textContent = "Không tải được video ảnh bay. Thử lại hoặc bấm “Bỏ qua video” để xem 15 clip.";
  }, true);
  tlPlay.addEventListener("click", () => {
    if (s4Done) { go(4); return; }
    if (currentStep !== 3) return;
    s4Stalled = false;
    if (flyVideo.ended) { try { flyVideo.currentTime = 0; } catch (err) { /* bỏ qua */ } }
    syncFlyPoster();
    const needsReload = needsFlyReload();
    if (!REDUCED) {
      if (!s4FlyClipsStarted) startFlyClipsOnce(needsReload ? 1200 : 0);
      else playFlyClips(); // người dùng chủ động phát lại thì tiếp tục clip đang dừng
    }
    attemptFlyPlay();
  });
  if (tlSkip) {
    tlSkip.addEventListener("click", () => {
      if (currentStep !== 3 || s4Done) return;
      finishFly(true);
    });
  }
  window.addEventListener("resize", syncFlyPoster);
  syncFlyPoster();


  /* ---------- modal xem clip (chỉ tải video khi mở) ---------- */
  const clipModal = $("#clipModal"), cmVideo = $("#cmVideo"), cmTitle = $("#cmTitle");
  const cmClose = $("#cmClose"), cmBackdrop = $("#cmBackdrop");
  let clipOpen = false, clipOpener = null;

  function focusables(root) {
    return $$('button:not([disabled]), a[href], video[controls], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(el => !el.hidden && el.offsetParent !== null);
  }
  function openClip(btn) {
    if (!btn) return;
    const src = btn.getAttribute("data-full");
    if (!src) return;
    const preview = btn.querySelector("video");
    const poster = btn.getAttribute("data-poster") ||
      (preview && (preview.getAttribute("poster") || preview.getAttribute("data-poster"))) || "";
    const title = btn.getAttribute("data-title") || "Clip kỷ niệm";
    clipOpener = btn;
    clipOpen = true;
    cmTitle.textContent = title;
    cmVideo.setAttribute("poster", poster);
    cmVideo.setAttribute("src", src);
    clipModal.hidden = false;
    try { story.inert = true; } catch (err) { /* bỏ qua */ }
    try { cmClose.focus({ preventScroll: true }); } catch (err) { cmClose.focus(); }
    if (!REDUCED) {
      try {
        const p = cmVideo.play();
        if (p && typeof p.catch === "function") p.catch(() => { /* người dùng có thể tự bấm phát */ });
      } catch (err) { /* bỏ qua */ }
    }
  }
  function closeClip(silent) {
    if (!clipOpen) {
      if (clipModal && !clipModal.hidden) { clipModal.hidden = true; try { story.inert = false; } catch (err) { /* bỏ qua */ } }
      return;
    }
    clipOpen = false;
    try { cmVideo.pause(); } catch (err) { /* bỏ qua */ }
    cmVideo.removeAttribute("src");
    cmVideo.removeAttribute("poster");
    try { cmVideo.load(); } catch (err) { /* bỏ qua */ }
    clipModal.hidden = true;
    try { story.inert = false; } catch (err) { /* bỏ qua */ }
    const opener = clipOpener;
    clipOpener = null;
    if (!silent && opener && document.contains(opener) && opener.offsetParent !== null) {
      try { opener.focus({ preventScroll: true }); } catch (err) { /* bỏ qua */ }
    }
  }
  s4Sec.addEventListener("click", e => {
    const t = e.target;
    const btn = t && t.closest ? t.closest(".fly-clip, .fin-card") : null;
    if (btn && s4Sec.contains(btn)) openClip(btn);
  });
  cmClose.addEventListener("click", () => closeClip(false));
  cmBackdrop.addEventListener("click", () => closeClip(false));
  document.addEventListener("keydown", e => {
    if (!clipOpen) return;
    if (e.key === "Escape") { e.preventDefault(); closeClip(false); return; }
    if (e.key === "Tab") {
      // Luôn tự điều hướng Tab trong danh sách focus của modal, không để Tab chui vào
      // các nút điều khiển bóng (shadow DOM) của thẻ video rồi kẹt ở đó.
      const list = focusables(clipModal);
      if (!list.length) { e.preventDefault(); return; }
      const active = document.activeElement;
      const idx = list.indexOf(active);
      const next = idx < 0
        ? (e.shiftKey ? list[list.length - 1] : list[0])
        : list[(idx + (e.shiftKey ? -1 : 1) + list.length) % list.length];
      e.preventDefault();
      try { next.focus(); } catch (err) { /* bỏ qua */ }
    }
  }, true);

  /* ============================================================
     BƯỚC 5 · ĐẤU TRƯỜNG TỐT NGHIỆP (BossGame)
     ============================================================ */
  const arenaIntro = $("#arenaIntro");

  /* ============================================================
     BƯỚC 6 · ĐĂNG KÝ DANH DỰ (RSVP)
     ============================================================ */
  const rsvpForm = $("#rsvpForm"), rsvpName = $("#rsvpName"), rsvpPhone = $("#rsvpPhone"), rsvpEmail = $("#rsvpEmail");
  const rsvpRel = $("#rsvpRel"), rsvpPlus = $("#rsvpPlus"), rsvpMsg = $("#rsvpMsg"), msgCount = $("#msgCount");
  const fName = $("#fName"), fPhone = $("#fPhone"), fEmail = $("#fEmail");
  const rsvpError = $("#rsvpError"), rsvpSubmit = $("#rsvpSubmit");
  const rsvpSummary = $("#rsvpSummary"), rsvpSummaryBody = $("#rsvpSummaryBody"), rsvpSummaryStatus = $("#rsvpSummaryStatus");
  const rsvpEditBtn = $("#rsvpEditBtn"), rsvpNext = $("#rsvpNext"), rsvpModeNote = $("#rsvpModeNote");
  const rsvpWebsite = $("#rsvpWebsite");
  const attendRadios = $$('input[name="rsvpAttend"]', rsvpForm);
  const guestNameEl = $("#guestName");
  const leRsvpBtn = $("#leRsvpBtn");
  const rsvpTitleEl = $("#s5Title"), rsvpLeadEl = $("#s5Lead");
  const RSVP_TITLE_DEFAULT = ["Để Hoàng biết", "bạn là ai"];
  const RSVP_TITLE_SAVED = ["Xác nhận tham dự", "đã được lưu"];
  const RSVP_LEAD_DEFAULT = "Điền vài thông tin để Hoàng đón bạn cho đúng nhé. Tên của bạn sẽ được in lên visa dự lễ ở trang cuối.";
  const RSVP_LEAD_SAVED = "Thông tin bên dưới là phiếu hiện tại của bạn. Bạn sửa lúc nào cũng được, tên vẫn sẽ hiện trên visa dự lễ ở trang cuối.";

  const urlParams = new URLSearchParams(location.search);
  const rawGuest = urlParams.get("khach") || urlParams.get("guest") || "";
  const guestParam = rawGuest.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

  let guestDisplayName = "";
  let rsvpSubmitting = false, rsvpEditingId = null, rsvpEditingAt = null, rsvpHasSaved = false;

  function updateGuestName() {
    if (guestNameEl) guestNameEl.textContent = guestDisplayName || "Quý khách";
  }
  function sameGuestName(a, b) {
    return String(a || "").trim().toLocaleLowerCase("vi") === String(b || "").trim().toLocaleLowerCase("vi");
  }
  function setTitleLines(el, lines) {
    if (!el) return;
    el.textContent = "";
    lines.forEach((line, i) => {
      if (i) el.appendChild(document.createElement("br"));
      el.appendChild(document.createTextNode(line));
    });
  }
  function updateRsvpCopy() {
    const saved = !!(rsvpSummary && !rsvpSummary.hidden);
    setTitleLines(rsvpTitleEl, saved ? RSVP_TITLE_SAVED : RSVP_TITLE_DEFAULT);
    if (rsvpLeadEl) rsvpLeadEl.textContent = saved ? RSVP_LEAD_SAVED : RSVP_LEAD_DEFAULT;
  }
  function updateRsvpSubmitLabel() {
    if (rsvpSubmit) rsvpSubmit.textContent = rsvpEditingId ? "Lưu thay đổi" : "Xác nhận tham dự";
  }
  function updateLeRsvpBtn() {
    if (leRsvpBtn) leRsvpBtn.textContent = rsvpHasSaved ? "Xem / sửa xác nhận tham dự →" : "Xác nhận tham dự →";
  }
  function setSelectValue(sel, val) {
    if (!sel) return;
    const ok = Array.from(sel.options).some(o => o.value === String(val));
    if (ok) sel.value = String(val);
  }
  function showModeNote(kind) {
    if (!rsvpModeNote) return;
    if (kind === "remote-saved") {
      rsvpModeNote.hidden = false;
      rsvpModeNote.setAttribute("data-mode", "remote");
      rsvpModeNote.textContent = "✓ Phiếu đã được gửi tới Hoàng.";
    } else if (kind === "local-saved") {
      rsvpModeNote.hidden = false;
      rsvpModeNote.setAttribute("data-mode", "local");
      rsvpModeNote.textContent = "⚠ Phiếu mới lưu trên trình duyệt này, chưa gửi tới Hoàng. Bạn gọi hoặc nhắn Zalo cho Hoàng để xác nhận lại nhé.";
    } else if (kind === "local-preview") {
      rsvpModeNote.hidden = false;
      rsvpModeNote.setAttribute("data-mode", "local");
      rsvpModeNote.textContent = "⚠ Chưa cấu hình máy chủ nhận phiếu. Phiếu chỉ lưu trên trình duyệt này và chưa gửi tới Hoàng.";
    } else {
      rsvpModeNote.hidden = true;
      rsvpModeNote.removeAttribute("data-mode");
      rsvpModeNote.textContent = "";
    }
  }
  function growMsg() {
    if (rsvpMsg.value.length > 500) rsvpMsg.value = rsvpMsg.value.slice(0, 500);
    rsvpMsg.style.height = "auto";
    const sh = rsvpMsg.scrollHeight;
    if (sh > 0) rsvpMsg.style.height = Math.min(Math.max(sh, 112), 280) + "px";
    msgCount.textContent = rsvpMsg.value.length + "/500 ký tự";
  }
  function checkedAttend() {
    const r = attendRadios.find(x => x.checked) || attendRadios[0];
    return r ? r.value : "Chắc chắn sẽ đến";
  }
  function updateEmailWarn() {
    const warn = checkedAttend().indexOf("Chắc") === 0 && !rsvpEmail.value.trim();
    fEmail.classList.toggle("warn", warn);
  }
  function setFieldError(field, input, bad) {
    field.classList.toggle("err", !!bad);
    if (bad) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  }
  function clearFieldError(field, input) {
    field.classList.remove("err");
    input.removeAttribute("aria-invalid");
  }
  function validateName() {
    const ok = rsvpName.value.trim().length > 0;
    setFieldError(fName, rsvpName, !ok);
    return ok;
  }
  function validatePhone() {
    const raw = rsvpPhone.value.trim();
    if (!raw) { setFieldError(fPhone, rsvpPhone, false); return true; }
    const digits = raw.replace(/\D+/g, "");
    const ok = /^[0-9+().\-\s]+$/.test(raw) && digits.length >= 9 && digits.length <= 15;
    setFieldError(fPhone, rsvpPhone, !ok);
    return ok;
  }
  function validateEmail() {
    const v = rsvpEmail.value.trim();
    if (!v) { setFieldError(fEmail, rsvpEmail, false); return true; }
    const ok = EMAIL_RE.test(v);
    setFieldError(fEmail, rsvpEmail, !ok);
    return ok;
  }
  function showFormError(msg) {
    rsvpError.textContent = msg || "";
    rsvpError.hidden = !msg;
  }
  function fillRsvpForm(row) {
    rsvpName.value = row.name || "";
    rsvpPhone.value = row.phone || "";
    rsvpEmail.value = row.email || "";
    setSelectValue(rsvpRel, row.rel || "Bạn bè cùng lớp");
    setSelectValue(rsvpPlus, String(row.plus == null ? 0 : row.plus));
    attendRadios.forEach(r => { r.checked = r.value === row.attend; });
    if (!attendRadios.some(r => r.checked) && attendRadios[0]) attendRadios[0].checked = true;
    rsvpMsg.value = row.msg || "";
  }
  function initRsvp() {
    let last = null;
    try { last = Rsvp && Rsvp.loadLast ? Rsvp.loadLast() : null; } catch (err) { console.warn("Không đọc được phiếu đã lưu:", err); }
    if (last) {
      const guestDiffers = !!(guestParam && !sameGuestName(guestParam, last.name));
      if (!guestDiffers) {
        // Khách quay lại (hoặc không có ?khach=): hiện ngay phiếu đã lưu thay vì bắt nhập lại.
        fillRsvpForm(last);
        rsvpEditingId = last.id || null;
        rsvpEditingAt = last.at || null;
        rsvpHasSaved = true;
        renderSummary(last);
        if (rsvpSummaryStatus) rsvpSummaryStatus.textContent = "Đã lưu lúc " + Rsvp.formatDate(last.at) + ".";
        showSummary();
      } else {
        // Link ?khach= chỉ đích danh người khác: giữ form trống, chỉ điền sẵn tên khách đó.
        rsvpName.value = guestParam;
        showForm();
      }
      guestDisplayName = guestParam || last.name || "";
    } else {
      if (guestParam) rsvpName.value = guestParam;
      guestDisplayName = guestParam || "";
      showForm();
    }
    updateRsvpSubmitLabel();
    updateLeRsvpBtn();
    updateRsvpCopy();
    updateGuestName();
    growMsg();
    updateEmailWarn();
    if (Rsvp && !Rsvp.hasRemote()) showModeNote("local-preview");
    else showModeNote(null);
  }
  function enterS6() {
    updateRsvpCopy();
    updateRsvpSubmitLabel();
    updateLeRsvpBtn();
    if (!rsvpSummary.hidden) return;
    if (Rsvp && !Rsvp.hasRemote()) showModeNote("local-preview");
  }
  function appendPart(parent, part) {
    if (part && typeof part === "object" && "b" in part) {
      const b = document.createElement("b");
      b.textContent = String(part.b);
      parent.appendChild(b);
    } else {
      parent.appendChild(document.createTextNode(String(part)));
    }
  }
  function summaryLine(parts) {
    const div = document.createElement("div");
    parts.forEach(p => appendPart(div, p));
    return div;
  }
  function renderSummary(row) {
    rsvpSummaryBody.textContent = "";
    rsvpSummaryBody.appendChild(summaryLine([{ b: row.name }, " · " + (row.rel || "Khách mời")]));
    const attParts = ["Tham dự: ", { b: row.attend }];
    if (row.plus && String(row.plus) !== "0") attParts.push(" · đi kèm ", { b: "+" + row.plus + " người" });
    else attParts.push(" · đi một mình");
    rsvpSummaryBody.appendChild(summaryLine(attParts));
    if (row.phone) rsvpSummaryBody.appendChild(summaryLine(["SĐT: ", row.phone]));
    if (row.email) rsvpSummaryBody.appendChild(summaryLine(["Gmail: ", row.email]));
    if (row.msg) rsvpSummaryBody.appendChild(summaryLine(["“" + row.msg + "”"]));
  }
  function showSummary() { rsvpForm.hidden = true; rsvpSummary.hidden = false; updateRsvpCopy(); }
  function showForm() { rsvpSummary.hidden = true; rsvpForm.hidden = false; updateRsvpCopy(); }

  async function handleRsvpSubmit() {
    if (rsvpSubmitting) return;
    if (!Rsvp || typeof Rsvp.submit !== "function") {
      showFormError("Không tải được bộ phận xử lý đăng ký. Vui lòng tải lại trang.");
      return;
    }
    const okName = validateName();
    const okPhone = validatePhone();
    const okEmail = validateEmail();
    updateEmailWarn();
    if (!okName || !okPhone || !okEmail) {
      showFormError("");
      const firstBad = !okName ? rsvpName : (!okPhone ? rsvpPhone : rsvpEmail);
      try { firstBad.focus(); } catch (err) { /* bỏ qua */ }
      return;
    }
    const name = rsvpName.value.replace(/\s+/g, " ").trim();
    const phone = rsvpPhone.value.trim();
    const email = rsvpEmail.value.trim();
    const attend = checkedAttend();
    const plus = String(parseInt(rsvpPlus.value, 10) || 0);
    const msg = rsvpMsg.value.replace(/\r\n?/g, "\n").trim();
    const at = rsvpEditingAt || new Date().toISOString();
    const payload = { name: name, phone: phone, email: email, rel: rsvpRel.value, attend: attend, plus: plus, msg: msg, at: at };
    if (rsvpEditingId) payload.id = rsvpEditingId;
    const honeypot = rsvpWebsite ? rsvpWebsite.value : "";
    showFormError("");
    rsvpSubmitting = true;
    rsvpForm.setAttribute("aria-busy", "true");
    rsvpSubmit.disabled = true;
    rsvpSubmit.textContent = "Đang gửi phiếu…";
    try {
      const res = await Rsvp.submit(payload, { website: honeypot });
      if (!res || !res.ok) {
        throw new Error("Trình duyệt chưa ghi được phiếu (có thể do chế độ riêng tư hoặc hết dung lượng lưu trữ).");
      }
      const row = Rsvp.normalizeRow(Object.assign({}, payload, { id: res.id || payload.id || "" })) ||
        Object.assign({}, payload, { id: res.id || "" });
      rsvpEditingId = row.id || rsvpEditingId;
      rsvpEditingAt = row.at || at;
      rsvpHasSaved = true;
      guestDisplayName = row.name || guestDisplayName;
      updateGuestName();
      updateLeRsvpBtn();
      renderSummary(row);
      if (res.mode === "remote" && !res.spam) {
        let status = (res.updated ? "Đã cập nhật phiếu của bạn." : "Đã gửi phiếu tới Hoàng.") +
          " Gửi lúc " + Rsvp.formatDate(row.at) + ". " +
          (res.localStored === false ? "Trình duyệt không cho lưu bản sao trên máy này." : "Bạn quay lại sửa lúc nào cũng được.");
        if (res.reminderSent) status += " Email nhắc lịch đã được gửi ngay tới Gmail của bạn.";
        rsvpSummaryStatus.textContent = status;
        showModeNote("remote-saved");
      } else {
        rsvpSummaryStatus.textContent = "Đã lưu trên trình duyệt này lúc " + Rsvp.formatDate(row.at) + ". " +
          (res.updated ? "Phiếu trước đó đã được cập nhật." : "Bạn có thể quay lại sửa thông tin bất cứ lúc nào.");
        showModeNote("local-saved");
      }
      Sfx.stamp();
      showSummary();
      try { rsvpSummary.focus({ preventScroll: true }); } catch (err) { /* bỏ qua */ }
      try { rsvpSummary.scrollIntoView({ block: "nearest" }); } catch (err) { /* bỏ qua */ }
    } catch (err) {
      const msgErr = (err && err.message) ? err.message : "Vui lòng thử lại.";
      showFormError("Chưa ghi được phiếu: " + msgErr);
    } finally {
      rsvpSubmitting = false;
      rsvpForm.removeAttribute("aria-busy");
      rsvpSubmit.disabled = false;
      updateRsvpSubmitLabel();
    }
  }
  rsvpForm.addEventListener("submit", e => { e.preventDefault(); handleRsvpSubmit(); });
  rsvpEditBtn.addEventListener("click", () => {
    showForm();
    updateRsvpSubmitLabel();
    showFormError("");
    showModeNote(Rsvp && Rsvp.hasRemote() ? null : "local-preview");
    updateEmailWarn();
    growMsg();
    try { rsvpName.focus(); } catch (err) { /* bỏ qua */ }
  });
  rsvpNext.addEventListener("click", () => { go(6, quickReturn != null ? { quick: true } : undefined); });
  rsvpName.addEventListener("input", () => { if (rsvpName.value.trim()) clearFieldError(fName, rsvpName); });
  rsvpPhone.addEventListener("input", () => { clearFieldError(fPhone, rsvpPhone); });
  rsvpEmail.addEventListener("input", () => { clearFieldError(fEmail, rsvpEmail); fEmail.classList.remove("warn"); });
  attendRadios.forEach(r => r.addEventListener("change", updateEmailWarn));
  rsvpMsg.addEventListener("input", growMsg);
  rsvpMsg.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (typeof rsvpForm.requestSubmit === "function") rsvpForm.requestSubmit();
      else handleRsvpSubmit();
    }
  });
  $$(".msg-chip", rsvpForm).forEach(ch => {
    ch.addEventListener("click", () => {
      const add = ch.getAttribute("data-text") || "";
      const cur = rsvpMsg.value.replace(/\s+$/, "");
      rsvpMsg.value = (cur ? cur + " " : "") + add;
      growMsg();
      try {
        rsvpMsg.focus();
        rsvpMsg.setSelectionRange(rsvpMsg.value.length, rsvpMsg.value.length);
      } catch (err) { /* bỏ qua */ }
    });
  });

  /* ============================================================
     BƯỚC 7 · TRANG LỄ (tung mũ, confetti, đếm ngược, bản đồ)
     ============================================================ */
  const leSec = $("#le"), cap = $("#cap"), trail = $("#trail"), tossBtn = $("#tossBtn");
  const capSub = $("#capSub"), tossStatus = $("#tossStatus");
  const confCv = $("#confetti"), confCtx = confCv ? confCv.getContext("2d") : null;
  const loadMapBtn = $("#loadMapBtn"), mapFrameWrap = $("#mapFrameWrap"), cdLabel = $("#cdLabel");
  const cdCells = {
    d: $("#countdown [data-u='d']"), h: $("#countdown [data-u='h']"),
    m: $("#countdown [data-u='m']"), s: $("#countdown [data-u='s']")
  };
  const CAP_SUB_DEFAULT = capSub ? capSub.textContent : "";
  if (trail) {
    const p = trail.querySelector("path");
    if (p) p.setAttribute("pathLength", "900");
  }

  let tossed = false, capDrag = null, capDragId = null;
  let confParts = [], confRAF = 0, confLast = 0, confW = 1, confH = 1, confDpr = 1;

  function sizeConfetti() {
    if (!confCv || !confCtx) return;
    const r = leSec.getBoundingClientRect();
    confW = Math.max(1, Math.round(r.width));
    confH = Math.max(1, Math.round(r.height));
    confDpr = Math.min(window.devicePixelRatio || 1, 2);
    confCv.width = Math.max(1, Math.round(confW * confDpr));
    confCv.height = Math.max(1, Math.round(confH * confDpr));
    confCtx.setTransform(confDpr, 0, 0, confDpr, 0, 0);
    if (!confParts.length) confCtx.clearRect(0, 0, confW, confH);
  }
  function stopConfetti() {
    if (confRAF) cancelAnimationFrame(confRAF);
    confRAF = 0; confLast = 0; confParts = [];
    if (confCtx) confCtx.clearRect(0, 0, confW, confH);
  }
  function confTick(ts) {
    confRAF = 0;
    if (!confCtx) return;
    if (REDUCED) { stopConfetti(); return; }
    const dt = confLast ? clamp((ts - confLast) / 16.6667, 0.2, 3) : 1;
    confLast = ts;
    confCtx.clearRect(0, 0, confW, confH);
    const next = [];
    for (const p of confParts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      p.vx *= Math.pow(0.99, dt); p.r += p.vr * dt; p.life -= 0.004 * dt;
      if (p.life <= 0 || p.y > confH + 40) continue;
      next.push(p);
      confCtx.save();
      confCtx.translate(p.x, p.y);
      confCtx.rotate(p.r);
      confCtx.globalAlpha = Math.max(0, Math.min(1, p.life));
      confCtx.fillStyle = p.c;
      confCtx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      confCtx.restore();
    }
    confCtx.globalAlpha = 1;
    confParts = next;
    if (confParts.length) {
      confRAF = requestAnimationFrame(confTick);
    } else {
      confLast = 0;
      confCtx.clearRect(0, 0, confW, confH);
    }
  }
  function burstConfetti(n) {
    if (REDUCED || !confCtx) return;
    if (confW < 2 || confH < 2) sizeConfetti();
    const colors = ["#e94f3d", "#2438ff", "#c9a227", "#2e7d4f", "#f2b63d", "#e98ab0"];
    for (let i = 0; i < n; i++) {
      confParts.push({
        x: confW / 2 + (Math.random() - 0.5) * 60, y: confH * 0.34,
        vx: (Math.random() - 0.5) * 11, vy: -(Math.random() * 9 + 5),
        g: 0.22 + Math.random() * 0.12, s: Math.random() * 7 + 4,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        c: colors[i % colors.length], life: 1
      });
    }
    if (!confRAF) { confLast = 0; confRAF = requestAnimationFrame(confTick); }
  }
  function resetS7() {
    tossed = false; capDrag = null; capDragId = null;
    cap.classList.remove("fly", "dragging");
    cap.style.transform = "";
    trail.classList.remove("go");
    tossBtn.textContent = "Tung mũ!";
    if (capSub) capSub.textContent = CAP_SUB_DEFAULT;
    if (tossStatus) tossStatus.textContent = "";
    stopConfetti();
    sizeConfetti();
  }
  function enterS7() {
    resetS7();
    updateLeRsvpBtn();
    tickCountdown();
  }
  if (leRsvpBtn) {
    leRsvpBtn.addEventListener("click", () => {
      if (currentStep !== 6) return;
      go(5, { quick: true });
    });
  }
  function leaveS7() {
    capDrag = null; capDragId = null;
    cap.classList.remove("dragging");
    stopConfetti();
  }
  function toss() {
    if (tossed) return;
    tossed = true; capDrag = null; capDragId = null;
    cap.classList.remove("dragging");
    cap.style.transform = "";
    cap.classList.add("fly");
    trail.classList.add("go");
    tossBtn.textContent = "Đã tung mũ!";
    if (capSub) capSub.textContent = "Mũ đã bay lên trời! Lời mời dự lễ, đường đi và đồng hồ đếm ngược ở ngay bên dưới.";
    if (tossStatus) tossStatus.textContent = "Đã tung mũ! Chúc mừng tốt nghiệp. Lời mời dự lễ và bản đồ ở bên dưới.";
    Sfx.fanfare();
    burstConfetti(170);
  }
  cap.addEventListener("pointerdown", e => {
    if (tossed || currentStep !== 6) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    capDrag = { y: e.clientY };
    capDragId = e.pointerId;
    cap.classList.add("dragging");
    try { cap.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
  });
  cap.addEventListener("pointermove", e => {
    if (!capDrag || tossed || REDUCED) return;
    const dy = Math.min(e.clientY - capDrag.y, 0);
    cap.style.transform = "translateY(" + dy.toFixed(1) + "px) rotate(" + (dy * 0.6).toFixed(1) + "deg)";
    if (dy < -90) toss();
  });
  function capDragEnd() {
    capDrag = null; capDragId = null;
    cap.classList.remove("dragging");
    if (!tossed) cap.style.transform = "";
  }
  cap.addEventListener("pointerup", capDragEnd);
  cap.addEventListener("pointercancel", capDragEnd);
  tossBtn.addEventListener("click", toss);

  /* ---------- đếm ngược ---------- */
  let cdEnded = false;
  function setTextIfChanged(el, v) { if (el && el.textContent !== v) el.textContent = v; }
  function tickCountdown() {
    const target = new Date(String(CFG.ceremonyISO || "")).getTime();
    if (!isFinite(target)) {
      setTextIfChanged(cdLabel, "CHƯA CẤU HÌNH THỜI GIAN LỄ");
      return;
    }
    const diff = target - Date.now();
    if (diff <= 0) {
      setTextIfChanged(cdCells.d, "00");
      setTextIfChanged(cdCells.h, "00");
      setTextIfChanged(cdCells.m, "00");
      setTextIfChanged(cdCells.s, "00");
      if (!cdEnded) setTextIfChanged(cdLabel, "LỄ ĐÃ DIỄN RA · CẢM ƠN BẠN ĐÃ ĐẾN DỰ");
      cdEnded = true;
      return;
    }
    cdEnded = false;
    const days = Math.floor(diff / 86400000), hrs = Math.floor(diff / 3600000) % 24;
    const mins = Math.floor(diff / 60000) % 60, secs = Math.floor(diff / 1000) % 60;
    setTextIfChanged(cdCells.d, pad2(days));
    setTextIfChanged(cdCells.h, pad2(hrs));
    setTextIfChanged(cdCells.m, pad2(mins));
    setTextIfChanged(cdCells.s, pad2(secs));
    setTextIfChanged(cdLabel, "ĐẾM NGƯỢC TỚI GIỜ LỄ · T-MINUS");
  }

  /* ---------- bản đồ click-to-load ---------- */
  let mapLoaded = false, mapTimer = 0;
  function loadMap() {
    if (mapLoaded || !mapFrameWrap) return;
    mapLoaded = true;
    const place = String(CFG.venueName || "địa điểm lễ");
    const q = String(CFG.mapsQuery || CFG.venueName || "HUTECH Khu E");
    const iframe = document.createElement("iframe");
    iframe.setAttribute("title", "Bản đồ Google tới " + place);
    iframe.setAttribute("loading", "lazy");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.setAttribute("allowfullscreen", "");
    iframe.tabIndex = 0;
    mapFrameWrap.textContent = "";
    mapFrameWrap.appendChild(iframe);
    mapFrameWrap.hidden = false;
    const hadFocus = document.activeElement === loadMapBtn;
    if (loadMapBtn) { loadMapBtn.hidden = true; loadMapBtn.disabled = false; }
    if (hadFocus) { try { iframe.focus({ preventScroll: true }); } catch (err) { /* bỏ qua */ } }
    if (tossStatus) tossStatus.textContent = "Đang tải bản đồ Google tới " + place + ".";
    let settled = false;
    const settle = ok => {
      if (settled) return;
      settled = true;
      if (mapTimer) { clearTimeout(mapTimer); mapTimer = 0; }
      if (ok) {
        if (tossStatus) tossStatus.textContent = "Đã hiển thị bản đồ tới " + place + ". Bạn có thể mở Google Maps ở liên kết bên cạnh.";
        return;
      }
      // Lỗi mạng / bị chặn: gỡ iframe, cho phép thử lại; liên kết Google Maps bên cạnh vẫn dùng được.
      mapLoaded = false;
      mapFrameWrap.hidden = true;
      mapFrameWrap.textContent = "";
      if (loadMapBtn) { loadMapBtn.hidden = false; loadMapBtn.textContent = "Thử tải lại bản đồ"; }
      if (tossStatus) tossStatus.textContent = "Không tải được bản đồ nhúng. Bạn vẫn có thể bấm “Mở Google Maps”.";
      if (hadFocus && currentStep === 6) { try { loadMapBtn.focus({ preventScroll: true }); } catch (err) { /* bỏ qua */ } }
    };
    iframe.addEventListener("load", () => settle(true), { once: true });
    iframe.addEventListener("error", () => settle(false), { once: true });
    mapTimer = setTimeout(() => settle(false), 15000);
    iframe.src = "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&output=embed";
  }
  if (loadMapBtn) loadMapBtn.addEventListener("click", loadMap);

  /* ============================================================
     GIẢM CHUYỂN ĐỘNG / ẨN TAB / RESIZE
     ============================================================ */
  function onReducedChange() {
    REDUCED = !!(reducedMQ && reducedMQ.matches);
    if (REDUCED) {
      stopAmbient();
      stopConfetti();
      if (capDrag) { capDrag = null; cap.classList.remove("dragging"); if (!tossed) cap.style.transform = ""; }
      if (currentStep === 3) {
        clearFlyClipTimer();
        clearS4Watchdog();
        s4PlayToken++;
        s4Stalled = false;
        if (!flyVideo.paused) { try { flyVideo.pause(); } catch (err) { /* bỏ qua */ } }
        pauseS4Clips();
        flyOverlay.classList.remove("playing");
        if (s4Done) {
          if (tlSkip) tlSkip.hidden = true;
        } else {
          const t = flyVideo.currentTime || 0;
          tlPlay.disabled = false;
          tlPlay.textContent = t > 0.2 ? "▶ Bay tiếp (9 giây)" : "▶ Thả toàn bộ ảnh bay (9 giây)";
          if (tlSkip) tlSkip.hidden = false;
          flyStatus.textContent = "Đã bật giảm chuyển động: video ảnh bay đã dừng. Bấm nút để phát khi bạn muốn.";
        }
      }
    } else {
      // Bật lại chuyển động: chỉ chạy lại bụi vàng, KHÔNG tự phát lại video/clip ở S4.
      startAmbient();
    }
  }
  if (reducedMQ) {
    if (reducedMQ.addEventListener) reducedMQ.addEventListener("change", onReducedChange);
    else if (reducedMQ.addListener) reducedMQ.addListener(onReducedChange);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAmbient();
    else if (!REDUCED) startAmbient();
  });
  let resizeTimer = 0;
  function onResize() {
    if (resizeTimer) return;
    resizeTimer = setTimeout(() => {
      resizeTimer = 0;
      sizeAmbient();
      fitActiveScreen();
      if (currentStep === 6) sizeConfetti();
    }, 120);
  }
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);

  /* ============================================================
     KHỞI ĐỘNG
     ============================================================ */
  function boot() {
    if (location.hash.replace(/^#\/?/, "").toLowerCase() === "admin" || urlParams.has("admin")) {
      try { location.replace("admin.html"); return; } catch (err) { /* bỏ qua */ }
    }
    applyConfig();
    applySoundUI();
    initRsvp();
    updateGuestName();
    if (BossGame && typeof BossGame.init === "function") {
      BossGame.init({ sfx: Sfx, asset: asset, onNext: function () { if (currentStep === 4) go(5); } });
    }
    const initial = stepFromHash();
    maxStep = initial;
    switchScreen(initial, { initial: true, fromHash: true });
    tickCountdown();
    setInterval(() => {
      if (currentStep === 6 && !document.hidden) tickCountdown();
    }, 1000);
    if (!REDUCED) startAmbient();
    // Font tải xong có thể đổi chiều cao chữ → đo và fit lại màn hình đang mở.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitActiveScreen).catch(function () { /* bỏ qua */ });
    }
    window.addEventListener("load", fitActiveScreen);
  }
  boot();
})();
