/* =========================================================
   مَدار الأول — مؤشرات المدرسة 94058
   مصدر القيم:
   1) data/indicators.json  ← القيم «المنشورة» للجميع (عدّليها في المستودع)
   2) localStorage           ← تعديلات هذا المتصفح فقط
   زر «تصدير» يُنزّل ملف JSON جاهزًا ليحل محل data/indicators.json.
   ========================================================= */
(function () {
  "use strict";

  const ROOT = document.body.dataset.root || "";
  const STORE_KEY = "madar.indicators.94058";

  // نسخة احتياطية مدمجة (تُستخدم عند فتح الصفحة من الجهاز مباشرة file://)
  const FALLBACK = {
    version: 6,
    school: { id: "94058", name: "المدرسة الأولى الابتدائية والروضة التاسعة بشرورة", office: "تعليم نجران" },
    overall: {
      label: "الأداء العام", value: 78.7, before: 78.1, delta: 0.6, updated: "2026-10-13",
      band: { label: "المتوسط", min: 71, max: 89.9 },
    },
    items: [],
  };

  const $ = (s, r = document) => r.querySelector(s);
  const fmt = (n) => (n !== "" && n !== null && Number.isFinite(+n) ? String(Math.round(+n * 10) / 10) : "—");
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);

  let published = FALLBACK;
  let state = FALLBACK;

  async function loadPublished() {
    try {
      const res = await fetch(ROOT + "data/indicators.json", { cache: "no-cache" });
      if (res.ok) published = await res.json();
    } catch (_) { /* file:// أو بلا اتصال: نستخدم النسخة المدمجة */ }
  }

  function loadLocal() {
    try { const raw = localStorage.getItem(STORE_KEY); return raw ? JSON.parse(raw) : null; }
    catch (_) { return null; }
  }
  function saveLocal(data) {
    data.savedAt = new Date().toISOString();
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  }

  /* ---------- التنسيق ---------- */
  function formatDates(iso) {
    const d = new Date(iso + "T12:00:00");
    if (isNaN(d)) return { greg: iso, hijri: "" };
    const greg = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(d);
    let hijri = "";
    try { hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(d); } catch (_) {}
    return { greg, hijri };
  }

  /* ---------- العرض ---------- */
  function renderOverall() {
    const o = state.overall;
    const s = state.school;
    $("#ic-school-name").textContent = s.name;
    $("#ic-school-id").textContent = s.id;
    $("#ic-label").innerHTML = esc(o.label || "المؤشر العام") + (o.before !== undefined && o.before !== "" && Number.isFinite(+o.before) ? ` · قبل: <bdi>${fmt(o.before)}%</bdi>` : "");
    const num = $("#ic-number");
    num.dataset.count = fmt(o.value); num.dataset.suffix = "%"; delete num.dataset.counted;
    if (!num.dataset.rvdone) { num.textContent = "0%"; } else { num.textContent = fmt(o.value) + "%"; }
    num.dataset.rvdone = "1";

    const delta = +o.delta;
    const deltaEl = $("#ic-delta");
    deltaEl.className = "chip " + (delta > 0 ? "chip-up" : delta < 0 ? "chip-down" : "");
    deltaEl.innerHTML = `${delta > 0 ? "▲" : delta < 0 ? "▼" : "●"} <bdi>${delta > 0 ? "+" : ""}${fmt(delta)}</bdi> نقطة`;
    deltaEl.setAttribute("aria-label", `التغير ${delta > 0 ? "ارتفاع" : delta < 0 ? "انخفاض" : "ثبات"} ${Math.abs(delta)} نقطة`);

    const b = o.band || {};
    $("#ic-band").innerHTML = `${esc(b.label || "")} <bdi>(${fmt(b.min)}–${fmt(b.max)}%)</bdi>`;
    const inBand = o.value >= b.min && o.value <= b.max;
    $("#ic-band").title = inBand ? "القيمة ضمن هذا النطاق" : "القيمة خارج هذا النطاق";

    const { greg, hijri } = formatDates(o.updated);
    $("#ic-updated").setAttribute("datetime", o.updated);
    $("#ic-updated").textContent = greg;
    $("#ic-updated-hijri").textContent = hijri ? `الموافق ${hijri}` : "";

    // شريط النطاق
    const v = clamp(+o.value, 0, 100);
    $("#band-range").style.insetInlineStart = clamp(b.min, 0, 100) + "%";
    $("#band-range").style.width = clamp(b.max - b.min, 0, 100) + "%";
    $("#band-band-label").textContent = `نطاق «${b.label || ""}»`;
    const fill = $("#band-fill"), mark = $("#band-marker");
    requestAnimationFrame(() => {
      fill.style.width = `calc(${v}% - 6px)`;
      mark.style.insetInlineStart = v + "%";
    });
    $("#band-track").setAttribute("aria-valuenow", v);
    $("#band-track").setAttribute("aria-valuetext", `${fmt(v)}% ضمن نطاق ${b.label} من ${b.min} إلى ${b.max}`);

  }

  function renderItems() {
    const grid = $("#indicators-grid");
    const items = state.items || [];
    if (!items.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
        <p>لم تُضف مؤشرات منصة مدرستي الأخرى بعد. أضيفيها بالاسم والنسبة كما تظهر في المنصة.</p>
        <button class="btn btn-primary" type="button" data-open-editor>إضافة مؤشرات</button></div>`;
      return;
    }
    grid.innerHTML = items.map((it) => {
      const v = Number.isFinite(+it.value) && it.value !== "" ? +it.value : null;
      const d = Number.isFinite(+it.delta) && it.delta !== "" && it.delta !== null ? +it.delta : null;
      const dChip = d === null ? "" : `<span class="chip ${d > 0 ? "chip-up" : d < 0 ? "chip-down" : ""}">${d > 0 ? "▲" : d < 0 ? "▼" : "●"} <bdi>${d > 0 ? "+" : ""}${fmt(d)}</bdi></span>`;
      const cls = v === null ? "" : v >= 90 ? " g" : v >= 71 ? " o" : " r";
      const bf = Number.isFinite(+it.before) && it.before !== "" && it.before !== undefined ? `<span class="before">قبل: <bdi>${fmt(it.before)}%</bdi></span>` : "";
      return `<article class="card mini${cls}">
        <h3>${esc(it.name || "مؤشر بلا اسم")}</h3>
        <div class="row">${dChip || "<span></span>"}<span class="val"${v === null ? "" : ` data-count="${fmt(v)}" data-suffix="%"`}>${v === null ? "—" : "0%"}</span></div>
        <div class="meter" role="presentation"><i style="width:0;transition:width 1.2s cubic-bezier(.2,.8,.2,1)" data-w="${v === null ? 0 : clamp(v, 0, 100)}%"></i></div>
        ${bf}${it.note ? `<p class="note">${esc(it.note)}</p>` : ""}
      </article>`;
    }).join("");
  }

  /* الرئيسية: النسبة العامة فقط */
  function renderHome() {
    const o = state.overall, sr = $("#badge-sr"), n = $("[data-overall]");
    if (sr) sr.textContent = `${o.label || "المؤشر العام"} للمدرسة ${fmt(o.value)} بالمئة.`;
    if (n && n.dataset.count !== fmt(o.value)) {
      const m = n.cloneNode(); // عنصر جديد حتى لا يكمل العدّاد القديم إلى القيمة السابقة
      m.dataset.count = fmt(o.value); delete m.dataset.counted; m.textContent = "0%";
      n.replaceWith(m); m.parentElement.dispatchEvent(new CustomEvent("madar:rendered", { bubbles: true }));
    }
  }

  function render() {
    if (!$("#indicators")) { renderHome(); return; }
    renderOverall(); renderItems();
    ["#indicators", "#indicators-grid"].forEach((s) => $(s).dispatchEvent(new CustomEvent("madar:rendered", { bubbles: true })));
    document.dispatchEvent(new CustomEvent("madar:indicators"));
  }

  /* ---------- نافذة التعديل ---------- */
  function rowTemplate(it) {
    return `<div class="item-row" data-id="${esc(it.id)}">
      <div class="field f-name"><label>اسم المؤشر</label><input name="name" value="${esc(it.name)}" placeholder="مثال: نسبة حضور الطالبات" required></div>
      <div class="field"><label>النسبة %</label><input name="value" type="number" step="0.1" min="0" max="100" value="${esc(it.value)}" inputmode="decimal"></div>
      <div class="field"><label>التغير (نقطة)</label><input name="delta" type="number" step="0.1" value="${esc(it.delta)}" inputmode="decimal"></div>
      <div class="field f-note"><label>ملاحظة</label><input name="note" value="${esc(it.note)}" placeholder="اختياري"></div>
      <button type="button" class="btn btn-danger btn-icon" data-remove aria-label="حذف المؤشر">✕</button>
    </div>`;
  }

  /* الحقول بالمعرّف: أسماء حقول الصفوف (value, delta) تتكرر داخل النموذج */
  function openEditor() {
    const dlg = $("#editor");
    const o = state.overall;
    $("#f-value").value = o.value;
    $("#f-delta").value = o.delta;
    $("#f-updated").value = o.updated;
    $("#f-bandLabel").value = o.band.label;
    $("#f-bandMin").value = o.band.min;
    $("#f-bandMax").value = o.band.max;
    $("#item-rows").innerHTML = (state.items || []).map(rowTemplate).join("");
    dlg.showModal();
  }

  function readEditor() {
    const num = (x) => (x === "" ? "" : +x);
    const prev = Object.fromEntries((state.items || []).map((it) => [it.id, it]));
    const items = [...$("#item-rows").querySelectorAll(".item-row")].map((row) => ({
      ...(prev[row.dataset.id] || {}),
      id: row.dataset.id,
      name: row.querySelector('[name="name"]').value.trim(),
      value: num(row.querySelector('[name="value"]').value),
      delta: num(row.querySelector('[name="delta"]').value),
      note: row.querySelector('[name="note"]').value.trim(),
    })).filter((it) => it.name);
    return {
      ...state,
      overall: {
        ...state.overall,
        value: +$("#f-value").value,
        delta: +$("#f-delta").value,
        updated: $("#f-updated").value,
        band: { label: $("#f-bandLabel").value.trim(), min: +$("#f-bandMin").value, max: +$("#f-bandMax").value },
      },
      items,
    };
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function exportJSON() {
    const data = { ...state }; delete data.savedAt;
    const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "indicators.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importJSON(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data.overall || data.school?.id !== "94058") throw new Error("bad");
        state = data; saveLocal(state); render(); $("#editor").close(); toast("تم الاستيراد والحفظ");
      } catch (_) { toast("الملف غير صالح أو لا يخص المدرسة 94058"); }
    };
    r.readAsText(file);
  }

  function bind() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-editor]")) openEditor();
      const rm = e.target.closest("[data-remove]");
      if (rm) rm.closest(".item-row").remove();
    });
    $("#add-item").addEventListener("click", () => {
      $("#item-rows").insertAdjacentHTML("beforeend", rowTemplate({ id: uid(), name: "", value: "", delta: "", note: "" }));
      $("#item-rows .item-row:last-child input").focus();
    });
    $("#editor-close").addEventListener("click", () => $("#editor").close());
    $("#editor-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (+$("#f-bandMin").value > +$("#f-bandMax").value) { toast("الحد الأدنى للنطاق أكبر من الأعلى"); return; }
      state = readEditor(); saveLocal(state); render(); $("#editor").close(); toast("تم الحفظ في هذا المتصفح");
    });
    $("#export-json").addEventListener("click", () => { state = readEditor(); exportJSON(); });
    $("#import-json").addEventListener("change", (e) => { if (e.target.files[0]) importJSON(e.target.files[0]); e.target.value = ""; });
    $("#reset-local").addEventListener("click", () => {
      localStorage.removeItem(STORE_KEY); state = structuredClone(published); render(); $("#editor").close(); toast("أُعيدت القيم المنشورة");
    });
  }

  async function init() {
    await loadPublished();
    const local = loadLocal();
    state = local && (local.version || 1) >= (published.version || 1) ? local : structuredClone(published);
    if (local && state !== local) localStorage.removeItem(STORE_KEY);
    state.items = (state.items || []).map((it) => ({ id: it.id || uid(), ...it }));
    render();
    if ($("#editor")) bind();
  }

  window.MadarIndicators = { init, get: () => state };
})();
