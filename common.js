import {href} from './routes.js';
import icons from './icons.js';
export const $ = (s, root=document) => root.querySelector(s);
export const $$ = (s, root=document) => [...root.querySelectorAll(s)];
export const esc = (v='') => String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const enc = encodeURIComponent;
export const normalize = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
export function icon(name,size=20) {
  const shape=icons[name]||icons.circle;
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">${shape||''}</svg>`;
}
export const brand=`<a class="brand" href="${href('/')}" aria-label="KOUTE"><svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true"><path stroke="currentColor" stroke-width="4.4" stroke-linecap="round" d="M3 15v6M10.5 9v18M18 3v30M25.5 11v14M33 15v6"/></svg><span>KOUTE</span></a>`;
export const langs={fr:'Français',ht:'Kreyòl ayisyen',en:'English'};
const initial = localStorage.getItem('koute.lang')||navigator.language.slice(0,2);
export let lang = Object.hasOwn(langs,initial)?initial:'fr';
export function language(code) {
  if(!Object.hasOwn(langs,code))return;
  localStorage.setItem('koute.lang',code);
  lang=document.documentElement.lang=code;
}
export const t=(fr,ht,en)=>({fr,ht,en})[lang]||fr;
export const labels={
  theme:{foi:['Foi','Lafwa','Faith'],priere:['Prière','Lapriyè','Prayer'],amour:['Amour','Lanmou','Love'],espoir:['Espérance','Lespwa','Hope'],famille:['Famille','Fanmi','Family'],pardon:['Pardon','Padon','Forgiveness'],paix:['Paix','Lapè','Peace']},
  tradition:{catholique:['Catholique','Katolik','Catholic'],adventiste:['Adventiste','Advantis','Adventist'],baptiste:['Baptiste','Batis','Baptist'],pentecotiste:['Pentecôtiste','Pannkotis','Pentecostal'],orthodoxe:['Orthodoxe','Òtodòks','Orthodox'],autre:['Autre','Lòt','Other']},
  category:{predication:['Prédication','Prèch','Sermon'],homelie:['Homélie','Omeli','Homily'],priere:['Prière','Lapriyè','Prayer'],etude:['Étude biblique','Etid biblik','Bible study'],meditation:['Méditation','Meditasyon','Meditation'],temoignage:['Témoignage','Temwayaj','Testimony']},
  language:Object.fromEntries(Object.entries(langs).map(([key,value])=>[key,[value,value,value]])),
  duration:{short:['Moins de 5 min','Mwens pase 5 min','Under 5 min'],middle:['5 à 20 min','5 a 20 min','5–20 min'],long:['Plus de 20 min','Plis pase 20 min','Over 20 min']}
};
export const label=(type,key)=>Array.isArray(labels[type]?.[key]) ? t(...labels[type][key]) : '';
export function clock(val) {
  const s=Math.max(0,Math.floor(Number(val)||0));
  const two=n=>String(n).padStart(2,'0');
  return (s>=3600?Math.floor(s/3600)+':':'')+two(Math.floor((s%3600)/60))+':'+two(s%60);
}
export const art=key=>new URL('./art/'+key+'.webp',import.meta.url).pathname;
export const cover=item=>item?.cover||art('nuit');
export const img=(item,cls='',alt='')=>`<img src="${esc(cover(item))}" class="${cls}" alt="${esc(alt)}" decoding="async">`;
export const action=(name,id='')=>`data-action="${name}" data-id="${esc(id)}"`;
export const button=(name,title,ico,id='',cls='',sz=20)=>`<button type="button" class="icon-btn ${cls}" ${action(name,id)} title="${esc(title)}" aria-label="${esc(title)}">${icon(ico,sz)}</button>`;
export async function api(url, method='GET', data, owner) {
  const opts={method,credentials:'same-origin',cache:'no-store'};
  if (data instanceof FormData) opts.body=data;
  else if(data!==undefined) {opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(data);}
  if(owner)opts.headers={...opts.headers,'X-Koute-User':owner};
  const res=await fetch(url,opts);
  let msg;
  try{msg=await res.json()}catch{if(res.status!==204)throw new Error('unavailable')}
  if(!res.ok){const error=new Error(msg?.error||'unavailable');error.status=res.status;throw error}
  return msg;
}
let alarm;
export function toast(msg) {
  clearTimeout(alarm);$('#toast').textContent=msg;$('#toast').classList.add('show');
  alarm=setTimeout(()=>$('#toast').classList.remove('show'),3200);
}
export const unavailable=()=>t('Action indisponible. Réessaie.','Aksyon sa a pa disponib. Eseye ankò.','Action unavailable. Try again.');
export function demoTracks(rows){
  const data={
    conviction:['mountain','foi','predication','Voix de la jeunesse','Jeunesse et foi'],
    paix:['dove','paix','meditation','Instants de paix',''],
    parole:['book','foi','etude','La Bible au quotidien','À la lumière des Écritures'],
    pardon:['cross','pardon','meditation','Chemins de foi','Sur le chemin de la foi'],
    confiance:['boat','espoir','priere','Chemins de foi','Sur le chemin de la foi'],
    ensemble:['church','amour','meditation','Paroles de vie','']
  };
  return rows.filter(r=>r.src&&data[r.id]).map(row=>{
    const [image,theme,category,channel,album]=data[row.id];
    return {...row,id:String(row.id),demo:true,author:'KOUTE',channel,album,category,theme,tradition:'',cover:art(image)};
  });
}



