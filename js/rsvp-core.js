/* ============================================================
   RSVP CORE — lưu trữ cục bộ + gọi máy chủ (Google Apps Script)
   Dùng chung cho trang thiệp (js/app.js) và trang quản trị (js/admin.js).
   ============================================================ */
(function () {
  "use strict";

  const KEYS = {
    list: "totnghiep_rsvp_list",
    last: "totnghiep_rsvp",
    migrated: "totnghiep_rsvp_migrated_v2",
    adminToken: "totnghiep_admin_token"
  };
  const ATTEND_YES = "Chắc chắn sẽ đến";
  const ATTEND_MAYBE = "Chưa chắc, sẽ báo lại";
  let storageWarned = false;
  let storageErrorHandler = null;

  function warnStorage(err) {
    if (!storageWarned) {
      storageWarned = true;
      console.warn("Trình duyệt không cho lưu dữ liệu cục bộ (localStorage):", err);
    }
    if (typeof storageErrorHandler === "function") {
      try { storageErrorHandler(err); } catch (e) { console.warn("storageErrorHandler lỗi:", e); }
    }
  }
  function onStorageError(fn) { storageErrorHandler = fn; }
  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (err) { warnStorage(err); return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (err) { warnStorage(err); return false; }
  }
  function storageRemove(key) {
    try { window.localStorage.removeItem(key); return true; }
    catch (err) { warnStorage(err); return false; }
  }
  function sessionGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (err) { console.warn("Không đọc được sessionStorage:", err); return null; }
  }
  function sessionSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (err) { console.warn("Không ghi được sessionStorage:", err); }
  }
  function sessionRemove(key) {
    try { window.sessionStorage.removeItem(key); } catch (err) { console.warn("Không xoá được sessionStorage:", err); }
  }

  const VN_COLLATOR = (typeof Intl !== "undefined" && Intl.Collator)
    ? new Intl.Collator("vi", { sensitivity: "base" }) : null;
  function fold(s) {
    const str = String(s == null ? "" : s).normalize("NFC").trim();
    return VN_COLLATOR ? str.toLocaleLowerCase("vi") : str.toLowerCase();
  }
  function sameText(a, b) {
    const fa = fold(a), fb = fold(b);
    return VN_COLLATOR ? VN_COLLATOR.compare(fa, fb) === 0 : fa === fb;
  }
  function digits(s) { return String(s == null ? "" : s).replace(/\D+/g, ""); }

  function makeId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
      }
      if (window.crypto && window.crypto.getRandomValues) {
        const buf = new Uint8Array(16);
        window.crypto.getRandomValues(buf);
        buf[6] = (buf[6] & 0x0f) | 0x40;
        buf[8] = (buf[8] & 0x3f) | 0x80;
        const hex = Array.from(buf, b => b.toString(16).padStart(2, "0")).join("");
        return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
      }
    } catch (err) { console.warn("Không tạo được UUID ngẫu nhiên, dùng mã dự phòng:", err); }
    return "r-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }
  function hash32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(36);
  }
  function legacyId(raw) {
    return "l" + hash32([raw.name, raw.phone, raw.email, raw.at].map(v => String(v || "")).join("|"));
  }
  function canonicalAttend(v) {
    const s = String(v == null ? "" : v).trim();
    // Kiểm tra "chưa" trước: "Chưa chắc, sẽ báo lại" cũng chứa chữ "chắc".
    if (/ch[ưu]a/i.test(s)) return ATTEND_MAYBE;
    if (/ch[ắa]c/i.test(s)) return ATTEND_YES;
    return s.slice(0, 60);
  }
  function sanitizeId(v) {
    const id = String(v == null ? "" : v).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
    return id;
  }
  function normalizeRow(raw) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name == null ? "" : raw.name).replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) return null;
    const atRaw = String(raw.at == null ? "" : raw.at).trim().slice(0, 40);
    const atDate = atRaw ? new Date(atRaw) : null;
    const at = (atDate && !isNaN(atDate.getTime())) ? atRaw : new Date().toISOString();
    const rawMax = window.SITE_CONFIG && window.SITE_CONFIG.rsvp && window.SITE_CONFIG.rsvp.maxGuests;
    const cfgMax = rawMax === "" || rawMax == null ? NaN : Number(rawMax);
    const maxPlus = Number.isFinite(cfgMax) && cfgMax >= 0 ? Math.min(Math.round(cfgMax), 20) : 3;
    const plusNum = parseInt(raw.plus, 10);
    const plus = String(Number.isFinite(plusNum) && plusNum >= 0 && plusNum <= maxPlus ? plusNum : 0);
    const phone = String(raw.phone == null ? "" : raw.phone).trim().slice(0, 24);
    const email = String(raw.email == null ? "" : raw.email).trim().slice(0, 120);
    const rel = String(raw.rel == null ? "" : raw.rel).trim().slice(0, 40);
    const msg = String(raw.msg == null ? "" : raw.msg).replace(/\r\n?/g, "\n").trim().slice(0, 500);
    const id = sanitizeId(raw.id) || legacyId({ name, phone, email, at });
    return {
      id,
      name,
      phone,
      email,
      rel,
      attend: canonicalAttend(raw.attend) || ATTEND_YES,
      plus,
      msg,
      at
    };
  }

  /* ---------- localStorage: một nguồn dữ liệu duy nhất ---------- */
  function migrateLegacy() {
    if (storageGet(KEYS.migrated) === "1") return;
    const listRaw = storageGet(KEYS.list);
    if (listRaw == null) {
      const lastRaw = storageGet(KEYS.last);
      if (lastRaw) {
        try {
          const one = normalizeRow(JSON.parse(lastRaw));
          if (one) storageSet(KEYS.list, JSON.stringify([one]));
        } catch (err) { console.warn("Không chuyển được phiếu cũ sang danh sách:", err); }
      }
    }
    storageSet(KEYS.migrated, "1");
  }
  function loadLocal() {
    migrateLegacy();
    let arr = [];
    try {
      const raw = storageGet(KEYS.list);
      arr = raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.warn("Dữ liệu đăng ký trên trình duyệt bị lỗi định dạng, bắt đầu danh sách trống:", err);
      arr = [];
    }
    if (!Array.isArray(arr)) arr = [];
    const seen = new Set(), out = [];
    for (const raw of arr) {
      const row = normalizeRow(raw);
      if (!row) continue;
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      out.push(row);
    }
    return out;
  }
  function saveLocalList(rows) {
    const clean = [];
    const seen = new Set();
    for (const raw of rows || []) {
      const row = normalizeRow(raw);
      if (!row) continue;
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      clean.push(row);
    }
    return storageSet(KEYS.list, JSON.stringify(clean));
  }
  function sameContact(a, b) {
    if (!sameText(a.name, b.name)) return false;
    const ae = String(a.email || "").toLowerCase(), be = String(b.email || "").toLowerCase();
    if (ae && be && ae === be) return true;
    const ap = digits(a.phone), bp = digits(b.phone);
    return !!(ap && bp && ap === bp);
  }
  function upsertLocal(input) {
    const row = normalizeRow(input);
    if (!row) return { ok: false, row: null, updated: false };
    const arr = loadLocal();
    let idx = arr.findIndex(x => x.id === row.id);
    if (idx < 0) idx = arr.findIndex(x => sameContact(x, row));
    const updated = idx >= 0;
    if (updated) {
      arr[idx] = row;
    } else {
      arr.push(row);
    }
    const ok = saveLocalList(arr);
    return { ok, row, updated };
  }
  function removeLocal(id) {
    const arr = loadLocal().filter(x => x.id !== id);
    saveLocalList(arr);
    // Nếu phiếu vừa xoá đang là "phiếu gần nhất" thì bỏ luôn để form không prefill lại phiếu đã xoá
    const last = loadLast();
    if (last && last.id === id) storageRemove(KEYS.last);
    return arr;
  }
  function clearLocal() {
    storageSet(KEYS.list, "[]");
    storageRemove(KEYS.last);
    return [];
  }
  function saveLast(row) {
    const norm = normalizeRow(row);
    if (norm) storageSet(KEYS.last, JSON.stringify(norm));
  }
  function loadLast() {
    const raw = storageGet(KEYS.last);
    if (!raw) return null;
    try { return normalizeRow(JSON.parse(raw)); }
    catch (err) { console.warn("Không đọc được phiếu gần nhất trên trình duyệt:", err); return null; }
  }
  function mergeLocal(rows) {
    const current = loadLocal();
    for (const raw of rows || []) {
      const row = normalizeRow(raw);
      if (!row) continue;
      let idx = current.findIndex(x => x.id === row.id);
      if (idx < 0) idx = current.findIndex(x => sameContact(x, row));
      if (idx >= 0) {
        row.id = current[idx].id;
        current[idx] = row;
        continue;
      }
      // Bản ghi cũ không có liên hệ: coi trùng nếu cùng tên + cùng thời điểm gửi
      const legacyDup = current.findIndex(x => sameText(x.name, row.name) && x.at === row.at);
      if (legacyDup >= 0) {
        row.id = current[legacyDup].id;
        current[legacyDup] = row;
      } else {
        current.push(row);
      }
    }
    saveLocalList(current);
    return loadLocal();
  }

  /* ---------- máy chủ (Apps Script Web App) ---------- */
  function getEndpoint() {
    const cfg = window.SITE_CONFIG && window.SITE_CONFIG.rsvp;
    return cfg && typeof cfg.endpoint === "string" ? cfg.endpoint.trim() : "";
  }
  function hasRemote() {
    const ep = getEndpoint();
    if (!ep) return false;
    try {
      const u = new URL(ep, location.href);
      if (u.protocol === "https:") return true;
      if (u.protocol === "http:") {
        if (location.protocol === "https:") {
          console.warn("SITE_CONFIG.rsvp.endpoint dùng http:// trong trang https:// nên bị trình duyệt chặn (mixed content). Hãy dùng URL https://.");
          return false;
        }
        return true;
      }
      return false;
    }
    catch (err) { console.warn("SITE_CONFIG.rsvp.endpoint không phải URL hợp lệ:", err); return false; }
  }
  async function callRemote(payload, timeoutMs) {
    const endpoint = getEndpoint();
    if (!endpoint) throw new Error("Chưa cấu hình máy chủ nhận xác nhận.");
    const ctrl = new AbortController();
    // Gửi phiếu trong khung 24h có thể kèm gửi email nhắc ngay trên máy chủ.
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 30000);
    let res, text;
    try {
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
        redirect: "follow",
        referrerPolicy: "no-referrer",
        cache: "no-store"
      });
      // Giữ nguyên timeout cho tới khi đọc xong body: máy chủ trả header rồi treo body vẫn phải bị cắt.
      text = await res.text();
    } catch (err) {
      if (err && err.name === "AbortError") throw new Error("Máy chủ phản hồi quá lâu. Vui lòng thử lại.");
      console.warn("Lỗi kết nối máy chủ RSVP:", err);
      throw new Error("Không kết nối được máy chủ nhận phiếu. Kiểm tra mạng rồi thử lại.");
    } finally {
      clearTimeout(timer);
    }
    let json = null;
    try { json = text ? JSON.parse(text) : null; }
    catch (err) {
      console.warn("Máy chủ trả về dữ liệu không phải JSON:", text.slice(0, 200));
      throw new Error("Máy chủ trả về dữ liệu không hợp lệ (HTTP " + res.status + ").");
    }
    if (!res.ok) throw new Error((json && json.error) || ("Máy chủ phản hồi lỗi (HTTP " + res.status + ")."));
    if (!json || !json.ok) throw new Error((json && json.error) || "Máy chủ không nhận phiếu.");
    return json;
  }
  async function submit(input, opts) {
    opts = opts || {};
    const row = normalizeRow(input);
    if (!row) throw new Error("Thiếu họ tên.");
    if (opts.website) {
      // Honeypot: bot điền vào trường ẩn — báo thành công giả, không lưu, không gửi.
      return { ok: true, mode: hasRemote() ? "remote" : "local", id: row.id, spam: true, localStored: false, reminderSent: false };
    }
    if (!hasRemote()) {
      const res = upsertLocal(row);
      if (res.ok) saveLast(res.row);
      return { ok: res.ok, mode: "local", id: res.row ? res.row.id : row.id, updated: res.updated, localStored: res.ok, reminderSent: false };
    }
    const json = await callRemote(Object.assign({ action: "submit", website: "" }, row));
    const savedId = sanitizeId(json.id) || (json.row && sanitizeId(json.row.id)) || row.id;
    row.id = savedId;
    const local = upsertLocal(row);
    if (local.ok) saveLast(row);
    return { ok: true, mode: "remote", id: savedId, updated: !!json.updated, localStored: local.ok, reminderSent: !!json.reminderSent };
  }
  async function remoteList(token) {
    if (!String(token || "").trim()) throw new Error("Nhập mã quản trị trước khi tải danh sách.");
    const json = await callRemote({ action: "list", token: String(token).trim() });
    if (!Array.isArray(json.rows)) throw new Error("Máy chủ không trả về danh sách phiếu hợp lệ.");
    return json.rows.map(normalizeRow).filter(Boolean);
  }
  async function remoteDelete(token, id) {
    if (!String(token || "").trim()) throw new Error("Thiếu mã quản trị.");
    const json = await callRemote({ action: "delete", token: String(token).trim(), id: sanitizeId(id) });
    if (!json.deleted) throw new Error(json.error || "Máy chủ không xoá được phiếu.");
    return true;
  }

  /* ---------- tiện ích hiển thị / xuất file ---------- */
  function isAttending(row) { return String(row && row.attend || "").includes("Chắc"); }
  function formatDate(iso) {
    const d = new Date(iso || "");
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleString("vi-VN", { hour12: false }); } catch (err) { return d.toISOString(); }
  }
  function csvCell(value) {
    let s = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // chống CSV formula injection
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function buildCsv(rows) {
    const headers = ["STT", "Họ tên", "Quan hệ", "Xác nhận tham dự", "Người đi kèm", "Số điện thoại", "Gmail", "Lời nhắn", "Thời gian gửi", "Mã phiếu"];
    const lines = [headers.map(csvCell).join(",")];
    (rows || []).forEach((x, i) => {
      lines.push([
        i + 1, x.name, x.rel || "", x.attend || "", x.plus || "0",
        x.phone || "", x.email || "", x.msg || "", formatDate(x.at), x.id || ""
      ].map(csvCell).join(","));
    });
    return "\ufeff" + lines.join("\r\n");
  }
  function stats(rows) {
    const list = rows || [];
    const yes = list.filter(isAttending);
    const people = yes.reduce((sum, x) => sum + 1 + (parseInt(x.plus, 10) || 0), 0);
    return { total: list.length, yes: yes.length, maybe: list.length - yes.length, people };
  }

  window.RsvpCore = {
    KEYS, ATTEND_YES, ATTEND_MAYBE,
    makeId, sanitizeId, normalizeRow,
    loadLocal, saveLocalList, upsertLocal, removeLocal, clearLocal, mergeLocal, saveLast, loadLast,
    getEndpoint, hasRemote, submit, remoteList, remoteDelete,
    isAttending, formatDate, buildCsv, stats,
    sessionGet, sessionSet, sessionRemove, onStorageError
  };
})();
