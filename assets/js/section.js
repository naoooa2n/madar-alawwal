/* =========================================================
   مَدار الأول — عرض محتوى الأقسام (صور، رموز QR، فيديو، ملفات)
   تقرأ data/files.json و data/media.json وتعرض ما يخص القسم
   المحدد في <body data-section="..." data-root="../">.
   صفحة الأرشيف: data-section="all".
   ========================================================= */
(function () {
  "use strict";
  const body = document.body;
  const ROOT = body.dataset.root || "./";
  const SECTION = body.dataset.section;
  const PHOTOS_ONLY = body.dataset.photosOnly === "true";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " م.ب" : Math.max(1, Math.round(n / 1024)) + " ك.ب");
  const url = (p) => ROOT + p.split("/").map(encodeURIComponent).join("/");
  /* صور Google Drive: تُعرض مباشرة من Drive (بلا نسخ داخل المستودع) */
  const DRIVE_W = { full: "w1600", sm: "w640" };
  const driveThumb = (id, size) => `https://drive.google.com/thumbnail?id=${id}&sz=${DRIVE_W[size] || "w640"}`;
  const imgSrc = (p, size) => (p && p.drive ? driveThumb(p.drive, size) : url(p[size]));

  async function getJSON(p) {
    try { const r = await fetch(ROOT + p, { cache: "no-cache" }); return r.ok ? r.json() : null; } catch (_) { return null; }
  }

  function fileItem(f) {
    const href = url(f.path);
    const isDoc = /\.(docx?|xlsx?|pptx?)$/i.test(f.path);
    const label = /\.xlsx?$/i.test(f.path) ? "XLS" : isDoc ? "DOC" : "PDF";
    const pages = f.pages
      ? `${f.pages} ${f.pages > 10 ? "صفحة" : f.pages > 2 ? "صفحات" : f.pages === 2 ? "صفحتان" : "صفحة"} · `
      : "";
    /* Word/Excel لا تُعرض داخل الموقع — زر التنزيل وحده */
    const viewBtn = isDoc ? ""
      : `<button type="button" class="btn btn-soft btn-sm" data-pdf="${esc(f.path)}" data-title="${esc(f.title)}">عرض</button>`;
    /* original: الملف الأصلي كما أُرسل (PowerPoint مثلًا) بجانب نسخة العرض */
    const origBtn = f.original
      ? `<a class="btn btn-soft btn-sm" href="${url(f.original)}" download="${esc(f.title)}${f.original.slice(f.original.lastIndexOf("."))}">الملف الأصلي</a>`
      : "";
    return `<article class="card file">
      <span class="badge" aria-hidden="true">${label}</span>
      <div class="meta"><h3>${esc(f.title)}</h3>
        <small>${pages}${kb(f.size)}</small></div>
      <div class="acts">${viewBtn}${origBtn}
        <a class="btn btn-primary btn-sm" href="${href}" download>تنزيل</a>
      </div></article>`;
  }

  function block(title, count, inner) {
    return `<section class="block"><h2 class="block-title">${esc(title)} <span class="count">${count}</span></h2>${inner}</section>`;
  }

  /* ---------- عارض الصور ---------- */
  let photos = [], cur = 0;
  function openLb(i) {
    cur = i;
    const d = $("#lightbox"), p = photos[i];
    $("#lb-img").src = imgSrc(p, "full");
    $("#lb-img").alt = p.alt;
    $("#lb-cap").textContent = `${p.alt || body.dataset.label || "صورة"} — ${i + 1} من ${photos.length}`;
    if (!d.open) d.showModal();
  }
  function lightbox() {
    if ($("#lightbox")) return;
    document.body.insertAdjacentHTML("beforeend", `<dialog id="lightbox" aria-label="عارض الصور">
      <div class="lb-bar"><span id="lb-cap"></span>
        <button class="btn btn-soft btn-icon" type="button" data-lb="prev" aria-label="السابقة">→</button>
        <button class="btn btn-soft btn-icon" type="button" data-lb="next" aria-label="التالية">←</button>
        <button class="btn btn-soft btn-icon" type="button" data-lb="close" aria-label="إغلاق">✕</button></div>
      <img id="lb-img" alt=""></dialog>`);
    const d = $("#lightbox");
    d.addEventListener("click", (e) => {
      const a = e.target.closest("[data-lb]")?.dataset.lb;
      if (a === "close" || e.target === d) d.close();
      if (a === "next") openLb((cur + 1) % photos.length);
      if (a === "prev") openLb((cur - 1 + photos.length) % photos.length);
    });
    d.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") openLb((cur + 1) % photos.length);
      if (e.key === "ArrowRight") openLb((cur - 1 + photos.length) % photos.length);
    });
  }

  function renderSection(files, media, teachers) {
    teachers = teachers || [];
    /* صفحة معلمة واحدة: data-teacher="اسم المعلمة" */
    const ONLY = body.dataset.teacher || "";
    if (ONLY) {
      teachers = [ONLY];
      media = media.filter((m) => (m.teacher || "") === ONLY || m.section !== SECTION);
      files = files.filter((f) => (f.teacher || "") === ONLY);
    }
    const out = [];
    const label = body.dataset.label || "صورة";
    const allPhotos = media.filter((m) => m.type === "photo" && m.section === SECTION).map((m, i) => ({ ...m, alt: m.title || `${label} ${i + 1}` }));
    photos = allPhotos;
    const photoBtn = (p, i) => {
      const wide = p.w / p.h > 2.2;
      return `<button type="button" class="ph${wide ? " wide" : ""}" data-photo="${i}" aria-label="تكبير ${esc(p.alt)}">
        <img src="${imgSrc(p, "sm")}" alt="${esc(p.alt)}" loading="lazy" decoding="async"${p.drive ? ` data-drive="${p.drive}"` : ""}><span class="cap">${esc(p.alt)}</span></button>`;
    };
    const idxOf = (p) => allPhotos.indexOf(p);
    const fs = PHOTOS_ONLY ? [] : files.filter((f) => f.section === SECTION);
    const groupField = SECTION === "platform-thanks" ? "category" : "teacher";
    const groupName = (item) => item[groupField] || (groupField === "category" ? "شواهد المهارات الرقمية" : "بدون اسم معلمة");
    const grouped = fs.some((f) => f.teacher) || allPhotos.some((p) => p[groupField]) || teachers.length;

    if (grouped) {
      const names = [...new Set([...teachers,
        ...fs.map((f) => groupName(f)),
        ...allPhotos.map((p) => groupName(p))])];
      for (const t of names) {
        const tp = allPhotos.filter((p) => groupName(p) === t);
        const tf = fs.filter((f) => groupName(f) === t);
        const inner = [
          tp.length ? `<div class="gallery">${tp.map((p) => photoBtn(p, idxOf(p))).join("")}</div>` : "",
          tf.length ? `<div class="files">${tf.map(fileItem).join("")}</div>` : "",
        ].filter(Boolean).join("");
        const ttl = groupField === "category" ? t : ONLY
          ? (SECTION === "enrichment"
              ? (tp.length && tf.length ? `ملفات وصور المعلمة: ${t}` : tp.length ? `صور المعلمة: ${t}` : `ملفات المعلمة: ${t}`)
              : (tp.length && tf.length ? `ملفات وصور المعلمة: ${t}` : tp.length ? "الصور" : `ملفات المعلمة: ${t}`))
          : `المعلمة: ${t}`;
        out.push(inner
          ? block(ttl, tp.length + tf.length, inner)
          : block(ONLY ? (SECTION === "enrichment" ? `المعلمة: ${t}` : "الصور") : (groupField === "category" ? t : `المعلمة: ${t}`), 0,
              `<p class="pending">لم تُرفع ملفات هذه المعلمة بعد — المجلد موجود لكنه فارغ حتى الآن.</p>`));
      }
    } else {
      if (allPhotos.length) out.push(block("الصور", allPhotos.length, `<div class="gallery">${allPhotos.map((p, i) => photoBtn(p, i)).join("")}</div>`));
      if (fs.length) out.push(block("الملفات", fs.length, `<div class="files">${fs.map(fileItem).join("")}</div>`));
    }

    const qrs = media.filter((m) => m.type === "qr" && m.section === SECTION);
    if (qrs.length) {
      out.push(block("رموز الاستجابة السريعة (QR)", qrs.length, `<div class="qr-grid">${qrs.map((q, i) =>
        `<figure class="card qr" style="margin:0"><img src="${url(q.full)}" alt="رمز QR رقم ${i + 1}" loading="lazy"><span>رمز ${i + 1}</span></figure>`).join("")}</div>`));
    }
    const vids = media.filter((m) => m.type === "video" && m.section === SECTION);
    if (vids.length) {
      const vidItem = (v, i) => `<figure class="card vid" style="margin:0">${v.embed
        ? `<iframe src="${esc(v.embed)}" title="${esc(v.title || "فيديو")}" loading="lazy" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        : `<video controls preload="none" playsinline${v.poster ? ` poster="${url(v.poster)}"` : ""} src="${url(v.full)}"></video>`}
        <p>${esc(v.title || `مقطع ${i + 1}`)}${v.size ? ` · ${kb(v.size)}` : ""}</p></figure>`;
      if (vids.some((v) => v.teacher)) {
        const vTeachers = [...new Set([...teachers, ...vids.map((v) => v.teacher || "بدون اسم معلمة")])];
        for (const t of vTeachers) {
          const tv = vids.filter((v) => (v.teacher || "بدون اسم معلمة") === t);
          if (tv.length) out.push(block(ONLY ? "مقاطع الفيديو" : `المعلمة: ${t} — مقاطع الفيديو`, tv.length, `<div class="videos">${tv.map(vidItem).join("")}</div>`));
        }
      } else {
        out.push(block("مقاطع الفيديو", vids.length, `<div class="videos">${vids.map(vidItem).join("")}</div>`));
      }
    }

    const host = $("#section-content");
    host.innerHTML = out.length ? `<div class="stack-blocks">${out.join("")}</div>`
      : `<div class="empty"><p>لا توجد ملفات أو صور في هذا القسم بعد.</p></div>`;
    if (photos.length) {
      host.addEventListener("error", (e) => {
        const im = e.target;
        if (!im || im.tagName !== "IMG" || !im.dataset.drive) return;
        if (!im.dataset.retried) {
          im.dataset.retried = "1";
          im.src = `https://lh3.googleusercontent.com/d/${im.dataset.drive}=w1600`;
          return;
        }
        const wrap = im.closest(".ph") || im;
        wrap.classList.add("ph-missing");
        im.insertAdjacentHTML("afterend", `<span class="cap">تعذّر تحميل الصورة — <a href="https://drive.google.com/file/d/${im.dataset.drive}/view" target="_blank" rel="noopener">فتحها في Drive</a></span>`);
        im.remove();
      }, true);
      lightbox();
      host.addEventListener("click", (e) => { const b = e.target.closest("[data-photo]"); if (b) openLb(+b.dataset.photo); });
    }
  }

  /* ============ فهرس المجلدات: بطاقة لكل معلمة ============ */
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const ar = (n) => String(n).replace(/\d/g, (d) => AR[+d]);
  const INDEX_CFG = {
    strategies: {
      src: "data/strategies-index.json",
      title: "مجلدات المعلمات والأنشطة الرقمية",
      hint: "اختاري المعلمة أو النشاط الرقمي لعرض الاستراتيجيات والصور والمقاطع.",
      heading: (name, item) => item?.pageTitle || `استراتيجيات التدريس — ${name}`,
      meta: (t) => {
        const n = t.photos + t.videos;
        return n
          ? `${t.photos ? ar(t.photos) + " صورة" : ""}${t.photos && t.videos ? " · " : ""}${t.videos ? ar(t.videos) + " مقطعًا" : ""}`
          : "لم تُرفع ملفات بعد";
      },
      empty: () => true,
    },
    enrichment: {
      src: "data/enrichment-index.json",
      title: "مجلدات المعلمات",
      hint: "اختاري المعلمة لعرض خططها الإثرائية وأوراق عملها وصورها.",
      heading: (name) => `الخطط الإثرائية 1448هـ — ${name}`,
      meta: (t) => {
        const n = (t.files || 0) + (t.photos || 0);
        if (!n) return "لم تُرفع ملفات بعد";
        const parts = [];
        if (t.files) parts.push(`${ar(t.files)} ${t.files > 10 ? "ملفًا" : t.files > 2 ? "ملفات" : "ملف"}`);
        if (t.photos) parts.push(`${ar(t.photos)} ${t.photos > 10 ? "صورة" : t.photos > 2 ? "صور" : "صورة"}`);
        return parts.join(" · ");
      },
      empty: (t) => !((t.files || 0) + (t.photos || 0)),
    },
  };

  function renderIndex(cfg) {
    const host = $("#section-content");
    getJSON(cfg.src).then((idx) => {
      if (!idx || !idx.teachers) {
        host.innerHTML = `<div class="notice">تعذّر تحميل فهرس المعلمات.</div>`;
        return;
      }
      const cards = idx.teachers.map((t) => {
        const n = cfg.empty(t) ? 0 : 1;
        const href = `teacher/?t=${encodeURIComponent(t.slug)}`;
        const img = t.cover
          ? `<img src="${t.cover.startsWith("http") ? esc(t.cover) : url(t.cover)}" alt="" loading="lazy" decoding="async">`
          : `<span class="fd-empty" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h6l2 2h10v10H3z"/><path d="M12 12v4M10 14h4"/></svg></span>`;
        return `<a class="folder-card${n ? "" : " is-empty"}" href="${href}">
          <span class="fd-thumb">${img}</span>
          <span class="fd-body"><h3>${esc(t.name)}</h3><small>${cfg.meta(t)}</small></span>
          <span class="fd-go" aria-hidden="true">←</span></a>`;
      }).join("");
      host.innerHTML = `<section class="block">
        <h2 class="block-title">${esc(cfg.title)} <span class="count">${ar(idx.teachers.length)}</span></h2>
        <p class="folders-hint">${esc(cfg.hint)}</p>
        <div class="folders">${cards}</div></section>`;
    });
  }

  function renderArchive(files, sections) {
    const host = $("#section-content");
    const keys = [...new Set(files.map((f) => f.section))];
    let active = "all", q = "";
    host.innerHTML = `<input class="search" type="search" id="arch-q" placeholder="ابحثي باسم الملف…" aria-label="بحث في الملفات">
      <div class="filters" role="group" aria-label="تصفية حسب القسم">
        <button type="button" data-f="all" aria-pressed="true">الكل (${files.length})</button>
        ${keys.map((k) => `<button type="button" data-f="${esc(k)}" aria-pressed="false">${esc(sections[k] || k)} (${files.filter((f) => f.section === k).length})</button>`).join("")}
      </div><div id="arch-list"></div>`;
    const draw = () => {
      const list = files.filter((f) => (active === "all" || f.section === active) && (!q || f.title.includes(q)));
      const groups = keys.filter((k) => list.some((f) => f.section === k));
      $("#arch-list").innerHTML = list.length ? groups.map((k) =>
        `<h2 class="group-title">${esc(sections[k] || k)}</h2><div class="files">${list.filter((f) => f.section === k).map(fileItem).join("")}</div>`).join("")
        : `<div class="empty"><p>لا توجد نتائج.</p></div>`;
    };
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      active = b.dataset.f;
      host.querySelectorAll("[data-f]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw();
    });
    $("#arch-q").addEventListener("input", (e) => { q = e.target.value.trim(); draw(); });
    draw();
  }

  async function init() {
    const [files, media] = await Promise.all([getJSON("data/files.json"), getJSON("data/media.json")]);
    if (!files) {
      $("#section-content").innerHTML = `<div class="notice">تعذّر تحميل قائمة الملفات. افتحي الموقع عبر الرابط المنشور أو خادم محلي (وليس بفتح الملف مباشرة).</div>`;
      return;
    }
    /* صفحة معلمة: نحوّل ?t=<slug> إلى اسم المعلمة */
    const cfg = INDEX_CFG[SECTION];
    if (cfg && body.dataset.teacherSlug === "true") {
      const slug = new URLSearchParams(location.search).get("t") || "";
      const idx = await getJSON(cfg.src);
      const t = ((idx && idx.teachers) || []).find((x) => x.slug === slug);
      if (!t) {
        $("#section-content").innerHTML = `<div class="notice">لم نجد هذه المعلمة. <a href="../">عودة إلى المجلدات</a></div>`;
        return;
      }
      body.dataset.teacher = t.name;
      const h1 = document.querySelector(".page-head h1");
      if (h1) h1.textContent = cfg.heading(t.name, t);
      /* معلمة مجلدها في Drive يحتوي ملفًا منشورًا في قسم آخر (غير مكرر) */
      if (t.note) {
        $("#section-content").innerHTML = `<div class="notice">${esc(t.note)}${t.link ? ` <a href="${esc(t.link)}">${esc(t.linkLabel || "عرض")}</a>` : ""}</div>`;
        return;
      }
    }

    if (SECTION === "all") renderArchive(files.files, files.sections);
    else if (cfg && !body.dataset.teacher) renderIndex(cfg);
    else renderSection(files.files, media || [], (files.teachers || {})[SECTION] || []);
  }
  document.addEventListener("DOMContentLoaded", init);
})();
