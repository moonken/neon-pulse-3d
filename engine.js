const Arena=(()=>{
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),waves=[8,12,1];
 function fit(s,aspect){
  s.aspect=aspect;s.half=clamp(aspect*5.25,2.1,7.3);s.bound=clamp(aspect*3.1,1.3,4.4);s.x=clamp(s.x,-s.bound,s.bound)
 }
 function event(s,type,o=s){s.events.push({type,x:o.x,y:o.y,z:o.z,kind:o.kind})}
 function round(s){
  s.round++;s.spawned=s.cleared=s.clock=s.delay=0;s.next=.35;s.inv=1.5;event(s,'round')
 }
 function reset(aspect,seed=Date.now()){
  const s={rng:()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),id:0,time:0,round:0,kills:0,
   health:100,score:0,chain:0,maxChain:0,chainTime:0,cool:0,shot:0,dash:0,x:0,dir:1,entities:[],events:[],over:false,won:false};
  fit(s,aspect);round(s);return s
 }
 function add(s,kind,x,y,z,extra){
  s.entities.push({id:++s.id,kind,x,y,z,age:0,phase:s.rng()*6.28,r:1,hp:1,active:true,...extra})
 }
 function spawn(s){
  const boss=s.round===3,spike=s.round===2&&s.spawned%3!==0,hp=boss?110:spike?3:2;
  const lane=(s.spawned%2?1:-1)*(.27+.48*s.rng()),y=boss?3.35:1.35+3.8*s.rng();
  add(s,boss?'prism':spike?'spike':'node',s.half*lane,y,boss?-12:-13-s.rng()*5,{hp,life:hp,r:boss?2.72:spike?.85:1.03,
   tx:lane,base:y,attack:boss?2.3:1.75+s.rng()*1.7,sweep:4.2,flash:0});
  s.spawned++;s.next=s.clock+(s.round===1?1.48:1.23)
 }
 function bolt(s,e,offset=0){
  const aim=clamp(s.x+offset,-s.bound,s.bound);
  add(s,'bolt',e.x,e.y,e.z,{fromX:e.x,fromY:e.y,fromZ:e.z,target:aim,duration:s.round===1?2.55:s.round===2?2.23:1.94,r:.44});
  event(s,'send',e)
 }
 function dash(s,dir){
  if(s.cool>0||s.over)return false;
  let sign=Math.sign(dir)||s.dir;
  if(Math.sign(s.x)===sign&&Math.abs(s.x)>s.bound*.72)sign*=-1;
  s.dir=sign;s.dash=.16;s.cool=2.6;s.inv=Math.max(s.inv,.54);event(s,'dash');return true
 }
 function hurt(s,e,n){
  if(s.inv>0||s.over)return;
  s.health=Math.max(0,s.health-n);s.chain=0;s.inv=.6;event(s,'hurt',e);
  if(!s.health){s.over=true;event(s,'loss')}
 }
 function fire(s,id){
  if(s.over||s.shot>0||s.delay>0)return false;
  s.shot=.112;
  const e=s.entities.find(o=>o.active&&o.id===id&&o.kind!=='gate');
  if(!e){event(s,'miss');return true}
  event(s,'hit',e);e.flash=.095;
  if(--e.hp>0){s.score+=5;return true}
  e.active=false;
  if(e.kind==='heal'){
   s.health=Math.min(100,s.health+25);s.score+=100;event(s,'heal',e);return true
  }
  if(e.kind==='bolt'){s.score+=20;event(s,'break',e);return true}
  s.chain=Math.min(s.chain+1,9);s.maxChain=Math.max(s.chain,s.maxChain);
  s.chainTime=3.5;s.score+=100*s.chain+(e.kind==='prism'?1800:0);s.kills++;s.cleared++;
  event(s,'break',e);
  if(s.cleared===waves[s.round-1]){
   s.entities.length=0;
   if(s.round===3){s.over=s.won=true;s.score+=s.health*10;event(s,'win')}
   else{s.delay=1.9;s.health=Math.min(100,s.health+18);event(s,'clear')}
  }else if(s.kills%4===0)add(s,'heal',e.x,2,e.z,{r:.79});
  return true
 }
 function tick(s,dt,axis=0){
  if(s.over)return;
  s.time+=dt;s.clock+=dt;
  for(const k of ['shot','inv','cool','chainTime'])s[k]=Math.max(0,s[k]-dt);
  if(!s.chainTime)s.chain=0;
  if(s.dash>0){s.x+=s.dir*Math.min(dt,s.dash)*s.bound*5.5;s.dash-=dt}
  else if(axis){s.dir=Math.sign(axis);s.x+=axis*dt*s.bound*1.95}
  s.x=clamp(s.x,-s.bound,s.bound);
  if(s.delay>0){s.delay-=dt;if(s.delay<=0)round(s);return}
  if(s.spawned<waves[s.round-1]&&s.clock>=s.next)spawn(s);
  for(const e of s.entities){
   if(!e.active||s.over)continue;
   e.age+=dt;
   if(e.kind==='bolt'){
    const a=Math.min(1,e.age/e.duration);
    e.x=e.fromX*(1-a)+e.target*a;e.y=e.fromY*(1-a)+2.35*a;e.z=e.fromZ*(1-a)+7.1*a;
    if(a>=1){e.active=false;if(Math.abs(s.x-e.target)<Math.min(.92,s.bound*.48))hurt(s,e,13)}
   }else if(e.kind==='gate'){
    if(e.age>=1.48&&!e.fired){e.fired=true;if(Math.abs(s.x-e.x)<e.r)hurt(s,e,22);event(s,'gate',e)}
    if(e.age>1.86)e.active=false
   }else if(e.kind==='heal'){
    e.y=2.4+Math.sin(e.age*2)*.39;e.z+=dt*.85;
    e.x=clamp(e.x,-s.half,s.half);if(e.age>6)e.active=false
   }else{
    e.flash=Math.max(0,e.flash-dt);
    const boss=e.kind==='prism',spike=e.kind==='spike',u=e.age;
    e.z=boss?-10+Math.sin(u)*1.4:Math.max(s.aspect<.8?-8.7:-4.2,e.z+dt*(spike?1.97:1.36));
    e.x=boss?s.half*.61*Math.sin(u*.85):s.half*(e.tx*.83+Math.sin(u*(spike?2.2:1.27)+e.phase)*(spike?.32:.21));
    e.y=e.base+Math.sin(u*1.6+e.phase)*(boss?.56:.61);e.attack-=dt;
    if(e.attack<=0){
     bolt(s,e);if(boss&&e.hp<72)bolt(s,e,(s.x>0?-1:1)*s.bound*.77);
     e.attack=boss?(e.hp<40?1.4:2.05):spike?3.45:4.35
    }
    if(boss&&(e.sweep-=dt)<=0){
     add(s,'gate',s.x,0,0,{r:s.bound*.49});event(s,'warn',e);e.sweep=e.hp<55?3.45:4.8
    }
   }
  }
  s.entities=s.entities.filter(e=>e.active)
 }
 return {reset,fit,tick,dash,fire,waves,clamp}
})();
if(typeof module!=='undefined')module.exports=Arena;
