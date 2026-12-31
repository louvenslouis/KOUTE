import {t,lang,art} from './common.js';

// The native install prompt is exposed only when the current browser offers it.
let installEvent;
function setInstallEvent(next) {
  installEvent=next;
  document.querySelectorAll('[data-action="install"]').forEach(btn=>btn.hidden=!next);
}
window.addEventListener('beforeinstallprompt',event=>{
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
  event.preventDefault();
  setInstallEvent(event);
});
window.addEventListener('appinstalled',()=>setInstallEvent(null));
export const canInstall=()=>!!installEvent;
export async function install(){
  const prompt=installEvent;
  if(!prompt)return;
  setInstallEvent(null);
  await prompt.prompt();
}
if('serviceWorker' in navigator){
  navigator.serviceWorker.register(new URL('./sw.js',import.meta.url),{updateViaCache:'none'}).catch(error=>{
    console.warn('KOUTE',error.message);
  });
}

export const downloadsTitle=()=>t('Téléchargements','Telechajman','Downloads');
export const offlineTitle=()=>t('Hors connexion','San entènèt','Offline');
export const needConnection=()=>t('Connexion requise','Koneksyon nesesè','Connection required');
export const saved=new Map();
export const busy=new Set();
const lastProfile='koute.device';
const guest='guest';
let profile=localStorage.getItem(lastProfile)||guest;
export const offlineProfile=()=>profile;
export const allowed=item=>item?.demo||item?.allowDownload===true;
export function toggleLabel(item){
  if(busy.has(item.id))return t('Téléchargement…','Ap telechaje…','Downloading…');
  if(saved.has(item.id))return t('Retirer le téléchargement','Retire telechajman an','Remove download');
  const size=item.audioBytes?new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(item.audioBytes/1048576):null;
  return t('Télécharger','Telechaje','Download')+(size?' · '+size+t(' Mo',' MB',' MB'):'');
}
let connection;
function store(method,value){
  connection??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('koute-offline',1);
    req.onupgradeneeded=()=>{
      const table=req.result.createObjectStore('recordings',{keyPath:['profile','id']});
      table.createIndex('byProfile','profile');
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  return connection.then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction('recordings',method==='list'?'readonly':'readwrite');
    const table=tx.objectStore('recordings');
    const request=method==='list'?table.index('byProfile').getAll(value):table[method](value);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error||request.error);
  }));
}
function release(id){
  const local=saved.get(id);
  if(!local)return;
  URL.revokeObjectURL(local.src);
  if(local.cover.startsWith('blob:'))URL.revokeObjectURL(local.cover);
  saved.delete(id);
}
function add({track,audio,image}){
  release(track.id);
  saved.set(track.id,{...track,origin:track.src,src:URL.createObjectURL(audio),cover:image?URL.createObjectURL(image):art('nuit')});
}
export function setOfflineProfile(userId){
  const next=userId||guest;
  if(userId)localStorage.setItem(lastProfile,userId);
  else localStorage.removeItem(lastProfile);
  if(profile===next)return;
  profile=next;
  for(const id of saved.keys())release(id);
}
export async function loadDownloads(){
  const owner=profile;
  const rows=await store('list',owner).catch(()=>[]);
  if(owner===profile)rows.sort((a,b)=>b.date-a.date).forEach(add);
}
async function media(url,type){
  // A private preview can never become a download using a signed-in request.
  const response=await fetch(url,{credentials:'omit',cache:'no-store'});
  if(response.status!==200||!response.headers.get('content-type')?.startsWith(type+'/'))throw Error('unavailable');
  const blob=await response.blob();
  if(blob.size===0)throw Error('empty');
  return blob;
}
export async function forget(id){
  const owner=profile;
  release(id);
  await store('delete',[owner,id]);
}
export async function download(track){
  const {id}=track;
  if(!allowed(track)||busy.has(id))return;
  if(saved.has(id))return forget(id);
  const owner=profile;
  busy.add(id);
  try{
    const audio=await media(track.src,'audio');
    const image=track.cover?await media(track.cover,'image').catch(()=>null):null;
    if(owner!==profile)return;
    if(track.audioBytes&&audio.size!==track.audioBytes)throw Error('incomplete');
    const entry={profile:owner,id,track,audio,image,date:Date.now()};
    await store('put',entry);
    if(owner===profile)add(entry);
    if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  }finally{busy.delete(id)}
}
export async function invalidateMissing(publicTracks){
  const available=new Map(publicTracks.filter(allowed).map(tr=>[tr.id,tr.src]));
  const stale=[...saved.values()].filter(local=>available.get(local.id)!==local.origin);
  await Promise.all(stale.map(tr=>forget(tr.id)));
}

