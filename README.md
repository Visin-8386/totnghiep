# Thiệp mời tốt nghiệp — Lê Hoàng (15.01.2027)

Thiệp mời tốt nghiệp tương tác 7 bước + trang quản trị danh sách khách xác nhận tham dự + thư mời gửi hàng loạt qua Gmail (tab `Khách mời`) + email nhắc lịch Gmail tự động trước 24 giờ (và gửi ngay nếu khách xác nhận/sửa phiếu trong khung 24 giờ cuối) qua Google Apps Script. Trang thiệp chạy tĩnh trên GitHub Pages, **không cần build**, không framework, thư viện ngoài; backend chỉ bắt buộc khi muốn nhận RSVP thật và gửi nhắc lịch.

- Thiệp: <https://visin-8386.github.io/totnghiep/>
- Quản trị (không đặt link công khai): `https://visin-8386.github.io/totnghiep/admin.html` — cần mã quản trị mới đọc/ghi được máy chủ.

---

## 1. Có gì trong thiệp?

| Bước | Nội dung | Ghi chú |
|---|---|---|
| 1 · Mở hồ sơ | Quét vân tay (chạm/giữ, hoặc bấm) để mở khóa | Nút **Xem nhanh thông tin lễ →** mở thẳng trang lễ; **← Quay lại** luôn đưa về bước 1 |
| 2 · Hồ sơ đối tượng | Lật hai thanh che, đóng dấu xác thực | Mỗi lần quay lại được làm mới |
| 3 · Vali kỷ niệm | Kéo/ bấm cần kéo khóa để mở vali | Hỗ trợ bàn phím, cảm ứng, chuột |
| 4 · Tua máy thời gian | Video ảnh bay 4 năm thanh xuân (tự phát khi vào bước, poster ngang/dọc) + 6 clip nổi + 9 clip cuối (chỉ hiện clip, không khung/nhãn) | Chạm clip mở modal xem to; đóng modal trả focus |
| 5 · Đấu trường | Game hỏi đáp 3 thầy: Thầy Vũ Thanh Hiền, Thầy Phan Đức Trí, Thầy Wolf | Có giọng nói 3 thầy; có thể bỏ qua, thắng/thua đều đi tiếp |
| 6 · Đăng ký danh dự | Form RSVP (tên, SĐT, Gmail, quan hệ, tham dự, đi kèm, lời nhắn) | **Xem mục 3** — cần cấu hình máy chủ mới gửi thật tới chủ nhân |
| 7 · Trang lễ | Tung mũ, confetti, visa in tên khách, đếm ngược, bản đồ Google, lời mời | Bản đồ chỉ tải khi bấm **Xem bản đồ** |

- Điều hướng: thanh tiến trình 7 bước (bàn phím được), **← Quay lại**, hash `#mo-ho-so`, `#ho-so`, `#vali`, `#ky-niem`, `#dau-truong`, `#dang-ky`, `#le`. `#admin` hoặc `?admin` tự chuyển sang `admin.html`.
- Cá nhân hóa: thêm `?khach=C%C3%B4%20Lan` vào link để in đúng tên khách trên visa (ưu tiên hơn phiếu đã lưu trên trình duyệt). Ví dụ: `…/?khach=C%C3%B4%20Lan#le`.
- Tôn trọng `prefers-reduced-motion`: tắt hạt bụi nền, confetti, chuyển cảnh và hiệu ứng chuyển động của game; ở bước 4 không tự phát video ảnh bay/clip (chỉ hiện poster tĩnh, người xem bấm nút mới phát); modal clip không tự phát; băng tuyệt kỹ của game ẩn.
- Ba thầy trong game là thầy Vũ Thanh Hiền, thầy Phan Đức Trí và thầy Wolf (tên và đoạn giọng do chủ thiệp cung cấp). Dữ liệu khách chỉ nằm trong Google Sheet của chủ nhân (khi đã cấu hình).

## 2. Cấu trúc thư mục

```
index.html              # Thiệp mời (7 bước)
admin.html              # Trang chủ nhân: xem/xuất/xoá danh sách đăng ký
404.html                # Trang 404 tùy chỉnh của GitHub Pages (tự chứa)
robots.txt              # Chặn admin.html khỏi công cụ tìm kiếm
.nojekyll               # Giữ nguyên file/thư mục bắt đầu bằng “_” khi deploy Pages
css/
  app.css               # Khung thiệp, điều khiển, bước 1–3, RSVP
  screens.css           # Bước 4–7, modal clip, responsive, reduced-motion
  admin.css             # Giao diện trang quản trị
js/
  config.js             # ★ CẤU HÌNH: tên, ngày, địa điểm, endpoint RSVP, version
  rsvp-core.js          # Dùng chung app + admin: localStorage, gọi Apps Script, CSV
  sfx.js                # Hiệu ứng âm thanh tổng hợp bằng Web Audio
  boss.js               # Game “Đấu trường tốt nghiệp” (canvas)
  boss-moves.js         # Hiệu ứng chiêu & va chạm của nhân vật trong đấu trường
  boss-domains.js       # Ba lãnh địa của 3 thầy (bình thường ↔ nổi giận)
  app.js                # Điều phối 7 bước + RSVP + trang lễ
  admin.js              # Logic trang quản trị
backend/
  Code.gs               # ★ Mã Google Apps Script: nhận phiếu + thư mời hàng loạt + email nhắc lịch Gmail 24h (dán vào Apps Script)
assets/
  bay-ky-niem.mp4 / bay-ky-niem-wide.mp4   # Video ảnh bay (dọc / ngang) ~1,5 MB
  bay-poster.jpg / bay-poster-wide.jpg     # Poster tương ứng
  clips/clip00–14.jpg                      # Ảnh thu nhỏ (400×300)
  full/clip00–14.mp4                       # 15 clip kỷ niệm (nổi/cuối + modal xem to)
  voice-hien.mp3 / voice-tri.mp3 / voice-wolf.mp3  # Giọng 3 thầy khi vào trận
  photos/…                                 # Ảnh tĩnh dùng trong thiệp
  favicon.png, icon-192.png, apple-touch-icon.png, og-cover.jpg
```
Thư mục `_work/` (nháp, media gốc) và `Chưa có tiêu đề-1-001/` nằm trong `.gitignore`, không được đẩy lên.
`qr.html` và `qr/` (bộ mã QR + gallery) hiện **chưa được commit** nên chưa có trên GitHub Pages; xem `qr/README.md` để chạy thử cục bộ.

## 3. Chạy thử trên máy

```powershell
cd D:\totnghiep
python -m http.server 8765
```

- Thiệp: <http://localhost:8765/>
- Quản trị: <http://localhost:8765/admin.html>

Có thể mở trực tiếp `index.html` bằng `file://` để xem thiệp (script thường, không dùng ES module), nhưng nên chạy qua HTTP để kiểm tra RSVP, localStorage và gọi Apps Script ổn định như trên GitHub Pages.

## 4. Tùy biến nội dung — `js/config.js`

Mọi thông tin quan trọng nằm trong `window.SITE_CONFIG`:

| Trường | Ý nghĩa |
|---|---|
| `version` | Chuỗi phiên bản tài nguyên (hiện tại `"20270102"`). Dùng để chống cache cho video, poster và giọng 3 thầy do `app.js`/`boss.js` ghép `?v=`. **Mỗi lần sửa CSS/JS/media, tăng số này** trong `config.js` và thay `?v=20270102` trong `index.html`, `admin.html`, `404.html` |
| `name`, `shortName` | Họ tên đầy đủ (in hoa) và tên ngắn trên nametag |
| `school`, `course` | Trường/khu và khóa học |
| `ceremonyISO` | Giờ bắt đầu lễ hiển thị cho khách, ISO 8601 có múi giờ, vd `"2027-01-15T09:00:00+07:00"` — dùng cho đồng hồ đếm ngược và nút Google Calendar. **Phải trùng `EVENT_ISO` trong `backend/Code.gs`** để email nhắc 24h đúng giờ |
| `dateLabel`, `arrivalLabel`, `timeLabel` | Chuỗi hiển thị ngày và giờ trên thiệp (khách chỉ thấy một mốc **09:00** để không đi trễ; `arrivalLabel` = `"Bắt đầu 09:00"`, `timeLabel` = `"09:00"`) |
| `eventTitle`, `eventDurationMinutes`, `inviteUrl` | Tiêu đề, thời lượng dự kiến (mặc định 120 phút) và link thiệp dùng để tạo nút **Thêm vào Google Calendar** |
| `dressCode` | Dòng trang phục ở trang lễ; để chuỗi rỗng `""` để ẩn thẻ trang phục |
| `contactName`, `contactPhone`, `contactPhoneDisplay` | Tên, số điện thoại (dùng cho `tel:` và Zalo) và chuỗi hiển thị ở thẻ liên hệ trang lễ (cũng sửa tay trong `404.html`) |
| `venueName`, `venueAddress`, `mapsQuery` | Địa điểm, địa chỉ và từ khóa nhúng bản đồ Google (iframe) |
| `mapsUrl` | Link Google Maps chính thức cho nút **Mở Google Maps** (mặc định là link rút gọn `https://maps.app.goo.gl/...`; nếu trống sẽ tự tìm theo `mapsQuery`) |
| `mrzLines` | 2 dòng MRZ trang trí ở bước 2 |
| `rsvp.endpoint` | URL Google Apps Script Web App (kết thúc `/exec`). **Để trống** = chế độ xem trước (chỉ lưu máy khách) |
| `rsvp.maxGuests` | Số người đi kèm tối đa hiển thị trong form (mặc định 3). Nếu đổi, sửa cả `MAX_GUESTS` trong `backend/Code.gs` và các `<option>` của `#rsvpPlus` trong `index.html` |

Ngoài ra khi đổi tên/ngày/website hãy cập nhật:
- `<title>`, `<meta name="description">`, thẻ Open Graph/Twitter, `<link rel="canonical">`, `og:url`, `og:image` trong `index.html`.
- Ảnh chia sẻ `assets/og-cover.jpg` (1200×630), favicon, ảnh trong `assets/photos/`, poster/clip.
- Link tuyệt đối `/totnghiep/…` trong `404.html` và `robots.txt` nếu đổi tên repo hoặc dùng tên miền riêng.

## 5. Bật nhận xác nhận thật (Google Sheet + Apps Script)

Khi `rsvp.endpoint` còn trống, form chỉ lưu trên trình duyệt của khách và **nói rõ là chưa gửi tới chủ nhân** (cả trước khi điền lẫn sau khi gửi). Muốn phiếu thật sự về tay chủ nhân, làm một lần các bước sau (khoảng 5 phút):

1. Tạo một **Google Sheet mới** trên tài khoản Google của chủ nhân (đặt tên tùy ý). Không cần tạo cột trước.
2. Trong Sheet: **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xoá nội dung mặc định trong trình soạn code, dán toàn bộ nội dung [`backend/Code.gs`](backend/Code.gs) rồi lưu (Ctrl+S).
4. Trong `Code.gs`, sửa dòng:
   ```js
   var ADMIN_TOKEN = "DOI-MA-QUAN-TRI-DAI-VA-NGAU-NHIEN";
   ```
   thành một chuỗi ngẫu nhiên dài (tối thiểu 12 ký tự theo `MIN_TOKEN_LENGTH`, nên dùng 20–40 ký tự chữ + số). **Không** dùng giá trị mẫu, **không** đặt mã này trong `js/config.js` hay bất kỳ file nào của trang. Có thể đổi `SHEET_NAME` (mặc định `"RSVP"`); để trống `SPREADSHEET_ID` khi tạo script từ chính Sheet đó.
5. Bấm **Triển khai (Deploy) → Triển khai mới (New deployment)** → biểu tượng bánh răng → chọn **Ứng dụng web (Web app)**:
   - **Execute as**: *Me (Tôi)*
   - **Who has access**: *Anyone (Bất kỳ ai)*
   - Bấm **Deploy** → **Authorize access** → chọn tài khoản → **Advanced → Go to … (unsafe) → Allow** (cảnh báo này là bình thường với script cá nhân chưa qua kiểm duyệt của Google).
6. Sao chép **Web app URL** (kết thúc bằng `/exec`). Mở thử URL đó trong trình duyệt: phải thấy JSON `{"ok":true,"service":"totnghiep-rsvp",…}`. Nếu bấm vào mà Google báo lỗi đăng nhập/quyền, làm lại bước 5 với *Who has access = Anyone*.
7. Dán URL vào `js/config.js`:
   ```js
   rsvp: {
     endpoint: "https://script.google.com/macros/s/AKfycb.../exec",
     maxGuests: 3
   }
   ```
   Tăng `version`, cập nhật `?v=` trong `index.html`/`admin.html`, rồi đưa lên mạng (hoặc thử local trước).
8. Kiểm tra thật:
   - Mở thiệp → đến bước **Đăng ký danh dự** → điền và gửi một phiếu thử. Sau khi gửi phải thấy dòng **“Phiếu đã được ghi nhận tới chủ nhân”** và **không** còn cảnh báo “chỉ lưu trên trình duyệt này”.
   - Mở Google Sheet: tab **RSVP** xuất hiện với hàng tiêu đề và phiếu vừa gửi.
   - Mở `admin.html` → nhập `ADMIN_TOKEN` → **Kết nối & tải danh sách máy chủ** → thấy phiếu thử. Xong, có thể xoá phiếu thử ngay trong trang quản trị.
   - Bấm **Sửa thông tin** trên thiệp (cùng trình duyệt) rồi gửi lại: phiếu được **cập nhật** (không nhân đôi) trên cả máy khách lẫn Google Sheet.

> **Quan trọng:** mỗi lần sửa `Code.gs` (kể cả đổi `ADMIN_TOKEN`), phải vào **Deploy → Manage deployments → biểu tượng bút chì → Version: New version → Deploy**. URL `/exec` cũ vẫn trỏ tới phiên bản cũ nếu chỉ bấm Save.

### Máy chủ làm gì?
- `submit` (công khai, đúng nhu cầu khách gửi phiếu): kiểm tra dữ liệu phía máy chủ (họ tên ≤ 80, SĐT 9–15 số, Gmail **1 địa chỉ đơn** — chặn danh sách nhiều người nhận, lời nhắn ≤ 500, số người đi kèm ≤ `MAX_GUESTS`), **upsert theo `id`** (gửi lại thì cập nhật đúng dòng cũ, giữ thời gian gửi ban đầu) — nhưng **chỉ khi trình khách gửi kèm đúng mốc `at` ban đầu**; đoán được `id` mà sai `at` sẽ bị coi là phiếu mới và không ghi đè được phiếu của người khác. Mã phiếu mới là UUID ngẫu nhiên (`crypto.randomUUID`), không suy ra được từ tên/SĐT/Gmail. Bẫy bot `website`, khoá ghi (`LockService`) để tránh ghi đè khi nhiều khách gửi cùng lúc, chống **formula injection** (ký tự `= + - @` đầu ô được vô hiệu hoá, định dạng ô văn bản thuần). Chống lạm dụng bằng `CacheService`: tối đa **30 phiếu mới / 10 phút** và **150 phiếu mới / giờ** (`MAX_NEW_ROWS_PER_10MIN`, `MAX_NEW_ROWS_PER_HOUR`) để không bị bơm phiếu rác làm đầy Sheet. Nếu phiếu đủ điều kiện nhắc lịch ngay (đang trong khung 24 giờ trước lễ, “Chắc chắn sẽ đến”, Gmail hợp lệ, chưa được nhắc, Gmail chưa từng nhận nhắc và còn hạn mức), máy chủ gửi email nhắc ngay trong cùng lock và trả `reminderSent: true`; lỗi gửi mail không làm hỏng việc lưu phiếu. Phản hồi `submit` chỉ trả `{ ok, id, updated, reminderSent }` (không trả lại toàn bộ dữ liệu dòng).
- Nhắc lịch tự động (trigger giờ) cũng giới hạn **tối đa 40 email / giờ** (`MAX_REMINDER_EMAILS_PER_HOUR`) và **không gửi trùng**: mỗi Gmail chỉ nhận 1 email nhắc dù có nhiều dòng trùng; khách còn lại được gửi tiếp ở lượt trigger giờ sau. Hạn mức này chỉ áp cho đường tự động (submit + trigger), không áp cho menu gửi tay của chủ nhân — nhằm hạn chế việc kẻ xấu lợi dụng `submit` công khai để mượn Gmail chủ nhân gửi thư rác.
- `list` / `delete` (chỉ dành cho chủ nhân): bắt buộc `ADMIN_TOKEN` đúng, so sánh không thoát sớm. Thiếu token hoặc token trùng giá trị mẫu/quá ngắn đều bị từ chối.
- Không có mật khẩu hay khoá bí mật nào trong HTML/JS tĩnh.

### Nhắc lịch Gmail tự động trước 24 giờ

`backend/Code.gs` đã có sẵn phần gửi **email HTML nhắc hẹn** theo **mẫu vé mũ tốt nghiệp** (đầu thẻ xanh rêu `#173F2A` với dây chóp vàng, thân vé trắng có ô ngày `Thứ Sáu / 15 / tháng 1`, tên trường, `Đón khách lúc 09:00`, đường xé rách dạng vé, 3 nút hành động **Mở bản đồ chỉ đường** / **Thêm vào Google Calendar** / **Xem thiệp mời**, phần chào cá nhân hoá + liên hệ **Gọi / Nhắn Zalo**): tiêu đề **“Hẹn bạn 9 giờ sáng mai”** khi còn ~24h (gửi sớm hơn tự đổi thành “Còn X ngày Y giờ nữa là đến lễ”); xưng hô, lời chào, dòng “đã đăng ký đi cùng … người” và footer theo đúng thông tin khách trong `RSVP`. **Không hiển thị phần trang phục.** Dùng font `Be Vietnam Pro → Segoe UI / Roboto / SF Pro` (không lỗi dấu tiếng Việt dù Gmail chặn font Google), có MSO conditional, `[data-ogsc]` và dark mode; test 320/390px không tràn; bản plain-text có đủ URL Calendar và liên hệ:

- Chỉ gửi cho khách có xác nhận **“Chắc chắn sẽ đến”** và có **Gmail hợp lệ**. Khách “Chưa chắc” hoặc thiếu Gmail được bỏ qua.
- Gửi **đúng 1 lần** cho mỗi khách: sau khi gửi, cột `remindedAt` (cột K trong tab `RSVP`) được đánh dấu thời gian. Trigger kiểm tra lại mỗi giờ nhưng không gửi trùng.
- Trigger gồm 1 mốc chính xác tại **giờ lễ − 24h** và 1 lần kiểm tra mỗi giờ. Khách xác nhận hoặc sửa phiếu trong khung 24 giờ trước lễ sẽ được gửi nhắc **ngay lúc lưu phiếu** (không chờ trigger giờ); trang thiệp báo thêm “Email nhắc lịch đã được gửi ngay tới Gmail của bạn”. Nếu khách đổi Gmail hoặc đổi từ “chưa chắc” sang “chắc chắn”, dấu `remindedAt` được xoá để lần sau vẫn được nhắc.
- Nội dung nhắc hiển thị thời gian còn lại động theo lúc gửi (`24 giờ`, `23 giờ`, `2 giờ 15 phút`…; nếu gửi sớm hơn 1 ngày thì ghi `13 ngày 22 giờ` cho gọn), không còn cố định 24 giờ.
- Tab `RSVP` tạo từ bản cũ (10 cột) **tự được thêm cột `remindedAt`** ở lần ghi kế tiếp; không cần tạo lại Sheet.

Cách bật (làm 1 lần, sau khi đã dán `Code.gs` mới vào Apps Script):

1. Kiểm tra các hằng đầu file `Code.gs` cho khớp thiệp: `EVENT_ISO` (`"2027-01-15T09:00:00+07:00"`), `EVENT_DATE_LABEL`, `EVENT_TIME_LABEL`, `EVENT_ARRIVAL_TIME`, `EVENT_DRESS_CODE`, `CONTACT_NAME`, `CONTACT_PHONE`, `CONTACT_PHONE_DISPLAY`, `EVENT_VENUE_NAME`, `EVENT_VENUE_ADDRESS`, `EVENT_MAPS_URL`, `INVITATION_URL`, `REMINDER_HOURS_BEFORE` (mặc định `24`), `SENDER_NAME`, `REPLY_TO` (để trống = khách trả lời về tài khoản Gmail đang chạy script).
2. Lưu code, rồi vào **Deploy → Manage deployments → bút chì → Version: New version → Deploy** (để máy chủ nhận phiếu cũng dùng code mới).
3. Mở lại Google Sheet → menu **Thiệp tốt nghiệp** xuất hiện trên thanh menu. Chọn **Gửi nhắc lịch thử cho chính tôi** → cấp quyền gửi Gmail/trigger khi Google hỏi → mở Gmail xem trước giao diện.
4. Chọn **Bật nhắc tự động (trước 24 giờ)**. (Hoặc chạy hàm `setupReminderTrigger()` trong Apps Script editor.) Muốn tắt: **Tắt nhắc tự động** / `removeReminderTrigger()`.
5. Muốn gửi ngay cho toàn bộ khách chắc chắn đến chưa được nhắc (không chờ 24h): **Gửi nhắc lịch ngay (chưa gửi)**.
6. Muốn gửi thử tới **1 khách** mà khách **vẫn nhận nhắc thật khi tới 24 giờ**: dùng **Gửi thử nhắc lịch tới 1 khách (không tính lượt)** → nhập Gmail khách (có trong tab `RSVP` hoặc `Khách mời`). Email gửi ngay với nội dung y như lúc còn 24 giờ, tiêu đề có `[Thử]`, **không** đánh dấu `remindedAt` nên khách vẫn được nhắc thật. **Không** dùng **Gửi nhắc lịch ngay (chưa gửi)** để thử với khách thật vì lệnh đó đánh dấu đã nhắc (mất lượt nhắc 24h). Khách chỉ được nhắc tự động nếu đã RSVP “Chắc chắn sẽ đến” trên thiệp.

> **Lưu ý:** Gmail cá nhân (tài khoản Google thường) giới hạn khoảng **100 người nhận/ngày** qua `MailApp`; nếu danh sách lớn hơn, chia nhỏ hoặc dùng Google Workspace. Email được gửi từ chính tài khoản đang sở hữu Apps Script, tên hiển thị theo `SENDER_NAME`. Link bản đồ trong thiệp (`js/config.js → mapsUrl`) và trong email (`Code.gs → EVENT_MAPS_URL`) là hai chỗ riêng — nhớ sửa cả hai khi đổi địa điểm/link.

### Gửi thư mời hàng loạt qua Gmail (tab “Khách mời”)

Ngoài email nhắc lịch, `Code.gs` có sẵn chức năng gửi **thư mời tốt nghiệp** theo mẫu thiệp điện tử trong `Thiệp (2).html` (nền kem `#FAF9F5`, xanh rêu `#0C2B1F`, font Newsreader/Roboto, vé sự kiện xếp dọc 1 cột để hiển thị gọn trên Gmail điện thoại), đã cá nhân hoá theo từng khách và thêm nút **Xác nhận tham dự** (`?khach=…#dang-ky`), **Xem thiệp mời tương tác**, **Thêm vào Google Calendar**, **Mở bản đồ**; kèm bản plain-text cho ứng dụng không đọc HTML.

Cách dùng (sau khi đã dán `Code.gs` mới và tạo **New version**):

1. Trong Google Sheet, mở menu **Thiệp tốt nghiệp → Gửi thư mời thử cho chính tôi** (lần đầu cấp quyền Gmail nếu Google hỏi) để xem trước trong Gmail. Muốn gửi thử tới **1 khách** mà khách vẫn nhận thư mời thật sau đó: dùng **Gửi thử thư mời tới 1 khách (không tính lượt)** → nhập Gmail khách (phải có trong tab `Khách mời`); thư có tiêu đề `[Thử]`, **không** đánh dấu `sentAt`, và không ảnh hưởng gì tới email nhắc lịch 24 giờ.
2. Mở tab **Khách mời** (script tự tạo khi chạy lần đầu; nếu chưa thấy, chạy lại lệnh menu ở bước 1). Điền mỗi khách một dòng:

   | Cột | Ý nghĩa | Ví dụ |
   |---|---|---|
   | `name` | Họ tên / cách gọi khách | `Cô Lan`, `Minh Anh` |
   | `rel` | Quan hệ (quyết định lời chào) | `Gia đình`, `Thầy cô`, `Bạn bè cùng lớp`, `Bạn bè`, `Khác` |
   | `email` | Gmail của khách (mỗi dòng 1 địa chỉ) | `tenkhach@gmail.com` |
   | `sentAt` | Script tự ghi thời điểm đã gửi — **để trống** khi thêm khách | |

3. Chọn **Gửi thư mời cho khách chưa gửi**: chỉ gửi các dòng có Gmail hợp lệ và `sentAt` trống, hỏi xác nhận số lượng trước khi gửi; gửi xong tự đánh dấu `sentAt` để lần sau không gửi trùng.
4. Cần gửi lại cho tất cả: **Gửi lại thư mời cho tất cả khách** (vẫn hỏi xác nhận).
5. Quy tắc cá nhân hoá: `Thầy cô` → “Kính gửi (Thầy/Cô) …” và gọi “Thầy/Cô”; `Gia đình` → “Thân gửi …”; `Bạn bè` / `Bạn bè cùng lớp` → “Chào …” và gọi “bạn” (dùng “trân trọng mời” thay vì “kính mời”); `Khác` → “Kính gửi …”; thiếu tên → “Kính gửi Quý khách,”. Tên khách được escape HTML trước khi chèn vào thư.
6. Nội dung thư lấy từ các hằng đầu `Code.gs`: `GRADUATE_DEGREE_LINE` (“Tân cử nhân Công nghệ thông tin”), `INVITE_SCHOOL_LINE` (“Đại học Công nghệ TP.HCM”), `EVENT_TIME_LABEL` (09:00 — hiển thị lớn, không ghi 09:30 để khách không đi trễ), `EVENT_VENUE_NAME`, `EVENT_VENUE_ADDRESS`, `EVENT_MAPS_URL`, `INVITATION_URL`, `SENDER_NAME`, `REPLY_TO`. Sửa các hằng này rồi tạo **New version** là thư mời đổi theo.
7. Giới hạn ~**100 người nhận/ngày** với Gmail cá nhân — nếu danh sách dài hơn, chia nhỏ nhiều ngày hoặc dùng Google Workspace; nên gửi thử cho chính mình trước khi gửi hàng loạt.

## 6. Trang quản trị `admin.html`

- Mở `admin.html` (trên máy chủ hoặc GitHub Pages). Trang có `noindex,nofollow`, không được liệt kê ở đâu; ai biết URL vẫn chỉ xem được bản lưu cục bộ của chính họ, muốn lấy danh sách máy chủ phải có `ADMIN_TOKEN`.
- **Kết nối máy chủ**: nhập mã quản trị → **Kết nối & tải danh sách máy chủ** → hiện toàn bộ phiếu trên Google Sheet; nhãn nguồn chuyển sang “máy chủ (Google Sheet)”. Mã chỉ lưu trong `sessionStorage` của tab (đóng tab là mất); nút **Quên mã** xoá mã và quay về danh sách cục bộ.
- **Chưa nhập mã / chưa cấu hình máy chủ**: trang hiển thị phiếu lưu trong `localStorage` của đúng trình duyệt đang mở. Lưu ý trung thực: nếu khách gửi phiếu trên điện thoại của họ và máy chủ chưa được cấu hình, phiếu **không** tự tới máy bạn — chỉ lưu trên máy khách đó.
- **Bảng / thẻ**: bảng đầy đủ trên màn hình ≥ 961px, thẻ xếp dọc dễ đọc trên điện thoại. Tìm kiếm không phân biệt dấu (tên, SĐT, Gmail, lời nhắn…) và lọc theo xác nhận.
- **Xuất CSV**: UTF-8 có BOM, đủ 10 cột (STT, Họ tên, Quan hệ, Xác nhận tham dự, Người đi kèm, Số điện thoại, **Gmail**, Lời nhắn, Thời gian gửi, Mã phiếu), mở trực tiếp bằng Excel; ô bắt đầu bằng ký tự công thức được chống injection. **Xuất JSON**: bản sao lưu đầy đủ để nhập lại.
- **Xoá từng phiếu / Xoá toàn bộ**: luôn hỏi xác nhận. Ở chế độ máy chủ, thao tác **xoá thẳng dòng trên Google Sheet, không hoàn tác** — hãy xuất CSV trước nếu cần. “Xoá toàn bộ” xoá lần lượt từng phiếu rồi đồng bộ lại danh sách thật từ máy chủ; nếu lỗi giữa chừng sẽ báo đã xoá bao nhiêu và hiển thị đúng những phiếu còn lại.
- **Nhập JSON**: gộp vào danh sách **trên trình duyệt này** (thay thế phiếu trùng mã hoặc trùng tên + liên hệ), không gửi lên máy chủ; tiện khi chuyển dữ liệu giữa các máy hoặc khôi phục bản sao lưu.
- Xuất CSV/JSON luôn xuất **toàn bộ nguồn đang xem**, không phụ thuộc ô tìm kiếm hay bộ lọc.

## 7. Đưa lên GitHub Pages

Repo `Visin-8386/totnghiep` đã bật GitHub Pages: **Settings → Pages → Build and deployment: Deploy from a branch → `main` → `/ (root)`**. Có `.nojekyll` nên mọi file được phục vụ nguyên trạng.

Quy trình cập nhật thường ngày:
1. Sửa file (nhớ tăng `version` nếu đổi CSS/JS/media).
2. Chạy thử local (mục 3), đặc biệt kiểm tra RSVP + `admin.html` nếu có sửa form/máy chủ.
3. `git add`, `git commit`, `git push origin main`.
4. Đợi 1–2 phút (tab **Actions** trong repo hiện *pages build and deployment*), mở <https://visin-8386.github.io/totnghiep/> và `…/admin.html`, bấm Ctrl+F5 để tránh cache.

Nếu tạo repo mới: push code → **Settings → Pages** → Deploy from a branch → `main` / `/ (root)` → Save. URL dạng `https://<tài-khoản>.github.io/<tên-repo>/`. Khi đó sửa lại các đường dẫn tuyệt đối trong `index.html` (canonical, OG), `404.html` và `robots.txt`.

**Tên miền riêng:** thêm custom domain trong Settings → Pages, trỏ DNS về GitHub Pages, rồi cập nhật các URL tuyệt đối ở trên. Nhớ đổi `/totnghiep/` trong `404.html` thành `/` nếu đặt ở gốc miền.

## 8. Checklist kiểm thử trước khi phát hành

- [ ] Mở bằng điện thoại + máy tính: S1 quét/giữ hoặc bấm (15 poster clip chưa tải cho tới khi vào S4) → S2 lật 2 thanh + đóng dấu → S3 kéo khóa → S4 video ảnh bay tự phát cùng 6 clip nổi (bản xem trước nhẹ, clip đầy đủ chỉ tải trong modal); bay xong hiện 9 clip cuối (tổng 15 clip); bấm 1 clip mở modal, Tab/Esc điều khiển được, đóng modal focus trở lại thẻ clip. Mạng chậm/không phát được video ảnh bay: sau ~9 giây hiện trạng thái thử lại và nút **Bỏ qua video → xem 15 clip**; bấm bỏ qua vẫn xem đủ 15 clip.
- [ ] **← Quay lại** / thanh tiến trình ở mọi bước; từ S1 bấm **Xem nhanh thông tin lễ →**: ở S7 bấm **Xác nhận tham dự →** sang S6, **← Quay lại** về S7, bấm lần nữa về S1; CTA S7 đổi thành **Xem / sửa xác nhận tham dự →** sau khi đã lưu. Quay lại S2/S3 phải làm mới. Rời S4 giữa chừng thì video/clip dừng; vào lại phát tiếp video ảnh bay; xong rồi thì giữ nguyên 15 clip, không phát lại video/clip; bật/tắt giảm chuyển động không tự phát lại S4.
- [ ] S5: **Vào trận** (nghe giọng thầy Hiền/Trí/Wolf), trả lời đúng/sai, thử cả thắng/thua, **Bỏ qua**; bấm phím **A/B/C** chọn đáp án khi câu hỏi đang mở (không kích hoạt khi đang gõ ô nhập/modal/đang intro); thử màn hình nhỏ 320×568 và xoay ngang 844×390 (không che HUD/đáp án, không tràn ngang); bật `prefers-reduced-motion` trong DevTools → hiệu ứng tĩnh, không confetti/bụi, S4 đứng ở poster (bấm nút mới phát), modal không tự phát.
- [ ] S6: gửi thiếu tên/SĐT/Gmail sai → báo lỗi đúng ô; gửi hợp lệ → phiếu hiện tóm tắt + tiêu đề đổi sang trạng thái đã lưu; tải lại trang cùng trình duyệt → hiện ngay phiếu đã lưu (nút **Sửa thông tin** đưa lại form với nhãn **Lưu thay đổi ✓**); gửi lại không nhân đôi; bấm gửi hai lần liên tiếp không tạo 2 phiếu. Với `?khach=Cô Lan` visa in “Cô Lan” dù máy đã lưu phiếu tên khác (và nếu tên khác phiếu đã lưu thì form để trống, chỉ điền sẵn tên).
- [ ] Trang lễ S7: chỉ hiển thị **09:00** (không có 09:30), nút Google Calendar (09:00–11:00), thẻ trang phục, thẻ liên hệ gọi `tel:0909721206` và Zalo `https://zalo.me/0909721206`; không có hạn chót RSVP ở bất kỳ đâu.
- [ ] Chế độ chưa có endpoint: **trước khi điền** và **sau khi gửi** đều thấy ghi chú “chưa gửi tới chủ nhân”.
- [ ] Chế độ đã có endpoint: phiếu xuất hiện trên Google Sheet; admin tải được; xoá 1 phiếu/xoá tất cả; xuất CSV mở Excel đúng cột Gmail; nhập JSON hoạt động.
- [ ] Nhắc lịch Gmail: menu **Thiệp tốt nghiệp → Gửi nhắc lịch thử cho chính tôi** nhận được email đẹp (mẫu vé mũ tốt nghiệp xanh rêu–vàng), đúng giờ 09:00, đúng địa chỉ, liên hệ tel/Zalo, **không có phần trang phục**, tiếng Việt không lỗi dấu; nút Maps/Thiệp/Calendar hoạt động, bản plain-text có URL Calendar; khách “Chưa chắc” hoặc không có Gmail **không** nhận; mỗi khách “Chắc chắn sẽ đến” chỉ nhận 1 lần (cột `remindedAt` có giá trị); bấm gửi lại không nhân đôi. Thử RSVP/sửa phiếu trong khung 24 giờ cuối: email nhắc gửi **ngay** khi lưu, nội dung ghi đúng số giờ còn lại, và thiệp báo đã gửi nhắc ngay.
- [ ] Thư mời hàng loạt: **Gửi thư mời thử cho chính tôi** nhận đúng mẫu thiệp mới (nền kem, xanh rêu, vé sự kiện, giờ 09:00, không có 09:30), nút **Xác nhận tham dự** mở đúng `?khach=…#dang-ky`, nút thiệp/Calendar/Maps hoạt động, bản plain-text đủ link. Tab **Khách mời**: điền thử 2–3 dòng (một dòng `Thầy cô` tên “Cô Lan”, một dòng `Bạn bè`, một dòng thiếu Gmail) → **Gửi thư mời cho khách chưa gửi** báo đúng số lượng, chỉ gửi dòng hợp lệ, tự ghi `sentAt`, dòng lỗi Gmail bị bỏ qua và báo; chạy lại lần 2 không gửi trùng; **Gửi lại thư mời cho tất cả khách** hỏi xác nhận và gửi lại được.
- [ ] Console trình duyệt không có lỗi CSP/CORS; Google Maps chỉ tải khi bấm **Xem bản đồ**; `404.html` hiển thị đúng 09:00 và liên hệ.
- [ ] Kiểm tra nhanh tương phản chữ/nút: phần lớn đạt WCAG AA/AAA, nhưng vẫn còn vài điểm chưa đạt (chữ hero trên `css/admin.css`, thanh tiến trình trên nền xanh đậm ở `css/app.css`) cần xử lý riêng.

## 9. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Trang ghi “Chế độ xem trước…” hoặc admin ghi “chưa cấu hình máy chủ” | `rsvp.endpoint` trong `js/config.js` còn trống hoặc dán sai URL | Dán URL Web App kết thúc `/exec`, tăng `version`, tải lại không dùng cache |
| Gửi phiếu báo “Không kết nối được máy chủ…” | URL sai/chưa deploy, quyền *Anyone* chưa chọn, chưa cấp quyền, mạng chặn, hoặc CSP chưa cho phép domain | Kiểm tra URL `/exec` mở bằng trình duyệt thấy JSON; làm lại bước 5 mục 5; CSP `connect-src` trong `index.html`/`admin.html` phải có `https://script.google.com https://script.googleusercontent.com` (thêm domain khác nếu bạn dùng nơi khác) |
| Admin báo “Mã quản trị không đúng.” | Nhập sai `ADMIN_TOKEN` (hoặc còn khoảng trắng) | Nhập đúng mã trong `Code.gs`; quên mã thì đổi `ADMIN_TOKEN` rồi tạo **New version** |
| “Máy chủ chưa cấu hình ADMIN_TOKEN…” / “ADMIN_TOKEN quá ngắn…” | Chưa đổi giá trị mẫu hoặc mã dưới 12 ký tự | Đặt chuỗi ngẫu nhiên ≥ 12 ký tự (nên 20–40), tạo **New version** |
| Sửa `Code.gs` xong nhưng máy chủ vẫn chạy code cũ | Chưa tạo phiên bản triển khai mới | Deploy → Manage deployments → bút chì → Version: **New version** → Deploy |
| “Trang tính RSVP không đúng mẫu cột.” | Tab `RSVP` đang có dữ liệu/cột khác mẫu | Đổi `SHEET_NAME` sang tên tab mới, hoặc xoá tab cũ để script tự tạo lại (nhớ sao lưu dữ liệu cũ) |
| “Không tìm thấy Google Sheet…” / lỗi quyền với Sheet | Script độc lập không gắn với Sheet nào | Tạo Apps Script từ **Extensions** của chính Sheet đó, hoặc điền `SPREADSHEET_ID` (phần giữa `/d/…/edit`) |
| Khách gửi phiếu nhưng admin không thấy | Khách gửi lúc endpoint còn trống (chỉ lưu máy khách), hoặc admin đang xem bản cục bộ trong khi phiếu đã lên máy chủ | Cấu hình endpoint; trong admin nhập mã và bấm tải máy chủ |
| Video ảnh bay không phát | Thiếu file media, hoặc trình duyệt chặn phát tự động | Kiểm tra `assets/bay-ky-niem*.mp4`; bấm nút **Thả toàn bộ ảnh bay** để phát, hoặc quay lại S4 để phát tiếp |
| Bản đồ trống | Chưa bấm **Xem bản đồ**, mạng chặn Google, hoặc CSP `frame-src` thiếu domain | Bấm nút tải bản đồ; kiểm tra `frame-src https://www.google.com https://maps.google.com` trong `index.html` |
| Không tải được file CSV/JSON | Trình duyệt chặn blob download hoặc ở chế độ riêng tư hạn chế | Thử lại trên Chrome/Edge/Firefox thường, không dùng chế độ ẩn danh nghiêm ngặt |
| Không có email nhắc lịch | Chưa bật trigger, khách “Chưa chắc”/thiếu Gmail, ngoài khung 24h trước lễ, hoặc chưa cấp quyền Gmail | Mở Sheet → menu **Thiệp tốt nghiệp → Gửi nhắc lịch thử cho chính tôi** để cấp quyền; kiểm tra `EVENT_ISO` trong `Code.gs`; bật lại **Bật nhắc tự động**; xem cột `remindedAt` (K) |
| Menu **Gửi thư mời cho khách chưa gửi** báo “Chưa có khách nào” / không gửi | Chưa có tab **Khách mời** hoặc thiếu dữ liệu ở cột `name`, `rel`, `email`; hoặc khách đã có `sentAt` | Chạy lệnh menu để script tự tạo tab, điền khách đúng 3 cột đầu (cột `sentAt` để trống); muốn gửi lại dùng **Gửi lại thư mời cho tất cả khách** |
| Thư mời gửi lỗi với khách này nhưng khách khác vẫn nhận | Gmail sai định dạng, dòng bị lỗi quota/… | Xem thông báo lỗi sau khi gửi (3 lỗi đầu); sửa Gmail rồi chạy lại **Gửi thư mời cho khách chưa gửi** — khách gửi lỗi chưa có `sentAt` nên sẽ được gửi lại |
| Gửi nhắc bị lỗi “quota” | Vượt giới hạn ~100 người nhận/ngày của Gmail cá nhân | Chia nhỏ danh sách theo ngày hoặc dùng tài khoản Google Workspace |

## 10. Ghi chú kỹ thuật & bảo mật

- **Không inline script**, không `onclick=…`, không framework. CSP đặt bằng `<meta http-equiv="Content-Security-Policy">` ở `index.html` và `admin.html`; mọi mã nguồn là file riêng cùng gốc. Lưu ý: theo đặc tả CSP, `frame-ancestors` bị bỏ qua khi truyền qua `<meta>` và GitHub Pages không đặt HTTP header tuỳ chỉnh; `admin.html` có thêm frame-buster bằng JS khi bật JavaScript.
- **Chống XSS**: cả trang thiệp lẫn admin chỉ dùng `textContent`/DOM API khi hiển thị dữ liệu người dùng; admin không dùng `innerHTML`.
- **Chống CSV injection**: `RsvpCore.buildCsv` thêm dấu `'` trước ô bắt đầu bằng `= + - @`, và server cũng vô hiệu hoá các ô như vậy khi ghi Google Sheet.
- **Riêng tư**: nội dung khách nhập (tên, SĐT, Gmail, lời nhắn) chỉ được gửi tới Apps Script của chủ nhân khi đã cấu hình; không có analytics, không nhúng mạng xã hội, không quảng cáo. Trang có nhúng **Google Fonts** (một yêu cầu tới `fonts.googleapis.com`/`fonts.gstatic.com`, lộ IP và user-agent cho Google; nếu cần tuyệt đối kín có thể tự host font). Giọng 3 thầy trong game do chủ thiệp cung cấp, chỉ dùng cục bộ trong thiệp. Google Maps là iframe chỉ tải sau khi người xem bấm, dùng `referrerpolicy="strict-origin-when-cross-origin"` để không gửi query `?khach=` sang Google.
- **Khóa localStorage** (dùng chung `rsvp-core.js`): `totnghiep_rsvp_list` (danh sách phiếu trên máy khách), `totnghiep_rsvp` (phiếu gần nhất để điền sẵn), `totnghiep_rsvp_migrated_v2` (đánh dấu đã chuyển dữ liệu cũ); `sessionStorage`: `totnghiep_admin_token` (chỉ ở trang admin).
- **Nhắc lịch Gmail**: nội dung email được tạo phía Apps Script (không phải HTML tĩnh trong repo), mọi trường lấy từ khách (họ tên, quan hệ…) đều được escape HTML trước khi chèn; chỉ gửi tới Gmail khách đã tự nguyện điền trong phiếu RSVP và đã xác nhận tham dự. Không gửi cho khách “Chưa chắc”. Dấu gửi lưu ở cột `remindedAt` trong Sheet; có thể xoá giá trị này trong Sheet nếu muốn khách đó được nhắc lại.
- **Thư mời hàng loạt**: nội dung dựng phía Apps Script theo mẫu `Thiệp (2).html` (không tải file ngoài khi gửi), tên khách escape HTML, mỗi dòng tab `Khách mời` chỉ nhận 1 địa chỉ Gmail đơn; dấu gửi lưu ở cột `sentAt`; thao tác gửi khoá bằng `LockService` và luôn hỏi xác nhận trước khi gửi. Danh sách khách chỉ nằm trong Google Sheet của chủ nhân, không đưa lên trang tĩnh.
- **Giới hạn dữ liệu**: họ tên ≤ 80 ký tự, SĐT 9–15 chữ số (≤ 24 ký tự), Gmail ≤ 120, lời nhắn ≤ 500, đi kèm ≤ 3; máy chủ kiểm tra lại toàn bộ.
- **Hiệu năng**: video ảnh bay dùng `<source>` media ngang/dọc, `preload="none"` và chỉ tải khi vào bước 4 (tránh tải sớm lúc mới mở thiệp); 6 clip nổi bắt đầu phát sau video ảnh bay ~1,2 giây để không giành băng thông với video chính; 15 clip là video muted `preload="none"` tự phát trực tiếp không khung/nhãn (khi không bật giảm chuyển động); video trong modal chỉ gắn `src` khi mở. Canvas bụi nền tạm dừng ở các bước toàn màn hình S4/S5, khi ẩn tab hoặc khi bật giảm chuyển động; vòng vẽ canvas của game S5 dừng hẳn khi rời bước, chạy 60fps lúc đấu và hạ xuống ~20fps lúc chờ/đã thắng để đỡ tốn pin; tôn trọng `prefers-reduced-motion`.
- **Bản quyền**: mã nguồn và media trong repo phục vụ thiệp mời tốt nghiệp cá nhân của Lê Hoàng; vui lòng không dùng lại hình ảnh/clip khi chưa được phép.
- **Ảnh nền lãnh địa Đấu trường (`assets/arena/`)**: `macbook-pro.png` từ Wikimedia Commons (*MacBook Pro transparency*, Baryonic Being, CC BY 2.0); `apple-logo.svg`, `siri.svg` và `wolf-icon.svg` từ Wikimedia Commons (public domain / CC0). Đã lưu cục bộ nên trang không gọi mạng ngoài khi chạy.
