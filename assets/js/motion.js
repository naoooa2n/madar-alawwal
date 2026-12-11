/* =========================================================
   الحركة: ظهور عند التمرير، عدادات أرقام، شريط التقدّم،
   توهج البطاقات مع المؤشر. تتوقف كلها مع «تقليل الحركة».
   ========================================================= */
(function () {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const REVEAL = ".section-head, .card, .ev-card, .stat, .block-title, .group-title, .page-head h1, .filters, .band-key";

  /* ---------- عدّاد الأرقام ---------- */
  function fmt(v, dec) { return dec ? v.toFixed(dec) : Math.round(v).toString(); }
  function countUp(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = "1";
    const to = parseFloat(el.dataset.count);
    const dec = +(el.dataset.dec || (String(el.dataset.count).split(".")[1] || "").length);
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    if (reduce || !Number.isFinite(to)) { el.textContent = pre + fmt(to, dec) + suf; return; }
    const dur = 1400 + Math.min(800, Math.abs(to) * 4);
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + fmt(to * e, dec) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const io = "IntersectionObserver" in window ? new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add("in");
      el.querySelectorAll?.("[data-count]").forEach(countUp);
      if (el.matches("[data-count]")) countUp(el);
      el.querySelectorAll?.("[data-w]").forEach((m) => { m.style.width = m.dataset.w; });
      io.unobserve(el);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }) : null;

  function scan(root = document) {
    // عناصر الظهور مع تأخير متتابع داخل كل مجموعة
    const groups = new Map();
    root.querySelectorAll(REVEAL).forEach((el) => {
      if (el.dataset.rv) return;
      el.dataset.rv = "1";
      if (reduce || !io) { el.classList.add("in"); return; }
      el.classList.add("rv");
      const g = el.parentElement;
      const i = groups.get(g) || 0; groups.set(g, i + 1);
      el.style.setProperty("--d", Math.min(i, 8) * 0.06 + "s");
      io.observe(el);
    });
    const waiting = (el) => { const rv = el.closest(".rv"); return rv && !rv.classList.contains("in"); };
    root.querySelectorAll("[data-count]").forEach((el) => {
      if (el.dataset.counted) return;
      if (reduce || !io) return countUp(el);
      if (!waiting(el)) io.observe(el);
    });
    root.querySelectorAll("[data-w]").forEach((m) => {
      if (reduce || !io || !waiting(m)) requestAnimationFrame(() => { m.style.width = m.dataset.w; });
    });
  }

  /* ---------- شريط التقدّم وتصغير الترويسة ---------- */
  function scrollFx() {
    const bar = document.createElement("div");
    bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true");
    document.body.prepend(bar);
    const head = document.querySelector(".site-header");
    let ticking = false;
    const upd = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
      head?.classList.toggle("compact", scrollY > 40);
      ticking = false;
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* ---------- توهج البطاقات مع المؤشر ---------- */
  function glow() {
    if (!fine || reduce) return;
    document.addEventListener("pointermove", (e) => {
      const c = e.target.closest?.(".card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", e.clientX - r.left + "px");
      c.style.setProperty("--my", e.clientY - r.top + "px");
    }, { passive: true });
  }

  document.addEventListener("DOMContentLoaded", () => { scrollFx(); glow(); scan(); });
  document.addEventListener("madar:rendered", (e) => scan(e.target instanceof Element ? e.target : document));
  window.MadarMotion = { scan, countUp };
})();
