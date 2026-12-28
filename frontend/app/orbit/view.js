/* STARNET — orbit/view.js : draws the side view: camera, space, decks, screens, crew, light and names. It reads OrbitStation and
   OrbitLife and changes neither. Only what the camera sees is drawn; from far away bodies use fewer frames, and one frame may
   spend only so long on drawing new body pictures (BUDGET), so a big crew never holds up the rest of the app. */
'use strict';
const OrbitView = (() => {
const {INK,mkc,hex,mix,rnd,pick,reseed,cap,ell,box,poly,art}=OrbitPix,{spec,build,figure,frameAt,pose,still,paint,boxOf,layer,CX,GY,reach}=OrbitBodies;
const S=OrbitStation,Life=OrbitLife,{W,H,LX,PITCH,TOP,ROOMH,DECKS,ground,fy,Wh,screens,windows,lamps,anims,doors,ROOMS}=S,{crew,lifts,bots,face,turns,speaks,busy,footY}=Life;
const BUDGET=12,FONT='"VT323","Segoe UI",Tahoma,sans-serif',TAU=Math.PI*2;
const once=f=>{let v;return()=>v??=f()};
const rows=new Map;                                    // department id -> its crew, for the wall board
const botImg=once(()=>[0,1].map(k=>['#e0a05a','#6fc8e8'].map(c=>art(44,40,P=>{P.p(box(6,26,30,11,5),'#39437c',4);for(let i=0;i<4;i++)P.p(ell(11+i*7,32,2.8),k?'#8d9acb':'#7480b8');P.p(box(8,14,26,13,4),c,5);P.p(box(4,3,18,12,2),'#a99bd8',3);P.r(8,7,9,2,'#dfe6ff');P.p(ell(31,12,6),Wh,5);P.f(ell(33,12,3),'#142050');P.r(33,11,2,2,'#7fe4ff');P.p(cap(30,6,29,1,.9),Wh)}))));
const eva=once(()=>{const r=still(OrbitCast.lookOf('exec-helix'),'use',3,'happy'),c=mkc(66,96),g=c.getContext('2d');g.translate(30,92);paint(g,r);return c});
/* ---------- camera ---------- */
let cv=null,ctx=null,vw=0,vh=0,dpr=1,calm=false,pad={l:0,t:0,r:0,b:0};
const cam={x:LX,y:H/2,z:.4,tx:LX,ty:H/2,tz:.4,follow:null},view=[0,0,W,H],ui={sel:null,hov:null,lang:'en',tasks:new Map};
const area=()=>({x:pad.l,y:pad.t,w:Math.max(60,vw-pad.l-pad.r),h:Math.max(60,vh-pad.t-pad.b)});
const minZ=()=>{const a=area();return Math.min(a.w/(W+20),a.h/(H+10))},MAXZ=4;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
function hold(){const a=area(),mx=Math.max(0,W/2-a.w/cam.tz/2+60),my=Math.max(0,H/2-a.h/cam.tz/2+60);cam.tx=cl(cam.tx,W/2-mx,W/2+mx);cam.ty=cl(cam.ty,H/2-my,H/2+my)}
function aim(x,y,z,snap){cam.tz=cl(z,minZ(),MAXZ);cam.tx=x;cam.ty=y;hold();if(snap||calm){cam.x=cam.tx;cam.y=cam.ty;cam.z=cam.tz}}
/* a room: close enough to know everyone, over the part of it that the window can hold */
function toRoom(id,snap,x){cam.follow=null;if(!id||id==='all')return aim(W/2,H/2,minZ(),snap);const o=ROOMS[id];if(!o)return;const a=area(),z=cl(Math.max(a.w/(S.RW+40),Math.min(a.h/330,1.5)),.5,2.2),half=a.w/z/2,mid=(o.x1+o.x2)/2;
  aim(half*2>S.RW?mid:cl(x??mid,o.x1+half-16,o.x2-half+16),o.y+ROOMH/2+(o.f===DECKS-1?44:10),z,snap)}
function toAgent(id,z){const a=Life.byId.get(id);if(!a)return;cam.follow=a;aim(a.x,footY(a)-38,Math.max(z||1.9,cam.tz),false)}
const toWorld=(px,py,t)=>{const a=area(),z=t?cam.tz:cam.z;return[(px-a.x-a.w/2)/z+(t?cam.tx:cam.x),(py-a.y-a.h/2)/z+(t?cam.ty:cam.y)]};
function zoomAt(f,px,py){const a=area();px??=a.x+a.w/2;py??=a.y+a.h/2;const[wx,wy]=toWorld(px,py,1);cam.tz=cl(cam.tz*f,minZ(),MAXZ);if(!cam.follow){cam.tx=wx-(px-a.x-a.w/2)/cam.tz;cam.ty=wy-(py-a.y-a.h/2)/cam.tz}hold()}
function pan(dx,dy){cam.follow=null;cam.tx-=dx/cam.z;cam.ty-=dy/cam.z;hold();cam.x=cam.tx;cam.y=cam.ty}
function glide(dt){if(cam.follow){cam.tx=cam.follow.x;cam.ty=footY(cam.follow)-38;hold()}const k=calm?1:1-Math.pow(.0025,dt);cam.x+=(cam.tx-cam.x)*k;cam.y+=(cam.ty-cam.y)*k;cam.z+=(cam.tz-cam.z)*k;if(Math.abs(cam.tz-cam.z)/cam.z<.0008&&Math.abs(cam.tx-cam.x)*cam.z<.15&&Math.abs(cam.ty-cam.y)*cam.z<.15){cam.x=cam.tx;cam.y=cam.ty;cam.z=cam.tz}return Math.abs(cam.tz-cam.z)/cam.z>.002||Math.abs(cam.tx-cam.x)*cam.z>.3||Math.abs(cam.ty-cam.y)*cam.z>.3}
/* which room the middle of the picture is in */
const roomAt=()=>cam.tz<minZ()*1.25?'all':(Object.values(ROOMS).find(o=>cam.tx>=o.x1&&cam.tx<=o.x2&&cam.ty>=o.y-26&&cam.ty<=o.y+PITCH-26)||{}).id||'';
function hit(px,py){const[x,y]=toWorld(px,py),m=Math.max(0,9/cam.z-6);let best=null,bd=1e9;for(const a of crew){const f=footY(a);if(y<f+a.top-6-m||y>f+6+m)continue;const d=Math.abs(x-a.x);if(d<(a.pal?reach(a.L)+3:15)+m&&d<bd){best=a;bd=d}}return best}
const isFar=()=>cam.z<.62;
function roomUnder(px,py){const[x,y]=toWorld(px,py),o=Object.values(ROOMS).find(o=>x>=o.x1&&x<=o.x2&&y>=o.y-26&&y<=o.y+PITCH-26);return o?{id:o.id,x}:null}
/* the desk of an agent that is not sitting at it */
function deskAt(px,py){const[x,y]=toWorld(px,py);const s=S.seats.find(s=>s.taken&&y<ground(s.f)+8&&y>ground(s.f)-66&&(x-s.x)*s.dir>14&&(x-s.x)*s.dir<76);return s?s.taken:null}

/* ---------- space ---------- */
const glows={},glow=c=>glows[c]??=(()=>{const k=mkc(64,64),g=k.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,c+'b0');q.addColorStop(.4,c+'44');q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(0,0,64,64);return k})();
const noise=(()=>{const t=[...Array(4096)].map(rnd),v=(x,y)=>t[((x&63)+(y&63)*64)];return(x,y)=>{let s=0,a=.5;for(let o=0;o<4;o++){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),w=g*g*(3-2*g);s+=a*((v(i,j)*(1-u)+v(i+1,j)*u)*(1-w)+(v(i,j+1)*(1-u)+v(i+1,j+1)*u)*w);x=x*2+7;y=y*2+3;a/=2}return s}})();
const makeSky=()=>{const w=480,h=320,c=mkc(w,h),g=c.getContext('2d'),I=g.createImageData(w,h),P=['#080a20','#0c0f2c','#111539','#181a48','#221f58','#2f2766'].map(hex);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=noise(x/70+3,y/54)*1.5-.35-Math.abs(y-x*.4-60)/420,k=Math.max(0,Math.min(5,Math.floor(n*6+((x+y)%2?.25:-.25)))),q=P[k];I.data.set([...q,255],(y*w+x)*4)}g.putImageData(I,0,0);
 for(let i=0;i<260;i++){g.fillStyle=pick(['#fff','#aebcf0','#7f8dd0','#59649c','#59649c']);g.fillRect(rnd()*w|0,rnd()*h|0,1,1)}for(let i=0;i<7;i++){const x=rnd()*w|0,y=rnd()*h|0;g.fillStyle='#dfe8ff';g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3)}return c};
const makePlanet=()=>{const r=130,c=mkc(r*2+20,r*2+20),g=c.getContext('2d'),I=g.createImageData(c.width,c.height),sea=['#141c50','#1c3478','#28549c','#3f7fc0','#79b4e0'].map(hex),land=['#241c58','#40307c','#6448a0','#8d6cc0','#c0a0e0'].map(hex);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const X=(x-r-10)/r,Y=(y-r-10)/r,d=X*X+Y*Y;if(d<1){const z=Math.sqrt(1-d),l=-X*.55-Y*.6+z*.55+((x+y)%2?.04:-.04),k=Math.max(0,Math.min(4,Math.floor(l*3.6+1.1))),m=noise(X/(z+.45)*3+9,Y/(z+.45)*3+5),cl=noise(X*4+30,Y*11+2);let q=(m>.52?land:sea)[k];if(cl>.6)q=[1,2,3].map((_,i)=>q[i]+(235-q[i])*.12*(k+1));I.data.set([...q,255],(y*c.width+x)*4)}else if(d<1.09){I.data.set([111,176,255,Math.max(0,(1.09-d)*900*(-X*.6-Y*.6+.35))],(y*c.width+x)*4)}}g.putImageData(I,0,0);return c};
const sky=once(()=>{reseed(41);return makeSky()}),planet=once(makePlanet);

/* ---------- live pictures on screens. Decoration, except the bridge's crew board ---------- */
function scr(g,o,t){const{x,y,w,h}=o;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();picture(g,o,t);g.restore()}
function picture(g,o,t){const{x,y,w,h,kind,s=0}=o;g.fillStyle='#101c44';g.fillRect(x,y,w,h);const r=(a,b,c,d,q)=>{g.fillStyle=q;g.fillRect(Math.round(x+a),Math.round(y+b),Math.max(1,Math.round(c)),Math.max(1,Math.round(d)))};
 if(!o.on){r(w/2-4,h/2,8,1,'#3f5a9c');return}
 if(kind==='code'){const k0=t*1.6+s*5|0;for(let i=0;i<(h-3)/3;i++){const k=(k0+i)*7919+s*31,q=k%5*3;r(3+q,2+i*3,Math.min(5+k%(w*.55),w-6-q),1,['#7fd4ff','#a99bff','#8fe8c8','#e8a0c8','#c8d6ff'][k%5])}}
 else if(kind==='radar'){const X=w/2,Y=h/2,R=h/2-3;for(let i=0;i<36;i++){const a=i/36*6.283;r(X+Math.cos(a)*R,Y+Math.sin(a)*R,1,1,'#3f6fc0');r(X+Math.cos(a)*R*.55,Y+Math.sin(a)*R*.55,1,1,'#2c4c8c')}for(let i=0;i<R;i++)r(X+Math.cos(t)*i,Y+Math.sin(t)*i,1,1,'#7fe4ff');for(const[a,b]of[[.5,.6],[2.4,.8],[4.4,.4]])r(X+Math.cos(a)*R*b,Y+Math.sin(a)*R*b,2,2,Math.sin(t-a)>.3?'#ffb0c8':'#6a5a9c')}
/* the wall board of the bridge: one square per agent, a row per department, lit from what the station reports */
 else if(kind==='crew'){[...rows.values()].forEach((l,j)=>l.forEach((a,i)=>r(4+i*(w-8)/10,3+j*2,(w-8)/10-1,1,{work:'#7fe4ff',ask:'#ffcf7a',team:'#b9abff',queue:'#b9abff'}[a.truth]||'#2c4180')))}
 else if(kind==='doc'){const k0=t*.35+s|0;for(let i=0;i<(h-4)/4;i++){const k=(k0+i)*31+s;r(4,3+i*4,k%7?w*.35+k%(w*.5):w*.3,1,k%7?'#a9b8e4':'#ffd08a')}}
 else if(kind==='wave'){for(let i=0;i<(w-6)/2;i++){const v=(Math.sin(i*.42+t*2.2+s)*Math.sin(i*.11+t*.7)+.1)*(h/2-5);r(3+i*2,h/2-Math.abs(v),1,Math.abs(v)*2+1,i%5?'#7fb8ff':'#ff9ac8')}}
 else if(kind==='stars'){const P=[];for(let i=0;i<11;i++)P.push([(i*47+s*9)%(w-10)+5,(i*29+s*5)%(h-10)+5]);for(let i=1;i<P.length;i+=2){const[a,b]=P[i-1],[c,d]=P[i];for(let q=0;q<10;q++)r(a+(c-a)*q/10,b+(d-b)*q/10,1,1,'#31488c')}P.forEach(([a,b],i)=>{const on=Math.sin(t*1.4+i)>0;r(a-1,b-1,on?3:2,on?3:2,i%3?'#dfe8ff':'#ffd08a')})}
 else if(kind==='map'){for(let y=3;y<h-3;y+=3)for(let x=4;x<w-4;x+=3)if(Math.sin(x*.09+s)+Math.cos(y*.17+x*.05)+Math.sin(x*.21)*.5>.35)r(x,y,2,2,'#3f6fc0');for(let i=0;i<5;i++){const u=(t*.4+i*.23)%1;r(8+(i*37+s*5)%(w-18),6+(i*17)%(h-14),2,2,u<.7?'#8fffd0':'#ffb35c')}}
 else if(kind==='game'){r(0,0,w,h,'#1f1a5c');for(let i=0;i<9;i++)r((i*23+s*7)%w,(i*13)%(h*.6),1,1,'#8f9cff');const o=t*14;for(let i=-1;i<w/12+1;i++){const X=i*12-(o%12),k=Math.floor(o/12)+i;r(X,h-7-(((k*7)%5+5)%5===0?6:0),11,14,k%2?'#4fb888':'#3f9a78')}const j=Math.abs(Math.sin(t*3))*9;r(w*.35,h-15-j,6,8,'#ffb35c');r(w*.35+3,h-13-j,2,2,'#1a1236');for(let i=0;i<3;i++)r((i*40-o*.6%40+w)%w,h*.42,3,3,'#ffe28a')}
 else if(kind==='shop'){for(let j=0;j<2;j++)for(let i=0;i<(w-6)/14;i++){const X=4+i*14,Y=4+j*(h/2-1),k=(i*3+j*5+s+(t/6|0))%6;r(X,Y,12,h/2-6,'#1f2f68');r(X+3,Y+3,6,h/2-13,['#ff9ab8','#7fe4ff','#ffd08a','#a99bff','#8fe8b8','#ffb35c'][k]);r(X+2,Y+h/2-9,8,1,'#dfe6ff')}}
 else if(kind==='flow'){const N=[[8,8],[30,18],[30,34],[56,12],[56,30],[80,22]].map(([a,b])=>[a/92*w,b/44*h]);for(const[a,b]of[[0,1],[0,2],[1,3],[2,4],[1,4],[3,5],[4,5]]){const p=N[a],q=N[b];for(let i=0;i<12;i++)r(p[0]+(q[0]-p[0])*i/12,p[1]+(q[1]-p[1])*i/12,1,1,'#3f6fc0');const u=(t*.5+a*.3)%1;r(p[0]+(q[0]-p[0])*u-1,p[1]+(q[1]-p[1])*u-1,2,2,'#bfeaff')}N.forEach(([a,b],i)=>r(a-3,b-2,6,5,i%2?'#a99bff':'#5f9cf0'))}
 else if(kind==='art'){const k=s+Math.floor(t/9);const A=['#3a2a72','#1f3a72','#5a2f72'][k%3];r(0,0,w,h,A);for(let i=0;i<h*.45;i++)r(0,h-i,w,1,mix(A,'#0e0a32',i/h));const X=w*.68,Y=h*.38,q=h*.24;g.fillStyle=['#ffc0a0','#ffe0b8','#a8f0e8'][k%3];g.beginPath();g.arc(x+X,y+Y,q,0,7);g.fill();for(let i=0;i<w;i++){const m=(Math.sin(i*.16+k)+Math.sin(i*.07+k*2))*h*.09;r(i,h*.66+m,1,h*.34-m,'#6a58c0');const m2=Math.sin(i*.11+k*3)*h*.06;r(i,h*.8+m2,1,h*.2-m2,'#3f7fb8')}}
 else if(kind==='swatch'){const C=['#ff9ab8','#e8a0e0','#a99bff','#6f86e8','#5fb8f0','#6fe0d0','#ffd08a','#ff9a7a','#dfe6ff','#5a4aa0','#3a7a9c','#b868b8'];C.forEach((c,i)=>r(3+(i%4)*(w-4)/4,3+(i/4|0)*(h-4)/3,(w-4)/4-2,(h-4)/3-2,c))}
 else if(kind==='movie'){r(0,0,w,h,'#141a48');for(let i=0;i<26;i++)r((i*37+t*(3+i%4))%w,(i*23)%h,1,1,'#9fb0f0');const a=(t*9)%(w+50)-25;r(a,h*.45,16,5,'#dfe6ff');r(a+16,h*.45+1,4,3,'#7fe4ff');r(a-5,h*.45+1,5,3,Math.sin(t*20)>0?'#ffb070':'#ffe0a0');r(a+3,h*.45-4,6,4,'#a99bff');const b=(t*5+40)%(w+40)-20;r(b,h*.7,10,9,'#6a5a9c');r(b+2,h*.7+2,3,3,'#4a3f7c')}
}
function anim(g,a,t){const{x,y}=a,r=(b,c,w,h,q)=>{g.fillStyle=q;g.fillRect(Math.round(b),Math.round(c),w,h)};
 if(a.t==='globe'){g.globalCompositeOperation='lighter';g.globalAlpha=.13;g.fillStyle='#7fd4ff';g.beginPath();g.moveTo(x-16,y+34);g.lineTo(x-30,y-6);g.lineTo(x+30,y-6);g.lineTo(x+16,y+34);g.fill();for(const[a0,b]of LAND){const q=a0+t*.5,z=Math.cos(q)*Math.cos(b);g.globalAlpha=z<0?.12:.35+.6*z;r(x+Math.sin(q)*Math.cos(b)*24,y+Math.sin(b)*24,z>.5?2:1,z>.5?2:1,a0>4?'#c0a8ff':'#a8e8ff')}g.globalAlpha=.8;for(let i=0;i<3;i++){const q=t*.8+i*2.1;r(x+Math.cos(q)*34,y+Math.sin(q)*8,3,2,'#ffb8cc')}g.globalAlpha=1;g.globalCompositeOperation='source-over'}
 if(a.t==='reactor'){for(let i=0;i<70;i+=2){const v=Math.sin(i*.12-t*2)*.5+.5;g.globalAlpha=.5+.4*v;r(x+10-v*5,y+i,20+v*10,2,['#2f6fc8','#4fa0e8','#8fd8ff'][v*2.9|0])}g.globalAlpha=1;for(let i=0;i<12;i++)r(x+4+(i*13)%34,y+68-((t*(12+i%5*4)+i*19)%66),2,2,'#dff6ff');g.globalAlpha=.22;r(x+3,y,4,70,'#fff');g.globalAlpha=1}
 if(a.t==='model'){g.globalCompositeOperation='lighter';g.globalAlpha=.14;g.fillStyle='#c79bff';g.beginPath();g.moveTo(x-12,y+32);g.lineTo(x-24,y-14);g.lineTo(x+24,y-14);g.lineTo(x+12,y+32);g.fill();g.globalAlpha=.9;const V=[];for(let i=0;i<6;i++){const q=t*.7+i*1.047;V.push([Math.cos(q)*19,Math.sin(q)*5])}const ln=(p,q,c)=>{const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1]));for(let i=0;i<=n;i++)r(x+p[0]+(q[0]-p[0])*i/n,y+p[1]+(q[1]-p[1])*i/n,1,1,c)};V.forEach((p,i)=>{const q=V[(i+1)%6];ln([p[0],p[1]-10],[q[0],q[1]-10],'#e8c8ff');ln([p[0]*.55,p[1]*.6+16],[q[0]*.55,q[1]*.6+16],'#a8c8ff');ln([p[0],p[1]-10],[p[0]*.55,p[1]*.6+16],'#c0a0f0');ln([p[0],p[1]-10],[0,-27],'#ffc8e4')});g.globalAlpha=1;g.globalCompositeOperation='source-over'}
 if(a.t==='print'){const k=(t*.05)%1,h=30*k,hx=28+Math.sin(t*2.2)*16;for(let i=0;i<h;i++){const w=22-Math.abs(i-12)*.7;r(x+28-w/2,y+44-i,w,1,i%4?'#c79bff':'#e4ccff')}r(x+2,y+8,52,3,'#8d9acb');r(x+hx-4,y+6,8,9,'#dfe6ff');r(x+hx-1,y+15,2,Math.max(1,29-h),'#7fe4ff')}
 if(a.t==='arm'){const q=Math.sin(t*.8),p=Math.sin(t*.8+1.3),L=(x1,y1,x2,y2,w,c)=>{g.lineCap='round';g.strokeStyle=INK;g.lineWidth=w+2;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.strokeStyle=c;g.lineWidth=w;g.stroke();g.strokeStyle=mix(c,'#fff',.4);g.lineWidth=1;g.beginPath();g.moveTo(x1-1,y1-1);g.lineTo(x2-1,y2-1);g.stroke()};const a1=[x+q*10,y-34],a2=[a1[0]+22+p*8,a1[1]+6+p*12];L(x,y,...a1,8,'#e0a05a');L(...a1,...a2,6,'#cf8f58');L(...a2,a2[0]+2,a2[1]+9,4,'#8d9acb');for(const j of[a1,a2]){r(j[0]-4,j[1]-4,8,8,INK);r(j[0]-3,j[1]-3,6,6,'#8d9acb');r(j[0]-2,j[1]-2,2,2,'#eef6ff')}if(p>.2&&Math.sin(t*31)>0){r(a2[0]+1,a2[1]+14,2,2,'#fff');r(a2[0]+5,a2[1]+12,1,1,'#ffe0a0');r(a2[0]-3,a2[1]+16,1,1,'#ffe0a0')}}
 if(a.t==='bub')for(let i=0;i<6;i++)r(x-9+(i*7)%18,y+72-((t*(9+i*2)+i*23)%68),i%2?2:1,i%2?2:1,'#eafcff');
 if(a.t==='fish')for(let i=0;i<5;i++){const s=i%2?1:-1,X=((t*(6+i*2)*s+i*31)%72+72)%72,Y=6+i*6+Math.sin(t*2+i)*2,c=['#ffb35c','#ff9ab8','#c79bff','#ffe28a','#8fe8c8'][i];r(x+X,y+Y,6,3,c);r(x+X+(s>0?-2:6),y+Y-1+(Math.sin(t*9+i)>0),2,3,c);r(x+X+(s>0?4:1),y+Y+1,1,1,INK)}
 if(a.t==='hatch'){const c=(t+6)%26,o=c<2?c/2:c<9?1:c<11?1-(c-9)/2:0;g.save();g.beginPath();g.arc(x,y,35,0,7);g.clip();if(o>0){g.drawImage(sky(),60,40,70,70,x-35,y-35,70,70);const u=(c-1)/9;g.save();g.translate(x-60+u*112,y-4+Math.sin(t)*3);g.rotate(Math.sin(t*.6)*.15);g.drawImage(eva(),-30,-48);g.restore()}for(let k=0;k<6;k++){g.save();g.translate(x,y);g.rotate(k*1.0472+o*.9);g.translate(o*40,0);g.fillStyle=INK;g.beginPath();g.moveTo(-3,0);g.lineTo(40,-26);g.lineTo(40,26);g.fill();g.fillStyle=k%2?'#7a86bc':'#6a76ac';g.beginPath();g.moveTo(-1,0);g.lineTo(40,-24);g.lineTo(40,24);g.fill();g.fillStyle='#aebce6';g.fillRect(16,-9,2,14);g.restore()}g.restore();r(x-2,y-46,4,4,o>0?'#ff7f9a':'#8fffd0')}
 if(a.t==='pulse')for(let i=0;i<9;i++){const q=Math.sin(t*2.4+i*1.7);if(q>0){g.globalAlpha=q*.9;r(x-16+(i*11)%32,y-22+(i*17)%40,2,2,i%2?'#fff':'#8fe4ff')}}g.globalAlpha=1;
}
const LAND=[...Array(190)].map(()=>[rnd()*6.28,Math.asin(rnd()*1.9-.95)]);

const shown=f=>{const y=fy(f);return y<view[3]&&y+PITCH>view[1]};
const inX=(x,m=0)=>x>view[0]-m&&x<view[2]+m;
let t0=0,far=false;const PLAIN={b:0,x:0,y:0,m:'',o:0,e:0};
function person(g,a,y=footY(a)){
  if(!inX(a.x,60)||y<view[1]-10||y>view[3]+110)return;
  let F=null;const late=performance.now()-t0;
  if(late>BUDGET&&a.last&&(late>BUDGET*2.5||!a.goal))F=a.last;else if(late>BUDGET*4&&!a.last)return;
  else if(far){a.bl=null;a.mid=null;const k=frameAt(a);F=pose(a.id,a.L,a.pose,k-k%(a.pose==='walk'||a.pose==='run'?4:8),busy(a)?{...PLAIN,m:'focus'}:PLAIN,null,a.wag?(Life.now()*5|0)%2*4:3)}
  else F=figure(a,face(a));
  a.last=F;const x=Math.round(a.x),Y=Math.round(y),top=Math.min(...F.l.map(q=>q[2]));a.top+=(top-a.top)*.18;
  if(a.lift!=='in'){const air=Math.min(12,-Math.max(...F.l.map(q=>q[2]+q[0].height)));g.globalAlpha=.3;g.fillStyle='#0b0a28';g.beginPath();g.ellipse(x+1,Y,reach(a.L)*(1-Math.max(0,air)*.03),2.6,0,0,7);g.fill();g.globalAlpha=1}
  g.save();g.translate(x,Y);if(a.dir<0)g.scale(-1,1);for(const[im,ix,iy]of F.l)g.drawImage(im,ix,iy);g.restore()}
function liftDraw(g,L,f){
  const X=L.x,cy=ground(0)-L.y*PITCH,y=fy(f)+52,h=ROOMH-26,gy=ground(f);g.save();g.beginPath();g.rect(X-30,y,60,h);g.clip();
  g.fillStyle='#4a5590';g.fillRect(X-6,y,1,h);g.fillRect(X+5,y,1,h);
  if(cy>y-10&&cy-110<y+h){const r=(a,b,w,k,c)=>{g.fillStyle=c;g.fillRect(X+a,cy+b,w,k)};r(-29,-101,58,103,INK);r(-27,-98,54,98,'#3a4582');r(-27,-98,54,34,'#4a5696');r(-27,-20,54,20,'#2c356c');r(-27,-46,54,2,'#8d9acb');r(-16,-97,32,3,'#eaf6ff');g.globalAlpha=.16;g.fillStyle='#dff2ff';g.beginPath();g.moveTo(X-16,cy-94);g.lineTo(X+16,cy-94);g.lineTo(X+26,cy);g.lineTo(X-26,cy);g.fill();g.globalAlpha=1;r(-29,0,58,4,'#6e7bb0');
    for(const a of crew)if(a.el===L&&(a.lift==='in'||((a.lift==='enter'||a.lift==='exit')&&a.f===f&&a.z<.1)))person(g,a,a.lift==='in'?cy+1:ground(a.f)+2)}
  const o=Math.round(L.y)===f&&Math.abs(L.y-f)<.01?L.open:0,e=o*o*(3-2*o)*29;for(const s of[-1,1]){const x=s<0?X-30-e:X+e;g.globalAlpha=.82;g.fillStyle='#5b689e';g.fillRect(x,y,30,h);g.fillStyle='#7f8dc2';g.fillRect(x,y,30,16);g.fillRect(x,gy-24,30,24);g.globalAlpha=.6;g.fillStyle='#22306e';g.fillRect(x+4,y+20,22,h-50);g.globalAlpha=1;g.fillStyle='#aebce6';g.fillRect(x+3,y+18,24,1);g.fillStyle=INK;g.fillRect(s<0?x+29:x,y,1,h);g.fillStyle='#c6d6f8';g.fillRect(s<0?x+27:x+2,y,1,h)}g.restore();
  g.fillStyle='#0f1840';g.fillRect(X-23,fy(f)+37,46,6);for(let k=0;k<DECKS;k++){g.fillStyle=Math.round(L.y)===k?'#8fffd0':'#31488c';g.fillRect(X-21+k*3.6,fy(f)+39,2.4,2)}
}
function doorDraw(g,d){const y=S.fy(d.f)+26,h=S.ROOMH+22,o=d.o*d.o*(3-2*d.o),half=h*.5,m=o*(half-13);
  for(const s of[0,1]){const Y=s?y+half+m:y-m*0,H=half-m,Y0=s?Y:y;g.fillStyle=INK;g.fillRect(d.x-4,Y0,9,H);g.fillStyle='#8d9acb';g.fillRect(d.x-3,Y0+(s?1:0),7,H-1);g.fillStyle='#c6d6f8';g.fillRect(d.x-3,Y0+(s?1:0),2,H-1);g.fillStyle='#4a5590';g.fillRect(d.x+2,Y0,2,H-1);g.fillStyle=d.o>.1?'#8fffd0':'#ff9ab8';g.fillRect(d.x-1,s?Y0+4:Y0+H-9,3,5)}}


/* a desk or a worktop, with whoever sits there between the chair and the table */
function seatDraw(g,s,t){
  const w=s.taken,L=w&&w.L,on=!!w&&busy(w),here=w&&w.seat===s;
  if(L&&L.kind){const k=s.pal??=S.palArt(L,s.c);g.save();g.translate(s.x,0);g.scale(s.dir,1);g.drawImage(k.img,0,s.g-71);g.restore();if(on||!far)scr(g,{x:s.dir>0?s.x+k.sx:s.x-k.sx-23,y:s.g-k.sy,w:23,h:15,kind:on?PALSCREEN[s.v%4]:'',s:s.v,on},t);if(here)person(g,w);return}
  const c=S.chair(s.c),d=S.desk(s.v,s.c),B=L&&!L.legs?build(L):null,up=B?Math.round(B.seat-25):0;g.save();g.translate(s.x,0);if(s.dir<0)g.scale(-1,1);
  if(!L||!L.legs||!here){const fx=B?Math.round(B.fwd):0;g.drawImage(c,0,31,34,15,-20+fx,s.g-13,34,15);if(up){g.fillStyle='#4b568f';g.fillRect(-6+fx,s.g-14-up,4,up+2)}g.drawImage(c,0,0,34,31,-20+fx,s.g-44-up,34,31);if(B){const f=s.rest??=spec(L,'perch',0).nf,y=Math.round(s.g-f[1]);if(f[1]>2){g.fillStyle=INK;g.fillRect(-5+fx,y,f[0]+13-fx,4);g.fillStyle='#8792c6';g.fillRect(-4+fx,y+1,f[0]+11-fx,2)}}}g.restore();
  if(here)person(g,w);g.save();g.translate(s.x,0);if(s.dir<0)g.scale(-1,1);g.drawImage(d,7,s.g-64);g.restore();
  if(on||!far)scr(g,{x:s.dir>0?s.x+39:s.x-67,y:s.g-60,w:28,h:18,kind:on?WORKSCREEN[s.room]||'code':'',s:s.v,on},t)}
const PALSCREEN=['code','art','radar','flow'],WORKSCREEN={exec:'flow',global:'map',finlegal:'doc',research:'stars',aigov:'doc',creative:'art',games:'game',digital:'doc',marketing:'wave',commerce:'shop',market:'shop',service:'wave',clients:'doc',prodev:'swatch',quality:'radar',infrasec:'radar'};

let back=null;
function draw(t){
  const a=area(),z=cam.z*dpr,ox=Math.round((a.x+a.w/2)*dpr-cam.x*z),oy=Math.round((a.y+a.h/2)*dpr-cam.y*z),g=ctx;t0=performance.now();far=cam.z<.62;
  g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=false;
  const space=g=>{const s=Math.max(cv.width/440,cv.height/290),px=(cam.x-LX)*.03*z,py=(cam.y-H/2)*.03*z;g.drawImage(sky(),cl(-20*s-px,cv.width-480*s,0),cl(-15*s-py,cv.height-320*s,0),480*s,320*s);const p=planet(),w=Math.max(cv.height*.75,p.width*z*1.2);g.drawImage(p,cv.width*.62-px*2,-w*.28-py*2,w,w)};
  view[0]=-ox/z;view[1]=-oy/z;view[2]=(cv.width-ox)/z;view[3]=(cv.height-oy)/z;turns();
  const ink=c=>{c.setTransform(z,0,0,z,ox,oy);c.imageSmoothingEnabled=z<1;if(z<1)c.imageSmoothingQuality='medium'};
  const decks=[];for(let f=0;f<DECKS;f++)if(shown(f))decks.push(f);
  // a deck not painted yet waits its turn behind a plain wall; one is painted per frame
  let made=0;const mid=(view[1]+view[3])/2;decks.sort((p,q)=>Math.abs(fy(p)+PITCH/2-mid)-Math.abs(fy(q)+PITCH/2-mid));
  const live=[];for(const f of decks)if(S.ready(f)||!made++){S.strip(f);live.push(f)}
  const on=new Set(live);
  const walls=g=>{const E=S.ends();g.drawImage(E.up,0,0);g.drawImage(E.dn,0,TOP+DECKS*PITCH);
  for(const f of decks)if(on.has(f))g.drawImage(S.strip(f),0,fy(f));else{g.fillStyle='#39437c';g.fillRect(S.EDGE-20,fy(f),W-S.EDGE*2+40,PITCH);g.fillStyle='#252d62';g.fillRect(S.EDGE,fy(f)+26,W-S.EDGE*2,ROOMH)}
    for(const[f,x,y,w,h]of windows)if(on.has(f)&&inX(x+w/2,w)){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(sky(),30+x*.1,60+y*.03,w*.8,h*.8,x,y,w,h);if(f%3!==1)g.drawImage(planet(),x+w*.42-(cam.x-x)*.04,y+h*.25,130,130);g.fillStyle='#8d9acb';for(let i=1;i<Math.round(w/66);i++)g.fillRect(x+i*w/Math.round(w/66)-1,y,3,h);g.globalAlpha=.1;g.fillStyle='#fff';g.beginPath();g.moveTo(x+w*.1,y);g.lineTo(x+w*.24,y);g.lineTo(x+w*.1,y+h);g.lineTo(x-w*.04,y+h);g.fill();g.restore()}
    for(const s of screens)if(on.has(s.f)&&inX(s.x+s.w/2,s.w)){if(far){s.pic??=mkc(s.w,s.h);if(!s.at||t-s.at>4||s.kind==='crew'&&t-s.at>1){s.at=t-(s.at?0:rnd()*3);picture(s.pic.getContext('2d'),{...s,x:0,y:0,on:1},t)}g.drawImage(s.pic,s.x,s.y)}else scr(g,{...s,on:1},t)}};
  const things=g=>{for(const p of S.props)if(on.has(p.f)&&inX(p.x+p.w/2,p.w)){const im=S.picture(p.k,p.arg);g.drawImage(im,Math.round(p.x),ground(p.f)+5-im.height)}};
  const light=g=>{g.imageSmoothingEnabled=true;g.globalCompositeOperation='multiply';for(const f of live)g.drawImage(S.shade(f),0,fy(f),W,PITCH);
    g.globalCompositeOperation='lighter';for(const l of lamps)if(on.has(l.f)&&inX(l.x,l.r)){let k=l.a;if(l.seat){const w=l.seat.taken;k*=w&&busy(w)?1.3:.1}if(l.p)k*=.88+.12*Math.sin(t*2*l.p+l.x);g.globalAlpha=k;g.drawImage(glow(l.c),l.x-l.r,l.y-l.r,l.r*2,l.r*2)}
    g.globalAlpha=1;g.globalCompositeOperation='source-over'};
  // from far away with a resting camera, everything that stands still is one saved picture, renewed once a second
  const rest=far&&cam.x===cam.tx&&cam.y===cam.ty&&cam.z===cam.tz&&live.length===decks.length;
  if(rest){const key=[ox,oy,z,cv.width,cv.height].join();
    if(!back||back.key!==key||t-back.t>1||t<back.t){const b=back?back.c:document.createElement('canvas');if(b.width!==cv.width||b.height!==cv.height){b.width=cv.width;b.height=cv.height}const c=b.getContext('2d',{alpha:false});c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;space(c);ink(c);walls(c);things(c);light(c);back={c:b,key,t}}
    g.drawImage(back.c,0,0);ink(g)}
  else{space(g);ink(g);walls(g)}
  for(const L of lifts)for(const f of live)if(inX(L.x,60))liftDraw(g,L,f);
  if(!rest)things(g);
  for(const p of S.props)if(p.k==='rack'&&!far&&on.has(p.f)&&inX(p.x,60)){const y=ground(p.f)+5-104;for(let k=0;k<8;k++)for(let j=0;j<4;j++){const lit=Math.sin(t*(1.5+(k*j+p.arg)%4)+k*2+j+p.arg)>-.1;g.fillStyle=lit?['#7fd4ff','#8fffd0','#a99bff','#ffb0c8'][(j+k)%4]:'#2a3266';g.fillRect(p.x+19+j*3,y+12+k*11,2,1)}}
    else if(p.k==='arcade'&&on.has(p.f)&&inX(p.x,60))scr(g,{x:p.x+10,y:ground(p.f)+5-86+22,w:19,h:17,kind:'game',s:p.x%7,on:1},t*2);
  for(const q of anims)if(on.has(q.f)&&inX(q.x,110))anim(g,q,t);
  for(const s of S.seats)if(on.has(s.f)&&inX(s.x,90))seatDraw(g,s,t);
  const up=crew.filter(c=>!c.seat&&on.has(c.f)&&c.lift!=='in'&&!((c.lift==='enter'||c.lift==='exit')&&c.z<.1)).sort((p,q)=>p.z-q.z);for(const c of up)person(g,c);
  for(const b of bots)if(on.has(b.f)&&inX(b.x,40)){const y=ground(b.f)+23,im=botImg()[(b.ph|0)%2][b.k];g.globalAlpha=.3;g.fillStyle='#0b0a28';g.beginPath();g.ellipse(b.x,y,17,3,0,0,7);g.fill();g.globalAlpha=1;g.save();g.translate(Math.round(b.x),0);if(b.dir<0)g.scale(-1,1);g.drawImage(im,-21,y-38);g.restore()}
  for(const d of doors)if(on.has(d.f)&&inX(d.x,20))doorDraw(g,d);
  if(!rest)light(g);
  if(!far)for(const o of Object.values(ROOMS))if(on.has(o.f)){g.globalAlpha=.07;g.fillStyle='#dff0ff';for(const x of o.lights){g.beginPath();g.moveTo(x-17,o.y+22);g.lineTo(x+17,o.y+22);g.lineTo(x+50,o.g+10);g.lineTo(x-50,o.g+10);g.fill()}}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  labels(g,ox/dpr,oy/dpr,t);return made>1;
}
/* ---------- names, states and room signs, in screen pixels ---------- */
const COL={work:'#7fe4ff',ask:'#ffcf7a',team:'#b9abff',queue:'#b9abff',idle:'#aab6e4'};
const headY=a=>footY(a)+a.top-1;
const ICON={heart:['0110110','1111111','1111111','0111110','0011100','0001000'],z:['11111','00010','00100','01000','11111']};
function mark(g,a,x,y,z,t){const put=(k,c,X,Y,s)=>{g.fillStyle=c;ICON[k].forEach((r,j)=>[...r].forEach((v,i)=>v==='1'&&g.fillRect(Math.round(X+i*s),Math.round(Y+j*s),s,s)))},s=z>2.4?3:2;
  if(a.petted){for(let i=0;i<2;i++){const u=(t*.45+i*.5)%1;g.globalAlpha=1-u;put('heart',i?'#ff9ab8':'#ff7fa0',x-10+i*14,y-24-u*26,s);g.globalAlpha=1}}
  else if(a.pose==='lie')for(let i=0;i<2;i++){const u=(t*.3+i*.5)%1;g.globalAlpha=1-u;put('z','#cfe0ff',x+a.dir*16+u*10,y-16-u*24,s-(i?0:1)||1);g.globalAlpha=1}
  }

const widths=new Map,measure=(g,s)=>{const k=g.font+s;let w=widths.get(k);if(w===undefined){if(widths.size>3000)widths.clear();widths.set(k,w=g.measureText(s).width)}return w};
const clip=(g,s,mx)=>{if(measure(g,s)<=mx)return s;let n=s.length;while(n>3&&measure(g,s.slice(0,n)+'…')>mx)n--;return s.slice(0,n)+'…'};
function labels(g,ox,oy,t){
  g.setTransform(dpr,0,0,dpr,0,0);const z=cam.z,ar=ui.lang==='ar';g.textBaseline='middle';
  // room signs on the beam over each room
  for(const o of Object.values(ROOMS)){const y=oy+(o.y-13)*z;if(y<-20||y>vh+20)continue;const x1=ox+o.x1*z,x2=ox+o.x2*z;if(x2<0||x1>vw)continue;
    const n=(o.dept?rows.get(o.id)||[]:[]),work=n.filter(a=>a.truth==='work').length,ask=n.filter(a=>a.truth==='ask').length,fs=Math.round(cl(26*z,15,24));g.font=`${fs}px ${FONT}`;const s=clip(g,ar?o.ar:o.en,x2-x1-14-(work?22:0)-(ask?22:0)),w=measure(g,s)+16+(work?22:0)+(ask?22:0),v1=Math.max(4,x1+3),v2=Math.min(vw-4,x2-3),X=v2-v1<w?(x1<4?v2-w:v1):(v1+v2)/2-w/2;
    g.fillStyle='rgba(12,14,44,.88)';g.fillRect(X,y-fs*.6,w,fs*1.2);g.fillStyle=o.c;g.fillRect(X,y+fs*.6-2,w,2);g.fillStyle='#fff';g.textAlign='left';g.direction='ltr';g.fillText(s,X+8,y);let q=X+w-24;for(const[k,c]of[[ask,COL.ask],[work,COL.work]])if(k){g.fillStyle=c;g.fillRect(q,y-7,18,14);g.fillStyle='#0b0a20';g.font=`15px ${FONT}`;g.textAlign='center';g.fillText(k,q+9,y);q-=22}}
  const order=[...crew].sort((p,q)=>(p===ui.sel)-(q===ui.sel)||(p===ui.hov)-(q===ui.hov)||(p.truth==='ask')-(q.truth==='ask'));
  for(const a of order){const s=a.truth,big=a===ui.sel||a===ui.hov;let x=ox+a.x*z,y=oy+headY(a)*z-3;if(x<-60||y<-20||x>vw+60||y>vh+60)continue;
    if(z>.8)mark(g,a,x,y,z,t);
    if(z>.8&&speaks(a)){const X=x+a.dir*16,Y=y+10;g.fillStyle='#eef4ff';g.fillRect(X+(a.dir>0?0:-22)+2,Y-8,18,13);g.fillRect(X+(a.dir>0?0:-22),Y-6,22,9);g.fillStyle='#2a3170';for(let i=0;i<3;i++)if((t*3|0)%4>i)g.fillRect(X+(a.dir>0?5:-17)+i*5,Y-3,3,3)}
    if(z<.95&&!big){if(s==='idle')continue;g.fillStyle='#0b0a20';g.fillRect(x-5,y-9,10,10);g.fillStyle=COL[s];g.fillRect(x-4,y-8,8,8);g.fillStyle='#0b0a20';if(s==='ask'){g.fillRect(x-1,y-7,2,4);g.fillRect(x-1,y-2,2,1)}else if(s==='work')g.fillRect(x-3+((t*2|0)%3)*2,y-5,2,2);else g.fillRect(x-2,y-5,4,2);continue}
    const fs=big?20:16,task=ui.tasks.get(a.id),sub=big||z>=1.5||s==='ask'?s==='idle'?(big?ui.word(s):''):task&&s==='work'?task:ui.word(s):'';g.font=`${fs}px ${FONT}`;const w1=measure(g,a.name);let tt='',w2=0;
    if(sub){g.font=`15px ${FONT}`;tt=clip(g,sub,big?260:sub===task?Math.max(96,78*z):170);w2=measure(g,tt)}
    const w=Math.max(w1+13,w2)+14,h=tt?fs+20:fs+3,X=Math.round(x>0&&x<vw?cl(x-w/2,5,vw-w-5):x-w/2),Y=Math.round(Math.max(y-h,big?4:-99));x=X+w/2;
    g.fillStyle=big?'rgba(14,18,52,.95)':'rgba(14,18,52,.74)';g.fillRect(X,Y,w,h);if(big||s==='ask'){g.fillStyle=COL[s];for(const[cx,cy,dx,dy]of[[X,Y,1,1],[X+w,Y,-1,1],[X,Y+h,1,-1],[X+w,Y+h,-1,-1]]){g.fillRect(dx>0?cx:cx-8,dy>0?cy:cy-2,8,2);g.fillRect(dx>0?cx:cx-2,dy>0?cy:cy-8,2,8)}}
    g.fillStyle=COL[s];g.fillRect(x-(w1+12)/2,Y+(fs+3)/2-3,6,6);g.font=`${fs}px ${FONT}`;g.fillStyle='#fff';g.textAlign='left';g.direction='ltr';g.fillText(a.name,x-(w1+12)/2+11,Y+(fs+3)/2+1);
    if(tt){g.font=`15px ${FONT}`;g.textAlign='center';g.fillStyle=s==='ask'?'#ffe2ac':'#d3dcfa';g.fillText(tt,x,Y+fs+11)}}
}
function size(w,h,d){vw=w;vh=h;dpr=d;const a=Math.max(1,Math.round(w*d)),b=Math.max(1,Math.round(h*d));if(cv.width!==a||cv.height!==b){cv.width=a;cv.height=b}cam.tz=cl(cam.tz,minZ(),MAXZ);hold()}
/* a portrait of the character, on a canvas of its own */
function portrait(c,L,z=2){const r=still(L,'idle',0,''),[x,y,w,h]=boxOf(r),g=c.getContext('2d');c.width=w*z;c.height=h*z;g.imageSmoothingEnabled=false;g.scale(z,z);g.translate(-x,-y);paint(g,r)}
return{cam,ui,rows,isFar,roomUnder,attach(canvas){cv=canvas;ctx=cv.getContext('2d',{alpha:false})},size,draw,glide,aim,toRoom,toAgent,zoomAt,pan,hit,deskAt,roomAt,portrait,setCalm(v){calm=v},setPad(p){pad={l:0,t:0,r:0,b:0,...p}},minZ,COL,
  sees:(f,x)=>shown(f)&&inX(x,30)};
})();
