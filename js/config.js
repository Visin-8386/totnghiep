/* ============================================================
   CẤU HÌNH THIỆP — sửa mọi thông tin quan trọng tại đây
   Sau khi sửa, tăng `version` để trình duyệt tải lại file mới.
   ============================================================ */
window.SITE_CONFIG = {
  version: "20261229",

  /* --- Thông tin tân cử nhân --- */
  name: "LÊ HOÀNG",
  shortName: "Sin",
  school: "HUTECH — Khu E",
  course: "Khóa 2022",

  /* --- Thời gian & địa điểm lễ --- */
  ceremonyISO: "2027-01-15T07:30:00+07:00", // giờ bắt đầu lễ chính (ISO 8601, GMT+7)
  dateLabel: "Thứ Sáu · 15 / 01 / 2027",
  timeLabel: "Lễ chính 07:30 · Chụp hình kỷ niệm 09:00",
  venueName: "HUTECH — Khu E",
  venueAddress: "Đại học Công nghệ TP.HCM (HUTECH) — Khu E",
  mapsQuery: "HUTECH Khu E",

  /* --- Dòng MRZ trang trí trên hồ sơ (2 dòng, đồng bộ năm với lễ) --- */
  mrzLines: [
    "P<VNM<LE<<HOANG<<GRAD<2027<<<<<<<<<<<<<<<<",
    "L2027<<HUTECH<KHU<E<<0D<<0M01<<READY<<<<<<7"
  ],

  /* --- Nhận xác nhận tham dự (RSVP) ---
     endpoint: dán URL Google Apps Script Web App (.../exec) sau khi làm theo
     hướng dẫn trong README.md (mục "Nhận xác nhận tham dự").
     Để trống: trang chạy ở chế độ xem trước, phiếu chỉ lưu trên trình duyệt
     của khách và KHÔNG gửi tới chủ nhân.
     KHÔNG đặt mật khẩu quản trị trong file này — mật khẩu nằm trong Apps Script. */
  rsvp: {
    endpoint: "",
    maxGuests: 3
  }
};
