// Full perspective geometry, custom procedural sky/floor shaders and pooled effects.
function World(canvas) {
 const T=THREE,{PI,sin,cos,min,max,abs}=Math;
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 gl.setClearColor(0x080718);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.06,220);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 scene.add(camera);camera.position.set(0,2.35,8);
 let w,h,quality=true,motion=true,mouse=V(),clock=0,flash=0;
 let seed=14066;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const bind=(node,parent=scene,x=0,y=0,z=0)=>{parent.add(node);node.position.set(x,y,z);return node};
 const group=(...a)=>bind(new T.Group(),...a);
 const mesh=(geo,mat,...a)=>bind(new T.Mesh(geo,mat),...a);
 const basic=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
 const bright=(color,opacity=.65)=>basic(color,{blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
 const C=0x40f7ff,M=0xff276b,L=0xb175ff,G=0x49ffbf,W=0xfffffa;
 const lit=(color,emissive=0x140c34)=>new T.MeshPhongMaterial({color,emissive,specular:0xfdfbff,shininess:19,flatShading:true});
 const oct=new T.OctahedronGeometry(1),ico=new T.IcosahedronGeometry(1),box=new T.BoxGeometry(),tet=new T.TetrahedronGeometry();
 const edges=new Map();
 function outline(o,col){
   if(!edges.has(o.geometry))edges.set(o.geometry,new T.EdgesGeometry(o.geometry));
   return bind(new T.LineSegments(edges.get(o.geometry),new T.LineBasicMaterial({color:col})),o)
 }
 const torus=new Map();
 function ring(p,r,t,col,a=Math.PI*2){
   const k=t+':'+a;
   if(!torus.has(k))torus.set(k,new T.TorusGeometry(1,t,5,72,a));
   const o=mesh(torus.get(k),bright(col,.92),p);o.scale.setScalar(r);return o
 }
 const halo=document.createElement('canvas');halo.width=halo.height=128;
 const hc=halo.getContext('2d'),hg=hc.createRadialGradient(64,64,1,64,64,64);
 for(const [d,v] of [[0,1],[.14,.66],[.32,.24],[.57,.073],[1,0]])hg.addColorStop(d,'rgba(255,255,255,'+v+')');
 hc.fillStyle=hg;hc.fillRect(0,0,128,128);
 const flareMap=new T.CanvasTexture(halo);
 function glow(p,col,size,opacity,x=0,y=0,z=0,stretch=1){
   const a=bind(new T.Sprite(new T.SpriteMaterial({color:col,map:flareMap,blending:T.AdditiveBlending,opacity,transparent:true,depthWrite:false})),p,x,y,z);
   a.scale.set(size,size*stretch,1);return a
 }
 const vertexShader='varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}';
 const uniforms={time:{value:0},focus:{value:0},storm:{value:0}};
 function surface(geo,fragmentShader,...args){
   return mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader:'varying vec3 p; uniform float time,focus,storm;\n'+fragmentShader,uniforms}),...args)
 }
 surface(new T.PlaneGeometry(560,260),`
 float hash(vec2 p){return fract(sin(dot(p,vec2(43.77,81.19)))*41716.89);}
 void main(){
   vec2 q=p.xy-vec2(focus,14.);
   float d=length(q);float a=atan(q.y,q.x);
   float y=clamp(p.y/62.,0.,1.);
   vec3 col=mix(vec3(.27,.083,.42),vec3(.027,.018,.11),smoothstep(.03,.92,y));
   col+=vec3(.14,.035,.31)*exp(-abs(q.x*.003+sin(y*5.)*.3+q.y*.04)*2.);
   col+=vec3(.055,.15,.27)*smoothstep(6.,60.,abs(q.x))*(1.-y);
   col+=vec3(.12,.028,.17)*pow(max(0.,sin(a*26.+time*.022)),8.)*(1.-y);
   col+=vec3(.68,.1,.23)*exp(-abs(d-16.)*.068);
   vec2 cell=p.xy*1.44;
   float st=hash(floor(cell));
   if(st>.966)col+=(1.-smoothstep(.01,.16,length(fract(cell)-.5)))*vec3(.72,.88,1.)*(.5+.4*sin(st*99.+time*1.3));
   col+=vec3(.28,.21,.35)*(1.-smoothstep(.03,.17,abs(d-21.)));
   col+=vec3(.32,.12,.24)*(1.-smoothstep(.03,.12,abs(d-22.)));
   float tilt=q.y+.19*q.x;
   if(d<17. && (tilt>2. || fract(tilt*.51)>clamp((3.-tilt)*.026,0.,.6))){
     col=mix(vec3(1.,.08,.52),vec3(1.,.87,.61),smoothstep(-11.,17.,q.y));
     col+=vec3(.03,.33,.2)*smoothstep(16.5,17.,d);
   }
   col+=vec3(.16,.01,.02)*storm;
   gl_FragColor=vec4(col,1.);
 }`,scene,0,0,-113);
 const floor=surface(new T.PlaneGeometry(200,200),`
 float line(float v,float w){return 1.-smoothstep(w,w+fwidth(v),abs(fract(v+.5)-.5));}
 void main(){
   vec2 q=p.xz;
   float dist=length(q-vec2(0.,8.));
   float fade=exp(-.037*dist);
   vec3 col=vec3(.022,.027,.10)+vec3(.08,.022,.125)*(1.-fade);
   float shine=exp(-abs(q.x-focus*dist/121.)*.66);
   float ripple=.68+.22*sin(q.y*13.+sin(q.x*7.))+.1*sin(q.y*44.);
   col+=vec3(.56,.012,.24)*shine*ripple*min(1.,dist*.044);
   float grid=max(line(q.x*.42,.004),line(q.y*.42,.004));
   col+=mix(vec3(.28,.13,.7),vec3(.08,.72,.93),smoothstep(0.,10.,abs(q.x)))*grid*fade*.93;
   float r=length(q-vec2(0.,-5.));
   col+=vec3(.16,.61,1.)*line(r*.125,.002)*fade*.72;
   float laser=abs(abs(q.x)-10.);
   col+=vec3(.12,.55,.9)*exp(-laser*1.65)*fade;
   col+=vec3(.21,.01,.055)*storm;
   gl_FragColor=vec4(col,1.);
 }`,scene,0,0,-30);floor.rotation.x=-PI/2;
 function batch(geo,mat,poses){
   const obj=new T.InstancedMesh(geo,mat,poses.length),tmp=new T.Object3D();
   poses.forEach(([x,y,z,width,height,depth,a=0,b=0,c=0],i)=>{
     tmp.position.set(x,y,z);tmp.scale.set(width,height,depth);tmp.rotation.set(a,b,c);tmp.updateMatrix();obj.setMatrixAt(i,tmp.matrix)
   });scene.add(obj)
 }
 const city=[],windows=[],mountain=[],lamps=[],blue=[],pink=[],sides=[];
 for(let i=0;i<126;i++){
   let x=rand()*198-99,h=2+rand()*max(6,min(32,abs(x)*.56)),z=-55-rand()*30;
   city.push([x,h/2,z,.85+rand()*2.5,h,2.8]);
   if(i%3)windows.push([x,h*.69,z+1.411,.11,h*.48,.04]);
   if(i%4===0)mountain.push([x,0,z-13,7+rand()*15,h*1.44,11,0,rand()*2,.35-rand()*.7]);
 }
 batch(oct,lit(0x160633,0x130928),mountain);batch(box,basic(0x1c123d),city);
 batch(box,basic(0xa25dff),windows);
 for(const dir of [-1,1]){
   for(let i=0;i<28;i++){
     const z=8-i*2.25,hh=.56+rand()*2;
     sides.push([dir*12,.32,z,2,.65,2.15],[dir*15,hh*.5,z,2,hh,2.2]);
     blue.push([dir*10.98,.44,z,.1,.071,2.04]);
     if(i%4===2){
       const a=dir*(-.28),x=dir*13,y=3+rand()*5;
       sides.push([x,y/2,z,1.46,y,1.46,0,0,a]);
       (dir>0?pink:blue).push([x-.59*dir,y/2,z+.743,.12,y*.96,.076,0,0,a]);
       lamps.push([dir*11.1,.81,z,.65,.11,1.88])
     }
   }
 }
 batch(box,lit(0x120f2c,0x050824),sides);batch(box,basic(C),blue);batch(box,basic(M),pink);batch(box,basic(0xf2d3ff),lamps);
 const stars=[];for(let i=0;i<540;i++)stars.push((rand()-.5)*70,rand()*29,-rand()*43-4);
 const points=bind(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xc2caff,size:.052,opacity:.7,transparent:true,depthWrite:false})));
 scene.add(new T.HemisphereLight(0xadcaff,0x3220bb,1.3));
 bind(new T.DirectionalLight(0x45eaff,2.1),scene,-8,8,3);
 bind(new T.DirectionalLight(0xff357c,3.5),scene,6,5,-2);
 const ice=lit(0x281659),iron=lit(0x10112e,0x080a27);
 const color=k=>({node:M,spike:0xffaa2b,heal:G,prism:M,bolt:0xff364a})[k]||C;
 function construct(kind){
   const root=group(),body=group(root),col=color(kind);
   const boss=kind==='prism',spike=kind==='spike',bonus=kind==='heal',shot=kind==='bolt';
   let base=mesh(boss?ico:oct,lit(boss?0x5a1174:0x3a1155),body);
   base.scale.setScalar(boss?.83:spike?.79:.92);
   outline(base,col);
   const core=mesh(oct,basic(col),root,0,0,.86);
   core.scale.setScalar(boss?.31:.37);
   const light=glow(root,col,boss?2.85:3.3,.96,0,0,.92);
   glow(root,col,2.6,.92,0,0,.99,.082);
   const rim=ring(root,boss?1.45:1.13,boss?.012:.021,col,PI*1.72);
   const sub=ring(root,boss?1.29:.92,boss?.01:.032,boss?C:W,PI*1.07);
   const petals=group(root);
   if(boss){
     for(let i=0;i<8;i++){
       const g=group(petals);g.rotation.z=i*PI/4;
       const prism=mesh(oct,i%2?ice:iron,g,0,.88,0);
       prism.scale.set(.28,i%2?.45:.78,.37);prism.rotation.y=.38;
       outline(prism,i%2?L:C);
       const tip=mesh(tet,basic(i%2?M:C),g,0,i%2?1.49:1.91,0);
       tip.scale.setScalar(.145);glow(g,i%2?M:C,.88,.93,0,tip.position.y,.1);
     }
     ring(root,.49,.044,M).position.z=.855;ring(root,.37,.027,W).position.z=.879;
     glow(root,M,5.9,.35,0,0,-.22);glow(root,W,.44,.99,0,0,1.11)
   }else if(bonus){
     for(const angle of [0,PI/2]){
       const arm=mesh(box,basic(W),root,0,0,1.08);arm.scale.set(.22,.91,.08);arm.rotation.z=angle
     }
   }else if(shot){
     base.material.color.setHex(0xf32447);core.material.color.setHex(0xfffffa);
     const trail=mesh(oct,bright(M,.45),root,0,0,-2.72);trail.scale.set(.6,.6,3.52)
   }else{
     for(let i=0;i<(spike?3:4);i++){
       const g=group(petals);g.rotation.z=i*PI*2/(spike?3:4);
       const blade=mesh(oct,ice,g,0,.89,0);blade.scale.set(.23,spike?.8:.46,.21);outline(blade,col)
     }
   }
   return {root,body,rim,sub,petals,core,light,kind}
 }
 function spin(o,t,hit=false){
   o.body.rotation.set(t*.69,t*.84,.24);o.rim.rotation.set(.45+.4*sin(t),-.27,t*.74);
   o.sub.rotation.set(-.8,.38,-t*1.2);o.petals.rotation.set(.17*sin(t),.22*cos(t),t*(o.kind==='prism'?.29:-.65));
   o.core.rotation.set(0,t,0);o.light.material.opacity=motion&&hit?.94:.81+.1*sin(t*3.2);
   o.body.children[0].material.emissive.setHex(motion&&hit?0x792047:0x140c34)
 }
 const hero=construct('prism'),sat=[construct('node'),construct('spike'),construct('node')];
 const motes=new Map(),pools={};
 function gate(){
   const root=group(),lane=mesh(box,bright(M,.49),root,0,.04,-5);lane.scale.set(2,.03,30);
   for(const x of [-1,1])mesh(box,basic(M),root,x,.1,-5).scale.set(.07,.035,30);
   return {root,lane,kind:'gate'}
 }
 const pool=(n,make)=>Array.from({length:n},()=>{const obj=make();obj.visible=false;return {obj,vel:V(),life:0}});
 const debris=pool(80,()=>mesh(tet,basic(C))),bursts=pool(8,()=>ring(scene,1,.027,C));
 const beams=pool(4,()=>{const o=mesh(box,bright(C));mesh(box,basic(W),o).scale.set(.42,.42,.998);return o});
 let ai=0,bi=0,ci=0;
 function pop(e){
   const full=e.type==='break',col=color(e.kind);
   for(let j=0;j<(motion?(full?19:4):2);j++){
     const p=debris[ai++%debris.length];
     p.obj.visible=true;p.obj.position.set(e.x,e.y,e.z);
     p.obj.material.color.setHex(j%3?col:W);p.r=full?.22:.13;p.life=full?.61:.27;
     p.vel.set(rand()-.5,rand()-.35,rand()-.46).multiplyScalar(full?10:6)
   }
   if(full){
     const p=bursts[bi++%bursts.length];p.obj.visible=true;p.obj.position.set(e.x,e.y,e.z);
     p.obj.material.color.setHex(col);p.life=.44
   }
 }
 const ports=[];
 for(const sign of [-1,1]){
   const core=group(camera),body=mesh(oct,iron,core);
   body.scale.set(.63,.6,1.16);outline(body,C);
   const m=ring(core,.77,.045,C,PI*1.65);m.rotation.x=.79;
   const a=ring(core,.96,.026,0xb7abff,PI*1.2);a.rotation.y=.8;
   ports.push({core,m,a,fx:glow(core,C,3,.96,0,.02,.33),sign})
 }
 const direction=V(),mid=V(),unit=V(0,0,1);
 function pulse(target){
   const a=ports[ci%2],p=beams[ci++%beams.length],from=a.core.getWorldPosition(V());
   const to=target?V(target.x,target.y,target.z):mouse.clone().unproject(camera).sub(camera.position).normalize().multiplyScalar(32).add(camera.position);
   direction.subVectors(to,from);const len=direction.length();direction.normalize();
   p.life=.14;p.obj.visible=true;p.obj.position.copy(mid.addVectors(from,to).multiplyScalar(.5));
   p.obj.quaternion.setFromUnitVectors(unit,direction);p.obj.scale.set(motion?.055:.03,motion?.055:.03,len);flash=.12
 }
 function resize(){
   w=innerWidth;h=innerHeight;
   gl.setPixelRatio(min(devicePixelRatio||1,quality?1.6:1,Math.sqrt((quality?2100000:640000)/(w*h))));
   gl.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<.84?66:54;camera.updateProjectionMatrix()
 }
 resize();
 function aim(x,y){mouse.set(x/w*2-1,1-y/h*2,.3)}
 function select(s,assist=false){
   let pick=0,best=Infinity;
   for(const e of s.entities){
     if(!e.active||e.kind==='gate')continue;
     const p=V(e.x,e.y,e.z).project(camera);
     const r=h*.5*e.r/(Math.tan(camera.fov*PI/360)*(8-e.z));
     const d=Math.hypot((p.x-mouse.x)*w*.5,(p.y-mouse.y)*h*.5);
     let k=d/(max(23,r*1.34)+(w/h<.84?11:3));
     if(assist)k=abs(p.x)+abs(p.y)+(e.kind==='bolt'?1:0);
     if((assist||k<=1)&&k<best){pick=e.id;best=k}
   }
   return pick
 }
 function draw(s,mode,dt){
   const menu=mode==='menu',t=clock+=motion?dt:0;
   uniforms.time.value=t;uniforms.focus.value=menu?(w/h<.84?0:26):0;
   uniforms.storm.value=s.round===3?.74:0;
   camera.position.x=menu?0:s.x;camera.rotation.z=!menu&&motion&&s.dash>0?-s.dir*.028:0;camera.updateMatrixWorld();
   const portrait=w/h<.84;
   hero.root.visible=menu;for(const o of sat)o.root.visible=menu;
   if(menu){
     const x=portrait?0:camera.aspect*3.55,y=portrait?2.55:2.62;
     hero.root.position.set(x,y+.17*sin(t*1.2),-7.4);
     hero.root.scale.setScalar(portrait?min(2.22,camera.aspect*4.55):min(3.18,camera.aspect*2.15));
     spin(hero,t);
     sat.forEach((o,i)=>{
       const j=i%2?1:-1;o.root.position.set(x+j*(portrait?3.85:6.95)+.7*sin(t+i),1.6+3.8*i+.55*sin(t*.8+i*2),-13-i*1.2);
       o.root.scale.setScalar(.91);spin(o,t+i)
     })
   }
   points.rotation.y=t*.017;
   for(const [id,o] of motes)if(menu||!s.entities.some(e=>e.id===id&&e.active&&e.kind===o.kind)){
     o.root.visible=false;(pools[o.kind]??=[]).push(o);motes.delete(id)
   }
   if(!menu)for(const e of s.entities){
     if(!e.active)continue;
     if(!motes.has(e.id))motes.set(e.id,pools[e.kind]?.pop()||(e.kind==='gate'?gate():construct(e.kind)));
     const o=motes.get(e.id);o.root.visible=true;o.root.position.set(e.x,e.y,e.z);
     if(e.kind==='gate'){
       o.root.scale.x=e.r;o.lane.scale.y=e.fired?9:.035;o.lane.material.opacity=e.fired?.66:.31+.17*sin(t*17)
     }else{o.root.scale.setScalar(e.r*(motion?min(1,.21+e.age*5):1));spin(o,t+e.phase,e.flash>0)}
   }
   flash=max(0,flash-dt);
   for(const o of ports){
     o.core.visible=!menu;const a=Math.tan(camera.fov*PI/360);
     o.core.position.set(o.sign*a*.72*camera.aspect,-a*(portrait?.55:.76),-1);
     o.core.scale.setScalar(min(.094,a*camera.aspect*.19));
     o.m.rotation.z=t*1.4;o.a.rotation.z=-t*.92;o.fx.material.opacity=.51+flash*4
   }
   for(const b of beams)if(b.life>0){b.life-=dt;b.obj.material.opacity=max(0,b.life*6);b.obj.visible=b.life>0&&!menu}
   for(const p of bursts)if(p.life>0){
     p.life-=dt;p.obj.material.opacity=max(0,p.life*2.2);p.obj.scale.setScalar(.44+(.44-p.life)*6);p.obj.visible=p.life>0&&!menu
   }
   for(const p of debris)if(p.life>0){
     p.life-=dt;p.obj.visible=p.life>0&&!menu;p.obj.position.addScaledVector(p.vel,dt);
     p.vel.y-=dt*7;p.obj.rotation.x+=dt*5;p.obj.rotation.z+=dt*6;p.obj.scale.setScalar(max(0,p.life*2.2*p.r))
   }
   gl.render(scene,camera)
 }
 return {aim,select,pulse,pop,draw,resize,configure(high,move){quality=high;motion=move;resize()}}
}
