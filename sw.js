const CACHE='familia-equilibrio-v100';
const FILES=['./','./index.html','./styles.css','./app.js','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png'];

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

// Busca a versão nova primeiro (sempre revalidando com o servidor, sem usar o cache do navegador) e usa o cache só sem internet.
// Só trata arquivos do próprio app: respostas do Supabase (dados financeiros) não são guardadas.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(
    fetch(e.request,{cache:'no-cache'})
      .then(r=>{
        if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
        return r;
      })
      .catch(()=>caches.match(e.request).then(m=>m||caches.match('./index.html')))
  );
});

// Avisos (Web Push) enviados pelo servidor.
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Família em Equilíbrio',{body:d.body||'',icon:'./assets/icon-192.png',badge:'./assets/icon-192.png',tag:d.tag||'geral',actions:(d.actions||[]).slice(0,2),data:{go:d.go||'dashboard'}}))});
// Toque no aviso (ou num botão) abre o app direto na tela certa.
self.addEventListener('notificationclick',e=>{e.notification.close();const go=(e.action&&e.action!=='open'?e.action:(e.notification.data&&e.notification.data.go))||'dashboard';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c){c.postMessage({go});return c.focus()}}return self.clients.openWindow('./?go='+go)}))});
