import {fold,rankedPassages,closeSpelling} from './concordance.js';
export {prepareSearch} from './concordance.js';

const aliases={
  gn:'genese',gen:'genese',ex:'exode',lv:'levitique',nb:'nombres',dt:'deuteronome',jos:'josue',jg:'juges',
  '1s':'1samuel','2s':'2samuel','1r':'1rois','2r':'2rois','1ch':'1chroniques','2ch':'2chroniques',
  ps:'psaumes',psaume:'psaumes',pr:'proverbes',prov:'proverbes',ec:'ecclesiaste',ct:'cantiquedescantiques',
  cantique:'cantiquedescantiques',es:'esaie',esa:'esaie',isaie:'esaie',jr:'jeremie',ez:'ezechiel',dn:'daniel',
  mt:'matthieu',mat:'matthieu',mc:'marc',lc:'luc',jn:'jean',ac:'actes',rm:'romains',rom:'romains',
  '1co':'1corinthiens','2co':'2corinthiens',ga:'galates',ep:'ephesiens',eph:'ephesiens',ph:'philippiens',
  col:'colossiens','1th':'1thessaloniciens','2th':'2thessaloniciens','1tm':'1timothee','2tm':'2timothee',
  he:'hebreux',jc:'jacques','1p':'1pierre','2p':'2pierre',ap:'apocalypse',
  jan:'jean',john:'jean',som:'psaumes',psalm:'psaumes',psalms:'psaumes',psome:'psaumes',
  genesis:'genese',jenez:'genese',matthew:'matthieu',matye:'matthieu',mark:'marc',mak:'marc',
  luke:'luc',lik:'luc',acts:'actes',travay:'actes',romans:'romains',women:'romains'
};
function bookName(term){
  const name=term.replaceAll(' ','').replace(/^([123])(?:jn|jan|john)$/,'$1jean');
  return Object.hasOwn(aliases,name)?aliases[name]:name;
}
const compact=book=>book.id.replaceAll('-','');

export const locationOf=ref=>'/bible/'+ref.book.id+'/'+ref.chapter+(ref.verse?'/'+ref.verse:'');
export const citation=ref=>ref.book.title+' '+ref.chapter+(ref.verse?':'+ref.verse:'');

// The passage picker filters only book titles, never the entire concordance.
export function bookMatches(books,query){
  const term=fold(query).replaceAll(' ','');
  if(!term)return books;
  const name=bookName(term);
  return books.filter(book=>fold(book.title).replaceAll(' ','').includes(name));
}

export function passage(books,id,chapter=1,verse){
  const book=books.find(b=>b.id===id);
  if(!book || !/^[1-9]\d*$/.test(chapter) || !book.chapters[chapter-1])return null;
  const verses=book.chapters[chapter-1];
  if(verse!==undefined && (!/^[1-9]\d*$/.test(verse) || !verses[verse-1]))return null;
  return {book,chapter:Number(chapter),verse:Number(verse)||0,verses};
}

export function adjacent(books,{book,chapter},direction){
  const next=chapter+direction;
  if(book.chapters[next-1])return passage(books,book.id,next);
  const other=books[books.indexOf(book)+direction];
  return other?passage(books,other.id,direction>0?1:other.chapters.length):null;
}

// undefined means prose (which may itself contain numbers), null an invalid citation.
function parseReference(books,query){
  const text=query.trim().toLowerCase()
    .replace(/^(?:que dit|lis|montre[- ]moi|dans)\s+/,'')
    .replace(/^(?:le )?livre (?:de |d['’])/,'')
    .replace(/\b(?:chapitre|chap|ch)\.?\s*(?=\d)/g,' ')
    .replace(/(\d)\s*[,;:]?\s*(?:verset|vers|v)\.?\s*(?=\d)/g,'$1:')
    .replace(/\s*[?!.]$/,'');
  const match=text.match(/^((?:[123]\s*)?[\p{L} .-]+?)(\d+)(?:\s*[:,. ]\s*(\d+))?$/u);
  if(!match)return;
  const name=bookName(fold(match[1]));
  let book=books.find(b=>compact(b)===name);
  if(!book&&name.length>=4){
    const near=books.filter(b=>closeSpelling(compact(b),name));
    if(near.length===1)book=near[0];
  }
  if(book)return passage(books,book.id,match[2],match[3]);
  if(match[3]||!match[1].trim().includes(' '))return null;
}

export function reference(books,query){
  return parseReference(books,query)??null;
}

export function bibleResults(books,query){
  const ref=parseReference(books,query);
  if(ref!==undefined)return ref?[ref]:[];
  const term=fold(query);
  // Keep invalid citations out of the free-text results, but allow numbers in stories.
  if(!term||/^\d+$/.test(term)||/\d\s*[:.,]\s*\d/.test(query))return [];
  const scoped=term.match(/^(.+) dans (?:le livre de )?(.+)$/);
  if(scoped){
    const book=books.find(b=>compact(b)===bookName(scoped[2]));
    if(book)return rankedPassages(books,scoped[1]).filter(ref=>ref.book===book);
  }
  const name=bookName(term);
  const titles=books.filter(b=>compact(b).startsWith(name));
  const results=titles.map(book=>passage(books,book.id));
  if(term.length<2)return results;
  const ranked=rankedPassages(books,term);
  if(!results.length&&!ranked.length&&name.length>=4){
    const near=books.filter(book=>closeSpelling(compact(book),name));
    if(near.length===1)return [passage(books,near[0].id)];
  }
  return results.concat(ranked);
}

// Some sections of the Haitian hymnal use the older Creole spelling.
function hymnKey(value){
  return fold(value).replaceAll('mouin','mwen').replaceAll('moin','mwen')
    .replaceAll('jezu','jezi').replaceAll('koua','kwa').replaceAll('bon die','bondye')
    .replaceAll('senyeu','senye').replaceAll('segne','senye');
}

export function hymnResults(items,query){
  const text=hymnKey(query);
  if(!text)return items;
  if(/^\d+a?$/.test(text)){
    const number=text.replace(/^0+(?=\d)/,'');
    return items.filter(song=>song.number===number || song.number===number+'a');
  }
  const terms=text.split(' ');
  return items.filter(song=>{
    const key=hymnKey(song.title);
    return terms.every(term=>term===song.number||key.includes(term));
  });
}
