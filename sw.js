const CACHE_PREFIX = "islam-coranique-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v12`;
const APP_SHELL = new URL("index.html", self.registration.scope).href;
const SHELL_ASSETS = [
  APP_SHELL,
  new URL("manifest.json", self.registration.scope).href,
  new URL("img/logo.png", self.registration.scope).href,
  new URL("img/icon.png", self.registration.scope).href,
  new URL("adhan.mp3", self.registration.scope).href,
  new URL("iqama.mp3", self.registration.scope).href
];
const ADHAN_URLS = [
  "https://www.islamcan.com/audio/adhan/azan1.mp3",
  "https://www.islamcan.com/audio/adhan/azan2.mp3"
];
const QURAN_AUDIO_PREFIXES = [
  "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/",
  "https://cdn.islamic.network/quran/audio/128/ar.alafasy/",
  "https://server8.mp3quran.net/afs/"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (ADHAN_URLS.includes(requestUrl.href) && request.method === "GET") {
    event.respondWith((async () => {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return cachedResponse || Response.error();
      }
    })());
    return;
  }

  if (request.method === "GET" && QURAN_AUDIO_PREFIXES.some((prefix) => requestUrl.href.startsWith(prefix))) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(request);
      if (cachedResponse) return cachedResponse;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return cachedResponse || Response.error();
      }
    })());
    return;
  }

  if (
    request.method !== "GET" ||
    requestUrl.origin !== self.location.origin ||
    !requestUrl.href.startsWith(self.registration.scope) ||
    request.headers.has("range")
  ) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        return await caches.match(request) || await caches.match(APP_SHELL) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) return cachedResponse;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});