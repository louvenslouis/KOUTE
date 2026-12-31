import {$,t,icon,art,lang,langs,api,toast} from './common.js';
import {services,validServices} from './services.js';

const key=profile=>'koute.services.'+profile;
const illustrationKey=profile=>'koute.bible.illustrations.'+profile;

export function bibleIllustrations(profile){
  try{return localStorage.getItem(illustrationKey(profile))!=='false'}catch{return true}
}
export function storeBibleIllustrations(profile,visible){
  try{localStorage.setItem(illustrationKey(profile),String(visible))}catch{
    toast(t('Enregistrement impossible','Pa ka anrejistre','Could not save'));
  }
}

function read(profile) {
  try {
    const value=JSON.parse(localStorage.getItem(key(profile)));
    if(validServices(value?.selection))return value;
  }catch{}
  return {};
}
function cache(profile,selection,pending=false) {
  try{localStorage.setItem(key(profile),JSON.stringify({selection,pending}))}catch{}
}
let writing=Promise.resolve();
export const flushSelection=()=>writing;
export function storeSelection(profile,selection,online) {
  const account=profile!=='guest';
  cache(profile,selection,account);
  if(!account || !online)return;
  // Record the change before sending it, so a reload or network loss can be retried.
  writing=writing.then(async()=>{
    await api('/api/services','PUT',selection,profile);
    const local=read(profile);
    if(JSON.stringify(local.selection)===JSON.stringify(selection))cache(profile,selection);
  }).catch(()=>toast(t('Synchronisation interrompue','Senkronizasyon kanpe','Sync interrupted')));
  return writing;
}

export function restoreSelection(profile,remote,online,initial=null) {
  const local=read(profile);
  if(profile==='guest'||!online)return local.selection||null;
  if(validServices(remote) && (!local.pending || JSON.stringify(remote)===JSON.stringify(local.selection))){
    cache(profile,remote);
    return remote;
  }
  // A first sign-in can carry over the choices just made as a guest.
  const selection=local.selection||initial;
  if(selection)storeSelection(profile,selection,true);
  return selection;
}

export const settingsTitle=()=>t('Paramètres','Paramèt','Settings');
export const languageTitle=()=>t('Langue','Lang','Language');
const serviceName=service=>t(...service.title);
const option=(value,label,selected)=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`;

export function serviceForm(selection,setup,install='',illustrated=true) {
  const heading=setup?t('Choisis tes services','Chwazi sèvis ou yo','Choose your services'):t('Mes services','Sèvis mwen yo','My services');
  const tag=setup?'h1':'h3';
  const choices=services.map(service=>`<label class="service-option">
    <input type="checkbox" name="service" value="${service.id}" ${selection?.enabled.includes(service.id)?'checked':''}>
    <span class="service-face">
      ${setup?`<img src="${art(service.art)}" alt="">`:''}
      <span class="service-symbol">${icon(service.icon,setup?26:21)}</span>
      <span class="service-name">${serviceName(service)}</span>
      <span class="service-check">${icon('check',17)}</span>
    </span>
  </label>`).join('');
  return `<form class="service-form">
    <${tag} id="service-heading">${heading}</${tag}>
    <div class="service-options" role="group" aria-labelledby="service-heading">${choices}</div>
    <div class="service-fields">
      <label class="service-field start-field" hidden>${t('À l’ouverture','Lè m ouvri app la','On startup')}
        <select name="start"></select>
      </label>
      ${setup?'':`<label class="service-field">${languageTitle()}
        <select name="language">${Object.entries(langs).map(([code,name])=>option(code,name,lang)).join('')}</select>
      </label>
      <label class="service-field illustration-field" hidden>
        ${t('Illustrations de la Bible','Ilistrasyon Bib la','Bible illustrations')}
        <input type="checkbox" role="switch" name="illustrations" ${illustrated?'checked':''}>
      </label>${install}`}
    </div>
    <button class="pill primary" type="submit" disabled>${setup?t('Continuer','Kontinye','Continue')+icon('arrow-right',19):t('Enregistrer','Anrejistre','Save')}</button>
  </form>`;
}

export function formSelection(form) {
  return {enabled:new FormData(form).getAll('service'),start:form.elements.start.value};
}
export function bindServiceForm(root,selection,apply) {
  const form=$('.service-form',root), start=form.elements.start;
  const illustrations=form.elements.illustrations;
  const submit=$('[type=submit]',form);
  function update(){
    const enabled=new FormData(form).getAll('service');
    const current=start.value||selection?.start;
    start.innerHTML=services.filter(s=>enabled.includes(s.id))
      .map(s=>option(s.id,t(...(s.short||s.title)),current)).join('');
    $('.start-field',form).hidden=enabled.length<2;
    if(illustrations)illustrations.closest('label').hidden=!enabled.includes('bible');
    submit.disabled=!enabled.length;
  }
  form.onchange=event=>{if(event.target.name==='service')update()};
  form.onsubmit=e=>{
    e.preventDefault();
    const choice=formSelection(form);
    if(validServices(choice))apply(choice,form.elements.language?.value||lang,illustrations?.checked);
  };
  update();
}
