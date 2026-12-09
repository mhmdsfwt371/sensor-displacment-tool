/* Service worker — الصفحات شبكة أولًا (عشان التحديث يوصل)، والمكتبات والصور
   من الذاكرة أولًا (ملفات ثابتة بتتغير بس مع إصدار جديد). غيّر SW_V مع كل إصدار،
   وده اللي بيمسح الذاكرة القديمة وينزّل المكتبات من جديد. */
const SW_V = "7.5";
const CACHE = "sensor-tool-" + SW_V;
const CORE = ["./", "./index.html", "./certificates.html", "./three.min.js", "./manifest.json",
              "./icon-192.png", "./icon-512.png", "./icon-maskable.png",
              "./favicon.png", "./apple-touch-icon.png",
              "./assets/afaqy-logo-ar.svg", "./assets/afaqy-logo-ar.png", "./assets/afaqy-logo.svg", "./assets/afaqy-logo.png",
              "./lib/pdf-lib.min.js", "./lib/xlsx.full.min.js", "./lib/jspdf.umd.min.js",
              "./lib/jspdf.plugin.autotable.min.js", "./lib/jszip.min.js",
              "./pdf.min.js", "./pdf.worker.min.js"];

self.addEventListener("install", e => {
  self.skipWaiting();
  // ملف واحد ناقص ما يوقفش الباقي (addAll بيفشل كله لو ملف واحد فشل)
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// نخزّن بس الردود السليمة من نفس الموقع — ردّ 404/500 ما يمسحش نسخة سليمة
function store(req, r) {
  if (r && r.ok && r.type === "basic") {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return r;
}

const STATIC = /\.(js|png|svg|jpg|jpeg|webp|ico)$/i;

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ملف الإصدار: شبكة دايمًا عشان فحص التحديث يبقى صادق
  if (url.pathname.endsWith("version.json")) {
    e.respondWith(fetch(req, { cache: "no-store" }).catch(() => caches.match(req)));
    return;
  }

  // مكتبات وصور: من الذاكرة فورًا، ولو مش موجودة من الشبكة ونخزّنها
  if (STATIC.test(url.pathname) && !url.pathname.endsWith("sw.js")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => store(req, r))));
    return;
  }

  // صفحات وباقي الملفات: شبكة أولًا، ولو أوفلاين من الذاكرة
  const nav = req.mode === "navigate";
  e.respondWith(
    fetch(req)
      .then(r => store(req, r))
      .catch(() => caches.match(req, { ignoreSearch: nav }).then(r => {
        if (r) return r;
        if (nav) return caches.match(url.pathname.endsWith("certificates.html") ? "./certificates.html" : "./index.html");
        return Response.error();
      }))
  );
});
