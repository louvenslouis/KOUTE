const revision='2531bc7849a790ee';
const assets=[
  "index.html",
  "manifest.webmanifest",
  "audio/catalog.json",
  "app.js",
  "common.js",
  "icons.js",
  "routes.js",
  "services.js",
  "preferences.js",
  "offline.js",
  "player.js",
  "style.css",
  "services.css",
  "reading.js",
  "reading.css",
  "mark.svg",
  "reading/chooser.js",
  "reading/concordance.js",
  "reading/library.js",
  "reading/position.js",
  "reading/search.js",
  "reading/stories.js",
  "reading/topics.js",
  "reading/chants.json",
  "reading/lsg1910.json",
  "fonts/outfit.woff2",
  "fonts/dm-sans.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "art/book.webp",
  "art/church.webp",
  "art/bible/genese.webp",
  "art/bible/exode.webp",
  "art/bible/levitique.webp",
  "art/bible/nombres.webp",
  "art/bible/deuteronome.webp",
  "art/bible/josue.webp",
  "art/bible/juges.webp",
  "art/bible/ruth.webp",
  "art/bible/1-samuel.webp",
  "art/bible/2-samuel.webp",
  "art/bible/1-rois.webp",
  "art/bible/2-rois.webp",
  "art/bible/1-chroniques.webp",
  "art/bible/2-chroniques.webp",
  "art/bible/esdras.webp",
  "art/bible/nehemie.webp",
  "art/bible/esther.webp",
  "art/bible/job.webp",
  "art/bible/psaumes.webp",
  "art/bible/proverbes.webp",
  "art/bible/ecclesiaste.webp",
  "art/bible/cantique-des-cantiques.webp",
  "art/bible/esaie.webp",
  "art/bible/jeremie.webp",
  "art/bible/lamentations.webp",
  "art/bible/ezechiel.webp",
  "art/bible/daniel.webp",
  "art/bible/osee.webp",
  "art/bible/joel.webp",
  "art/bible/amos.webp",
  "art/bible/abdias.webp",
  "art/bible/jonas.webp",
  "art/bible/michee.webp",
  "art/bible/nahum.webp",
  "art/bible/habacuc.webp",
  "art/bible/sophonie.webp",
  "art/bible/aggee.webp",
  "art/bible/zacharie.webp",
  "art/bible/malachie.webp",
  "art/bible/matthieu.webp",
  "art/bible/marc.webp",
  "art/bible/luc.webp",
  "art/bible/jean.webp",
  "art/bible/actes.webp",
  "art/bible/romains.webp",
  "art/bible/1-corinthiens.webp",
  "art/bible/2-corinthiens.webp",
  "art/bible/galates.webp",
  "art/bible/ephesiens.webp",
  "art/bible/philippiens.webp",
  "art/bible/colossiens.webp",
  "art/bible/1-thessaloniciens.webp",
  "art/bible/2-thessaloniciens.webp",
  "art/bible/1-timothee.webp",
  "art/bible/2-timothee.webp",
  "art/bible/tite.webp",
  "art/bible/philemon.webp",
  "art/bible/hebreux.webp",
  "art/bible/jacques.webp",
  "art/bible/1-pierre.webp",
  "art/bible/2-pierre.webp",
  "art/bible/1-jean.webp",
  "art/bible/2-jean.webp",
  "art/bible/3-jean.webp",
  "art/bible/jude.webp",
  "art/bible/apocalypse.webp"
];
// The build supplies the revision and the list of public assets.
const scope=self.registration.scope;
const prefix='koute-pages:'+scope+':';
const name=prefix+revision;
const index=new URL('index.html',scope).href;
const urls=new Set(assets.map(path=>new URL(path,scope).href));

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(name);
    await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const previous=(await caches.keys()).filter(key=>key.startsWith(prefix)&&key!==name);
    await Promise.all(previous.map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(scope))return;
  const url=new URL(request.url);
  url.search=url.hash='';
  const key=url.href===scope?index:url.href;
  if(!urls.has(key))return;
  event.respondWith(caches.open(name).then(async cache=>(await cache.match(key))||fetch(request)));
});
