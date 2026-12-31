// Service worker: тримає копію гри на пристрої, щоб вона відкривалася без інтернету.
// Після зміни картинок чи цього файлу збільш номер версії.
const V='piastry-2',FONTS='piastry-fonts-1';
const FILES=['./','spusk.html','pidvoda.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'];
const CSS='https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Rubik:wght@500;700;800&family=Tektur:wght@600;700;800&display=swap';

// Шрифти: зберігаємо лише кирилицю й латиницю. Без них гра теж працює, просто звичайними літерами
const saveFonts=async()=>{
  const c=await caches.open(FONTS),r=await fetch(CSS,{mode:'cors'});if(!r.ok)return;
  const css=await r.clone().text();await c.put(CSS,r);
  const urls=[...css.matchAll(/\/\*\s*(cyrillic|latin)\s*\*\/[^}]*?url\((https:[^)]+)\)/g)].map(m=>m[2]);
  await Promise.allSettled([...new Set(urls)].map(async u=>{if(await c.match(u))return;const f=await fetch(u,{mode:'cors'});if(f.ok)await c.put(u,f)}));
};
self.addEventListener('install',e=>e.waitUntil((async()=>{
  await (await caches.open(V)).addAll(FILES.map(f=>new Request(f,{cache:'reload'})));
  await saveFonts().catch(()=>{});await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('piastry-')&&k!==V&&k!==FONTS)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  // Сама гра й підводні сторінки: спершу свіжі з інтернету, а якщо за 3 секунди не прийшли, то збережені
  // Лише вони: інші сторінки (tato.html) не мають потрапити на їхнє місце в копії
  const page=r.mode==='navigate'&&u.href.startsWith(self.registration.scope)&&/\/(index\.html|spusk\.html|pidvoda\.html)?$/.exec(u.pathname);
  if(page){
    const key=page[1]&&page[1]!=='index.html'?page[1]:'./',net=(async()=>{const f=await fetch(r);if(!f.ok)throw 0;await (await caches.open(V)).put(key,f.clone());return f})();
    e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{
      const kept=await caches.match(key,{cacheName:V,ignoreVary:true});if(!kept)return net;
      return Promise.race([net.catch(()=>kept),new Promise(ok=>setTimeout(()=>ok(kept),3000))]);
    })());return;
  }
  const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(font||u.href.startsWith(self.registration.scope))e.respondWith((async()=>{
    const kept=await caches.match(r.url,{ignoreVary:true});if(kept)return kept;
    return fetch(r);
  })());
});
