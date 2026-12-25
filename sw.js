// 오프라인 지원: 한 번 열면 인터넷 없이도 동작하도록 파일을 저장해 둔다
const CACHE = 'malmasil-0.1.0-c245d36';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'privacy.html',
  'js/app.js', 'js/art.js', 'js/dict.js', 'js/spell.js', 'js/game.js', 'js/store.js', 'js/speech.js',
  'js/review.js', 'js/reward.js', 'js/lang.js',
  'data/dict.json', 'data/dict-words.json', 'data/spell-rules.json', 'data/game-bank.json',
  'data/hanja.json', 'data/hanja-story.json', 'data/sayings.json', 'data/reading.json', 'data/ja.json', 'data/zh.json', 'data/zh-words.json', 'data/ja-words.json', 'data/en.json', 'data/en-words.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('malmasil-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 먼저 인터넷에서 새로 받고, 안 되면 저장해 둔 파일을 쓴다
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
