/* STARNET — orbit/pix.js : the side view's pixel-art renderer. Every picture in the side view is drawn by this code; no image
   file is loaded. A shape is a distance field, shaded as a rounded solid lit from the upper left in five tones, with a dark
   line where it overlaps another part. Pure drawing: it knows nothing about agents. */
'use strict';
const OrbitPix = (() => {
const INK='#0b0a20';
const mkc=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const hex=s=>s.length<7?hex('#'+[...s.slice(1)].map(c=>c+c).join('')):[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),toHex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return toHex(x.map((v,i)=>v+(y[i]-v)*t))};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
const RAMP={},ramp=c=>RAMP[c]??=[mix(c,'#0e0a32',.62),mix(c,'#1b1450',.34),c,mix(c,'#cfeaff',.26),mix(c,'#eefaff',.62),mix(c,'#0a0826',.78)].map(hex);
const cap=(x1,y1,x2,y2,a,b=a)=>{const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy||1e-6;const f=(x,y)=>{const t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/l));return Math.hypot(x-x1-dx*t,y-y1-dy*t)-(a+(b-a)*t)};const r=Math.max(a,b);f.b=[Math.min(x1,x2)-r,Math.min(y1,y2)-r,Math.max(x1,x2)+r,Math.max(y1,y2)+r];f.r=r;return f};
const ell=(x,y,a,b=a)=>{const m=Math.min(a,b),f=(X,Y)=>(Math.hypot((X-x)/a,(Y-y)/b)-1)*m;f.b=[x-a,y-b,x+a,y+b];f.r=m;return f};
const box=(x,y,w,h,r=1)=>{const cx=x+w/2,cy=y+h/2,f=(X,Y)=>{const a=Math.abs(X-cx)-w/2+r,b=Math.abs(Y-cy)-h/2+r;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r};f.b=[x,y,x+w,y+h];f.r=3;return f};
const poly=(...p)=>{const f=(x,y)=>{let d=1e9,s=1;for(let i=0,j=p.length-1;i<p.length;j=i++){const[ax,ay]=p[i],[bx,by]=p[j],ex=bx-ax,ey=by-ay,wx=x-ax,wy=y-ay,t=Math.max(0,Math.min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey)));d=Math.min(d,Math.hypot(wx-ex*t,wy-ey*t));const a=y>=ay,b=y<by,c=ex*wy>ey*wx;if((a&&b&&c)||(!a&&!b&&!c))s=-s}return d*s};const X=p.map(q=>q[0]),Y=p.map(q=>q[1]);f.b=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)];f.r=3;return f};
class Pix{
  constructor(w,h){this.w=w;this.h=h;this.d=new Uint8ClampedArray(w*h*4);this.id=new Uint16Array(w*h);this.n=0}
  set(i,c,a=1){const d=this.d;i*=4;if(a>=1||!d[i+3]){d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255*a}else{d[i]+=(c[0]-d[i])*a;d[i+1]+=(c[1]-d[i+1])*a;d[i+2]+=(c[2]-d[i+2])*a;d[i+3]=Math.max(d[i+3],255*a)}}
  each(s,f){const[a,b,c,e]=s.b;for(let y=Math.max(0,Math.floor(b)-1);y<Math.min(this.h,Math.ceil(e)+1);y++)for(let x=Math.max(0,Math.floor(a)-1);x<Math.min(this.w,Math.ceil(c)+1);x++){const d=s(x+.5,y+.5);if(d<0)f(x,y,d,y*this.w+x)}}
  /* solid part; r = how far the rounding reaches in */
  p(s,c,r=s.r,o={}){const R=ramp(c),n=++this.n;this.each(s,(x,y,d,i)=>{const X=x+.5,Y=y+.5,gx=(s(X+.7,Y)-s(X-.7,Y))/1.4,gy=(s(X,Y+.7)-s(X,Y-.7))/1.4,t=Math.max(0,1+d/r),v=(-gx*.52-gy*.85)*t;
    let k=v>.56?4:v>.2?3:v>-.26?2:v>-.6?1:0;if(o.flat)k=Math.max(1,Math.min(3,k));if(d>-1&&this.id[i]&&v<.35&&!o.soft)k=5;this.set(i,R[k]);this.id[i]=n});return this}
  /* glass or shadow laid over what is there */
  t(s,c,a){const q=hex(c);this.each(s,(x,y,d,i)=>this.set(i,q,a));return this}
  f(s,c){const q=hex(c),n=++this.n;this.each(s,(x,y,d,i)=>{this.set(i,q);this.id[i]=n});return this}
  r(x,y,w,h,c,a=1){const q=hex(c);for(let j=Math.max(0,Math.round(y));j<Math.min(this.h,Math.round(y+h));j++)for(let i=Math.max(0,Math.round(x));i<Math.min(this.w,Math.round(x+w));i++){this.set(j*this.w+i,q,a);if(a>=1&&!this.id[j*this.w+i])this.id[j*this.w+i]=1}return this}
  out(line=INK){const{w,h,d}=this;if(line){const q=hex(line),L=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(d[i*4+3]>130)continue;if((x&&d[i*4-1]>200)||(x<w-1&&d[i*4+7]>200)||(y&&d[(i-w)*4+3]>200)||(y<h-1&&d[(i+w)*4+3]>200))L.push(i)}for(const i of L)this.set(i,q)}
    const c=mkc(w,h);c.getContext('2d').putImageData(new ImageData(d,w,h),0,0);return c}
}
const art=(w,h,f,line)=>{const p=new Pix(w,h);f(p);return p.out(line)};
const reseed=n=>{seed=n%2147483647||1};
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
return{INK,mkc,hex,toHex,mix,rnd,pick,reseed,cap,ell,box,poly,Pix,art,cl};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = OrbitPix;
