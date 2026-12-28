/* STARNET — orbit/bodies.js : skeletons, faces and motion of the side view's characters.
   Travel is the clock: a stride of D pixels has D frames, one for each pixel the body advances, so the foot on the ground
   stays on one spot of the floor (test/orbit-gait.test.js). A change of pose blends the joints and lifts a foot that has to move.
   L is a look (orbit/cast.js). Nothing here reads the station's state. */
'use strict';
const OrbitBodies = (() => {
const {INK,mkc,mix,hex,cap,ell,box,poly,Pix,cl}=typeof OrbitPix!=='undefined'?OrbitPix:require('./pix.js');
const SW=108,SH=132,CX=50,GY=126,TAU=Math.PI*2;
const lerp=(a,b,t)=>typeof a==='number'?a+(b-a)*t:Array.isArray(a)?a.map((v,i)=>lerp(v,b[i],t)):Object.fromEntries(Object.keys(b).map(k=>[k,a[k]===undefined?b[k]:lerp(a[k],b[k],t)]));
const sm=t=>t*t*(3-2*t),mod=(a,n)=>((a%n)+n)%n;
/* two bones from a to b; dir 1 bends toward the front (knee), -1 toward the back (elbow) */
const ik=(ax,ay,bx,by,l,dir,m=l)=>{let dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||.01;const M=l+m-.02;if(d>M){dx*=M/d;dy*=M/d;d=M}const u=(l*l-m*m+d*d)/(2*d),h=Math.sqrt(Math.max(0,l*l-u*u));return[ax+dx*u/d+dy/d*h*dir,ay+dy*u/d-dx/d*h*dir,ax+dx,ay+dy]};
const rot=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
/* one foot through one stride. x is relative to the hip, y is height above the floor, a tilts the foot (+ = heel up) */
function step(p,S,duty,lift,roll=1,F=5.5){
  p=mod(p,1);const HS=-.34*roll,TO=.8*roll,flat=u=>S/2-S*u;
  const st=u=>{const x=flat(u);if(u<.14){const a=HS*(1-u/.14),q=rot(2.6,-2.6,a);return[x-2.6+q[0],-q[1]-2.6,a]}if(u>.6){const a=TO*sm((u-.6)/.4),q=rot(-F,-2.6,a);return[x+F+q[0],-q[1]-2.6,a]}return[x,0,0]};
  if(p<duty)return st(p/duty);
  const u=(p-duty)/(1-duty),A=st(1),B=st(0),e=sm(u);return[lerp(A[0],B[0],e),lerp(A[1],B[1],u)+Math.sin(Math.PI*Math.pow(u,.8))*lift,lerp(A[2],B[2],sm(cl(u*1.25,0,1)))];
}
const dim=c=>mix(c,'#17114a',.3);
class Body extends Pix{constructor(){super(SW,SH);this.J=[]}
  bone(...p){this.J.push(p);return this}
  done(){this.out0();let a=SW,b=SH,c=-1,d=-1;for(let y=0;y<SH;y++)for(let x=0;x<SW;x++)if(this.d[(y*SW+x)*4+3]){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}if(c<0)return null;const w=c-a+1,h=d-b+1,k=mkc(w,h);k.getContext('2d').putImageData(new ImageData(this.d,SW,SH),-a,-b);return{c:k,x:a-CX,y:b-GY,J:this.J}}
  out0(){const{w,h,d}=this,q=hex(INK),L=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(d[i*4+3]>130)continue;if((x&&d[i*4-1]>200)||(x<w-1&&d[i*4+7]>200)||(y&&d[(i-w)*4+3]>200)||(y<h-1&&d[(i+w)*4+3]>200))L.push(i)}for(const i of L)this.set(i,q)}}
const layer=f=>{const P=new Body;f(P);return P.done()};

/* ================= two-legged bodies ================= */
function build(L){if(L.B)return L.B;const s=L.s||1,B={s,LL:(L.ll||(L.fat?22:26))*s,TL:(L.tl||(L.fat?19:18))*s,lw:(L.thin?2.3:L.fat?4.3:3)*Math.sqrt(s),aw:(L.thin?1.9:L.fat?3.7:2.5)*Math.sqrt(s),tw:(L.thin?5.2:L.fat?9:6.8)*Math.sqrt(s),al:(L.fat?9.4:10)*s};
  B.seat=Math.max(25,43.5-B.TL);B.fwd=Math.max(0,(1-s)*14);const g={duty:.62,stride:.86,lift:4.5,sway:.55,bounce:1,roll:1,...L.gait};B.g=g;B.fs=Math.sqrt(s);
  B.D={walk:Math.round(B.LL*g.stride/g.duty),run:Math.round(B.LL*(g.rs||.92)/.36)};
  if(L.legs)B.D={walk:32,run:48};
  B.v={walk:B.D.walk*(g.cad||.98),run:B.D.run*(g.rcad||1.45)};return L.B=B}
const HP={ // pose: frame count, and joints for frame k. Everything is relative to the floor point under the body
 stand(L,B){return{h:[0,-B.LL*.985-2.6],n:.6,nf:[-3.6*B.fs,0,0],ff:[4*B.fs,0,0],nh:[-1.5*B.s,18.6*B.s],fh:[4*B.s,18.2*B.s],br:0,tl:0}},
 idle(L,B,k,n){const o=HP.stand(L,B),t=k/n*TAU;o.br=Math.sin(t)*.7;o.h[0]=Math.sin(t)*.5;o.h[1]+=.25-Math.cos(t)*.25;o.nh[0]+=Math.sin(t-.6)*.6;o.fh[0]+=Math.sin(t-.6)*.5;return o},
 walk(L,B,k,n){const p=k/n,g=B.g,S=n*g.duty,a=step(p,S,g.duty,g.lift*B.s,g.roll,5*B.fs),b=step(p+.5,S,g.duty,g.lift*B.s,g.roll,5*B.fs);
  let y=B.LL*.975;for(const f of[a,b]){const st=f[1]<3.2;if(st)y=Math.min(y,Math.sqrt(Math.max(1,(B.LL*.992)**2-(f[0]-1)**2))+f[1])}y-=(1-g.bounce)*0;
  const w=Math.cos(p*TAU),th=-w*g.sway,arm=t=>{const f=.22+Math.max(0,t)*.75;return[Math.sin(t)*B.al+Math.sin(t+f)*B.al,(Math.cos(t)+Math.cos(t+f))*B.al]};
  return{h:[1,-y-2.6],n:2.4+(g.lean||0),nf:a,ff:b,nh:arm(th),fh:arm(-th),br:-.4*Math.cos(p*2*TAU)*g.bounce,tl:0}},
 run(L,B,k,n){const p=k/n,d=.36,S=n*d,a=step(p,S,d,9*B.s,B.g.roll,5*B.fs),b=step(p+.5,S,d,9*B.s,B.g.roll,5*B.fs);
  const air=Math.cos((p-d/2)*2*TAU);let y=B.LL*.93-air*2.1*B.s;for(const f of[a,b])if(f[1]<3)y=Math.min(y,Math.sqrt(Math.max(1,(B.LL*.99)**2-(f[0]-3)**2))+f[1]);
  const w=Math.cos(p*TAU),arm=t=>{const f=1.55+.25*Math.sin(t);return[Math.sin(t)*B.al+Math.sin(t+f)*B.al,(Math.cos(t)+Math.cos(t+f))*B.al]};
  return{h:[3,-y-2.6],n:6.4,nf:a,ff:b,nh:arm(-w*.95-.15),fh:arm(w*.95-.15),br:0,tl:0}},
 sit(L,B,k,n){const t=k/n*TAU,x=-3+Math.min(15,B.LL*.55),y=Math.max(0,19.2-B.LL*.74);return{h:[-3,-22],n:-.8,nf:[x,y,0],ff:[x+3,y,0],nh:[10*B.s,12*B.s+Math.sin(t)*.4],fh:[12*B.s,11.4*B.s],br:Math.sin(t)*.7,tl:0}},
 perch(L,B,k,n){const o=HP.sit(L,B,k,n),h=B.seat,x=-3+B.LL*.5+B.fwd,y=Math.max(0,h-2.8-B.LL*.66);o.h=[-3+B.fwd,-h];o.nf=[x,y,0];o.ff=[x+3,y,0];o.n=.4;return o},
 type(L,B,k,n){const o=HP.perch(L,B,0,n),t=k/n*TAU,sx=o.h[0]+2,sy=o.h[1]-B.TL+4.6;o.n=2.6;const w=q=>Math.max(0,Math.sin(q));o.nh=[20+Math.sin(t)*1.6-sx,-37-w(t*3)*2.2-sy];o.fh=[23+Math.cos(t*2)*1.4-sx,-37-w(t*3+2.4)*2.2-sy];o.br=Math.sin(t)*.5;return o},
 use(L,B,k,n){const o=HP.stand(L,B),t=k/n*TAU;o.n=2.6;o.nf[0]-=2;o.ff[0]+=2;o.nh=[(15+Math.sin(t)*2.4)*B.s,(5+Math.sin(t*2)*3)*B.s];o.fh=[(17+Math.cos(t)*2)*B.s,(8+Math.cos(t*2+1)*3)*B.s];return o},
 talk(L,B,k,n){const o=HP.stand(L,B),t=k/n*TAU;o.h[0]=Math.sin(t)*1.1;o.n=1.6+Math.sin(t)*1.2;o.nh=[(10+Math.sin(t*2)*3.4)*B.s,(5+Math.cos(t*2+.5)*4)*B.s];o.fh=[(9+Math.sin(t+2)*2.6)*B.s,(11+Math.cos(t+1)*3)*B.s];o.br=Math.sin(t*2)*.5;return o},
 think(L,B,k,n){const o=HP.stand(L,B),t=k/n*TAU;o.nh=[9*B.s,(1.5+Math.sin(t)*.7)*B.s];o.fh=[6*B.s,10*B.s];o.n=1.2;o.tl=1;o.br=Math.sin(t)*.6;return o},
 wave(L,B,k,n){const o=HP.stand(L,B),t=k/n*TAU;o.nh=[(15.5+Math.sin(t*2)*3)*B.s,(-11+Math.sin(t*2)*2)*B.s];o.n=-.4;o.br=Math.sin(t)*.5;return o},
 cheer(L,B,k,n){const o=HP.stand(L,B),p=k/n,j=Math.max(0,Math.sin(p*TAU)),c=Math.max(0,-Math.sin(p*TAU));o.h[1]+=c*4-j*7;o.nf=[-4,j*7,j*.45];o.ff=[5,j*7,j*.45];o.nh=[(-9-j*3)*B.s,(-15*j+7*c+3*(1-j))*B.s];o.fh=[(13+j)*B.s,(-14*j+6*c+2*(1-j))*B.s];return o},
 kneel(L,B,k,n){const t=k/n*TAU,h=-Math.max(9,B.LL*.52);return{h:[-2,h-2],n:7,nf:[-9*B.s,4.4*B.s,1.05],ff:[8*B.s,0,0],nh:[(12+Math.sin(t*2)*2.6)*B.s,(14+Math.cos(t*2))*B.s],fh:[9*B.s,15*B.s],br:Math.sin(t)*.4,tl:.6}}
};
function drawHum(L,o){
  const B=build(L),{s,LL,TL,lw,aw,tw,al}=B,X=v=>CX+v,Y=v=>GY+v,hx=X(o.h[0]),hy=Y(o.h[1]),nx=hx+o.n,ny=hy-TL-o.br,sx=nx-.6,sy=ny+4.6;
  const arm=(P,h,far,low)=>{const c=far?dim(L.suit):L.suit,x=sx+(far?2.6:-1.4),y0=sy+(low?7:0),j=ik(x,y0,x+h[0],y0+h[1],al,-1),st=L.steel&&!far,m=st?'#9aa6d8':c,sk=L.skin||L.shell||'#ccd',g=L.h==='dome'?L.trim:sk;
    P.bone([x,y0],[j[0],j[1]],[j[2],j[3]]);P.p(cap(x,y0,j[0],j[1],aw+.6,aw),m);P.p(cap(j[0],j[1],j[2],j[3],aw+.1,aw-.5),m);if(L.fat||st)P.p(ell(j[0],j[1],aw+.4),st?L.trim:m);
    P.p(cap(j[0]*.35+j[2]*.65,j[1]*.35+j[3]*.65,j[0]*.1+j[2]*.9,j[1]*.1+j[3]*.9,aw+.4),far?dim(L.trim):L.trim);const ux=(j[2]-j[0])/al,uy=(j[3]-j[1])/al;
    if(L.claw)for(const q of[-1,1])P.p(cap(j[2],j[3],j[2]+ux*5-uy*q*2.6,j[3]+uy*5+ux*q*2.6,2,1.2),far?'#5f679a':'#8a92c4');else{P.p(cap(j[2],j[3],j[2]+ux*2.4,j[3]+uy*2.4,aw*.95,aw*.75),far?dim(g):g)}};
  const leg=(P,f,far)=>{const c=far?dim(L.pants):L.pants,b=far?dim(L.boot):L.boot,x=hx+(far?1.6:-1.2),fx=X(f[0])+(far?1.2:-.8),fy=Y(-f[1]);
    if(L.digi){const q=rot(-4.6*s,-8.4*s,f[2]*.55),kx=fx+q[0],ky=fy-1.6+q[1],l=(LL-5.4*s)/2,j=ik(x,hy,kx,ky,l,1);P.bone([x,hy],[j[0],j[1]],[j[2],j[3]],[fx,fy-1.6]);P.p(cap(x,hy,j[0],j[1],lw+1.6,lw+.2),c);P.p(cap(j[0],j[1],j[2],j[3],lw+.2,lw-.9),c);P.p(cap(j[2],j[3],fx,fy-1.8,lw-.6,lw-.8),b);for(const d of[6.4,3.4])P.p(cap(fx,fy-1.7,fx+d,fy-1.3,1.7,1),b);P.p(cap(fx,fy-1.8,fx-2.6,fy-1.2,1.3,.8),b);return}
    const ax=fx,ay=fy-2.8,j=ik(x,hy,ax,ay,LL/2,1);P.bone([x,hy],[j[0],j[1]],[j[2],j[3]]);const A=[j[2],j[3]];
    P.p(cap(x,hy,j[0],j[1],lw+1.1,lw+.1),c);P.p(cap(j[0],j[1],j[0]*.55+A[0]*.45,j[1]*.55+A[1]*.45,lw+.1,lw+.2),c,undefined,{soft:1});P.p(cap(j[0]*.6+A[0]*.4,j[1]*.6+A[1]*.4,A[0],A[1],lw+.2,lw-.7),c,undefined,{soft:1});
    if(L.plate||L.h==='dome'||L.mech)P.p(ell(j[0]+.5,j[1],lw+.7),far?dim(L.trim):L.trim);
    const F=B.fs*(L.fat?1.2:1),h=rot(-2.2*F,1,f[2]),t=rot(5*F,1.5,f[2]);P.bone([A[0]+h[0],A[1]+h[1]],[A[0]+t[0],A[1]+t[1]]);P.p(cap(A[0],A[1]-1.4*F,A[0]+h[0]*.6,A[1]+h[1]*.4,lw+.2,lw),b);P.p(cap(A[0]+h[0],A[1]+h[1]-.6,A[0]+t[0],A[1]+t[1]-.3,2.5*F,1.7*F),b,undefined,{soft:1})};
  const v=o.v||0,back=layer(P=>{
    arm(P,o.fh,1);if(L.arms4)arm(P,[o.fh[0]*.7+3,o.fh[1]*.5+4],1,1);
    if(L.legs==='hover'){P.p(poly([hx-7,hy-1],[hx+8,hy-1],[hx+4-v*3,hy+9],[hx-3-v*3,hy+9]),dim(L.suit),4);P.p(cap(hx-3-v*3,hy+10,hx+4-v*3,hy+10,2),L.trim);P.t(poly([hx-3-v*3,hy+12],[hx+4-v*3,hy+12],[hx+2-v*7,GY-1],[hx-1-v*7,GY-1]),'#7fe4ff',.45)}
    else if(L.legs==='wheel'){const wx=CX-v*2;P.p(cap(hx,hy,wx,GY-10,3),'#565d92');P.p(ell(wx,GY-9.5,9),'#3b3f72');P.p(ell(wx,GY-9.5,5.6),L.trim);for(let i=0;i<3;i++){const q=rot(3.4,0,(o.wa||0)+i*2.09);P.r(wx+q[0]-1,GY-10.5+q[1],2,2,'#4a4f88')}P.p(cap(hx-4,hy+1,hx+5,hy+1,3),L.suit)}
    else if(L.legs==='squid'){for(let i=5;i>=0;i--){const f=o.tn[i],a=hx-6+i*2.6,far=i%2;const mx=(a+X(f[0]))/2+(f[0]>o.h[0]?3:-3),my=(hy+GY-f[1])/2-3;P.p(cap(a,hy+1,mx,my,3.4,2.6),far?dim(L.pants):L.pants);P.p(cap(mx,my,X(f[0]),Y(-f[1]-1.4),2.6,1.5),far?dim(L.pants):L.pants,undefined,{soft:1});P.p(ell(X(f[0])+1,Y(-f[1]-1.4),2,1.4),far?dim(L.boot):L.boot)}}
    else{leg(P,o.ff,1);leg(P,o.nf,0)}
    if(L.tailH){let x=hx-tw,y=hy;for(let i=0;i<7;i++){const a=2.5+i*.16+Math.sin((o.tw||0)+i*.6)*.18,X2=x+Math.cos(a)*3.4,Y2=y+Math.sin(a)*3.4*(i>3?-.7:.8);P.p(cap(x,y,X2,Y2,3.2-i*.3,2.9-i*.3),L.skin,undefined,{soft:1});x=X2;y=Y2}}
    if(L.pack)P.p(box(nx-tw-8,ny+2,9,TL-3,3),dim(L.trim),3).r(nx-tw-6,ny+6,2,5,'#6fe4ff');
    P.p(cap(nx,ny+3,nx+1+o.tl,ny-(L.neck||4),L.thin?1.8:2.8),L.skin?dim(L.skin):'#4a5078');P.bone([hx,hy],[nx,ny+3],[nx+1,ny-6]);
    const T=L.suit;if(!L.legs)P.p(cap(hx-tw*.35,hy,hx+tw*.3,hy,tw*.68),L.pants);P.p(poly([nx-tw+1,ny+1.5],[nx+tw-2,ny+1],[nx+tw,ny+6],[hx+tw-2,hy+1],[hx-tw+1,hy+1],[nx-tw-.5,ny+6]),T,tw*.85);
    if(L.coat&&!L.legs){const c=L.coat,f=o.nf[0],bk=Math.min(o.nf[0],o.ff[0]),sit=o.h[1]>-LL*.8;if(sit)P.p(poly([hx-tw,hy-5],[hx+tw-3,hy-4],[hx+8,hy+3],[hx-tw+1,hy+7]),c,4);else P.p(poly([hx-tw,hy-5],[hx+tw-3,hy-5],[hx+tw-1+Math.max(0,f)*.22,hy+12*s],[hx-tw-1+bk*.3,hy+13*s]),c,5);P.p(poly([nx-tw,ny+2],[nx-1,ny+1],[hx-1,hy],[hx-tw,hy]),c,5)}
    if(L.shell||L.h==='dome'){P.p(box(nx-1+(L.fat?1:0),ny+6,8,6,1.5),mix(T,'#0e0a32',.45),2);P.r(nx+1,ny+8,2,2,L.trim);P.r(nx+4,ny+8,2,1,'#ff8fae');P.r(nx+4,ny+10,2,1,'#8fffd0')}else{P.r(nx+1,ny+3,1,TL-6,mix(T,INK,.45));P.r(nx+2,ny+3,2,TL-6,L.trim);P.r(nx+5,ny+6,2,2,mix(T,'#fff',.6))}
    P.r(hx-tw+2,hy-1,tw*2-3,2,mix(T,INK,.6));P.r(hx+1,hy-1,3,2,L.trim);if(L.plate)P.p(ell(sx+3,sy-1,4.4,3.3),dim(L.trim))});
  const front=layer(P=>{if(L.arms4)arm(P,[o.nh[0]*.8+3,o.nh[1]*.45+3],0,1);arm(P,o.nh,0);if(L.plate)P.p(ell(sx-2,sy-1,5.2,3.9),L.trim)});
  return{back,front,head:[Math.round(nx+1+o.tl-CX),Math.round(ny-(L.neck?L.neck+6:L.h==='dome'?12:10)-GY)]};
}
/* Faces. E is the expression: b blink, x/y where the eyes look, m mood, o mouth open, e ears (-1 back .. 1 forward) */
let E={b:0,x:0,y:0,m:'',o:0,e:0};
const shut=()=>E.b||E.m==='sleep';
function eye(P,x,y,w=3,h=4,o={}){const c=o.c||'#fff',p=o.p||INK,X=Math.round(x-w/2),wow=E.m==='wow'?1:0;let Y=Math.round(y-h/2)-wow,H=h+wow*1;
  if(shut()){P.r(X,Math.round(y),w,1,o.l||INK);if(E.m==='sleep')P.r(X+(w>>1)-1,Math.round(y)+1,Math.max(1,w-2),1,o.l||INK);return}
  if(E.m==='happy'){P.r(X,Math.round(y),1,1,p);P.r(X+1,Math.round(y)-1,w-1,1,p);P.r(X+w,Math.round(y),1,1,p);return}
  if(E.m==='focus'){Y+=1;H-=1}P.r(X,Y,w,H,c);const pw=Math.max(1,w-(w>3?2:1)),ph=Math.max(2,H-1);P.r(X+cl(E.x+(w-pw>1?1:E.x>0?1:0),0,w-pw),Y+cl(E.y+(H-ph>>1)+(H>ph?1:0),0,H-ph),pw,ph,p);if(H>3)P.r(X+cl(E.x+(w-pw>1?1:E.x>0?1:0),0,w-pw),Y+(E.y>0?1:0),1,1,'#fff');
  if(E.m==='focus')P.r(X-1,Y-1,w+2,1,o.l||INK);if(E.m==='sad')P.r(X-1,Y-1,w,1,o.l||INK)}
function mouth(P,x,y,w=4,c='#5a2438'){if(E.o){P.r(x,y-1,w,3,c);P.r(x+1,y+1,w-2,1,'#e87a8c');return}if(E.m==='wow'){P.r(x+(w>>1)-1,y-1,2,3,c);return}if(E.m==='happy'){P.r(x,y,w,1,c);P.r(x-1,y-1,1,1,c);P.r(x+w,y-1,1,1,c);return}if(E.m==='sad'){P.r(x,y,w,1,c);P.r(x-1,y+1,1,1,c);return}P.r(x,y,w,1,c)}
const brow=(P,x,y,c)=>{const d=E.m==='wow'?-2:E.m==='happy'?-1:E.m==='focus'?1:0;P.r(x,y+d,3,1,c);if(E.m==='sad')P.r(x,y+1,1,1,c)};
const HEAD={
 human(P,x,y,L){const s=L.skin,H=L.hair,w=E.e;
  if(H&&L.hs==='tail')P.p(cap(x-7,y-3,x-13-w,y+9-Math.abs(w)*2,3.6,1.6),H);if(H&&L.hs==='bob')P.p(ell(x-3,y+1,9,10),dim(H));if(H&&L.hs==='long')P.p(cap(x-5,y-2,x-7-w,y+13,6,3.6),dim(H));
  P.p(ell(x+1,y,8,8.8),s,6);P.p(ell(x+8,y+2,1.6,1.8),s,2,{soft:1});eye(P,x+3.5,y+.5,3,4,{p:L.eye||'#23365e'});eye(P,x+7.5,y+.5,2,4,{p:L.eye||'#23365e'});brow(P,x+2,y-3,mix(H||s,INK,.35));brow(P,x+6,y-3,mix(H||s,INK,.35));
  if(E.m==='happy'){P.r(x+1,y+3,2,1,mix(s,'#ff6f8a',.45))}
  if(L.beard)P.p(poly([x-6,y+2],[x-2,y+4],[x+8,y+4],[x+7,y+9],[x+2,y+11],[x-4,y+8]),H,3);mouth(P,x+4,y+5,4,mix(s,'#5a1838',.75));
  if(H){P.p(poly([x-8,y+3],[x-9,y-5],[x-4,y-11],[x+4,y-11],[x+8,y-6],[x+7,y-4],[x,y-5],[x-3,y-2],[x-4,y+3]),H,4);if(L.hs==='quiff')P.p(cap(x-1,y-9,x+8,y-11,3.5,2),H);if(L.hs==='bob'){P.p(cap(x-6,y-4,x-7-w*.6,y+7,3.6,3),H);P.r(x+1,y-6,7,2,H)}
   if(L.hs==='spike')for(let i=0;i<4;i++)P.p(poly([x-8+i*4,y-7],[x-8+i*4.4,y-15+Math.abs(i-1.5)],[x-3+i*4,y-7]),H,2);if(L.hs==='crop')P.r(x-5,y-10,9,1,mix(H,'#fff',.35));if(L.hs==='puff')for(const[a,b,r]of[[-7,-6,5],[-1,-11,6],[5,-8,4.6],[-8,0,4]])P.p(ell(x+a,y+b,r),H);if(L.hs==='long')P.p(cap(x-7,y-3,x-8-w,y+8,3,2.4),H)}
  P.p(ell(x-3,y+1,1.8,2.4),s,2);
  if(L.visor){P.p(box(x-1,y-3,11,6,2.5),L.visor,2);P.r(x+1,y-2,6,1,'#fff');P.r(x-6,y-1,5,2,'#33305e');if(!shut()){P.r(x+3+E.x,y-1+E.y,2,E.m==='happy'?1:2,mix(L.visor,INK,.7));P.r(x+7+E.x,y-1+E.y,2,E.m==='happy'?1:2,mix(L.visor,INK,.7))}}
  if(L.phones){P.p(cap(x-5,y-10,x+3,y-12,1.6),'#dfe4ff');P.p(cap(x-4,y-10,x-3,y-1,1.6),'#dfe4ff');P.p(ell(x-3,y+1,4,5),L.phones);P.p(ell(x-3,y+1,1.8,2.4),mix(L.phones,INK,.5))}
  if(L.mic){P.p(ell(x-3,y+1,3,3.4),L.mic);P.r(x-1,y+4,5,1,'#c9d2f5');P.r(x+3,y+7,2,2,L.mic)}
  if(L.implant){P.r(x-6,y-2,4,2,'#9aa6d8');P.r(x-6,y-2,2,1,L.implant)}},
 dome(P,x,y,L){P.p(ell(x,y+1,13,12.5),L.helm||'#dfe4f7',6);P.f(ell(x+2,y+1,10.4,9.8),'#141338');
  if(L.inside==='fish'){const w=E.e;P.t(ell(x+2,y+1,10.4,9.8),'#1f7fb0',.8);P.p(poly([x-7,y-3+w],[x-3,y],[x-7,y+5+w]),L.skin2);P.p(ell(x+2,y+1,6.5,5.4),L.skin);P.p(poly([x-1,y-4],[x+2,y-8],[x+5,y-3]),L.skin2);P.p(cap(x-1,y+2,x-3,y+4+w,1.5,1),L.skin2);eye(P,x+5.5,y,4,4);mouth(P,x+6,y+4,2);P.r(x+9,y-5-w,1,1,'#d8fbff');P.r(x+7,y-7+w,2,2,'#a9ecff')}
  else if(L.inside==='mirror'){P.p(ell(x+2,y+1,10.4,9.8),L.glass,8);P.t(poly([x-5,y+5],[x+9,y-1],[x+11,y+2],[x-2,y+9]),'#fff',.18);if(!shut()){const h=E.m==='happy'?1:E.m==='wow'?4:3;P.r(x+2+E.x,y+E.y,2,h,'#eafcff');P.r(x+7+E.x,y+E.y,2,h,'#eafcff')}else{P.r(x+1,y+1,3,1,'#eafcff');P.r(x+6,y+1,3,1,'#eafcff')}}
  else{P.p(ell(x+2,y+2,7,7.6),L.skin,5);if(L.hair)P.p(poly([x-6,y+1],[x-4,y-6],[x+5,y-7],[x+8,y-2],[x+2,y-3],[x-3,y]),L.hair,3);eye(P,x+4,y+1.5,3,4);eye(P,x+8,y+1.5,2,4);mouth(P,x+5,y+6,3)}
  P.t(cap(x-4,y-4,x,y-7,1.4),'#fff',.75);P.r(x-6,y,1,3,'#fff',.5);P.p(cap(x-7,y+12,x+8,y+12,2.4),L.trim);P.p(ell(x-10,y+2,2.6,4),L.trim)},
 grey(P,x,y,L){P.p(poly([x-11,y-6],[x-6,y-14],[x+4,y-14],[x+10,y-7],[x+9,y],[x+4,y+7],[x,y+7],[x-7,y]),L.skin,8);if(shut()){P.r(x-1,y-2,4,1,INK);P.r(x+5,y-2,4,1,INK)}else{const h=E.m==='wow'?4.8:E.m==='focus'||E.m==='happy'?2.8:4;P.f(ell(x+1,y-3,2.8,h),'#12102e');P.f(ell(x+7,y-3,2.2,h),'#12102e');P.r(x+E.x,y-5+E.y,1,2,'#c8f2ff');P.r(x+7+E.x,y-5+E.y,1,2,'#c8f2ff')}mouth(P,x+3,y+4,3,INK);for(const d of[-7,-4])P.r(x+d,y-9,2,1,L.spot)},
 eye(P,x,y,L){const w=E.e;P.p(ell(x,y-2,11,11),L.skin,9);for(let i=0;i<3;i++)P.p(cap(x-6+i*4,y-11,x-9+i*5-w,y-17+Math.abs(w),1.6,2.2),L.spot);if(shut()||E.m==='happy'){P.r(x-3,y-2-(E.m==='happy'?1:0),13,2,mix(L.skin,INK,.5));if(E.m==='happy'){P.r(x-4,y-1,2,2,mix(L.skin,INK,.5));P.r(x+9,y-1,2,2,mix(L.skin,INK,.5))}}else{const h=E.m==='wow'?7.6:6.6;P.f(ell(x+3,y-2,6.4,h),'#f4f6ff');P.f(ell(x+4.4+E.x*2,y-2+E.y*2,3.8,4.2),L.iris);P.f(ell(x+5+E.x*2,y-2+E.y*2,1.8,2.4),INK);P.r(x+4+E.x,y-5,2,2,'#fff');if(E.m==='focus')P.p(poly([x-4,y-9],[x+10,y-9],[x+10,y-5],[x-4,y-5]),mix(L.skin,INK,.12),2,{soft:1})}mouth(P,x+3,y+7,4,INK)},
 antenna(P,x,y,L){for(const d of[-4,3]){const w=E.e*2+(E.m==='sad'?-3:0);P.p(cap(x+d,y-7,x+d*1.8+w,y-16+Math.abs(w)*.6,1.1),dim(L.skin));P.p(ell(x+d*1.8+w,y-17+Math.abs(w)*.6,2.4),L.spot)}P.p(ell(x,y,9.5,8.8),L.skin,7);P.p(ell(x+3,y+4,6,4),mix(L.skin,'#fff1d8',.35),4,{soft:1});eye(P,x+1.5,y-1.5,5,5);eye(P,x+7,y-1.5,4,5);mouth(P,x+3,y+5,4,'#5a1f3a');P.r(x-6,y-4,2,2,L.spot);P.r(x-7,y,2,2,L.spot)},
 bird(P,x,y,L){const u=E.m==='wow'?1.25:E.e<0||E.m==='sad'?.72:1;for(let i=0;i<4;i++)P.p(cap(x-3+i*1.4,y-5,x-13+i*5-E.e,y-5-(9+i*1.2)*u,2.4,1),i%2?L.spot:L.crest);P.p(ell(x,y,8,8.4),L.skin,6);if(E.o)P.p(poly([x+4,y+3],[x+12,y+8],[x+4,y+7]),mix(L.beak,INK,.25),2);P.p(poly([x+5,y-2],[x+15,y+3-E.o],[x+5,y+6-E.o*2]),L.beak,3);if(!E.o)P.r(x+7,y+3,6,1,mix(L.beak,INK,.6));eye(P,x+3,y-2,5,6)},
 crystal(P,x,y,L){const f=(p,c)=>P.f(poly(...p),c),c=L.skin;f([[x-9,y-3],[x-3,y-16],[x+1,y+8]],mix(c,'#fff',.55));f([[x-3,y-16],[x+4,y-14],[x+3,y],[x+1,y+8]],c);f([[x+4,y-14],[x+10,y-4],[x+1,y+8],[x+3,y]],mix(c,'#1b1450',.35));f([[x-9,y-3],[x-6,y+4],[x+1,y+8]],mix(c,'#1b1450',.2));f([[x-3,y-16],[x+4,y-14],[x+3,y],[x-1,y-3]],mix(c,'#fff',.25));eye(P,x+2,y-2,3,4,{c:'#eafcff'});eye(P,x+7,y-2,2,4,{c:'#eafcff'});mouth(P,x+2,y+3,3,INK)},
 crt(P,x,y,L){const w=E.e;P.p(cap(x-7,y-10,x-9-w,y-17,1),'#c9d2f5');P.p(box(x-11,y-10,22,18,4),L.shell,4);P.f(box(x-4,y-7,13,12,2.5),'#0d1a38');screenFace(P,x-1,y-2,L.eye);P.r(x-3,y-6,4,1,'#9fd8ff',.6);for(let i=0;i<3;i++)P.r(x-9,y-5+i*3,3,1,mix(L.shell,INK,.55));P.p(ell(x-9-w,y-18,1.8),L.eye)},
 dial(P,x,y,L){P.p(ell(x,y-1,11.5),L.shell,5);P.f(ell(x+2,y-1,8),'#101b3d');for(let i=0;i<12;i++){const a=i/12*TAU;P.r(x+1.5+Math.cos(a)*6.6,y-1.5+Math.sin(a)*6.6,1,1,i%3?'#6f86c4':'#fff')}screenFace(P,x-1,y-2,L.eye);P.p(box(x-4,y-15,8,4,1.5),L.trim)},
 lens(P,x,y,L){P.p(box(x-12,y-8,18,15,3),L.shell,3);P.p(box(x+4,y-6,6,11,2),'#444a78',2);P.p(ell(x+10,y-.5,4.5,6.4),'#2a2d58');const h=shut()?.8:E.m==='wow'?5.4:E.m==='focus'?3:4.2;P.f(ell(x+11,y-.5,2.8,h),L.eye);if(h>1)P.r(x+10+E.x,y-2+E.y,1,2,'#fff');P.p(cap(x-8,y-11-(E.m==='wow'?2:0),x-1,y-11-(E.m==='wow'?2:0),3),L.trim);P.r(x-10,y-5,2,2,E.o?'#ffd0d8':'#ff6b8a');for(const j of[2,4])P.r(x-10,y+j,E.o?6:8,1,mix(L.shell,INK,.5))},
 captain(P,x,y,L){P.p(poly([x+5,y-12],[x-2,y-17],[x-11,y-14],[x-11,y-3],[x-7,y-9],[x-1,y-12]),L.trim,3);P.p(poly([x-9,y-8],[x-3,y-13],[x+6,y-12],[x+10,y-5],[x+9,y+5],[x+4,y+9],[x-4,y+9],[x-9,y+3]),L.shell,6);P.p(poly([x-1,y-5],[x+10,y-6],[x+10,y+1],[x+2,y+2]),'#14204a',2);if(shut())P.r(x+2,y-1,7,1,L.eye);else for(const d of[2,7]){const h=E.m==='happy'?1:E.m==='wow'?4:E.m==='focus'?2:3;P.r(x+d+E.x,y-3+E.y,d>5?2:3,h,L.eye);if(E.m==='happy')P.r(x+d+E.x-1,y-2,1,1,L.eye)}mouth(P,x+3,y+5,4,mix(L.shell,INK,.6));P.p(ell(x-5,y+1,3),L.trim)},
 heavy(P,x,y,L){P.p(box(x-10,y-6,21,16,5),L.shell,5);P.f(box(x-1,y-3,12,6,2),'#1a1433');if(shut())P.r(x+1,y,9,1,L.eye);else for(const d of[1,6]){const h=E.m==='happy'?1:E.m==='wow'?5:3;P.r(x+d+E.x,y-1-(h>3?1:0)+E.y,3,h,L.eye)}for(let i=0;i<4;i++)P.r(x+i*2,y+6-(E.o&&i%2?1:0),1,3,mix(L.shell,INK,.6));P.p(box(x-7,y-10,10,5,2),L.trim);P.p(cap(x-9,y-4,x-9,y+4,2),L.trim)},
 blob(P,x,y,L){for(const[d,q]of[[-4,-1],[5,1]]){const w=E.e+q*(E.m==='wow'?1:0);P.p(cap(x+d,y+3,x+d*1.3+w,y-9,2.2,1.8),L.skin);P.p(ell(x+d*1.3+w,y-10,4.6),L.skin);eye(P,x+d*1.3+w+1,y-10,5,5)}P.p(ell(x,y+5,10,7.4),L.skin,6);mouth(P,x+3,y+6,5,mix(L.skin,INK,.7))}
};
function screenFace(P,x,y,c){const h=shut()?1:E.m==='wow'?5:E.m==='focus'?3:4,m=E.m;for(const d of[0,6]){if(m==='happy'&&!E.b){P.r(x+d+E.x-1,y+1,1,1,c);P.r(x+d+E.x,y,2,1,c);P.r(x+d+E.x+2,y+1,1,1,c)}else P.r(x+d+E.x,y+(4-h)/2-1+E.y,2,h,c)}if(E.o||m==='wow')P.r(x+2,y+4,4,3,c);else if(m==='sad'){P.r(x+2,y+4,4,1,c);P.r(x+1,y+5,1,1,c);P.r(x+6,y+5,1,1,c)}else{P.r(x+2,y+5,4,1,c);P.r(x+1,y+4,1,1,c);P.r(x+6,y+4,1,1,c)}}
/* ================= four-legged bodies ================= 
   hind leg: hip, knee forward, hock back, paw. Fore leg: shoulder, elbow back, paw. */
function qb(L){if(L.B)return L.B;const h=L.sh,B={h,l:L.len,lw:L.lw||2.2};B.D={walk:Math.round(h*.82/.64),run:Math.round(h*1.05/.34)};B.v={walk:B.D.walk*1.25,run:B.D.run*1.75};return L.B=B}
const QP={
 stand(L,B){const{h,l}=B;return{p:[-l*.5,-h],c:[l*.42,-h*1.02],f:[[-l*.55,0,0],[l*.42,0,0],[-l*.4,0,0],[l*.52,0,0]],hd:[L.nk||7,-(L.nu||9)],ta:0,ar:0}},
 idle(L,B,k,n){const o=QP.stand(L,B),t=k/n*TAU;o.c[1]+=Math.sin(t)*.5;o.p[1]+=Math.sin(t-.5)*.3;o.hd[1]+=Math.sin(t-.8)*.7;return o},
 walk(L,B,k,n){const o=QP.stand(L,B),p=k/n,S=n*.64,F=[[0,-.5],[.25,.46],[.5,-.5],[.75,.46]];o.f=F.map(([q,x])=>{const s=step(p+q,S,.64,B.h*.2,.7,3);return[s[0]+x*B.l,s[1],s[2]]});const a=Math.cos(p*2*TAU);o.p[1]+=a*.7;o.c[1]-=a*.7;o.hd=[o.hd[0]+1+a*.7,o.hd[1]+2+a*.5];o.ta=.1;return o},
 run(L,B,k,n){const o=QP.stand(L,B),p=k/n,S=n*.34,F=[[0,-.46],[.55,.46],[.12,-.46],[.67,.46]],g=Math.sin((p-.1)*TAU),air=Math.cos((p-.42)*TAU);o.f=F.map(([q,x])=>{const s=step(p+q,S,.34,B.h*.36,.9,3);return[s[0]+x*B.l,s[1],s[2]]});o.p=[-B.l*.5+g*2.4,-B.h-air*1.6+1.6];o.c=[B.l*.42-g*1.6,-B.h*1.0+air*1.8+1.2];o.ar=-g*2.6;o.hd=[o.hd[0]+4,o.hd[1]+4-air*1.4];o.ta=.5;return o},
 sit(L,B,k,n){const{h,l}=B,t=k/n*TAU;return{p:[-l*.34,-h*.36],c:[l*.16,-h*1.04-Math.sin(t)*.4],f:[[l*.02,0,0],[l*.3,0,0],[l*.08,0,0],[l*.4,0,0]],hd:[(L.nk||7)-3,-(L.nu||9)-1.5-Math.sin(t-.6)*.5],ta:-.5,ar:-1}},
 work(L,B,k,n){const o=QP.sit(L,B,k,n),t=k/n*TAU;const w=q=>Math.max(0,Math.sin(q));const px=B.l*.16+B.h*.62,py=B.h*.72;o.f[1]=[px+Math.sin(t)*1.2,py+w(t*3)*3.4,-.1];o.f[3]=[px+3.6+Math.cos(t*2)*1.2,py+w(t*3+Math.PI)*3.4,-.1];o.c[0]+=1.6;o.hd=[o.hd[0]+1,o.hd[1]+.8];return o},
 lie(L,B,k,n){const{h,l}=B,t=k/n*TAU,b=L.belly||5.4;return{p:[-l*.42,-b],c:[l*.36,-b-.4-Math.sin(t)*.5],f:[[-l*.12,0,0],[l*.36+h*.84,0,0],[-l*.05,0,0],[l*.36+h*.9,0,0]],hd:[(L.nk||7)+1,-3.2-Math.sin(t)*.4],ta:-.9,ar:-1}},
 sniff(L,B,k,n){const o=QP.stand(L,B),t=k/n*TAU;o.c[1]+=B.h*.2;o.c[0]+=1;o.f[1][0]+=3;o.f[3][0]+=1;o.hd=[(L.nk||7)+4+Math.sin(t)*2.4,B.h*.36+Math.sin(t*3)*.7];o.ta=.35;return o},
 stretch(L,B,k,n){const o=QP.stand(L,B),t=k/n,e=Math.sin(Math.min(1,t)*Math.PI);o.c=[B.l*.36+e*2,-B.h*1.02+e*B.h*.52];o.p[1]-=e*1.5;o.f[1]=[B.l*.42+e*7,0,0];o.f[3]=[B.l*.52+e*8,0,0];o.hd=[(L.nk||7)+e*2,-(L.nu||9)+e*4];o.ta=.6*e;return o},
 talk(L,B,k,n){const o=QP.sit(L,B,k,n),t=k/n*TAU;o.hd[0]+=Math.sin(t*2)*1.2;o.hd[1]+=Math.cos(t*2)*.9;o.f[1]=[B.l*.36,2.6+Math.max(0,Math.sin(t))*3,.2];return o},
 cheer(L,B,k,n){const p=k/n,j=Math.max(0,Math.sin(p*TAU)),o=QP.stand(L,B);o.c[1]-=j*B.h*.55;o.p[1]+=(1-j)*1.2-j*1;o.f[1]=[B.l*.5,j*B.h*.5,.4*j];o.f[3]=[B.l*.6,j*B.h*.56,.4*j];o.hd[1]-=j*1.5;o.ta=.4;return o}
};QP.use=QP.work;QP.perch=QP.sit;QP.type=QP.work;QP.think=QP.sit;QP.wave=QP.talk;QP.kneel=QP.sniff;
function drawQuad(L,o){const B=qb(L),X=v=>CX+v,Y=v=>GY+v,c=L.fur,px=X(o.p[0]),py=Y(o.p[1]),cx=X(o.c[0]),cy=Y(o.c[1]),lw=B.lw,h=B.h,bw=L.bw||5.4;
  const paw=(P,x,y,col)=>P.p(cap(x-1,y-1.7,x+2.4,y-1.4,1.9,1.5),col);
  const hind=(P,f,far)=>{const col=far?dim(c):c,s=far?dim(L.sock||c):L.sock||c,x=px+(far?1.6:0),fx=X(f[0]),fy=Y(-f[1]),q=rot(-h*.13,-h*.3,f[2]*.8),kx=fx+q[0],ky=fy-1+q[1],l=h*.43,j=ik(x,py+1,kx,ky,l,1);P.bone([x,py+1],[j[0],j[1]],[j[2],j[3]],[fx,fy-1]);if(!far)P.p(cap(x,py+1.5,(x+j[0])/2,(py+j[1])/2+1,lw+2.6,lw+1.4),col,undefined,{soft:1});P.p(cap(x,py+1,j[0],j[1],lw+1.6,lw+.4),col,undefined,{soft:1});P.p(cap(j[0],j[1],j[2],j[3],lw+.4,lw-.5),col,undefined,{soft:1});P.p(cap(j[2],j[3],fx-.4,fy-1.8,lw-.5,lw-.7),s,undefined,{soft:1});paw(P,fx,fy,s)};
  const fore=(P,f,far,mid)=>{const col=far?dim(c):c,s=far?dim(L.sock||c):L.sock||c,x=(mid?(px+cx)/2:cx)+(far?1.8:0),y=(mid?(py+cy)/2:cy)+2.4,fx=X(f[0]),fy=Y(-f[1]),l=(h*1.0-2)/2,j=ik(x,y,fx,fy-1.6,l,-1);j[1]=Math.min(j[1],GY-lw-.6);P.bone([x,y],[j[0],j[1]],[j[2],j[3]]);P.p(cap(x,y,j[0],j[1],lw+1.5,lw+.1),col,undefined,{soft:1});P.p(cap(j[0],j[1],j[2],j[3],lw+.1,lw-.6),s===c?col:s,undefined,{soft:1});paw(P,j[2],j[3]+1.6,s)};
  const mids=L.six?[1,3].map(i=>{const a=o.f[i],b=o.f[(i+1)%4];return[(o.p[0]+o.c[0])/2+(a[0]-o.c[0])*-.6+(i===3?1.5:0),b[1],b[2]]}):null;
  const body=layer(P=>{hind(P,o.f[2],1);if(mids)fore(P,mids[1],1,1);fore(P,o.f[3],1);
    const mx=(px+cx)/2,my=(py+cy)/2+o.ar;P.bone([px,py],[mx,my],[cx,cy],[cx+o.hd[0]*.6,cy+o.hd[1]*.6]);
    P.p(cap(cx+1,cy-1,cx+o.hd[0]*.75,cy+o.hd[1]*.75,bw*.78,L.nw||bw*.62),c);P.p(cap(px,py,mx,my,bw,bw*(L.waist||.86)),c,undefined,{soft:1});P.p(cap(mx,my,cx,cy,bw*(L.waist||.86),bw*1.12),c,undefined,{soft:1});P.p(ell(cx+1.5,cy+2.6,bw*.9,bw*.72),L.belly2||mix(c,'#fff',.4),undefined,{soft:1});
    if(L.stripe)for(const t of[.25,.5,.72]){const x=px+(cx-px)*t,y=py+(cy-py)*t;P.r(x,y-bw+1,2,4,L.stripe)}if(L.spots)for(const[t,d]of[[.15,-1],[.4,1],[.62,-2]]){P.p(ell(px+(cx-px)*t,py+(cy-py)*t+d,2.2,1.7),L.spots,2)}
    // working harness
    const vx=mx*.35+cx*.65,vy=my*.35+cy*.65;P.p(cap(vx-3,vy-bw*.35,vx+3,vy-bw*.35,bw*.86),L.suit,4);P.r(vx-3,vy-bw*.5,7,2,L.trim);P.r(vx-2,vy-bw*.5+3,2,2,'#7fe4ff');if(L.pack)P.p(box(vx-7,vy-bw-6,12,8,2.4),L.pack,3).r(vx-5,vy-bw-4,4,2,'#8fffd0');P.p(cap(cx+o.hd[0]*.4-2,cy+o.hd[1]*.35+3.4,cx+o.hd[0]*.4+4.4,cy+o.hd[1]*.35+2,1.5),L.trim);
    if(mids)fore(P,mids[0],0,1);hind(P,o.f[0],0);fore(P,o.f[1],0)});
  return{back:body,head:[Math.round(cx+o.hd[0]+2-CX),Math.round(cy+o.hd[1]-GY)],tail:[px-bw*.7-CX,py-1-GY,o.ta]};
}
/* tails: a chain that follows through. style: cat curls up, dog wags, fox is a brush */
function tail(L,ta,k,wag){const n=L.tl||10,t=k/16*TAU;return layer(P=>{let x=CX,y=GY-40,a=Math.PI+(L.tb||.35)-ta*.7;const sg=L.ts||2.5,lift=L.tc||.16;for(let i=0;i<n;i++){a+=lift*(ta<-.4?-.55:1)+Math.sin(t-i*.55)*(wag?.2:.07);const X=x+Math.cos(a)*sg,Y=y+Math.sin(a)*sg,f=i/(n-1),w=L.brush?1.6+Math.sin(Math.min(1,f*1.12)*Math.PI*.86)*4.4:(L.tw||1.7)*(1-f*.35);P.p(cap(x,y,X,Y,w,w),L.brush&&f>.66?L.tip||'#fff':L.ring&&i%3===2?L.ring:!L.brush&&f>.85&&L.tip?L.tip:L.fur,undefined,{soft:1});x=X;y=Y}if(L.lamp){P.p(ell(x,y,3),L.lamp)}})}
Object.assign(HEAD,{
 cat(P,x,y,L){const e=E.m==='happy'?0:E.m==='wow'?1:E.m==='sleep'||E.m==='sad'?-1:E.e;for(const[d,far]of[[5,1],[-4,0]]){const c=far?dim(L.fur):L.fur;P.p(poly([x+d-3.6,y-3],[x+d-1+e*2,y-12.5+(e<0?3:0)],[x+d+4,y-4]),c,3);if(!far)P.p(poly([x+d-1.6,y-4],[x+d-.6+e*2,y-10+(e<0?3:0)],[x+d+2.4,y-4.4]),'#e8a0b8',2,{soft:1})}
  P.p(ell(x,y,8.6,7.4),L.fur,6);P.p(ell(x+4.6,y+3,4.6,3.2),L.belly2||'#fff',3,{soft:1});if(L.stripe){P.r(x-2,y-7,1,3,L.stripe);P.r(x+1,y-7,1,3,L.stripe)}if(L.lens){P.r(x-7,y-1,4,1,L.trim);P.f(ell(x+1.5,y-.5,4.2),L.trim);P.f(ell(x+1.5,y-.5,3.2),'#cfeeff')}eye(P,x+1.5,y-.5,4,5,{c:L.eye,p:'#101030'});eye(P,x+6.5,y-.5,3,5,{c:L.eye,p:'#101030'});P.r(x+6,y+2,2,1,'#e87a98');mouth(P,x+5,y+4,3);for(const q of[2,4])P.r(x-3-(q>3?1:0),y+q,4,1,'#fff',.55);},
 dog(P,x,y,L){const e=E.m==='wow'?-3:E.e*1.6;const ear=(d,far)=>P.p(cap(x-3+d,y-5,x-6+d-(e<0?2:0),y+4+e,3,3.6),far?dim(L.ear):L.ear);ear(7,1);P.p(ell(x,y,8,7.6),L.fur,6);P.p(cap(x+4,y+2,x+10,y+3,4.4,3.4),L.belly2||'#fff',3,{soft:1});if(L.patch)P.p(ell(x+2,y-2,4,4),L.patch,3,{soft:1});eye(P,x+3,y-1.5,4,5);eye(P,x+7.5,y-2,2,4);P.p(ell(x+12.6,y+1,2.3,1.9),'#2a2440');if(E.o||E.m==='happy'){P.r(x+6,y+5,6,2,'#5a2438');P.p(cap(x+9,y+6,x+9.6,y+9,1.7),'#f08aa0')}else P.r(x+6,y+5,6,1,'#5a2438');brow(P,x+2,y-6,mix(L.fur,INK,.4));ear(0,0);if(L.gog){P.p(cap(x-6,y-6,x+5,y-7,1.4),L.trim);P.p(ell(x+2,y-7,3),'#8fe4ff',1.6);P.p(ell(x+7,y-7,2.4,3),'#8fe4ff',1.6)}},
 fox(P,x,y,L){const e=E.m==='wow'?1:E.m==='sleep'||E.m==='sad'?-1:E.e;for(const[d,far]of[[5,1],[-4,0]]){const c=far?dim(L.fur):L.fur,ty=y-16+(e<0?5:0),tx=x+d-1+e*2.4;P.p(poly([x+d-4,y-3],[tx,ty],[x+d+4,y-4]),c,3);P.p(poly([tx-1.8,ty+4.6],[tx,ty],[tx+1.8,ty+4.6]),L.sock,2,{soft:1})}
  P.p(ell(x-.5,y,8,7),L.fur,6);P.p(poly([x+1,y+1],[x+6,y-1],[x+14,y+3],[x+7,y+7],[x-3,y+6.6]),L.belly2,3,{soft:1});P.p(poly([x+3,y-3],[x+7,y-3],[x+14,y+2.4],[x+6,y+2]),L.fur,3,{soft:1});eye(P,x+2.5,y-1,4,4,{c:L.eye,p:'#101030'});eye(P,x+7,y-1.5,2,4,{c:L.eye,p:'#101030'});P.p(ell(x+13.6,y+2.4,1.7,1.4),'#2a2440');if(E.o)P.r(x+7,y+5,5,2,'#5a2438');else P.r(x+7,y+5,5,1,'#5a2438');if(L.mono){P.r(x-6,y+1,3,3,L.trim);P.r(x-3,y+4,6,1,L.trim)}},
 zip(P,x,y,L){const e=E.e;for(const d of[-5,-1,3]){P.p(cap(x+d,y-4,x+d*1.5-3+e,y-13+Math.abs(d),1.5,2.2),L.lamp)}P.p(ell(x,y,9,7.6),L.fur,6);P.p(ell(x+4,y+3,5,3.4),L.belly2,3,{soft:1});eye(P,x+1,y-1,5,5,{c:L.eye,p:'#101030'});eye(P,x+7,y-1,4,5,{c:L.eye,p:'#101030'});P.r(x+3,y-6,2,2,L.eye);mouth(P,x+4,y+4,4)}
});

/* ================= small folk with bodies of their own ================= */
const SMALL={
 /* octopus: six arms; tips plant and pull like feet, the bell squashes with the effort */
 octo:{D:26,v:30,R:40,rv:62,draw(P,L,p,k,n){const t=k/n,w=p==='walk'||p==='run',a=t*TAU,sq=w?Math.sin(a*2)*1.1:Math.sin(a)*.7,by=GY-15-(p==='cheer'?Math.max(0,Math.sin(a))*7:0)+(p==='lie'?5:0),work=p==='work'||p==='use'||p==='type'||p==='talk'||p==='wave';
   for(let i=5;i>=0;i--){const far=i%2,x0=CX-8+i*3.2;let fx=CX-17+i*6.8,fy=0;if(w){const s=step(t+i*.36,n*.6,.6,5,0);fx+=s[0];fy=s[1]}else if(work&&i>2){fx=CX+16+i*2.2+Math.sin(a+i*1.9)*3.4;fy=(p==='wave'?30:18)+Math.sin(a*2+i*2.4)*5+(i-3)*5}else fx+=Math.sin(a+i)*.8;
     const X=fx,Y=GY-fy-1.6,m1=[x0+(X-x0)*.35+(X>x0?3:-3),by+3+(Y-by)*.35-2],m2=[x0+(X-x0)*.75+(X>x0?2.4:-2.4),by+(Y-by)*.8+(fy>6?4:-1.5)],c=far?dim(L.fur):L.fur;P.bone([x0,by],m1,m2,[X,Y]);P.p(cap(x0,by+2,...m1,3.6,3),c);P.p(cap(...m1,...m2,3,2.2),c,undefined,{soft:1});P.p(cap(...m2,X,Y,2.2,1.5),c,undefined,{soft:1});if(!far){P.r(m1[0],m1[1]+1,1,1,L.belly2);P.r(m2[0],m2[1],1,1,L.belly2)}if(work&&i>2)P.p(ell(X+1,Y,2.2),['#ffd08a','#7fe4ff','#ff9ab8'][i-3])}
   P.p(ell(CX-1,by-10-sq,12-sq*.6,13+sq),L.fur,9);for(const[u,v]of[[-7,-16],[-3,-20],[-8,-10]])P.p(ell(CX+u,by+v-sq,1.7,1.3),L.spots,2);P.p(cap(CX-9,by-1,CX+8,by-1,2.4),L.suit);P.r(CX+1,by-2,3,2,L.trim);eye(P,CX+2.5,by-8-sq,5,6);eye(P,CX+8.5,by-8-sq,4,6);mouth(P,CX+4,by-3-sq,4,mix(L.fur,INK,.65))}},
 /* hopper: springs off both long feet, ears trail behind */
 hop:{D:34,v:44,R:56,rv:92,draw(P,L,p,k,n){const t=k/n,mv=p==='walk'||p==='run',a=t*TAU,d=.36,air=mv&&t>=d?(t-d)/(1-d):0,j=mv?Math.sin(air*Math.PI)*(p==='run'?17:12):p==='cheer'?Math.max(0,Math.sin(a))*12:0,cr=mv?(t<d?Math.sin(t/d*Math.PI)*5:0):p==='cheer'?Math.max(0,-Math.sin(a))*4:p==='lie'?6:Math.sin(a)*.6;
   let fx,fy,fa=0;if(mv){if(t<d){fx=n*d*(.5-t/d);fy=0;fa=t/d>.65?(t/d-.65)*1.6:0}else{fx=lerp(-n*d/2,n*d/2,sm(air));fy=j*.8;fa=lerp(.56,-.3,air)}}else{fx=0;fy=j}
   const by=GY-15-j+cr,bx=CX+(mv?2:0),v=mv?(t<d?0:lerp(2,-2,air)):0;const leg=(o,far)=>{const c=far?dim(L.fur):L.fur,q=rot(-7,-3.6,fa),hx=CX+fx-3+o,hy=GY-fy,h=ik(bx-4+o,by+2,hx+q[0],hy+q[1],8,1);P.bone([bx-4+o,by+2],[h[0],h[1]],[h[2],h[3]],[hx+5,hy-1]);P.p(cap(bx-4+o,by+2,h[0],h[1],5,3.4),c,undefined,{soft:1});P.p(cap(h[0],h[1],h[2],h[3],3,1.8),c,undefined,{soft:1});const toe=rot(7,-1.6,fa);P.p(cap(h[2],h[3],hx+toe[0],hy+toe[1]+(fa<0?0:0),1.8,1.7),far?dim(L.sock):L.sock)};
   let x=bx-10,y=by+3;for(let i=0;i<7;i++){const q=Math.PI-.1+i*.2+v*.12+Math.sin(a+i*.5)*.08,X=x+Math.cos(q)*3.2,Y=y-Math.sin(q)*3.2*.6+(j?v*.6:0);P.p(cap(x,y,X,Y,1.8),L.fur,undefined,{soft:1});x=X;y=Y}P.p(ell(x,y,3.6),L.lamp);
   leg(2.4,1);P.p(ell(bx-2,by-2,9.4,8.6),L.fur,6);P.p(ell(bx+2,by+1,5.6,5.6),L.belly2,4,{soft:1});leg(0,0);
   const hx=bx+5,hy=by-15+(mv?v*.5:Math.sin(a-.6)*.6);for(const[q,far]of[[2,1],[-3,0]]){const s=v*2.4+(E.e<0||E.m==='sad'?5:0)-E.e*1.2;P.p(cap(hx+q,hy-5,hx+q-3-s*.6,hy-14+Math.abs(s)*.3,2.6,2.8),far?dim(L.fur):L.fur);P.p(cap(hx+q-3-s*.6,hy-14+Math.abs(s)*.3,hx+q-5-s*1.6,hy-22+Math.abs(s)*1.4,2.8,1.8),far?dim(L.fur):L.fur,undefined,{soft:1})}
   P.p(ell(hx,hy,8.4,7.6),L.fur,6);P.p(ell(hx+5,hy+3,4,3),L.belly2,3,{soft:1});eye(P,hx+2,hy-1,5,6,{p:'#101030',c:L.eye});eye(P,hx+7,hy-1,3,6,{p:'#101030',c:L.eye});P.r(hx+7,hy+2,2,1,'#e87a98');mouth(P,hx+5,hy+4,3);
   const w=p==='work'||p==='use'||p==='type',up=p==='wave'||p==='cheer'||p==='talk';for(const s of[1,0]){const e=w?[13,-1+Math.max(0,Math.sin(a*3+s*3))*-3]:up?[10,-9+Math.sin(a*2+s)*3]:[7,4+Math.sin(a+s)];P.p(cap(bx+3,by-5,bx+3+e[0],by-5+e[1],1.9,1.6),s?dim(L.fur):L.fur)}P.p(cap(bx-6,by-7,bx+5,by-8,2),L.suit);P.r(bx-1,by-8,3,2,L.trim);if(L.pack)P.p(box(bx-15,by-11,8,10,2),L.pack,3)}},
 /* jelly: a slow pulse, and the ribbons arrive late */
 jelly:{D:40,v:36,R:40,rv:58,fly:1,draw(P,L,p,k,n){const t=k/n,a=t*TAU,mv=p==='walk'||p==='run',q=Math.sin(a),by=GY-34-q*2.4-(p==='cheer'?Math.abs(q)*5:0)+(p==='lie'?14:0),w=12+q*1.8,h=11-q*1.8,dx=mv?4:0,work=p==='work'||p==='use'||p==='type'||p==='wave'||p==='talk';
   for(let i=0;i<6;i++){let x=CX-8+i*3.2,y=by+4;const far=i%2;for(let j=0;j<7;j++){const u=j/6,X=x+Math.sin(a-j*.7+i)*1.1-dx*u*.8+(work&&i>3?3.4*(1-u*.2):0),Y=y+(work&&i>3?(j<3?1.5:-1.6):3.4);P.p(cap(x,y,X,Y,1.9-u*.9),far?dim(L.fur):mix(L.fur,'#fff',u*.35),undefined,{soft:1});x=X;y=Y}if(work&&i>3)P.p(ell(x,y,2.2),L.lamp)}
   P.p(ell(CX,by,w,h),L.fur,8);P.t(ell(CX-3,by-h*.45,w*.5,h*.28),'#fff',.55);P.p(cap(CX-w+3,by+3,CX+w-3,by+3,2.4),L.suit);for(let i=0;i<4;i++)P.r(CX-7+i*5,by+2,2,2,L.lamp);eye(P,CX+2.5,by-2,4,5);eye(P,CX+8,by-2,3,5);mouth(P,CX+4,by+1,3,mix(L.fur,INK,.6))}},
 /* six-legged machine: tripod gait, three feet always down */
 hexa:{D:24,v:38,R:34,rv:80,draw(P,L,p,k,n){const t=k/n,a=t*TAU,mv=p==='walk'||p==='run',by=GY-15-(p==='cheer'?Math.max(0,Math.sin(a))*4:0)+(p==='lie'?7:Math.sin(a*2)*.4);
   const leg=(i,far)=>{const x0=CX-9+i*8.4+(far?1.4:0);let f=[-15+i*14+(far?3:0),0];if(mv){const s=step(t+(((i+far)%2)?.5:0),n*.55,.55,5,0);f=[f[0]+s[0],s[1]]}else if(i===2&&(p==='work'||p==='use'||p==='type'))f=[20+Math.sin(a*2+far*2)*2.4,14+Math.max(0,Math.sin(a*3+far*3))*4];const X=CX+f[0],Y=GY-f[1]-1,j=ik(x0,by+2,X,Y,11.5,X>x0?1:-1),kx=j[0],ky=Math.min(j[1],by-2);P.bone([x0,by+2],[kx,j[1]],[X,Y]);const c=far?dim(L.shell):L.shell;P.p(cap(x0,by+2,kx,j[1],2.2,1.8),c);P.p(cap(kx,j[1],X,Y,1.8,1.1),far?dim(L.trim):L.trim);P.p(ell(kx,j[1],2.2),'#8d9acb')};
   for(const i of[0,1,2])leg(i,1);P.p(box(CX-15,by-9,28,13,6),L.fur,6);P.p(cap(CX-10,by-9,CX+3,by-9,3),L.shell);P.r(CX-9,by-4,8,2,L.trim);for(let i=0;i<3;i++)P.r(CX-9+i*3,by-10,2,1,(k>>2)%3===i?'#fff':L.lamp);for(const i of[0,1,2])leg(i,0);
   const hx=CX+13,hy=by-7;P.p(cap(hx-2,hy-6,hx-4-E.e*2,hy-14,1),'#c9d2f5');P.p(ell(hx-4-E.e*2,hy-15,2),L.lamp);P.p(ell(hx,hy,8,7.4),L.shell,5);P.f(ell(hx+2,hy,5.8,5.4),'#0d1a38');screenFace(P,hx-1.5,hy-1,L.lamp)}}
};
/* more faces: upright folk, and four more four-legged ones */
const lids=(P,x,y,w,c)=>{P.r(x,y,w,1,c)};
Object.assign(HEAD,{
 axo(P,x,y,L){const w=E.e+(E.m==='happy'?-1:E.m==='sad'?2:0);for(let i=0;i<3;i++){const a=-6+i*5;P.p(cap(x-6,y+a*.5,x-15-(i===1?2:0),y+a+w,1.7,2.6),i%2?L.spot:mix(L.spot,'#fff',.2));P.p(cap(x+8,y+a*.4,x+13,y+a+w,1.3,1.9),dim(L.spot))}P.p(ell(x,y,10.5,8.4),L.skin,7);P.p(ell(x+3,y+4,7,3.6),mix(L.skin,'#fff',.4),4,{soft:1});eye(P,x+1,y-1.5,3,4,{c:'#1b1440',p:'#1b1440'});eye(P,x+8,y-1.5,2,4,{c:'#1b1440',p:'#1b1440'});if(!shut()&&E.m!=='happy'){P.r(x+1+E.x,y-3+E.y,1,1,'#fff');P.r(x+8+E.x,y-3+E.y,1,1,'#fff')}mouth(P,x+2,y+3,7,mix(L.skin,'#5a1838',.7));P.r(x-1,y+2,2,1,mix(L.skin,'#ff6f8a',.5))},
 mush(P,x,y,L){P.p(ell(x+1,y+2,7.4,7.6),mix(L.skin,'#fff',.55),5);eye(P,x+3,y+1,3,4);eye(P,x+7,y+1,2,4);mouth(P,x+4,y+6,3);const s=E.m==='wow'?-1:0;P.p(poly([x-14,y-1+s],[x-12,y-8+s],[x-5,y-14+s],[x+5,y-14+s],[x+12,y-9+s],[x+14,y-2+s],[x+6,y-3+s],[x-6,y-2+s]),L.skin,8);for(const[a,b,r]of[[-8,-7,2.2],[-1,-11,2.6],[6,-7,2],[1,-5,1.3]])P.p(ell(x+a,y+b+s,r,r*.8),L.spot,1.6)},
 gecko(P,x,y,L){for(let i=0;i<4;i++)P.p(poly([x-9+i*3,y-5-i],[x-11+i*3.4+E.e,y-11-i*1.4],[x-6+i*3,y-6-i]),L.spot,2);P.p(ell(x-1,y,8.6,7.8),L.skin,6);P.p(cap(x+2,y+2,x+11,y+3,5,3.4),L.skin,5,{soft:1});P.p(cap(x+2,y+5,x+10,y+5,2.6,2),mix(L.skin,'#fff1d8',.45),2,{soft:1});P.p(ell(x+3,y-4,4.6,4.4),L.skin,3);eye(P,x+4,y-4,4,5,{c:L.iris||'#ffe28a',p:'#101030'});P.r(x+13,y+1,1,1,INK);if(E.o)P.r(x+6,y+5,7,2,'#5a2438');else P.r(x+5,y+5,8,1,mix(L.skin,INK,.6));if(E.m==='happy')P.r(x+4,y+4,1,1,mix(L.skin,INK,.6))},
 orb(P,x,y,L){const b=E.m==='happy'?-1:0;P.p(ell(x,y-2+b,10.5,10.5),L.shell,8);P.f(ell(x+2,y-2+b,7.8,7.4),'#0f1a3c');screenFace(P,x-.5,y-3+b,L.eye);P.t(cap(x-4,y-8+b,x+1,y-10+b,1.3),'#fff',.6);P.p(cap(x-13,y+2+b+E.e,x+13,y-1+b-E.e,1.5),L.trim);P.p(ell(x-13,y+2+b+E.e,2.2),L.eye);P.p(ell(x+13,y-1+b-E.e,2.2),L.eye)},
 bear(P,x,y,L){const e=E.e*.8-(E.m==='sad'?-2:0);for(const[d,far]of[[6,1],[-6,0]]){P.p(ell(x+d,y-8+e,3.7),far?dim(L.skin):L.skin,3);if(!far)P.p(ell(x+d,y-8+e,1.9),L.spot,1.5,{soft:1})}P.p(ell(x,y,10.4,9.4),L.skin,7);P.p(ell(x+6,y+3,5.4,4.2),mix(L.skin,'#fff1e0',.55),4,{soft:1});eye(P,x+2,y-1.5,3,4,{c:'#fff',p:'#1a1236'});eye(P,x+8,y-1.5,2,4,{c:'#fff',p:'#1a1236'});P.p(ell(x+9,y+1,2.4,1.8),'#2a2440',1.5);mouth(P,x+6,y+5,4)},
 owl(P,x,y,L){const u=E.m==='wow'?-2:E.e<0||E.m==='sad'?3:0,f=mix(L.skin,'#fff',.62);P.p(ell(x-.5,y,11,10.4),L.skin,8);for(const[d,far]of[[9,1],[-10,0]])P.p(cap(x+d*.55,y-7,x+d,y-12+u,2.2,.8),far?dim(L.skin):L.skin,2,{soft:1});P.p(ell(x-1.5,y-1,6.4,6.4),f,4,{soft:1});P.p(ell(x+7,y-1,4.4,6.2),f,4,{soft:1});eye(P,x-.5,y-1.5,6,7,{c:L.iris||'#ffd98f',p:'#101030'});eye(P,x+7.5,y-1.5,4,7,{c:L.iris||'#ffd98f',p:'#101030'});P.p(poly([x+2.5,y+1],[x+7,y+1],[x+6,y+8+E.o]),L.beak||'#f0b050',2);for(let i=0;i<4;i++)P.r(x-7+i*3,y+7+(i%2),2,1,L.spot)},
 sprout(P,x,y,L){const s=E.e*2+(E.m==='happy'?1:E.m==='sad'?-3:0);P.p(cap(x-1,y-8,x-1+s*.3,y-13,1.2),dim(L.spot));P.p(poly([x-1,y-13],[x-11,y-17-s],[x-12,y-12-s],[x-4,y-10]),L.spot,4);P.p(poly([x-1,y-13],[x+8,y-19-s],[x+11,y-14-s],[x+3,y-10]),mix(L.spot,'#fff',.18),4);P.p(ell(x,y,9.2,9),L.skin,7);P.p(ell(x+3,y+4,5.6,3.8),mix(L.skin,'#fffbe0',.4),4,{soft:1});eye(P,x+2,y-.5,4,5);eye(P,x+7.5,y-.5,3,5);mouth(P,x+4,y+5,4,mix(L.skin,INK,.7));P.r(x-1,y+3,2,1,mix(L.skin,'#ff6f8a',.45))},
 helm(P,x,y,L){P.p(ell(x-.5,y-1,10.6,10),L.shell,7);P.p(poly([x-1,y-6],[x+9,y-6],[x+11,y+1],[x+7,y+5],[x-1,y+4]),'#131a40',2);P.t(poly([x,y-5],[x+8,y-5],[x+9,y-2],[x,y-1]),L.eye,.3);if(shut())P.r(x+2,y,7,1,L.eye);else for(const d of[2,7]){const h=E.m==='happy'?1:E.m==='wow'?4:E.m==='focus'?2:3;P.r(x+d+E.x,y-2+E.y,2,h,L.eye)}P.p(cap(x-9,y-6,x+4,y-10,1.4),L.trim);P.p(ell(x-6,y+2,3.2),L.trim);P.p(cap(x-6,y+4,x+4,y+7,1.2),'#c9d2f5');P.r(x+4,y+6,2,2,E.o?'#ff9ab8':L.trim)},
 moth(P,x,y,L){for(const d of[-3,4]){const w=E.e*2+(E.m==='sad'?-3:0);let px=x+d,py=y-7;for(let i=1;i<5;i++){const X=x+d+(d>0?1:-1)*i*2.4+w*.3*i*.4,Y=y-7-i*2.7+i*i*.12;P.p(cap(px,py,X,Y,.9),L.spot);if(i>1){P.r(X-2,Y,1,2,L.spot);P.r(X+1,Y,1,2,L.spot)}px=X;py=Y}}P.p(ell(x-2,y+7,9,4),mix(L.skin,'#fff',.6),4);P.p(ell(x,y,9,8.6),L.skin,6);P.p(ell(x+2,y-1,3.8,5),L.iris||'#2a1a50',3);P.p(ell(x+8,y-1,2.6,4.6),dim(L.iris||'#2a1a50'),2);if(shut()){P.r(x-1,y-1,6,1,L.spot);P.r(x+7,y-1,3,1,L.spot)}else{P.r(x+1+E.x,y-4+E.y,2,2,'#eafcff');P.r(x+7+E.x,y-4+E.y,1,2,'#eafcff');if(E.m==='happy')lids(P,x-1,y+2,6,L.skin)}mouth(P,x+4,y+6,3)},
 /* four-legged */
 bunny(P,x,y,L){const e=E.m==='wow'?-2:E.m==='sad'||E.m==='sleep'?6:E.e<0?5:0;for(const[d,far]of[[3,1],[-3,0]]){const c=far?dim(L.fur):L.fur;P.p(cap(x+d,y-5,x+d-3-e*1.2,y-17+e*1.3,2.7,2.3),c);if(!far)P.p(cap(x+d,y-7,x+d-2.6-e,y-15+e*1.2,1.1,.9),'#f0a8c0',1,{soft:1})}P.p(ell(x,y,8,7.4),L.fur,6);P.p(ell(x+5,y+3,4.4,3.2),L.belly2||'#fff',3,{soft:1});eye(P,x+2,y-1,4,5,{c:L.eye||'#fff',p:'#101030'});eye(P,x+7,y-1,2,5,{c:L.eye||'#fff',p:'#101030'});P.r(x+8,y+1,2,1,'#e87a98');mouth(P,x+6,y+4,3);P.r(x+7,y+5,2,1,'#fff')},
 rac(P,x,y,L){const e=E.m==='wow'?1:E.m==='sad'?-1:E.e;for(const[d,far]of[[5,1],[-5,0]])P.p(ell(x+d+e,y-7,3.6,3.8),far?dim(L.fur):L.fur,3);P.p(ell(x,y,8.8,7.4),L.fur,6);P.p(poly([x-6,y-3],[x+10,y-4],[x+11,y+2],[x+2,y+3],[x-5,y+3]),L.mask||'#33305e',3,{soft:1});P.p(poly([x+3,y-1],[x+13,y+2.4],[x+8,y+6.4],[x-1,y+5.6]),L.belly2||'#fff',3,{soft:1});P.r(x-1,y-5,6,1,L.belly2||'#fff');eye(P,x+2,y-1,3,4,{c:L.eye||'#fff',p:'#101030'});eye(P,x+7.5,y-1.5,2,4,{c:L.eye||'#fff',p:'#101030'});P.p(ell(x+12.6,y+2,1.8,1.5),'#1f1a38');P.r(x+6,y+5,5,1+E.o,'#5a2438')},
 deer(P,x,y,L){const c=mix(L.ant||'#d8c4a8','#fff',.1);for(const[d,far]of[[3,1],[-3,0]]){const q=far?dim(c):c;P.p(cap(x+d,y-6,x+d-3,y-15,1.2,1),q);P.p(cap(x+d-2,y-11,x+d+2.4,y-16,1,.8),q);P.p(cap(x+d-3,y-14,x+d-6,y-18,.9,.7),q)}const e=E.e*1.5;for(const[d,far]of[[4,1],[-5,0]])P.p(cap(x+d,y-4,x+d-6,y-6-e,2.4,1.4),far?dim(L.fur):L.fur);P.p(ell(x-1,y-1,7,6.8),L.fur,5);P.p(cap(x+2,y+1,x+10,y+4,4.4,3),L.fur,4,{soft:1});P.p(cap(x+8,y+4,x+11,y+4.6,2.6,2.2),L.belly2||'#fff',2,{soft:1});eye(P,x+2.5,y-2,3,5,{c:'#fff',p:'#1a1236'});P.p(ell(x+12.6,y+3,1.7,1.4),'#2a2440');P.r(x+8,y+6,4,1+E.o,'#5a2438')},
 otter(P,x,y,L){for(const[d,far]of[[4,1],[-6,0]])P.p(ell(x+d,y-5+E.e*.6,2.4),far?dim(L.fur):L.fur,2);P.p(ell(x,y,8.6,7),L.fur,6);P.p(ell(x+6,y+3,5.2,3.6),L.belly2||'#fff',3,{soft:1});eye(P,x+2,y-1.5,3,4,{c:'#fff',p:'#1a1236'});eye(P,x+7.5,y-1.5,2,4,{c:'#fff',p:'#1a1236'});P.p(ell(x+10,y+.8,2.4,1.7),'#2a2440');mouth(P,x+7,y+4,4);for(const q of[2,4])P.r(x+1,y+q,4,1,'#fff',.6)},
 newt(P,x,y,L){for(let i=0;i<3;i++)P.p(ell(x-8+i*4,y-7-i*.5+E.e*.4,2.2,2.8),L.spot||L.trim,2);P.p(ell(x-1,y,8,6.4),L.fur,5);P.p(cap(x+2,y+1,x+11,y+2,5,3.6),L.fur,4,{soft:1});P.p(cap(x+1,y+4.5,x+10,y+4.6,2.4,1.9),L.belly2||'#fff',2,{soft:1});P.p(ell(x+2.5,y-3.6,4,3.8),L.fur,3);eye(P,x+3.5,y-4,4,4,{c:L.eye||'#ffe28a',p:'#101030'});P.r(x+13,y,1,1,INK);if(E.o)P.p(cap(x+12,y+4,x+18,y+3,1),'#f08aa0');else P.r(x+4,y+4,9,1,mix(L.fur,INK,.6))}
});
/* human hair and headgear beyond the first set */
{const plain=HEAD.human;HEAD.human=(P,x,y,L)=>{const w=E.e,H=L.hair;
 if(L.hs==='braid')for(let i=0;i<4;i++)P.p(ell(x-8-i*.7-w*i*.3,y+1+i*3.8,2.9-i*.3,2.6),i%2?H:mix(H,INK,.12));
 plain(P,x,y,L.hs==='braid'||L.hs==='bun'||L.hs==='wave'||L.hs==='cap'?{...L,hs:L.hs==='wave'?'bob':'crop'}:L);
 if(L.hs==='bun'){P.p(ell(x-6,y-12,4.6),H,4);P.r(x-7,y-9,5,1,L.trim)}
 if(L.hs==='wave')P.p(cap(x-4,y-10,x+8,y-8,4,2.6),H,4);
 if(L.hs==='cap'){P.p(poly([x-9,y-4],[x-8,y-11],[x-1,y-13],[x+7,y-10],[x+8,y-5]),L.trim,5);P.p(cap(x+5,y-5,x+13,y-4,1.6),mix(L.trim,INK,.25));P.r(x-1,y-10,4,2,'#fff')}
 if(L.glass){P.r(x+1,y-2,5,1,L.glass);P.r(x+1,y+2,5,1,L.glass);P.r(x+1,y-1,1,3,L.glass);P.r(x+5,y-1,1,3,L.glass);P.r(x+7,y-2,3,1,L.glass);P.r(x+7,y+2,3,1,L.glass);P.r(x+9,y-1,1,3,L.glass);P.r(x-4,y,5,1,L.glass)}}}

/* ---------- one way to draw anyone ---------- */
const COUNT={stand:1,idle:24,sit:24,perch:24,type:24,use:24,talk:32,think:24,wave:20,cheer:20,kneel:20,work:24,lie:32,sniff:24,stretch:30},FPS={idle:9,sit:9,perch:9,type:15,use:10,talk:13,think:8,wave:14,cheer:18,kneel:10,work:15,lie:8,sniff:14,stretch:15};
const strideOf=(L,p)=>L.kind&&L.kind!=='quad'?(p==='run'?SMALL[L.kind].R:SMALL[L.kind].D):(L.kind?qb(L):build(L)).D[p],speedOf=(L,p)=>L.kind&&L.kind!=='quad'?(p==='run'?SMALL[L.kind].rv:SMALL[L.kind].v):(L.kind?qb(L):build(L)).v[p];
const framesOf=(L,p)=>p==='walk'||p==='run'?strideOf(L,p):COUNT[p]||24;
function spec(L,p,k){const n=framesOf(L,p);
  if(L.kind==='quad')return(QP[p]||QP.idle)(L,qb(L),k,n);if(L.kind)return null;
  const B=build(L);let o;
  if(L.legs){const mv=p==='walk'||p==='run',t=k/n*TAU;o=(HP[mv?'idle':p]||HP.idle)(L,B,mv?0:k,mv?1:n);const drop=L.legs==='wheel'?20:L.legs==='squid'?17:25-Math.sin(t)*1.4;o.h=[mv?(p==='run'?4:2):o.h[0]*.4,-drop+(p==='cheer'?-Math.max(0,Math.sin(t))*4:0)];if(p==='type'){const sx=o.h[0]+2,sy=o.h[1]-B.TL+5;o.nh=[20-sx,-37-Math.max(0,Math.sin(t*3))*2-sy];o.fh=[23-sx,-37-Math.max(0,Math.sin(t*3+2.4))*2-sy]}if(mv){o.n=p==='run'?5:3;o.v=p==='run'?1.4:.7;o.nh=[-4*B.s,17*B.s];o.fh=[0,17.5*B.s];if(L.legs==='squid'){o.nh=[Math.sin(t)*4,17*B.s];o.fh=[-Math.sin(t)*4,17*B.s]}}else o.v=0;o.wa=mv?k/9.5:0;
    if(L.legs==='squid')o.tn=[...Array(6)].map((_,i)=>{const x=-12+i*5;if(!mv)return[x+Math.sin(t+i)*.7,0];const s=step(k/n+i*.37,n*.6,.6,4.5,0);return[x+s[0],s[1]]});}
  else o=(HP[p]||HP.idle)(L,B,k,n);
  if(L.tailH)o.tw=k/n*TAU;return o}
const CACHE=new Map;function memo(k,f){let v=CACHE.get(k);if(v===undefined){v=f();if(CACHE.size>4200){let i=0;for(const q of CACHE.keys()){CACHE.delete(q);if(++i>900)break}}CACHE.set(k,v)}return v}
const HX=CX,HY=GY-30,ekey=()=>`${E.b}${E.x}${E.y}${E.m}${E.o}${E.e}`;
/* layers for one moment: [image, x, y] from the floor point; bones for the skeleton view */
function pose(id,L,p,k,e,o,tk=0,wag=0){E=e;const key=id+p+k,out=[];
  if(L.kind&&L.kind!=='quad'){const im=memo(key+ekey(),()=>layer(P=>SMALL[L.kind].draw(P,L,p,k,framesOf(L,p))));return{l:[[im.c,im.x,im.y]],J:im.J}}
  const live=!!o,d=live?(L.kind?drawQuad(L,o):drawHum(L,o)):memo(key,()=>L.kind?drawQuad(L,spec(L,p,k)):drawHum(L,spec(L,p,k)));
  if(d.tail){const ta=Math.round(d.tail[2]*8)/8,t=memo(`${id}T${ta}${tk}${wag}`,()=>tail(L,ta,tk,wag));out.push([t.c,Math.round(d.tail[0])+t.x,Math.round(d.tail[1])+40+t.y])}
  out.push([d.back.c,d.back.x,d.back.y]);const h=memo(id+'H'+ekey(),()=>layer(P=>HEAD[L.h](P,HX,HY,L)));out.push([h.c,d.head[0]+h.x,d.head[1]+30+h.y]);if(d.front)out.push([d.front.c,d.front.x,d.front.y]);
  return{l:out,J:[...d.back.J,...(d.front?d.front.J:[])],head:d.head}}

/* ---------- moving from one pose to the next ---------- 
   a: {id,L,pose,ph,wk}. A change of pose is a real movement: joints travel, and a foot that has to move is lifted. */
const DUR={sit:.5,perch:.5,lie:.6,kneel:.4,walk:.16,run:.14,type:.3};
const frameAt=a=>{const n=framesOf(a.L,a.pose);return a.pose==='walk'||a.pose==='run'?mod(Math.round(a.wk),n):Math.floor(a.ph*FPS[a.pose])%n};
function shift(a){ // call when a.pose may have changed
  if(a.pp===a.pose)return;if(a.pp&&!(a.L.kind&&a.L.kind!=='quad')){a.bl={s:a.mid||spec(a.L,a.pp,a.pk||0),t:0,d:Math.max(DUR[a.pose]||.24,a.pp==='sit'||a.pp==='perch'||a.pp==='lie'||a.pp==='kneel'?.4:0)}}else a.bl=null;a.mid=null;a.pp=a.pose;if(a.pose!=='walk'&&a.pose!=='run')a.ph=0}
function figure(a,e){const k=frameAt(a);a.pk=k;let o=null;
  if(a.bl){const u=Math.min(1,a.bl.t/a.bl.d);if(u>=1){a.bl=null;a.mid=null}else{const T=spec(a.L,a.pose,k),S=a.bl.s;o=lerp(S,T,sm(u));if(a.pose!=='walk'&&a.pose!=='run'){const up=(f,s,t,ph)=>{const d=Math.hypot(s[0]-t[0],s[1]-t[1]),q=cl(u*1.7-ph,0,1);f[0]=lerp(s[0],t[0],sm(q));f[1]=lerp(s[1],t[1],sm(q))+Math.sin(q*Math.PI)*Math.min(5,d*.45)};if(o.nf){up(o.nf,S.nf,T.nf,0);up(o.ff,S.ff,T.ff,.7)}else if(o.f)o.f.forEach((f,i)=>up(f,S.f[i],T.f[i],i%2*.6))}a.mid=o}}
  return pose(a.id,a.L,a.pose,k,e,o,Math.floor((a.tt||0)*(a.wag?20:9))%16,a.wag?1:0)}
const still=(L,p="idle",k=0,m="")=>pose(L.id,L,p,k,{b:0,x:0,y:0,m,o:0,e:0},null,3);
const paint=(g,r)=>{for(const[im,x,y]of r.l)g.drawImage(im,x,y)};
const boxOf=r=>{let a=99,b=99,c=-99,d=-99;for(const[i,x,y]of r.l){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x+i.width);d=Math.max(d,y+i.height)}return[a,b,c-a,d-b]};
/* how far a body reaches from its middle, for shadows and for standing beside it */
const reach=L=>L.kind==='quad'?L.len*.8:L.kind==='hop'?12:L.kind?15:13;
return{SW,SH,CX,GY,TAU,lerp,sm,mod,ik,step,build,qb,spec,pose,still,paint,boxOf,shift,figure,frameAt,framesOf,strideOf,speedOf,layer,HEAD,SMALL,QP,reach,cached:()=>CACHE.size};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = OrbitBodies;
