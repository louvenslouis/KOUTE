import {href} from '../routes.js';
import {$,t,esc,icon,toast} from '../common.js';

// References are relative to the current service, never copies of the texts.
export function readEntries(storage,key){
  const entries=new Map();
  const raw=storage.getItem(key);
  if(!raw)return entries;
  for(const item of JSON.parse(raw)){
    if(typeof item?.id!=='string'||!item.id)continue;
    const note=typeof item.note==='string'?item.note:'';
    if(note||item.favorite===true)entries.set(item.id,{id:item.id,note,favorite:item.favorite===true});
  }
  return entries;
}
export function writeEntry(storage,key,id,changes){
  const entries=readEntries(storage,key);
  const item={id,favorite:false,note:'',...entries.get(id),...changes};
  entries.delete(id);
  if(item.favorite||item.note)entries.set(id,item);
  storage.setItem(key,JSON.stringify([...entries.values()]));
  return entries;
}

const favoriteLabel=on=>on?t('Retirer des favoris','Retire nan favori','Remove from favorites'):t('Ajouter aux favoris','Ajoute nan favori','Save to favorites');
const noteLabel=on=>on?t('Modifier la note','Modifye nòt la','Edit note'):t('Ajouter une note','Ajoute yon nòt','Add note');
const removeLabel=()=>t('Supprimer','Efase','Delete');
const control=(cmd,id,label,symbol,cls='')=>`<button type="button" class="icon-btn ${cls}" data-entry="${esc(id)}" data-mark="${cmd}" aria-label="${esc(label)}" title="${esc(label)}">${icon(symbol,19)}</button>`;

export function readingLibrary(root,{page,profile,showDialog,closeDialog,resolve}){
  const key='koute.marks.'+page+'.'+profile;
  let entries;
  try{entries=readEntries(localStorage,key)}catch{entries=new Map()}
  const verseButton=id=>{
    const item=entries.get(id);
    const label=t('Options du verset','Opsyon vèsè a','Verse options')+' '+id.split('/').at(-1);
    return control('options',id,label,item?.note?'notebook-text':item?.favorite?'heart':'ellipsis',
      'verse-menu'+(item?.note?' selected':item?.favorite?' solid selected':''));
  };
  const heart=id=>{
    const on=entries.get(id)?.favorite;
    return control('heart',id,favoriteLabel(on),'heart',on?'solid selected':'');
  };
  function change(id,changes){
    try{entries=writeEntry(localStorage,key,id,changes)}
    catch{
      const msg=t('Enregistrement impossible','Pa ka anrejistre','Could not save');
      const error=$('#modal .error');
      if(error)error.textContent=msg;else toast(msg);
      return;
    }
    closeDialog();
    if($('.reading-shelf',root))renderShelf();
    else for(const btn of root.querySelectorAll('[data-entry]')){
      if(btn.dataset.entry===id)btn.outerHTML=page==='bible'?verseButton(id):heart(id);
    }
  }
  function edit(id){
    const item=resolve(id);
    if(!item)return;
    showDialog(`<h2>${esc(item.title)}</h2><form class="verse-editor">
      <textarea autofocus required name="note" maxlength="5000" aria-label="${noteLabel(!!entries.get(id)?.note)}">${esc(entries.get(id)?.note)}</textarea>
      <span class="error" role="alert"></span>
      <button class="pill primary">${t('Enregistrer','Anrejistre','Save')}</button>
    </form>`);
    const form=$('.verse-editor');
    form.onsubmit=e=>{
      e.preventDefault();
      const note=form.elements.note.value.trim();
      if(note)change(id,{note});
      else form.elements.note.focus();
    };
  }
  function options(id){
    const item=resolve(id);
    if(!item)return;
    const {favorite,note}=entries.get(id)||{};
    showDialog(`<h2>${esc(item.title)}</h2>
      <button class="menu-row ${favorite?'selected solid':''}" id="mark-verse">${icon('heart')}${favoriteLabel(favorite)}</button>
      <button class="menu-row" id="note-verse">${icon('pencil-line')}${noteLabel(note)}</button>
      <span class="error" role="alert"></span>`);
    $('#mark-verse').onclick=()=>change(id,{favorite:!favorite});
    $('#note-verse').onclick=()=>edit(id);
  }
  let shelfTab,reference;
  function renderShelf(){
    const notes=shelfTab==='notes';
    const heading=notes?t('Notes','Nòt','Notes'):t('Favoris','Favori','Favorites');
    const rows=[];
    for(const entry of [...entries.values()].reverse()){
      if(!(notes?entry.note:entry.favorite))continue;
      const item=resolve(entry.id);
      if(!item)continue;
      rows.push(`<article class="reading-entry">
        <a href="${href('/'+page+'/'+esc(entry.id))}"><b>${esc(item.title)}</b><span>${esc(notes?entry.note:item.text)}</span></a>
        ${notes?control('edit',entry.id,noteLabel(true),'pencil-line')+control('remove',entry.id,removeLabel(),'trash-2'):heart(entry.id)}
      </article>`);
    }
    const empty=notes?t('Aucune note','Pa gen nòt','No notes'):t('Aucun favori','Pa gen favori','No favorites');
    root.innerHTML=`<section class="reading-shelf">
      <div class="page-heading"><h1>${heading}</h1>${notes&&rows.length&&!entries.get(reference)?.note?control('edit',reference,noteLabel(false),'plus','light'):''}</div>
      ${rows.join('')||`<div class="empty">${icon(notes?'notebook-text':'heart',32)}<h2>${empty}</h2>
        ${notes?`<button class="pill light" data-mark="edit" data-entry="${esc(reference)}">${noteLabel(false)}</button>`:
        `<a class="pill light" href="${href('/'+page)}">${page==='bible'?t('Livres','Liv','Books'):t('Recueils','Liv chan','Hymnals')}</a>`}</div>`}
    </section>`;
    document.title='KOUTE · '+heading;
  }
  root.onclick=e=>{
    const btn=e.target.closest('[data-mark]');
    if(!btn)return;
    const {mark,entry:id}=btn.dataset;
    if(mark==='options')options(id);
    if(mark==='heart')change(id,{favorite:!entries.get(id)?.favorite});
    if(mark==='edit')edit(id);
    if(mark==='remove'){
      showDialog(`<h2>${t('Supprimer cette note ?','Efase nòt sa a ?','Delete this note?')}</h2>
        <span class="error" role="alert"></span><button class="pill primary" id="remove-note">${removeLabel()}</button>`);
      $('#remove-note').onclick=()=>change(id,{note:''});
    }
  };
  return {verseButton,heart,shelf(tab,id){shelfTab=tab;reference=id;renderShelf()}};
}
