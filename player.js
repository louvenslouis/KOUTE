import {$,$$,t,button,esc,enc,clock,action,img,icon,toast} from './common.js';

export function createPlayer({track,library,update,refreshUI,saveProgress,showDialog,closeDialog,favorite,downloadButton}) {
  const audio=$('#audio');
  let id='', queue=[],timer, lastSync=0,resume=0, lastVolume=1;
  const current=()=>track(id);
  const playing=()=>!audio.paused;
  const position=()=>audio.readyState?audio.currentTime:resume;
  const duration=()=>audio.duration || Number(current()?.duration)||1;
  const rates=[1,1.25,1.5,1.75,2,.75];
  const speed=()=>audio.playbackRate;
  const remember=(flush=false)=>{
    if(!id||!current()||!audio.readyState||!library().history.includes(id))return;
    saveProgress(id,audio.ended?0:audio.currentTime,flush);
  }
  function choose(item,seconds) {
    if(!item)return;
    if(id!==item.id||audio.getAttribute('src')!==item.src){
      audio.pause();remember(true);
      const rate=speed();
      id=item.id;
      resume=seconds??Number(library().positions[id]||0);
      if(resume>=item.duration-.3)resume=0;
      audio.src=item.src;
      audio.playbackRate=rate;
      if('mediaSession' in navigator){
        navigator.mediaSession.metadata=new MediaMetadata({title:item.title,artist:item.channel,artwork:item.cover?[{src:item.cover}]:[]});
      }
    }else if(seconds!==undefined){
      resume=seconds;audio.currentTime=seconds;
    }
    render();
    if($('#modal.expanded[open]'))expand()
  }
  async function play() {
    if(!current())return;
    try {await audio.play()} catch(err){
      if(err.name!=='AbortError')toast(t('Lecture impossible. Réessaie.','Pa ka jwe odyo a. Eseye ankò.','Could not play this audio. Try again.'))
    }
  }
  function clear(){
    audio.pause();clearTimeout(timer);timer=null;
    queue=[];id='';resume=0;lastSync=0;
    audio.removeAttribute('src');audio.load();
    if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
    render();
  }
  function reconcile(items){
    queue=queue.filter(key=>track(key));
    if(!current()){
      clear();
      if(items.length)loadList(items,items.find(item=>item.id==='conviction')||items[0]);
    }else if(audio.getAttribute('src')!==current().src){
      const resumePlayback=playing();
      choose(current(),Math.min(position(),current().duration));
      if(resumePlayback)play();
    }else render();
  }
  function loadList(items,first,seconds){
    queue=items.map(item=>item.id);
    if(first&&!queue.includes(first.id))queue.unshift(first.id);
    choose(first||items[0],seconds);
    if(!queue.length)clear();
  }
  function change(item,items,seconds){
    if(!item)return;
    if(item.id===id&&seconds===undefined){if(playing())audio.pause();else{if(items.some(i=>i.id===id))queue=items.map(i=>i.id);play()}return}
    loadList(items,item,seconds);play()
  }
  function addToQueue(item) {
    if(!item)return;
    if(!current()){loadList([item]);return}
    if(item.id===id)return;
    queue=queue.filter(x=>x!==item.id);queue.splice(queue.indexOf(id)+1,0,item.id);
    toast(t('Ajouté à la suite','Ajoute nan lis la','Playing next'));render()
  }
  function skip(dir) {
    const next=track(queue[queue.indexOf(id)+dir]);
    if(next){choose(next);play()}
    else if(dir<0)audio.currentTime=0;
  }
  function step(by) {audio.currentTime=Math.min(Math.max(position()+by,0),duration())}
  const jump=(back)=>`<button class="jump" data-action="jump" data-id="${back?-15:15}" aria-label="${back?'-':'+'} 15 s">${icon(back?'rotate-ccw':'rotate-cw',23)}<small>15</small></button>`;
  const controls=()=>`<div class="play-controls">
    ${jump(true)}
    ${button('previous',t('Précédent','Anvan','Previous'),'skip-back','','solid',19)}
    ${button('toggle','Play',playing()?'pause':'play','','circle-btn primary solid main-toggle',22)}
    ${button('next',t('Suivant','Apre','Next'),'skip-forward','','solid',19)}
    ${jump(false)}
  </div>`;
  const rail=()=>`<div class="rail"><span data-elapsed></span><input type="range" class="seek" min="0" max="1000" step="1" aria-label="${t('Position','Pozisyon','Position')}"><span data-total></span></div>`;
  const vol=()=>`<div class="volume">${button('volume',t('Volume','Volim','Volume'),audio.volume?'volume-2':'volume-x','','volume-btn',19)}<input aria-label="${t('Volume','Volim','Volume')}" type="range" min="0" max="1" step=".01" class="level"></div>`;
  const queueBtn=()=>button('queue',t('File de lecture','Lis lekti','Queue'),'list-music');
  const speedBtn=()=>`<button class="speed" title="${t('Vitesse','Vitès','Playback speed')}" data-action="speed">${speed()}×</button>`;
  function render(){
    const item=current();
    document.body.classList.toggle('has-audio',!!item);
    $('#dock').hidden=!item;
    if(!item){$('#dock').innerHTML='';return}
    $('#dock').innerHTML=`<div class="dock-meta"><button class="now-item" data-action="expand">${img(item)}<span><b>${esc(item.title)}</b><small>${esc(item.channel)}</small></span></button>${favorite(item)}</div>
      <div class="dock-control">${controls()}${rail()}</div>
      <div class="dock-side">${speedBtn()}${queueBtn()}${vol()}${button('expand',t('Agrandir','Agrandisman','Expand'),'maximize-2','','',18)}</div>
      <div class="dock-mobile">${button('toggle','Play','play','','solid',26)}<div class="mini-progress"></div></div>`;
    status();refreshUI();
  }
  function syncTime(){
    const r=Math.min(1,position()/duration())||0;
    for(const el of $$('[data-elapsed]'))el.textContent=clock(position());
    for(const el of $$('[data-total]'))el.textContent=clock(duration());
    for(const el of $$('.seek')){
      el.value=r*1000;el.style.setProperty('--part',r*100+'%');el.setAttribute('aria-valuetext',clock(position())+' / '+clock(duration()))
    }
    for(const el of $$('.mini-progress'))el.style.setProperty('--part',r*100+'%');
    const bars=$$('.waves i');
    bars.forEach((b,i)=>b.classList.toggle('played',i<Math.round(r*bars.length)))
  }
  function status(){
    syncTime();
    for(const b of $$('[data-action="toggle"],[data-action="play"]')){
      if(b.dataset.action==='toggle'&&!id)continue;
      const on=playing()&&(!b.dataset.id||b.dataset.id===id);
      const name=on?t('Pause','Poz','Pause'):t('Écouter','Koute','Listen');
      const svg=b.querySelector('svg');
      if(svg&&svg.dataset.state!==String(on)){
        svg.outerHTML=icon(on?'pause':'play',Number(svg.getAttribute('width'))||20).replace('<svg',`<svg data-state="${on}"`)
      }
      if(b.querySelector('.listen')) b.querySelector('.listen').textContent=name;
      b.title=name;b.setAttribute('aria-label',name+' '+(track(b.dataset.id||id)?.title||''));
      b.classList.toggle('is-playing',on);
    }
    for(const b of $$('[data-action="next"]'))b.disabled=!queue[queue.indexOf(id)+1];
    for(const b of $$('.level')){b.value=audio.volume;b.style.setProperty('--part',audio.volume*100+'%')}
    for(const b of $$('.volume-btn'))b.innerHTML=icon(audio.volume?'volume-2':'volume-x',19)
  }
  const peaks=new Map();
  // Decode only the track open in the full player. Long files retain the timeline.
  async function paintWave(item) {
    const box=$('.waves');if(!box)return;
    try {
      if(!peaks.has(item.src)){
        if(item.duration>600)return;
        const file=await fetch(item.src);
        if(!file.ok||Number(file.headers.get('Content-Length'))>15000000)return;
        const data=await file.arrayBuffer();
        const ctx=new OfflineAudioContext(1,1,8000);
        const buffer=await ctx.decodeAudioData(data);
        const raw=buffer.getChannelData(0),step=Math.max(1, Math.floor(raw.length/80));
        const bars=Array.from({length:80},(_,i)=>{
          let mean=0;
          for(let j=i*step;j<(i+1)*step;j++)mean+=Math.abs(raw[j]||0);
          return Math.sqrt(mean/step)
        });
        const peak=Math.max(.0001,...bars);
        peaks.set(item.src,bars.map(x=>Math.max(6,x/peak*98)));
      }
      if(box.isConnected&&current()?.id===item.id)peaks.get(item.src).forEach((h,i)=>box.children[i].style.height=h+'%');
    }catch{/* Native playback and the position control remain available. */}
  }
  function expand(){
    const tr=current();
    if(!tr)return;
    const waves=Array.from({length:80},(_,i)=>`<i style="height:${10+Math.abs(Math.sin(i*26)*37)+Math.pow(Math.sin(i*.24),2)*49}%"></i>`).join('');
    showDialog(`<div class="now-expanded">
      <div class="player-art">${img(tr)}</div><div class="player-panel">
      <div class="eyebrow">${icon('audio-lines',19)}${t('En écoute','K ap jwe','Now playing')}</div>
      <h2><a href="/titre/${enc(id)}">${esc(tr.title)}</a></h2><p>${esc(tr.channel)}</p>
      <div class="wavebox"><div class="waves">${waves}</div>${rail()}</div>
      ${controls()}
      <div class="player-actions">${speedBtn()}${favorite(tr)}${downloadButton(tr)}${button('timer',t('Minuterie','Minutri','Sleep timer'),'timer','',timer?'selected':'')}${queueBtn()}${button('share',t('Partager','Pataje','Share'),'share-2',id)}</div>
      </div></div>`,'expanded');
    status();paintWave(tr);
  }
  function showQueue(){
    showDialog(`<h2>${t('File de lecture','Lis lekti','Play queue')}</h2><div class="queue-list">${queue.map(track).filter(Boolean).map(tr=>`<div class="queue-line ${tr.id===id?'selected':''}"><button class="now-item" ${action('play-queue',tr.id)}>${img(tr)}<span><b>${esc(tr.title)}</b><small>${esc(tr.channel)}</small></span></button>${tr.id===id?icon('audio-lines',21):button('dequeue',t('Retirer','Retire','Remove'),'x',tr.id)}</div>`).join('')}</div>`);
  }
  const commands={
    toggle:()=>playing()?audio.pause():play(),jump:v=>step(Number(v)),previous:()=>skip(-1),next:()=>skip(1),
    volume:()=>{if(audio.volume){lastVolume=audio.volume;audio.volume=0}else audio.volume=lastVolume;status()},
    speed:()=>{audio.playbackRate=rates[(rates.indexOf(speed())+1)%rates.length];$$('.speed').forEach(b=>b.textContent=speed()+'×')},
    expand,queue:showQueue,
    'play-queue':v=>{closeDialog();if(id===v)commands.toggle();else {choose(track(v));play()}},
    dequeue:v=>{queue=queue.filter(e=>e!==v);showQueue();status()},
    timer:()=>showDialog(`<h2>${t('Minuterie','Minutri','Sleep timer')}</h2>${[5,15,30,60,0].map(n=>`<button class="menu-row" ${action('set-timer',n)}>${n?n+' min':t('Désactiver','Dezaktive','Turn off')}</button>`).join('')}`),
    'set-timer':v=>{clearTimeout(timer);timer=Number(v)?setTimeout(()=>{audio.pause();timer=null},Number(v)*60000):null;expand();toast(timer?v+' min':t('Minuterie désactivée','Minutri dezaktive','Timer off'))}
  };
  document.addEventListener('input',e=>{
    if(e.target.matches('.seek')){audio.currentTime=e.target.value/1000*duration();syncTime()}
    if(e.target.matches('.level')) {audio.volume=e.target.value;status()}
  });
  audio.addEventListener('loadedmetadata',()=>{if(resume>0&&duration()>resume)audio.currentTime=resume;syncTime()});
  audio.addEventListener('playing',()=>{
    $$('audio.st-preview').forEach(a=>a.pause());
    if(!current())return;
    const lib=library();
    lib.history=[id,...lib.history.filter(x=>x!==id)].slice(0,70);
    update();status()
  });
  audio.addEventListener('pause',()=>{remember(true);status()});
  audio.addEventListener('timeupdate',()=>{
    syncTime();
    if(playing()&&Date.now()-lastSync>15000){lastSync=Date.now();remember(true)}
  });
  audio.addEventListener('ended',()=>{remember(true);skip(1)});
  window.addEventListener('pagehide',()=>remember(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remember(true)});
  if('mediaSession' in navigator)for(const [key,fn] of Object.entries({play,pause:()=>audio.pause(),nexttrack:commands.next,previoustrack:commands.previous,seekbackward:()=>step(-15),seekforward:()=>step(15)})){
    try{navigator.mediaSession.setActionHandler(key,fn)}catch{}
  }
  return {commands,current,change,render,clear,reconcile,playing,loadList,choose,addToQueue,status,position,pause:()=>audio.pause(),sync:()=>remember(true)};
}





