(()=>{
 const $=id=>document.getElementById(id),show=(id,v)=>$(id).hidden=!v;
 const set=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value};
 const touch=matchMedia('(pointer:coarse)').matches,pad=x=>String(x).padStart(6,'0');
 const prefs={best:0,quality:true,reduce:matchMedia('(prefers-reduced-motion:reduce)').matches};
 try{Object.assign(prefs,JSON.parse(localStorage.getItem('neon-pulse-v1')||'{}'))}catch{}
 function save(){try{localStorage.setItem('neon-pulse-v1',JSON.stringify(prefs))}catch{}}
 let world;
 try{world=new World($('space'))}catch(e){show('error',true);console.error(e);return}
 let s,mode='menu',panel='',pointer=-1,keyboard=new Set(),last=0,delay=0,signal=0,notice=0,damage=0;
 let ac,sound=false;
 const names=['棱晶回廊','折射风暴','永夜核心'];
 function tone(hz,d=.12,vol=.05,to=hz){
   if(!sound||!ac)return;
   const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
   o.type='sine';o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(to,t+d);
   g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
   o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d)
 }
 $('audio').onclick=()=>{
   try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume();sound=!sound}catch{return}
   $('soundPath').setAttribute('d',sound?'M17 9q3 3 0 6m3-9q5 6 0 12':'m17 9 5 6m0-6-5 6');
   $('audio').setAttribute('aria-label',sound?'静音':'开启音效');tone(735,.19)
 };
 function configure(){
   $('quality').checked=prefs.quality;$('reduce').checked=prefs.reduce;
   world.configure(prefs.quality,!prefs.reduce)
 }
 for(const key of ['quality','reduce'])$(key).onchange=()=>{prefs[key]=$(key).checked;configure();save()};
 configure();
 if(touch){
   set('hints','按住并滑动瞄准发射');
   set('aimHint','按住发光棱晶连续发射，滑动手指切换目标。');
   set('moveHint','按住下方箭头左右移动。点「闪避」快速位移，短暂无敌。')
 }
 function resetInput(){keyboard.clear();pointer=-1;last=0}
 function change(state){
   mode=state;document.body.dataset.mode=mode;resetInput();
   const home=mode==='menu';
   show('menu',home);show('game',!home);show('wordmark',home);show('pause',!home);
   show('options',home);show('overlay',false);panel='';set('best',pad(prefs.best));
   $('damage').style.opacity=0
 }
 function menu(){s=Arena.reset(innerWidth/innerHeight);change('menu')}
 function moveAim(x,y){
   world.aim(x,y);$('reticle').style.left=x+'px';$('reticle').style.top=y+'px'
 }
 function play(){
   s=Arena.reset(innerWidth/innerHeight);change('play');delay=signal=notice=damage=0;
   set('notice','');set('warn','');set('signal','');moveAim(innerWidth*.5,innerHeight*.5);events();hud()
 }
 function dialog(kind){
   panel=kind;resetInput();
   const result=kind==='result',paused=kind==='paused';
   show('overlay',true);show('home',result||paused);show('prefs',kind==='prefs');
   show('guide',kind==='guide');show('stats',result);
   set('tag',({guide:'CONTROLS',prefs:'OPTIONS',paused:'PAUSED',result:s.won?'ALL CLEAR':'SIGNAL LOST'})[kind]);
   set('heading',({guide:'操作指南',prefs:'画面设置',paused:'游戏暂停',result:s.won?'核心已净化':'护盾耗尽'})[kind]);
   set('ok',result?'再来一局':paused?'继续游戏':kind==='guide'?'开始游戏':'完成');
   if(kind==='guide')show('home',true);
   if(result){
     set('total',pad(s.score));
     set('recap','击碎 '+s.kills+' 个棱晶 · 最高 '+s.maxChain+' 连击 · '+s.time.toFixed(1)+' 秒');
     prefs.best=Math.max(s.score,prefs.best);save()
   }
   $('ok').focus({preventScroll:true})
 }
 function close(){show('overlay',false);panel='';resetInput()}
 $('start').onclick=play;$('help').onclick=()=>dialog('guide');$('pause').onclick=()=>dialog('paused');
 $('options').onclick=()=>dialog('prefs');$('home').onclick=menu;
 $('ok').onclick=()=>panel==='result'||panel==='guide'?play():close();
 function axis(){
   const has=(...keys)=>Number(keys.some(k=>keyboard.has(k)));
   return has('ArrowRight','KeyD','right')-has('ArrowLeft','KeyA','left')
 }
 function dash(){if(mode==='play'&&!panel)Arena.dash(s,axis())}
 $('blink').onpointerdown=dash;
 for(const side of ['left','right']){
   const el=$(side);
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keyboard.add(side)};
   el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>keyboard.delete(side)
 }
 // Screen-space input keeps the pointer visible when pausing; no pointer lock is requested.
 const padEl=$('game');
 padEl.onpointerdown=e=>{
   if(panel||e.target!==padEl||pointer!==-1||e.button!==0)return;
   e.preventDefault();padEl.setPointerCapture(e.pointerId);pointer=e.pointerId;
   moveAim(e.clientX,e.clientY);
   // A short tap must register even if it ends before the next animation frame.
   Arena.fire(s,world.select(s))
 };
 padEl.onpointermove=e=>{
   if(!panel&&(e.pointerId===pointer||e.pointerType==='mouse'))moveAim(e.clientX,e.clientY)
 };
 padEl.onpointerup=padEl.onpointercancel=padEl.onlostpointercapture=e=>{if(pointer===e.pointerId)pointer=-1};
 window.addEventListener('keydown',e=>{
   if(e.code==='Escape'&&!e.repeat){
     if(panel&&panel!=='result')close();else if(!panel&&mode==='play'&&!s.over)dialog('paused');
     return
   }
   if(panel||mode!=='play')return;
   if(['Space','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
   if(!e.repeat&&e.code.startsWith('Shift'))dash();keyboard.add(e.code)
 });
 window.addEventListener('keyup',e=>keyboard.delete(e.code));
 function onBlur(){
   if(mode==='play'&&!panel&&!s.over)dialog('paused');else resetInput()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)onBlur();else last=0});
 window.addEventListener('blur',onBlur);
 window.addEventListener('resize',()=>{world.resize();Arena.fit(s,innerWidth/innerHeight)});
 $('space').addEventListener('webglcontextlost',e=>{e.preventDefault();onBlur();show('error',true)});
 function label(text){notice=1.2;set('notice',text)}
 function events(){
   for(const e of s.events){
     switch(e.type){
       case 'round':signal=1.45;set('signal','0'+s.round+' / '+names[s.round-1]);tone(330,.33,.08,860);break;
       case 'clear':signal=1.8;set('signal','区域清空');tone(524,.42,.1,1048);break;
       case 'miss':world.pulse();tone(420,.1,.03,140);break;
       case 'hit':world.pulse(e);world.pop(e);tone(680,.11,.044,320);break;
       case 'break':world.pop(e);tone(910+55*s.chain,.16,.07,1650);break;
       case 'heal':world.pop(e);tone(523,.31,.056,1050);label('护盾恢复');break;
       case 'hurt':damage=.32;tone(174,.37,.105,56);break;
       case 'dash':tone(180,.27,.09,648);break;
       case 'warn':tone(285,.63,.08,160);break;
       case 'loss':tone(308,.88,.1,70);break;
       case 'win':tone(392,1,.11,1570);break;
     }
   }
   s.events.length=0
 }
 function hud(){
   const boss=s.entities.find(e=>e.kind==='prism'),gate=s.entities.find(e=>e.kind==='gate'&&!e.fired);
   const incoming=s.entities.some(e=>e.kind==='bolt'&&e.duration-e.age<.91&&Math.abs(e.target-s.x)<Math.min(.92,s.bound*.48));
   const n=s.round;
   set('wave',n===3?'核心 · '+(boss?Math.ceil(100*boss.hp/boss.life):s.won?0:100)+'%':'第 '+n+' / 3 波　'+s.cleared+' / '+Arena.waves[n-1]);
   $('progress').style.width=100*(n===3?(boss?boss.hp/boss.life:s.won?0:1):s.cleared/Arena.waves[n-1])+'%';
   set('score',pad(s.score));set('combo',s.chain>1?'× '+s.chain+' 连击':'');
   set('hp',s.health);set('ready',s.cool>0?s.cool.toFixed(1)+'s':'就绪');
   $('energy').style.width=s.health+'%';$('charge').style.width=(1-s.cool/2.6)*100+'%';
   $('energy').style.background=s.health>30?'var(--cyan)':'var(--pink)';
   $('blink').style.opacity=s.cool>0?.55:1;
   $('reticle').classList.toggle('lock',!!world.select(s));
   set('warn',gate&&Math.abs(s.x-gate.x)<gate.r?'光带预警 · 快闪避！':incoming?'光球接近 · 拦截或闪避':'');
   if(signal<=0)set('signal','');if(notice<=0)set('notice','');
   $('damage').style.opacity=prefs.reduce?0:Math.max(0,damage*2.4)
 }
 function frame(now){
   const dt=last?Math.min(.25,(now-last)/1000):0;last=now;
   if(!document.hidden){
     if(mode==='play'&&!panel){
       signal-=dt;notice-=dt;damage-=dt;
       let remaining=dt;
       while(remaining>0&&!s.over){
         const step=Math.min(remaining,1/60);remaining-=step;
         Arena.tick(s,step,axis());
         if((pointer!==-1||keyboard.has('Space'))&&s.shot<=0)Arena.fire(s,world.select(s,keyboard.has('Space')))
       }
       events();hud();
       if(s.over&&(delay+=dt)>.68)dialog('result')
     }
     if(!panel)world.draw(s,mode,dt)
   }
   requestAnimationFrame(frame)
 }
 menu();requestAnimationFrame(frame)
})();
