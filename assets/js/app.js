/* =========================================================
   مَدار الأول — تشغيل الصفحة الرئيسية
   ========================================================= */
(function () {
  "use strict";

  async function startBadge() {
    const canvas = document.getElementById("badge");
    if (!canvas || !window.ParticleBadge) return;
    // انتظار تحميل الخط حتى تُرسم الحروف بشكلها الصحيح (بحد أقصى 1.2 ثانية)
    try {
      await Promise.race([
        document.fonts.load('700 80px "Readex Pro"'),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    } catch (_) {}

    const caption = document.getElementById("badge-caption");
    const value = (window.MadarIndicators?.get()?.overall?.value ?? 78.1);

    window.ParticleBadge(canvas, {
      shapes: [
        { text: "94058", caption: "الرقم الوزاري", hold: 700 },
        { text: (Math.round(value * 10) / 10) + "%", caption: "الأداء العام" },
      ],
      onShape(_, s) {
        caption.style.opacity = 0;
        setTimeout(() => { caption.textContent = s.caption || ""; caption.style.opacity = 1; }, 150);
      },
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    await window.MadarIndicators?.init();
    startBadge();
  });
})();
