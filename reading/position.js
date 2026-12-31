import {passage,locationOf} from './search.js';

function positions(storage,key){
  try{
    const data=JSON.parse(storage.getItem(key+'.positions'));
    if(data&&typeof data==='object'&&!Array.isArray(data))return data;
  }catch{}
  return {};
}

// Keep the original last-reference key readable by older installations.
export function readPositions(storage,key,books){
  const saved=positions(storage,key),byBook=new Map();
  for(const book of books){
    const entry=saved[book.id];
    if(!Number.isInteger(entry?.chapter)||!Number.isInteger(entry.verse))continue;
    const ref=passage(books,book.id,entry.chapter,entry.verse||undefined);
    if(ref)byBook.set(book.id,{ref,offset:Number.isFinite(entry.offset)?entry.offset:null});
  }
  let last;
  try{last=storage.getItem(key)}catch{}
  const resume=last?passage(books,...last.split('/')):null;
  if(resume&&!byBook.has(resume.book.id))byBook.set(resume.book.id,{ref:resume,offset:null});
  return {byBook,resume};
}

export function savePosition(storage,key,ref,offset=null){
  const id=locationOf(ref).slice('/bible/'.length);
  try{
    if(storage.getItem(key)!==id)storage.setItem(key,id);
    const saved=positions(storage,key),prior=saved[ref.book.id];
    const {chapter,verse}=ref;
    if(prior?.chapter===chapter&&prior.verse===verse&&prior.offset===offset)return;
    saved[ref.book.id]={chapter,verse,offset};
    storage.setItem(key+'.positions',JSON.stringify(saved));
  }catch{}
}

// Anchor to a verse and the fraction already above the sticky toolbar. A raw
// document scroll offset would drift when the text reflows on a smaller screen.
export function visiblePosition(lines,edge){
  let lo=0,hi=lines.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(lines[mid].getBoundingClientRect().bottom>edge)hi=mid;
    else lo=mid+1;
  }
  const box=lines[lo].getBoundingClientRect();
  return {verse:lo+1,offset:(edge-box.top)/box.height};
}

export function trackPosition(root,key,ref,saved,signal){
  const lines=root.querySelector('.verses').children;
  const header=root.querySelector('.reading-tools');
  const edge=()=>header.getBoundingClientRect().bottom;
  const state=history.state;
  const restoring=state?.reader===key||(state?.resume&&saved?.ref.verse===ref.verse);
  let position=restoring&&saved?.ref.chapter===ref.chapter?saved:{ref,offset:null};
  let width=header.offsetWidth,height=header.offsetHeight,y,timer,dirty=true;
  const reflowed=()=>header.offsetWidth!==width||header.offsetHeight!==height;

  function restore(){
    const {verse}=position.ref;
    if(!verse)scrollTo(0,0);
    else if(position.offset==null)lines[verse-1].scrollIntoView({block:'center'});
    else{
      const box=lines[verse-1].getBoundingClientRect();
      scrollBy(0,box.top-edge()+box.height*position.offset);
    }
    y=scrollY;
  }
  function capture(){
    if(scrollY===y||reflowed())return false;
    y=scrollY;
    const {verse,offset}=y>0?visiblePosition(lines,edge()):{verse:0,offset:null};
    position={ref:{...ref,verse},offset};
    dirty=true;
    return true;
  }
  function save(){
    clearTimeout(timer);
    capture();
    if(!dirty)return;
    savePosition(localStorage,key,position.ref,position.offset);
    dirty=false;
  }
  // Only a return from the gallery or a reload resumes a saved location.
  // Choosing a chapter or following a direct link takes precedence.
  restore();
  if(state?.scroll!=null)scrollTo(0,state.scroll);
  history.replaceState({reader:key},'');
  save();
  window.addEventListener('scroll',()=>{
    if(!capture())return;
    clearTimeout(timer);
    timer=setTimeout(save,250);
  },{passive:true,signal});
  // Hiding the book artwork can change the toolbar height without a window resize.
  const layout=new ResizeObserver(()=>{
    if(!reflowed())return;
    width=header.offsetWidth;
    height=header.offsetHeight;
    restore();
  });
  layout.observe(header);
  window.addEventListener('pagehide',save,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()},{signal});
  signal.addEventListener('abort',()=>{layout.disconnect();save()},{once:true});
  return restore;
}
