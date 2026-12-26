/* =========================================================
   مَدار الأول — لوحة المؤشرات الشاملة
   تجمع بيانات المنصة كلها من مجلد data:
   indicators.json · kindergarten.json · results.json · files.json · media.json · preparation.json
   لإضافة نتيجة فصل: سطر جديد في data/results.json (prev = نتائج الفترة الأولى المقابلة).
   ========================================================= */
(function () {
  "use strict";
  const ROOT = document.body.dataset.root || "./";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const r1 = (n) => Math.round(n * 10) / 10;
  const band = (v) => (v >= 90 ? "g" : v >= 71 ? "o" : "r");
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  const avg = (a) => (100 * sum(a, (x) => x.total)) / sum(a, (x) => x.students * x.max);
  /* متوسط مجموعة نتائج موزون بعدد الطلاب، لأن درجات القياس مختلفة بين الاختبارات */
  const mean = (a) => sum(a, (x) => avg([x]) * x.students) / sum(a, (x) => x.students);
  const need = (a) => sum(a, (x) => x.levels[4]);
  const count = (a) => sum(a, (x) => x.students);
  const pass = (a) => (100 * (count(a) - need(a))) / count(a);
  const GRADES = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"];
  const klass = (x) => (x.grade ? `${GRADES[x.grade]}${x.section ? ` (${x.section})` : ""}` : `فصل غير مسمى (${x.section})`);
  const name = (x) => `${x.subject} · ${klass(x)}`;
  const chip = (d, unit = "") => `<span class="chip ${d > 0 ? "chip-up" : d < 0 ? "chip-down" : ""}">${d > 0 ? "▲" : d < 0 ? "▼" : "●"} <bdi>${d > 0 ? "+" : ""}${r1(d)}</bdi>${unit}</span>`;
  /* تمييز العدد: 3 ملفات، 34 ملفًا */
  const num = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `<bdi>${n}</bdi> ${n % 100 >= 3 && n % 100 <= 10 ? few : n % 100 > 10 ? many : one}`);
  const nFiles = (n) => num(n, "ملف", "ملفان", "ملفات", "ملفًا");
  const nPhotos = (n) => num(n, "صورة", "صورتان", "صور", "صورة");
  const nVideos = (n) => num(n, "مقطع", "مقطعان", "مقاطع", "مقطعًا");
  const rendered = (el) => el.dispatchEvent(new CustomEvent("madar:rendered", { bubbles: true }));

  let R, byId;
  const state = { period: 2, subject: "", grade: "" };

  async function getJSON(p) {
    const r = await fetch(ROOT + "data/" + p, { cache: "no-cache" });
    if (!r.ok) throw new Error(p);
    return r.json();
  }

  const bar = (label, v, extra = "", tip = "") => `<div class="db-bar"${tip ? ` tabindex="0" data-tip="${esc(tip)}"` : ""}>
    <span class="db-l">${label}</span><span class="db-track"><i class="${band(v)}" data-w="${v}%" style="width:0"></i></span><b><bdi>${r1(v)}%</bdi></b>${extra}</div>`;

  /* ---------- الأرقام الرئيسية ---------- */
  function kpis(ind, kg, files, media) {
    const p2 = R.filter((x) => x.period === 2), pairs = p2.filter((x) => x.prev?.length);
    const before = mean(pairs.flatMap((x) => x.prev.map((id) => byId[id]))), after = mean(pairs);
    const tile = (href, label, v, suffix, foot) => `<a class="db-kpi card" href="${href}"><span>${label}</span><b data-count="${r1(v)}" data-suffix="${suffix}">0</b><small>${foot}</small></a>`;
    $("#db-kpis").innerHTML = [
      tile("#indicators", "الأداء العام في مدرستي", ind.overall.value, "%", chip(ind.overall.delta, " نقطة")),
      tile("../kindergarten/", "الأداء العام في روضتي", kg.overall.value, "%", chip(kg.overall.delta, " نقطة")),
      tile("#results", "متوسط التحصيل، الفترة الثانية", mean(p2), "%", chip(r1(after) - r1(before), " عن الأولى")),
      tile("#results", "نسبة النجاح، الفترة الثانية", pass(p2), "%", `<bdi>${need(p2)}</bdi> من <bdi>${count(p2)}</bdi> تحتاج تحسين`),
      tile("../archive/", "ملفات المنصة", files.length, "", `${nPhotos(media.filter((m) => m.type === "photo").length)} · ${nVideos(media.filter((m) => m.type === "video").length)}`),
    ].join("");
  }

  /* ---------- الأولويات ---------- */
  function priorities(ind, kg) {
    const rows = [
      ...ind.items.filter((i) => i.value < 71).map((i) => ({ src: "مدرستي", name: i.name, v: i.value, d: i.delta, href: "#indicators" })),
      ...kg.weak.filter((i) => i.value < 71).map((i) => ({ src: "روضتي", name: i.name, v: i.value, href: "../kindergarten/" })),
      ...R.filter((x) => x.period === 2 && x.prev?.length).map((x) => ({ src: "الفترة الثانية", name: name(x), v: avg([x]), d: avg([x]) - mean(x.prev.map((id) => byId[id])), href: "../analysis/period-2/" }))
        .filter((x) => x.d <= -3),
    ].sort((a, b) => a.v - b.v);
    $("#db-prio").innerHTML = rows.map((p) => `<a class="db-prio card ${band(p.v)}" href="${p.href}"><span class="chip">${p.src}</span><h3>${esc(p.name)}</h3>
      <div><b data-count="${r1(p.v)}" data-suffix="%">0%</b>${p.d === undefined ? "" : chip(p.d)}</div></a>`).join("");
  }

  /* ---------- مقارنة الفترتين ---------- */
  function compare() {
    const rows = R.filter((x) => x.period === 2 && x.prev?.length)
      .map((x) => ({ x, a: mean(x.prev.map((id) => byId[id])), b: avg([x]) })).sort((m, n) => (n.b - n.a) - (m.b - m.a));
    const lo = 60, pos = (v) => (100 * (v - lo)) / (100 - lo);
    $("#db-compare").innerHTML = `<div class="db-legend"><span><i class="p1"></i>الفترة الأولى</span><span><i class="p2"></i>الفترة الثانية</span></div>
      ${rows.map(({ x, a, b }) => `<div class="db-dumb" tabindex="0" data-tip="${esc(`${name(x)} — الأولى ${r1(a)}%، الثانية ${r1(b)}%`)}">
        <span class="db-l">${esc(name(x))}</span>
        <span class="db-line"><i class="ln ${b >= a ? "up" : "down"}" style="inset-inline-start:${pos(Math.min(a, b))}%;width:${Math.abs(pos(b) - pos(a))}%"></i>
          <i class="dot p1" style="inset-inline-start:${pos(a)}%"></i><i class="dot p2" style="inset-inline-start:${pos(b)}%"></i></span>
        ${chip(r1(b) - r1(a))}</div>`).join("")}
      <div class="db-dumb db-axis" aria-hidden="true"><span class="db-l"></span><span class="db-line">${[60, 70, 80, 90, 100].map((t) => `<em style="inset-inline-start:${pos(t)}%">${t}%</em>`).join("")}</span><span class="chip"></span></div>`;
  }

  /* ---------- نتائج الاختبارات ---------- */
  function filters() {
    const inP = R.filter((x) => x.period === state.period);
    const opts = (vals, cur, all, label = (v) => v) => `<option value="">${all}</option>` + vals.map((v) => `<option value="${esc(v)}"${String(v) === String(cur) ? " selected" : ""}>${esc(label(v))}</option>`).join("");
    const subjects = [...new Set(inP.map((x) => x.subject))];
    const grades = [...new Set(inP.map((x) => x.grade).filter(Boolean))].sort();
    if (!subjects.includes(state.subject)) state.subject = "";
    if (!grades.includes(+state.grade)) state.grade = "";
    $("#db-subject").innerHTML = opts(subjects, state.subject, "كل المواد");
    $("#db-grade").innerHTML = opts(grades, state.grade, "كل الصفوف", (g) => `الصف ${GRADES[g]}`);
    document.querySelectorAll("[data-period]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.period === state.period)));
  }

  function results(levels) {
    const list = R.filter((x) => x.period === state.period && (!state.subject || x.subject === state.subject) && (!state.grade || x.grade === +state.grade));
    const host = $("#db-results");
    if (!list.length) { host.innerHTML = `<div class="empty"><p>لا توجد نتائج لهذا الاختيار.</p></div>`; return; }
    const n = count(list), dist = levels.map((_, i) => sum(list, (x) => x.levels[i]));
    const groups = [...new Set(list.map((x) => x.subject))].map((s) => ({ s, g: list.filter((x) => x.subject === s) })).sort((a, b) => mean(b.g) - mean(a.g));
    const sorted = [...list].sort((a, b) => avg([a]) - avg([b]));
    host.innerHTML = `
      <div class="stats db-mini">
        <div class="stat"><b>${r1(mean(list))}%</b><span>متوسط التحصيل</span></div>
        <div class="stat"><b>${r1(pass(list))}%</b><span>نسبة النجاح</span></div>
        <div class="stat"><b>${n}</b><span>نتيجة مرصودة</span></div>
        <div class="stat"><b>${need(list)}</b><span>تحتاج تحسين</span></div>
      </div>
      <div class="db-two">
        <div class="card db-panel"><h3>توزيع المستويات</h3>
          <div class="db-stack">${dist.map((d, i) => d ? `<i class="lv${i}" style="flex-grow:${d}" tabindex="0" data-tip="${levels[i]}: ${d} (${r1((100 * d) / n)}%)"></i>` : "").join("")}</div>
          <ul class="db-levels">${dist.map((d, i) => `<li><i class="lv${i}"></i>${levels[i]}<b><bdi>${d}</bdi></b><small><bdi>${r1((100 * d) / n)}%</bdi></small></li>`).join("")}</ul></div>
        <div class="card db-panel"><h3>متوسط التحصيل حسب المادة</h3>
          ${groups.map(({ s, g }) => bar(esc(s), mean(g), "", `${s}: ${r1(mean(g))}% · النجاح ${r1(pass(g))}% · ${count(g)} نتيجة`)).join("")}</div>
      </div>
      <div class="card kg-table-wrap db-scroll" tabindex="0" role="region" aria-label="نتائج الفصول"><table class="kg-table db-table">
        <thead><tr><th scope="col">المادة والصف</th><th scope="col">متوسط التحصيل</th><th scope="col">نسبة النجاح</th><th scope="col">الطلاب</th><th scope="col">تحتاج تحسين</th><th scope="col">التقرير</th></tr></thead>
        <tbody>${sorted.map((x) => { const v = avg([x]); return `<tr><th scope="row">${esc(x.subject)}<small>${esc(klass(x))}</small></th>
          <td><span class="kg-cell ${band(v)}"><i style="width:${v}%"></i><bdi>${r1(v)}%</bdi></span></td>
          <td><bdi>${r1(pass([x]))}%</bdi></td><td><bdi>${x.students}</bdi></td><td><bdi>${x.levels[4]}</bdi></td>
          <td>${x.file ? `<button type="button" class="btn btn-soft btn-sm" data-pdf="${esc(x.file)}" data-title="${esc(name(x))}">عرض</button>` : `<a class="btn btn-soft btn-sm" href="../analysis/">صورة</a>`}</td></tr>`; }).join("")}</tbody></table></div>`;
    rendered(host);
  }

  /* ---------- تحضير المعلمات: التقارير الأسبوعية ---------- */
  function preparation({ weeks }) {
    const pct = (w) => (100 * w.prepared) / w.lessons, last = weeks[0];
    $("#db-prep").innerHTML = `
      <div class="stats db-mini">
        <div class="stat"><b data-count="${r1(pct(last))}" data-suffix="%">0%</b><span>الدروس المعدة، الأسبوع ${esc(last.name)}</span></div>
        <div class="stat"><b data-count="${last.prepared}">0</b><span>درس معد من <bdi>${last.lessons}</bdi></span></div>
      </div>
      <div class="db-weeks">${weeks.map((w) => bar(`الأسبوع ${esc(w.name)}<small>${esc(w.dates)}</small>`, r1(pct(w)),
        `<button type="button" class="btn btn-soft btn-sm" data-pdf="${esc(w.file)}" data-title="${esc(`تحضير المعلمات — الأسبوع ${w.name}`)}" aria-label="عرض تقرير الأسبوع ${esc(w.name)}">عرض</button>`,
        `الأسبوع ${w.name}: ${w.prepared} درسًا معدًا من ${w.lessons}`)).join("")}</div>`;
  }

  /* ---------- روضتي ---------- */
  function kindergarten(kg) {
    const t = kg.trend, X = (i) => 460 - (i * 420) / (t.length - 1), Y = (v) => 150 - ((v - 80) * 120) / 15;
    $("#db-kg").innerHTML = `<svg class="db-trend" viewBox="0 0 500 190" role="img" aria-label="الأداء العام للروضة من ${t[0][1]}% إلى ${t[t.length - 1][1]}%">
        <line x1="20" x2="480" y1="150" y2="150" class="kg-grid"/>
        <polyline points="${t.map((p, i) => `${X(i)},${Y(p[1])}`).join(" ")}"/>
        ${t.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p[1])}" r="5"/><text x="${X(i)}" y="${Y(p[1]) - 13}" class="v">${p[1]}%</text><text x="${X(i)}" y="174">${p[0]}</text>`).join("")}</svg>
      <div>${kg.items.map((i) => bar(esc(i.name), i.value, chip(i.delta))).join("")}</div>`;
  }

  /* ---------- محتوى الأقسام ---------- */
  function content(files, media, sections) {
    const HREF = { indicators: "#indicators", attendance: "archive/", curriculum: "dashboard/#curriculum", ejada: "dashboard/#ejada", preparation: "dashboard/#preparation", kindergarten: "kindergarten/", plc: "plc/", plans: "plans/", dispatch: "dispatch/", remedial: "remedial/", enrichment: "enrichment/", analysis: "analysis/", analysis2: "analysis/period-2/" };
    $("#db-content").innerHTML = Object.entries(sections).map(([k, label]) => {
      const f = files.filter((x) => x.section === k).length;
      const m = (t) => media.filter((x) => x.section === k && x.type === t).length;
      return { k, label, f, p: m("photo"), v: m("video") };
    }).filter((s) => s.f + s.p + s.v && s.k !== "indicators").map((s) => `<a class="db-sec" href="../${HREF[s.k] || `evidence/${s.k}/`}"><span>${esc(s.label)}</span>
      <small>${[s.f && nFiles(s.f), s.p && nPhotos(s.p), s.v && nVideos(s.v)].filter(Boolean).join(" · ")}</small></a>`).join("");
  }

  /* ---------- تلميح القيم ---------- */
  function tooltips() {
    const t = document.createElement("div");
    t.className = "db-tip"; t.hidden = true; t.setAttribute("role", "tooltip");
    document.body.append(t);
    const show = (e) => {
      const el = e.target.closest?.("[data-tip]");
      if (!el) { t.hidden = true; return; }
      t.textContent = el.dataset.tip; t.hidden = false;
      const r = el.getBoundingClientRect();
      const x = e.type === "focusin" ? r.left + r.width / 2 : e.clientX;
      t.style.left = Math.min(innerWidth - t.offsetWidth - 8, Math.max(8, x - t.offsetWidth / 2)) + "px";
      t.style.top = Math.max(8, r.top - t.offsetHeight - 8) + "px";
    };
    document.addEventListener("pointermove", show);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", () => { t.hidden = true; });
    addEventListener("scroll", () => { t.hidden = true; }, { passive: true });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    let kg, res, fl, media, prep;
    try {
      [kg, res, fl, media, prep] = await Promise.all(["kindergarten.json", "results.json", "files.json", "media.json", "preparation.json"].map(getJSON));
    } catch (_) {
      $("#db-kpis").innerHTML = `<div class="notice">تعذّر تحميل بيانات اللوحة.</div>`;
      return;
    }
    R = res.results; byId = Object.fromEntries(R.map((x) => [x.id, x]));
    /* مؤشرات مدرستي من indicators.js، ويُعاد الحساب عند تعديلها */
    const live = () => { const ind = window.MadarIndicators.get(); kpis(ind, kg, fl.files, media); priorities(ind, kg); };
    await window.MadarIndicators.init(); live();
    document.addEventListener("madar:indicators", () => { live(); rendered($("#db-kpis")); rendered($("#db-prio")); });
    compare(); preparation(prep); kindergarten(kg); content(fl.files, media, fl.sections);
    const draw = () => { filters(); results(res.levels); };
    draw(); tooltips(); rendered($("#main"));
    $("#db-filters").addEventListener("click", (e) => { const b = e.target.closest("[data-period]"); if (b) { state.period = +b.dataset.period; draw(); } });
    $("#db-subject").addEventListener("change", (e) => { state.subject = e.target.value; draw(); });
    $("#db-grade").addEventListener("change", (e) => { state.grade = e.target.value; draw(); });
  });
})();
