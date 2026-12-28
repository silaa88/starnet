/* STARNET — orbit/station.js : the side view's building, cut open. Twelve decks, two rooms to a deck, two lifts in the middle.
   Every department of the company has a room of its own (id = its id in companydata.js), its seats, its equipment and its light;
   four more rooms are shared. A deck is painted once, the first time the camera reaches it, onto a strip of its own.
   One unit is one art pixel. Equipment here is scenery: it grants nothing (capabilities belong to the props of the station floor). */
'use strict';
const OrbitStation = (() => {
const {INK,mkc,mix,rnd,pick,reseed,cap,ell,box,poly,art}=typeof OrbitPix!=='undefined'?OrbitPix:require('./pix.js');
const {lookOf}=typeof OrbitCast!=='undefined'?OrbitCast:require('./cast.js');
const DECKS=12,RW=1060,LH=100,EDGE=60,W=RW*2+LH*2+EDGE*2,LX=W/2,PITCH=196,TOP=118,ROOMH=128,H=TOP+DECKS*PITCH+86;
const fy=f=>TOP+(DECKS-1-f)*PITCH,ground=f=>fy(f)+26+ROOMH;   // top of a deck; back edge of its floor
const LIFTS=[LX-47,LX+47];
/* deck from the top, left room, right room */
const PLAN=[['exec','global'],['finlegal','research'],['software','engtest'],['infrasec','core'],['aiwork','aigov'],['quality','prodev'],['garden','lounge'],['creative','games'],['digital','marketing'],['commerce','market'],['service','clients'],['dock','bizserv']];
/* wall colour, accent, ambient light, what hangs on the wall, what stands on the floor */
const STYLE={
 exec:['#343c78','#7fc4ff','#8089c4',['win','crew','stars','win','flow'],['holo','plant','lectern']],
 global:['#2f5070','#8fd8e8','#7f98c0',['map','win','map','flow','win'],['globe','plant2','files']],
 finlegal:['#3a4470','#e8c87a','#8890bc',['doc','win','wave','doc'],['safe','files','safe']],
 research:['#2c4a74','#7fe4ff','#7f94c4',['stars','win','flow','map'],['scope','console','plant2']],
 software:['#2b4672','#6fd4ff','#7f90c0',['code','code','flow','code','win'],['bench','rack','plant']],
 engtest:['#334878','#ffb35c','#848fc0',['code','flow','win','wave'],['arm','console']],
 infrasec:['#2a3868','#ffa87a','#7682ba',['radar','code','win','radar'],['rack','gate','rack']],
 core:['#2a3564','#6fb4ff','#7480b8',['flow','code'],['rack','rack','rack','reactor','rack','rack','rack','console','rack']],
 aiwork:['#352f74','#b8a0ff','#8680c8',['flow','wave','win','code'],['brain','console','plant2']],
 aigov:['#30407a','#cfe0ff','#8088c4',['doc','flow','win','doc'],['shelf','files']],
 quality:['#2f5068','#a8f0ff','#8098bc',['doc','win','radar','code'],['gate','bench2','plant']],
 prodev:['#44387a','#ffb8e0','#8a82c4',['swatch','flow','win','art'],['kanban','lectern']],
 garden:['#2c5468','#9ff0c0','#80a0b8',['win','win','win','win','win'],['tree','bed','climb','bed2','tank','plant','tree','bed3','plant2']],
 lounge:['#40397a','#b0a0ff','#867fc0',['movie','win','art','win'],['sofa','sofa2','arcade','arcade2','arcade3','vend','tank','sofa3','plant','vend2']],
 creative:['#4a3a7e','#e8a0e0','#8c84c4',['art','swatch','win','art','wave'],['pedestal','easel','camera']],
 games:['#3a3080','#8fffd0','#847ec8',['game','game','win','movie'],['arcade','arcade2','tube2']],
 digital:['#4a4468','#ffd08a','#8c88bc',['doc','art','win','swatch'],['press','printer','shelf']],
 marketing:['#523470','#ff9ac8','#9080c0',['wave','art','win','movie'],['camera','lamp','plant']],
 commerce:['#2c5460','#8fe8b8','#7f9cb4',['shop','win','flow','shop'],['conveyor','crate','shelf']],
 market:['#4a3c6c','#ffb07a','#8c84bc',['shop','win','shop','art'],['stall','crate2']],
 service:['#36507e','#9fd0ff','#8496c8',['wave','win','flow','art'],['booth','plant','booth2']],
 clients:['#3c3f7e','#ffc0d8','#8686c8',['flow','win','doc','art'],['sofa','plant2']],
 dock:['#33406c','#8fc8ff','#7c88b8',['radar','win','win','flow'],['locker','locker2','locker3','crate','crate2','shuttle','pod','bench','crate']],
 bizserv:['#354474','#8fd8ff','#828cc0',['flow','doc','win','swatch'],['files','kanban','plant']]
};
const COMMONS={core:['Server core','نواة الخوادم'],garden:['Bio garden','الحديقة الحيوية'],lounge:['Crew lounge','الاستراحة'],dock:['Airlock dock','مرسى المركبات']};
const HULL='#6f7cae';
const M='#8792c6',Mk='#4b568f',Wh='#cfd8f4',Gl='#17224a';
const PR={
 chair:c=>art(34,46,P=>{P.p(cap(16,30,16,40,2),Mk);P.p(cap(7,42,26,42,2),Mk);for(const x of[7,26])P.p(ell(x,43,2.4),'#2a3064');P.p(box(3,2,8,26,4),c,4);P.p(box(4,24,23,7,3.4),c,4);P.p(cap(10,19,20,19,1.6),Mk);P.r(6,6,1,12,mix(c,'#fff',.5))}),
 desk:(v,c)=>art(66,66,P=>{ // side view, worker on the left
  P.p(box(40,35,20,29,3),mix(M,INK,.12),4);P.r(43,40,14,6,Gl);P.r(43,48,14,6,Gl);P.r(48,43,4,1,Wh);P.r(48,51,4,1,Wh);P.p(cap(14,38,16,63,1.8),Mk);P.p(box(6,31,57,6,2.6),Wh,3);P.r(9,33,50,1,c);
  P.p(cap(48,30,46,18,2),Mk);P.p(box(29,1,34,24,3),'#3a437c',3);P.r(32,4,28,18,'#0f1a3c');
  P.p(box(13,28,14,3,1.4),'#59649c',2);
  if(v%4===0){P.p(box(54,25,6,6,1.5),'#ff9ab8');P.r(55,23,1,2,'#cfe6ff',.7)}if(v%4===1){P.p(cap(8,30,8,20,1),Mk);P.p(cap(8,20,16,17,1.6),c)}if(v%4===2){P.p(box(53,27,9,4,1),'#6fb8e8');P.p(box(54,23,8,4,1),'#c79bff')}if(v%4===3){P.p(box(54,26,7,5,1.5),'#7a86bc');P.p(cap(57,26,55,19,1.6),'#5fb890');P.p(cap(58,26,61,20,1.6),'#7fd0a0')}}),
 rack:v=>art(38,104,P=>{P.p(box(1,1,35,102,4),'#4d5892',4);P.r(5,6,27,90,'#141a40');for(let i=0;i<8;i++){P.p(box(6,8+i*11,25,9,1.4),(i+v)%5===3?'#6f7cc0':'#39437c',2);P.r(9,12+i*11,8,1,'#7f8dc2');P.r(9,14+i*11,6,1,'#59649c')}P.r(5,98,27,2,'#2a3266')}),
 reactor:()=>art(84,122,P=>{P.p(box(6,96,72,25,6),'#5d69a4',6);P.p(box(14,86,56,14,5),M,5);P.r(20,104,44,8,Gl);for(let i=0;i<6;i++)P.r(23+i*7,106,4,4,['#7fe4ff','#8fffd0','#ff8fae'][i%3]);P.p(box(14,2,56,16,6),M,5);P.p(box(20,16,44,72,3),'#1d3a7a',3);P.f(box(22,17,40,70,2),'#1a3170');for(const x of[17,65])P.p(cap(x,14,x,90,2.4),Wh);P.p(cap(4,30,4,110,3),'#7a5f9c');P.p(cap(80,40,80,110,3),'#4f8fb0')}),
 holo:()=>art(100,46,P=>{P.p(poly([28,20],[72,20],[80,44],[20,44]),'#4d5892',10);P.p(ell(50,18,48,11),M,6);P.f(ell(50,16,42,8),'#1a2a60');P.f(ell(50,16,30,5),'#2f5fa8');P.f(ell(50,16,16,2.6),'#8fe4ff');for(let i=0;i<7;i++)P.r(30+i*7,32,4,3,i%2?'#7fe4ff':'#ff9ac0')}),
 plant:v=>art(44,66,P=>{const g=['#3f9a88','#57b898','#2f7a7c'];const L=v?[[22,46,8,12],[22,46,36,10],[22,46,16,4],[22,46,29,3],[22,46,4,26],[22,46,40,24]]:[[22,46,10,22],[22,46,34,20],[22,46,22,8],[22,46,4,34],[22,46,40,33]];L.forEach(([a,b,c,d],i)=>P.p(cap(a,b,c,d,1.6,v?4.6:6.4),g[i%3],4));P.p(poly([10,44],[34,44],[30,64],[14,64]),Wh,6);P.r(13,49,18,2,'#7f8dc2')}),
 sofa:c=>art(96,46,P=>{P.p(box(6,2,84,30,8),c,7);for(const x of[10,37,64])P.p(box(x,28,25,10,4),mix(c,'#fff',.1),5);P.p(box(0,16,13,24,5),mix(c,INK,.12),5);P.p(box(83,16,13,24,5),mix(c,INK,.12),5);P.p(box(6,36,84,6,2),Mk,3);for(const x of[12,82])P.r(x,42,5,3,'#2a3064')}),
 arcade:c=>art(38,86,P=>{P.p(poly([4,4],[32,2],[35,84],[3,84]),c,5);P.r(8,8,22,8,mix(c,'#fff',.55));P.p(box(7,19,25,23,2),'#232a5c',3);P.r(10,22,19,17,Gl);P.p(poly([3,46],[34,46],[36,56],[1,56]),mix(c,INK,.25),3);P.p(cap(11,48,10,43,1),Wh);P.p(ell(10,42,2.2),'#ff7f9a');P.r(19,49,3,2,'#ffe28a');P.r(25,49,3,2,'#7fe4ff');P.r(9,62,20,14,mix(c,INK,.45));P.r(13,66,5,1,'#ffe28a')}),
 vend:c=>art(42,90,P=>{P.p(box(1,1,40,88,5),c,5);P.r(5,9,23,60,'#13204c');for(let j=0;j<5;j++){P.r(5,19+j*12,23,1,'#5f6ba4');for(let i=0;i<4;i++)P.p(box(6.5+i*5.4,12+j*12,4,7,1.4),['#ff9ab8','#7fe4ff','#ffd08a','#a99bff','#8fe8b8'][(i*2+j)%5],2)}P.t(poly([7,10],[13,10],[5,40],[5,24]),'#fff',.16);P.r(31,12,7,10,Gl);P.r(32,14,5,2,'#8fffd0');P.r(31,26,7,8,mix(c,INK,.4));P.r(8,74,20,8,INK)}),
 tank:()=>art(92,80,P=>{P.p(box(2,46,88,33,4),'#5d69a4',5);P.r(8,54,34,18,Gl);P.r(48,54,34,18,Gl);P.r(24,62,4,1,Wh);P.r(64,62,4,1,Wh);P.p(box(2,2,88,46,5),M,4);P.f(box(6,6,80,38,3),'#1d5a92');P.f(box(6,30,80,14,2),'#1a4a80');for(const[x,h,c]of[[14,18,'#3f9a88'],[20,24,'#57b898'],[70,22,'#3f9a88'],[77,15,'#e07ab0'],[62,12,'#c79bff']])P.p(cap(x,43,x+2,43-h,2.4,1.2),c);P.p(ell(42,43,12,4),'#8a7ab0')}),
 shelf:v=>art(66,84,P=>{for(const x of[4,60])P.p(cap(x,2,x,82,2),M);for(let j=0;j<4;j++){P.p(box(2,18+j*20,62,3,1),M,2);let x=7;while(x<54){const w=5+((x*7+j*11+v*5)%9),h=7+((x*3+j*5)%8);P.p(box(x,18+j*20-h,w,h,1.6),['#c79bff','#6fb8e8','#e8a0c8','#7f8dc2','#ffd08a','#8fe0c8'][(x+j*3+v)%6],3);x+=w+2}}}),
 crate:c=>art(38,32,P=>{P.p(box(1,1,36,30,3),c,3);P.r(5,5,28,1,mix(c,'#fff',.4));P.p(box(6,8,26,16,2),mix(c,INK,.2),2);P.r(15,14,8,3,'#dfe6ff');P.r(3,27,32,1,mix(c,INK,.5))}),
 locker:c=>art(34,92,P=>{P.p(box(1,1,32,90,4),M,4);P.f(box(5,6,24,70,3),'#141a40');P.p(ell(17,21,8.4),'#dfe4f7',6);P.f(ell(18,21,6),'#22306a');P.r(14,17,3,2,'#9fd0ff');P.p(box(8,30,18,26,5),c,6);P.p(cap(10,34,8,52,3),c);P.p(cap(24,34,26,52,3),c);P.p(cap(13,54,13,72,3.6),c);P.p(cap(21,54,21,72,3.6),c);P.r(13,37,8,5,'#3f4a80');P.r(14,38,2,2,'#7fe4ff');P.t(poly([6,8],[14,8],[6,40]),'#fff',.14);P.r(10,81,14,3,'#8fffd0')}),
 hatch:()=>art(108,108,P=>{P.p(ell(54,54,53),M,8);P.p(ell(54,54,43),'#5d69a4',5);for(let i=0;i<12;i++){const a=i*.5236;P.p(ell(54+Math.cos(a)*48,54+Math.sin(a)*48,2.4),Wh)}P.f(ell(54,54,35),'#0b0e2a')}),
 printer:()=>art(74,94,P=>{P.p(box(2,60,70,33,4),'#5d69a4',5);P.r(10,68,24,12,Gl);P.r(13,71,14,1,'#7fe4ff');P.r(13,74,9,1,'#8fffd0');P.p(ell(50,74,4),'#ff9ab8');P.p(ell(61,74,3),'#ffd08a');for(const x of[7,67])P.p(cap(x,6,x,60,2.6),Wh);P.p(box(2,1,70,9,3),M,4);P.t(box(9,10,56,50,1),'#7fc4ff',.2);P.p(box(14,54,46,6,2),'#39437c',3)}),
 arm:()=>art(60,26,P=>{P.p(poly([12,10],[48,10],[56,25],[4,25]),'#5d69a4',6);P.p(ell(30,9,12,8),'#e0a05a',5);P.r(14,18,32,2,'#ffd08a')}),
 tube:c=>art(34,104,P=>{P.p(box(2,86,30,17,4),M,5);P.p(box(2,1,30,13,4),M,5);P.f(box(5,13,24,74,2),mix(c,INK,.55));P.t(box(5,13,24,74,2),c,.25);P.p(cap(17,38,17,62,6,8),mix(c,'#fff',.25),6);P.p(ell(17,34,7,8),mix(c,'#fff',.35),6);for(let i=0;i<4;i++)P.r(12+i*3,31+(i%2)*3,2,2,mix(c,'#fff',.75));P.p(cap(12,60,9,74,2,1),mix(c,'#fff',.2));P.p(cap(17,62,18,78,2,1),mix(c,'#fff',.2));P.p(cap(22,60,25,74,2,1),mix(c,'#fff',.2));P.t(box(7,15,3,70,1),'#fff',.35);P.r(10,92,14,3,Gl);P.r(11,93,5,1,c)}),
 console:c=>art(56,56,P=>{P.p(poly([10,22],[46,22],[52,55],[4,55]),'#5d69a4',7);P.p(poly([4,14],[52,8],[54,20],[6,27]),Wh,4);for(let i=0;i<8;i++)P.r(10+i*5,17-i*.6,3,3,[c,'#7fe4ff','#ff9ab8','#ffd08a'][i%4]);P.r(14,34,28,12,Gl);P.r(17,37,12,1,'#7fe4ff');P.r(17,40,18,1,c)}),
 bench:()=>art(120,50,P=>{P.p(box(2,14,116,7,2.6),Wh,3);for(const x of[8,56,108])P.p(cap(x,20,x,48,2.4),Mk);P.p(box(14,26,38,20,2),M,3);P.p(box(64,30,38,16,2),'#e0a05a',3);P.r(20,34,24,1,INK);P.p(box(20,5,16,9,2),'#7a86bc');P.r(23,8,8,3,'#8fffd0');P.p(cap(50,13,58,5,1.4),'#ffd08a');P.p(ell(76,9,6),'#6fb8e8');P.p(box(92,7,14,7,1.6),'#c79bff')}),
 pedestal:()=>art(60,36,P=>{P.p(poly([14,10],[46,10],[54,35],[6,35]),'#5d69a4',7);P.p(ell(30,10,24,6),Wh,4);P.f(ell(30,9,17,3.4),'#2f5fa8');P.f(ell(30,9,9,1.8),'#bff0ff')}),
 pod:()=>art(96,56,P=>{P.p(box(2,26,92,28,8),M,7);P.r(10,42,30,6,Gl);P.r(13,44,10,1,'#8fffd0');P.p(ell(50,24,42,21),'#4f86c4',12);P.p(cap(24,28,74,28,6),'#e6e9ff');P.p(ell(28,24,7),'#cfd8f4');P.t(ell(50,24,40,19),'#9fdcff',.35);P.t(cap(26,14,52,8,2),'#fff',.6);P.r(4,32,88,2,Wh)}),
 shuttle:()=>art(176,96,P=>{P.p(poly([40,58],[8,86],[60,76]),'#5d69a4',6);P.p(cap(44,52,136,54,28,17),'#cdd6f4',20);P.p(poly([22,34],[4,4],[30,8],[56,28]),'#7a6ad0',6);P.p(ell(132,48,26,16),'#1d3a7a',10);P.t(cap(122,40,140,38,3),'#fff',.6);P.p(cap(18,46,18,60,9),'#59649c');P.f(ell(10,53,4,9),'#8fd8ff');P.p(box(60,44,30,34,5),'#a9b6e4',4);P.r(66,50,18,10,Gl);P.r(94,62,34,4,'#7a6ad0');P.r(50,36,40,2,'#7a6ad0');P.p(cap(58,80,58,92,2.4),Mk);P.p(cap(120,72,122,92,2.4),Mk);P.p(cap(50,93,66,93,2.4),Mk);P.p(cap(114,93,130,93,2.4),Mk)})
,
 /* furniture of the newer departments */
 safe:c=>art(58,72,P=>{P.p(box(2,2,54,67,6),'#59659e',5);P.p(box(8,8,42,53,4),M,4);P.p(ell(31,34,13),'#4d5892',4);P.p(ell(31,34,8.6),c,4);for(let i=0;i<3;i++){const a=i*2.094-.5;P.p(cap(31,34,31+Math.cos(a)*11,34+Math.sin(a)*11,1.5),Wh)}P.r(12,14,8,4,Gl);P.r(13,15,5,1,'#8fffd0');for(const y of[18,50])P.p(cap(9,y,9,y+7,1.8),Mk);P.r(8,69,8,3,'#2a3064');P.r(42,69,8,3,'#2a3064')}),
 files:c=>art(56,80,P=>{P.p(box(2,2,52,76,4),'#5d69a4',4);for(let j=0;j<4;j++){P.p(box(6,6+j*18,44,15,2),j%2?mix(M,INK,.1):M,3);P.p(box(20,12+j*18,16,3,1.4),Wh,1.5);P.r(9,9+j*18,8,3,[c,'#7fe4ff','#ff9ab8','#ffd08a'][j])}}),
 scope:()=>art(84,92,P=>{for(const x of[24,42,60])P.p(cap(42,52,x,88,2.2),Mk);P.p(ell(42,52,6),M,4);P.p(cap(20,64,62,24,7,9),Wh,7);P.p(cap(58,28,72,14,10,11),'#7a86bc',7);P.f(ell(75,11,8,7),'#1d3a7a');P.f(ell(76,10,4,3),'#8fd8ff');P.p(cap(16,68,21,63,3.4),'#4d5892');P.r(34,46,10,2,'#ffb35c')}),
 globe:()=>art(62,84,P=>{P.p(cap(31,62,31,78,3),Mk);P.p(box(14,75,34,7,3),M,3);P.p(cap(7,33,31,62,1.8),Wh);P.p(cap(55,33,31,62,1.8),Wh);P.p(ell(31,31,23),'#2f6fb0',14);for(const[x,y,a,b]of[[22,22,8,6],[27,38,6,8],[42,28,7,9],[38,46,5,3]])P.p(ell(x,y,a,b),'#58b890',3,{soft:1});P.t(ell(23,20,7,5),'#fff',.25)}),
 easel:v=>art(56,82,P=>{P.p(cap(28,4,14,79,1.8),'#a07a68');P.p(cap(28,4,43,79,1.8),'#a07a68');P.p(cap(12,54,45,54,1.8),'#a07a68');P.p(box(6,10,44,42,2),Wh,3);P.f(box(9,13,38,36,1),['#3a2a72','#1f4a72','#6a2f62'][v%3]);P.f(ell(33,24,6),['#ffd0a0','#ffe28a','#a8f0e8'][v%3]);P.p(poly([9,49],[9,38],[20,30],[31,41],[38,36],[47,43],[47,49]),['#8a5ad0','#3f9ac0','#e87a98'][v%3],4)}),
 camera:()=>art(66,86,P=>{for(const x of[18,34,50])P.p(cap(34,46,x,83,2),Mk);P.p(box(12,20,36,24,4),'#4d5892',5);P.p(cap(48,32,57,32,7,8),'#39437c',5);P.f(ell(61,32,4,6.4),'#7fe8ff');P.p(ell(20,13,8),M,4);P.p(ell(37,13,8),M,4);P.p(ell(20,13,3),'#39437c');P.p(ell(37,13,3),'#39437c');P.p(ell(17,26,2),'#ff7f9a');P.r(24,30,14,8,Gl);P.r(26,32,8,1,'#8fffd0')}),
 lamp:c=>art(40,92,P=>{P.p(box(10,85,20,6,2),Mk,3);P.p(cap(20,86,20,28,1.8),M);P.p(poly([4,8],[30,2],[36,24],[12,30]),'#4d5892',5);P.f(poly([30,3],[36,24],[32,25],[27,4]),mix(c,'#fff',.6))}),
 conveyor:()=>art(128,46,P=>{for(const x of[14,64,114])P.p(cap(x,26,x,44,2.6),Mk);P.p(box(2,18,124,12,6),'#4d5892',5);for(let i=0;i<9;i++)P.p(ell(10+i*13.5,24,4),'#8d9acb',3);for(const[x,c,w]of[[14,'#c08a6a',20],[52,'#6fa8b8',16],[88,'#c79bff',22]]){P.p(box(x,18-w*.75,w,w*.75,2),c,3);P.r(x+w/2-2,18-w*.75,3,w*.75-1,mix(c,'#fff',.35))}}),
 stall:c=>art(104,92,P=>{for(const x of[8,96])P.p(cap(x,18,x,90,2.4),M);P.p(box(4,54,96,34,3),'#5d69a4',5);P.p(box(2,50,100,7,2.6),Wh,3);for(let i=0;i<8;i++)P.p(poly([2+i*12.5,6],[14.5+i*12.5,6],[14.5+i*12.5,20],[8+i*12.5,25],[2+i*12.5,20]),i%2?'#eef2ff':c,4);P.p(box(0,2,104,6,2),mix(c,INK,.2),3);let i=0;for(const x of[12,26,40,56,72,86])P.p(box(x,38+(i%3),9,12-(i%3),2.4),['#ff9ab8','#7fe4ff','#ffd08a','#a99bff','#8fe8b8','#ffb35c'][i++],3);P.r(16,64,26,14,Gl);P.r(19,68,14,1,c);P.r(19,72,18,1,'#7fe4ff')}),
 booth:c=>art(54,100,P=>{P.p(box(2,2,50,96,7),mix(c,INK,.1),6);P.f(box(8,12,38,76,4),'#17224a');P.p(box(12,60,30,8,3),mix(c,'#fff',.2),4);P.p(cap(34,28,34,46,1.4),Wh);P.p(ell(34,26,4,5),'#ffb35c',3);for(let j=0;j<5;j++)for(let i=0;i<4;i++)P.r(12+i*4,18+j*5,2,2,'#33407c');P.r(14,5,26,3,'#8fffd0');P.t(poly([10,14],[18,14],[10,48]),'#fff',.13)}),
 kanban:()=>art(92,80,P=>{for(const x of[14,78])P.p(cap(x,54,x,78,2),Mk);P.p(cap(6,78,22,78,1.6),Mk);P.p(cap(70,78,86,78,1.6),Mk);P.p(box(2,2,88,56,4),Wh,4);P.f(box(6,6,80,48,2),'#232d66');for(let i=0;i<3;i++){P.r(9+i*26,9,22,2,'#8fa4e0');for(let j=0;j<4-i;j++)P.p(box(9+i*26,14+j*10,22,8,1.4),['#ffd08a','#8fe0c8','#e8a0e0','#7fc4ff'][(i*2+j)%4],2)}}),
 press:()=>art(92,82,P=>{P.p(box(4,46,84,34,5),'#5d69a4',6);P.p(box(10,8,72,20,6),M,6);P.p(cap(20,34,72,34,6),'#39437c');P.p(cap(20,34,72,34,2),Wh);for(const x of[14,78])P.p(cap(x,20,x,50,3),Wh);P.p(box(26,52,44,5,1.4),'#f4f6ff',2);P.p(box(28,47,40,5,1.4),'#e6eaff',2);P.r(14,62,20,10,Gl);P.r(16,65,10,1,'#7fe4ff');for(let i=0;i<4;i++)P.p(ell(48+i*9,67,3),['#7fe4ff','#ff9ab8','#ffe28a','#39437c'][i],2)}),
 gate:()=>art(72,106,P=>{P.p(box(2,2,68,14,6),M,5);for(const x of[2,56]){P.p(box(x,10,14,94,5),'#5d69a4',5);for(let i=0;i<6;i++)P.r(x+6,22+i*12,2,7,'#7fe4ff')}P.r(26,6,20,5,Gl);P.r(29,8,8,1,'#8fffd0');P.t(box(16,16,40,88,1),'#7fc4ff',.1)}),
 lectern:c=>art(48,68,P=>{P.p(poly([14,24],[34,24],[38,66],[10,66]),'#5d69a4',6);P.p(poly([4,18],[42,8],[44,18],[6,28]),Wh,4);P.p(ell(24,44,6),c,4);P.p(cap(30,10,35,0,1),Mk);P.p(ell(35.5,2,2.2),'#ff9ab8')}),
 brain:()=>art(64,102,P=>{P.p(box(6,82,52,18,5),'#5d69a4',5);P.p(box(6,2,52,12,5),M,5);P.f(box(10,14,44,70,3),'#251c5c');for(const[x,y,r]of[[26,40,10],[39,38,10],[22,52,8],[42,52,9],[32,56,9],[32,34,8]])P.p(ell(x,y,r,r*.86),'#c79bff',6);P.p(cap(32,60,30,80,2.6,1.4),'#a88ae0');P.t(box(10,14,44,70,3),'#7fa8ff',.14);P.r(14,90,18,3,Gl);P.r(15,91,8,1,'#e8c8ff')}),
 bed:c=>art(64,20,P=>{P.p(ell(32,12,30,7),mix(c,INK,.2),5);P.p(ell(32,9,23,4.4),c,4)}),
 tree:()=>art(110,104,P=>{P.p(box(20,84,70,19,6),Wh,5);P.p(ell(55,85,32,4),'#4a3a5c',2);P.p(cap(55,84,52,50,5,3.4),'#7a5a78');P.p(cap(53,62,32,42,2.6,1.6),'#7a5a78');P.p(cap(52,56,74,36,2.6,1.6),'#7a5a78');const g=['#2f8a7c','#3fa890','#58c4a4','#7fdcb8'];[[30,40,15,0],[78,36,15,0],[54,28,19,1],[38,28,13,2],[68,24,13,2],[52,16,12,3]].forEach(([x,y,r,c])=>P.p(ell(x,y,r,r*.82),g[c],6));for(const[x,y]of[[34,32],[60,20],[76,32],[46,38],[64,40]])P.p(ell(x,y,2.4),'#ffb0d0');for(const[x,c]of[[30,'#58c4a4'],[38,'#c79bff'],[72,'#ffd08a'],[82,'#58c4a4']])P.p(cap(x,84,x-2,76,1.2,2),c)}),
 climb:()=>art(58,100,P=>{for(const[x,a,b]of[[14,98,20],[42,98,52]])P.p(cap(x,a,x,b,3.4),'#a88cc8');for(let i=0;i<9;i++)P.r(11,28+i*8,7,1,'#7a62a0');for(const[x,y,w,c]of[[2,18,30,'#6fb8e8'],[26,48,30,'#e8a0c8'],[4,72,30,'#8fe0c8']])P.p(box(x,y,w,6,2.6),c,3);P.p(box(6,0,22,18,6),'#c8b4e8',4);P.p(ell(17,10,5.4),'#2a2458',1);P.p(cap(48,54,48,66,.8),Wh);P.p(ell(48,68,2.8),'#ffb35c');P.p(box(2,93,54,6,2),Mk,3)})
};
/* places to work made for the body that uses them. hx, hy: where the paws, arms or feet reach */
const palArt=(L,c)=>{const q=L.kind==='quad',hx=q?L.len*.16+L.sh*.62+1:{octo:21,hop:16,jelly:25,hexa:20}[L.kind],hy=q?L.sh*.72:{octo:22,hop:16,jelly:28,hexa:13}[L.kind];return{hx,hy,sx:Math.round(hx+13),sy:Math.round(hy+24),img:art(76,72,P=>{const Y=v=>71-v;
  P.p(cap(hx+12,Y(2),hx+17,Y(hy+10),2),Mk);P.p(box(hx+10,Y(hy+27),29,21,3),'#3a437c',3);P.r(hx+13,Y(hy+24),23,15,'#0f1a3c');P.p(cap(hx+4,Y(2),hx+26,Y(2),2.2),Mk);
  if(L.kind==='jelly'){P.p(cap(hx+4,Y(3),hx+4,Y(hy-6),2),M);P.p(ell(hx+4,Y(hy-6),7,3),Wh,3);P.p(ell(hx+3,Y(hy+1),6),'#7fd4ff',5);P.t(ell(hx+1,Y(hy+3),2),'#fff',.8)}
  else if(L.kind==='octo'){P.p(box(hx-3,Y(38),11,37,3),'#5d69a4',4);for(let i=0;i<6;i++)P.p(ell(hx+(i%2?4.5:.5),Y(13+i*4.4),1.9),['#ff9ab8','#7fe4ff','#ffd08a','#a99bff'][i%4],1.4)}
  else if(L.kind==='hexa'){P.p(box(hx-3,Y(24),15,23,3),'#5d69a4',4);P.r(hx-1,Y(20),8,12,Gl);for(let i=0;i<6;i++)P.r(hx+(i%2)*4,Y(18-(i>>1)*4),2,2,i%3?'#8fffd0':'#ffb070')}
  else{P.p(poly([hx-6,Y(hy-3)],[hx+11,Y(hy+1)],[hx+13,Y(1)],[hx-2,Y(1)]),'#5d69a4',5);P.p(poly([hx-7,Y(hy-3)],[hx+11,Y(hy+2)],[hx+11,Y(hy-2)],[hx-7,Y(hy-6)]),Wh,2);for(let i=0;i<3;i++)P.p(ell(hx-2+i*5,Y(hy-2.4+i*1.3),2.1,1.2),[c,'#7fe4ff','#ff9ab8'][i],1.2);P.r(hx+2,Y(hy*.55),6,2,c)}})}};

/* what a word on the plan stands for: [painter, its argument, where people stand, their pose there]. x is from the left edge */
const KIT={holo:['holo',0,[[-14,1,'use'],[114,-1,'use']]],plant:['plant',0,[[-12,1,'idle']]],plant2:['plant',1,[[54,-1,'idle']]],lectern:['lectern','#7fc4ff',[[-10,1,'use']]],globe:['globe',0,[[-12,1,'use'],[74,-1,'think']]],files:['files','#ffd08a',[[-10,1,'use']]],
 safe:['safe','#e8c87a',[[68,-1,'use']]],scope:['scope',0,[[2,1,'use']]],console:['console','#7fd8ff',[[-10,1,'use']]],bench:['bench',0,[[20,1,'use'],[104,-1,'use']]],bench2:['bench',0,[[30,1,'use']]],rack:['rack',0,[[48,-1,'use']]],arm:['arm',0,[[-14,1,'use']]],
 gate:['gate',0,[[36,1,'idle']]],reactor:['reactor',0,[[-16,1,'use'],[98,-1,'idle']]],brain:['brain',0,[[-12,1,'use'],[76,-1,'think']]],shelf:['shelf',0,[[30,1,'use']]],kanban:['kanban',0,[[20,1,'use'],[102,-1,'talk']]],pedestal:['pedestal',0,[[-14,1,'use'],[72,-1,'think']]],
 tree:['tree',0,[[6,1,'idle'],[104,-1,'idle'],[20,1,'lie']]],bed:['bed','#e8a0c8',[[30,1,'lie']]],bed2:['bed','#7fb8f0',[[30,-1,'lie']]],bed3:['bed','#ffc88a',[[30,1,'lie']]],climb:['climb',0,[[70,-1,'idle']]],tank:['tank',0,[[24,1,'idle'],[78,-1,'idle']]],
 sofa:['sofa','#7a68c8',[[22,1,'sit'],[76,-1,'sit']]],sofa2:['sofa','#4f86b8',[[22,1,'sit'],[50,1,'sit'],[78,-1,'sit']]],sofa3:['sofa','#a85f98',[[22,1,'sit'],[76,-1,'sit']]],arcade:['arcade','#5f6fd8',[[44,-1,'use']]],arcade2:['arcade','#b868b8',[[44,-1,'use']]],arcade3:['arcade','#4f9a98',[[44,-1,'use']]],
 vend:['vend','#4f9ac8',[[50,-1,'use']]],vend2:['vend','#8a5fc0',[[-8,1,'use']]],easel:['easel',1,[[-8,1,'use']]],camera:['camera',0,[[-6,1,'use']]],tube2:['tube','#8fffd0',[[46,-1,'idle']]],press:['press',0,[[-10,1,'use']]],printer:['printer',0,[[88,-1,'use']]],lamp:['lamp','#ffd08a',[]],
 conveyor:['conveyor',0,[[24,1,'use'],[110,-1,'use']]],crate:['crate','#7a86c8',[]],crate2:['crate','#c08a6a',[]],stall:['stall','#e87a6a',[[26,1,'use'],[92,-1,'talk']]],booth:['booth','#5f9ad8',[[64,-1,'talk']]],booth2:['booth','#c86a98',[[-10,1,'talk']]],
 locker:['locker','#8b78d8',[]],locker2:['locker','#5aa8c8',[[42,-1,'use']]],locker3:['locker','#e8a070',[]],shuttle:['shuttle',0,[[20,1,'use'],[150,-1,'idle']]],pod:['pod',0,[[-12,1,'use']]]};
const SOLO=new Set(['bed','bed2','bed3','tree','sofa','sofa2','sofa3']);
const memo={},picture=(k,...a)=>memo[k+a.join()]??=PR[k](...a);
const chair=c=>picture('chair',c),desk=(v,c)=>picture('desk',v%4,c);

/* ---------- where everything stands. Decided without painting, so a test can read it ---------- */
const ROOMS={},props=[],screens=[],windows=[],lamps=[],anims=[],seats=[],spots=[],doors=[],bays=[];
const WIDTH={holo:100,plant:44,plant2:44,lectern:48,globe:62,files:56,safe:58,scope:84,console:56,bench:120,bench2:120,rack:38,arm:60,gate:72,reactor:84,brain:64,shelf:66,kanban:92,pedestal:60,tree:110,bed:64,bed2:64,bed3:64,climb:58,tank:92,sofa:96,sofa2:96,sofa3:96,arcade:38,arcade2:38,arcade3:38,vend:42,vend2:42,easel:56,camera:66,tube2:34,press:92,printer:74,lamp:40,conveyor:128,crate:38,crate2:38,stall:104,booth:54,booth2:54,locker:34,locker2:34,locker3:34,shuttle:176,pod:96};
/* layout(departments): [{id, agents:[{id}]}]; called once */
function layout(departments){
  const by=new Map(departments.map(d=>[d.id,d]));
  PLAN.forEach((row,r)=>row.forEach((id,side)=>{
    const f=DECKS-1-r,x1=side?LX+LH:EDGE,[wall,c,amb,wallArt,floor]=STYLE[id],d=by.get(id);
    const o=ROOMS[id]={id,f,x1,x2:x1+RW,y:fy(f)+26,g:ground(f),wall,c,amb,en:d?d.en:COMMONS[id][0],ar:d?d.ar:COMMONS[id][1],dept:!!d,manager:d?d.manager:null,seats:[]};
    o.lights=[...Array(9)].map((_,i)=>Math.round(x1+RW*(i+.5)/9));
    // seats: the first half looks right, the second half left, so the two groups meet back to back; equipment stands between
    const who=d?d.agents.map(a=>a.id):id==='core'||id==='dock'?[null,null]:[],n=who.length,half=Math.ceil(n/2),items=[],eq=floor.slice();
    const sheet=n>=10?eq.slice(0,2):eq;let e=0;
    if(n>2)for(let i=0;i<n;i++){items.push(i<half?'R':'L');if(i<n-1&&(n>=10?[2,6]:[1,3,5]).includes(i)&&e<sheet.length)items.push(sheet[e++])}
    else{items.push('R');items.push(...sheet);items.push('L')}
    if(!n){items.shift();items.pop()}
    const wide=(k,i)=>k==='R'?(items[i+1]==='R'?86:95):k==='L'?(items[i-1]==='L'?86:95):WIDTH[k];
    const total=items.reduce((s,k,i)=>s+wide(k,i),0),gap=Math.max(0,(RW-44-total)/Math.max(1,items.length-1));let x=x1+22,s=0;
    items.forEach((k,i)=>{const w=wide(k,i);
      if(k==='R'||k==='L'){const dir=k==='R'?1:-1,seat={room:id,f,x:Math.round(dir>0?x+20:x+w-20),dir,who:who[s++],v:seats.length,g:o.g+4,c,guest:!d};seats.push(seat);o.seats.push(seat);
        lamps.push({f,x:seat.x+dir*52,y:o.g-44,r:42,c,a:.3,seat})}
      else{const[art0,arg,at]=KIT[k],px=Math.round(x),p={room:id,f,k:art0,arg:art0==='plant'||art0==='rack'?(art0==='rack'?i:arg):arg,x:px,w,sh:1};props.push(p);
        at.forEach(([q,dir,pose])=>{const X=cl(px+q,x1+18,o.x2-18);spots.push({room:id,f,x:X,d:dir,p:pose,by:null,solo:SOLO.has(k)})});
        const A={holo:['globe',50,-52],pedestal:['model',30,-54],reactor:['reactor',22,-101],printer:['print',9,-79],arm:['arm',30,-15],tube:['bub',17,-86],tank:['fish',6,-71],brain:['pulse',32,-60]}[art0];if(A)anims.push({f,t:A[0],x:px+A[1],y:o.g+4+(A[2]-(art0==='holo'?3:0)),c});
        const G={holo:[50,-46,60,'#6fd0ff',.42,1],pedestal:[30,-48,52,'#c79bff',.4,1],reactor:[42,-60,84,'#5fb8ff',.5,.6],tank:[46,-48,56,'#5fc0ff',.34],brain:[32,-54,54,'#c79bff',.42,.8],printer:[37,-46,46,'#7fc4ff',.3],arcade:[19,-58,30,'#8f9cff',.3],vend:[18,-50,36,'#7fd0ff',.28],stall:[52,-50,50,'#ffc08a',.24],tube:[17,-48,38,'#8fffd0',.28],lamp:[34,-72,50,'#ffd08a',.5],booth:[27,-60,40,'#8fd8ff',.22],scope:[60,-74,30,'#7fd8ff',.2]}[art0];if(G)lamps.push({f,x:px+G[0],y:o.g+G[1],r:G[2],c:G[3],a:G[4],p:G[5]})}
      x+=w+gap});
    // open floor between things is somewhere to stand too
    for(const q of[.18,.42,.64,.86])spots.push({room:id,f,x:Math.round(x1+RW*q),d:q<.5?1:-1,p:'idle',by:null});
    // the wall: pictures and windows, evenly spread
    const wd={win:id==='garden'?168:132,crew:96,art:92,movie:104,map:104,flow:84,stars:92,doc:60,code:62,swatch:56,radar:62,wave:86,game:92,shop:84},tw=wallArt.reduce((a,k)=>a+wd[k],0),g2=(RW-60-tw)/wallArt.length;let wx=x1+30+g2/2;
    wallArt.forEach((k,i)=>{const w=wd[k],X=Math.round(wx);if(k==='win')windows.push([f,X,o.y+31,w,48]);else{screens.push({f,x:X,y:o.y+32,w,h:k==='code'||k==='doc'||k==='swatch'||k==='radar'?38:44,kind:k,s:i*3+r+side*5,room:id});lamps.push({f,x:X+w/2,y:o.y+54,r:w*.8,c,a:.12})}wx+=w+g2});
    if(id==='dock')bays.push({f,x:x1+RW*.62,y:o.y+71});
  }));
  for(let f=0;f<DECKS;f++)doors.push({x:LX-LH+6,f,o:0},{x:LX+LH-7,f,o:0});
  return{ROOMS,seats,spots}
}
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- painting one deck ---------- */
let sg=null;
const R=(x,y,w,h,c)=>{sg.fillStyle=c;sg.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
const bev=(x,y,w,h,c,k=1)=>{R(x,y,w,h,c);R(x,y,w,k,mix(c,'#d8f0ff',.35));R(x,y,k,h,mix(c,'#d8f0ff',.18));R(x,y+h-k,w,k,mix(c,INK,.5));R(x+w-k,y,k,h,mix(c,INK,.35))};
const blit=(img,x,y)=>sg.drawImage(img,Math.round(x),Math.round(y));
const frameArt=(x,y,w,h)=>blit(art(w+14,h+14,P=>{P.p(box(1,1,w+12,h+12,7),M,5);P.f(box(6,6,w+2,h+2,3),'#0b0e2a')}),x-7,y-7);
const winArt=(x,y,w,h)=>blit(art(w+18,h+18,P=>{P.p(box(1,1,w+16,h+16,10),Wh,6);P.p(box(6,6,w+6,h+6,7),Mk,3)}),x-9,y-9);
function room(o){
  const{x1,x2,y,g,wall:c}=o,w=x2-x1,h=ROOMH;
  const D=mix(c,INK,.45),L=mix(c,'#bfe0ff',.14);
  R(x1,y,w,h,c);
  // panelled back wall: rows of plates, each a touch different
  for(let x=x1,i=0;x<x2;x+=44,i++){const pw=Math.min(44,x2-x);for(const[py,ph]of[[y+18,34],[y+52,40],[y+92,20]]){const q=mix(c,rnd()<.5?INK:'#a8c8ff',rnd()*.09);R(x,py,pw,ph,q);R(x,py,pw,1,L);R(x,py,1,ph,L);R(x+pw-1,py,1,ph,D);R(x,py+ph-1,pw,1,D);R(x+3,py+3,1,1,L);R(x+pw-4,py+3,1,1,L)}
    const k=rnd();if(k<.24){for(let j=0;j<5;j++){R(x+10,y+60+j*4,24,2,D);R(x+10,y+62+j*4,24,1,L)}}else if(k<.4){bev(x+12,y+58,18,22,mix(c,INK,.3));R(x+15,y+61,12,6,'#17224a');R(x+16,y+63,5,1,'#7fe4ff');R(x+15,y+70,3,3,'#ff8fae');R(x+20,y+70,3,3,'#8fffd0')}}
  // recess at the top with ducts
  R(x1,y,w,18,mix(c,INK,.6));for(const[py,r,q]of[[y+6,3,'#5f6ba4'],[y+13,2,'#7a5f9c']]){R(x1,py-r,w,r*2,q);R(x1,py-r,w,1,mix(q,'#fff',.45));R(x1,py+r-1,w,1,mix(q,INK,.6));for(let x=x1+18;x<x2-8;x+=66){R(x,py-r-1,5,r*2+2,mix(q,INK,.25));R(x+1,py-r-1,1,r*2+2,mix(q,'#fff',.4))}}
  // plinth
  R(x1,g-16,w,16,mix(c,INK,.35));R(x1,g-16,w,1,mix(c,'#cfe6ff',.4));R(x1,g-3,w,3,INK);for(let x=x1+8;x<x2-20;x+=30){R(x,g-11,18,5,mix(c,INK,.55));R(x+2,g-9,14,1,mix(o.c,c,.55))}
  // rounded cornice
  const co=art(26,26,P=>P.p(poly([0,0],[26,0],[14,3],[6,9],[3,17],[0,26]),HULL,5));blit(co,x1,y);sg.save();sg.translate(x2,y);sg.scale(-1,1);sg.drawImage(co,0,0);sg.restore();
  R(x1,y-26,w,26,'#343d74');for(let x=x1+6;x<x2-30;x+=58){bev(x,y-21,50,13,'#3b4580');R(x+4,y-15,42,1,'#2a3166');R(x+4,y-17,2,2,'#7f8dc2');R(x+44,y-17,2,2,'#7f8dc2')}R(x1,y-3,w,3,'#7f8dc2');R(x1,y,w,1,INK);
  // ceiling lights
  for(const x of o.lights){bev(x-20,y+16,40,5,'#8d9acb');R(x-17,y+20,34,2,'#f2fbff')}
}
function lobby(f){
  const y=fy(f)+26,g=ground(f),a=LX-LH,w=LH*2;R(a,y-26,w,26,'#343d74');R(a,y,w,ROOMH,'#38427a');R(a,y,w,14,'#1d2354');
  for(const x0 of LIFTS){
    blit(memo.portal??=art(92,ROOMH-4,P=>{P.p(box(1,1,90,ROOMH+20,12),HULL,7);P.p(box(8,14,76,ROOMH+20,8),'#4a5590',4);for(const x of[3,85])for(let i=0;i<4;i++)P.r(x,26+i*24,4,12,'#3a4480')}),x0-46,y+4);
    R(x0-30,y+26,60,ROOMH-26,'#0f1334');for(let i=0;i<5;i++)R(x0-30,y+34+i*22,60,2,'#1c2456');R(x0-20,y+26,3,ROOMH-26,'#27306a');R(x0+17,y+26,3,ROOMH-26,'#27306a');
    R(x0-32,y+24,64,2,'#c6d6f8');R(x0-32,y+24,2,ROOMH-24,'#aebce6');R(x0+30,y+24,2,ROOMH-24,'#2a3166');bev(x0-25,y+9,50,12,'#22295c')}
  bev(LX-4,y+66,8,14,'#2a3166');
  for(const x of[a,a+w-14]){blit(memo.post??=art(14,ROOMH+2,P=>{P.p(box(0,0,13,ROOMH+2,3),HULL,4)}),x,y);R(x+4,y+30,5,ROOMH-32,INK)}
}
function walkway(f){
  const g=ground(f),a=EDGE-10,b=W-EDGE+10,w=b-a;
  R(a,g,w,30,'#7d8bbd');['#46518a','#5a679e','#6e7bb0','#8290c4','#95a4d4'].forEach((c,i)=>R(a,g+i*5,w,6,c));R(a,g+25,w,2,'#c6d6f8');
  R(a,g,w,2,'#2a3166');for(let x=a+20;x<b;x+=52){const d=(x-LX)*.025;for(let i=0;i<24;i++)R(x+d*i/24,g+2+i,1,1,'#48548c')}
  for(let x=a+30;x<b-20;x+=104){R(x+8,g+8,22,1,'#a9b8e4');R(x+14,g+10,10,1,'#a9b8e4')}
  R(a-2,g+27,w+4,15,'#343d74');R(a-2,g+27,w+4,3,'#7f8dc2');R(a-2,g+30,w+4,1,'#56629a');R(a-2,g+40,w+4,2,'#1b2150');
  for(let x=a+6;x<b-20;x+=40){bev(x,g+32,30,7,'#414b86');R(x+3,g+35,2,1,'#93a2d8');R(x+25,g+35,2,1,'#93a2d8');if((x/40|0)%3===0)R(x+11,g+35,8,1,'#7fe4ff')}
}
const strips=[];
/* the deck's picture: building, furniture that nobody sits behind, frames of the screens and windows. y0 = where its top sits */
function strip(f){
  if(strips[f])return strips[f];
  const c=mkc(W,PITCH);sg=c.getContext('2d');reseed(977+f*131);sg.translate(0,-fy(f));
  R(EDGE-22,fy(f),W-EDGE*2+44,PITCH,'#4a5590');for(const o of Object.values(ROOMS))if(o.f===f)room(o);lobby(f);walkway(f);
  for(const x of[EDGE-17,W-EDGE-1]){blit(memo.end??=art(20,ROOMH+36,P=>{P.p(box(1,1,17,ROOMH+32,7),HULL,6);P.p(box(5,20,9,ROOMH-10,3),'#3f4a80',3);for(let i=0;i<4;i++)P.r(8,30+i*26,3,8,i%2?'#7fe4ff':'#2a3266')}),x,fy(f)+18)}
  for(const s of screens)if(s.f===f)frameArt(s.x,s.y,s.w,s.h);for(const[wf,x,y,w,h]of windows)if(wf===f)winArt(x,y,w,h);
  for(const b of bays)if(b.f===f)blit(picture('hatch'),b.x-54,b.y-54);
  for(const p of props)if(p.f===f){const im=picture(p.k,p.arg),y=ground(f)+5-im.height;sg.globalAlpha=.3;sg.fillStyle='#0b0a28';sg.beginPath();sg.ellipse(p.x+im.width/2+2,ground(f)+3,im.width/2,3,0,0,7);sg.fill();sg.globalAlpha=1}
  sg=null;return strips[f]=c}
/* masts and dishes over the top deck, engines under the lowest */
let caps=null;
function ends(){if(caps)return caps;const up=mkc(W,TOP),dn=mkc(W,90),steel='#5b6698';sg=up.getContext('2d');
  const slab=art(420,40,P=>{P.p(box(0,4,420,60,16),'#56619a',12)});for(let x=EDGE-24;x<W-EDGE+24;x+=380)sg.drawImage(slab,0,0,Math.min(420,W-EDGE+24-x),40,x,TOP-34,Math.min(420,W-EDGE+24-x),40);
  for(const x of[330,1560])blit(art(150,150,P=>{P.p(cap(75,150,75,40,4),steel);P.p(cap(75,60,75,8,1.6),'#8f9bcc');P.p(cap(50,96,100,96,2),steel);P.p(ell(75,7,3),'#ff7f9a');P.p(poly([75,64],[100,28],[120,62]),'#aab6e4',8);P.p(cap(104,46,116,34,1.5),'#dfe6ff');P.p(ell(118,32,2.4),'#7fe4ff')}),x,TOP-132);
  for(const x of[760,1890])blit(art(90,90,P=>{P.p(cap(45,90,45,30,3),steel);P.p(box(22,34,46,22,5),'#7d88ba',4);P.r(28,40,34,8,'#17224a');for(let i=0;i<5;i++)P.r(30+i*6,42,4,4,i%2?'#7fe4ff':'#4a66a8');P.p(cap(45,30,45,8,1.4),'#8f9bcc')}),x,TOP-98);
  sg=dn.getContext('2d');R(EDGE-16,0,W-EDGE*2+32,14,'#4a5590');R(EDGE-16,12,W-EDGE*2+32,3,'#1b2150');for(let x=EDGE;x<W-EDGE-50;x+=74)bev(x,3,62,8,'#4b568f');
  for(let i=0;i<7;i++)blit(memo.jet??=art(80,60,P=>{P.p(poly([22,0],[58,0],[70,34],[10,34]),'#6a76a8',12);P.p(cap(14,36,66,36,4),'#8f9bcc');P.f(ell(40,42,20,4),'#7fd0ff');P.f(ell(40,42,12,2),'#eafaff')}),190+i*330,14);
  sg=null;return caps={up,dn}}
/* light of a deck: one map multiplied over the picture, pools under the lamps, dark corners. Half size */
const shades=[];
function shade(f){if(shades[f])return shades[f];const c=mkc(W/2,PITCH/2),g=c.getContext('2d');g.scale(.5,.5);g.fillStyle='#fff';g.fillRect(0,0,W,PITCH);const y=26;
 const zone=(x,w,ls,amb)=>{const h=ROOMH+27;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle=amb;g.fillRect(x,y,w,h);g.globalCompositeOperation='lighter';
  for(const l of ls){const q=g.createRadialGradient(l,y+20,4,l,y+52,104);q.addColorStop(0,'rgba(140,140,120,1)');q.addColorStop(.55,'rgba(70,72,66,1)');q.addColorStop(1,'rgba(0,0,0,1)');g.fillStyle=q;g.fillRect(l-104,y,208,h);
   g.fillStyle='rgba(60,60,50,.55)';g.beginPath();g.moveTo(l-16,y+21);g.lineTo(l+16,y+21);g.lineTo(l+58,y+h);g.lineTo(l-58,y+h);g.fill()}
  const e=g.createLinearGradient(0,y+h-46,0,y+h);e.addColorStop(0,'rgba(0,0,0,1)');e.addColorStop(1,'rgba(52,52,60,1)');g.fillStyle=e;g.fillRect(x,y+h-46,w,46);
  g.globalCompositeOperation='multiply';for(const[a,b]of[[x,x+46],[x+w,x+w-46]]){const c=g.createLinearGradient(a,0,b,0);c.addColorStop(0,'#7f7fb4');c.addColorStop(1,'#fff');g.fillStyle=c;g.fillRect(x,y,w,h)}
  const c=g.createLinearGradient(0,y,0,y+30);c.addColorStop(0,'#8c8cc0');c.addColorStop(1,'#fff');g.fillStyle=c;g.fillRect(x,y,w,30);g.restore()};
 for(const o of Object.values(ROOMS))if(o.f===f)zone(o.x1,RW,o.lights,o.amb);zone(LX-LH,LH*2,LIFTS,'#8890c4');return shades[f]=c}
return{W,H,DECKS,PITCH,TOP,ROOMH,RW,LX,LH,EDGE,LIFTS,PLAN,COMMONS,fy,ground,layout,ROOMS,props,screens,windows,lamps,anims,seats,spots,doors,bays,strip,shade,ends,ready:f=>!!strips[f],picture,chair,desk,palArt,PR,Wh,M,Mk};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = OrbitStation;
