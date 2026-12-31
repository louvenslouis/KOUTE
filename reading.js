import {href,route} from './routes.js';
import {readerTab} from './services.js';
import {readingLibrary} from './reading/library.js';
import {$,t,esc,enc,art,icon,lang,unavailable} from './common.js';
import {choosePassage,numberLinks,testaments} from './reading/chooser.js';
import {readPositions,trackPosition} from './reading/position.js';
import {passage,adjacent,reference,citation,locationOf,prepareSearch,bibleResults,hymnResults} from './reading/search.js';

export const isReading=page=>page==='bible'||page==='chants';
export function readingSearch(page){
  if(page==='bible')return t('Thème, phrase ou référence…','Sijè, fraz oswa referans…','Topic, phrase or reference…');
  if(page==='chants')return t('Numéro ou titre du chant…','Nimewo oswa tit chan an…','Hymn number or title…');
  return '';
}
const bibleTitle=()=>t('La Bible','Bib la','The Bible');
const hymnTitle=()=>t('Chants d’Espérance','Chan Desperans','Chants d’Espérance');
const noResults=()=>`<div class="empty">${icon('search',32)}<h2>${t('Aucun résultat','Pa gen rezilta','No results')}</h2></div>`;
const back=()=>t('Retour','Retounen','Back');
const title=value=>{document.title='KOUTE · '+value};
const queryString=q=>q.trim()?'?q='+enc(q.trim()):'';
const hymnURL=(group,song,q='')=>'/chants/'+group.id+(song?'/'+song.number:'')+queryString(q);
const localRead=key=>{try{return localStorage.getItem(key)}catch{return null}};
const localWrite=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};

function banner(bible,resume){
  return `<header class="reading-cover ${bible?'scripture':'hymnal'}">
    <img src="${art(bible?'book':'church')}" alt="" loading="lazy">
    <div class="eyebrow">${icon(bible?'book-open':'music',17)}${bible?'Louis Segond 1910':t('Haïti','Ayiti','Haiti')}</div>
    <h1>${bible?bibleTitle():hymnTitle()}</h1>
    ${resume?`<a class="resume-reading" data-resume href="${href(locationOf(resume))}">
      ${t('Reprendre','Kontinye','Resume')} · ${esc(citation(resume))}${icon('arrow-right',16)}</a>`:''}</header>`;
}

// Keep faces and symbols near the top of square artwork in the landscape crop.
const topAlignedArt=new Set([
  'levitique','nombres','deuteronome','josue','juges','ruth','1-samuel','2-samuel','1-rois','2-rois',
  'esther','job','psaumes','proverbes','ecclesiaste','cantique-des-cantiques','jeremie',
  'daniel','osee','michee','habacuc','malachie','matthieu','marc','luc','jean','actes',
  'philippiens','colossiens','1-timothee','hebreux','2-pierre','jude'
]);
function bookCard(book,place){
  const count=book.chapters.length;
  const unit=t(count===1?'chapitre':'chapitres','chapit',count===1?'chapter':'chapters');
  return `<a class="book-card" data-resume href="${href(place?locationOf(place.ref):'/bible/'+book.id+'/1')}">
    <img class="${topAlignedArt.has(book.id)?'align-top':''}" src="${art('bible/'+book.id)}" alt="" loading="lazy" decoding="async">
    <b lang="fr">${esc(book.title)}</b><small>${count} ${unit}</small></a>`;
}

function bookGallery(root,books,{resume,byBook}){
  title(bibleTitle());
  const groups=testaments(books);
  root.innerHTML=banner(true,resume)+groups.map(({name,books},i)=>`
    <section class="testament" aria-labelledby="testament-${i}">
      <div class="testament-heading">
        <h2 id="testament-${i}" tabindex="-1">${name}</h2>
        <button type="button">${groups[1-i].name}${icon(i?'arrow-up':'arrow-down',16)}</button>
      </div>
      <div class="book-gallery">${books.map(book=>bookCard(book,byBook.get(book.id))).join('')}</div>
    </section>`).join('');
  const sections=root.querySelectorAll('.testament');
  sections.forEach((section,i)=>{
    $('button',section).onclick=()=>{
      const target=sections[1-i];
      target.scrollIntoView();
      $('h2',target).focus({preventScroll:true});
    };
  });
}

function picker(id,label,display,options){
  return `<label class="reading-picker ${id}"><span>${esc(display)}</span>${icon('chevron-down',16)}
    <select id="${id}" aria-label="${label}">${options}</select></label>`;
}
const option=(value,label,selected)=>`<option value="${esc(value)}"${selected?' selected':''}>${esc(label)}</option>`;
function arrow(url,label,direction){
  const svg=icon('chevron-'+direction,22);
  return url?`<a class="icon-btn" href="${href(url)}" aria-label="${esc(label)}" title="${esc(label)}">${svg}</a>`:
    `<button class="icon-btn" disabled aria-label="${esc(label)}">${svg}</button>`;
}

function readingSize(root,signal,restorePosition){
  const dropdown=$('.type-size',root),slider=$('input',dropdown);
  const smaller=$('#read-smaller',root),larger=$('#read-larger',root);
  const text=$('.verses',root),key='koute.bible.size';
  slider.value=Number(localRead(key))||20;
  function applySize(save){
    text.style.fontSize=slider.value+'px';
    smaller.disabled=slider.value===slider.min;
    larger.disabled=slider.value===slider.max;
    if(save){
      localWrite(key,slider.value);
      restorePosition();
    }
  }
  applySize(false);
  slider.oninput=()=>applySize(true);
  smaller.onclick=()=>{slider.stepDown();applySize(true)};
  larger.onclick=()=>{slider.stepUp();applySize(true)};
  function dismiss(e){
    if(!dropdown.contains(e.target))dropdown.open=false;
  }
  document.addEventListener('pointerdown',dismiss,{signal});
  document.addEventListener('focusin',dismiss,{signal});
  dropdown.onkeydown=e=>{
    if(e.key==='Escape'){
      dropdown.open=false;
      $('summary',dropdown).focus();
    }
  };
}

function chapterGestures(text,prev,next,navigate,signal){
  function move(dest){
    if(dest)navigate(locationOf(dest));
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.repeat||
      $('dialog[open],.spaces[open],.type-size[open]')||!getSelection().isCollapsed||
      e.target.closest('input,textarea,select,button,a,summary,[contenteditable]'))return;
    if(e.key==='ArrowLeft')move(prev);
    if(e.key==='ArrowRight')move(next);
  },{signal});
  let start;
  text.addEventListener('touchstart',e=>{
    const touch=e.touches[0];
    start=null;
    if(e.touches.length!==1||touch.clientX<30||touch.clientX>innerWidth-30||e.target.closest('a,button'))return;
    start={x:touch.clientX,y:touch.clientY,time:e.timeStamp};
  },{passive:true});
  text.addEventListener('touchend',e=>{
    if(!start)return;
    const touch=e.changedTouches[0],dx=touch.clientX-start.x,dy=touch.clientY-start.y;
    const duration=e.timeStamp-start.time;
    start=null;
    if(duration<750&&Math.abs(dx)>Math.max(70,Math.abs(dy)*2)&&getSelection().isCollapsed){
      move(dx<0?next:prev);
    }
  },{passive:true});
}

function chapterView(root,books,ref,navigate,library,showDialog,key,place){
  const {book,chapter,verses,verse}=ref;
  const prev=adjacent(books,ref,-1),next=adjacent(books,ref,1);
  const single=book.chapters.length===1;
  const chapters=t('Chapitres','Chapit','Chapters'),verseLabel=t('Versets','Vèsè','Verses');
  const size=t('Taille du texte','Gwosè tèks la','Text size');
  const step=(dest,side)=>dest?`<a class="pill light" href="${href(locationOf(dest))}">${side==='left'?icon('arrow-left',17):''}${citation(dest)}${side==='right'?icon('arrow-right',17):''}</a>`:'';
  root.innerHTML=`<div class="bible-body">
    <header class="reading-tools">
      <h1><button id="bible-book" class="${book.title.length>11?'long-title':''}" aria-haspopup="dialog" title="${t('Changer de livre','Chanje liv','Change book')}">
        <img src="${art('bible/'+book.id)}" alt="" loading="lazy">
        <span><strong lang="fr">${esc(citation(ref)).replace(/^(\d) /,'$1&nbsp;')}${icon('chevron-down',17)}</strong>
          <small>Louis Segond 1910</small></span>
      </button></h1>
      <details class="type-size">
        <summary class="icon-btn" aria-label="${size}" title="${size}">Aa</summary>
        <div>
          <button class="icon-btn" id="read-smaller" aria-label="${t('Réduire le texte','Fè tèks la pi piti','Smaller text')}">A−</button>
          <input type="range" min="16" max="32" step="2" aria-label="${size}">
          <button class="icon-btn" id="read-larger" aria-label="${t('Agrandir le texte','Fè tèks la pi gwo','Larger text')}">A+</button>
        </div>
      </details>
      <div class="reading-arrows">
        ${arrow(prev&&locationOf(prev),t('Chapitre précédent','Chapit anvan','Previous chapter'),'left')}
        ${arrow(next&&locationOf(next),t('Chapitre suivant','Chapit apre','Next chapter'),'right')}
      </div>
    </header>
    <nav class="chapter-nav" aria-label="${single?verseLabel:chapters}">
      <button id="bible-chapter" ${single?'hidden':''} aria-haspopup="dialog" aria-label="${chapters}" title="${chapters}">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7">
          <rect x="1.5" y="1.5" width="6.5" height="6.5" rx="1.6"/><rect x="12" y="1.5" width="6.5" height="6.5" rx="1.6"/>
          <rect x="1.5" y="12" width="6.5" height="6.5" rx="1.6"/><rect x="12" y="12" width="6.5" height="6.5" rx="1.6"/>
        </svg>
      </button>
      <div class="chapter-strip">${numberLinks(book,chapter,single,ref)}</div>
      <button id="bible-verse" aria-haspopup="dialog">${verseLabel}${icon('chevron-down',15)}</button>
    </nav>
    <article class="verses" lang="fr">${verses.map((line,i)=>`<p${i+1===verse?' class="highlight"':''}>
      <a href="${href('/bible/'+book.id+'/'+chapter+'/'+(i+1))}" aria-label="${book.title} ${chapter}:${i+1}">${i+1}</a>${esc(line)}${library.verseButton(book.id+'/'+chapter+'/'+(i+1))}</p>`).join('')}</article>
    <div class="chapter-end">${step(prev,'left')}${step(next,'right')}</div></div>`;
  title(citation(ref)+' · Louis Segond 1910');
  $('#bible-book',root).onclick=()=>choosePassage(books,ref,'books',showDialog);
  $('#bible-chapter',root).onclick=()=>choosePassage(books,ref,'chapters',showDialog);
  $('#bible-verse',root).onclick=()=>choosePassage(books,ref,'verses',showDialog);
  const controller=new AbortController(),{signal}=controller;
  readingSize(root,signal,()=>restorePosition());
  const restorePosition=trackPosition(root,key,ref,place,signal);
  chapterGestures($('.verses',root),prev,next,navigate,signal);
  const strip=$('.chapter-strip',root),active=$('[aria-current]',strip)||strip.firstElementChild;
  // Size a whole number of tiles, including when fonts load or the screen rotates.
  const fitStrip=new ResizeObserver(()=>{
    const gap=parseFloat(getComputedStyle(strip).columnGap);
    const slots=Math.max(1,Math.round((strip.clientWidth+gap)/(strip.clientHeight+gap)));
    const stride=(strip.clientWidth+gap)/slots;
    strip.style.setProperty('--number-width',(stride-gap)+'px');
    strip.scrollLeft=active.offsetLeft-Math.floor(slots/2)*stride;
  });
  fitStrip.observe(strip);
  return ()=>{controller.abort();fitStrip.disconnect()};
}

function verseResults(root,books,q){
  const matches=bibleResults(books,q);
  title(bibleTitle()+' · '+q);
  root.innerHTML=matches.length?`<div class="verse-results" lang="fr"></div>
    <button class="pill light" id="more-verses">${t('Voir plus','Gade plis','Show more')}</button>`:noResults();
  if(!matches.length)return;
  const list=$('.verse-results',root),more=$('#more-verses',root);
  let offset=0;
  function append(){
    const chunk=matches.slice(offset,offset+40);
    list.insertAdjacentHTML('beforeend',chunk.map((ref,i)=>`<a href="${href(locationOf(ref))}">
      <b>${offset+i===0?icon('book-open',19):''}${esc(citation(ref))}${offset+i===0?icon('arrow-right',19):''}</b>
      ${esc(ref.verses[ref.verse?ref.verse-1:0])}</a>`).join(''));
    offset+=chunk.length;
    more.hidden=offset>=matches.length;
  }
  more.onclick=append;
  append();
}

function hymnList(root,groups,group,q,navigate,library,searching){
  const target=id=>'/chants/'+id+(searching&&!q?'?vue=recherche':queryString(q));
  const tab=(id,label)=>`<a class="pill" href="${href(target(id))}" ${id===group.id?'aria-current="page"':''}>${label}</a>`;
  const others=groups.filter(g=>!['francais','kreyol'].includes(g.id));
  const extra=others.includes(group);
  const otherTitle=t('Autres recueils','Lòt liv','Other books');
  const options=option('',otherTitle,!extra)+others.map(g=>option(g.id,g.title,g===group)).join('');
  const items=hymnResults(group.items,q);
  title(group.title);
  root.innerHTML=banner(false)+`<div class="hymn-filter${extra?' extra':''}">
    ${tab('francais','Français')}${tab('kreyol','Kreyòl')}
    ${picker('hymn-book',otherTitle,extra?group.title:otherTitle,options)}
    </div>`+(items.length?`<div class="hymn-list">${items.map(song=>`<div class="hymn-row"><a href="${href(hymnURL(group,song,q))}">
      <b>${song.number}</b><span>${esc(song.title)}</span></a>${library.heart(group.id+'/'+song.number)}</div>`).join('')}</div>`:noResults());
  $('#hymn-book',root).onchange=e=>navigate(target(e.target.value||'francais'));
}

function hymnPage(root,group,song,offline,query,library){
  const idx=group.items.indexOf(song);
  const sibling=delta=>group.items[idx+delta]&&hymnURL(group,group.items[idx+delta],query);
  const url='https://chantdesperancerevival.com/chant/'+song.slug+'#lyrics';
  const label=group.title+' · '+song.number;
  title(label+' · '+song.title);
  root.innerHTML=`<div class="hymn-reader">
    <div class="hymn-tools">
      <a class="icon-btn light" aria-label="${back()}" href="${href(hymnURL(group,null,query))}">${icon('arrow-left')}</a>
      <div class="hymn-heading"><div>${esc(label)}</div><h1>${esc(song.title)}</h1></div>
      <div class="reading-arrows">
        ${library.heart(group.id+'/'+song.number)}
        ${arrow(sibling(-1),t('Chant précédent','Chan anvan','Previous hymn'),'left')}
        ${arrow(sibling(1),t('Chant suivant','Chan apre','Next hymn'),'right')}
        <a class="icon-btn" href="${url}" target="_blank" rel="noopener noreferrer" title="Chant d’Espérance Revival" aria-label="${t('Ouvrir sur Chant d’Espérance Revival','Louvri sou Chant d’Espérance Revival','Open on Chant d’Espérance Revival')}">${icon('external-link',18)}</a>
      </div>
    </div>
    ${offline?`<div class="empty">${icon('music',32)}<p>${t('Paroles disponibles en ligne','Pawòl yo disponib sou entènèt','Lyrics available online')}</p></div>`:
      `<div class="hymn-frame"><div class="loader"></div><iframe src="${url}" title="${esc(song.title)}" referrerpolicy="no-referrer" sandbox></iframe></div>`}
    </div>`;
  if(!offline)$('iframe',root).onload=()=>$('.hymn-frame',root)?.classList.add('loaded');
}

const datasets=new Map();
function load(page){
  if(!datasets.has(page)){
    const file=page==='bible'?'lsg1910':'chants';
    datasets.set(page,fetch(new URL('./reading/'+file+'.json',import.meta.url)).then(async res=>{
      if(!res.ok)throw Error(res.status);
      const data=await res.json();
      if(page==='bible')prepareSearch(data);
      return data;
    }).catch(err=>{datasets.delete(page);throw err}));
  }
  return datasets.get(page);
}

export function mountReading(root,{page,navigate,profile,offline,showDialog,closeDialog,updateTabs}){
  const bible=page==='bible',input=$('#search input');
  const path=route().pathname.replace(/\/$/,'').split('/').slice(2);
  const listQuery=input.value;
  if(!bible&&path.length===2)input.value='';
  const key='koute.reading.'+page+'.'+profile;
  let timer,disposeChapter,disposed=false;
  root.innerHTML='<div class="loader"></div>';
  load(page).then(data=>{
    if(disposed)return;
    let ref,places,group,song;
    if(bible){
      places=readPositions(localStorage,key,data);
      if(!path.length){
        ref=places.resume||passage(data,data[0].id);
      }
      else if(path.length<=3)ref=passage(data,...path);
    }else{
      const groupId=path[0]||localRead(key);
      group=data.find(g=>g.id===groupId);
      if(!path.length&&!group)group=data.find(g=>g.id===(lang==='ht'?'kreyol':'francais'));
      if(group&&path.length===2)song=group.items.find(s=>s.number===path[1]);
    }
    if(bible?!ref:!group||(path.length>1&&!song)){
      root.innerHTML=`<div class="empty">${icon('search',32)}<h2>${t('Référence introuvable','Referans lan pa egziste','Reference not found')}</h2><a class="pill light" href="${href('/'+page)}">${back()}</a></div>`;
      return;
    }
    const listPath=bible?locationOf(ref):hymnURL(group);
    const referenceId=listPath.slice(page.length+2);
    const library=readingLibrary(root,{page,profile,showDialog,closeDialog,resolve(id){
      const parts=id.split('/');
      if(bible){
        const saved=passage(data,...parts);
        if(saved&&locationOf(saved)==='/bible/'+id)return {title:citation(saved),text:saved.verses[(saved.verse||1)-1]};
      }else{
        const book=data.find(g=>g.id===parts[0]);
        const hymn=book?.items.find(s=>s.number===parts[1]);
        if(hymn&&hymnURL(book,hymn)==='/chants/'+id)return {title:book.title+' · '+hymn.number,text:hymn.title};
      }
    }});
    let tab=readerTab(page,new URLSearchParams(route().search));
    if(!bible){
      if(!path.length&&!tab)history.replaceState(history.state,'',href(listPath));
      if(!tab||tab==='recherche')localWrite(key,group.id);
    }
    function render(){
      const q=input.value.trim();
      disposeChapter?.();
      disposeChapter=null;
      if(tab==='favoris'||tab==='notes'){
        library.shelf(tab,referenceId);
      }else if(bible){
        if(q)verseResults(root,data,q);
        else if(tab==='recherche'){
          title(bibleTitle());
          root.innerHTML=banner(true)+`<div class="book-index">${data.map(book=>
            `<a href="${href('/bible/'+book.id+'/1')}">${esc(book.title)}${icon('chevron-right',16)}</a>`).join('')}</div>`;
        }else if(!path.length)bookGallery(root,data,places);
        else disposeChapter=chapterView(root,data,ref,navigate,library,showDialog,key,places.byBook.get(ref.book.id));
      }else hymnList(root,data,group,q,navigate,library,tab==='recherche');
    }
    function filter(){
      clearTimeout(timer);
      const q=input.value.trim();
      const next=(q||tab==='recherche')?'recherche':'';
      const searchPath=bible&&!path.length?'/bible':listPath;
      history.replaceState({},'',href(searchPath+(q?queryString(q):next?'?vue=recherche':'')));
      if(tab!==next){tab=next;updateTabs()}
      render();
      scrollTo(0,0);
    }
    input.oninput=()=>{
      clearTimeout(timer);
      timer=setTimeout(filter,bible?150:60);
    };
    input.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();input.value='';filter();input.blur()}
    };
    input.form.onsubmit=e=>{
      e.preventDefault();
      const q=input.value.trim();
      const match=bible?reference(data,q):hymnResults(group.items,q).find(item=>item.number===q);
      if(match)navigate(bible?locationOf(match):hymnURL(group,match,q));
      else{filter();input.blur()}
    };
    if(song&&!input.value)hymnPage(root,group,song,offline,listQuery,library);
    else render();
    if(history.state?.scroll!=null)scrollTo(0,history.state.scroll);
  }).catch(error=>{
    if(disposed)return;
    console.error(error);
    root.innerHTML=`<div class="empty">${icon('circle-alert',32)}<h2>${unavailable()}</h2>
      <button class="pill light">${t('Réessayer','Eseye ankò','Retry')}</button></div>`;
    $('button',root).onclick=()=>navigate(route().pathname+route().search,true);
  });
  return ()=>{disposed=true;clearTimeout(timer);disposeChapter?.()};
}
