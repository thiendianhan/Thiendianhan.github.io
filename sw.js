/* Thiên Địa Nhân — service worker
   Trang (HTML): lấy bản mới trên mạng trước, mất mạng thì đọc bản đã lưu.
   Ảnh, phông chữ, biểu tượng: dùng bản đã lưu, đồng thời cập nhật ngầm.
   Mỗi lần đổi cách lưu, tăng số VERSION để xoá bộ nhớ cũ. */
const VERSION = "tdn-v1";
const PAGES = VERSION + "-pages";
const ASSETS = VERSION + "-assets";
const PRECACHE = [
  "/", "/index.html", "/404.html",
  "/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png",
  "/icon-192.png", "/icon-512.png", "/manifest.webmanifest"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isFont(url) {
  return url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !isFont(url)) return;

  // Nhạc: để trình duyệt tự phát theo từng đoạn, không giữ trong bộ nhớ
  if (url.pathname.endsWith(".mp3") || req.headers.has("range")) return;

  // Trang HTML: mạng trước
  if (req.mode === "navigate" || (sameOrigin && (req.headers.get("accept") || "").includes("text/html"))) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true })
            .then((hit) => hit || caches.match("/404.html"))
        )
    );
    return;
  }

  // Ảnh, phông, tệp tĩnh: bộ nhớ trước, cập nhật ngầm
  e.respondWith(
    caches.open(ASSETS).then((c) =>
      c.match(req).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === "opaque") c.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    )
  );
});
