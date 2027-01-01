const B=new URL('.',self.location).href,h=new TextEncoder,b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const db=()=>new Promise((r,x)=>{const q=indexedDB.open('aj-einladung',1);q.onupgradeneeded=()=>q.result.createObjectStore('e');q.onsuccess=()=>r(q.result);q.onerror=x})
const lies=async()=>{const d=await db();return new Promise(r=>{const q=d.transaction('e').objectStore('e').get('e');q.onsuccess=()=>r(q.result)})}
const merke=async v=>{const d=await db();return new Promise(r=>{const t=d.transaction('e','readwrite');v?t.objectStore('e').put(v,'e'):t.objectStore('e').clear();t.oncomplete=r})}
const auf=async(k,b)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await crypto.subtle.importKey('raw',k,'AES-GCM',false,['decrypt']),b.slice(12))
let K,geprueft=0 // Inhaltsschlüssel nur im Speicher; die Einladung wird bei jedem Öffnen neu geprüft
const warte=ms=>new Promise(r=>setTimeout(r,ms))
// Holt eine Datei, bei Störung noch zweimal. Wird gerade eine neue Fassung hochgeladen, fehlt für Sekunden manches.
async function hol(u,o,mal=3){for(let i=1;;i++){try{const r=await fetch(u,o);if(r.ok||r.status==404||i>=mal)return r}catch(x){if(i>=mal)throw x}await warte(700*i)}}
// null: gilt nicht. Fehler: gerade keine Antwort, darüber sagt das nichts aus.
async function pruefe(e){let r=await hol(B+'e/'+e.id,{cache:'no-store'});if(r.status==404){await warte(1500);r=await hol(B+'e/'+e.id,{cache:'no-store'})}if(r.status==404)return null;if(!r.ok)throw Error('Netz');const b=new Uint8Array(await r.arrayBuffer());let roh;try{roh=await auf(b64(e.geheim),b)}catch{return null}geprueft=Date.now();return{roh,mac:await crypto.subtle.importKey('raw',roh,{name:'HMAC',hash:'SHA-256'},false,['sign'])}}
self.oninstall=()=>self.skipWaiting();self.onactivate=e=>e.waitUntil(clients.claim())
self.onmessage=e=>e.waitUntil((async()=>{const neu=e.data.id?e.data:await lies();let g=null;try{g=neu?await pruefe(neu):null}catch{return e.ports[0].postMessage('netz')}K=g;if(K)await merke(neu);else if(neu&&!e.data.id)await merke();e.ports[0].postMessage(!!K)})())
const T={html:'text/html;charset=utf-8',js:'text/javascript',css:'text/css',txt:'text/plain;charset=utf-8',json:'application/json',webp:'image/webp',png:'image/png',webm:'video/webm',ogg:'audio/ogg',ttf:'font/ttf',woff2:'font/woff2'}
self.onfetch=e=>{const u=e.request.url.split(/[?#]/)[0];if(!u.startsWith(B+'s/'))return;if(e.request.method!='GET')return
  // Beim Öffnen und Neuladen immer den aktuellen Schlüssel holen, sonst sucht die Seite nach einem Hochladen die alten Dateien
  e.respondWith((async()=>{if(!K||e.request.mode=='navigate'){const x=await lies();try{K=x&&await pruefe(x)}catch{}}if(!K)return e.request.mode=='navigate'?Response.redirect(B):new Response('',{status:403})
  const p=decodeURIComponent(u.slice(B.length+2))||'index.html',such=async k=>{const n=[...new Uint8Array(await crypto.subtle.sign('HMAC',k.mac,h.encode(p)))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,40),r=await hol(B+'k/'+n);return r.ok?auf(k.roh,new Uint8Array(await r.arrayBuffer())):null}
  let b=await such(K).catch(()=>null)
  const muss=!p.startsWith('icon/') // die gibt es hier nie, dafür hat das Studio Ersatz
  if(!b&&muss&&Date.now()-geprueft>5000){const x=await lies();try{const k=x&&await pruefe(x);if(k){K=k;b=await such(K)}}catch{}} // die Fassung ist inzwischen zu alt
  if(!b&&muss){await warte(1500);b=await such(K).catch(()=>null)} // gerade hochgeladen, noch nicht überall da
  if(!b)return new Response('',{status:404})
  if(/^spiele\/[a-z0-9-]+\/AJ Studio\.exe$/.test(p))b=setzeEin(new Uint8Array(b),p.split('/')[1],await lies(),e.request.url.endsWith('?en'))
  return new Response(b,{headers:{'content-type':T[p.split('.').pop()]||'application/octet-stream'}})})())}
// Schreibt Adresse, gewähltes Spiel und die Einladung in das Programm (Platzhalter in main.go), damit es die verschlüsselten Spieldateien öffnen kann.
function setzeEin(b,spiel,e,en){const m=h.encode('@@QUELLE'+'.'.repeat(112)),t=h.encode(`${B.slice(0,-1)} ${spiel} ${e.id}.${e.geheim}${en?' en':''}`.padEnd(120));if(t.length!=120)throw Error('zu lang')
  let i=-1;while((i=b.indexOf(64,i+1))>=0){let j=0;while(j<120&&b[i+j]==m[j])j++;if(j==120){b.set(t,i);return b}}throw Error('Platzhalter fehlt')}
