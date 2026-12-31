import {href} from '../routes.js';
import {$,t,esc,art,icon} from '../common.js';
import {reference,bookMatches,citation,locationOf} from './search.js';

export function testaments(books){
  return [
    {name:t('Ancien Testament','Ansyen Testaman','Old Testament'),books:books.slice(0,39)},
    {name:t('Nouveau Testament','Nouvo Testaman','New Testament'),books:books.slice(39)}
  ];
}

function bookList(container,books,selected,choose){
  const input=$('input',container),list=$('.passage-options',container);
  const item=(book,ref)=>{
    const attrs=ref?`href="${href(locationOf(ref))}"`:`type="button" data-book="${book.id}"`;
    const current=!ref&&book===selected;
    const tag=ref?'a':'button';
    return `<${tag} ${attrs} ${current?'aria-current="true"':''}>
      <img src="${art('bible/'+book.id)}" alt="" loading="lazy">
      <span lang="fr">${esc(ref?citation(ref):book.title)}</span>
      ${icon(current?'check':'chevron-right',17)}</${tag}>`;
  };
  function filter(){
    const q=input.value.trim(),match=reference(books,q);
    const results=match?item(match.book,match):testaments(books).map(group=>{
      const found=bookMatches(group.books,q);
      return found.length?`<h3>${group.name}</h3>${found.map(book=>item(book)).join('')}`:'';
    }).join('');
    list.innerHTML=results||`<p role="status">${t('Aucun résultat','Pa gen rezilta','No results')}</p>`;
    list.scrollTop=0;
  }
  input.oninput=filter;
  input.form.onsubmit=e=>{
    e.preventDefault();
    list.querySelector('a,button')?.click();
  };
  list.onclick=e=>{
    const button=e.target.closest('[data-book]');
    if(button)choose(books.find(book=>book.id===button.dataset.book));
  };
  filter();
}

export function numberLinks(book,chapter,verses,ref){
  const items=verses?book.chapters[chapter-1]:book.chapters;
  const current=book===ref.book?(verses?ref.verse:ref.chapter):0;
  const base='/bible/'+book.id+'/'+(verses?chapter+'/':'');
  const label=verses?t('Verset','Vèsè','Verse'):t('Chapitre','Chapit','Chapter');
  return items.map((_,i)=>`<a href="${href(base+(i+1))}" aria-label="${label} ${i+1}"
    ${i+1===current?'aria-current="page"':''}>${i+1}</a>`).join('');
}

// Browsing a different book here must not change the last passage read.
export function choosePassage(books,ref,view,showDialog){
  const tabs={
    books:t('Livres','Liv','Books'),
    chapters:t('Chapitres','Chapit','Chapters'),
    verses:t('Versets','Vèsè','Verses')
  };
  const search=t('Livre ou référence…','Liv oswa referans…','Book or reference…');
  function render(mode,book){
    const chapter=book===ref.book?ref.chapter:1;
    const isBook=mode==='books',isVerse=mode==='verses';
    showDialog(`<div class="passage-panel">
      <header>
        <img src="${art('bible/'+book.id)}" alt="" loading="lazy">
        <h2 lang="fr">${esc(book.title)}${isVerse?' '+chapter:''}</h2>
      </header>
      <div class="passage-tabs">${Object.entries(tabs).map(([id,label])=>
        `<button type="button" data-view="${id}" aria-pressed="${mode===id}">${label}</button>`).join('')}</div>
      ${isBook?`<form>${icon('search',18)}<input type="search" aria-label="${search}" placeholder="${search}" autocomplete="off"></form>`:''}
      <div class="passage-options ${isBook?'passage-books':'passage-grid'}">
        ${isBook?'':numberLinks(book,chapter,isVerse,ref)}
      </div>
    </div>`,'passage-dialog');
    const panel=$('#modal .passage-panel');
    $('.passage-tabs',panel).onclick=e=>{
      if(e.target.dataset.view)render(e.target.dataset.view,book);
    };
    if(isBook)bookList(panel,books,book,next=>render(next.chapters.length===1?'verses':'chapters',next));
    const current=$('[aria-current]',panel);
    current?.scrollIntoView({block:'center'});
    const focus=isBook?null:current;
    (focus||$('[aria-pressed=true]',panel)).focus({preventScroll:true});
  }
  render(view,ref.book);
}
