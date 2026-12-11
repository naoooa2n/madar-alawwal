/* =========================================================
   مَدار الأول — عارض PDF داخل الصفحة
   يعرض الملف مباشرة دون فتح تبويب جديد، باستخدام PDF.js
   (نسخة محلية في assets/vendor/pdfjs). أي عنصر يحمل
   data-pdf="المسار" يفتح العارض عند الضغط.
   ========================================================= */
(function () {
  "use strict";
  const ROOT = document.body.dataset.root || "./";
  const LIB = ROOT + "assets/vendor/pdfjs/";
  let libPromise = null, doc = null, task = null, zoom = 1, io = null, current = "";

  function loadLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    libPromise ??= new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = LIB + "pdf.min.js";
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB + "pdf.worker.min.js"; ok(window.pdfjsLib); };
      s.onerror = () => { libPromise = null; fail(new Error("lib")); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  function ui() {
    let d = document.getElementById("pdfv");
    if (d) return d;
    document.body.insertAdjacentHTML("beforeend", `
      <dialog id="pdfv" class="pdfv" aria-labelledby="pdfv-title">
        <div class="pdfv-bar">
          <h2 id="pdfv-title"></h2>
          <span class="pdfv-info" id="pdfv-info" aria-live="polite"></span>
          <div class="pdfv-tools">
            <button type="button" class="btn btn-soft btn-icon" data-v="out" aria-label="تصغير">−</button>
            <button type="button" class="btn btn-soft btn-icon" data-v="in" aria-label="تكبير">+</button>
            <a class="btn btn-soft btn-sm" id="pdfv-open" target="_blank" rel="noopener">فتح في تبويب</a>
            <a class="btn btn-primary btn-sm" id="pdfv-dl" download>تنزيل</a>
            <button type="button" class="btn btn-soft btn-icon" data-v="close" aria-label="إغلاق العارض">✕</button>
          </div>
        </div>
        <div class="pdfv-pages" id="pdfv-pages" tabindex="0"></div>
      </dialog>`);
    d = document.getElementById("pdfv");
    d.addEventListener("click", (e) => {
      const a = e.target.closest("[data-v]")?.dataset.v;
      if (a === "close") d.close();
      if (a === "in" && zoom < 2.5) { zoom = +(zoom + 0.25).toFixed(2); layout(); }
      if (a === "out" && zoom > 0.5) { zoom = +(zoom - 0.25).toFixed(2); layout(); }
    });
    d.addEventListener("close", cleanup);
    let rt = 0;
    window.addEventListener("resize", () => { if (d.open) { clearTimeout(rt); rt = setTimeout(layout, 200); } });
    return d;
  }

  function cleanup() {
    io?.disconnect(); io = null;
    task?.destroy(); task = null; doc = null;
    document.getElementById("pdfv-pages").innerHTML = "";
  }

  // يحجز مكان كل صفحة بأبعادها، ويرسمها عند ظهورها فقط
  async function layout() {
    if (!doc) return;
    const host = document.getElementById("pdfv-pages");
    const avail = Math.min(host.clientWidth - 24, 1100);
    io?.disconnect();
    io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) draw(en.target); }), { root: host, rootMargin: "800px 0px" });
    host.innerHTML = "";
    const first = await doc.getPage(1);
    const base = first.getViewport({ scale: 1 });
    for (let i = 1; i <= doc.numPages; i++) {
      const w = Math.round(avail * zoom);
      const slot = document.createElement("div");
      slot.className = "pdfv-page";
      slot.dataset.n = i;
      slot.style.width = w + "px";
      slot.style.aspectRatio = `${base.width} / ${base.height}`;
      host.appendChild(slot);
      io.observe(slot);
    }
    document.getElementById("pdfv-info").textContent = `${doc.numPages} ${doc.numPages > 10 ? "صفحة" : doc.numPages > 2 ? "صفحات" : doc.numPages === 2 ? "صفحتان" : "صفحة"} · ${Math.round(zoom * 100)}%`;
  }

  async function draw(slot) {
    if (slot.dataset.done || !doc) return;
    slot.dataset.done = "1";
    const page = await doc.getPage(+slot.dataset.n);
    const w = slot.clientWidth;
    const vp1 = page.getViewport({ scale: 1 });
    slot.style.aspectRatio = `${vp1.width} / ${vp1.height}`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: (w / vp1.width) * dpr });
    const c = document.createElement("canvas");
    c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    c.setAttribute("aria-label", `صفحة ${slot.dataset.n}`);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    slot.appendChild(c);
  }

  async function open(path, title) {
    const d = ui();
    const href = ROOT + path.split("/").map(encodeURIComponent).join("/");
    current = href; zoom = window.innerWidth < 700 ? 1 : 0.9;
    document.getElementById("pdfv-title").textContent = title || "ملف";
    document.getElementById("pdfv-open").href = href;
    document.getElementById("pdfv-dl").href = href;
    document.getElementById("pdfv-info").textContent = "جارٍ التحميل…";
    const host = document.getElementById("pdfv-pages");
    host.innerHTML = `<div class="pdfv-msg"><span class="pdfv-spin" aria-hidden="true"></span> جارٍ فتح الملف…</div>`;
    if (!d.open) d.showModal();
    try {
      const lib = await loadLib();
      cleanup();
      task = lib.getDocument({ url: href, isEvalSupported: false });
      task.onProgress = (p) => {
        if (p.total) document.getElementById("pdfv-info").textContent = `جارٍ التحميل ${Math.round((p.loaded / p.total) * 100)}%`;
      };
      const pdf = await task.promise;
      if (current !== href) return;
      doc = pdf;
      await layout();
      host.focus();
    } catch (err) {
      host.innerHTML = `<div class="pdfv-msg">تعذّر عرض الملف هنا. <a href="${href}" target="_blank" rel="noopener">افتحيه في تبويب جديد</a>.</div>`;
      document.getElementById("pdfv-info").textContent = "";
    }
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-pdf]");
    if (!t) return;
    e.preventDefault();
    open(t.dataset.pdf, t.dataset.title || t.textContent.trim());
  });

  window.MadarPDF = { open };
})();
