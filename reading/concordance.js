import {stories} from './stories.js';
import {topics} from './topics.js';

// Keep original wording for display and exact quotations. Only the index is folded.
export const fold=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replaceAll('œ','oe').replace(/[^a-z0-9]+/g,' ').trim();

const stop=new Set((
  'le la les un une de des du dans en sur pour avec et ou mais par au aux comme car a ce cet cette ces sa son ses leur leurs '+
  'mon ma mes ton ta tes notre votre nos vos nous vous je tu il elle on ils elles me te se moi toi lui eux soi ceux celles qui que qu quoi '+
  'dont quand pourquoi comment quel quelle quels quelles est es suis sommes sont etre ai as ont avoir avez fait faire fais '+
  'pas ne plus si bien tres alors ici dit dis parle parlant recherche cherche trouve trouver donne montre veux voudrais besoin '+
  'bible biblique bibliques passage passages verset versets texte chapitre histoire raconte question sujet'
).split(' '));

// A few non-literal equivalents and irregular forms not covered by spelling distance.
const forms=new Map();
for(const group of [
  'aimer aime aiment aimons aimez', 'peux puis peut', 'seigneur eternel',
  'peur crainte effroi', 'inquieter inquiete inquiet inquietude anxieux anxiete anxieuse', 'espoir esperance',
  'fatigue fatiguée', 'épuisé épuisée', 'découragé découragée', 'stress stressé stressée',
  'déprimé déprimée déprime', 'angoisse angoissé angoissée', 'abandonné abandonnée', 'seul seule',
  'pardonner pardonne pardonnez pardon padon forgiveness', 'croire croit crois croyez',
  'force fortifie fortifier', 'confiance confie confier', 'mort morte mourir', 'patient patiente patience',
  'sauver sauve salut', 'guérir guéri guérit guérison', 'pleurer pleure pleura pleur', 'larme larmes',
  'pourvoir pourvoira pourvoit', 'avouer avoue confesser', 'blessé blessent blesser blessure',
  'marcher marche marchait marchant marcha', 'mer eau eaux', 'baleine poisson', 'calme calmer apaise apaiser',
  'traverser traverse traversee traversent traversa', 'dormir dort dormait endormi', 'barque bateau',
  'ressusciter ressuscite resurrection', 'ouvrit ouvrir ouvre', 'multiplie multiplication', 'rassembles reunis assembles',
  'rocher roc', 'graine grain', 'moutarde seneve', 'ciel cieux', 'vêtement manteau habit', 'perdue perdu',
  'abri refuge', 'manque manquerai manquer', 'createur cree crea creation',
  'jesus jezi', 'dieu bondye god', 'foi lafwa faith', 'paix lape peace', 'berger gado shepherd', 'sitelman telman',
  'amour charite lanmou renmen love', 'prier prie priez priere lapriye prayer', 'joie lajwa joy',
  'construire construit construisit construction', 'trahison trahi trahit trahir', 'tue tua tuer vaincu'
]){
  const words=fold(group).split(' ');
  for(const word of words)forms.set(word,words[0]);
}
const numbers={1:'un',2:'deux',3:'trois',4:'quatre',5:'cinq',6:'six',7:'sept',8:'huit',9:'neuf',10:'dix',
  12:'douze',30:'trente',40:'quarante',50:'cinquante',70:'soixante dix',100:'cent',300:'trois cents',1000:'mille',5000:'cinq mille'};
const root=word=>forms.get(word)||word;
function keywords(text){
  return text.split(' ').filter(w=>w.length>1&&!stop.has(w)).map(root);
}

const hints=[...stories,...topics].flatMap(([names,...links])=>names.split('|').map(name=>{
  const phrase=fold(name);
  return {phrase,words:[...new Set(keywords(phrase))],links};
}));

// One compact posting list per word. Each verse appears at most once per list.
const indexes=new WeakMap();
function indexFor(books){
  if(indexes.has(books))return indexes.get(books);
  const rows=[],starts=new Map(),postings=new Map();
  let cursor=0;
  function addBook(){
    const book=books[cursor++];
    book.chapters.forEach((verses,c)=>{
      const chapter=c+1;
      starts.set(book.id+'/'+chapter,rows.length);
      verses.forEach((line,v)=>{
        const text=fold(line),id=rows.length;
        rows.push({text:' '+text+' ',ref:{book,chapter,verse:v+1,verses}});
        for(const word of keywords(text)){
          let list=postings.get(word);
          if(!list)postings.set(word,list=[]);
          if(list[list.length-1]!==id)list.push(id);
        }
      });
    });
  }
  for(const hint of hints)for(const word of hint.words)postings.set(word,[]);
  const index={rows,starts,postings,addBook,ready:()=>cursor>=books.length};
  indexes.set(books,index);
  return index;
}

export function prepareSearch(books){
  if(!globalThis.requestIdleCallback)return;
  const index=indexFor(books);
  function prepare(deadline){
    while(!index.ready()&&deadline.timeRemaining()>6)index.addBook();
    if(!index.ready())requestIdleCallback(prepare);
  }
  requestIdleCallback(prepare);
}

// Bounded edits include a swapped pair of letters. Run only on unknown words.
export function closeSpelling(a,b,left=1,i=0,j=0){
  const delta=(a.length-i)-(b.length-j);
  if(Math.abs(delta)>left)return false;
  while(i<a.length&&a[i]===b[j]){i++;j++}
  if(i===a.length||j===b.length)return a.length-i+b.length-j<=left;
  if(!left)return false;
  return closeSpelling(a,b,left-1,i+1,j+1)||
    (a[i]===b[j+1]&&a[i+1]===b[j]&&closeSpelling(a,b,left-1,i+2,j+2))||
    (delta>=0&&closeSpelling(a,b,left-1,i+1,j))||
    (delta<=0&&closeSpelling(a,b,left-1,i,j+1));
}

function variants(word,postings,single){
  const singular=word.length>4&&word.endsWith('s')?root(word.slice(0,-1)):word;
  const exact=[...new Set([word,singular,singular+'s'])].filter(w=>postings.has(w)&&!(singular==='foi'&&w==='fois'));
  if(exact.length||word.length<4||word.length>30)return exact;
  const near=[],further=[];
  for(const key of postings.keys()){
    if(single&&postings.get(key).length<4&&!hintWords.has(key))continue;
    if(closeSpelling(word,key))near.push(key);
    else if(word.length>=7&&key[0]===word[0]&&closeSpelling(word,key,2))further.push(key);
  }
  return (near.length?near:further).slice(0,5);
}

const hintWords=new Set(hints.flatMap(h=>h.words));
function suggestions(index,phrase,groups){
  const scores=new Map();
  for(const hint of hints){
    const literal=phrase.includes(' '+hint.phrase+' ');
    const matched=hint.words.filter(word=>groups.some(g=>g.includes(word))).length;
    if(!literal&&(!matched||matched!==hint.words.length))continue;
    // A phrase reduced to one keyword can lose its meaning (e.g. "Dieu est avec moi").
    if(!literal&&matched===1&&hint.phrase.includes(' '))continue;
    const coverage=matched/Math.max(1,groups.length);
    if(!literal&&coverage<.4)continue;
    if(matched===1&&groups.length>2&&!(literal&&hint.phrase.includes(' ')))continue;
    // A specific description of an episode outweighs an isolated topic word.
    const partialTopic=matched===1&&groups.length>1;
    const score=partialTopic?62:25+115*coverage+Math.min(24,matched*8)+(literal?18:0);
    hint.links.forEach((link,n)=>{
      const split=link.lastIndexOf('/'),start=index.starts.get(link.slice(0,split));
      if(start===undefined)return;
      const id=start+Number(link.slice(split+1))-1;
      if(index.rows[id])scores.set(id,Math.max(scores.get(id)||0,score-n*24));
    });
  }
  return scores;
}

export function rankedPassages(books,query){
  const index=indexFor(books);
  while(!index.ready())index.addBook();
  const {postings,rows}=index;
  const phrase=' '+query.replace(/\b\d+\b/g,n=>numbers[n]||n)+' ';
  const terms=[...new Set(keywords(phrase))].slice(0,24);
  const groups=terms.map(word=>variants(word,postings,terms.length===1));
  const suggested=suggestions(index,phrase,groups);
  if(!groups.length&&!suggested.size&&!query.includes(' '))return [];
  const matches=new Map();
  let total=0;
  groups.forEach((words,i)=>{
    const frequency=words.reduce((sum,w)=>sum+postings.get(w).length,0);
    const weight=frequency?1+Math.log((rows.length+1)/(frequency+1))*.35:1;
    total+=weight;
    const bit=1<<i;
    for(const word of words)for(const id of postings.get(word)){
      let hit=matches.get(id);
      if(!hit)matches.set(id,hit={bits:0,weight:0,count:0});
      if(hit.bits&bit)continue;
      hit.bits|=bit;
      hit.weight+=weight;
      hit.count++;
    }
  });

  const scores=new Map();
  for(const [id,hit] of matches){
    const row=rows[id];
    let coverage=hit.weight/total,count=hit.count;
    // Give some credit to details in an adjacent verse of the same chapter.
    if(count<groups.length){
      for(const other of [id-1,id+1]){
        const near=matches.get(other);
        if(!near||rows[other].ref.verses!==row.ref.verses)continue;
        if((near.bits&~hit.bits)!==0){coverage+=.12;count++;break}
      }
    }
    if(coverage<.48||count<Math.min(2,groups.length))continue;
    let score=75*Math.min(coverage,1);
    if(groups.length>1){
      const positions=groups.map(g=>g.map(w=>row.text.indexOf(' '+w+' ')).find(n=>n>=0)).filter(n=>n!==undefined);
      if(positions.length>1){
        const span=Math.max(...positions)-Math.min(...positions);
        score+=15*Math.min(1,positions.length*9/span);
        if(positions.every((pos,i)=>!i||pos>positions[i-1]))score+=6;
      }
    }
    scores.set(id,score);
  }
  for(const [id,score] of suggested){
    const lexical=scores.get(id)||0;
    scores.set(id,Math.max(lexical,score+lexical*.2));
  }
  // Quoted wording takes priority, including phrases made only of common words.
  for(let id=0;id<rows.length;id++){
    const text=rows[id].text;
    if(text.includes(phrase))scores.set(id,(scores.get(id)||0)+(query.includes(' ')?(terms.length>2?105:65):12)+(text===phrase?45:0));
  }
  return [...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)||a-b).map(id=>rows[id].ref);
}
