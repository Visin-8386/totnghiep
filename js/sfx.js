/* ============================================================
   SFX — âm thanh tổng hợp bằng Web Audio (không cần file mp3)
   ============================================================ */
(function () {
  "use strict";
  let ctx = null;
  let enabled = true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch (err) { console.warn("Không khởi tạo được Web Audio:", err); }

  function audio() {
    if (!ctx) return null;
    if (ctx.state === "suspended") {
      const p = ctx.resume();
      if (p && p.catch) p.catch(err => console.warn("Không resume được AudioContext:", err));
    }
    return ctx;
  }
  function warm() { if (enabled) audio(); }
  function setEnabled(v) { enabled = !!v; if (enabled) audio(); }
  function isEnabled() { return enabled; }

  function tone(fa, fb, dur, type, gain, delay) {
    if (!enabled) return;
    const c = audio(); if (!c) return;
    try {
      const t = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(Math.max(fa, 1), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(fb, 1), t + dur);
      g.gain.setValueAtTime(gain || .12, t);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + .03);
    } catch (err) { console.warn("Lỗi phát âm thanh:", err); }
  }
  function noise(dur, gain, freq, delay) {
    if (!enabled) return;
    const c = audio(); if (!c) return;
    try {
      const t = c.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq || 900;
      const g = c.createGain(); g.gain.setValueAtTime(gain || .15, t);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      src.connect(f).connect(g).connect(c.destination); src.start(t);
    } catch (err) { console.warn("Lỗi phát tiếng động:", err); }
  }
  const stamp = () => { tone(110, 38, .22, "sine", .35); noise(.12, .12, 500); };
  const scan = () => { tone(420, 1250, .4, "sine", .07); };
  const fanfare = () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .3, "triangle", .13, i * .09));
    noise(.35, .05, 3200, .08);
  };
  const bossIntro = (stage) => {
    tone(150 - stage * 22, 70, .5, "sawtooth", .07);
    noise(.4, .09, 1100);
  };

  window.Sfx = { warm, setEnabled, isEnabled, tone, noise, stamp, scan, fanfare, bossIntro };
})();
