/* ============================================================
   THIỆP MỜI TỐT NGHIỆP — admin.js
   Trang quản trị danh sách đăng ký dự lễ.
   - Chỉ dùng DOM API + textContent (không innerHTML dữ liệu người dùng).
   - Mã quản trị chỉ lưu trong sessionStorage (mất khi đóng tab).
   - Có máy chủ (SITE_CONFIG.rsvp.endpoint): tải/xoá trực tiếp Google Sheet.
     Chưa có máy chủ: chỉ đọc/ghi bản lưu localStorage của trình duyệt này.
   ============================================================ */
(function () {
  "use strict";

  // Chống clickjacking: GitHub Pages không cho đặt header X-Frame-Options / CSP frame-ancestors,
  // nên nếu trang quản trị bị nhúng vào iframe thì ẩn nội dung và không chạy tiếp.
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; }
    catch (err) { /* khác origin: không điều hướng được thì ẩn trang bên dưới */ }
    try { document.documentElement.style.display = "none"; }
    catch (err) { /* bỏ qua */ }
    return;
  }

  const Rsvp = window.RsvpCore;
  const $ = (s, r) => (r || document).querySelector(s);

  const endpointState = $("#endpointState");
  const authForm = $("#authForm");
  const adminTokenInput = $("#adminToken");
  const btnConnect = $("#btnConnect");
  const btnLogout = $("#btnLogout");
  const authError = $("#authError");
  const sourceBadge = $("#sourceBadge");
  const stTotal = $("#stTotal"), stYes = $("#stYes"), stPeople = $("#stPeople"), stMaybe = $("#stMaybe");
  const listTitle = $("#listTitle"), resultCount = $("#resultCount");
  const searchInput = $("#searchInput"), attendFilter = $("#attendFilter");
  const btnCsv = $("#btnCsv"), btnJson = $("#btnJson"), btnReload = $("#btnReload"), btnClear = $("#btnClear");
  const listRegion = $("#listRegion"), emptyState = $("#emptyState");
  const tableWrap = $("#tableWrap"), tableBody = $("#tableBody");
  const cardsWrap = $("#cardsWrap"), cardList = $("#cardList");
  const importBox = $("#importBox"), btnImport = $("#btnImport"), importMsg = $("#importMsg");
  const toastEl = $("#toast");

  if (!Rsvp || !endpointState || !toastEl || !listRegion) return;
  const TOOLBAR_BTNS = [btnCsv, btnJson, btnReload, btnClear].filter(Boolean);
  // Chỉ dựng 1 dạng hiển thị theo breakpoint (≥961px: bảng, ≤960px: thẻ) để giảm ~50% DOM.
  const cardViewMq = window.matchMedia ? window.matchMedia("(max-width:960px)") : null;
  const isCardView = () => cardViewMq ? cardViewMq.matches : window.innerWidth <= 960;

  /* ============================================================
     TRẠNG THÁI
     ============================================================ */
  const state = {
    token: "",            // mã quản trị (bộ nhớ + sessionStorage)
    remoteRows: null,     // null = chưa kết nối (đang xem bản local)
    remoteAt: 0,          // thời điểm tải thành công gần nhất
    remoteError: false,
    loading: false,
    busy: false,          // đang xoá (máy chủ)
    query: "",
    attend: "all"
  };

  /* ============================================================
     TIỆN ÍCH
     ============================================================ */
  function hasRemote() {
    try { return !!Rsvp.hasRemote(); } catch (err) { return false; }
  }
  function isRemoteView() { return Array.isArray(state.remoteRows); }
  function getRows() { return isRemoteView() ? state.remoteRows.slice() : Rsvp.loadLocal(); }
  function errorText(err) {
    const msg = err && err.message ? String(err.message) : String(err || "");
    return msg ? msg.slice(0, 300) : "Lỗi không xác định.";
  }
  function normSearch(v) {
    return String(v == null ? "" : v)
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D")
      .toLowerCase().replace(/\s+/g, " ").trim();
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function dash() { return el("span", "empty-val", "—"); }

  let toastTimer = 0;
  function toast(msg, kind) {
    toastEl.textContent = String(msg || "");
    if (kind === "err") toastEl.setAttribute("data-kind", "err");
    else toastEl.removeAttribute("data-kind");
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.classList.remove("show"); }, kind === "err" ? 6000 : 3800);
  }
  function setAuthError(msg) {
    if (!authError) return;
    if (!msg) { authError.textContent = ""; authError.hidden = true; return; }
    authError.textContent = String(msg);
    authError.hidden = false;
  }
  function focusListHeading() {
    if (!listTitle) return;
    try { listTitle.focus(); } catch (err) { /* bỏ qua */ }
  }
  function fileStamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, "0");
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }
  function download(name, text, mime) {
    let url = "";
    try {
      url = URL.createObjectURL(new Blob([text], { type: mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      toast("Không tạo được file tải về: " + errorText(err), "err");
    } finally {
      if (url) setTimeout(() => { try { URL.revokeObjectURL(url); } catch (err) { /* bỏ qua */ } }, 2500);
    }
  }

  /* ============================================================
     GIAO DIỆN: NGUỒN / KẾT NỐI
     ============================================================ */
  function setSourceBadge() {
    const localCount = () => { try { return Rsvp.loadLocal().length; } catch (err) { return 0; } };
    if (state.loading) {
      sourceBadge.dataset.mode = "loading";
      sourceBadge.textContent = "Đang tải danh sách từ máy chủ (Google Sheet)…";
      return;
    }
    if (isRemoteView()) {
      sourceBadge.dataset.mode = "remote";
      const t = state.remoteAt
        ? new Date(state.remoteAt).toLocaleTimeString("vi-VN", { hour12: false })
        : "";
      sourceBadge.textContent = "Nguồn: máy chủ (Google Sheet) · " + state.remoteRows.length + " phiếu" + (t ? " · tải lúc " + t : "");
      return;
    }
    sourceBadge.dataset.mode = "local";
    if (hasRemote()) {
      sourceBadge.textContent = "Nguồn: trình duyệt này · " + localCount() + " phiếu · chưa kết nối máy chủ";
    } else {
      sourceBadge.textContent = "Nguồn: trình duyệt này · " + localCount() + " phiếu · chưa cấu hình máy chủ";
    }
  }

  function syncAuthUI() {
    const remote = hasRemote();
    if (authForm) authForm.hidden = !remote;
    if (!remote) {
      if (btnLogout) btnLogout.hidden = true;
      return;
    }
    const locked = state.loading || state.busy;
    if (adminTokenInput) adminTokenInput.disabled = locked;
    if (btnLogout) btnLogout.hidden = !state.token || locked;
    if (btnConnect) {
      btnConnect.disabled = locked;
      if (state.loading) {
        btnConnect.setAttribute("aria-busy", "true");
        btnConnect.textContent = "⏳ Đang tải danh sách…";
      } else {
        btnConnect.removeAttribute("aria-busy");
        btnConnect.textContent = isRemoteView()
          ? "↻ Tải lại danh sách máy chủ"
          : "Kết nối & tải danh sách máy chủ";
      }
    }
    if (btnReload) btnReload.disabled = locked;
    if (state.loading) {
      endpointState.textContent = "Đang tải danh sách phiếu từ máy chủ (Google Sheet)…";
    } else if (state.remoteError) {
      endpointState.textContent = "Chưa kết nối được máy chủ (xem lỗi bên dưới). " +
        (isRemoteView()
          ? "Danh sách bên dưới có thể là dữ liệu cũ của lần tải trước."
          : "Bên dưới đang là bản lưu trên trình duyệt này.");
    } else if (isRemoteView()) {
      endpointState.textContent = "Đã kết nối máy chủ. Danh sách bên dưới là dữ liệu trên Google Sheet — xoá tại đây tác động trực tiếp lên Sheet.";
    } else {
      endpointState.textContent = "Đã cấu hình máy chủ nhận phiếu. Nhập mã quản trị (ADMIN_TOKEN trong Apps Script) để tải toàn bộ danh sách từ Google Sheet. Khi chưa kết nối, bên dưới chỉ là phiếu lưu trên trình duyệt này.";
    }
  }

  function setBusy(flag) {
    state.busy = !!flag;
    TOOLBAR_BTNS.forEach(b => { b.disabled = state.busy; });
    if (btnImport) btnImport.disabled = state.busy;
    syncAuthUI();
  }

  async function loadRemote(opts) {
    opts = opts || {};
    if (state.loading) return false;
    if (!hasRemote()) {
      setAuthError("Chưa cấu hình máy chủ nhận phiếu trong js/config.js (SITE_CONFIG.rsvp.endpoint đang trống).");
      return false;
    }
    const explicit = opts.token != null;
    const token = String(explicit ? opts.token : state.token).trim();
    if (!token) {
      setAuthError("Nhập mã quản trị trước khi tải danh sách.");
      return false;
    }
    state.loading = true;
    setAuthError("");
    setSourceBadge();
    syncAuthUI();
    try {
      const rows = await Rsvp.remoteList(token);
      state.token = token;
      state.remoteRows = rows;
      state.remoteAt = Date.now();
      state.remoteError = false;
      Rsvp.sessionSet(Rsvp.KEYS.adminToken, token);
      refresh();
      if (!opts.quiet) toast("Đã tải " + rows.length + " phiếu từ máy chủ.");
      return true;
    } catch (err) {
      state.remoteError = true;
      setAuthError("Chưa tải được danh sách máy chủ: " + errorText(err));
      return false;
    } finally {
      state.loading = false;
      setSourceBadge();
      syncAuthUI();
    }
  }

  /* ============================================================
     GIAO DIỆN: THỐNG KÊ + DANH SÁCH
     ============================================================ */
  function refresh() {
    const rows = getRows();
    const s = Rsvp.stats(rows);
    stTotal.textContent = String(s.total);
    stYes.textContent = String(s.yes);
    stPeople.textContent = String(s.people);
    stMaybe.textContent = String(s.maybe);
    renderList(rows);
    setSourceBadge();
    syncAuthUI();
  }

  function attendBadge(attend) {
    const yes = Rsvp.isAttending({ attend: attend });
    return el("span", "badge " + (yes ? "yes" : "maybe"), String(attend || (yes ? Rsvp.ATTEND_YES : Rsvp.ATTEND_MAYBE)));
  }
  function delButton(row, label) {
    const b = el("button", "del-btn", label || "✕ Xoá");
    b.type = "button";
    b.setAttribute("data-del", row.id);
    b.setAttribute("aria-label", "Xoá phiếu của " + row.name);
    return b;
  }
  function cellText(td, value) {
    const v = String(value == null ? "" : value).trim();
    if (v) td.textContent = v; else td.appendChild(dash());
    return td;
  }
  function buildTableRow(row, no) {
    const tr = document.createElement("tr");

    tr.appendChild(el("td", "num", String(no)));

    const tdName = el("td", "name");
    tdName.appendChild(el("b", "", row.name));
    tr.appendChild(tdName);

    tr.appendChild(cellText(el("td"), row.rel));

    const tdAttend = el("td");
    tdAttend.appendChild(attendBadge(row.attend));
    tr.appendChild(tdAttend);

    const plus = parseInt(row.plus, 10) || 0;
    tr.appendChild(cellText(el("td", "plus"), plus > 0 ? "+" + plus : ""));

    tr.appendChild(cellText(el("td"), row.phone));
    tr.appendChild(cellText(el("td"), row.email));
    tr.appendChild(cellText(el("td", "msg"), row.msg));
    tr.appendChild(el("td", "time", Rsvp.formatDate(row.at)));

    const tdAct = el("td", "act");
    tdAct.appendChild(delButton(row, "✕ Xoá"));
    tr.appendChild(tdAct);

    return tr;
  }
  function buildCard(row, no) {
    const li = el("li", "row-card");

    const head = el("div", "rc-head");
    head.appendChild(el("span", "rc-num", "#" + no));
    head.appendChild(attendBadge(row.attend));
    li.appendChild(head);

    li.appendChild(el("div", "rc-name", row.name));

    const dl = document.createElement("dl");
    dl.className = "rc-grid";
    const add = (label, value, cls) => {
      const v = String(value == null ? "" : value).trim();
      if (!v) return;
      const wrap = document.createElement("div");
      wrap.appendChild(el("dt", "", label));
      wrap.appendChild(el("dd", cls || "", v));
      dl.appendChild(wrap);
    };
    add("Quan hệ", row.rel);
    const plus = parseInt(row.plus, 10) || 0;
    if (plus > 0) add("Đi kèm", "+" + plus + " người");
    add("SĐT", row.phone);
    add("Gmail", row.email);
    add("Lời nhắn", row.msg, "rc-msg");
    if (dl.childNodes.length) li.appendChild(dl);

    const foot = el("div", "rc-foot");
    foot.appendChild(el("span", "rc-time", Rsvp.formatDate(row.at)));
    foot.appendChild(delButton(row, "✕ Xoá phiếu"));
    li.appendChild(foot);

    return li;
  }

  function renderList(rows) {
    const q = normSearch(state.query);
    const indexed = [];
    rows.forEach((row, i) => {
      if (state.attend === "yes" && !Rsvp.isAttending(row)) return;
      if (state.attend === "maybe" && Rsvp.isAttending(row)) return;
      if (q) {
        const hay = normSearch([row.name, row.rel, row.attend, row.phone, row.email, row.msg, row.id].join(" "));
        if (hay.indexOf(q) < 0) return;
      }
      indexed.push({ row: row, no: i + 1 });
    });

    resultCount.textContent = indexed.length === rows.length
      ? rows.length + " phiếu"
      : indexed.length + " / " + rows.length + " phiếu";

    tableBody.textContent = "";
    cardList.textContent = "";

    const hasVisible = indexed.length > 0;
    const useCards = isCardView();
    emptyState.hidden = hasVisible;
    tableWrap.hidden = !hasVisible || useCards;
    cardsWrap.hidden = !hasVisible || !useCards;

    if (!hasVisible) {
      let msg;
      if (!rows.length) {
        if (isRemoteView()) {
          msg = "Máy chủ chưa có phiếu đăng ký nào. Khi khách gửi phiếu ở trang thiệp, phiếu sẽ xuất hiện tại đây.";
        } else if (hasRemote()) {
          msg = "Trên trình duyệt này chưa có phiếu nào. Nhập mã quản trị ở trên để tải danh sách từ máy chủ — hoặc phiếu khách gửi trên chính trình duyệt này sẽ hiện tại đây.";
        } else {
          msg = "Chưa có phiếu đăng ký nào trên trình duyệt này. Phiếu khách điền ở trang “Xác nhận tham dự” sẽ được lưu tại đây, nhưng chỉ trên đúng trình duyệt này và chưa gửi tới chủ thiệp.";
        }
      } else {
        msg = "Không có phiếu nào khớp bộ lọc. Hãy xoá từ khoá tìm kiếm hoặc đổi mục “Xác nhận”.";
      }
      emptyState.textContent = msg;
      return;
    }
    emptyState.textContent = "";

    const frag = document.createDocumentFragment();
    indexed.forEach(item => {
      frag.appendChild(useCards ? buildCard(item.row, item.no) : buildTableRow(item.row, item.no));
    });
    (useCards ? cardList : tableBody).appendChild(frag);
  }

  /* ============================================================
     XOÁ PHIẾU
     ============================================================ */
  async function handleDelete(btn) {
    if (state.busy || state.loading) return;
    const id = btn.getAttribute("data-del") || "";
    const rows = getRows();
    const row = rows.find(r => r.id === id);
    if (!row) { refresh(); return; }
    const remote = isRemoteView();
    const ok = window.confirm(remote
      ? "Xoá phiếu của “" + row.name + "” trên máy chủ (Google Sheet)?\n\nDữ liệu thật sẽ bị xoá trực tiếp và không thể hoàn tác."
      : "Xoá phiếu của “" + row.name + "” lưu trên trình duyệt này?");
    if (!ok) return;

    if (!remote) {
      Rsvp.removeLocal(id);
      refresh();
      toast("Đã xoá phiếu của " + row.name + " khỏi trình duyệt này.");
      focusListHeading();
      return;
    }

    setBusy(true);
    const oldLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Đang xoá…";
    try {
      await Rsvp.remoteDelete(state.token, id);
      try { Rsvp.removeLocal(id); } catch (err) { /* bản sao cục bộ không bắt buộc */ }
      if (Array.isArray(state.remoteRows)) {
        state.remoteRows = state.remoteRows.filter(r => r.id !== id);
      }
      refresh();
      toast("Đã xoá phiếu của " + row.name + " khỏi máy chủ.");
      focusListHeading();
    } catch (err) {
      toast("Chưa xoá được phiếu của " + row.name + ": " + errorText(err), "err");
      if (document.contains(btn)) { btn.disabled = false; btn.textContent = oldLabel; }
    } finally {
      setBusy(false);
    }
  }

  async function handleClearAll() {
    if (state.busy || state.loading) return;
    const rows = getRows();
    if (!rows.length) { toast("Danh sách đang trống — không có gì để xoá.", "err"); return; }
    const remote = isRemoteView();
    const ok = window.confirm(remote
      ? "Xoá TOÀN BỘ " + rows.length + " phiếu trên máy chủ (Google Sheet)?\n\nDữ liệu thật sẽ bị xoá trực tiếp và không thể hoàn tác. Nên bấm “Xuất CSV” để sao lưu trước."
      : "Xoá toàn bộ " + rows.length + " phiếu lưu trên trình duyệt này?\n\nChỉ xoá bản lưu cục bộ, không ảnh hưởng máy chủ. Không thể hoàn tác.");
    if (!ok) return;

    if (!remote) {
      Rsvp.clearLocal();
      refresh();
      toast("Đã xoá toàn bộ phiếu lưu trên trình duyệt này.");
      focusListHeading();
      return;
    }

    setBusy(true);
    let deleted = 0;
    let failure = "";
    const ids = rows.map(r => r.id);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      toast("Đang xoá trên máy chủ… " + deleted + "/" + ids.length);
      try {
        await Rsvp.remoteDelete(state.token, id);
        deleted++;
        try { Rsvp.removeLocal(id); } catch (err) { /* bỏ qua */ }
        if (Array.isArray(state.remoteRows)) {
          state.remoteRows = state.remoteRows.filter(r => r.id !== id);
        }
        if (deleted % 25 === 0 || i === ids.length - 1) refresh();
      } catch (err) {
        failure = errorText(err);
        break;
      }
    }
    // Đồng bộ lại đúng trạng thái thật trên máy chủ (kể cả khi phải dừng giữa chừng)
    const synced = await loadRemote({ quiet: true });
    if (!synced && state.remoteRows) {
      // Không đồng bộ được: bỏ danh sách cũ thay vì trình bày nó như dữ liệu máy chủ.
      state.remoteRows = null;
      refresh();
    }
    setBusy(false);
    if (failure) {
      if (synced) refresh();
      toast("Đã xoá " + deleted + "/" + ids.length + " phiếu rồi dừng: " + failure, "err");
    } else {
      toast("Đã xoá toàn bộ " + deleted + " phiếu trên máy chủ.");
      focusListHeading();
    }
  }

  /* ============================================================
     SỰ KIỆN
     ============================================================ */
  if (authForm) {
    authForm.addEventListener("submit", async e => {
      e.preventDefault();
      if (state.loading || state.busy) return;
      const token = adminTokenInput.value.trim();
      if (!token) {
        setAuthError("Nhập mã quản trị trước khi kết nối.");
        try { adminTokenInput.focus(); } catch (err) { /* bỏ qua */ }
        return;
      }
      const ok = await loadRemote({ token: token });
      if (ok) adminTokenInput.value = "";
    });
  }
  if (btnLogout) {
    btnLogout.addEventListener("click", () => {
      if (state.loading || state.busy) return;
      Rsvp.sessionRemove(Rsvp.KEYS.adminToken);
      state.token = "";
      state.remoteRows = null;
      state.remoteAt = 0;
      state.remoteError = false;
      if (adminTokenInput) adminTokenInput.value = "";
      setAuthError("");
      refresh();
      toast("Đã quên mã quản trị và ngắt kết nối máy chủ. Danh sách bên dưới là bản lưu trên trình duyệt này.");
      try { if (adminTokenInput) adminTokenInput.focus(); } catch (err) { /* bỏ qua */ }
    });
  }

  if (btnReload) {
    btnReload.addEventListener("click", async () => {
      if (state.loading || state.busy) return;
      if (hasRemote() && state.token) {
        await loadRemote();
      } else {
        refresh();
        toast("Đã đọc lại danh sách lưu trên trình duyệt này.");
      }
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener("click", () => {
      const rows = getRows();
      if (!rows.length) { toast("Chưa có phiếu nào để xuất CSV.", "err"); return; }
      download("danh-sach-du-le-" + fileStamp() + ".csv", Rsvp.buildCsv(rows), "text/csv;charset=utf-8");
      toast("Đã tạo file CSV gồm " + rows.length + " phiếu (đủ cột Gmail, mở bằng Excel).");
    });
  }
  if (btnJson) {
    btnJson.addEventListener("click", () => {
      const rows = getRows();
      if (!rows.length) { toast("Chưa có phiếu nào để xuất JSON.", "err"); return; }
      download("danh-sach-du-le-" + fileStamp() + ".json", JSON.stringify(rows, null, 2), "application/json;charset=utf-8");
      toast("Đã tạo file JSON gồm " + rows.length + " phiếu.");
    });
  }
  if (btnClear) btnClear.addEventListener("click", handleClearAll);

  listRegion.addEventListener("click", e => {
    const t = e.target;
    const btn = t && t.closest ? t.closest("[data-del]") : null;
    if (!btn || !listRegion.contains(btn)) return;
    handleDelete(btn);
  });

  if (cardViewMq) {
    const onViewChange = () => renderList(getRows());
    if (cardViewMq.addEventListener) cardViewMq.addEventListener("change", onViewChange);
    else if (cardViewMq.addListener) cardViewMq.addListener(onViewChange);
  }
  if (searchInput) {
    let searchTimer = 0;
    searchInput.addEventListener("input", () => {
      state.query = searchInput.value || "";
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderList(getRows()), 90);
    });
  }
  if (attendFilter) {
    attendFilter.addEventListener("change", () => {
      state.attend = attendFilter.value || "all";
      renderList(getRows());
    });
  }

  function setImportMsg(msg, isErr) {
    if (!importMsg) return;
    importMsg.textContent = msg || "";
    if (isErr) importMsg.setAttribute("data-kind", "err");
    else importMsg.removeAttribute("data-kind");
  }
  if (btnImport) {
    btnImport.addEventListener("click", () => {
      if (state.busy) return;
      const raw = importBox.value.trim();
      if (!raw) {
        setImportMsg("Chưa dán dữ liệu JSON — hãy dán mảng JSON hoặc một phiếu đơn rồi thử lại.", true);
        try { importBox.focus(); } catch (err) { /* bỏ qua */ }
        return;
      }
      if (raw.length > 400000) {
        setImportMsg("Dữ liệu quá lớn (tối đa 400.000 ký tự). Hãy chia nhỏ bản sao lưu rồi nhập từng phần.", true);
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        setImportMsg("Dữ liệu dán vào không phải JSON hợp lệ — kiểm tra dấu ngoặc, dấu phẩy rồi thử lại.", true);
        return;
      }
      let incoming;
      if (Array.isArray(parsed)) incoming = parsed;
      else if (parsed && typeof parsed === "object") incoming = [parsed];
      else incoming = null;
      if (!incoming) {
        setImportMsg("JSON cần là một phiếu (object) hoặc mảng các phiếu.", true);
        return;
      }
      if (!incoming.length) {
        setImportMsg("Mảng JSON đang trống — không có phiếu nào để nhập.", true);
        return;
      }
      if (incoming.length > 2000) {
        setImportMsg("Quá nhiều mục trong một lần nhập (tối đa 2.000 mục).", true);
        return;
      }
      let valid = 0;
      for (const item of incoming) { if (Rsvp.normalizeRow(item)) valid++; }
      if (!valid) {
        setImportMsg("Không có phiếu hợp lệ nào — mỗi phiếu cần có ít nhất trường “name” (họ tên).", true);
        return;
      }
      let before = [], after = [];
      try {
        before = Rsvp.loadLocal();
        after = Rsvp.mergeLocal(incoming);
      } catch (err) {
        setImportMsg("Không gộp được dữ liệu: " + errorText(err), true);
        return;
      }
      const added = Math.max(0, after.length - before.length);
      const skipped = incoming.length - valid;
      let msg = "Đã gộp vào danh sách trình duyệt này: " + before.length + " → " + after.length +
        " phiếu (thêm " + added + ", cập nhật/trùng " + (valid - added) + ").";
      if (skipped > 0) msg += " Bỏ qua " + skipped + " mục thiếu tên hoặc không hợp lệ.";
      if (isRemoteView()) msg += " Danh sách trên máy chủ không thay đổi.";
      importBox.value = "";
      refresh();
      setImportMsg(msg, false);
      toast(isRemoteView()
        ? "Đã gộp JSON vào bản lưu trên trình duyệt này (không gửi lên máy chủ)."
        : "Đã gộp JSON vào danh sách trên trình duyệt này.");
    });
  }

  /* ============================================================
     KHỞI ĐỘNG
     ============================================================ */
  function boot() {
    Rsvp.onStorageError(function () {
      toast("Trình duyệt không cho lưu dữ liệu cục bộ (localStorage) — có thể do chế độ ẩn danh hoặc bộ nhớ đã đầy.", "err");
    });
    if (!hasRemote()) {
      endpointState.textContent = "Chưa cấu hình máy chủ nhận phiếu (SITE_CONFIG.rsvp.endpoint đang trống trong js/config.js). Trang chỉ hiển thị phiếu lưu trên trình duyệt này — phiếu khách gửi trên máy khác sẽ không xuất hiện ở đây.";
    }
    refresh();
    if (hasRemote()) {
      const saved = String(Rsvp.sessionGet(Rsvp.KEYS.adminToken) || "").trim();
      if (saved) {
        state.token = saved;
        loadRemote();
      }
    }
  }
  boot();
})();
