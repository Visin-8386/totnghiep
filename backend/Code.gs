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
 *        → { ok, id, updated, row, reminderSent } (công khai; "website" là bẫy bot)
 *   { action: "list", token }            → { ok, rows: [...] }
 *   { action: "delete", token, id }      → { ok, deleted, id }
 *   Lỗi: { ok: false, error: "..." }     (HTTP vẫn là 200 do ContentService)
 *
 * NHẮC LỊCH QUA GMAIL (tự động trước 24 giờ):
 *   - Chạy hàm setupReminderTrigger() một lần (hoặc menu "Thiệp tốt nghiệp" trong Sheet)
 *     để tạo trigger gửi nhắc. Mỗi khách "Chắc chắn sẽ đến" có Gmail hợp lệ sẽ nhận
 *     đúng 1 email nhắc (đánh dấu ở cột remindedAt), không gửi trùng.
 *   - Khách xác nhận/sửa phiếu trong vòng 24 giờ trước lễ (chắc chắn đến, Gmail hợp lệ,
 *     chưa được nhắc) được gửi email nhắc NGAY khi lưu phiếu; phản hồi có reminderSent=true.
 *     Ngoài khung 24 giờ, trigger kiểm tra mỗi giờ sẽ gửi khi đến hạn.
 *   - Hàm sendDueReminders() do trigger gọi; sendReminders_({requireWindow:false})
 *     dùng khi muốn gửi ngay (menu trong Sheet).
 *
 * THƯ MỜI HÀNG LOẠT QUA GMAIL (tab "Khách mời"):
 *   - Tab "Khách mời" (tự tạo): name, rel, email, sentAt.
 *   - Menu "Thiệp tốt nghiệp" → gửi thử cho chính tôi / gửi khách chưa gửi /
 *     gửi lại tất cả. Mỗi dòng hợp lệ nhận 1 thư mời (đánh dấu sentAt);
 *     gửi lại khi cần thì dùng mục "Gửi lại thư mời cho tất cả khách".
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
var EVENT_ISO = "2027-01-15T09:00:00+07:00";

/** Gửi nhắc trước bao nhiêu giờ so với giờ hẹn (mặc định 24 giờ). */
var REMINDER_HOURS_BEFORE = 24;

/** Thời lượng dự kiến của lễ (phút) — dùng cho nút "Thêm vào Google Calendar". */
var EVENT_DURATION_MINUTES = 120;

var EVENT_TITLE = "Lễ tốt nghiệp của Lê Hoàng";
var GRADUATE_NAME = "Lê Hoàng";
var EVENT_DATE_LABEL = "Thứ Sáu, 15/01/2027";
var EVENT_TIME_LABEL = "09:00";
var EVENT_ARRIVAL_TIME = "09:00";
var EVENT_ARRIVAL_LABEL = "Đón khách " + EVENT_ARRIVAL_TIME;
var EVENT_DRESS_CODE = "Trang phục lịch sự";
var CONTACT_NAME = "Lê Hoàng";
var CONTACT_PHONE = "0909721206";
var CONTACT_PHONE_DISPLAY = "0909 721 206";
var EVENT_VENUE_NAME = "HUTECH — Khu E";
var EVENT_VENUE_ADDRESS = "Đại học Công nghệ TP.HCM (HUTECH) — Khu E";
var EVENT_MAPS_URL = "https://maps.app.goo.gl/mHEHDEuCUNYWUnF16";
var INVITATION_URL = "https://visin-8386.github.io/totnghiep/";

/* ---------- THƯ MỜI GỬI HÀNG LOẠT QUA GMAIL (tab "Khách mời") ---------- */

/** Tên tab danh sách khách nhận thư mời (tự tạo kèm tiêu đề cột khi chạy lần đầu). */
var GUESTS_SHEET_NAME = "Khách mời";

/** Các cột của tab khách mời: họ tên, quan hệ, Gmail, thời điểm đã gửi (script tự đánh dấu). */
var GUEST_HEADERS = ["name", "rel", "email", "sentAt"];

/** Dòng học vị hiển thị dưới tên Lê Hoàng trong thư mời. */
var GRADUATE_DEGREE_LINE = "Tân cử nhân Công nghệ thông tin";

/** Dòng trường học hiển thị dưới địa điểm trong thư mời (gọn, không lặp "HUTECH — Khu E"). */
var INVITE_SCHOOL_LINE = "Đại học Công nghệ TP.HCM";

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

/**
 * Chống lạm dụng trang công khai (đếm bằng CacheService, không cần cài đặt thêm):
 *  - Mỗi khách thật chỉ gửi 1 phiếu; các giới hạn dưới đây chỉ chặn kẻ phá hoại
 *    bơm hàng loạt phiếu rác hoặc lợi dụng máy chủ để gửi email rác.
 */
var MAX_NEW_ROWS_PER_10MIN = 30;
var MAX_NEW_ROWS_PER_HOUR = 150;
var MAX_REMINDER_EMAILS_PER_HOUR = 40;

/* ============================================================
   HẰNG SỐ NỘI BỘ
   ============================================================ */

var HEADERS = ["id", "at", "name", "rel", "attend", "plus", "phone", "email", "msg", "receivedAt", "remindedAt"];
/** Mẫu cột phiên bản cũ (10 cột, chưa có remindedAt) — tự động nâng cấp khi mở Sheet cũ. */
var LEGACY_HEADERS = ["id", "at", "name", "rel", "attend", "plus", "phone", "email", "msg", "receivedAt"];
/** Chỉ nhận 1 địa chỉ email đơn: chặn dấu phẩy / ngoặc nhọn gửi nhiều người nhận qua MailApp. */
var EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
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
      return json_({ ok: true, spam: true, id: "", updated: false, reminderSent: false });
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
  var clientAt = normalizeAt_(data.at, "");
  var now = new Date().toISOString();
  var sh = getSheet_();
  var existingRow = clientId ? findRowIndex_(sh, clientId) : -1;
  var existing = null;
  if (existingRow > 0) {
    existing = readRowAt_(sh, existingRow);
    // Chỉ cho sửa phiếu khi trình khách còn nhớ đúng thời điểm tạo phiếu ban đầu (at).
    // Người khác dù đoán được id cũng không ghi đè được phiếu của khách.
    if (!sameInstant_(existing.at, clientAt)) {
      existingRow = -1;
      existing = null;
      clientId = "";
    }
  }

  var id, at, updated, remindedAt = "";
  if (existingRow > 0 && existing) {
    // Sửa phiếu đã có (cùng id + đúng at): giữ nguyên thời điểm gửi ban đầu.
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
    throttleNewRow_();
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
  var targetRow;

  if (existingRow > 0) {
    targetRow = existingRow;
    sh.getRange(targetRow, 1, 1, HEADERS.length).setNumberFormat("@").setValues([values]);
  } else {
    targetRow = Math.max(sh.getLastRow() + 1, 2);
    sh.getRange(targetRow, 1, 1, HEADERS.length).setNumberFormat("@").setValues([values]);
  }

  // Khách xác nhận/sửa phiếu ngay trong khung 24 giờ trước lễ: gửi nhắc ngay,
  // không chờ trigger giờ. Đang giữ script lock của doPost nên không gọi sendReminders_.
  var reminderSent = false;
  var eventMs = new Date(EVENT_ISO).getTime();
  var nowMs = Date.now();
  if (isReminderEligible_(row, eventMs, nowMs, true) &&
      !emailAlreadyReminded_(sh, row.email) && takeReminderBudget_()) {
    try {
      var mailMsg = buildReminderEmail_(row, eventMs, nowMs);
      var mail = {
        to: row.email,
        subject: mailMsg.subject,
        body: mailMsg.text,
        htmlBody: mailMsg.html,
        name: SENDER_NAME
      };
      if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
      MailApp.sendEmail(mail);
      reminderSent = true;
      // Ghi dấu đã nhắc tách riêng: lỗi Sheet không được tính là lỗi gửi mail,
      // nhưng vẫn log rõ để biết phiếu có thể được nhắc lại ở lần chạy sau.
      try {
        row.remindedAt = markReminded_(sh, row.id) || row.remindedAt;
      } catch (markErr) {
        console.error("Đánh dấu remindedAt lỗi cho " + row.email + ": " + (markErr && markErr.stack ? markErr.stack : markErr));
      }
    } catch (mailErr) {
      // Lỗi gửi mail không được làm hỏng việc lưu RSVP.
      console.error("Gửi nhắc ngay lỗi cho " + row.email + ": " + (mailErr && mailErr.stack ? mailErr.stack : mailErr));
    }
  }
  return { ok: true, id: id, updated: updated, reminderSent: reminderSent };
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
  if (!EMAIL_RE.test(s)) throw userError_("Gmail chưa đúng định dạng.");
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

/** So sánh 2 mốc thời gian (chuỗi ISO / đối tượng Date) theo cùng một thời điểm. */
function sameInstant_(a, b) {
  var ta = new Date(String(a == null ? "" : a)).getTime();
  var tb = new Date(String(b == null ? "" : b)).getTime();
  return isFinite(ta) && isFinite(tb) && ta === tb;
}

/* ============================================================
   CHỐNG LẠM DỤNG (giới hạn tần suất bằng CacheService)
   ============================================================ */

/** Tăng bộ đếm theo khóa, trả về giá trị sau khi tăng. Cache lỗi thì trả 0 (không chặn khách thật). */
function cacheBump_(key, ttlSeconds) {
  try {
    var cache = CacheService.getScriptCache();
    var cur = parseInt(cache.get(key), 10) || 0;
    cur++;
    cache.put(key, String(cur), ttlSeconds);
    return cur;
  } catch (err) {
    return 0;
  }
}

/** Chặn bơm phiếu rác: tối đa MAX_NEW_ROWS_PER_10MIN mỗi 10 phút và MAX_NEW_ROWS_PER_HOUR mỗi giờ. */
function throttleNewRow_() {
  var nowMs = Date.now();
  var key1h = "rsvp_new1h_" + Math.floor(nowMs / 3600000);
  var key10 = "rsvp_new10_" + Math.floor(nowMs / 600000);
  if (cacheBump_(key1h, 7200) > MAX_NEW_ROWS_PER_HOUR ||
      cacheBump_(key10, 900) > MAX_NEW_ROWS_PER_10MIN) {
    throw userError_("Hệ thống đang nhận nhiều phiếu đăng ký, vui lòng thử lại sau ít phút.");
  }
}

/** Lấy 1 lượt trong hạn mức gửi email nhắc mỗi giờ (trả false nếu đã hết lượt). */
function takeReminderBudget_() {
  var key = "rsvp_remind1h_" + Math.floor(Date.now() / 3600000);
  return cacheBump_(key, 7200) <= MAX_REMINDER_EMAILS_PER_HOUR;
}

/** Đã có phiếu nào dùng đúng Gmail này và đã được nhắc chưa (tránh gửi trùng 1 địa chỉ). */
function emailAlreadyReminded_(sh, email) {
  var target = String(email == null ? "" : email).trim().toLowerCase();
  if (!target) return false;
  var last = sh.getLastRow();
  if (last < 2) return false;
  var values = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var r = valuesToRow_(values[i]);
    if (String(r.email || "").trim().toLowerCase() === target && String(r.remindedAt || "").trim()) return true;
  }
  return false;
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
      .addItem("Gửi thư mời thử cho chính tôi", "menuSendTestInvitation")
      .addItem("Gửi thử thư mời tới 1 khách (không tính lượt)", "menuSendTestInvitationToGuest")
      .addItem("Gửi thư mời cho khách chưa gửi", "menuSendPendingInvitations")
      .addItem("Gửi lại thư mời cho tất cả khách", "menuSendAllInvitations")
      .addSeparator()
      .addItem("Gửi nhắc lịch thử cho chính tôi", "menuSendTestReminder")
      .addItem("Gửi thử nhắc lịch tới 1 khách (không tính lượt)", "menuSendTestReminderToGuest")
      .addItem("Gửi nhắc lịch ngay (chưa gửi)", "menuSendPendingReminders")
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
    ui.alert("Đã bật nhắc lịch tự động.\n\n• Gửi đúng " + REMINDER_HOURS_BEFORE + " giờ trước lễ (" + formatEventMoment_(new Date(new Date(EVENT_ISO).getTime() - REMINDER_HOURS_BEFORE * 3600000)) + ") và kiểm tra lại mỗi giờ.\n• Khách xác nhận/sửa phiếu trong vòng " + REMINDER_HOURS_BEFORE + " giờ trước lễ sẽ được gửi nhắc ngay lúc lưu phiếu.\n• Mỗi khách \"Chắc chắn sẽ đến\" có Gmail hợp lệ nhận đúng 1 email, không gửi trùng.");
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
    var eventMs = new Date(EVENT_ISO).getTime();
    if (!isFinite(eventMs)) throw userError_("EVENT_ISO không hợp lệ: " + EVENT_ISO);
    var msg = buildReminderEmail_(sample, eventMs, eventMs - REMINDER_HOURS_BEFORE * 3600000);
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
 * Một khách có đủ điều kiện nhận email nhắc lúc nowMs hay không:
 * "Chắc chắn sẽ đến", Gmail hợp lệ, chưa được nhắc.
 * enforceWindow = true → chỉ gửi trong khoảng [giờ lễ − 24h, giờ lễ)
 * (dùng cho trigger và gửi ngay lúc lưu phiếu); false → gửi thủ công không chờ khung giờ.
 */
function isReminderEligible_(row, eventMs, nowMs, enforceWindow) {
  if (!row) return false;
  if (row.attend !== ATTEND_YES) return false;
  if (!isValidEmail_(row.email)) return false;
  if (String(row.remindedAt == null ? "" : row.remindedAt).trim()) return false;
  if (!isFinite(eventMs) || !isFinite(nowMs)) return false;
  if (enforceWindow === false) return true;
  var windowStart = eventMs - REMINDER_HOURS_BEFORE * 3600000;
  return nowMs >= windowStart && nowMs < eventMs;
}

/**
 * Gửi email nhắc tới khách đã xác nhận tham dự, chưa được nhắc.
 * opts.requireWindow = true  → chỉ gửi trong khoảng [giờ lễ − 24h, giờ lễ)
 * opts.dryRun = true         → chỉ đếm, không gửi
 */
function sendReminders_(opts) {
  opts = opts || {};
  var now = Date.now();
  var enforceWindow = opts.requireWindow !== false;
  var eventMs = new Date(EVENT_ISO).getTime();
  if (!isFinite(eventMs)) throw userError_("EVENT_ISO không hợp lệ: " + EVENT_ISO);
  var windowStart = eventMs - REMINDER_HOURS_BEFORE * 3600000;

  if (enforceWindow) {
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
    // Lấy lại thời điểm sau khi chờ lock: tránh bỏ sót cả lô nếu chờ lâu.
    now = Date.now();
    if (enforceWindow && (now < windowStart || now >= eventMs)) {
      return { ok: true, sent: 0, failed: 0, skipped: 0, errors: [], note: "Ngoài khung nhắc lịch sau khi chờ khoá." };
    }
    var sh = getSheet_();
    var sent = 0, failed = 0, skipped = 0, errors = [];
    var last = sh.getLastRow();
    var values = last >= 2 ? sh.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];
    // Gmail nào đã được nhắc (ở bất kỳ dòng nào) thì không gửi thêm lần nữa.
    var remindedEmails = {};
    for (var k = 0; k < values.length; k++) {
      var rk = valuesToRow_(values[k]);
      var ek = String(rk.email || "").trim().toLowerCase();
      if (ek && String(rk.remindedAt || "").trim()) remindedEmails[ek] = true;
    }
    for (var i = 0; i < values.length; i++) {
      var row = valuesToRow_(values[i]);
      if (!row.id && !row.name) continue;
      var emailKey = String(row.email || "").trim().toLowerCase();
      var rowNow = Date.now();
      if ((emailKey && remindedEmails[emailKey]) || !isReminderEligible_(row, eventMs, rowNow, enforceWindow)) {
        skipped++;
        continue;
      }
      if (opts.dryRun) { sent++; continue; }
      // Trigger tự động (enforceWindow): giới hạn số email mỗi giờ để kẻ xấu không lợi dụng
      // máy chủ làm nơi phát tán email rác; khách còn lại sẽ được gửi ở lượt trigger giờ sau.
      if (enforceWindow && !takeReminderBudget_()) {
        skipped++;
        continue;
      }
      try {
        var msg = buildReminderEmail_(row, eventMs, rowNow);
        var mail = {
          to: row.email,
          subject: msg.subject,
          body: msg.text,
          htmlBody: msg.html,
          name: SENDER_NAME
        };
        if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
        MailApp.sendEmail(mail);
        // Đánh dấu tại đúng dòng hiện tại của phiếu, tách khỏi lỗi gửi mail.
        try {
          markReminded_(sh, row.id);
        } catch (markErr) {
          console.error("Đánh dấu remindedAt lỗi cho " + row.email + ": " + (markErr && markErr.stack ? markErr.stack : markErr));
        }
        if (emailKey) remindedEmails[emailKey] = true;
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
  return s.length > 0 && s.length <= 120 && EMAIL_RE.test(s);
}

/**
 * Đánh dấu đã nhắc bằng cách tìm lại đúng dòng theo id ngay trước khi ghi,
 * tránh ghi nhầm dòng nếu Sheet bị sửa/xoá dòng tay trong lúc gửi mail.
 */
function markReminded_(sh, id) {
  var idx = findRowIndex_(sh, id);
  if (idx < 1) return "";
  var stamped = new Date().toISOString();
  sh.getRange(idx, HEADERS.length).setNumberFormat("@").setValue(stamped);
  return stamped;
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
    "&details=" + encodeURIComponent(EVENT_TITLE + ". " + EVENT_ARRIVAL_LABEL + ". Thiệp mời: " + INVITATION_URL) +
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

/** Định dạng thời gian còn lại ngắn gọn: "24 giờ", "23 giờ", "2 giờ 15 phút", "45 phút", "13 ngày 22 giờ". */
function formatRemaining_(eventMs, nowMs) {
  var diff = eventMs - nowMs;
  if (!isFinite(diff) || diff <= 0) return "0 phút";
  var totalMin = Math.max(1, Math.ceil(diff / 60000));
  if (totalMin > 1440) {
    var days = Math.floor(totalMin / 1440);
    var dayHours = Math.floor((totalMin % 1440) / 60);
    return days + " ngày" + (dayHours > 0 ? " " + dayHours + " giờ" : "");
  }
  var h = Math.floor(totalMin / 60);
  var m = totalMin % 60;
  if (h <= 0) return m + " phút";
  if (m === 0) return h + " giờ";
  return h + " giờ " + m + " phút";
}

/** Đại từ xưng hô trong email nhắc lịch (khớp giọng thư mời). */
function reminderPronoun_(rel) {
  var r = cleanLine_(rel);
  if (r === "Thầy cô") return "Thầy/Cô";
  if (r === "Bạn bè" || r === "Bạn bè cùng lớp") return "bạn";
  return "Quý khách";
}

/** Tạo subject + HTML + plain-text cho email nhắc lịch (mẫu vé mũ tốt nghiệp). */
function buildReminderEmail_(row, eventMs, nowMs) {
  if (!isFinite(eventMs)) eventMs = new Date(EVENT_ISO).getTime();
  if (nowMs == null || !isFinite(nowMs)) nowMs = Date.now();
  var name = String(row.name || "Quý khách").trim() || "Quý khách";
  var rel = String(row.rel || "").trim();
  var plus = Math.max(0, parseInt(row.plus, 10) || 0);
  var greeting = reminderGreeting_(name, rel);
  var safeGreeting = escapeHtml_(greeting);
  var pronoun = reminderPronoun_(rel);
  var safePronoun = escapeHtml_(pronoun);
  var safePronounCap = escapeHtml_(pronoun === "bạn" ? "Bạn" : pronoun);
  var safeTitle = escapeHtml_(EVENT_TITLE);
  var safeDate = escapeHtml_(EVENT_DATE_LABEL);
  var safeVenue = escapeHtml_(EVENT_VENUE_NAME);
  var safeSchool = escapeHtml_(INVITE_SCHOOL_LINE || EVENT_VENUE_ADDRESS);
  var safeMaps = escapeHtml_(EVENT_MAPS_URL);
  var safeInvite = escapeHtml_(INVITATION_URL);
  var calRaw = buildCalendarUrl_(eventMs);
  var calUrl = escapeHtml_(calRaw);
  var leftText = formatRemaining_(eventMs, nowMs);
  var safeLeft = escapeHtml_(leftText);
  var hoursLeft = (eventMs - nowMs) / 3600000;
  var isTomorrowMorning = hoursLeft > 20 && hoursLeft <= 28;
  var headlineHtml = isTomorrowMorning
    ? 'Hẹn bạn 9&nbsp;giờ<br>sáng&nbsp;mai'
    : 'Còn ' + safeLeft + '<br>nữa là đến lễ';
  var subject = isTomorrowMorning
    ? '9 giờ sáng mai: ' + EVENT_TITLE + ' (' + EVENT_DATE_LABEL + ')'
    : 'Nhắc hẹn ' + leftText + ': ' + EVENT_TITLE + ' · ' + EVENT_TIME_LABEL + ', ' + EVENT_DATE_LABEL;
  var safeSubject = escapeHtml_(subject);
  var preheader = EVENT_DATE_LABEL + ', ' + EVENT_VENUE_NAME + '. Bản đồ chỉ đường ở ngay trong email.';
  var safePreheader = escapeHtml_(preheader);
  var plusNoteText = plus > 0 ? pronoun + ' đã đăng ký đi cùng ' + plus + ' người.' : '';
  var plusHtml = plus > 0 ? '<br>' + escapeHtml_(plusNoteText) : '';
  var safeWeekday = escapeHtml_(String(EVENT_DATE_LABEL).split(",")[0].trim());
  var safeDay = escapeHtml_(Utilities.formatDate(new Date(eventMs), TIMEZONE, "d"));
  var safeMonth = escapeHtml_(Utilities.formatDate(new Date(eventMs), TIMEZONE, "M"));
  var safeArrival = escapeHtml_("Đón khách lúc " + EVENT_TIME_LABEL);
  var safeGradNbsp = escapeHtml_(GRADUATE_NAME).replace(/ /g, "&nbsp;");
  var greetingHtml = safeGreeting + ' cảm ơn ' + safePronoun + ' đã xác nhận tham dự. Rất mong được gặp ' + safePronoun + ' trong ngày vui này.';
  var contactRaw = String(CONTACT_PHONE || "").replace(/[^\d+]/g, "");
  var contactDigits = contactRaw.replace(/\D+/g, "");
  var contactDisplay = escapeHtml_(String(CONTACT_PHONE_DISPLAY || contactRaw)).replace(/ /g, "&nbsp;");
  var contactTelHref = escapeHtml_("tel:" + contactRaw);
  var contactZaloHref = escapeHtml_("https://zalo.me/" + contactDigits);
  var contactTextParts = [CONTACT_NAME, CONTACT_PHONE_DISPLAY];
  if (contactRaw) contactTextParts.push("tel:" + contactRaw);
  if (contactDigits) contactTextParts.push("Zalo: https://zalo.me/" + contactDigits);
  var contactText = contactTextParts.filter(function (p) { return String(p == null ? "" : p).trim(); }).join(" · ");

  var text = [
    greeting,
    "",
    "Rất mong được gặp " + pronoun + " trong ngày vui này. Cảm ơn " + pronoun + " đã xác nhận tham dự — dưới đây là thông tin buổi lễ:",
    "",
    "  • Thời gian: " + EVENT_TIME_LABEL + " · " + EVENT_DATE_LABEL,
    "  • Địa điểm: " + EVENT_VENUE_NAME,
    "  • Địa chỉ: " + EVENT_VENUE_ADDRESS,
    "  • Liên hệ: " + contactText,
    "  • Bản đồ: " + EVENT_MAPS_URL,
    "  • Thiệp mời: " + INVITATION_URL,
    "  • Thêm vào Google Calendar: " + calRaw,
    plusNoteText ? "  • " + plusNoteText : "",
    "",
    "Vui lòng có mặt đúng giờ để buổi lễ diễn ra trọn vẹn.",
    "Hẹn gặp " + pronoun + " tại buổi lễ!",
    "",
    GRADUATE_NAME
  ].join("\n").replace(/\n{3,}/g, "\n\n");

  var html =
    '<!DOCTYPE html>' +
    '<html lang="vi" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
    '<head>' +
    '<meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
    '<meta name="x-apple-disable-message-reformatting">' +
    '<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">' +
    '<meta name="color-scheme" content="light dark">' +
    '<meta name="supported-color-schemes" content="light dark">' +
    '<title>' + safeSubject + '</title>' +
    '<!--[if mso]>' +
    '<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>' +
    '<style>table,td,p,h1,a,span { font-family:\'Segoe UI\',Arial,sans-serif !important; } .mn-notch { background-color:#FFFFFF !important; } h1 { font-size:50px !important; line-height:58px !important; } .mn-htext { padding:36px 0 34px 36px !important; } .mn-pad { padding-left:36px !important; padding-right:36px !important; } .mn-col { display:table-cell !important; width:50% !important; } .mn-col-l { padding-left:0 !important; padding-right:5px !important; } .mn-col-r { padding-right:0 !important; padding-left:5px !important; } .mn-tassel { width:64px !important; padding-right:24px !important; }</style>' +
    '<![endif]-->' +
    '<!--[if !mso]><!-->' +
    '<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">' +
    '<!--<![endif]-->' +
    '<style type="text/css">' +
    ':root { color-scheme: light dark; supported-color-schemes: light dark; }' +
    'body, table, td, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }' +
    'table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }' +
    'body { margin:0 !important; padding:0 !important; width:100% !important; }' +
    'h1, p { text-wrap:pretty; }' +
    'a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }' +
    'a:focus-visible { outline:3px solid #1B5A3B; outline-offset:2px; }' +
    '@media only screen and (min-width:520px) {' +
    '  .mn-col { display:table-cell !important; width:50% !important; }' +
    '  .mn-col-l { padding-right:5px !important; }' +
    '  .mn-col-r { padding-left:5px !important; }' +
    '}' +
    '@media only screen and (min-width:361px) {' +
    '  .mn-h1 { font-size:36px !important; line-height:44px !important; }' +
    '}' +
    '@media only screen and (min-width:581px) {' +
    '  .mn-outer { padding:32px 12px 40px !important; }' +
    '  .mn-pad { padding-left:36px !important; padding-right:36px !important; }' +
    '  .mn-h1 { font-size:50px !important; line-height:58px !important; }' +
    '  .mn-htext { padding:36px 0 34px 36px !important; }' +
    '  .mn-tassel { width:64px !important; padding-right:24px !important; }' +
    '}' +
    '@media only screen and (max-width:360px) {' +
    '  .mn-pad { padding-left:18px !important; padding-right:18px !important; }' +
    '  .mn-htext { padding-left:18px !important; }' +
    '  .mn-tassel { padding-right:10px !important; }' +
    '}' +
    '@media (prefers-color-scheme:dark) {' +
    '  body, .mn-bg, .mn-notch { background-color:#0C100E !important; }' +
    '  .mn-card, .mn-btn2 { background-color:#19211C !important; }' +
    '  .mn-head { background-color:#1D4A33 !important; }' +
    '  .mn-ink { color:#EEF3EF !important; }' +
    '  .mn-soft { color:#AEBCB2 !important; }' +
    '  .mn-lnk, .mn-btn2-t { color:#A6DABB !important; }' +
    '  .mn-line { border-color:#3A483F !important; }' +
    '  .mn-leaf { border-color:#4A5D51 !important; }' +
    '  .mn-btn { background-color:#A6DABB !important; border-color:#A6DABB !important; }' +
    '  .mn-btn-t { color:#0C1F14 !important; }' +
    '  .mn-btn2 { border-color:#5E7567 !important; }' +
    '  a:focus-visible { outline-color:#F6D77E; }' +
    '}' +
    '[data-ogsc] .mn-ink { color:#EEF3EF !important; }' +
    '[data-ogsc] .mn-soft { color:#AEBCB2 !important; }' +
    '[data-ogsc] .mn-lnk, [data-ogsc] .mn-btn2-t { color:#A6DABB !important; }' +
    '</style>' +
    '</head>' +
    '<body class="mn-bg" style="margin:0;padding:0;background-color:#E7ECE7;">' +
    '<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;">' + safePreheader + '&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E7ECE7" class="mn-bg" style="width:100%;background-color:#E7ECE7;">' +
    '<tr><td align="center" class="mn-outer" style="padding:12px 8px 24px;">' +
    '<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;margin:0 auto;border-collapse:separate;text-align:left;">' +
    '' +
    '<!-- HEADER -->' +
    '<tr><td bgcolor="#173F2A" class="mn-head" style="background-color:#173F2A;padding:0;border-radius:18px 18px 0 0;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr>' +
    '<td align="left" valign="top" class="mn-htext" style="padding:30px 0 28px 24px;">' +
    '<h1 class="mn-h1" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:32px;line-height:40px;font-weight:700;color:#FFFFFF;letter-spacing:-1px;">' + headlineHtml + '</h1>' +
    '<p class="" style="margin:14px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:16px;line-height:25px;font-weight:500;color:#F6D77E;">' + safeTitle + '</p>' +
    '<p class="" style="margin:2px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:16px;line-height:25px;font-weight:500;color:#FFFFFF;">' + safeDate + '</p>' +
    '</td>' +
    '<td width="40" valign="top" aria-hidden="true" class="mn-tassel" style="width:40px;padding:0 16px 0 0;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="66" style="width:2px;height:66px;background-color:#F6D77E;border-radius:0;font-size:1px;line-height:66px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table><table role="presentation" width="12" cellpadding="0" cellspacing="0" border="0" align="center" style="width:12px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="12" style="width:12px;height:12px;background-color:#F6D77E;border-radius:6px;font-size:1px;line-height:12px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table><div style="height:1px;font-size:1px;line-height:1px;">&nbsp;</div><table role="presentation" width="20" cellpadding="0" cellspacing="0" border="0" align="center" style="width:20px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="6" style="width:20px;height:6px;background-color:#F6D77E;border-radius:3px 3px 0 0;font-size:1px;line-height:6px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:collapse;"><tr><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="30" style="width:2px;height:30px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:30px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="34" style="width:2px;height:34px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:34px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="37" style="width:2px;height:37px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:37px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="39" style="width:2px;height:39px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:39px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="37" style="width:2px;height:37px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:37px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="34" style="width:2px;height:34px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:34px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td><td width="1" style="width:1px;font-size:1px;line-height:1px;">&nbsp;</td><td width="2" valign="top" style="width:2px;"><table role="presentation" width="2" cellpadding="0" cellspacing="0" border="0" align="center" style="width:2px;margin:0 auto;border-collapse:separate;"><tr><td class="mn-gold" bgcolor="#F6D77E" height="30" style="width:2px;height:30px;background-color:#F6D77E;border-radius:0 0 2px 2px;font-size:1px;line-height:30px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table></td></tr></table></td>' +
    '</tr></table>' +
    '</td></tr>' +
    '' +
    '<!-- THE PASS: date, place -->' +
    '<tr><td bgcolor="#FFFFFF" class="mn-card mn-pad" style="background-color:#FFFFFF;padding:28px 24px 0;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr>' +
    '<td width="72" valign="top" style="width:72px;">' +
    '  <table role="presentation" width="72" cellpadding="0" cellspacing="0" border="0" class="mn-leaf" style="width:72px;border-collapse:separate;border:1px solid #C5D0C8;border-radius:10px;">' +
    '  <tr><td align="center" style="padding:8px 0 0;"><p class="mn-soft" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:12px;line-height:16px;font-weight:600;color:#4E5F54;">' + safeWeekday + '</p></td></tr>' +
    '  <tr><td align="center"><p class="mn-ink" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:32px;line-height:38px;font-weight:700;color:#15201A;">' + safeDay + '</p></td></tr>' +
    '  <tr><td align="center" style="padding:0 0 8px;"><p class="mn-soft" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:12px;line-height:16px;font-weight:500;color:#4E5F54;">tháng&nbsp;' + safeMonth + '</p></td></tr>' +
    '  </table>' +
    '</td>' +
    '<td valign="middle" style="padding-left:18px;">' +
    '<p class="mn-ink" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:19px;line-height:27px;font-weight:700;color:#15201A;">' + safeVenue + '</p>' +
    '<p class="mn-soft" style="margin:2px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:21px;font-weight:400;color:#4E5F54;">' + safeSchool + '</p>' +
    '<p class="mn-ink" style="margin:4px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:21px;font-weight:600;color:#15201A;">' + safeArrival + '</p>' +
    '</td>' +
    '</tr>' +
    '</table>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td height="20" style="height:20px;font-size:1px;line-height:20px;">&nbsp;</td></tr>' +
    '<tr><td class="mn-line" style="border-top:1px solid #DCE3DD;padding:14px 0 0;">' +
    '<p class="mn-soft" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:22px;font-weight:400;color:#4E5F54;">Bạn nhớ đến đúng giờ để buổi lễ diễn ra trọn&nbsp;vẹn nhé.</p>' +
    '</td></tr></table>' +
    '</td></tr>' +
    '' +
    '<!-- ACTIONS -->' +
    '<tr><td bgcolor="#FFFFFF" class="mn-card mn-pad" style="background-color:#FFFFFF;padding:22px 24px 12px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">' +
    '<tr><td align="center" bgcolor="#173F2A" class="mn-btn" style="background-color:#173F2A;border:1px solid #173F2A;border-radius:10px;mso-padding-alt:14px 8px;">' +
    '<a href="' + safeMaps + '" target="_blank" rel="noopener" class="mn-btn-t" style="display:block;padding:14px 8px;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:16px;line-height:22px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">Mở bản đồ chỉ đường</a>' +
    '</td></tr></table>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr>' +
    '<td class="mn-col mn-col-l" width="50%" valign="top" style="display:block;width:100%;padding:10px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">' +
    '<tr><td align="center" bgcolor="#FFFFFF" class="mn-btn2" style="background-color:#FFFFFF;border:1px solid #8A9C90;border-radius:10px;mso-padding-alt:14px 8px;">' +
    '<a href="' + calUrl + '" target="_blank" rel="noopener" class="mn-btn2-t" style="display:block;padding:14px 8px;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:22px;font-weight:600;color:#173F2A;text-decoration:none;border-radius:10px;">Thêm vào Google&nbsp;Calendar</a>' +
    '</td></tr></table></td>' +
    '<td class="mn-col mn-col-r" width="50%" valign="top" style="display:block;width:100%;padding:10px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">' +
    '<tr><td align="center" bgcolor="#FFFFFF" class="mn-btn2" style="background-color:#FFFFFF;border:1px solid #8A9C90;border-radius:10px;mso-padding-alt:14px 8px;">' +
    '<a href="' + safeInvite + '" target="_blank" rel="noopener" class="mn-btn2-t" style="display:block;padding:14px 8px;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:22px;font-weight:600;color:#173F2A;text-decoration:none;border-radius:10px;">Xem thiệp mời</a>' +
    '</td></tr></table></td>' +
    '</tr></table>' +
    '</td></tr>' +
    '' +
    '<!-- PERFORATION -->' +
    '<tr><td bgcolor="#FFFFFF" class="mn-card" style="background-color:#FFFFFF;padding:0;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td width="12" class="mn-notch" bgcolor="#E7ECE7" style="width:12px;height:24px;background-color:#E7ECE7;border-radius:0 12px 12px 0;font-size:1px;line-height:24px;mso-line-height-rule:exactly;">&nbsp;</td>' +
    '<td valign="middle" style="padding:0 10px;"><div class="mn-line" style="border-top:2px dashed #C5D0C8;height:0;font-size:0;line-height:0;">&nbsp;</div></td>' +
    '<td width="12" class="mn-notch" bgcolor="#E7ECE7" style="width:12px;height:24px;background-color:#E7ECE7;border-radius:12px 0 0 12px;font-size:1px;line-height:24px;mso-line-height-rule:exactly;">&nbsp;</td></tr></table>' +
    '</td></tr>' +
    '' +
    '<!-- PERSONAL NOTE + CONTACT -->' +
    '<tr><td bgcolor="#FFFFFF" class="mn-card mn-pad" style="background-color:#FFFFFF;padding:16px 24px 28px;border-radius:0 0 18px 18px;">' +
    '<p class="mn-ink" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:15px;line-height:25px;font-weight:400;color:#15201A;">' + greetingHtml + '' + plusHtml + '</p>' +
    '<p class="mn-ink" style="margin:8px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:15px;line-height:25px;font-weight:600;color:#15201A;">' + safeGradNbsp + '</p>' +
    '<p class="mn-soft" style="margin:18px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:22px;font-weight:400;color:#4E5F54;">Cần hỏi đường hay đổi thông tin? Trả&nbsp;lời email này, hoặc:</p>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0">' +
    '<tr>' +
    '<td style="padding-right:24px;"><a href="' + contactTelHref + '" class="mn-lnk" style="display:inline-block;padding:11px 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:15px;line-height:22px;font-weight:600;color:#1B5A3B;text-decoration:underline;white-space:nowrap;">Gọi ' + contactDisplay + '</a></td>' +
    '<td><a href="' + contactZaloHref + '" target="_blank" rel="noopener" class="mn-lnk" style="display:inline-block;padding:11px 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:15px;line-height:22px;font-weight:600;color:#1B5A3B;text-decoration:underline;white-space:nowrap;">Nhắn Zalo</a></td>' +
    '</tr></table>' +
    '</td></tr>' +
    '' +
    '<!-- FOOTER -->' +
    '<tr><td align="center" class="mn-pad" style="padding:20px 24px 0;">' +
    '<p class="mn-soft" style="margin:0px 0 0;font-family:\'Be Vietnam Pro\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:12px;line-height:19px;font-weight:400;color:#4E5F54;text-align:center;">' + safePronounCap + ' nhận email này vì đã xác&nbsp;nhận tham&nbsp;dự ' + safeTitle + '.</p>' +
    '</td></tr>' +
    '</table>' +
    '<!--[if mso]></td></tr></table><![endif]-->' +
    '</td></tr></table>' +
    '</body>' +
    '</html>' +
    ''
  ;

  return { subject: subject, text: text, html: html };
}

/* ============================================================
   THƯ MỜI QUA GMAIL — GỬI HÀNG LOẠT TỪ TAB "Khách mời"
   ============================================================ */

/**
 * Tab "Khách mời" (tự tạo khi chạy lần đầu) gồm 4 cột:
 *   name   — họ tên / cách gọi khách (vd "Cô Lan", "Nguyễn Văn A")
 *   rel    — quan hệ: Gia đình / Thầy cô / Bạn bè cùng lớp / Bạn bè / Khác
 *   email  — Gmail của khách (mỗi dòng 1 địa chỉ)
 *   sentAt — script tự ghi thời điểm đã gửi thư mời (để trống khi thêm khách)
 */
function getGuestsSheet_() {
  var ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw userError_("Không tìm thấy Google Sheet. Hãy tạo Apps Script từ Google Sheet (Tiện ích mở rộng → Apps Script) hoặc điền SPREADSHEET_ID trong Code.gs.");
  }
  var sh = ss.getSheetByName(GUESTS_SHEET_NAME);
  if (!sh) sh = ss.insertSheet(GUESTS_SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, GUEST_HEADERS.length).setValues([GUEST_HEADERS]);
    sh.getRange(1, 1, 1, GUEST_HEADERS.length).setFontWeight("bold");
    sh.getRange("A:D").setNumberFormat("@");
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Ghi thời điểm đã gửi thư mời vào đúng dòng khách (cột D). */
function markGuestSent_(sh, rowIndex) {
  var stamped = new Date().toISOString();
  sh.getRange(rowIndex, GUEST_HEADERS.length).setNumberFormat("@").setValue(stamped);
  return stamped;
}

function invitationGreeting_(name, rel) {
  var n = cleanLine_(name);
  var r = cleanLine_(rel);
  if (!n) return "Kính gửi Quý khách,";
  if (r === "Thầy cô") {
    // Tên đã có chức danh (vd "Cô Lan", "Thầy Minh") thì không ghép thêm "Thầy/Cô".
    if (/^(Thầy|Cô|ThS|TS|PGS|GS)(\s|\/|$)/i.test(n)) return "Kính gửi " + n + ",";
    return "Kính gửi Thầy/Cô " + n + ",";
  }
  if (r === "Gia đình") return "Thân gửi " + n + ",";
  if (r === "Bạn bè" || r === "Bạn bè cùng lớp") return "Chào " + n + ",";
  if (r === "Khách hàng" || r === "Đối tác") return "Kính gửi Quý khách " + n + ",";
  return "Kính gửi " + n + ",";
}

function invitationPronoun_(rel) {
  var r = cleanLine_(rel);
  if (r === "Thầy cô") return "Thầy/Cô";
  if (r === "Bạn bè" || r === "Bạn bè cùng lớp") return "bạn";
  return "Quý khách";
}

/** Link thiệp cá nhân hoá + neo trang (vd #dang-ky); không có tên thì dùng link gốc. */
function buildInvitationLink_(name, hash) {
  var url = String(INVITATION_URL || "").trim();
  var n = cleanLine_(name);
  if (n) url += (url.indexOf("?") >= 0 ? "&" : "?") + "khach=" + encodeURIComponent(n);
  return url + (hash || "");
}

/** Tạo subject + HTML + plain-text cho thư mời tốt nghiệp (mẫu "Thiệp (2).html"). */
function buildInvitationEmail_(guest) {
  guest = guest || {};
  var name = cleanLine_(guest.name);
  var rel = cleanLine_(guest.rel);
  var eventMs = new Date(EVENT_ISO).getTime();
  if (!isFinite(eventMs)) eventMs = Date.now();
  var eventDate = new Date(eventMs);

  var pronoun = invitationPronoun_(rel);
  var inviteVerb = pronoun === "bạn" ? "trân trọng mời" : "trân trọng kính mời";
  var greeting = invitationGreeting_(name, rel);

  var safeGreeting = escapeHtml_(greeting);
  var safePronoun = escapeHtml_(pronoun);
  var safeVerb = escapeHtml_(inviteVerb);
  var safeDegree = escapeHtml_(GRADUATE_DEGREE_LINE);
  var safeTitle = escapeHtml_(EVENT_TITLE);
  var safeDate = escapeHtml_(EVENT_DATE_LABEL);
  var safeTime = escapeHtml_(EVENT_TIME_LABEL);
  var safeVenue = escapeHtml_(EVENT_VENUE_NAME);
  var safeAddress = escapeHtml_(INVITE_SCHOOL_LINE);
  var safeMaps = escapeHtml_(EVENT_MAPS_URL);
  var safeGrad = escapeHtml_(GRADUATE_NAME);
  var safeGradNbsp = safeGrad.replace(/\s+/g, "&nbsp;");

  var year = Utilities.formatDate(eventDate, TIMEZONE, "yyyy");
  var shortDate = Utilities.formatDate(eventDate, TIMEZONE, "dd/MM/yyyy");
  var dotDate = Utilities.formatDate(eventDate, TIMEZONE, "dd.MM.yyyy");
  var safeYear = escapeHtml_(year);
  var safeDotDate = escapeHtml_(dotDate);

  var rsvpUrl = buildInvitationLink_(name, "#dang-ky");
  var inviteUrl = buildInvitationLink_(name, "#le");
  var calUrl = buildCalendarUrl_(eventMs);
  var safeRsvp = escapeHtml_(rsvpUrl);
  var safeInvite = escapeHtml_(inviteUrl);
  var safeCal = escapeHtml_(calUrl);

  var subject = "Thư mời dự " + EVENT_TITLE + " · " + shortDate;
  var safeSubject = escapeHtml_(subject);
  var preheader = "Lễ tốt nghiệp của " + GRADUATE_NAME + " — " + EVENT_TIME_LABEL + ", " + EVENT_DATE_LABEL + " tại " + EVENT_VENUE_NAME + ".";
  var safePreheader = escapeHtml_(preheader);

  var contactRaw = String(CONTACT_PHONE || "").replace(/[^\d+]/g, "");
  var contactLine = [CONTACT_NAME, CONTACT_PHONE_DISPLAY].filter(function (p) { return String(p == null ? "" : p).trim(); }).join(" · ");

  /* ---- Bản plain-text (ứng dụng không đọc HTML) ---- */
  var text = [
    greeting,
    "",
    "Hoàng sắp khép lại chặng đường đại học và " + inviteVerb + " " + pronoun + " đến dự Lễ tốt nghiệp. Được đón " + pronoun + " trong ngày vui này là niềm vinh dự của Hoàng.",
    "",
    "  • Thời gian: " + EVENT_TIME_LABEL + " · " + EVENT_DATE_LABEL,
    "  • Địa điểm: " + EVENT_VENUE_NAME,
    "  • Địa chỉ: " + EVENT_VENUE_ADDRESS,
    "  • Bản đồ: " + EVENT_MAPS_URL,
    contactLine ? "  • Liên hệ: " + contactLine : "",
    "",
    "Xác nhận tham dự: " + rsvpUrl,
    "Xem thiệp mời tương tác: " + inviteUrl,
    "Thêm vào Google Calendar: " + calUrl,
    "",
    "Cảm ơn " + pronoun + " đã luôn quan tâm và đồng hành cùng Hoàng.",
    "Hẹn gặp " + pronoun + " tại buổi lễ!",
    "",
    GRADUATE_NAME,
    GRADUATE_DEGREE_LINE,
    "",
    "Email được gửi bởi " + GRADUATE_NAME + ". Nếu cần thay đổi thông tin, vui lòng trả lời email này."
  ].filter(function (line, idx, arr) {
    return !(line === "" && arr[idx - 1] === "");
  }).join("\n");

  /* ---- Bản HTML (Thiệp (2).html — bảng + CSS inline cho Gmail) ---- */
  var html =
    '<!DOCTYPE html>' +
    '<html lang="vi" xmlns="http://www.w3.org/1999/xhtml">' +
    '<head>' +
      '<meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
      '<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
      '<meta name="x-apple-disable-message-reformatting">' +
      '<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">' +
      '<title>' + safeSubject + '</title>' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">' +
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
      '<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">' +
      '<style type="text/css">' +
        'body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }' +
        'table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }' +
        'body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #E7E4DC; }' +
        'a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }' +
        '@media only screen and (max-width: 580px) {' +
          '.outer-pad { padding: 12px 8px !important; }' +
          '.pad-x { padding-left: 20px !important; padding-right: 20px !important; }' +
          '.hero-pad { padding: 28px 20px 26px !important; }' +
          '.hero-name { font-size: 40px !important; line-height: 46px !important; letter-spacing: -0.6px !important; }' +
          '.hero-year { font-size: 32px !important; line-height: 32px !important; }' +
          '.letter-pad { padding: 24px 20px 30px !important; }' +
          '.ticket-pad { padding: 26px 20px 24px !important; }' +
          '.ticket-time { font-size: 38px !important; line-height: 40px !important; }' +
          '.ticket-venue { font-size: 25px !important; line-height: 31px !important; }' +
          '.footer-pad { padding: 26px 20px 30px !important; }' +
        '}' +
      '</style>' +
    '</head>' +
    '<body class="body" style="margin:0;padding:0;background-color:#E7E4DC;">' +

      /* Preheader ẩn */
      '<div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">' +
        safePreheader +
        '&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;' +
      '</div>' +

      /* Nền ngoài */
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E7E4DC" style="width:100%;background-color:#E7E4DC;border-collapse:collapse;">' +
      '<tr><td align="center" class="outer-pad" style="padding:36px 12px 44px;">' +

        /* Thẻ chính 600px */
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FAF9F5" style="width:100%;max-width:600px;margin:0 auto;background-color:#FAF9F5;border:1px solid #D4CFC2;border-collapse:collapse;">' +

          /* Thanh trên */
          '<tr><td height="4" bgcolor="#0C2B1F" style="height:4px;background-color:#0C2B1F;font-size:1px;line-height:1px;">&nbsp;</td></tr>' +

          /* 01. Thanh chỉ mục */
          '<tr><td class="pad-x" bgcolor="#FAF9F5" style="background-color:#FAF9F5;padding:16px 36px;border-bottom:1px solid #E3DFD3;">' +
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
              '<td align="left" valign="middle" style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:10px;line-height:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#0C2B1F;">THIỆP MỜI</td>' +
              '<td align="right" valign="middle" style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:10px;line-height:14px;font-weight:500;letter-spacing:1.6px;text-transform:uppercase;color:#6E6B62;">HUTECH &middot; KHÓA&nbsp;2022</td>' +
            '</tr></table>' +
          '</td></tr>' +

          /* 02. Hero */
          '<tr><td class="hero-pad" bgcolor="#FAF9F5" style="background-color:#FAF9F5;padding:38px 36px 34px;">' +
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
              '<td align="left" valign="bottom" style="padding-bottom:14px;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:11px;line-height:16px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#0C2B1F;">LỄ TỐT NGHIỆP</td>' +
              '<td align="right" valign="bottom" class="hero-year" style="padding-bottom:10px;font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:40px;line-height:38px;font-weight:400;letter-spacing:-0.8px;color:#AEA798;text-align:right;">' + safeYear + '</td>' +
            '</tr></table>' +
            '<div class="hero-name" style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:50px;line-height:54px;font-weight:400;letter-spacing:-1px;color:#121413;">' + safeGradNbsp + '</div>' +
            '<div style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:19px;line-height:26px;font-style:italic;font-weight:400;color:#4F534E;padding-top:12px;">' + safeDegree + '</div>' +
          '</td></tr>' +

          /* Đường kẻ mảnh */
          '<tr><td class="pad-x" bgcolor="#FAF9F5" style="background-color:#FAF9F5;padding:0 36px;">' +
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
              '<td height="1" bgcolor="#1A1D1B" style="height:1px;background-color:#1A1D1B;font-size:1px;line-height:1px;">&nbsp;</td>' +
            '</tr></table>' +
          '</td></tr>' +

          /* 03. Lời chào + thư + CTA */
          '<tr><td align="left" class="letter-pad" bgcolor="#FAF9F5" style="background-color:#FAF9F5;padding:30px 36px 36px;">' +
            '<div style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:21px;line-height:28px;font-weight:400;color:#121413;padding-bottom:12px;">' + safeGreeting + '</div>' +
            '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:15px;line-height:1.75;font-weight:400;color:#333632;">Hoàng sắp khép lại chặng đường đại học và ' + safeVerb + ' ' + safePronoun + ' đến dự Lễ tốt nghiệp. Được đón ' + safePronoun + ' trong ngày vui này là niềm vinh dự của Hoàng.</div>' +
            '<div style="padding-top:22px;">' +
              '<a href="' + safeRsvp + '" target="_blank" rel="noopener" style="display:inline-block;background-color:#0C2B1F;text-decoration:none;padding:14px 24px;">' +
                '<span style="display:inline-block;color:#FAF9F5 !important;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;text-decoration:none;">Xác nhận tham dự &nbsp;&#8594;</span>' +
              '</a>' +
            '</div>' +
            '<div style="padding-top:16px;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:12px;line-height:20px;font-weight:500;letter-spacing:0.6px;">' +
              '<a href="' + safeInvite + '" target="_blank" rel="noopener" style="color:#0C2B1F;text-decoration:none;border-bottom:1px solid #8C8778;padding-bottom:2px;"><span style="color:#0C2B1F !important;text-decoration:none;">Xem thiệp mời tương tác</span></a>' +
              '&nbsp;&nbsp;&middot;&nbsp;&nbsp;' +
              '<a href="' + safeCal + '" target="_blank" rel="noopener" style="color:#0C2B1F;text-decoration:none;border-bottom:1px solid #8C8778;padding-bottom:2px;"><span style="color:#0C2B1F !important;text-decoration:none;">Thêm vào Google Calendar</span></a>' +
            '</div>' +
            '<div style="padding-top:14px;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:13px;line-height:1.7;color:#5A5750;">Vui lòng xác nhận tham dự để Hoàng chuẩn bị đón tiếp chu đáo.</div>' +
          '</td></tr>' +

          /* 04. Tấm vé sự kiện — luôn xếp dọc 1 cột để hiển thị gọn trên Gmail điện thoại */
          '<tr><td align="left" class="ticket-pad" bgcolor="#0C2B1F" style="background-color:#0C2B1F;padding:30px 28px 26px;text-align:left;">' +

            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
              '<td align="left" style="border-top:1px solid #2A5443;padding-top:16px;">' +
                '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:10px;line-height:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#A4C2B3;padding-bottom:10px;">01 &mdash; THỜI GIAN</div>' +
                '<div class="ticket-time" style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:40px;line-height:42px;font-weight:400;letter-spacing:-0.5px;color:#FAF9F5;">' + safeTime + '</div>' +
                '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14px;line-height:22px;font-weight:400;color:#DAE4DF;padding-top:8px;">' + safeDate + '</div>' +
              '</td>' +
            '</tr></table>' +

            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin-top:22px;"><tr>' +
              '<td align="left" style="border-top:1px solid #2A5443;padding-top:16px;">' +
                '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:10px;line-height:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#A4C2B3;padding-bottom:10px;">02 &mdash; ĐỊA ĐIỂM</div>' +
                '<div class="ticket-venue" style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:28px;line-height:34px;font-weight:400;letter-spacing:-0.3px;color:#FAF9F5;padding-top:2px;">' + safeVenue + '</div>' +
                '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:13.5px;line-height:21px;font-weight:400;color:#B8CAC1;padding-top:8px;">' + safeAddress + '</div>' +
                '<div style="padding-top:14px;">' +
                  '<a href="' + safeMaps + '" target="_blank" rel="noopener" style="display:inline-block;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:11px;line-height:16px;font-weight:500;letter-spacing:1.5px;text-transform:uppercase;color:#FAF9F5;text-decoration:none;border-bottom:1px solid #6C9180;padding-bottom:2px;">' +
                    '<span style="color:#FAF9F5 !important;text-decoration:none;">Mở bản đồ &nbsp;&#8599;</span>' +
                  '</a>' +
                '</div>' +
              '</td>' +
            '</tr></table>' +
          '</td></tr>' +

          /* 05. Lời kết + chữ ký + footer */
          '<tr><td align="left" class="footer-pad" bgcolor="#FAF9F5" style="background-color:#FAF9F5;padding:32px 36px 36px;">' +
            '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:14.5px;line-height:1.75;font-weight:400;color:#454843;">' +
              'Cảm ơn ' + safePronoun + ' đã luôn quan tâm và đồng hành cùng Hoàng.<br>' +
              'Hẹn gặp ' + safePronoun + ' tại buổi lễ!' +
            '</div>' +
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin-top:24px;"><tr>' +
              '<td style="border-top:1px solid #E3DFD3;padding-top:18px;">' +
                '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
                  '<td align="left" valign="bottom">' +
                    '<div style="font-family:\'Newsreader\',\'Times New Roman\',Times,\'Liberation Serif\',Georgia,serif;font-size:28px;line-height:32px;font-style:italic;font-weight:400;color:#121413;">' + safeGradNbsp + '</div>' +
                  '</td>' +
                  '<td align="right" valign="bottom" style="text-align:right;vertical-align:bottom;">' +
                    '<div style="font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:10px;line-height:16px;font-weight:500;letter-spacing:1.6px;text-transform:uppercase;color:#7A776D;">TP.HCM &middot; ' + safeDotDate + '</div>' +
                  '</td>' +
                '</tr></table>' +
              '</td>' +
            '</tr></table>' +
            '<div style="padding-top:22px;font-family:Roboto,\'Helvetica Neue\',Arial,sans-serif;font-size:11px;line-height:18px;font-weight:400;color:#7A776D;">' +
              'Email được gửi bởi ' + safeGrad + '. Nếu cần thay đổi thông tin, vui lòng trả lời email này.' +
            '</div>' +
          '</td></tr>' +

        '</table>' +
      '</td></tr>' +
      '</table>' +
    '</body>' +
    '</html>';

  return { subject: subject, text: text, html: html };
}

/**
 * Gửi thư mời tới các dòng trong tab "Khách mời".
 * opts.resend = true  → gửi lại cả khách đã có sentAt
 * opts.dryRun = true  → chỉ đếm, không gửi
 */
function sendInvitations_(opts) {
  opts = opts || {};
  var resend = opts.resend === true;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT_MS)) {
    throw userError_("Máy chủ đang bận, lần chạy sau sẽ tự gửi tiếp.");
  }
  try {
    var sh = getGuestsSheet_();
    var last = sh.getLastRow();
    if (last < 2) return { ok: true, total: 0, sent: 0, failed: 0, skipped: 0, errors: [] };
    var values = sh.getRange(2, 1, last - 1, GUEST_HEADERS.length).getValues();
    var total = 0, sent = 0, failed = 0, skipped = 0, errors = [];
    for (var i = 0; i < values.length; i++) {
      var name = cleanLine_(values[i][0]);
      var rel = cleanLine_(values[i][1]);
      var email = cleanLine_(values[i][2]);
      var sentAt = cleanLine_(values[i][3]);
      if (!name && !email) continue;
      total++;
      if (!isValidEmail_(email)) { skipped++; continue; }
      if (!resend && sentAt) { skipped++; continue; }
      if (opts.dryRun) { sent++; continue; }
      try {
        var msg = buildInvitationEmail_({ name: name, rel: rel, email: email });
        var mail = {
          to: email,
          subject: msg.subject,
          body: msg.text,
          htmlBody: msg.html,
          name: SENDER_NAME
        };
        if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
        MailApp.sendEmail(mail);
        try {
          markGuestSent_(sh, i + 2);
        } catch (markErr) {
          console.error("Đánh dấu sentAt lỗi cho " + email + ": " + (markErr && markErr.stack ? markErr.stack : markErr));
        }
        sent++;
        Utilities.sleep(300);
      } catch (mailErr) {
        failed++;
        errors.push(email + ": " + (mailErr && mailErr.message ? mailErr.message : mailErr));
        console.error("Gửi thư mời lỗi cho " + email + ": " + (mailErr && mailErr.stack ? mailErr.stack : mailErr));
      }
    }
    return { ok: true, total: total, sent: sent, failed: failed, skipped: skipped, errors: errors };
  } finally {
    try { lock.releaseLock(); } catch (releaseErr) { /* bỏ qua */ }
  }
}

function menuSendTestInvitation() {
  var ui = SpreadsheetApp.getUi();
  try {
    var to = Session.getActiveUser().getEmail();
    if (!to) throw userError_("Không xác định được Gmail của tài khoản đang chạy.");
    var msg = buildInvitationEmail_({ name: "Minh Anh", rel: "Bạn bè", email: to });
    var mail = {
      to: to,
      subject: "[Thử] " + msg.subject,
      body: msg.text,
      htmlBody: msg.html,
      name: SENDER_NAME
    };
    if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
    MailApp.sendEmail(mail);
    ui.alert("Đã gửi thư mời thử tới " + to + ".\nMở Gmail để xem giao diện (bản thử cá nhân hoá: “Chào Minh Anh,”).");
  } catch (err) {
    ui.alert("Không gửi được thư mời thử: " + (err && err.message ? err.message : err));
  }
}

function menuSendTestInvitationToGuest() {
  var ui = SpreadsheetApp.getUi();
  try {
    var resp = ui.prompt(
      "Gửi thử thư mời tới 1 khách",
      "Nhập Gmail của khách (phải có trong tab \"" + GUESTS_SHEET_NAME + "\"):",
      ui.ButtonSet.OK_CANCEL
    );
    if (resp.getSelectedButton() !== ui.Button.OK) return;
    var to = cleanLine_(resp.getResponseText());
    if (!isValidEmail_(to)) throw userError_("Gmail không hợp lệ.");
    var sh = getGuestsSheet_();
    var guest = findGuestByEmail_(sh, to);
    if (!guest) throw userError_("Không tìm thấy Gmail " + to + " trong tab \"" + GUESTS_SHEET_NAME + "\". Thêm khách vào tab đó trước (cột email).");
    var msg = buildInvitationEmail_(guest);
    var mail = {
      to: guest.email,
      subject: "[Thử] " + msg.subject,
      body: msg.text,
      htmlBody: msg.html,
      name: SENDER_NAME
    };
    if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
    MailApp.sendEmail(mail);
    ui.alert(
      "Đã gửi thư mời thử tới " + guest.email + ".\n\n" +
      "• KHÔNG đánh dấu sentAt → khách vẫn sẽ nhận thư mời thật khi bạn bấm \"Gửi thư mời cho khách chưa gửi\".\n" +
      "• Gửi thử thư mời không ảnh hưởng gì tới email nhắc lịch 24 giờ."
    );
  } catch (err) {
    ui.alert("Không gửi được thư mời thử: " + (err && err.message ? err.message : err));
  }
}

/** Tìm khách trong tab "Khách mời" theo Gmail (không phân biệt hoa thường). */
function findGuestByEmail_(sh, email) {
  var target = cleanLine_(email).toLowerCase();
  if (!target) return null;
  var last = sh.getLastRow();
  if (last < 2) return null;
  var values = sh.getRange(2, 1, last - 1, GUEST_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var em = cleanLine_(values[i][2]);
    if (em.toLowerCase() === target) {
      return { name: cleanLine_(values[i][0]), rel: cleanLine_(values[i][1]), email: em };
    }
  }
  return null;
}

/** Tìm phiếu RSVP theo Gmail (không phân biệt hoa thường); trả về null nếu không có. */
function findRsvpRowByEmail_(email) {
  var target = cleanLine_(email).toLowerCase();
  if (!target) return null;
  var sh = getSheet_();
  var rows = readRows_(sh);
  for (var i = 0; i < rows.length; i++) {
    if (cleanLine_(rows[i].email).toLowerCase() === target) return rows[i];
  }
  return null;
}

function menuSendTestReminderToGuest() {
  var ui = SpreadsheetApp.getUi();
  try {
    var resp = ui.prompt(
      "Gửi thử nhắc lịch tới 1 khách",
      "Nhập Gmail của khách (có trong tab \"" + SHEET_NAME + "\" hoặc \"" + GUESTS_SHEET_NAME + "\"):",
      ui.ButtonSet.OK_CANCEL
    );
    if (resp.getSelectedButton() !== ui.Button.OK) return;
    var to = cleanLine_(resp.getResponseText());
    if (!isValidEmail_(to)) throw userError_("Gmail không hợp lệ.");
    var eventMs = new Date(EVENT_ISO).getTime();
    if (!isFinite(eventMs)) throw userError_("EVENT_ISO không hợp lệ: " + EVENT_ISO);

    var sample = findRsvpRowByEmail_(to);
    if (!sample) {
      var guest = findGuestByEmail_(getGuestsSheet_(), to);
      if (!guest) throw userError_("Không tìm thấy Gmail " + to + " trong tab \"" + SHEET_NAME + "\" hoặc \"" + GUESTS_SHEET_NAME + "\".");
      sample = { name: guest.name, rel: guest.rel, plus: "0", email: guest.email };
    }

    // Giả lập đúng thời điểm 24 giờ trước lễ để nội dung email giống bản thật.
    var remindMs = eventMs - REMINDER_HOURS_BEFORE * 3600000;
    var msg = buildReminderEmail_(sample, eventMs, remindMs);
    var mail = {
      to: to,
      subject: "[Thử] " + msg.subject,
      body: msg.text,
      htmlBody: msg.html,
      name: SENDER_NAME
    };
    if (REPLY_TO && isValidEmail_(REPLY_TO)) mail.replyTo = REPLY_TO;
    MailApp.sendEmail(mail);

    var note = String(sample.attend || "").trim() === ATTEND_YES
      ? "Khách đã RSVP \"" + ATTEND_YES + "\" → vẫn sẽ nhận nhắc thật đúng 24 giờ trước lễ (cột remindedAt còn trống)."
      : "Lưu ý: khách chưa RSVP \"" + ATTEND_YES + "\" nên sẽ KHÔNG nhận nhắc tự động vào 24 giờ trước lễ — muốn nhận, khách cần xác nhận tham dự trên thiệp.";
    ui.alert(
      "Đã gửi nhắc lịch thử tới " + to + " (nội dung như lúc còn 24 giờ, tiêu đề có [Thử]).\n\n" +
      "• KHÔNG đánh dấu remindedAt → không mất lượt nhắc.\n• " + note
    );
  } catch (err) {
    ui.alert("Không gửi được nhắc lịch thử: " + (err && err.message ? err.message : err));
  }
}

function menuSendPendingInvitations() {
  runMenuSendInvitations_(false);
}

function menuSendAllInvitations() {
  runMenuSendInvitations_(true);
}

function runMenuSendInvitations_(resend) {
  var ui = SpreadsheetApp.getUi();
  try {
    getGuestsSheet_();
    var pre = sendInvitations_({ resend: resend, dryRun: true });
    if (!pre.total) {
      ui.alert("Chưa có khách nào trong tab \"" + GUESTS_SHEET_NAME + "\".\nThêm khách vào các cột: name (họ tên/cách gọi), rel (quan hệ), email (Gmail), rồi chạy lại.");
      return;
    }
    if (!pre.sent) {
      ui.alert(resend
        ? "Không có dòng nào có Gmail hợp lệ trong tab \"" + GUESTS_SHEET_NAME + "\"."
        : "Tất cả khách có Gmail hợp lệ đều đã được gửi thư mời.\nDùng \"Gửi lại thư mời cho tất cả khách\" nếu muốn gửi lại.");
      return;
    }
    var skippedNote = pre.skipped ? " (bỏ qua " + pre.skipped + " dòng trống/không hợp lệ" + (resend ? "" : "/đã gửi") + ")" : "";
    var answer = ui.alert(
      resend ? "Gửi lại thư mời" : "Gửi thư mời",
      (resend ? "Sẽ gửi lại thư mời tới " : "Sẽ gửi thư mời tới ") + pre.sent + " khách" + skippedNote + ".\nTiếp tục?",
      ui.ButtonSet.YES_NO
    );
    if (answer !== ui.Button.YES) return;
    var res = sendInvitations_({ resend: resend });
    var text = "Đã gửi: " + res.sent + " email thư mời.";
    if (res.failed) text += "\nLỗi: " + res.failed + " email (chưa đánh dấu đã gửi)." + (res.errors.length ? "\n" + res.errors.slice(0, 3).join("\n") : "");
    ui.alert(text);
  } catch (err) {
    ui.alert("Không gửi được thư mời: " + (err && err.message ? err.message : err));
  }
}
