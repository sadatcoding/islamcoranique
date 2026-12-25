/* Service Worker Islam Coranique : cache PWA + Firebase Cloud Messaging. */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

const firebaseConfig = {
  apiKey: "AIzaSyB-a6Oz8FdEwxGEcGnh0X3fShw2VOhr_bU",
  authDomain: "islam-coranique.firebaseapp.com",
  projectId: "islam-coranique",
  storageBucket: "islam-coranique.firebasestorage.app",
  messagingSenderId: "283255728410",
  appId: "1:283255728410:web:dd739fc56bbb61542f64a3"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || "Islam Coranique";
  const options = {
    body: payload.notification?.body || payload.data?.body || "C’est l’heure de la prière.",
    icon: new URL("./img/logo.png", self.registration.scope).href,
    badge: new URL("./img/logo.png", self.registration.scope).href,
    tag: payload.data?.tag || "islam-coranique-adhan",
    data: { url: payload.data?.url || "./" }
  };
  return self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./", self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope) && "focus" in client) return client.focus();
    }
    if (clients.openWindow) return clients.openWindow(target);
  })());
});

const CACHE_PREFIX = "islam-coranique-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v12`;
const APP_SHELL = new URL("index.html", self.registration.scope).href;
const SHELL_ASSETS = [
  APP_SHELL,
  new URL("manifest.json", self.registration.scope).href,
  new URL("img/logo.png", self.registration.scope).href,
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
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))
  )));
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (ADHAN_URLS.includes(requestUrl.href) && request.method === "GET") {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      } catch { return cached || Response.error(); }
    })());
    return;
  }
  if (request.method === "GET" && QURAN_AUDIO_PREFIXES.some((prefix) => requestUrl.href.startsWith(prefix))) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch { return cached || Response.error(); }
    })());
    return;
  }
  if (request.method !== "GET" || requestUrl.origin !== self.location.origin ||
      !requestUrl.href.startsWith(self.registration.scope) || request.headers.has("range")) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch { return await caches.match(request) || await caches.match(APP_SHELL) || Response.error(); }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === "basic") await (await caches.open(CACHE_NAME)).put(request, response.clone());
    return response;
  })());
});
