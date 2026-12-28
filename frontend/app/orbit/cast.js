/* STARNET — orbit/cast.js : what each of the company's agents looks like in the side view. A look follows the agent's id, never
   its state: humans, robots, aliens and earth and space animals, each with a build, a face and a way of moving.
   Some of the crew are animals: SCOUT is a dog because the job is following trails, SENTINEL is a fox on watch. They are the same
   agents with the same names, roles and chats; only the drawn body differs.
     lookOf(id)   the agent's look; an agent that is not one of the company's gets a steady look of its own from its id
     species(L)   [English, Arabic] for the card
   Tokens in PLAN: a head, then a build (fat thin), a size (xs s l xl), legs (wheel hover squid digi), gear and hair. */
'use strict';
const OrbitCast = (() => {
const {mix,cl}=typeof OrbitPix!=='undefined'?OrbitPix:require('./pix.js');
const C_=['#e8b48f','#c98a63','#8f5a42','#f2cdb0','#6f4636','#d9a078'];
/* drawn by hand, one by one */
const FIXED={
 agent:{h:'captain',shell:'#dbe3fb',suit:'#c7d2f4',pants:'#5a64a8',boot:'#3f4690',trim:'#4fc3ec',eye:'#8ff0ff',plate:1,coat:'#4a55b4',s:1.14,gait:{sway:.42,cad:.9}},
 'exec-vision':{h:'eye',skin:'#8f7be0',spot:'#5fd0e8',iris:'#36b6d8',suit:'#3d3f86',pants:'#8f7be0',boot:'#6f5fd0',trim:'#5fd0e8',coat:'#51489e',s:.94,legs:'squid'},
 'exec-axis':{h:'human',skin:C_[4],hair:'#dfe2f5',hs:'crop',suit:'#7a4fc0',pants:'#33326e',boot:'#23234e',trim:'#dfe4ff',coat:'#7a4fc0',plate:1,s:1.08},
 'exec-talent':{h:'antenna',skin:'#e8925a',spot:'#ffd98f',suit:'#2f7f94',pants:'#265a78',boot:'#e6e9ff',trim:'#ffd98f',s:.7,gait:{cad:1.4,lift:5.5,sway:.8}},
 'exec-helix':{h:'dome',skin:C_[3],hair:'#7a3f8f',helm:'#d3cff2',suit:'#8b78d8',pants:'#8b78d8',boot:'#4c4399',trim:'#5fd0e8',pack:1,fat:1,gait:{sway:.4,cad:.88,lift:5.5}},
 'exec-pivot':{h:'crt',shell:'#7fb2e8',eye:'#a8ffe0',suit:'#6f9cd6',legs:'hover',trim:'#dfe4ff',s:.92},
 'exec-tempo':{h:'dial',shell:'#e2e6fa',eye:'#ff8fae',suit:'#aab4e6',pants:'#6d78b8',boot:'#444c8c',trim:'#ff8fae',thin:1,mech:1,s:1.02,gait:{roll:.35,sway:.35,cad:1.1,duty:.66}},
 'exec-liaison':{h:'human',skin:C_[0],hair:'#c8643f',hs:'tail',mic:'#4fc3ec',suit:'#2aa0a8',pants:'#2a4a7a',boot:'#dfe4ff',trim:'#dff8ff',s:.95,gait:{sway:.65}},
 'software-forge':{h:'heavy',shell:'#e08a4a',eye:'#ffe28a',suit:'#c9743c',pants:'#555b8a',boot:'#3b4070',trim:'#5a608f',fat:1,plate:1,claw:1,mech:1,s:1.3,gait:{roll:.3,sway:.35,cad:.72,duty:.68,lift:4}},
 'software-vector':{h:'crt',shell:'#cfd8f6',eye:'#6fe4ff',suit:'#5f7fd0',pants:'#aab6e8',boot:'#4a58a8',trim:'#6fe4ff',thin:1,mech:1,s:.76,gait:{roll:.4,cad:1.35,sway:.6}},
 'software-nexus':{h:'grey',skin:'#a9bccb',spot:'#6fa8c4',suit:'#38407c',pants:'#38407c',boot:'#6fe4ff',trim:'#6fe4ff',thin:1,s:1.24,arms4:1,gait:{sway:.35,cad:.82,stride:.8}},
 'software-stack':{h:'dome',inside:'mirror',glass:'#d08a4a',helm:'#7fc48f',suit:'#5aa878',pants:'#5aa878',boot:'#2f6a5a',trim:'#e4f5ea',pack:1,fat:1,s:.82,gait:{cad:1.15,sway:.5}},
 'software-front':{h:'human',skin:C_[1],hair:'#e86aa8',hs:'bob',visor:'#6fe4ff',suit:'#e6e9ff',pants:'#4b4fa0',boot:'#e86aa8',trim:'#e86aa8',gait:{sway:.65,cad:1.05}},
 'software-wave':{h:'dome',inside:'fish',skin:'#ff9a5c',skin2:'#ffd08a',helm:'#9fd8ea',suit:'#2f86b8',pants:'#2f86b8',boot:'#1f5088',trim:'#ffd08a',pack:1},
 'software-integrate':{h:'human',skin:C_[2],hair:'#3a2a50',hs:'spike',beard:1,suit:'#4b63b8',pants:'#3a3f78',boot:'#23234e',trim:'#8fe0c0',steel:1,s:1.1},
 'software-arch':{h:'antenna',skin:'#5f9fe8',spot:'#c8f2ff',suit:'#e0e4fa',pants:'#7f8ad0',boot:'#5f9fe8',trim:'#5f9fe8',thin:1,s:1.18,neck:9,digi:1,gait:{cad:.9}},
 'creative-iris':{h:'eye',skin:'#e070b8',spot:'#8fe8ff',iris:'#7a4fe0',suit:'#5c3a9c',pants:'#40307c',boot:'#8fe8ff',trim:'#ffb8e0',coat:'#7848b8',tailH:1},
 'creative-prism':{h:'crystal',skin:'#6fd8f0',suit:'#b088e8',pants:'#5a4aa0',boot:'#6fd8f0',trim:'#f4d8ff',thin:1,s:.96},
 'creative-motion':{h:'crt',shell:'#f0a8d0',eye:'#ffe6f6',suit:'#c878c0',legs:'wheel',trim:'#ffe6f6'},
 'creative-sonic':{h:'human',skin:C_[3],hair:'#4a8fe0',hs:'spike',phones:'#ffb35c',suit:'#40356e',pants:'#5a5fb0',boot:'#ffb35c',trim:'#ffb35c',s:.93,gait:{bounce:1.6,sway:.7}},
 'creative-quill':{h:'bird',skin:'#5fb8a8',spot:'#f0d878',crest:'#e87a98',beak:'#f0b050',suit:'#7a4a8c',pants:'#4a3a74',boot:'#f0b050',trim:'#f0d878',digi:1,s:1.05,gait:{lift:6.5}},
 'creative-frame':{h:'lens',shell:'#8a92d8',eye:'#7fe8ff',suit:'#6a70bc',pants:'#4f5598',boot:'#e6e9ff',trim:'#e87a98',thin:1,mech:1,gait:{roll:.5}},
 'creative-type':{h:'human',skin:C_[5],hair:'#2f2a58',hs:'puff',suit:'#f0f0ff',pants:'#7a58b8',boot:'#3a2f70',trim:'#7a58b8',coat:'#c9c4f0',implant:'#7fe4ff',s:1.02},
 'creative-brand':{h:'blob',skin:'#8fd888',suit:'#e8a0c8',pants:'#c878a8',boot:'#8a4a8c',trim:'#fff',fat:1,s:.72,gait:{cad:1.3,sway:.7}}
};
const PLAN={
 finlegal:{suit:['#4f6f8f','#3f5a86','#6a7fa8','#445a7a'],trim:'#e8c87a',is:{
  cash:'dial l coat',lex:'owl coat',audit:'lynx',ledger:'crt thin wheel',forecast:'crystal thin l',comply:'H bun glass coat',contract:'grey thin arms4 l',risk:'gecko digi s'}},
 research:{suit:['#e2e8fa','#7f9fd8','#c9d6f4','#5a78b8'],trim:'#7fe4ff',is:{
  nova:'H long coat glass l',scout:'dog',oracle:'eye squid coat',signal:'bunny',trend:'moth thin',metric:'lens mech thin',survey:'mush fat s',map:'deer'}},
 infrasec:{suit:['#3d4a7c','#54629c','#2f3d6e','#46507f'],trim:'#ffa87a',is:{
  aegis:'heavy fat plate claw mech xl',cloud:'jelly',vault:'dome fat pack mirror l',sentinel:'fox',lock:'helm plate mech',relay:'zipp',recover:'bear fat plate l',sage:'sprout coat s'}},
 marketing:{suit:['#d8689c','#8a5ad0','#e88a6a','#b04f9c'],trim:'#ffd08a',is:{
  echo:'H wave mic l',rank:'antenna thin digi l',pulse:'orb hover s',campaign:'bird digi',funnel:'crt fat wheel',mail:'mailbunny',grow:'sprout',story:'axo coat tail'}},
 commerce:{suit:['#3f9a88','#2f7a9c','#58a870','#3a6a8c'],trim:'#ffd98f',is:{
  mercury:'H quiff coat beard l',apex:'bird digi l plate',market:'blob fat s',catalog:'crt arms4 thin mech',price:'dial xs mech',ship:'otter',deal:'gecko digi coat tail',prospect:'raccoon'}},
 service:{suit:['#6fb8d8','#8f9ce8','#5fa8c0','#a8b8f0'],trim:'#ff9ab8',is:{
  aria:'H braid mic',care:'bear fat',help:'helpdog',onboard:'hopper',voice:'moth phones coat',trust:'heavy fat mech',resolve:'grey l coat',cx:'axo s'}},
 games:{suit:['#7a4fd0','#d85f8c','#4f6fe0','#3f9ac0'],trim:'#8fffd0',is:{
  pixel:'crt mech l plate',level:'crystal hover',gameplay:'H spike visor',sprite:'hopsprite',animate:'mush tail',playtest:'cat',release:'helm pack mech',gamesound:'antenna s phones fat'}},
 digital:{suit:['#d89a5a','#5f86d8','#b878c8','#6a9a78'],trim:'#ffe28a',is:{
  craft:'heavy steel claw mech l',book:'owl s coat',course:'H puff glass coat',template:'orb mech thin',print:'crt fat mech wheel',mockup:'lens hover',asset:'marten',license:'dial coat thin l mech'}},
 bizserv:{suit:['#5f6fa8','#8a94c8','#4a6a9a','#7a84b0'],trim:'#8fd8ff',is:{
  biz:'H crop coat plate l',crm:'dome fish pack',erp:'heavy wheel mech',flow:'octopus',bot:'orb s thin mech',sheet:'grey s thin',doc:'mush coat l',pitch:'bird digi s coat'}},
 global:{suit:['#4fa0a8','#7a6ad0','#c88a5a','#5a8ad0'],trim:'#ffc88a',is:{
  global:'helm coat plate l',lingo:'gecko digi l neck',local:'sprout s fat',diplo:'antenna coat thin xl',region:'dome fat pack human',culture:'H braid',trade:'newt',expand:'eye arms4 l'}},
 aiwork:{suit:['#5a5fd0','#3f4a9c','#8a7ae8','#4a7ac0'],trim:'#b8ffde',is:{
  matrix:'crystal l coat plate',prompt:'orb thin mech l',memory:'jellymind',train:'bear s plate',eval:'lens mech wheel',model:'crt hover mech',token:'antenna xs',sync:'syncopus'}},
 quality:{suit:['#5f9a9c','#4a5a94','#88a8d8','#6a5aa8'],trim:'#a8f0ff',is:{
  verify:'owl l plate coat',inspect:'lenscat',debug:'bugdog',bench:'dial mech wheel',privacy:'dome mirror fat s',access:'helm mech thin s',ethics:'H tail glass',review:'moth coat l'}},
 prodev:{suit:['#c87ab8','#6f86e8','#5ab0c8','#9a7ad8'],trim:'#ffe6a8',is:{
  product:'H wave coat glass',roadmap:'roadoctopus',ux:'axo digi',ui:'crystal s thin',proto:'heavy s claw mech',designops:'blob fat l',userlab:'labhopper',heatmap:'orb l hover',designqa:'grey coat thin',feedback:'mush xs'}},
 engtest:{suit:['#4f7fb8','#e09a5a','#5a6aa8','#4f9a98'],trim:'#ffb35c',is:{
  testauto:'hexabot',qaapi:'crt s mech',e2e:'gecko digi pack',load:'bear xl fat plate',mobileqa:'H cap visor',dbperf:'dome fish s pack',pipeline:'helm l plate mech steel',costops:'dial wheel',observe:'starjelly',depend:'hexared'}},
 market:{suit:['#d87a5a','#4f9a78','#6a6ad0','#c8a04f'],trim:'#ffe28a',is:{
  etsy:'H bun',shopify:'sprout l coat',amazon:'heavy fat xl pack mech',fiverr:'antenna s digi',storefront:'bird digi l coat',listing:'eye s',stock:'marten2',returns:'zippback',margin:'lens thin mech',vendor:'blob tail'}},
 clients:{suit:['#4a6ab0','#8a5aa8','#3f8a9c','#6f7ab8'],trim:'#ffc0d8',is:{
  discovery:'otter2',scope:'lens mech plate l',estimate:'dial thin mech s',proposal:'H quiff coat',delivery:'dashhound',account:'grey plate coat xl',crmops:'crt arms4 mech',success:'axo l coat',renew:'mush digi',handover:'moth s pack'}},
 aigov:{suit:['#3f5a94','#6a6ac0','#4a8a9c','#5f4f9a'],trim:'#cfe0ff',is:{
  curator:'owl thin l coat',rag:'raccoon2',index:'hexablue',ontology:'eye neck thin l',datasteward:'H crop beard implant',redact:'helm thin',policy:'crystal xl coat',modelqa:'orb mech',incident:'watchfox',change:'gecko digi s pack'}}
};
/* the animals: a body to start from, then its own coat, marks and size */
const BEAST={
 dog:{kind:'quad',h:'dog',fur:'#d9a066',ear:'#8a5a44',patch:'#b87848',belly2:'#fbeedd',sock:'#fbeedd',gog:1,sh:23,len:26,bw:6,lw:2.5,nk:7,nu:11,tl:7,ts:2.5,tb:.75,tc:.12,tw:2,tip:'#fbeedd',sp:['Dog','كلب']},
 cat:{kind:'quad',h:'cat',fur:'#8f98c8',stripe:'#5a629c',belly2:'#f1f3ff',sock:'#f1f3ff',eye:'#b8f088',sh:16.5,len:21,bw:4.7,lw:1.9,nk:6,nu:8,tl:12,ts:2.4,tb:.2,tc:.2,tw:1.7,ring:'#5a629c',sp:['Cat','قطة']},
 fox:{kind:'quad',h:'fox',fur:'#ee8250',belly2:'#fff1e4',sock:'#4a3358',eye:'#ffe08a',mono:1,sh:19,len:23,bw:5,lw:2,nk:7,nu:9,brush:1,tl:11,ts:2.8,tb:-.05,tc:.05,tip:'#fff1e4',sp:['Fox','ثعلب']},
 bunny:{kind:'quad',h:'bunny',fur:'#dfe2f2',belly2:'#ffffff',sock:'#ffffff',eye:'#ffd0e0',sh:15,len:18,bw:5.4,lw:2.1,nk:6,nu:8.5,tl:3,ts:2,tb:.9,tc:.2,tw:2.8,sp:['Rabbit','أرنب']},
 rac:{kind:'quad',h:'rac',fur:'#8b93b4',mask:'#33305e',belly2:'#f0f2ff',sock:'#3f3c68',sh:17,len:22,bw:5.8,lw:2.2,nk:6.5,nu:7.5,tl:9,ts:2.6,tb:.25,tc:.08,tw:2.9,ring:'#3f3c68',sp:['Raccoon','راكون']},
 deer:{kind:'quad',h:'deer',fur:'#c08a62',belly2:'#f8e8d8',sock:'#7a4f44',spots:'#f0d8b8',ant:'#e0cba8',sh:28,len:23,bw:5,lw:1.9,nk:7,nu:14,tl:3,ts:2,tb:.6,tc:.1,tw:2.2,sp:['Deer','غزال']},
 otter:{kind:'quad',h:'otter',fur:'#8a6450',belly2:'#ecd2b8',sh:14,len:27,bw:5.4,lw:2.2,nk:6.5,nu:7,tl:10,ts:2.6,tb:.05,tc:.03,tw:2.6,sp:['Otter','قضاعة']},
 newt:{kind:'quad',h:'newt',fur:'#58b890',belly2:'#d8f6d0',spots:'#ffd98f',spot:'#ffb070',eye:'#ffe28a',sh:13,len:27,bw:4.6,lw:2,nk:7,nu:5.5,tl:13,ts:2.5,tb:.05,tc:.06,tw:2.6,sp:['Salamander','سمندل']},
 zip:{kind:'quad',h:'zip',fur:'#4fa8b8',belly2:'#c8f4ea',spots:'#a8f0d8',eye:'#ffe28a',lamp:'#b8ffde',six:1,sh:15.5,len:28,bw:4.8,lw:1.8,nk:7,nu:7,tl:11,ts:2.5,tb:.25,tc:.18,tw:1.9,sp:['Six-legged courier','ساعٍ سداسي الأرجل']},
 octo:{kind:'octo',fur:'#d8688f',belly2:'#ffd0dc',spots:'#ffb0c0',sp:['Space octopus','أخطبوط فضائي']},
 hop:{kind:'hop',fur:'#b89ae8',belly2:'#f4ecff',sock:'#8468c0',eye:'#ffd0e8',lamp:'#ffd98f',pack:'#5fb8d8',sp:['Moon hopper','قافز قمري']},
 jelly:{kind:'jelly',fur:'#7fa8f0',lamp:'#fff0a8',sp:['Sky jelly','هلام طافٍ']},
 hexa:{kind:'hexa',fur:'#5a669c',shell:'#cfd8f4',lamp:'#8fffd0',sp:['Six-legged machine','آلة سداسية الأرجل']}};
const COAT={
 dog:['dog',{pack:'#5a86d8'}],bugdog:['dog',{fur:'#6a5a78',ear:'#3f3558',patch:'#8a7a98',belly2:'#e8dff0',sock:'#e8dff0',tip:'#e8dff0',sh:20,len:24}],helpdog:['dog',{fur:'#f0d49a',ear:'#d8a860',patch:'#f8e6c0',gog:0,pack:'#ff9ab8',bw:6.6}],dashhound:['dog',{fur:'#a8583f',ear:'#6f3830',patch:'#c87850',sh:14,len:31,bw:5.4,pack:'#7fc4ff',nu:9}],
 cat:['cat',{fur:'#f0b070',stripe:'#c87a48',ring:'#c87a48',eye:'#8fe8ff'}],lenscat:['cat',{lens:1}],lynx:['cat',{fur:'#d8c4a8',stripe:'#a08468',ring:0,sh:20,len:22,bw:5.6,lw:2.4,tl:4,tw:2.4,tip:'#3f3558',eye:'#ffe08a'}],
 fox:['fox',{}],watchfox:['fox',{fur:'#dfe6f6',sock:'#7f8dc2',belly2:'#ffffff',tip:'#7f8dc2',eye:'#7fe4ff'}],
 bunny:['bunny',{}],mailbunny:['bunny',{fur:'#b88a68',belly2:'#f4e4d0',sock:'#f4e4d0',eye:'#fff',pack:'#d8689c',sh:17}],
 raccoon:['rac',{}],raccoon2:['rac',{fur:'#a87868',mask:'#5a3448',sock:'#5a3448',ring:'#5a3448',belly2:'#fbe8d8'}],marten:['rac',{fur:'#d8683f',mask:'#8a3830',sock:'#4a2838',ring:'#ffd0a0',belly2:'#fff0e0',bw:5.2,tl:11,sp:['Red panda','باندا حمراء']}],marten2:['rac',{fur:'#7f6a5a',mask:'#4f3f3f',sock:'#4f3f3f',ring:0,brush:1,tip:'#d8c0a0',belly2:'#f0e0c8',sh:14,len:17,tl:11,ts:2.6,tb:.9,tc:-.12,sp:['Squirrel','سنجاب']}],
 deer:['deer',{}],otter:['otter',{pack:'#58a870'}],otter2:['otter',{fur:'#5f6a94',belly2:'#d8e0f8',len:24}],newt:['newt',{}],
 zipp:['zip',{pack:'#ffa87a'}],zippback:['zip',{fur:'#c86a9c',belly2:'#ffe0f0',spots:'#ffc0dc',lamp:'#ffe28a',pack:'#6a6ad0'}],
 octopus:['octo',{}],syncopus:['octo',{fur:'#5a8ae0',belly2:'#cfe4ff',spots:'#a8ccff'}],roadoctopus:['octo',{fur:'#e0905a',belly2:'#ffe4c8',spots:'#ffd0a0'}],
 hopper:['hop',{}],hopsprite:['hop',{fur:'#7fd0b8',belly2:'#ecfff6',sock:'#3f9a88',lamp:'#ff9ac0',pack:0}],labhopper:['hop',{fur:'#f0a878',belly2:'#fff0e0',sock:'#c0704f',lamp:'#7fe4ff',pack:'#c87ab8'}],
 jelly:['jelly',{}],jellymind:['jelly',{fur:'#b890f0',lamp:'#ffd0f0'}],starjelly:['jelly',{fur:'#58c0c8',lamp:'#ffffff'}],
 hexabot:['hexa',{trimc:'#f0a860'}],hexared:['hexa',{fur:'#8a4a5a',shell:'#f0d0c8',lamp:'#ffd98f'}],hexablue:['hexa',{fur:'#3f6a8c',shell:'#b8dcf0',lamp:'#a8c8ff'}]};
const SKIN=['#5fb8a8','#e8925a','#8f7be0','#a9bccb','#d870a8','#7fc87a','#5f9fe8','#e0b05a','#c87ae0','#6fd0d8','#e07a7a','#9ab860','#7a8ae8','#d8a088'],
 SPOT=['#ffd98f','#5fd0e8','#ffb0d0','#c8f2ff','#a8f0c0','#ffc0a0','#d8c0ff'],SHELL=['#dbe3fb','#e0a870','#9fc0e8','#f0b8d0','#a8d8c8','#c0b0f0','#e8dca8','#8a94c8'],
 EYE=['#8ff0ff','#ffe28a','#a8ffe0','#ff9ab8','#c8b8ff','#ffc08a'],HAIR=['#3a2a50','#c8643f','#dfe2f5','#e86aa8','#4a8fe0','#7a3f8f','#2f8a7c','#e0b050','#6f3a34','#8a94c8'],
 PANTS=['#33326e','#4b4fa0','#5a64a8','#2a4a7a','#554a78','#3a5a6a','#6d78b8','#403a6a'],BOOT=['#23234e','#dfe4ff','#4a3a5c','#3f4690','#8a5a4a','#2f5a68'];
const SIZE={xs:.7,s:.84,l:1.12,xl:1.27},HAIRS='crop tail bob long spike puff quiff braid bun wave cap'.split(' ');
const ROBOT={crt:1,dial:1,lens:1,heavy:1,orb:1,helm:1};
/* one line of the plan and a running number -> a look; the strides below share no factor with the list lengths, so neighbours differ */
function make(id,line,i,suits,trim){
  const t=line.split(' '),h=t[0],on=new Set(t.slice(1)),c=(a,k,o=0)=>a[(i*k+o)%a.length];
  if(COAT[h]){const[b,own]=COAT[h];return{...BEAST[b],suit:c(suits,1),trim,...own,...(own.trimc?{trim:own.trimc}:{}),id}}
  const s=t.map(q=>SIZE[q]).find(Boolean)||1+((i*7)%5-2)*.018,L={id,s,suit:c(suits,1),pants:c(PANTS,3),boot:c(BOOT,5,1),trim};
  if(h==='H'){L.h='human';L.skin=c(C_,5,1);L.hair=c(HAIR,3,2);L.hs=t.find(q=>HAIRS.includes(q))||'crop'}
  else{L.h=h;L.skin=c(SKIN,5,3);L.spot=c(SPOT,3,1);if(ROBOT[h]){L.shell=c(SHELL,3);L.eye=c(EYE,5);delete L.skin;delete L.spot}}
  if(h==='eye'||h==='owl'||h==='gecko')L.iris=c(['#36b6d8','#ffd98f','#7a4fe0','#8fe88a','#ff9a5c'],2);if(h==='bird'){L.crest=c(['#e87a98','#ffb35c','#7fe4ff','#c79bff'],3);L.beak='#f0b050'}
  if(h==='dome'){L.helm=c(['#d3cff2','#9fd8ea','#e8dcc0'],1);L.trim=trim;L.pack=1;if(on.has('mirror')){L.inside='mirror';L.glass=c(['#d08a4a','#5a7ad8','#b86ab8'],2)}else if(on.has('fish')){L.inside='fish';L.skin=c(['#ff9a5c','#7fc8ff','#f08ac0'],2);L.skin2='#ffe0a0'}else{L.skin=c(C_,5);L.hair=c(HAIR,3)}}
  for(const k of['fat','thin','claw','steel','plate','mech','digi','arms4','pack'])if(on.has(k))L[k]=1;
  for(const k of['wheel','hover','squid'])if(on.has(k))L.legs=k;if(on.has('tail')&&h!=='H')L.tailH=1;if(on.has('neck'))L.neck=8;if(on.has('coat'))L.coat=mix(L.suit,'#1a1450',.24);
  if(on.has('beard'))L.beard=1;if(on.has('visor'))L.visor='#6fe4ff';if(on.has('phones'))L.phones='#ffb35c';if(on.has('mic'))L.mic='#4fc3ec';if(on.has('implant'))L.implant='#7fe4ff';if(on.has('glass'))L.glass='#e6ecff';
  // the way of walking follows the build: small folk take quick steps, heavy ones roll slowly, machines keep a flat foot
  L.gait={cad:cl((1.02-(s-1)*1.05)*(L.fat?.92:1),.72,1.4),sway:L.fat?.4:L.mech?.35:.5+((i*3)%4)*.06,lift:4.2+(1-s)*4+(L.digi?1.4:0),roll:L.mech?.4:1};
  if(L.mech)L.gait.duty=.65;return L}
const looks=new Map;let i=0;
for(const id in FIXED)looks.set(id,{...FIXED[id],id});
for(const d in PLAN)for(const k in PLAN[d].is)looks.set(d+'-'+k,make(d+'-'+k,PLAN[d].is[k],i++,PLAN[d].suit,PLAN[d].trim));
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const ANY=['H tail','H spike coat','H bob glass','H crop beard','H braid','crt mech','orb thin mech','antenna digi','gecko digi','owl coat','bear fat','axo','mush','moth','sprout','helm plate mech','eye','crystal thin','grey thin','bird digi','lens mech','dial mech','blob fat s'];
function lookOf(id){let L=looks.get(id);if(!L){const h=hash(id);L=make(id,ANY[h%ANY.length],h%997,['#5f6fa8','#4fa0a8','#8a5aa8','#c88a5a','#5a8ad0'],'#8fd8ff');looks.set(id,L)}return L}
const KIND={human:['Human','بشري'],dome:['Suited traveller','مسافر ببدلة فضاء'],grey:['Long-headed alien','كائن طويل الرأس'],eye:['One-eyed alien','كائن بعين واحدة'],antenna:['Antenna alien','كائن بقرني استشعار'],bird:['Crested alien','كائن بعُرف'],crystal:['Crystal being','كائن بلوري'],
 crt:['Screen robot','روبوت بشاشة'],dial:['Dial robot','روبوت بقرص'],lens:['Camera robot','روبوت بعدسة'],captain:['Command android','أندرويد قيادة'],heavy:['Heavy robot','روبوت ثقيل'],blob:['Stalk-eyed alien','كائن بعيون مرتفعة'],
 axo:['Gilled alien','كائن بخياشيم'],mush:['Mushroom being','كائن فطري'],gecko:['Gecko alien','كائن شبيه بالوزغ'],orb:['Ringed robot','روبوت بحلقة'],bear:['Bear','دب'],owl:['Owl','بومة'],sprout:['Leaf being','كائن ورقي'],helm:['Visor android','أندرويد بخوذة'],moth:['Moth being','كائن شبيه بالعثة']};
const species=L=>L.sp||KIND[L.h]||KIND.human;
return{lookOf,species,known:()=>[...looks.keys()]};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = OrbitCast;
