// Keeps a copy of the app, so it opens at once and without a connection. Each visit checks for a newer version in the background.
const APP='app-v1',FONTS='fonts-v1',FILES=['./','app.css','js/app.js','js/data.js','config.js','manifest.webmanifest','icons/icon-192.png'];
const abs=f=>new URL(f,registration.scope).href,LIST=FILES.map(abs);
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(LIST.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>![APP,FONTS].includes(n)).map(n=>caches.delete(n)))).then(()=>clients.claim())));
let checking=null;
async function check(){ // all files change together or not at all, so versions never mix
  const c=await caches.open(APP),got=await Promise.all(LIST.map(u=>fetch(u,{cache:'no-cache'})));if(got.some(r=>!r.ok||r.redirected))return;
  let changed=false;for(let i=0;i<LIST.length;i++){const old=await c.match(LIST[i]);if(!old||await old.clone().text()!==await got[i].clone().text())changed=true}
  if(!changed)return;await Promise.all(LIST.map((u,i)=>c.put(u,got[i])));
  for(const w of await clients.matchAll({type:'window'}))w.postMessage('updated');
}
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(r.mode==='navigate'&&u.href.split(/[?#]/)[0]===abs('./')){
    e.respondWith(caches.match(abs('./')).then(m=>m||fetch(r)));
    e.waitUntil((checking||=new Promise(ok=>setTimeout(ok,1500)).then(check).catch(()=>{}).finally(()=>checking=null)));
  }else if(LIST.includes(u.href))e.respondWith(caches.match(u.href).then(m=>m||fetch(r)));
  else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))e.respondWith(caches.open(FONTS).then(async c=>{const m=await c.match(r.url);if(m)return m;const f=await fetch(r.url,{mode:'cors',credentials:'omit'});if(f.ok)c.put(r.url,f.clone());return f}));
});
