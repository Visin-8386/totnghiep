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

/** Giới hạn an toàn. */
var MAX_ROWS = 5000;
var MAX_BODY_CHARS = 64 * 1024;
var LOCK_WAIT_MS = 25000;

/* ============================================================
   HẰNG SỐ NỘI BỘ
   ============================================================ */

var HEADERS = ["id", "at", "name", "rel", "attend", "plus", "phone", "email", "msg", "receivedAt"];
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

  var id, at, updated;
  if (existingRow > 0) {
    // Sửa phiếu đã có (cùng id): giữ nguyên thời điểm gửi ban đầu.
    var existing = readRowAt_(sh, existingRow);
    id = existing.id || clientId;
    at = existing.at || now;
    updated = true;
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
    receivedAt: now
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
    sh.getRange("A:J").setNumberFormat("@");
    sh.setFrozenRows(1);
    return sh;
  }

  // Tab đã có dữ liệu: bắt buộc đúng hàng tiêu đề để tránh ghi nhầm cột.
  var header = sh.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  for (var i = 0; i < HEADERS.length; i++) {
    if (String(header[i] == null ? "" : header[i]).trim() !== HEADERS[i]) {
      throw userError_('Trang tính "' + SHEET_NAME + '" không đúng mẫu cột. Hãy dùng tab trống mới (script sẽ tự tạo cột) hoặc đổi SHEET_NAME trong Code.gs.');
    }
  }
  return sh;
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
    escCell_(row.receivedAt)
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
    receivedAt: cellText_(r[9])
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
