/* STARNET — orbit/life.js : the side view's crew in motion: walking, lifts, doors, sitting down, resting, petting the dog.
   This is body language, never a report. The one thing that comes from the station is `truth` (set by orbit.js):
     work    a live run of this agent is proven right now          -> goes to its desk and works there
     ask     the agent waits for the Commander's yes or answer     -> stays put and raises a hand
     team    its live run only waits for the workers it sent out   -> sits at its desk
     queue   admitted by nobody yet: it waits for a free place     -> sits at its desk
     idle    nothing is running                                    -> free time: it may sit, stroll, rest or play
   An idle agent never looks as if it works: the desk screen is lit and the typing pose is used only for work. */
'use strict';
const OrbitLife = (() => {
const {cl}=typeof OrbitPix!=='undefined'?OrbitPix:require('./pix.js');
const B=typeof OrbitBodies!=='undefined'?OrbitBodies:require('./bodies.js');
const S=typeof OrbitStation!=='undefined'?OrbitStation:require('./station.js');
const {lookOf}=typeof OrbitCast!=='undefined'?OrbitCast:require('./cast.js');
const {strideOf,speedOf,mod,shift,build,reach}=B,{LX,ground,LIFTS}=S;
let roll=Math.random;const pick=a=>a[Math.floor(roll()*a.length)];
const crew=[],byId=new Map;let now=0,seen=()=>false;
const TRIPS=8;                     // how many may be on their way to another deck for fun: the lifts stay free for work
const atDesk=a=>a.seat===a.home&&!!a.home;
const works=a=>a.truth==='work',busy=a=>works(a)&&atDesk(a);
const still=b=>!b.goal&&!b.lift;

/* room to stand: nobody is there or on the way there */
const clear=(s,a)=>!s.by&&!crew.some(b=>b!==a&&!b.lift&&(b.goal?b.goal.f===s.f&&Math.abs(b.goal.x-s.x)<30:b.f===s.f&&!b.seat&&Math.abs(b.x-s.x)<30));
/* ---------- who is aboard ---------- */
function free(a){if(a.spot){a.spot.by=null;a.spot=null}}
function place(a,s){free(a);Object.assign(a,{x:s.x,f:s.f,seat:null,goal:null,lift:null,z:s.p==='sit'?.25:.2,dir:s.d,pose:a.pal&&s.p!=='lie'?pick(['sit','idle']):s.p,spot:s,v:0});s.by=a}
function sitDown(a){free(a);Object.assign(a,{x:a.home.x,f:a.home.f,seat:a.home,goal:null,lift:null,z:.2,dir:a.home.dir,pose:'perch',v:0,el:null,chat:null,look:null,pets:null})}
/* list: [{id,name,color}] everyone on the roster. Someone who left the station leaves the picture */
function sync(list){
  const have=new Set(list.map(a=>a.id));
  for(const a of[...crew])if(!have.has(a.id)){free(a);if(a.home)a.home.taken=null;for(const L of lifts)L.in=L.in.filter(b=>b!==a);crew.splice(crew.indexOf(a),1);byId.delete(a.id);for(const b of crew)for(const k of['chat','look','pets'])if(b[k]===a)b[k]=null}
  for(const r of list){let a=byId.get(r.id);if(a){a.name=r.name;continue}
    const L=lookOf(r.id),n=crew.length;a={id:r.id,name:r.name,L,pal:!!L.kind,sd:(n*1.37)%50,top:-70,tt:n,truth:'idle',v:0,at:0,x:LX,f:0,z:.2,dir:1,pose:'idle',seat:null,home:null,goal:null,lift:null,wait:2+roll()*50,wk:0,ph:roll()*4,mood:''};
    a.home=S.seats.find(s=>s.who===r.id)||S.seats.find(s=>s.guest&&!s.taken)||null;if(a.home)a.home.taken=a;
    crew.push(a);byId.set(a.id,a);
    // most of the crew is at its desk; some are already up and about, mostly close to it
    const near=a.home&&roll()<.72?null:pick(S.spots.filter(s=>clear(s,a)&&(a.pal?s.p!=='sit':s.p!=='lie')&&(!a.home||s.room===a.home.room||(!S.ROOMS[s.room].dept&&roll()<.5))).concat(null));
    if(near)place(a,near);else if(a.home)sitDown(a);else{const s=pick(S.spots.filter(s=>!S.ROOMS[s.room].dept));Object.assign(a,{x:s.x+roll()*40-20,f:s.f})}}
}

/* ---------- lifts: two cars, three places each ---------- */
const lifts=LIFTS.map((x,i)=>({x,y:i*6+2,open:0,hold:0,dir:0,in:[]}));
function runLift(L,dt){
  const mine=a=>a.el===L,waits=crew.filter(a=>a.lift==='wait'&&mine(a)),f=Math.round(L.y),level=Math.abs(L.y-f)<.001;
  const want=new Set([...(L.in.length<3?waits.map(a=>a.f):[]),...L.in.map(a=>a.goal.f)]),moving=crew.some(a=>mine(a)&&(a.lift==='enter'||a.lift==='exit'));
  if(level&&(want.has(f)||moving||L.hold>0)){L.hold-=dt;L.open=Math.min(1,L.open+dt*3);
    if(L.open>=1){for(const a of[...L.in])if(a.goal.f===f){L.in.splice(L.in.indexOf(a),1);a.f=f;a.lift='exit';L.hold=.5}
      if(!moving){const a=waits.sort((p,q)=>(q.truth==='work')-(p.truth==='work')).find(a=>a.f===f&&L.in.length+crew.filter(b=>mine(b)&&b.lift==='enter').length<3);if(a){a.slot=L.x+[-13,1,14].find(s=>!L.in.some(b=>b.slot===L.x+s));a.lift='enter';L.hold=.5}}}
    if(L.open<1)return;if(L.in.length>=3&&!moving)L.hold=Math.min(L.hold,0);if(L.hold>0||moving)return;if(L.in.length<3&&waits.some(a=>a.f===f))return}
  if(L.open>0){L.open=Math.max(0,L.open-dt*3);return}
  const go=[...want].filter(k=>k!==f||!level);if(!go.length){L.dir=0;return}
  if(level||!L.dir){const up=go.filter(k=>k>L.y),dn=go.filter(k=>k<L.y);L.dir=L.dir>=0?(up.length?1:-1):(dn.length?-1:1);L.to=L.dir>0?Math.min(...up):Math.max(...dn)}
  const d=L.to-L.y;L.y+=Math.sign(d)*Math.min(Math.abs(d),dt*2.4);if(Math.abs(L.to-L.y)<.002){L.y=L.to;L.hold=.4}
}

/* ---------- walking: along the deck, through doors, by lift ---------- */
function go(a,f,x,then,fast){free(a);a.seat=null;a.at=0;a.look=null;a.chat=null;a.pets=null;if(a.lift==='wait')a.lift=null;a.goal={f,x,then};a.zt=.25+roll()*.75;a.fast=fast??roll()<(a.pal?.5:.2);a.wx=null}
function toDesk(a){if(!a.home||atDesk(a)||(a.goal&&a.goal.desk))return;go(a,a.home.f,a.home.x,()=>sitDown(a),works(a));a.goal.desk=true}
function act(a,p,t){if(a.goal||a.lift||a.seat)return;a.ret=a.at>0?a.ret:a.pose;a.pose=p;a.at=t}
const feel=(a,m,t=4)=>{a.mood=m;a.mt=t};
function move(a,dt){
  a.ph+=dt;a.tt+=dt;if(a.bl)a.bl.t+=dt;if(a.mt>0&&(a.mt-=dt)<=0)a.mood='';if(a.at>0&&(a.at-=dt)<=0&&!a.goal)a.pose=a.ret;
  const rest=()=>{a.v=0;if(a.pose==='walk'||a.pose==='run')a.pose='idle'},z=t=>a.z+=Math.sign(t-a.z)*Math.min(Math.abs(t-a.z),dt*1.1);
  const walk=(x,slow)=>{const d=x-a.x,D=Math.abs(d);if(D<.01){rest();return true}
    if(a.wx!==x){a.wx=x;a.leg0=Math.round(a.x);if(a.pose!=='walk'&&a.pose!=='run')a.wk=a.pal?0:Math.round(strideOf(a.L,'walk')*.31);a.hopD=Math.max(1,Math.round(D))}
    const want=a.fast&&!slow&&(a.pose==='run'?D>34:D>90)?'run':'walk';if(a.pose!==want){if(a.pose==='run'||a.pose==='walk')a.wk=mod(a.wk,strideOf(a.L,a.pose))/strideOf(a.L,a.pose)*strideOf(a.L,want);a.pose=want}
    a.dir=Math.sign(d);const V=speedOf(a.L,want);a.v+=Math.max(-dt*160,Math.min(dt*130,V-a.v));const s=Math.min(D,Math.max(7,Math.min(a.v,Math.sqrt(220*D)))*dt),r0=Math.round(a.x);a.x+=Math.sign(d)*s;if(D-s<.01)a.x=x;
    if(a.L.kind==='hop'){const T=strideOf(a.L,want),n=Math.max(1,Math.round(a.hopD/T));a.wk=Math.min(.999,Math.abs(a.x-a.leg0)/a.hopD)*n*T}else a.wk+=Math.abs(Math.round(a.x)-r0);
    if(a.x===x){rest();return true}return false};
  const step=()=>{
    if(!a.goal)return;const L=a.el;
    if(a.lift==='in'){a.pose='idle';return}
    if(a.lift==='enter'){z(-.3);if(walk(a.slot,1)&&a.z<=-.29){a.lift='in';a.dir=1;L.in.push(a)}return}
    if(a.lift==='exit'){z(.5);if(walk(L.x,1)&&a.z>=.45){a.lift=null;a.el=null}return}
    if(a.f!==a.goal.f){if(a.lift==='wait'){a.pose=a.pal?'sit':'idle';return}z(a.zt);
      if(!a.el){a.el=lifts.slice().sort((p,q)=>crew.filter(b=>b.el===p).length*3+Math.abs(p.y-a.f)-crew.filter(b=>b.el===q).length*3-Math.abs(q.y-a.f))[0];a.q=(a.x<a.el.x?-1:1)*(5+roll()*24)}
      if(walk(a.el.x+a.q)){a.lift='wait';a.dir=a.x<a.el.x?1:-1}return}
    a.el=null;z(Math.abs(a.x-a.goal.x)<16?.2:a.zt);if(walk(a.goal.x)){const t=a.goal.then;a.goal=null;a.pose='idle';t&&t()}};
  step();
  if(atDesk(a)&&!a.goal)a.pose=works(a)?'type':'perch';
  if(a.truth==='ask'&&still(a)&&!a.seat&&a.at<=0&&!a.pal)a.pose='wave';
  a.wag=a.pal&&!a.goal&&(a.mood==='happy'||a.pose==='talk')||a.pose==='run';shift(a);
}

/* ---------- looks and faces ---------- */
const turns=()=>{for(const a of crew){a.mate=null;a.petted=0}for(const a of crew){if(a.pose==='talk'&&a.chat){a.mate=a.chat;a.chat.mate??=a}if(a.pets&&a.pose==='kneel')a.pets.petted=1}};
const speaks=a=>{const p=a.mate;return p&&(now/1.7|0)%2===(a.pose==='talk'&&a.chat===p?0:1)};
function face(a){
  const t=now+a.sd*3.1,E={b:t%(2.6+a.sd%2.2)<.13?1:0,x:0,y:0,m:a.mood||'',o:0,e:0},p=a.mate;
  let l=a.look||p;if(!l&&!a.goal&&!busy(a)&&(t/3|0)%2)l=crew.find(b=>b!==a&&b.f===a.f&&b.v>4&&Math.abs(b.x-a.x)<80&&!b.lift);
  if(l&&l.f===a.f){E.x=(l.x-a.x)*a.dir>=0?1:-1;const q=l.top-a.top;E.y=q<-14?-1:q>14?1:0}
  else if(busy(a)){E.x=Math.sin(t*1.9)>0?1:0;E.y=(t/1.3|0)%4===0?1:0}
  else E.x=[0,1,0,-1,1,0][(t/1.6|0)%6];
  if(speaks(a)&&(t*7|0)%2)E.o=1;
  if(!E.m)E.m=a.pose==='lie'?'sleep':busy(a)?((t/5|0)%3?'focus':''):p&&!speaks(a)&&(t/2|0)%3===0?'happy':'';
  E.e=a.pose==='run'?-1:a.pose==='sniff'||l?1:(t*.8+a.sd)%4<.22?-1:0;return E}

/* ---------- free time ---------- */
const roomOf=(f,x)=>Object.values(S.ROOMS).find(o=>o.f===f&&x>=o.x1&&x<=o.x2);
const travellers=()=>crew.filter(a=>a.goal&&a.goal.f!==a.f&&!a.goal.desk).length;
const loose=b=>b.truth==='idle'&&still(b)&&!b.look&&!b.pets;
/* go and stand beside b, on the side that has room */
function beside(a,b,D,then){const R=roomOf(b.f,b.x);if(!R)return false;let side=(a.f===b.f?a.x<b.x:roll()<.5)?-1:1;if(b.x+side*D<R.x1+14||b.x+side*D>R.x2-14)side=-side;b.wait=Math.max(b.wait,20);go(a,b.f,b.x+side*D,()=>{if(!still(b)||b.f!==a.f||Math.abs(b.x-a.x)>D+20){a.wait=1;return}a.dir=Math.sign(b.x-a.x)||1;then()});return true}
const chatWith=(a,b)=>beside(a,b,26,()=>{if(a.pal){a.pose='sit';a.look=b;feel(a,'happy',5);feel(b,'happy',3);a.wait=6+roll()*5;return}a.pose='talk';a.wait=6+roll()*6;a.chat=b;b.wait=Math.max(b.wait,a.wait)});
const pet=(a,b)=>beside(a,b,Math.round(reach(b.L)+17),()=>{if(b.seat){a.wait=1;return}b.dir=-a.dir;a.pose='kneel';b.pose='sit';b.at=0;a.look=b;b.look=a;feel(a,'happy',7);feel(b,'happy',8);a.wait=6.5;b.wait=7.5;a.pets=b});
function leisure(a,dt){
  if(a.goal||a.lift)return;a.wait-=dt;if(a.wait>0)return;a.chat=null;a.look=null;a.pets=null;
  if(a.pose==='lie'){a.pose='stretch';a.ph=0;a.wait=2;return}
  a.wait=(a.seat?34:15)+roll()*46;const q=roll(),far=travellers()<TRIPS&&roll()<.3,near=b=>b.f===a.f&&Math.abs(b.x-a.x)<700||far&&roll()<.1;
  if(!a.pal&&q<.18){const b=pick(crew.filter(b=>b.pal&&loose(b)&&!b.seat&&near(b)).concat(null));if(b&&pet(a,b))return}
  if(q<.36){const b=pick(crew.filter(b=>b!==a&&(a.pal?!b.pal:true)&&loose(b)&&(!b.pal||a.pal)&&near(b)).concat(null));if(b&&chatWith(a,b))return}
  if(a.seat?roll()<.55:roll()<.45||!a.home){const s=pick(S.spots.filter(s=>clear(s,a)&&!(s.solo&&s.p==='idle')&&(a.pal?s.p!=='sit':s.p!=='lie')&&(s.f===a.f?Math.abs(s.x-a.x)<900:far&&(!S.ROOMS[s.room].dept||s.room===a.home?.room))));
    if(s){go(a,s.f,s.x,()=>{a.dir=s.d;a.pose=a.pal&&s.p!=='lie'?pick(['sit','sniff','idle','stretch']):s.p==='idle'?pick(['idle','think']):s.p;if(s.p==='lie')a.wait=14+roll()*20;if(a.pose==='stretch'){a.ret='sit';a.at=2}a.z=s.p==='sit'?.25:.2});a.spot=s;s.by=a}}
  else toDesk(a)}

/* the station's word on one agent; `ended`: how its last turn closed, 'good' or 'bad', when the station said so */
function tell(id,truth){const a=byId.get(id);if(!a||a.truth===truth)return;a.truth=truth;if(truth==='idle'){a.wait=3+roll()*12;return}
  a.at=0;if(truth==='ask'){a.look=null;return}
  if(!a.home)return;if(!atDesk(a)){if(!seen(a.f,a.x)&&!seen(a.home.f,a.home.x)&&!a.lift)sitDown(a);else toDesk(a)}}   // out of sight both ends: no need to act out the walk
function ended(id,good){const a=byId.get(id);if(!a)return;feel(a,good?'happy':'sad',5);if(good&&still(a)&&!a.seat)act(a,'cheer',2)}

/* small carrier robots, one on every third deck */
const bots=[...Array(4)].map((_,i)=>({k:i%2,f:i*3+1,x:LX-600+i*400,dir:1,wait:2+i*2,z:1,ph:0}));
function tick(dt,all=true){
  now+=dt;for(const a of crew){move(a,dt);if(!all)continue;if(a.truth==='idle')leisure(a,dt);else if(a.truth!=='ask'&&!a.goal&&!a.lift&&!atDesk(a))toDesk(a)}
  for(const b of bots){if(b.tx===undefined){b.wait-=dt;if(b.wait<0)b.tx=S.EDGE+60+roll()*(S.W-S.EDGE*2-120)}else{const d=b.tx-b.x,s=Math.min(Math.abs(d),dt*34);b.x+=Math.sign(d)*s;if(s)b.dir=Math.sign(d);b.ph+=s/3;if(Math.abs(d)<1){b.tx=undefined;b.wait=2+roll()*6}}}
  for(const L of lifts)runLift(L,dt);
  for(const d of S.doors)d.want=0;for(const a of[...crew,...bots])if(a.lift!=='in'&&(a.goal||a.tx!==undefined)){const e=a.x<LX?-1:1,d=S.doors[a.f*2+(e>0?1:0)];if(d&&Math.abs(a.x-d.x)<46)d.want=1}
  for(const d of S.doors)d.o+=Math.max(-dt*2.4,Math.min(dt*3.2,d.want-d.o));
}
const footY=a=>a.lift==='in'?ground(0)-a.el.y*S.PITCH+2:ground(a.f)+(a.seat?5:4+a.z*17)-(a.pose==='lie'?2:0);
return{crew,byId,lifts,bots,sync,tick,tell,ended,face,turns,speaks,busy,works,atDesk,footY,feel,build,now:()=>now,setSeen(f){seen=f},setRandom(f){roll=f},go,toDesk};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = OrbitLife;
