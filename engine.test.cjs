const assert=require('node:assert/strict');
const A=require('./engine.js');
const dt=1/60;
{
 const s=A.reset(1.5,40);
 for(let i=0;i<50;i++)A.tick(s,dt);
 const e=s.entities[0];
 assert.ok(e);
 assert.equal(A.fire(s,e.id),true);
 assert.equal(e.hp,1);
 assert.equal(A.fire(s,e.id),false);
 for(let j=0;j<8;j++)A.tick(s,dt);
 A.fire(s,e.id);
 assert.deepEqual([s.kills,s.chain,s.score],[1,1,105]);
 assert.ok(A.dash(s,1));assert.ok(!A.dash(s,1));
 for(let i=0;i<230;i++)A.tick(s,dt,1);
 assert.equal(s.chain,0);assert.equal(s.x,s.bound);assert.ok(A.dash(s,1));assert.equal(s.dir,-1);
 A.fit(s,.46);assert.ok(s.x<=s.bound);
}
{
 const s=A.reset(.46,8);
 s.health=89;s.entities.push({kind:'heal',id:70,active:true,hp:1});
 A.fire(s,70);assert.equal(s.health,100);
 for(let j=0;j<8;j++)A.tick(s,dt);
 assert.ok(!s.entities.some(e=>e.id===70));
}
{
 const s=A.reset(1.6,2);
 for(let i=0;i<5400&&!s.over;i++)A.tick(s,dt);
 assert.ok(!s.won&&s.over);assert.equal(s.health,0);
 assert.equal(A.fire(s,1),false);
}
{
 const s=A.reset(1.6,3);
 s.round=3;
 for(let i=0;i<286;i++)A.tick(s,dt);
 assert.ok(s.events.some(e=>e.type==='warn'));
 const before=s.health;
 for(let i=0;i<80;i++)A.tick(s,dt);
 assert.ok(s.events.some(e=>e.type==='gate'));assert.equal(s.health,before-22);
}
let fastest=Infinity,slowest=0;
for(let seed=1;seed<=100;seed++){
 const s=A.reset(seed%2?.46:1.6,seed);
 for(let i=0;i<6000&&!s.over;i++){
   A.tick(s,dt);
   const target=s.entities.find(e=>e.active&&e.kind!=='gate');
   if(target)A.fire(s,target.id);
   if(s.entities.some(e=>e.kind==='gate'&&e.age>1.05&&!e.fired))A.dash(s,1);
 }
 assert.ok(s.over&&s.won);assert.equal(s.kills,21);
 assert.equal(s.events.filter(e=>e.type==='win').length,1);
 assert.equal(s.events.filter(e=>e.type==='round').length,3);
 const score=s.score;A.fire(s,1);A.tick(s,dt);
 assert.equal(score,s.score);assert.ok(s.score>3000);
 fastest=Math.min(fastest,s.time);slowest=Math.max(slowest,s.time)
}
console.log('PASS: pulse cooldown, chain, movement bounds, dash, resize, pickup, loss, sweep warning/damage and 100 complete 3-wave simulations.',{fastest,slowest});
