// App-Hülle cachen, Daten kommen immer frisch aus der Datenbank.
const CACHE = "stundenliste-v44";
const SHELL = ["./", "index.html", "styles.css?v=44", "app.js?v=44", "i18n.js?v=44", "logic.js?v=44", "config.js?v=44", "plan-logic.js?v=44", "plan.js?v=44", "manifest.json", "icon.svg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(self.clients.claim());
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Supabase/CDN immer live
  e.respondWith(
    fetch(e.request).then(r => {
      // Nur gute Antworten cachen: eine 404 während der
      // GitHub-Pages-Verteilung darf nie in den Cache.
      if (r && r.ok){
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return r;
    }).catch(async () => {
      // Fallback ohne ?v= vergleichen, damit ein Update-Mix
      // (neue index.html, alte Dateien im Cache) nicht kaputtgeht.
      const hit = await caches.match(e.request, {ignoreSearch:true});
      if (hit) return hit;
      if (e.request.mode === "navigate") return caches.match("./index.html", {ignoreSearch:true});
      return new Response("", {status:504, statusText:"offline"});
    })
  );
});
