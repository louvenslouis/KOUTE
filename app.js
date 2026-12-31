import {$,$$,t,esc,enc,img,art,icon,button,action,clock,langs,labels,label,lang,language,normalize,brand,toast,api,unavailable,demoTracks} from './common.js';
import {services,serviceOf,landingPage,readerTab} from './services.js';
import {staticSite,href,route} from './routes.js';
import {settingsTitle,languageTitle,serviceForm,formSelection,bindServiceForm,storeSelection,restoreSelection,flushSelection,bibleIllustrations,storeBibleIllustrations} from './preferences.js';
import {createPlayer} from './player.js';
import {isReading,readingSearch,mountReading} from './reading.js';
import {install,canInstall,downloadsTitle,offlineTitle,needConnection,saved,busy,allowed,toggleLabel,
  offlineProfile,setOfflineProfile,loadDownloads,download,invalidateMissing} from './offline.js';

const main=$('#main'), modal=$('#modal');
let offline=false,catalog=[],tracks=[],samples=[],user=null,lib,featured=0,activeList=[],pending=null;
let selection=null;
const enabled=id=>!!selection?.enabled.includes(id);
const podcasts=()=>enabled('podcasts');
const guestKey='koute.guest';
const snapshotKey=()=>'koute.playback.'+offlineProfile();
const snapshot=()=>{try{return JSON.parse(localStorage.getItem(snapshotKey()))||{}}catch{return {}}};
function persistLocal(){
  const history=lib.history.filter(id=>saved.has(id));
  const positions=Object.fromEntries(history.map(id=>[id,lib.positions[id]||0]));
  try{localStorage.setItem(snapshotKey(),JSON.stringify({history,positions,pending:offline}))}catch{}
}
const track=id=>tracks.find(item=>item.id===id);
const asIds=ids=>ids.map(track).filter(Boolean);
const loggedIn=()=>Boolean(user);
const canReview=()=>['moderator','admin'].includes(user?.role);
const intro=()=>t('Accueil','Akèy','Home');
const browse=()=>t('Explorer','Eksplore','Explore');
const shelf=()=>t('Bibliothèque','Bibliyotèk','Library');
const faves=()=>t('Favoris','Favori','Favorites');
const follows=()=>t('Abonnements','Abònman','Following');
const recent=()=>t('Historique','Istwa','History');
const lists=()=>t('Playlists','Lis lekti','Playlists');
const create=()=>t('Nouvelle playlist','Nouvo lis','New playlist');
const myPosts=()=>t('Mes publications','Piblikasyon mwen','My uploads');
const publish=()=>t('Publier','Pibliye','Publish');
const moderation=()=>t('Modération','Moderasyon','Moderation');
const signIn=()=>t('Se connecter','Konekte','Sign in');
const signUp=()=>t('Créer un compte','Kreye yon kont','Create account');
const save=()=>t('Enregistrer','Anrejistre','Save');
const remove=()=>t('Supprimer','Efase','Delete');
const search=()=>readingSearch(currentPath())||(matchMedia('(max-width:575px)').matches?t('Rechercher…','Chèche…','Search…'):t('Rechercher un message, une chaîne…','Chèche yon mesaj oswa yon chanèl…','Search messages or channels…'));
const more=()=>t('Plus d’options','Plis opsyon','More options');
const discover=()=>t('À découvrir','Pou dekouvri','Discover');
const filters=()=>t('Filtres','Filtè','Filters');
const opening=()=>t('Écouter','Koute','Listen');
const share=()=>t('Partager','Pataje','Share');
const report=()=>t('Signaler','Rapòte','Report');
const all=()=>t('Tout voir','Wè tout','See all');
const follow=ch=>lib.following.includes(ch)?t('Abonné','Abòne','Following'):t('Suivre','Swiv','Follow');
const currentPath=()=>route().pathname.split('/')[1];
const slug=()=>{try{return decodeURIComponent(route().pathname.split('/')[2]||'')}catch{return ''}};
const params=()=>new URLSearchParams(route().search);
const urlTrack=item=>'/titre/'+enc(item.id);
const channelUrl=ch=>'/chaine/'+enc(ch);
const albumUrl=it=>'/album/'+enc(it.album)+'?chaine='+enc(it.channel);
const playlistUrl=id=>'/playlist/'+enc(id);
const guest=()=>{try{return JSON.parse(localStorage.getItem(guestKey))||{}}catch{return {}}};
function loadSession(session,initial=null){
  user=session?.user||null;
  if(!offline)setOfflineProfile(user?.id);
  document.body.classList.toggle('bible-text-only',!bibleIllustrations(offlineProfile()));
  selection=restoreSelection(offlineProfile(),session?.services,!offline,initial);
  const d=(offline?snapshot():user?session.library:guest())||{};
  lib={
    favorites:Array.isArray(d.favorites)?d.favorites:[],
    following:Array.isArray(d.following)?d.following:[],
    history:Array.isArray(d.history)?d.history:[],
    playlists:Array.isArray(d.playlists)?d.playlists.filter(p=>p&&typeof p.name==='string'&&Array.isArray(p.ids)):[],
    positions:d.positions && typeof d.positions==='object'?d.positions:{}
  }
}
let writing=Promise.resolve();
function update(){
  if(saved.size||offline)persistLocal();
  if(offline)return;
  const data=JSON.stringify(lib), owner=user?.id;
  if(!user){try{localStorage.setItem(guestKey,data)}catch{}return}
  writing=writing.then(async()=>{
    if(!user||owner!==user.id)return;
    const res=await fetch('/api/library',{method:'PUT',headers:{'Content-Type':'application/json','X-Koute-User':owner},body:data,keepalive:data.length<60000});
    if(!res.ok)throw Error();
  }).catch(()=>toast(t('Synchronisation interrompue','Senkronizasyon kanpe','Sync interrupted')));
}
function downloadButton(item) {
  if(!allowed(item))return '';
  return button('download',toggleLabel(item),busy.has(item.id)?'loader-circle':saved.has(item.id)?'circle-check':'download',item.id,
    'download-btn'+(saved.has(item.id)?' selected':'')+(busy.has(item.id)?' downloading':''),21);
}
function favorite(item) {
  if(offline)return '';
  const on=lib.favorites.includes(item.id);
  return button('favorite',on?t('Retirer des favoris','Retire nan favori','Remove from favorites'):t('Ajouter aux favoris','Ajoute nan favori','Save to favorites'),'heart',item.id,on?'fav selected':'fav',21)
}
function closeDialog(){modal.close();modal.replaceChildren()}
function showDialog(html,kind=''){
  modal.className=kind;
  modal.innerHTML=button('close',t('Fermer','Fèmen','Close'),'x','','close-modal',20)+html;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  $('[autofocus]',modal)?.focus()
}
const player=createPlayer({
  track,library:()=>lib,update,refreshUI:()=>{},showDialog,closeDialog,favorite,downloadButton,
  saveProgress(id,sec){lib.positions[id]=Number(sec.toFixed(1));update()}
});
function itemList(path,title,ico,active=route().pathname===path){
  return `<a class="navlink ${active?'active':''}" href="${esc(href(path))}" aria-label="${esc(title)}" title="${esc(title)}" ${active?'aria-current="page"':''}>${icon(ico,21)}<span>${esc(title)}</span></a>`;
}
function servicePicker(){
  if(selection.enabled.length===1)return '';
  const active=serviceOf(currentPath())||selection.start;
  const current=services.find(service=>service.id===active);
  const name=t(...(current.short||current.title));
  const choices=services.filter(service=>enabled(service.id)).map(service=>{
    const selected=active===service.id;
    return `<a href="${href('/'+service.id)}" ${selected?'aria-current="true"':''}>${icon(service.icon)}${t(...service.title)}${selected?icon('check',18):''}</a>`;
  }).join('');
  return `<details class="spaces"><summary>${name}${icon('chevron-down',16)}</summary>
    <nav aria-label="${t('Mes services','Sèvis mwen yo','My services')}">${choices}</nav></details>`;
}
function navigation(mobile=false){
  const page=serviceOf(currentPath())?currentPath():selection.start;
  if(isReading(page)){
    const current=readerTab(page,params());
    const tab=(id,label,symbol)=>itemList('/'+page+(id?'?vue='+id:''),label,symbol,current===id);
    return (page==='bible'?tab('',t('Livres','Liv','Books'),'book-open'):tab('',t('Recueils','Liv chan','Hymnals'),'library-big'))+
      tab('recherche',t('Recherche','Chèche','Search'),'search')+tab('favoris',faves(),'heart')+
      (page==='bible'?tab('notes',t('Notes','Nòt','Notes'),'notebook-text'):'');
  }
  return itemList('/podcasts',intro(),'house',['podcasts','titre'].includes(page))+
    itemList('/explorer',browse(),'compass',['explorer','chaine'].includes(page))+
    itemList('/bibliotheque',shelf(),'library-big',['bibliotheque','playlist','album'].includes(page)||
      (mobile&&['favoris','historique','abonnements','telechargements','publications','moderation'].includes(page)));
}
function sidebar(){
  const reader=isReading(currentPath());
  const links=navigation();
  document.body.classList.toggle('reader-search',reader&&readerTab(currentPath(),params())==='recherche');
  $('#mobile').innerHTML=reader?links:navigation(true);
  if(reader||!podcasts()){
    $('#sidebar').innerHTML=`<nav>${links}</nav>`;
    return;
  }
  const pl=lib.playlists.map(p=>itemList(playlistUrl(p.id),p.name,'list-music')).join('');
  $('#sidebar').innerHTML=`<div class="side-scroll"><nav>${links}</nav>
    ${offline?itemList('/telechargements',downloadsTitle(),'download'):`<div class="side-cap">${t('Ma collection','Koleksyon mwen','My collection')}</div>
    <nav>${itemList('/favoris',faves(),'heart')}${itemList('/abonnements',follows(),'radio')}
    ${itemList('/historique',recent(),'history')}${itemList('/telechargements',downloadsTitle(),'download')}</nav>
    <div class="side-cap">${lists()}${button('new-list',create(),'plus','','',18)}</div>
    <nav>${pl||`<button class="navlink new-list" data-action="new-list">${icon('list-plus',21)}${create()}</button>`}</nav>`}</div>
    ${!offline?`<nav class="side-foot">${canReview()?itemList('/moderation',moderation(),'shield-check'):''}${itemList('/publications',myPosts(),'audio-lines')}</nav>`:''}`;
}
function accountButton(){
  if(staticSite)return '';
  if(offline)return `<span class="offline-mark">${offlineTitle()}</span>`;
  return `<button class="auth-btn" aria-label="${user?esc(user.name):signIn()}" data-action="${user?'profile':'login'}">${user?`<span class="initial">${esc(user.name.slice(0,1).toUpperCase())}</span>`:`${icon('user-round',19)}<span>${signIn()}</span>`}</button>`;
}
function top(keepSearch=false){
  const existing=keepSearch&&$('#search');
  const q=params().get('q')||'';
  $('#top').innerHTML=`<div class="identity">${brand}${servicePicker()}</div>
    <form class="search-box" role="search" id="search">${icon('search',20)}<input type="search" name="q" aria-label="${readingSearch(currentPath())||browse()}" value="${esc(q)}" placeholder="${search()}" autocomplete="off"><kbd>/</kbd></form>
    <div class="toolbar">
    ${button('settings',settingsTitle(),'settings','','settings-btn',21)}
    ${podcasts()&&serviceOf(currentPath())==='podcasts'&&!offline?`<a class="pill primary publish-btn" href="/publier" aria-label="${publish()}">${icon('upload',17)}<span>${publish()}</span></a>`:''}
    ${accountButton()}</div>`;
  if(existing){$('#search').replaceWith(existing);return}
  const input=$('#search input');
  input.oninput=()=>{ if(currentPath()==='explorer')searchFor(input.value,true) };
  input.onkeydown=e=>{if(e.key==='Escape'){input.value='';if(currentPath()==='explorer')searchFor('',true);input.blur()}}
}
const installButton=()=>`<button type="button" class="pill light install" data-action="install" ${canInstall()?'':'hidden'}>${icon('download',17)}${t('Installer KOUTE','Enstale KOUTE','Install KOUTE')}</button>`;
function setup(){
  document.body.classList.remove('reader-search');
  $('#sidebar').replaceChildren();
  $('#mobile').replaceChildren();
  $('#top').innerHTML=`${brand}<div class="toolbar">
    <button class="language" data-action="choose-lang" aria-label="${languageTitle()}">${icon('globe',18)}${lang.toUpperCase()}${icon('chevron-down',14)}</button>
    ${accountButton()}</div>`;
  const requested=services.find(service=>service.id===serviceOf(currentPath()))?.id;
  const form=$('.service-form',main);
  const draft=form?formSelection(form):requested?{enabled:[requested],start:requested}:null;
  main.innerHTML=serviceForm(draft,true);
  bindServiceForm(main,draft,saveServices);
  document.title='KOUTE · '+$('h1',main).textContent;
}
function settings(){
  if(!selection)return;
  const illustrated=!document.body.classList.contains('bible-text-only');
  showDialog(`<h2>${settingsTitle()}</h2>${serviceForm(selection,false,installButton(),illustrated)}`,'settings');
  bindServiceForm(modal,selection,saveServices);
}
function saveServices(next,code,illustrated){
  const first=!selection;
  const changed=JSON.stringify(selection)!==JSON.stringify(next);
  const translated=code!==lang;
  const leavingAudio=podcasts()&&!next.enabled.includes('podcasts');
  if(leavingAudio&&$('.st-editor[data-dirty]')&&!confirm(t('Quitter sans enregistrer le brouillon ?','Kite san anrejistre bouyon an ?','Leave without saving the draft?')))return;
  if(modal.open)closeDialog();
  if(illustrated!==undefined&&next.enabled.includes('bible')&&illustrated!==bibleIllustrations(offlineProfile())){
    storeBibleIllustrations(offlineProfile(),illustrated);
    document.body.classList.toggle('bible-text-only',!illustrated);
  }
  if(!changed&&!translated)return;
  if(translated)language(code);
  if(leavingAudio)stopPodcasts();
  selection=next;
  if(changed)storeSelection(offlineProfile(),next,!offline);
  // Keep a live Studio editor and reading/search position intact when possible.
  if(!first&&landingPage(currentPath(),next)===currentPath()&&(!translated||$('.st-editor'))){
    sidebar();
    top(isReading(currentPath()));
    return;
  }
  show();
  if(first)scrollTo(0,0);
}
function navigate(url,replace=false,state={}){
  if(!url.startsWith('/')||url.startsWith('//'))return;
  if(modal.open)closeDialog();
  pending=null;
  history.replaceState({scroll:scrollY},'');
  history[replace?'replaceState':'pushState'](state,'',href(url));
  show();scrollTo(0,0)
}
function searchFor(value,inPlace=false){
  const q=params();value.trim()?q.set('q',value.trim()):q.delete('q');
  const url='/explorer'+(q.size?'?'+q:'');
  if(!inPlace){navigate(url);return}
  history.replaceState({},'',url);explore();player.status();scrollTo(0,0)
}
function idsTitle(list){return `${list.length} ${list.length===1?t('titre','tit','track'):t('titres','tit','tracks')}`}
function section(title,url=''){
  return `<div class="section-title"><h2>${esc(title)}</h2>${url?`<a href="${url}">${all()}${icon('chevron-right',17)}</a>`:''}</div>`
}
function playPill(item,cls='primary'){
  return `<button class="pill listen-btn solid ${cls}" ${action('play',item.id)}>${icon('play',18)}<span class="listen">${opening()}</span></button>`
}
function card(item){
  return `<article class="card">
  <button class="artwork solid" ${action('play',item.id)} aria-label="${esc(item.title)}">${img(item)}<span class="duration">${clock(item.duration)}</span><i>${icon('play',21)}</i></button>
  <div class="card-description"><div><a class="item-title" href="${urlTrack(item)}">${esc(item.title)}</a><a class="source" href="${channelUrl(item.channel)}">${esc(item.channel)}</a></div>${button('options',more(),'ellipsis',item.id,'',19)}</div></article>`
}
function line(item,i,playlist){
  return `<article class="track-row">
    <button ${action('play',item.id)} class="rowcover solid">${img(item)}${icon('play',19)}</button>
    <div class="row-title"><a class="item-title" href="${urlTrack(item)}">${esc(item.title)}</a><a class="source" href="${channelUrl(item.channel)}">${esc(item.channel)}</a></div>
    <span class="row-category">${label('category',item.category)}</span>
    <span class="r-time">${clock(item.duration)}</span>
    ${playlist?`<div class="reorder">${i>0?button('move-up',t('Monter','Monte','Move up'),'arrow-up',item.id,'',16):''}${i<playlist.ids.length-1?button('move-down',t('Descendre','Desann','Move down'),'arrow-down',item.id,'',16):''}</div>`:favorite(item)}
    ${button('options',more(),'ellipsis',item.id)}
  </article>`
}
const rows=(list,playlist)=>`<div class="rows">${list.map((item,i)=>line(item,i,playlist)).join('')}</div>`;
const cards=list=>`<div class="cards">${list.map(card).join('')}</div>`;
const empty=(ico,title,extra='')=>`<div class="empty">${icon(ico,36)}<h2>${esc(title)}</h2>${extra}</div>`;
const groupByChannel=list=>[...new Set(list.map(it=>it.channel))];
function channels(list){
  return `<div class="channels">${groupByChannel(list).map(ch=>{
    const item=list.find(tr=>tr.channel===ch);
    return `<a class="channel" href="${channelUrl(ch)}">${img(item)}<b>${esc(ch)}</b></a>`
  }).join('')}</div>`;
}
function feature(){
  const item=activeList[featured]||activeList[0];
  if(!item)return '';
  const hero=item.id==='conviction'?art('hero'):coverPath(item);
  return `<section class="spotlight ${item.id==='conviction'?'':'secondary-art'}">
    <img class="cover-land" alt="" src="${esc(hero)}">
    <div class="hero-in"><div class="eyebrow">${icon('audio-lines',20)}${lib.positions[item.id]>1?t('Reprendre','Kontinye','Continue listening'):t('À la une','An vedèt','Featured')}</div>
    <h1><a href="${urlTrack(item)}">${esc(item.title)}</a></h1>
    <div class="creator"><a href="${channelUrl(item.channel)}">${esc(item.channel)}</a><span></span>${clock(item.duration)}</div>
    <div class="hero-actions">${playPill(item,'white')}${favorite(item)}${button('options',more(),'ellipsis',item.id,'',21)}</div></div>
    <div class="hero-nav">${activeList.slice(0,3).map((tr,i)=>`<button aria-label="${esc(tr.title)}" ${action('feature',i)} aria-pressed="${tr.id===item.id}"></button>`).join('')}</div></section>`
}
const coverPath=item=>item.cover||art('nuit');
function home(){
  const last=asIds(lib.history).find(it=>lib.positions[it.id]>1);
  const first=last||track('conviction')||tracks[0];
  if(!first&&offline){main.innerHTML=empty('download',t('Aucun téléchargement','Pa gen telechajman','No downloads'));return}
  if(!first){main.innerHTML=empty('audio-lines',t('Le catalogue est vide','Katalòg la vid','The catalog is empty'),`<a class="pill primary" href="/publier">${publish()}</a>`);return}
  const followed=tracks.filter(it=>lib.following.includes(it.channel));
  activeList=[first,...tracks.filter(it=>it!==first)];
  if(featured>=Math.min(3,activeList.length))featured=0;
  const visible=activeList.filter((_,i)=>i!==featured).slice(0,5);
  main.innerHTML=`${feature()}${followed.length?section(follows(),'/abonnements')+rows(followed.slice(0,3)):''}
    ${visible.length?section(discover(),'/explorer')+`<div class="home-grid">${cards(visible)}${rows(visible)}</div>`:''}
    ${section(t('Par thème','Dapre tèm','By theme'),'/explorer')}
    <div class="topics">${[...new Set(tracks.map(tr=>tr.theme))].filter(k=>label('theme',k)).map(k=>`<a href="/explorer?theme=${enc(k)}">${icon(({foi:'cross',paix:'leaf',amour:'heart',priere:'sunrise',espoir:'sun',pardon:'hand-heart',famille:'users'})[k])}${label('theme',k)}</a>`).join('')}</div>
    ${section(t('Chaînes','Chanèl','Channels'))}${channels(tracks.slice(0,6))}`
}
const filterKeys=Object.keys(labels);
const filterName=k=>({language:t('Langue audio','Lang odyo','Audio language'),category:t('Format','Fòma','Format'),theme:t('Thème','Tèm','Topic'),tradition:t('Tradition','Tradisyon','Tradition'),duration:t('Durée','Dire','Length')})[k];
function explore(){
  const q=params(),query=normalize(q.get('q')||''), selected=filterKeys.filter(k=>label(k,q.get(k)));
  const match=it=>normalize([it.title,it.channel,it.author,it.album,it.description,...['theme','category','tradition'].flatMap(k=>labels[k][it[k]]||[])].join(' '));
  const matches=tracks.filter(it=>query.split(/\s+/).every(term=>match(it).includes(term))&&selected.every(k=>{
    const v=q.get(k);if(k!=='duration')return it[k]===v;
    return v==='short'?it.duration<300:v==='middle'?it.duration>=300&&it.duration<=1200:it.duration>1200
  }));
  activeList=matches.sort((a,b)=>Number(normalize(b.title)===query)-Number(normalize(a.title)===query));
  const reset=t('Réinitialiser','Reyajiste','Reset');
  main.innerHTML=`<div class="page-heading"><h1>${browse()}</h1><button class="pill light" data-action="filters">${icon('sliders-horizontal',17)}${filters()}${selected.length?' ('+selected.length+')':''}</button></div>
  <div class="topics filter-topics"><a class="${!q.get('theme')?'chosen':''}" href="${themeUrl('')}">${t('Tout','Tout','All')}</a>${Object.keys(labels.theme).map(k=>`<a class="${k===q.get('theme')?'chosen':''}" href="${themeUrl(k)}">${label('theme',k)}</a>`).join('')}</div>
  ${selected.length?`<div class="active-filters">${selected.map(k=>`<button data-action="clear-filter" data-id="${k}">${label(k,q.get(k))}${icon('x',14)}</button>`).join('')}<button data-action="clear-filter">${reset}</button></div>`:''}
  ${matches.length?section(query||selected.length?idsTitle(matches):t('Messages récents','Dènye mesaj','Latest messages'))+rows(matches)+section(t('Chaînes','Chanèl','Channels'))+channels(matches):empty('search',t('Aucun résultat','Pa gen rezilta','No results'),`<a class="pill light" href="/explorer">${reset}</a>`)}`
}
function themeUrl(key){
  const q=params();key?q.set('theme',key):q.delete('theme');return esc('/explorer?'+q)
}
function filterDialog(){
  showDialog(`<h2>${filters()}</h2><form id="filters">${filterKeys.map(k=>`<label>${filterName(k)}<select name="${k}"><option value="">${t('Tout','Tout','All')}</option>${Object.keys(labels[k]).map(v=>`<option value="${v}" ${params().get(k)===v?'selected':''}>${label(k,v)}</option>`).join('')}</select></label>`).join('')}
  <button class="primary pill">${t('Appliquer','Aplike','Apply')}</button></form>`);
  $('#filters').onsubmit=e=>{e.preventDefault();const q=params();for(const [k,v] of new FormData(e.target))v?q.set(k,v):q.delete(k);navigate('/explorer?'+q)}
}


const menuRow=(cmd,text,ico,id='')=>`<button class="menu-row" ${action(cmd,id)}>${icon(ico,19)}${esc(text)}</button>`;
const collectionLink=(url,ico,text,count)=>`<a class="collection-link" href="${url}">${icon(ico,23)}<b>${esc(text)}</b>${count!==undefined?`<small>${count}</small>`:''}${icon('chevron-right',16)}</a>`;
const followBtn=ch=>`<button class="pill ${lib.following.includes(ch)?'light':'primary'}" ${action('follow',ch)}>${icon(lib.following.includes(ch)?'check':'plus',17)}${follow(ch)}</button>`;
function library(){
  const offer=installButton();
  if(offline){collection('telechargements');return}
  const albums=params().has('albums');
  const tile=(url,item,title,count)=>`<a class="card album" href="${url}">${img(item)}<b class="item-title">${esc(title)}</b><span class="source">${count}</span></a>`;
  const groups=new Map();
  for(const it of tracks.filter(it=>it.album)){
    const key=albumUrl(it);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(it);
  }
  const albumCards=[...groups].map(([url,items])=>{
    const [it]=items;
    return tile(url,it,it.album,esc(it.channel)+' · '+idsTitle(items));
  }).join('');
  main.innerHTML=`<div class="page-heading"><h1>${shelf()}</h1>${offer}</div>
  <div class="collections">
    ${collectionLink('/favoris','heart',faves(),asIds(lib.favorites).length)}
    ${collectionLink('/abonnements','radio',follows(),lib.following.length)}
    ${collectionLink('/historique','history',recent(),asIds(lib.history).length)}
    ${collectionLink('/telechargements','download',downloadsTitle(),saved.size)}
    ${collectionLink('/publications','audio-lines',myPosts())}
    ${canReview()?collectionLink('/moderation','shield-check',moderation()):''}</div>
  <div class="tabs"><a href="/bibliotheque" class="${!albums?'chosen':''}">${lists()}</a><a class="${albums?'chosen':''}" href="/bibliotheque?albums">${t('Albums','Albòm','Albums')}</a></div>
  <div class="cards shelf">${albums?albumCards:`${lib.playlists.map(p=>tile(playlistUrl(p.id),asIds(p.ids)[0],p.name,idsTitle(asIds(p.ids)))).join('')}
  <button class="new-tile" data-action="new-list"><span>${icon('plus',40)}</span>${create()}</button>`}</div>`
}
function collection(path){
  const pl=path==='playlist'&&lib.playlists.find(p=>p.id===slug());
  const ch=slug();
  const options={
    telechargements:[downloadsTitle(),'download',asIds([...saved.keys()])],
    favoris:[faves(),'heart',asIds(lib.favorites)],
    historique:[recent(),'history',asIds(lib.history)],
    abonnements:[follows(),'radio',tracks.filter(e=>lib.following.includes(e.channel))],
    playlist:[pl?.name,'list-music',asIds(pl?.ids||[])],
    album:[ch,'disc-3',tracks.filter(it=>it.album===ch&&it.channel===params().get('chaine')).sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||''))],
    chaine:[ch,'radio',tracks.filter(e=>e.channel===ch)]
  };
  const [title,sym,items]=options[path];activeList=items;
  if(!title||(['chaine','album'].includes(path)&&!items.length)){missing();return}
  main.innerHTML=`<div class="page-heading"><h1>${esc(title)}</h1><div class="collection-actions">
    ${path==='chaine'&&!offline?followBtn(ch):''}
    ${path==='historique'&&items.length?button('wipe',t('Effacer','Efase','Clear'),'trash-2'):''}
    ${pl?button('rename',t('Renommer','Chanje non','Rename'),'pencil',pl.id)+button('delete-list',remove(),'trash-2',pl.id):''}
    ${items.length?playPill(items[0]):''}</div></div>
    ${path==='album'?`<a class="byline" href="${channelUrl(items[0].channel)}">${esc(items[0].channel)}</a>`:''}
    ${path==='abonnements'?channels(items):''}
    ${!items.length?empty(sym,t('Aucun titre','Pa gen tit','No tracks'),`<a href="/explorer" class="pill light">${browse()}</a>`):rows(items,pl)}`
}
function detail(item){
  if(!item)return missing();
  const related=tracks.filter(it=>it.id!==item.id&&[it.theme,it.channel].some(k=>[item.theme,item.channel].includes(k)));
  activeList=[item,...related];
  const desc=item.description||item.transcript;
  const by=item.author&&item.author!==item.channel?esc(item.author)+' · ':'';
  main.innerHTML=`<section class="detail">${img(item,'big-cover')}<div>
    <div class="eyebrow">${label('category',item.category)}</div>
    <h1>${esc(item.title)}</h1>
    <a class="byline" href="${channelUrl(item.channel)}">${by}${esc(item.channel)}</a>
    <p>${[clock(item.duration),label('language',item.language),label('theme',item.theme),label('tradition',item.tradition)].filter(Boolean).join(' · ')}</p>
    <div class="detail-actions">${playPill(item)}${favorite(item)}${downloadButton(item)}${button('share',share(),'share-2',item.id)}${button('options',more(),'ellipsis',item.id)}</div>
    </div></section><div class="detail-channel"><a href="${channelUrl(item.channel)}">${icon('radio',22)}${esc(item.channel)}</a>${offline?'':followBtn(item.channel)}</div>
    ${item.album?`<a class="detail-channel" href="${albumUrl(item)}">${icon('disc-3',21)}<b>${esc(item.album)}</b>${icon('chevron-right',17)}</a>`:''}
    ${item.demo?`<p class="note">${t('Extrait de démonstration KOUTE, voix de synthèse.','Egzanp odyo KOUTE ak yon vwa sentetik.','KOUTE demo excerpt with a synthetic voice.')}</p>`:''}
    ${desc?`<p class="description">${esc(desc)}</p>`:''}
    ${related.length?section(t('Dans la même sélection','Nan menm seleksyon an','Related messages'))+rows(related):''}`
}
function missing(){main.innerHTML=empty('headphones',t('Contenu indisponible','Kontni sa a pa disponib','Content unavailable'),`<a class="pill light" href="/">${intro()}</a>`)}
let unmount,viewNumber=0;
async function show(){
  unmount?.();unmount=null;
  const renderId=++viewNumber;
  document.documentElement.lang=lang;
  document.body.classList.toggle('setup',!selection);
  if(!selection){setup();return}
  const page=landingPage(currentPath(),selection);
  if(page!==currentPath()){
    history.replaceState({},'',href('/'+page));
    scrollTo(0,0);
  }
  if(serviceOf(page)==='podcasts'&&!catalogReady){
    top();sidebar();
    main.innerHTML='<div class="loader"></div>';
    const ready=await openPodcasts();
    if(renderId!==viewNumber)return;
    if(!ready){
      main.innerHTML=empty('circle-alert',unavailable(),`<button class="pill light" id="retry">${t('Réessayer','Eseye ankò','Retry')}</button>`);
      $('#retry').onclick=show;
      return;
    }
  }
  top();sidebar();activeList=tracks;
  if(page==='podcasts'){featured=0;home()}
  else if(page==='explorer')explore();
  else if(isReading(page)){
    const reader=document.createElement('div');
    reader.className='reading';
    main.replaceChildren(reader);
    unmount=mountReading(reader,{page,navigate,profile:offlineProfile(),offline,showDialog,closeDialog,updateTabs:sidebar});
  }
  else if(page==='bibliotheque')library();
  else if(['favoris','abonnements','playlist','historique','chaine','album','telechargements'].includes(page))collection(page);
  else if(page==='titre')detail(track(slug()));
  else if(['publier','publications','moderation'].includes(page)){
    if(offline)main.innerHTML=empty('cloud-upload',needConnection());
    else if(!user){
      main.innerHTML=empty('audio-lines',page==='publier'?publish():myPosts(),`<button data-action="login" class="pill primary">${signIn()}</button>`);
      auth();
    }else if(page==='moderation'&&!canReview())missing();
    else{
      main.innerHTML='<div class="loader"></div>';
      try{
        const {mountStudio}=await import('./studio.js');
        if(renderId!==viewNumber)return;
        const wrapper=document.createElement('div');main.replaceChildren(wrapper);
        unmount=mountStudio(wrapper,{page:({publier:'publish',publications:'mine',moderation:'moderation'})[page],user,lang,t,icon,api:(url,method,data)=>api(url,method,data,user?.id),navigate,toast,refresh,pause:player.pause,tracks});
        if(typeof unmount!=='function')unmount=null
      }catch(e){console.error(e);main.innerHTML=empty('circle-alert',unavailable())}
    }
  }else missing();
  player.render();document.title='KOUTE'+(page&&$('h1',main)?' · '+$('h1',main).textContent:'')
}
function askUser(fn){
  if(offline)return toast(needConnection());
  if(user)return fn();
  pending=fn;auth();
}
function auth(register=false){
  const name=t('Nom public','Non piblik','Public name'),pass=t('Mot de passe','Modpas','Password');
  showDialog(`<h2>${register?signUp():signIn()}</h2>
   <form id="account">
   ${register?`<label>${name}<input autofocus name="name" required maxlength="64" autocomplete="name"></label>`:''}
   <label>${t('Adresse e-mail','Imèl','Email')}<input ${register?'':'autofocus'} type="email" name="email" required autocomplete="email"></label>
   <label>${pass}<input type="password" name="password" minlength="${register?8:1}" maxlength="128" autocomplete="${register?'new-password':'current-password'}" placeholder="${register?t('8 caractères minimum','Omwen 8 karaktè','At least 8 characters'):''}" required></label>
   <span class="error" role="alert"></span><button class="pill primary">${register?signUp():signIn()}</button></form>
   <button class="auth-switch" data-action="${register?'login':'register'}">${register?signIn():signUp()}</button>`,'auth');
  $('#account').onsubmit=async e=>{
    e.preventDefault();
    const frm=e.target;frm.querySelector('button').disabled=true;
    try{
      const account=await api('/api/'+(register?'register':'login'),'POST',Object.fromEntries(new FormData(frm)));
      const previous=selection;
      const fn=pending;pending=null;
      const resume=player.playing()?{id:player.current()?.id,time:player.position()}:null;
      stopPodcasts();
      loadSession(account,previous);
      closeDialog();
      await show();
      if(podcasts()&&(resume||fn)){
        if(!catalogReady&&!await openPodcasts())return;
        if(resume)player.change(track(resume.id),tracks,resume.time);
        fn?.();
      }
    }catch(error){
      frm.querySelector('button').disabled=false;
      frm.querySelector('.error').textContent=error.status===409?t('Cette adresse est déjà utilisée.','Yo deja itilize imèl sa a.','This address is already in use.'):error.status===401?t('Adresse ou mot de passe incorrect.','Imèl oswa modpas la pa bon.','Incorrect email or password.'):t('Vérifie les champs et réessaie.','Verifye enfòmasyon yo.','Check your details and try again.')
    }
  }
}
function profile(){
  if(!user)return auth();
  showDialog(`<h2>${esc(user.name)}</h2><p class="note">${esc(user.email)}</p>
    ${podcasts()?collectionLink('/publications','audio-lines',myPosts()):''}
    ${podcasts()&&canReview()?collectionLink('/moderation','shield-check',moderation()):''}
    ${selection?menuRow('settings',settingsTitle(),'settings'):menuRow('choose-lang',langs[lang],'globe')}
    ${menuRow('logout',t('Se déconnecter','Dekonekte','Sign out'),'log-out')}`)
}
function chooseLanguage(){
  showDialog(`<h2>${languageTitle()}</h2>${Object.entries(langs).map(([code,name])=>menuRow('lang',name,code===lang?'check':'globe',code)).join('')}`)
}
function playlistEditor(id='',add=''){
  const pl=lib.playlists.find(p=>p.id===id);
  showDialog(`<h2>${pl?t('Renommer','Chanje non','Rename'):create()}</h2>
  <form id="playlist-editor"><label>${t('Nom','Non','Name')}<input name="name" required maxlength="60" autofocus value="${esc(pl?.name)}"></label><button class="primary pill">${save()}</button></form>`);
  $('#playlist-editor').onsubmit=e=>{
    e.preventDefault();const name=e.target.elements.name.value.trim();if(!name)return;
    if(pl)pl.name=name;else lib.playlists.unshift({name,id:crypto.randomUUID(),ids:add?[add]:[]});
    update();closeDialog();sidebar();
    if(['playlist','bibliotheque'].includes(currentPath()))show();
    toast(t('Playlist enregistrée','Lis la anrejistre','Playlist saved'))
  }
}
function addPlaylist(id){
  showDialog(`<h2>${t('Ajouter à une playlist','Ajoute nan yon lis','Add to playlist')}</h2>
  ${menuRow('new-list',create(),'plus',id)}
  ${lib.playlists.map(pl=>menuRow('list-add',pl.name,pl.ids.includes(id)?'check':'list-music',pl.id+'/'+id)).join('')}`)
}
function options(id){
  const item=track(id);if(!item)return;
  showDialog(`<h2>${esc(item.title)}</h2>
    <a class="menu-row" href="${urlTrack(item)}">${icon('disc-3',19)}${t('Voir le titre','Gade tit la','Track details')}</a>
    <a class="menu-row" href="${channelUrl(item.channel)}">${icon('radio',19)}${esc(item.channel)}</a>
    ${allowed(item)?menuRow('download',toggleLabel(item),saved.has(id)?'circle-check':'download',id):''}
    ${offline?'':menuRow('favorite',lib.favorites.includes(id)?t('Retirer des favoris','Retire nan favori','Remove from favorites'):t('Ajouter aux favoris','Ajoute nan favori','Save to favorites'),'heart',id)}
    ${player.current()?.id!==id?menuRow('add-queue',t('Écouter ensuite','Koute apre','Play next'),'list-end',id):''}
    ${offline?'':menuRow('add-playlist',t('Ajouter à une playlist','Ajoute nan yon lis','Add to playlist'),'list-plus',id)}
    ${currentPath()==='playlist'?menuRow('list-remove',t('Retirer de la playlist','Retire nan lis la','Remove from playlist'),'minus',id):''}
    ${menuRow('share',share(),'share-2',id)}${offline?'':menuRow('report',report(),'flag',id)}`)
}
function shareTrack(id){
  const url=location.origin+urlTrack(track(id)),current=Math.floor(player.position());
  showDialog(`<h2>${share()}</h2>
  <input id="link" type="text" readonly value="${esc(url)}" aria-label="URL">
  ${id===player.current()?.id&&current>0?`<label class="share-time"><input type="checkbox" id="include-time">${t('À partir de','Kòmanse nan','Start at')} ${clock(current)}</label>`:''}
  <button class="primary pill copy-link">${icon('copy',18)}${t('Copier le lien','Kopye lyen an','Copy link')}</button>`);
  $('#include-time')?.addEventListener('change',e=>$('#link').value=url+(e.target.checked?'?t='+current:''));
  $('.copy-link').onclick=async()=>{
    $('#link').select();
    try{await navigator.clipboard.writeText($('#link').value)}
    catch{if(!document.execCommand('copy'))return}
    closeDialog();toast(t('Lien copié','Lyen an kopye','Link copied'))
  }
}
function reportTrack(id){
  showDialog(`<h2>${report()}</h2><form id="report"><label>${t('Motif','Rezon','Reason')}<textarea autofocus name="reason" required minlength="5" maxlength="1000"></textarea></label><button class="pill primary">${t('Envoyer','Voye','Send')}</button></form>`);
  $('#report').onsubmit=async e=>{
    e.preventDefault();try{await api('/api/reports','POST',{trackId:track(id)?.versionId||id,reason:e.target.reason.value.trim()});closeDialog();toast(t('Signalement transmis','Rapò voye','Report sent'))}catch{toast(unavailable())}
  }
}


function confirmAction(title,fn){
  showDialog(`<h2>${esc(title)}</h2><button class="pill primary" id="confirm">${remove()}</button>`);
  $('#confirm').onclick=()=>{closeDialog();fn();update();show()}
}
function adjustList(id,step){
  const pl=lib.playlists.find(e=>e.id===slug());if(!pl)return;
  const i=pl.ids.indexOf(id);
  if(i<0)return;
  pl.ids.splice(i,1);if(step)pl.ids.splice(i+step,0,id);
  closeDialog();update();show()
}
function toggleFavorite(id){
  const on=lib.favorites.includes(id);
  lib.favorites=on?lib.favorites.filter(k=>k!==id):[id,...lib.favorites];
  update();
  if(modal.open&&!modal.classList.contains('expanded'))closeDialog();
  for(const el of $$('[data-action="favorite"]'))if(el.dataset.id===id)el.outerHTML=favorite(track(id));
  if(currentPath()==='favoris')collection('favoris');
  if(currentPath()==='bibliotheque')library();
  player.status()
}
const actions={
  ...player.commands,install,
  download:async id=>{
    const session=audioSession;
    const source=catalog.find(it=>it.id===id)||track(id);
    if(!source||busy.has(id)||!allowed(source))return;
    const removing=saved.has(id);
    if(!removing&&offline)return toast(needConnection());
    const expanded=modal.open&&modal.classList.contains('expanded');
    if(modal.open&&!expanded)closeDialog();
    const task=download(source);
    const redraw=()=>{for(const el of $$('[data-action="download"].download-btn'))if(el.dataset.id===id)el.outerHTML=downloadButton(source)};
    redraw();
    try{
      await task;
      // Closing Podcasts clears the in-memory catalogue, never the user's downloads.
      if(session!==audioSession||!catalogReady)return;
      if(!offline)await invalidateMissing(catalog);
      if(session!==audioSession)return;
      if(!removing&&!saved.has(id))return toast(unavailable());
      persistLocal();
      applyCatalog();
      if(expanded&&modal.open&&player.current())player.commands.expand();
      else if(!modal.open&&!$('.studio'))show();
      toast(removing?t('Téléchargement retiré','Telechajman retire','Download removed'):t('Disponible hors connexion','Disponib san entènèt','Available offline'));
    }catch(e){toast(e.name==='QuotaExceededError'?t('Espace insuffisant','Pa gen ase espas','Not enough space'):unavailable())}
    finally{if(session===audioSession)redraw()}
  },
  login:()=>auth(),register:()=>auth(true),profile,settings,
  logout:async()=>{
    player.pause();player.sync();await Promise.all([writing,flushSelection()]);
    await api('/api/logout','POST',undefined,user.id);
    stopPodcasts(false);loadSession({});closeDialog();navigate('/')
  },
  'choose-lang':chooseLanguage,
  lang:code=>{language(code);closeDialog();show()},
  close:()=>{pending=null;closeDialog()},
  feature:i=>{featured=Number(i);$('.spotlight').outerHTML=feature();player.status()},
  play:id=>{
    const sec=Number(params().get('t'));
    const at=currentPath()==='titre'&&slug()===id&&sec>0&&player.current()?.id!==id?sec:undefined;
    player.change(track(id),activeList,at);
  },
  'add-queue':id=>{closeDialog();player.addToQueue(track(id))},
  favorite:id=>askUser(()=>toggleFavorite(id)),
  follow:ch=>askUser(()=>{
    lib.following=lib.following.includes(ch)?lib.following.filter(v=>v!==ch):[ch,...lib.following];update();show()
  }),
  'new-list':add=>askUser(()=>playlistEditor('',add)),
  rename:id=>playlistEditor(id),
  'delete-list':id=>confirmAction(t('Supprimer cette playlist ?','Efase lis la?','Delete this playlist?'),()=>{
    lib.playlists=lib.playlists.filter(e=>e.id!==id);history.replaceState({},'','/bibliotheque')
  }),
  'add-playlist':id=>askUser(()=>addPlaylist(id)),
  'list-add':v=>{
    const [list,id]=v.split('/'),pl=lib.playlists.find(e=>e.id===list);
    if(!pl.ids.includes(id))pl.ids.unshift(id);
    closeDialog();update();toast(t('Playlist enregistrée','Lis la anrejistre','Playlist saved'));
    if(['playlist','bibliotheque'].includes(currentPath()))show()
  },
  'list-remove':id=>adjustList(id,0),'move-up':id=>adjustList(id,-1),'move-down':id=>adjustList(id,1),
  wipe:()=>confirmAction(t('Effacer l’historique ?','Efase istorik la?','Clear history?'),()=>{lib.history=[];lib.positions={}}),
  filters:filterDialog,
  'clear-filter':k=>{const q=params();(k?[k]:filterKeys).forEach(key=>q.delete(key));navigate('/explorer?'+q)},
  options,report:reportTrack,share:shareTrack
};
function closeSpaces(event){
  const menu=$('.spaces[open]');
  if(menu&&!menu.contains(event.target))menu.open=false;
}
document.addEventListener('pointerdown',closeSpaces);
document.addEventListener('focusin',closeSpaces);
document.addEventListener('click',e=>{
  if(e.target.closest('.studio'))return;
  const a=e.target.closest('a[href]');
  if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&a.origin===location.origin){
    e.preventDefault();
    if(a.closest('.spaces')){
      a.closest('details').open=false;
      if(a.hasAttribute('aria-current'))return;
      if($('.st-editor[data-dirty]')&&!confirm(t('Quitter sans enregistrer le brouillon ?','Kite san anrejistre bouyon an ?','Leave without saving the draft?')))return;
    }
    const target=route(a);
    navigate(target.pathname+target.search,false,a.hasAttribute('data-resume')?{resume:true}:{});
    if(a.classList.contains('navlink')&&target.search==='?vue=recherche')$('#search input')?.focus({preventScroll:true});
    return;
  }
  const btn=e.target.closest('[data-action]');
  if(btn&&Object.hasOwn(actions,btn.dataset.action)){
    e.preventDefault();
    Promise.resolve().then(()=>actions[btn.dataset.action](btn.dataset.id||'')).catch(err=>{console.error(err);toast(unavailable())})
  }
});
document.addEventListener('submit',e=>{
  if(e.target.id==='search'){e.preventDefault();if(!isReading(currentPath()))searchFor(e.target.elements.q.value)}
});
modal.addEventListener('cancel',()=>{pending=null;modal.replaceChildren()});
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)actions.close()
});
document.addEventListener('keydown',e=>{
  const menu=$('.spaces[open]');
  if(e.key==='Escape'&&menu){
    menu.open=false;
    $('summary',menu).focus();
    return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,button,a,summary,textarea,select,[contenteditable]'))return;
  if(e.key==='/'&&!modal.open&&$('#search')){e.preventDefault();if(!$('#search').offsetWidth)navigate(isReading(currentPath())?'/'+currentPath()+'?vue=recherche':'/explorer');$('#search input').focus()}
  if(e.key===' '&&!modal.open&&player.current()){e.preventDefault();player.commands.toggle()}
});
matchMedia('(max-width:575px)').addEventListener('change',()=>{if($('#search input'))$('#search input').placeholder=search()});
history.scrollRestoration='manual';
window.addEventListener('popstate',e=>{
  closeDialog();pending=null;show();scrollTo(0,e.state?.scroll||0)
});
function applyCatalog(){
  if(!podcasts())return false;
  const next=offline?[...saved.values()]:catalog.map(tr=>saved.get(tr.id)||tr);
  if(tracks.length===next.length&&tracks.every((tr,i)=>tr.src===next[i].src))return false;
  tracks=next;
  if(catalogReady)player.reconcile(tracks);
  return true;
}
let catalogReady=false,podcastLoad=null,audioSession=0;
function stopPodcasts(sync=true){
  audioSession++;
  if(sync)player.sync();
  player.clear();
  catalogReady=false;podcastLoad=null;
  catalog=[];tracks=[];activeList=[];
}
async function refresh(){
  const session=audioSession;
  const [res,examples]=await Promise.all([api('/api/tracks'),samples.length?null:api('/audio/catalog.json')]);
  if(session!==audioSession||offline)return false;
  if(examples)samples=demoTracks(examples);
  const published=res.tracks.map(tr=>({...tr,id:tr.publicId||tr.id,versionId:tr.id,channel:tr.channel||tr.author}));
  catalog=[...published,...samples];
  await invalidateMissing(catalog);
  return session===audioSession&&applyCatalog();
}
function mergePlayback(){
  const last=snapshot();
  if(!last.pending)return;
  const local=(last.history||[]).filter(id=>saved.has(id));
  lib.history=[...new Set([...local,...lib.history])].slice(0,70);
  for(const id of local)lib.positions[id]=last.positions[id];
  persistLocal();
  update();
}
async function loadPodcasts(session){
  await loadDownloads();
  if(session!==audioSession)return;
  try{
    if(!offline)await refresh();
  }catch(error){
    if(session!==audioSession)return;
    if(!(error instanceof TypeError))throw error;
    offline=true;
  }
  if(session!==audioSession)return;
  if(offline)applyCatalog();
  else mergePlayback();
  catalogReady=true;
  const target=currentPath()==='titre'?track(slug()):null;
  const first=target||asIds(lib.history)[0]||track('conviction')||tracks[0];
  const start=target&&params().has('t')?Math.min(Math.max(0,Number(params().get('t'))||0),target.duration):undefined;
  player.loadList(tracks,first,start);
}
async function openPodcasts(){
  const session=audioSession;
  try{
    podcastLoad??=loadPodcasts(session);
    await podcastLoad;
    return session===audioSession&&catalogReady;
  }catch(error){
    if(session!==audioSession)return false;
    podcastLoad=null;
    console.error(error);
    return false;
  }
}
function dropConnection(){
  if(offline)return;
  player.sync();
  offline=true;
  if(catalogReady)applyCatalog();
  if(!$('.st-editor')&&!modal.open){
    show();
  }else toast(offlineTitle());
}
async function connect(){
  const session=await api('/api/session');
  if(offline&&modal.open)return;
  if(offlineProfile()!==(session.user?.id||'guest'))stopPodcasts();
  offline=false;
  loadSession(session);
  if(!podcasts()&&podcastLoad)stopPodcasts(false);
  if(catalogReady){
    await refresh();
    if(catalogReady)mergePlayback();
  }
}
async function init(){
  if(staticSite){
    loadSession({});
    offline=!navigator.onLine;
    const updateNetwork=()=>{
      offline=!navigator.onLine;
      if($('.hymn-reader'))show();
    };
    window.addEventListener('online',updateNetwork);
    window.addEventListener('offline',updateNetwork);
    return show();
  }
  main.innerHTML='<div class="loader"></div>';
  try{
    if(!navigator.onLine)throw new TypeError('offline');
    await connect();
  }catch(error){
    if(!(error instanceof TypeError)&&navigator.onLine)throw error;
    offline=true;
    loadSession({});
  }
  await show();
  let checking=false;
  async function checkCatalog(){
    if(checking||document.hidden||!navigator.onLine||modal.open||$('.st-editor')||(!offline&&!catalogReady))return;
    const view=viewNumber;
    checking=true;
    try{
      const reconnect=offline;
      if(reconnect)await connect();
      const changed=reconnect||await refresh();
      if(reconnect || (changed&&view===viewNumber&&!isReading(currentPath())&&!$('#search input:focus'))){
        if(!modal.open&&!$('.st-editor'))show();
      }
    }catch(error){
      if(error instanceof TypeError)dropConnection();
    }finally{checking=false}
  }
  window.addEventListener('offline',dropConnection);
  window.addEventListener('online',checkCatalog);
  window.addEventListener('focus',checkCatalog);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkCatalog()});
  // Some browsers miss the online event after a cold offline launch.
  setInterval(()=>{if(offline)checkCatalog()},3750);
  setInterval(()=>{if(!offline)checkCatalog()},30000);
}
init().catch(err=>{console.error(err);main.innerHTML=empty('circle-alert',unavailable(),`<button class="pill primary" id="retry">${icon('refresh-cw')}${t('Réessayer','Eseye ankò','Try again')}</button>`);$('#retry').onclick=()=>location.reload()});






