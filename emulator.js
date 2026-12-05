(async()=>{'use strict';
const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.58.0');
const db=createClient('https://hsxdyxdazsdmpucyhqly.supabase.co','sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS');
let selectedGame=null;
// Ignore stale asynchronous game-case lookups when a newer selection is made.
let launchRequestId=0;
const $=id=>document.getElementById(id);
const start=$('emu-start'),status=$('emu-status'),file=$('emu-file'),consoleSelect=$('emu-console'),biosFile=$('emu-bios');
let currentUrl=null,currentBiosUrl=null,started=false,loadTimer=null;
let activeFrame=null;
function setStatus(message,error=false){status.textContent=message;status.dataset.error=String(error);}
function clearUrl(url){if(url&&url.startsWith('blob:'))URL.revokeObjectURL(url);}
function idleScreen(){
 const host=$('game'),idle=document.createElement('div');
 idle.className='emu-idle';
 const icon=document.createElement('span');icon.textContent='🕹️';
 const heading=document.createElement('strong');heading.textContent='READY PLAYER ONE';
 const help=document.createElement('small');help.textContent='Select a game to power on the console';
 idle.append(icon,heading,help);host.replaceChildren(idle);
}

const cores={nes:'nes',snes:'snes',gb:'gb',gba:'gba',gbc:'gbc',n64:'n64',segaMD:'segaMD',nds:'nds',psx:'psx'};
const ext={nes:['nes','zip'],snes:['sfc','smc','zip'],gb:['gb','zip'],gba:['gba','zip'],gbc:['gbc','zip'],n64:['n64','z64','v64','zip'],segaMD:['md','gen','bin','zip'],nds:['nds','zip'],psx:['chd','pbp','iso','zip']};
function stopGame(){
 launchRequestId++;
 if(loadTimer){clearTimeout(loadTimer);loadTimer=null}
 if(activeFrame){
  // Explicitly unload the emulator document before dropping the iframe to release mobile memory.
  activeFrame.src='about:blank';
  activeFrame.remove();
  activeFrame=null;
 }
 idleScreen();
 clearUrl(currentUrl);clearUrl(currentBiosUrl);
 currentUrl=null;currentBiosUrl=null;started=false;start.textContent='▶ Start Game';start.disabled=false;
 file.disabled=false;consoleSelect.disabled=false;if(biosFile)biosFile.disabled=false;
 document.querySelectorAll('.emu-case[data-game-id]').forEach(el=>el.disabled=false);
 $('emu-screen').classList.remove('nds-active');const help=$('emu-nds-help');if(help)help.hidden=true;
 setStatus('Game stopped. Select another game or press Start Game.');
}
function launchGame(){
 if(started){stopGame();return}
 const rom=selectedGame?null:file.files?.[0],core=consoleSelect.value;
 if(!rom&&!selectedGame){status.textContent='Choose a game case or local file first.';return}
 const suffix=(rom?.name||selectedGame?.storage_path||'').split('?')[0].split('.').pop().toLowerCase();
 if(selectedGame&&!selectedGame.storage_path){setStatus('This game case has no playable file attached. Contact the site owner.',true);return}
 if(selectedGame&&selectedGame.console!==core){setStatus('The selected case uses a different console. Select the matching console.',true);return}
 if(!ext[core]?.includes(suffix)){setStatus('This file type does not match the selected console.',true);return}
 if(rom&&rom.size>(core==='psx'?1024:128)*1024*1024){setStatus('Game file is too large for this console. Try a smaller file or a desktop browser.',true);return}
 const bios=biosFile?.files?.[0];
 if(bios&&bios.size>16*1024*1024){setStatus('BIOS file cannot exceed 16 MB.',true);return}
 if(bios&&!['bin','rom','zip','bios'].includes(bios.name.split('.').pop().toLowerCase())){
   setStatus('Choose a .bin, .rom, .zip or .bios file for the optional BIOS.',true);return
 }
 started=true;start.textContent='■ Stop Game';file.disabled=true;consoleSelect.disabled=true;
 if(biosFile)biosFile.disabled=true;
 currentUrl=selectedGame?db.storage.from('emulator-games').getPublicUrl(selectedGame.storage_path).data.publicUrl:URL.createObjectURL(rom);
 currentBiosUrl=bios?URL.createObjectURL(bios):null;
 const frame=document.createElement('iframe');activeFrame=frame;frame.title='CTooniverse game player';frame.allow='fullscreen; autoplay; gamepad';frame.setAttribute('allowfullscreen','');frame.style.cssText='width:100%;height:100%;min-height:0;border:0;display:block';frame.tabIndex=0;frame.setAttribute('aria-label','Game player — click or tap to activate controls');
 // Keyboard input belongs to the embedded emulator, not the outer page.
 frame.addEventListener('load',()=>{if(activeFrame===frame){frame.focus({preventScroll:true});}});
 frame.addEventListener('pointerdown',()=>{if(activeFrame===frame)frame.focus({preventScroll:true});});
 // Isolate each EmulatorJS instance so switching never reuses its global state.
 // Let EmulatorJS choose the best renderer supported by the device. Forcing legacy
 // WebGL 1 on every phone can reduce performance on modern mobile GPUs.
 const isMobileDevice=!!(window.matchMedia?.('(pointer: coarse)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
 const isolated=window.crossOriginIsolated===true&&typeof SharedArrayBuffer!=='undefined';
 const memory=!!(navigator.deviceMemory&&navigator.deviceMemory<=4);
 const config={EJS_player:'#game',EJS_core:cores[core],EJS_browserMode:isMobileDevice?'mobile':'desktop',EJS_gameUrl:currentUrl,EJS_gameName:(selectedGame?.title||rom?.name||'game').replace(/\.[^.]+$/,''),EJS_biosUrl:currentBiosUrl||undefined,EJS_pathtodata:'https://cdn.emulatorjs.org/stable/data/',EJS_startOnLoaded:true,EJS_threads:core==='gba'&&isolated,EJS_cacheConfig:{enabled:true,cacheMaxSizeMB:isMobileDevice?(memory?96:192):512,cacheMaxAgeMins:7200},EJS_VirtualGamepadSettings:{enabled:true,opacity:0.75},EJS_color:'#8057e7',EJS_Buttons:{playPause:true,restart:true,mute:true,settings:true,fullscreen:true,saveState:true,loadState:true},EJS_startButtonName:'Play'};
 const serialized=JSON.stringify(config).replace(/</g,'\\u003c');
 frame.srcdoc='<!doctype html><html style="width:100%;height:100%;overflow:hidden"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body style="margin:0;padding:0;width:100%;height:100%;background:#030712;overflow:hidden"><div id="game" style="position:relative;height:100%;width:100%;overflow:hidden;touch-action:auto"></div><script>Object.assign(window,'+serialized+');<\/script><script src="https://cdn.emulatorjs.org/stable/data/loader.js"><\/script></body></html>';
 $('game').replaceChildren(frame);
 frame.addEventListener('error',()=>{if(started&&activeFrame===frame)setStatus('The emulator frame failed to load. Try again or choose another game.',true)});
 $('emu-screen').classList.toggle('nds-active',core==='nds');const help=$('emu-nds-help');if(help)help.hidden=core!=='nds';
 setStatus(core==='nds'?'Loading Nintendo DS… Touch the bottom screen to use the stylus. Tap inside the player to enable audio.':core==='gba'?(isolated?'Loading GBA with Android-compatible threaded emulation…':'Loading GBA in single-thread mode (browser isolation is unavailable)…'):'Loading '+(selectedGame?.title||rom?.name||'game')+'… Use Stop Game to switch games.');
 loadTimer=setTimeout(()=>{
  if(started)setStatus('Still loading. Larger Nintendo DS, Nintendo 64 and PlayStation games can take time or require more memory. If the player stays blank, try a different file/core or a desktop browser.');
 },24000);
}
start.addEventListener('click',launchGame);
$('emu-fullscreen').addEventListener('click',async()=>{try{if(!document.fullscreenElement)await $('emu-screen').requestFullscreen();else await document.exitFullscreen()}catch{status.textContent='Fullscreen is unavailable in this browser.'}});
window.addEventListener('pagehide',()=>{clearUrl(currentUrl);clearUrl(currentBiosUrl);});

file.addEventListener('change',()=>{
 launchRequestId++;
 if(started)stopGame();
 selectedGame=null;
 document.querySelectorAll('.emu-case').forEach(el=>el.classList.remove('selected'));
 if(file.files?.[0])setStatus(file.files[0].name+' selected. Press Start Game when ready.');
});
consoleSelect.addEventListener('change',()=>{
 launchRequestId++;
 if(started)stopGame();
 selectedGame=null;
 document.querySelectorAll('.emu-case').forEach(el=>el.classList.remove('selected'));
 setStatus('Console changed. Select a compatible local game file or a case from this system.');
});
async function loadCases(){
 const host=$('emu-library');if(!host)return;
 host.textContent='Loading game cases…';
 let data,error;
 try{({data,error}=await db.from('emulator_games').select('id,title,console,storage_path,cover_path').eq('published',true).order('title',{ascending:true}));}
 catch(err){host.textContent='Could not connect to the game library: '+(err?.message||'Network error');return}
 if(error){host.textContent='Could not load game library: '+error.message;return}
 host.replaceChildren();
 if(!data?.length){
  const consoles=[['Game Boy','gb'],['Game Boy Advance','gba'],['Game Boy Color','gbc'],['Nintendo 64','n64'],['Nintendo DS','nds'],['PlayStation 1','psx'],['Nintendo Entertainment System','nes'],['Sega Genesis / Mega Drive','segaMD'],['Super Nintendo','snes']];
  const grid=document.createElement('div');grid.className='emu-case-grid';
  for(const [name,code] of consoles){
    const item=document.createElement('div');item.className='emu-case emu-case-placeholder emu-system-'+code;
    const cover=document.createElement('span');cover.className='emu-case-cover';
    const spine=document.createElement('span');spine.className='emu-case-spine';spine.textContent=code==='gba'?'':code.toUpperCase();
    const art=document.createElement('span');art.className='emu-case-art';art.textContent='🎮';
    const title=document.createElement('span');title.className='emu-case-cover-title';title.textContent=name;
    const caption=document.createElement('span');caption.className='emu-case-name';caption.textContent='COMING SOON';
    cover.append(spine,art,title);item.append(cover,caption);grid.append(item);
  }
  host.append(grid);return
 }
 const consoleNames={gb:'Game Boy',gba:'Game Boy Advance',gbc:'Game Boy Color',n64:'Nintendo 64',nds:'Nintendo DS',nes:'Nintendo Entertainment System',psx:'PlayStation 1',segaMD:'Sega Genesis / Mega Drive',snes:'Super Nintendo'};
 const sections=new Map(),grids=new Map();
 for(const [code,name] of Object.entries(consoleNames)){
  if(!data.some(game=>game.console===code))continue;
  const section=document.createElement('section');section.className='emu-console-section';section.dataset.console=code;
  const heading=document.createElement('h3');heading.textContent=name;heading.style.cssText='margin:1.5rem 0 .75rem;color:#a9eaff';
  const grid=document.createElement('div');grid.className='emu-case-grid';section.append(heading,grid);host.append(section);sections.set(code,grid);grids.set(code,document.createDocumentFragment());
 }
 // Defer off-screen cover requests; mobile browsers only fetch artwork near the viewport.
 const coverObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries){if(!entry.isIntersecting)continue;const img=entry.target,src=img.dataset.src;
   if(src){img.src=src;delete img.dataset.src;}coverObserver.unobserve(img);
  }
 },{rootMargin:'450px 0px'}):null;
 for(const game of data){
  const grid=sections.get(game.console);if(!grid)continue;
  const wrapper=document.createElement('div');wrapper.className='emu-case-wrap emu-system-'+game.console;
  const caseEl=document.createElement('button');caseEl.type='button';caseEl.dataset.gameId=game.id;caseEl.className='emu-case emu-system-'+game.console;caseEl.disabled=false;
  const cover=document.createElement('span');cover.className='emu-case-cover';
  const spine=document.createElement('span');spine.className='emu-case-spine';spine.textContent=game.console==='gba'?'':game.console.toUpperCase();
  const art=document.createElement('span');art.className='emu-case-art';art.textContent='🎮';
  const image=document.createElement('img');image.className='emu-case-image';image.alt=game.title+' cover art';image.loading='lazy';image.decoding='async';image.fetchPriority='low';image.width=182;image.height=282;
  const slug=game.title.toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const imageUrl=game.cover_path?db.storage.from('emulator-covers').getPublicUrl(game.cover_path).data.publicUrl:'images/emulator-covers/'+slug+'.png';
  image.addEventListener('load',()=>{cover.classList.add('has-cover-art');art.hidden=true;image.hidden=false;});
  image.addEventListener('error',()=>{image.hidden=true;cover.classList.remove('has-cover-art');art.hidden=false});
  image.dataset.src=imageUrl;
  if(coverObserver)coverObserver.observe(image);else image.src=imageUrl;
  cover.append(image);
  const coverTitle=document.createElement('span');coverTitle.className='emu-case-cover-title';coverTitle.textContent=game.title;
  const title=document.createElement('span');title.className='emu-case-name';title.textContent=game.title;
  cover.append(spine,art,coverTitle);caseEl.append(cover,title);
  caseEl.addEventListener('click',()=>{
   launchRequestId++;
   if(started)stopGame();selectedGame=game;file.value='';consoleSelect.value=game.console;
   host.querySelectorAll('.emu-case').forEach(el=>el.classList.remove('selected'));caseEl.classList.add('selected');
   status.textContent=game.title+' selected. Press Start Game when ready.';
   $('emu-screen').scrollIntoView({behavior:'auto',block:'start'});
  });
  const play=document.createElement('button');
  play.className='emu-case-play';play.type='button';
  play.textContent='▶ Play';play.setAttribute('aria-label','Play '+game.title);
  play.addEventListener('click',()=>{
    window.ctoonPlayGameCase(game.id).catch(error=>setStatus('Unable to launch game: '+error.message,true));
  });
  wrapper.append(caseEl,play);grids.get(game.console).append(wrapper);
 }
 // One DOM insertion per console shelf avoids repeated layout/recalculation during startup.
 for(const [code,fragment] of grids){const grid=sections.get(code);if(grid)grid.append(fragment)}
}
window.ctoonPlayGameCase=async gameId=>{
 if(started)stopGame();
 const requestId=++launchRequestId;
 const {data:game,error}=await db.from('emulator_games').select('id,title,console,storage_path').eq('id',gameId).eq('published',true).single();
 if(requestId!==launchRequestId)return false;
 if(error||!game){setStatus('Unable to load this published game.',true);return false}
 if(!game.storage_path||!cores[game.console]){setStatus('This game case has no supported playable file attached.',true);return false}
 selectedGame=game;file.value='';consoleSelect.value=game.console;
 document.querySelectorAll('.emu-case').forEach(el=>el.classList.toggle('selected',el.dataset.gameId===String(game.id)));
 $('emu-screen').scrollIntoView({behavior:'auto',block:'start'});
 start.click();
 return true;
};
window.ctoonReloadGameCases=loadCases;
await loadCases();
})();