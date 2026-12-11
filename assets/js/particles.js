/* =========================================================
   مَدار الأول — شارة الجسيمات المتحوّلة (Particle Morph)
   - تتجمع الجسيمات في شكل ثم تتحول إلى التالي وتستقر بسرعة.
   - تتوقف الرسوم تمامًا بعد الاستقرار (لا استهلاك للمعالج).
   - عدد أقل من الجسيمات على الجوال، ودقة شاشة محدودة.
   - تحترم prefers-reduced-motion: تُرسم الحالة النهائية مباشرة.
   ========================================================= */
(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{shapes: {text: string, caption?: string, hold?: number}[],
   *          font?: string, colors?: string[], onShape?: (i:number, s:object)=>void}} opts
   */
  function ParticleBadge(canvas, opts) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const shapes = opts.shapes;
    const font = opts.font || '700 {size}px "Readex Pro", "IBM Plex Sans Arabic", sans-serif';
    const colors = opts.colors || ["#5EEAD4", "#00A38B", "#3B82F6", "#93C5FD"];

    let W = 0, H = 0, dpr = 1;
    let particles = [];
    let targets = [];       // مصفوفة نقاط لكل شكل
    let shapeIndex = 0;
    let raf = 0;
    let running = false;
    let visible = true;
    let holdTimer = 0;
    let pointer = { x: -9999, y: -9999, active: false };
    let finished = false;

    const isSmall = () => Math.min(window.innerWidth, window.innerHeight) < 600;
    const maxParticles = () => (isSmall() ? 520 : 1400);

    /* ---------- أخذ عينات النقاط من نص مرسوم ---------- */
    function sampleText(text) {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.floor(W));
      off.height = Math.max(1, Math.floor(H));
      const o = off.getContext("2d", { willReadFrequently: true });
      // حجم الخط بحيث يملأ العرض بهامش
      let size = H * 0.82;
      o.font = font.replace("{size}", size);
      const measured = o.measureText(text).width;
      if (measured > W * 0.96) size *= (W * 0.96) / measured;
      o.font = font.replace("{size}", Math.floor(size));
      o.direction = /[؀-ۿ]/.test(text) ? "rtl" : "ltr";
      o.textAlign = "center";
      o.textBaseline = "middle";
      o.fillStyle = "#000";
      o.fillText(text, W / 2, H / 2);

      const data = o.getImageData(0, 0, off.width, off.height).data;
      // اختيار المسافة بين العينات لضبط العدد
      let area = 0;
      for (let i = 3; i < data.length; i += 16) if (data[i] > 128) area++;
      area *= 4;
      const gap = Math.max(3, Math.round(Math.sqrt(area / maxParticles())));
      const pts = [];
      for (let y = 0; y < off.height; y += gap) {
        for (let x = 0; x < off.width; x += gap) {
          if (data[(y * off.width + x) * 4 + 3] > 128) pts.push({ x, y });
        }
      }
      // خلط النقاط لانتقال أجمل
      for (let i = pts.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [pts[i], pts[j]] = [pts[j], pts[i]];
      }
      return { pts, gap };
    }

    function build() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, isSmall() ? 1.5 : 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      targets = shapes.map((s) => sampleText(s.text));
      const count = Math.min(maxParticles(), Math.max(...targets.map((t) => t.pts.length)));

      const old = particles;
      particles = [];
      for (let i = 0; i < count; i++) {
        const p = old[i] || {
          x: Math.random() * W,
          y: Math.random() * H,
          vx: 0, vy: 0,
          c: colors[(Math.random() * colors.length) | 0],
          r: 0,
          a: 0,
        };
        particles.push(p);
      }
      assign(shapeIndex);
    }

    function assign(idx) {
      const { pts, gap } = targets[idx];
      const r = Math.max(1, gap * 0.38);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (i < pts.length) {
          p.tx = pts[i].x; p.ty = pts[i].y; p.ta = 1;
        } else { // جسيمات زائدة: تلتحق بنقطة عشوائية وتختفي
          const q = pts[(Math.random() * pts.length) | 0] || { x: W / 2, y: H / 2 };
          p.tx = q.x; p.ty = q.y; p.ta = 0;
        }
        p.tr = r * (0.75 + Math.random() * 0.5);
        p.k = 0.06 + Math.random() * 0.04; // صلابة الزنبرك
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.a < 0.02) continue;
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function step() {
      let energy = 0;
      const damp = 0.78;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        let ax = (p.tx - p.x) * p.k;
        let ay = (p.ty - p.y) * p.k;
        if (pointer.active) {
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 3600) { const f = (3600 - d2) / 3600 * 3; ax += dx * f * 0.05; ay += dy * f * 0.05; }
        }
        p.vx = (p.vx + ax) * damp;
        p.vy = (p.vy + ay) * damp;
        p.x += p.vx; p.y += p.vy;
        p.a += (p.ta - p.a) * 0.12;
        p.r += (p.tr - p.r) * 0.15;
        energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.ta - p.a);
      }
      return energy / particles.length;
    }

    function loop() {
      if (!running) return;
      const e = step();
      draw();
      if (e < 0.02 && !pointer.active) {
        // استقر الشكل
        running = false;
        snap();
        onSettled();
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    function snap() {
      for (const p of particles) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.a = p.ta; p.r = p.tr; }
      draw();
    }

    function start() {
      if (running || !visible) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    function onSettled() {
      const s = shapes[shapeIndex];
      if (opts.onShape) opts.onShape(shapeIndex, s);
      if (shapeIndex < shapes.length - 1) {
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => goTo(shapeIndex + 1), s.hold ?? 900);
      } else {
        finished = true;
      }
    }

    function goTo(i) {
      shapeIndex = i;
      assign(i);
      // دفعة بسيطة لتبدو الحركة حيّة
      for (const p of particles) { p.vx += (Math.random() - 0.5) * 6; p.vy += (Math.random() - 0.5) * 6; }
      start();
    }

    function staticRender() {
      shapeIndex = shapes.length - 1;
      assign(shapeIndex);
      snap();
      finished = true;
      if (opts.onShape) opts.onShape(shapeIndex, shapes[shapeIndex]);
    }

    /* ---------- الأحداث ---------- */
    let resizeT = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeT);
      resizeT = setTimeout(() => {
        const r = canvas.getBoundingClientRect();
        if (Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 2) return;
        build();
        if (prefersReduced.matches || finished) snap(); else start();
      }, 150);
    });

    const io = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (!visible) stop();
      else if (!finished && !prefersReduced.matches) start();
    });

    if (finePointer.matches) {
      canvas.addEventListener("pointermove", (e) => {
        if (prefersReduced.matches) return;
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true;
        start();
      });
      canvas.addEventListener("pointerleave", () => { pointer.active = false; start(); });
    }

    prefersReduced.addEventListener?.("change", () => { if (prefersReduced.matches) { stop(); clearTimeout(holdTimer); staticRender(); } });

    /* ---------- البدء ---------- */
    build();
    ro.observe(canvas);
    io.observe(canvas);
    if (prefersReduced.matches) {
      staticRender();
    } else {
      // البداية: جسيمات متناثرة غير مرئية تتجمع في الشكل الأول
      for (const p of particles) { p.a = 0; p.r = 0; }
      start();
    }

    return { replay() { if (prefersReduced.matches) return; finished = false; clearTimeout(holdTimer); for (const p of particles) { p.x = Math.random() * W; p.y = Math.random() * H; } goTo(0); } };
  }

  window.ParticleBadge = ParticleBadge;
})();
