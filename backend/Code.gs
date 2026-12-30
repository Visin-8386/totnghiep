/**
 * ============================================================
 * THIỆP MỜI TỐT NGHIỆP — Máy chủ nhận xác nhận tham dự (RSVP)
 * Google Apps Script + Google Sheet
 * ============================================================
 *
 * CÁCH DÙNG (chi tiết trong README.md):
 *   1. Tạo một Google Sheet mới (hoặc mở Sheet đang dùng).
 *   2. Trong Sheet: Tiện ích mở rộng (Extensions) → Apps Script.
 *   3. Xoá nội dung mặc định, dán toàn bộ tệp này vào.
 *   4. Đổi ADMIN_TOKEN bên dưới thành một chuỗi ngẫu nhiên dài (ít nhất 12 ký tự,
 *      nên từ 24–40 ký tự) và KHÔNG chia sẻ mã này. Không đặt mã trong file config.js.
 *   5. Triển khai (Deploy) → Triển khai mới (New deployment) → chọn Web app:
 *        - Execute as: Me (Tôi)
 *        - Who has access: Anyone (Bất kỳ ai)
 *      → Deploy → cấp quyền → sao chép URL kết thúc bằng "/exec".
 *   6. Dán URL đó vào js/config.js: SITE_CONFIG.rsvp.endpoint = "https://script.google.com/macros/s/.../exec"
 *
 * MỖI LẦN SỬA CODE PHẢI TẠO PHIÊN BẢN TRIỂN KHAI MỚI:
 *   Deploy → Manage deployments → biểu tượng bút chì → Version: New version → Deploy.
 *
 * Giao thức (JSON, POST, Content-Type: text/plain để tránh preflight CORS):
 *   { action: "submit", id?, name, phone, email, rel, attend, plus, msg, at, website }
 *        → { ok, id, updated, row }       (công khai; "website" là bẫy bot)
 *   { action: "list", token }            → { ok, rows: [...] }
 *   { action: "delete", token, id }      → { ok, deleted, id }
 *   Lỗi: { ok: false, error: "..." }     (HTTP vẫn là 200 do ContentService)
 *
 * NHẮC LỊCH QUA GMAIL (tự động trước 24 giờ):
 *   - Chạy hàm setupReminderTrigger() một lần (hoặc menu "Thiệp tốt nghiệp" trong Sheet)
 *     để tạo trigger gửi nhắc. Mỗi khách "Chắc chắn sẽ đến" có Gmail hợp lệ sẽ nhận
 *     đúng 1 email nhắc (đánh dấu ở cột remindedAt), không gửi trùng.
 *   - Hàm sendDueReminders() do trigger gọi; sendReminders_({requireWindow:false})
 *     dùng khi muốn gửi ngay (menu trong Sheet).
 */

/* ============================================================
   CẤU HÌNH — SỬA Ở ĐÂY
   ============================================================ */

/** Mã quản trị để trang admin.html tải/xoá danh sách. BẮT BUỘC đổi thành chuỗi ngẫu nhiên dài! */
var ADMIN_TOKEN = "DOI-MA-QUAN-TRI-DAI-VA-NGAU-NHIEN";

/** Tên tab trong Google Sheet. Script sẽ tự tạo tab + cột nếu chưa có. */
var SHEET_NAME = "RSVP";

/**
 * Để trống nếu script được tạo từ Google Sheet (Extensions → Apps Script).
 * Nếu dùng script độc lập, dán ID Google Sheet vào đây (phần giữa /d/.../edit).
 */
var SPREADSHEET_ID = "";

/** Số người đi kèm tối đa cho mỗi phiếu (đồng bộ với SITE_CONFIG.rsvp.maxGuests). */
var MAX_GUESTS = 3;

/* ---------- NHẮC LỊCH QUA GMAIL (trước 24 giờ) — SỬA Ở ĐÂY ---------- */

/** Giờ hẹn / bắt đầu lễ (ISO 8601, GMT+7). Phải trùng SITE_CONFIG.ceremonyISO trong js/config.js. */
var EVENT_ISO = "2027-01-15T09:30:00+07:00";

/** Gửi nhắc trước bao nhiêu giờ so với giờ hẹn (mặc định 24 giờ). */
var REMINDER_HOURS_BEFORE = 24;

/** Thời lượng dự kiến của lễ (phút) — dùng cho nút "Thêm vào Google Calendar". */
var EVENT_DURATION_MINUTES = 120;

var EVENT_TITLE = "Lễ tốt nghiệp của Lê Hoàng";
var GRADUATE_NAME = "Lê Hoàng";
var EVENT_DATE_LABEL = "Thứ Sáu, 15/01/2027";
var EVENT_TIME_LABEL = "09:30";
var EVENT_VENUE_NAME = "HUTECH — Khu E";
var EVENT_VENUE_ADDRESS = "Đại học Công nghệ TP.HCM (HUTECH) — Khu E";
var EVENT_MAPS_URL = "https://maps.app.goo.gl/mHEHDEuCUNYWUnF16";
var INVITATION_URL = "https://visin-8386.github.io/totnghiep/";

/** Tên người gửi hiển thị trong Gmail. */
var SENDER_NAME = "Lê Hoàng · Thiệp mời tốt nghiệp";

/** Để trống: khách bấm Trả lời sẽ về đúng tài khoản Gmail đang chạy script. */
var REPLY_TO = "";

/** Múi giờ dùng để định dạng ngày giờ trong email. */
var TIMEZONE = "Asia/Ho_Chi_Minh";

/** Giới hạn an toàn. */
var MAX_ROWS = 5000;
var MAX_BODY_CHARS = 64 * 1024;
var LOCK_WAIT_MS = 25000;

/* ============================================================
   HẰNG SỐ NỘI BỘ
   ============================================================ */

var HEADERS = ["id", "at", "name", "rel", "attend", "plus", "phone", "email", "msg", "receivedAt", "remindedAt"];
/** Mẫu cột phiên bản cũ (10 cột, chưa có remindedAt) — tự động nâng cấp khi mở Sheet cũ. */
var LEGACY_HEADERS = ["id", "at", "name", "rel", "attend", "plus", "phone", "email", "msg", "receivedAt"];
var REL_OPTIONS = ["Gia đình", "Thầy cô", "Bạn bè cùng lớp", "Bạn bè", "Khác"];
var ATTEND_YES = "Chắc chắn sẽ đến";
var ATTEND_MAYBE = "Chưa chắc, sẽ báo lại";
var TOKEN_PLACEHOLDER = "DOI-MA-QUAN-TRI-DAI-VA-NGAU-NHIEN";
var MIN_TOKEN_LENGTH = 12;

/**
 * Ký tự mở đầu có thể bị Google Sheets / Excel hiểu là công thức.
 * Mọi ô ghi xuống Sheet đều được thêm dấu nháy đơn (') phía trước nếu bắt đầu
 * bằng các ký tự này; khi đọc lại thì bỏ dấu nháy đơn đó đi.
 */
var FORMULA_PREFIX = /^[=+\-@\t\r]/;

/* ============================================================
   ENTRY POINTS
   ============================================================ */

/** Truy cập bằng trình duyệt (GET) chỉ để kiểm tra Web App đã chạy hay chưa. */
function doGet() {
  return json_({
    ok: true,
    service: "totnghiep-rsvp",
    message: "Máy chủ nhận xác nhận đang chạy. Trang thiệp và admin.html giao tiếp bằng POST tới URL này."
  });
}

function doPost(e) {
  try {
    var parsed = parseInput_(e);
    if (parsed.error) return json_({ ok: false, error: parsed.error });
    var data = parsed.data;
    var action = String(data.action == null ? "" : data.action).trim();
    if (action !== "submit" && action !== "list" && action !== "delete") {
      return json_({ ok: false, error: "Hành động không hợp lệ." });
    }

    // Bẫy bot (honeypot): trường ẩn "website" có dữ liệu → trả lời thành công giả, không ghi gì.
    if (action === "submit" && String(data.website == null ? "" : data.website).trim() !== "") {
      return json_({ ok: true, spam: true, id: "", updated: false });
    }

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_MS)) {
      return json_({ ok: false, error: "Máy chủ đang bận, vui lòng thử lại sau ít phút." });
    }
    try {
      if (action === "submit") return json_(handleSubmit_(data));

      var authErr = checkAdmin_(data.token);
      if (authErr) return json_({ ok: false, error: authErr });

      if (action === "list") return json_(handleList_());
      return json_(handleDelete_(data));
    } finally {
      try { lock.releaseLock(); } catch (releaseErr) { /* bỏ qua */ }
    }
  } catch (err) {
    if (err && err.userFacing) return json_({ ok: false, error: err.message });
    console.error("RSVP doPost lỗi: " + (err && err.stack ? err.stack : err));
    return json_({ ok: false, error: "Máy chủ gặp lỗi tạm thời, vui lòng thử lại." });
  }
}

/* ============================================================
   XỬ LÝ HÀNH ĐỘNG
   ============================================================ */

function handleSubmit_(data) {
  var name = cleanLine_(data.name);
  if (!name) throw userError_("Thiếu họ tên.");
  if (name.length > 80) throw userError_("Họ tên tối đa 80 ký tự.");

  var phone = cleanPhone_(data.phone);
  var email = cleanEmail_(data.email);
  var rel = cleanRel_(data.rel);
  var attend = cleanAttend_(data.attend);
  var plus = cleanPlus_(data.plus);
  var msg = cleanMsg_(data.msg);
  if (msg.length > 500) throw userError_("Lời nhắn tối đa 500 ký tự.");

  var clientId = sanitizeId_(data.id);
  var now = new Date().toISOString();
  var sh = getSheet_();
  var existingRow = clientId ? findRowIndex_(sh, clientId) : -1;

  var id, at, updated, remindedAt = "";
  if (existingRow > 0) {
    // Sửa phiếu đã có (cùng id): giữ nguyên thời điểm gửi ban đầu.
    var existing = readRowAt_(sh, existingRow);
    id = existing.id || clientId;
    at = existing.at || now;
    updated = true;
    // Giữ dấu "đã nhắc" nếu vẫn đúng Gmail cũ và vẫn chắc chắn tham dự
    // (đổi Gmail hoặc đổi sang "chưa chắc" thì lần sau sẽ được nhắc lại).
    if (existing.email === email && existing.attend === ATTEND_YES && attend === ATTEND_YES) {
      remindedAt = existing.remindedAt || "";
    }
  } else {
    var last = sh.getLastRow();
    if (last - 1 >= MAX_ROWS) {
      throw userError_("Danh sách đã đạt giới hạn " + MAX_ROWS + " phiếu, không thể nhận thêm.");
    }
    id = clientId || Utilities.getUuid();
    at = normalizeAt_(data.at, now);
    updated = false;
  }

  var row = {
    id: id,
    at: at,
    name: name,
    rel: rel,
    attend: attend,
    plus: plus,
    phone: phone,
    email: email,
    msg: msg,
    receivedAt: now,
    remindedAt: remindedAt
  };
  var values = rowToSheet_(row);

  if (existingRow > 0) {
    sh.getRange(existingRow, 1, 1, HEADERS.length).setNumberFormat("@").setValues([values]);
  } else {
    var target = Math.max(sh.getLastRow() + 1, 2);
    sh.getRange(target, 1, 1, HEADERS.length).setNumberFormat("@").setValues([values]);
  }
  return { ok: true, id: id, updated: updated, row: row };
}

function handleList_() {
  var sh = getSheet_();
  return { ok: true, rows: readRows_(sh) };
}

function handleDelete_(data) {
  var id = sanitizeId_(data.id);
  if (!id) throw userError_("Thiếu mã phiếu cần xoá.");
  var sh = getSheet_();
  var rowIndex = findRowIndex_(sh, id);
  if (rowIndex < 0) {
    return {
      ok: true,
      deleted: false,
      id: id,
      error: "Không tìm thấy phiếu trên máy chủ (có thể đã bị xoá trước đó)."
    };
  }
  sh.deleteRow(rowIndex);
  return { ok: true, deleted: true, id: id };
}

/* ============================================================
   KIỂM TRA MÃ QUẢN TRỊ
   ============================================================ */

function checkAdmin_(token) {
  var configured = String(ADMIN_TOKEN == null ? "" : ADMIN_TOKEN).trim();
  if (!configured || configured === TOKEN_PLACEHOLDER) {
    return "Máy chủ chưa cấu hình ADMIN_TOKEN trong Apps Script.";
  }
  if (configured.length < MIN_TOKEN_LENGTH) {
    return "ADMIN_TOKEN quá ngắn — hãy dùng chuỗi ngẫu nhiên dài ít nhất " + MIN_TOKEN_LENGTH + " ký tự.";
  }
  var given = String(token == null ? "" : token).trim();
  if (!given) return "Thiếu mã quản trị.";
  if (given.length > 200) return "Mã quản trị không đúng.";

  // So sánh không thoát sớm để hạn chế lộ thông tin qua thời gian phản hồi.
  var diff = configured.length ^ given.length;
  var n = Math.max(configured.length, given.length);
  for (var i = 0; i < n; i++) {
    var a = i < configured.length ? configured.charCodeAt(i) : 0;
    var b = i < given.length ? given.charCodeAt(i) : 0;
    diff |= (a ^ b);
  }
  return diff === 0 ? "" : "Mã quản trị không đúng.";
}

/* ============================================================
   GOOGLE SHEET
   ============================================================ */

function getSheet_() {
  var ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw userError_("Không tìm thấy Google Sheet. Hãy tạo Apps Script từ Google Sheet (Tiện ích mở rộng → Apps Script) hoặc điền SPREADSHEET_ID trong Code.gs.");
  }

  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);

  if (sh.getLastRow() === 0) {
    // Tab trống: tự tạo hàng tiêu đề + định dạng văn bản thuần cho mọi ô.
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sh.getRange("A:K").setNumberFormat("@");
    sh.setFrozenRows(1);
    return sh;
  }

  // Tab đã có dữ liệu: kiểm tra hàng tiêu đề để tránh ghi nhầm cột.
  var header = sh.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var isLegacy = true;
  for (var j = 0; j < LEGACY_HEADERS.length; j++) {
    if (String(header[j] == null ? "" : header[j]).trim() !== LEGACY_HEADERS[j]) { isLegacy = false; break; }
  }
  var hasRemindedCol = String(header[LEGACY_HEADERS.length] == null ? "" : header[LEGACY_HEADERS.length]).trim() === HEADERS[HEADERS.length - 1];
  if (isLegacy && !hasRemindedCol) {
    // Sheet tạo từ phiên bản cũ (10 cột): tự thêm cột remindedAt ở cuối.
    sh.getRange(1, HEADERS.length).setValue(HEADERS[HEADERS.length - 1]).setFontWeight("bold");
    sh.getRange("K:K").setNumberFormat("@");
    return sh;
  }
  if (isLegacy && hasRemindedCol) return sh;

  throw userError_('Trang tính "' + SHEET_NAME + '" không đúng mẫu cột. Hãy dùng tab trống mới (script sẽ tự tạo cột) hoặc đổi SHEET_NAME trong Code.gs.');
}

function rowToSheet_(row) {
  return [
    escCell_(row.id),
    escCell_(row.at),
    escCell_(row.name),
    escCell_(row.rel),
    escCell_(row.attend),
    escCell_(row.plus),
    escCell_(row.phone),
    escCell_(row.email),
    escCell_(row.msg),
    escCell_(row.receivedAt),
    escCell_(row.remindedAt || "")
  ];
}

function readRowAt_(sh, rowIndex) {
  var values = sh.getRange(rowIndex, 1, 1, HEADERS.length).getValues()[0];
  return valuesToRow_(values);
}

function readRows_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    var row = valuesToRow_(values[i]);
    if (!row.id && !row.name) continue;
    rows.push(row);
  }
  return rows;
}

function valuesToRow_(r) {
  return {
    id: sanitizeId_(cellText_(r[0])),
    at: cellText_(r[1]),
    name: cellText_(r[2]),
    rel: cellText_(r[3]),
    attend: cellText_(r[4]),
    plus: String(parseInt(cellText_(r[5]), 10) || 0),
    phone: cellText_(r[6]),
    email: cellText_(r[7]),
    msg: cellText_(r[8]),
    receivedAt: cellText_(r[9]),
    remindedAt: cellText_(r[10])
  };
}

/** Trả về số dòng (1-based) của phiếu có id, hoặc -1 nếu không thấy. */
function findRowIndex_(sh, id) {
  if (!id) return -1;
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    var cellId = sanitizeId_(cellText_(ids[i][0]));
    if (cellId === id) return i + 2;
  }
  return -1;
}

/* ============================================================
   CHỐNG FORMULA INJECTION + ĐỌC Ô AN TOÀN
   ============================================================ */

function escCell_(v) {
  var s = String(v == null ? "" : v);
  if (s && FORMULA_PREFIX.test(s)) return "'" + s;
  return s;
}

function cellText_(v) {
  if (v == null) return "";
  // Ô lỡ bị định dạng ngày/giờ → đưa về chuỗi ISO
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return isNaN(v.getTime()) ? "" : v.toISOString();
  }
  var s = String(v);
  // Bỏ dấu nháy đơn mà escCell_ đã thêm (chỉ khi ký tự kế tiếp là ký tự công thức)
  if (s.length >= 2 && s.charAt(0) === "'" && FORMULA_PREFIX.test(s.slice(1))) {
    return s.slice(1);
  }
  return s;
}

/* ============================================================
   LÀM SẠCH & KIỂM TRA DỮ LIỆU
   ============================================================ */

function sanitizeId_(v) {
  return String(v == null ? "" : v).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

function cleanLine_(v) {
  return String(v == null ? "" : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanMsg_(v) {
  return String(v == null ? "" : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanPhone_(v) {
  var s = cleanLine_(v);
  if (!s) return "";
  if (s.length > 24) throw userError_("Số điện thoại quá dài (tối đa 24 ký tự).");
  if (!/^[0-9+().\-\s]+$/.test(s)) {
    throw userError_("Số điện thoại chỉ gồm chữ số và các ký tự + ( ) - .");
  }
  var digits = s.replace(/\D+/g, "");
  if (digits.length < 9 || digits.length > 15) {
    throw userError_("Số điện thoại phải có từ 9 đến 15 chữ số.");
  }
  return s;
}

function cleanEmail_(v) {
  var s = cleanLine_(v);
  if (!s) return "";
  if (s.length > 120) throw userError_("Gmail tối đa 120 ký tự.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw userError_("Gmail chưa đúng định dạng.");
  return s;
}

function cleanRel_(v) {
  var s = cleanLine_(v);
  return REL_OPTIONS.indexOf(s) >= 0 ? s : "Khác";
}

function cleanAttend_(v) {
  var s = cleanLine_(v);
  // Kiểm tra "chưa" trước: "Chưa chắc, sẽ báo lại" cũng chứa chữ "chắc".
  if (/ch[ưu]a/i.test(s)) return ATTEND_MAYBE;
  if (/ch[ắa]c/i.test(s)) return ATTEND_YES;
  throw userError_("Xác nhận tham dự không hợp lệ.");
}

function cleanPlus_(v) {
  var n = parseInt(v, 10);
  if (isNaN(n) || !isFinite(n) || n < 0) return "0";
  return String(Math.min(Math.floor(n), MAX_GUESTS));
}

function normalizeAt_(v, fallback) {
  var s = cleanLine_(v);
  if (!s || s.length > 40) return fallback;
  var d = new Date(s);
  if (isNaN(d.getTime())) return fallback;
  var t = d.getTime();
  // Chỉ chấp nhận mốc thời gian hợp lý (từ 2020 đến tối đa 1 năm tới)
  var min = Date.UTC(2020, 0, 1);
  var max = Date.now() + 366 * 24 * 3600 * 1000;
  if (t < min || t > max) return fallback;
  return d.toISOString();
}

/* ============================================================
   TIỆN ÍCH PHẢN HỒI
   ============================================================ */

function parseInput_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== "string" || !e.postData.contents) {
    return { error: "Thiếu dữ liệu gửi lên." };
  }
  var raw = e.postData.contents;
  if (raw.length > MAX_BODY_CHARS) return { error: "Dữ liệu gửi lên quá lớn." };
  var data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    return { error: "Dữ liệu gửi lên không phải JSON hợp lệ." };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Dữ liệu gửi lên không hợp lệ." };
  }
  return { data: data };
}

function userError_(message) {
  var err = new Error(message);
  err.userFacing = true;
  return err;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================
   GMAIL REMINDER — NHẮC LỊCH TRƯỚC 24 GIỜ
   ============================================================ */

/** Menu tiện ích trong Google Sheet (chỉ hiện khi mở Sheet). */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("Thiệp tốt nghiệp")
      .addItem("Gửi nhắc lịch ngay (chưa gửi)", "menuSendPendingReminders")
      .addItem("Gửi email thử cho chính tôi", "menuSendTestReminder")
      .addSeparator()
      .addItem("Bật nhắc tự động (trước 24 giờ)", "menuSetupReminder")
      .addItem("Tắt nhắc tự động", "menuRemoveReminder")
      .addToUi();
  } catch (err) { /* bỏ qua khi chạy không có giao diện */ }
}

function menuSetupReminder() {
  var ui = SpreadsheetApp.getUi();
  try {
    var count = setupReminderTrigger();
    ui.alert("Đã bật nhắc lịch tự động.\n\n• Gửi đúng " + REMINDER_HOURS_BEFORE + " giờ trước lễ (" + formatEventMoment_(new Date(new Date(EVENT_ISO).getTime() - REMINDER_HOURS_BEFORE * 3600000)) + ") và kiểm tra lại mỗi giờ.\n• Mỗi khách \"Chắc chắn sẽ đến\" có Gmail hợp lệ nhận đúng 1 email, không gửi trùng.");
  } catch (err) {
    ui.alert("Không bật được nhắc lịch: " + (err && err.message ? err.message : err));
  }
}

function menuRemoveReminder() {
  var ui = SpreadsheetApp.getUi();
  try {
    removeReminderTrigger();
    ui.alert("Đã tắt nhắc lịch tự động.");
  } catch (err) {
    ui.alert("Không tắt được: " + (err && err.message ? err.message : err));
  }
}

function menuSendTestReminder() {
  var ui = SpreadsheetApp.getUi();
  try {
    var to = Session.getActiveUser().getEmail();
    if (!to) throw userError_("Không xác định được Gmail của tài khoản đang chạy.");
    var sample = { name: "Quý khách", rel: "Bạn bè", plus: "1", attend: ATTEND_YES, email: to };
    var msg = buildReminderEmail_(sample, new Date(EVENT_ISO).getTime());
    var mail = {
      to: to,
      subject: "[Thử] " + msg.subject,
      body: msg.text,
      htmlBody: msg.html,
      name: SENDER_NAME
    };
    if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
    MailApp.sendEmail(mail);
    ui.alert("Đã gửi email thử tới " + to + ".\nMở Gmail để xem trước giao diện.");
  } catch (err) {
    ui.alert("Không gửi được email thử: " + (err && err.message ? err.message : err));
  }
}

function menuSendPendingReminders() {
  var ui = SpreadsheetApp.getUi();
  try {
    var pre = sendReminders_({ requireWindow: false, dryRun: true });
    if (!pre.sent) {
      ui.alert("Không có khách nào cần gửi nhắc lịch.\n(Chỉ gửi cho khách \"Chắc chắn sẽ đến\", có Gmail hợp lệ và chưa được nhắc.)");
      return;
    }
    var answer = ui.alert(
      "Gửi nhắc lịch",
      "Sẽ gửi " + pre.sent + " email nhắc lịch tới khách đã xác nhận tham dự và chưa được nhắc.\nTiếp tục?",
      ui.ButtonSet.YES_NO
    );
    if (answer !== ui.Button.YES) return;
    var res = sendReminders_({ requireWindow: false });
    var text = "Đã gửi: " + res.sent + " email.";
    if (res.failed) text += "\nLỗi: " + res.failed + " email." + (res.errors.length ? "\n" + res.errors.slice(0, 3).join("\n") : "");
    ui.alert(text);
  } catch (err) {
    ui.alert("Không gửi được nhắc lịch: " + (err && err.message ? err.message : err));
  }
}

/**
 * Bật nhắc lịch tự động: 1 trigger đúng mốc (giờ lễ − 24h) + 1 trigger kiểm tra mỗi giờ.
 * Có thể gọi trực tiếp trong Apps Script editor hoặc từ menu trong Sheet.
 */
function setupReminderTrigger() {
  removeReminderTriggers_();
  var eventMs = new Date(EVENT_ISO).getTime();
  if (!isFinite(eventMs)) throw userError_("EVENT_ISO không hợp lệ: " + EVENT_ISO);
  var remindMs = eventMs - REMINDER_HOURS_BEFORE * 3600000;
  var created = 0;
  if (remindMs > Date.now()) {
    ScriptApp.newTrigger("sendDueReminders").timeBased().at(new Date(remindMs)).create();
    created++;
  }
  ScriptApp.newTrigger("sendDueReminders").timeBased().everyHours(1).create();
  created++;
  return created;
}

/** Xoá các trigger nhắc lịch đã tạo (không đụng trigger khác của script). */
function removeReminderTrigger() {
  removeReminderTriggers_();
}

function removeReminderTriggers_() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "sendDueReminders") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
}

/** Trigger gọi hàm này mỗi giờ: chỉ gửi khi đã vào khung 24 giờ trước lễ. */
function sendDueReminders() {
  var result = sendReminders_({ requireWindow: true });
  try { console.log("Nhắc lịch Gmail: " + JSON.stringify(result)); } catch (err) { /* bỏ qua */ }
  return result;
}

/**
 * Gửi email nhắc tới khách đã xác nhận tham dự, chưa được nhắc.
 * opts.requireWindow = true  → chỉ gửi trong khoảng [giờ lễ − 24h, giờ lễ)
 * opts.dryRun = true         → chỉ đếm, không gửi
 */
function sendReminders_(opts) {
  opts = opts || {};
  var now = Date.now();
  var eventMs = new Date(EVENT_ISO).getTime();
  if (!isFinite(eventMs)) throw userError_("EVENT_ISO không hợp lệ: " + EVENT_ISO);
  var windowStart = eventMs - REMINDER_HOURS_BEFORE * 3600000;

  if (opts.requireWindow !== false) {
    if (now < windowStart) {
      return { ok: true, sent: 0, failed: 0, skipped: 0, errors: [], note: "Chưa đến khung nhắc lịch." };
    }
    if (now >= eventMs) {
      return { ok: true, sent: 0, failed: 0, skipped: 0, errors: [], note: "Sự kiện đã bắt đầu, không gửi nhắc nữa." };
    }
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT_MS)) {
    throw userError_("Máy chủ đang bận, lần chạy sau sẽ tự gửi tiếp.");
  }
  try {
    var sh = getSheet_();
    var sent = 0, failed = 0, skipped = 0, errors = [];
    var last = sh.getLastRow();
    var values = last >= 2 ? sh.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];
    for (var i = 0; i < values.length; i++) {
      var row = valuesToRow_(values[i]);
      if (!row.id && !row.name) continue;
      if (row.attend !== ATTEND_YES || !isValidEmail_(row.email) || row.remindedAt) {
        skipped++;
        continue;
      }
      if (opts.dryRun) { sent++; continue; }
      try {
        var msg = buildReminderEmail_(row, eventMs);
        var mail = {
          to: row.email,
          subject: msg.subject,
          body: msg.text,
          htmlBody: msg.html,
          name: SENDER_NAME
        };
        if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
        MailApp.sendEmail(mail);

        // Đánh dấu ngay tại đúng dòng vừa gửi (cột cuối = remindedAt).
        sh.getRange(i + 2, HEADERS.length).setNumberFormat("@").setValue(new Date().toISOString());
        sent++;
        Utilities.sleep(300);
      } catch (mailErr) {
        failed++;
        errors.push(row.email + ": " + (mailErr && mailErr.message ? mailErr.message : mailErr));
        console.error("Gửi nhắc lỗi cho " + row.email + ": " + (mailErr && mailErr.stack ? mailErr.stack : mailErr));
      }
    }
    return { ok: true, sent: sent, failed: failed, skipped: skipped, errors: errors };
  } finally {
    try { lock.releaseLock(); } catch (releaseErr) { /* bỏ qua */ }
  }
}

function isValidEmail_(v) {
  var s = String(v == null ? "" : v).trim();
  return s.length > 0 && s.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function formatEventMoment_(date) {
  return Utilities.formatDate(date, TIMEZONE, "HH:mm 'ngày' dd/MM/yyyy");
}

function buildCalendarUrl_(eventMs) {
  var start = Utilities.formatDate(new Date(eventMs), "UTC", "yyyyMMdd'T'HHmmss'Z'");
  var end = Utilities.formatDate(new Date(eventMs + EVENT_DURATION_MINUTES * 60000), "UTC", "yyyyMMdd'T'HHmmss'Z'");
  return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    "&text=" + encodeURIComponent(EVENT_TITLE) +
    "&dates=" + start + "/" + end +
    "&details=" + encodeURIComponent("Lễ tốt nghiệp của " + GRADUATE_NAME + ". Thiệp mời: " + INVITATION_URL) +
    "&location=" + encodeURIComponent(EVENT_VENUE_NAME + ", " + EVENT_VENUE_ADDRESS);
}

function escapeHtml_(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function reminderGreeting_(name, rel) {
  if (rel === "Thầy cô") return "Kính gửi " + name + ",";
  if (rel === "Gia đình") return "Thân gửi " + name + ",";
  return "Chào " + name + ",";
}

/** Tạo subject + HTML + plain-text cho email nhắc lịch. */
function buildReminderEmail_(row, eventMs) {
  var name = String(row.name || "Quý khách").trim() || "Quý khách";
  var rel = String(row.rel || "").trim();
  var plus = Math.max(0, parseInt(row.plus, 10) || 0);
  var safeName = escapeHtml_(name);
  var greeting = reminderGreeting_(name, rel);
  var safeGreeting = escapeHtml_(greeting);
  var safeTitle = escapeHtml_(EVENT_TITLE);
  var safeDate = escapeHtml_(EVENT_DATE_LABEL);
  var safeTime = escapeHtml_(EVENT_TIME_LABEL);
  var safeVenue = escapeHtml_(EVENT_VENUE_NAME);
  var safeAddress = escapeHtml_(EVENT_VENUE_ADDRESS);
  var safeMaps = escapeHtml_(EVENT_MAPS_URL);
  var safeInvite = escapeHtml_(INVITATION_URL);
  var calUrl = escapeHtml_(buildCalendarUrl_(eventMs));
  var hours = REMINDER_HOURS_BEFORE;

  var subject = "Nhắc hẹn " + hours + " giờ: " + EVENT_TITLE + " · " + EVENT_TIME_LABEL + ", " + EVENT_DATE_LABEL;
  var preheader = "Còn " + hours + " giờ nữa là đến " + EVENT_TITLE + " lúc " + EVENT_TIME_LABEL + ", " + EVENT_DATE_LABEL + " tại " + EVENT_VENUE_NAME + ".";
  var plusNoteText = plus > 0 ? "Quý khách đã đăng ký đi cùng " + plus + " người." : "";

  var text = [
    greeting,
    "",
    "Chỉ còn " + hours + " giờ nữa là đến " + EVENT_TITLE + ".",
    "Cảm ơn " + name + " đã xác nhận tham dự. Dưới đây là thông tin buổi lễ:",
    "",
    "  • Thời gian: " + EVENT_TIME_LABEL + " · " + EVENT_DATE_LABEL,
    "  • Địa điểm: " + EVENT_VENUE_NAME,
    "  • Địa chỉ: " + EVENT_VENUE_ADDRESS,
    "  • Bản đồ: " + EVENT_MAPS_URL,
    "  • Thiệp mời: " + INVITATION_URL,
    plusNoteText ? "  • " + plusNoteText : "",
    "",
    "Quý khách vui lòng có mặt đúng giờ để buổi lễ diễn ra trọn vẹn.",
    "Hẹn gặp quý khách tại buổi lễ!",
    "",
    GRADUATE_NAME
  ].join("\n").replace(/\n{3,}/g, "\n\n");

  var plusRow = plus > 0
    ? '<tr><td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#9A7A24;font-weight:bold;vertical-align:top;width:118px;">Đi cùng</td>' +
      '<td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:15px;line-height:1.5;color:#22201B;">' + plus + ' người</td></tr>'
    : '';

  var html =
    '<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escapeHtml_(subject) + '</title></head>' +
    '<body style="margin:0;padding:0;background-color:#F3EDDF;">' +
    '<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:#F3EDDF;">' + escapeHtml_(preheader) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3EDDF;">' +
    '<tr><td align="center" style="padding:28px 12px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#FFFDF8;border:1px solid #E7DCC3;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#22201B;">' +

    /* Header */
    '<tr><td style="background-color:#173F2A;padding:34px 32px 30px;text-align:center;border-bottom:4px solid #B8912F;">' +
      '<div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#F1D58A;font-weight:bold;">Thiệp mời tốt nghiệp · Nhắc hẹn</div>' +
      '<div style="margin-top:14px;font-family:Georgia,\'Times New Roman\',serif;font-size:28px;line-height:1.25;color:#FFFFFF;font-weight:normal;">' + safeTitle + '</div>' +
      '<div style="margin:14px auto 0;width:56px;height:2px;background-color:#B8912F;"></div>' +
      '<div style="margin-top:14px;font-size:14px;letter-spacing:1px;color:#E8DFC8;">' + safeTime + ' · ' + safeDate + '</div>' +
    '</td></tr>' +

    /* Nội dung */
    '<tr><td style="padding:30px 32px 26px;">' +
      '<p style="margin:0 0 12px;font-size:18px;line-height:1.45;color:#173F2A;font-weight:bold;">' + safeGreeting + '</p>' +
      '<p style="margin:0 0 10px;font-size:15px;line-height:1.7;color:#3A362E;">Chỉ còn <strong style="color:#173F2A;">' + hours + ' giờ</strong> nữa là đến <strong>' + safeTitle + '</strong>.</p>' +
      '<p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#3A362E;">Cảm ơn <strong>' + safeName + '</strong> đã xác nhận tham dự. Dưới đây là thông tin buổi lễ để quý khách tiện theo dõi:</p>' +

      /* Khung thông tin */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FBF6EA;border-left:4px solid #B8912F;border-radius:10px;">' +
      '<tr><td style="padding:18px 20px;">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
          '<tr><td style="padding:0 0 9px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#9A7A24;font-weight:bold;vertical-align:top;width:118px;">Thời gian</td>' +
          '<td style="padding:0 0 9px;font-size:15px;line-height:1.5;color:#22201B;"><strong>' + safeTime + '</strong> · ' + safeDate + '</td></tr>' +
          '<tr><td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#9A7A24;font-weight:bold;vertical-align:top;width:118px;">Địa điểm</td>' +
          '<td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:15px;line-height:1.5;color:#22201B;"><strong>' + safeVenue + '</strong></td></tr>' +
          '<tr><td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#9A7A24;font-weight:bold;vertical-align:top;width:118px;">Địa chỉ</td>' +
          '<td style="padding:9px 0 0;border-top:1px solid #EADFC6;font-size:15px;line-height:1.5;color:#22201B;">' + safeAddress + '</td></tr>' +
          plusRow +
        '</table>' +
      '</td></tr></table>' +

      /* Nút hành động */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td align="center">' +
        '<a href="' + safeMaps + '" target="_blank" rel="noopener" style="display:inline-block;background-color:#173F2A;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:bold;letter-spacing:.4px;padding:13px 28px;border-radius:999px;">Mở Google Maps</a>' +
        '<div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>' +
        '<a href="' + safeInvite + '" target="_blank" rel="noopener" style="display:inline-block;background-color:#FFFDF8;color:#173F2A;text-decoration:none;font-size:14px;font-weight:bold;letter-spacing:.4px;padding:12px 28px;border:1px solid #B8912F;border-radius:999px;">Xem lại thiệp mời</a>' +
      '</td></tr></table>' +
      '<p style="margin:18px 0 0;text-align:center;font-size:13px;line-height:1.6;"><a href="' + calUrl + '" target="_blank" rel="noopener" style="color:#8A6A1F;text-decoration:underline;font-weight:bold;">+ Thêm vào Google Calendar</a></p>' +
      '<p style="margin:20px 0 0;text-align:center;font-size:13px;line-height:1.65;color:#6B6558;">Quý khách vui lòng có mặt đúng giờ để buổi lễ diễn ra trọn vẹn.' + (plus > 0 ? '<br>' + escapeHtml_(plusNoteText) : '') + '</p>' +
      '<p style="margin:22px 0 0;text-align:center;font-size:16px;line-height:1.5;color:#173F2A;font-weight:bold;">Hẹn gặp quý khách tại buổi lễ!</p>' +
      '<p style="margin:6px 0 0;text-align:center;font-family:Georgia,\'Times New Roman\',serif;font-size:22px;font-style:italic;color:#B8912F;">' + escapeHtml_(GRADUATE_NAME) + '</p>' +
    '</td></tr>' +

    /* Footer */
    '<tr><td style="background-color:#F7F1E3;padding:18px 32px;border-top:1px solid #EADFC6;text-align:center;">' +
      '<p style="margin:0;font-size:12px;line-height:1.65;color:#6B6558;">Email nhắc hẹn được gửi tự động đến quý khách vì đã xác nhận tham dự lễ tốt nghiệp của ' + escapeHtml_(GRADUATE_NAME) + '.<br>Nếu cần thay đổi thông tin, quý khách vui lòng trả lời email này.</p>' +
    '</td></tr>' +

    '</table></td></tr></table></body></html>';

  return { subject: subject, text: text, html: html };
}
