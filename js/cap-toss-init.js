/* Gắn hoạt họa "nhân vật chạy ra tung mũ" (cap-toss.js) vào nút Tung mũ ở màn Lễ.
   app.js vẫn lo phần cũ (nút bấm, confetti, đếm ngược); script này chỉ nghe khi
   nút chuyển sang "Đã tung mũ!" rồi chạy nhân vật tung mũ và hiện lời cảm ơn. */
(function () {
  "use strict";
  var btn = document.getElementById("tossBtn");
  var le = document.getElementById("le");
  var cv = document.getElementById("capTossCv");
  var capSub = document.getElementById("capSub");
  var tossStatus = document.getElementById("tossStatus");
  if (!btn || !le || !cv) return;

  var THANKS = "Cảm ơn mọi người đã theo dõi hành trình 4 năm đại học của Hoàng! Hẹn gặp mọi người ở lễ tốt nghiệp nhé.";
  var played = false, playing = false, doneTimer = 0, playHandle = null;

  /* dừng vòng lặp RAF của CapToss để không vẽ tiếp sau khi đã xong/đã reset
     (tránh hai vòng lặp cùng ghi lên một canvas khi tung mũ lại quá nhanh) */
  function stopPlay() {
    if (playHandle && playHandle.stop) { try { playHandle.stop(); } catch (e) { /* bỏ qua */ } }
    playHandle = null;
  }

  /* nhân vật đã nói xong và chạy ra khỏi sân khấu trong canvas:
     lúc này mới thay dòng dưới tiêu đề bằng lời cảm ơn và trả lại trang */
  function finish() {
    if (!playing) return;
    playing = false;
    stopPlay();
    window.clearTimeout(doneTimer);
    if (tossStatus) tossStatus.textContent = "Đã tung mũ! " + THANKS;
    hideOverlay(true);
  }

  function hideOverlay(setSub) {
    cv.classList.remove("show");
    le.classList.remove("capping");
    if (setSub && capSub) capSub.textContent = THANKS;
  }

  function reset() {
    played = false;
    playing = false;
    stopPlay();
    window.clearTimeout(doneTimer);
    hideOverlay(false);
    try {
      var c = cv.getContext("2d");
      if (c) c.clearRect(0, 0, cv.width, cv.height);
    } catch (e) { /* bỏ qua */ }
  }

  function start() {
    if (played || playing) return;
    played = true;
    playing = true;
    le.classList.add("capping"); // ẩn mũ SVG cũ + vệt vàng, tránh lòi hai chiếc mũ
    cv.classList.add("show");
    if (!window.CapToss) { finish(); return; }
    try {
      playHandle = window.CapToss.play(cv, { onDone: finish });
    } catch (e) {
      if (window.console) console.warn(e);
      finish();
      return;
    }
    doneTimer = window.setTimeout(finish, 11500); // dự phòng nếu tải hình lỗi
  }

  var obs = new MutationObserver(function () {
    var t = (btn.textContent || "").trim();
    if (t === "Đã tung mũ!") start();
    else if (t === "Tung mũ!") reset();
  });
  obs.observe(btn, { childList: true, characterData: true, subtree: true });
})();
