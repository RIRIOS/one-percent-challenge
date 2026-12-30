import {journey} from './journey.js';
import {today,addDays,weekday,dateRange} from './modules/dates.js';
import {growth,formatGrowth,achievedDates,series,stats} from './modules/growth.js';
import {freshState,categories,saveChallenge,setStatus,saveRecord,removeRecord,deleteChallenge,allowedDate} from './modules/records.js';
import {readDB,writeDB} from './modules/db.js';
import {parseBackup,exportBackup,validateBackup} from './modules/backup.js';
import {h,button,card,field,select} from './modules/ui.js';
let state,revision=0,page='home',day=today(),month=day.slice(0,7),busy=false,noticeTimer;
const root=document.querySelector('#app'),dialog=document.querySelector('#dialog');
const statusNames={active:'進行中',paused:'一時停止',graduated:'卒業',ended:'終了'};
const typeNames={check:'チェック',number:'数値',text:'テキスト'};
// Keep the old preset independent of the current starter order.
const legacyExerciseDescription='3分以上体を動かす';
const templates=[
 {name:'本を3ページ読む',category:'読書',type:'check'},
 {name:'疑問を1つ調べる',category:'知識',type:'text',description:'気になったことを調べ、1言残す'},
 {name:'英単語を2つ覚える',category:'学習',type:'number',unit:'語',targetValue:2}
];
function notify(msg){clearTimeout(noticeTimer);document.querySelector('#notice').textContent=msg;noticeTimer=setTimeout(()=>document.querySelector('#notice').textContent='',2300);}
function errorBox(parent,error){let box=parent.querySelector('.error');if(!box){box=h('p',{class:'error',role:'alert'});parent.prepend(box);}box.textContent=error.message||String(error);}
async function commit(fn,message){if(busy)throw new Error('保存中です。少し待ってから再試行してください。');busy=true;try{const next=structuredClone(state);fn(next);next.meta.updatedAt=new Date().toISOString();const rev=await writeDB(next,revision);state=next;revision=rev;render();if(message)notify(message);}finally{busy=false;}}
async function act(fn,msg){try{await commit(fn,msg);}catch(e){notify(e.message);}}
let settingsPage='',diaryView=null;
const formatTotal=n=>n.toLocaleString('ja-JP',{maximumSignificantDigits:15});
function go(next){diaryView=null;settingsPage='';page=next;render();window.scrollTo(0,0);document.querySelector('main h1')?.focus();}
function showDialog(title,...nodes){dialog.replaceChildren(h('div',{class:'dialoghead'},h('h2',{id:'dialog-title'},title),button('閉じる',()=>dialog.close())),h('p',{class:'dialog-index'},`成長指数 ${formatGrowth(growth(state.records))}`),...nodes);dialog.setAttribute('aria-labelledby','dialog-title');if(!dialog.open)dialog.showModal();}
function confirmAction(title,message,fn,label='実行する'){const error=h('p',{class:'error',role:'alert'});showDialog(title,h('p',{},message),error,button(label,async e=>{const control=e.currentTarget;control.disabled=true;try{await fn();dialog.close();}catch(err){error.textContent=err.message;control.disabled=false;}},'primary'));}
const icon=(d,size=22)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const nav=['ホーム','成長','成果','目標'],paths=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 19L10 11L14 14L21 5M15 5H21V11','M3 5Q8 3 12 6Q16 3 21 5V20Q16 18 12 21Q8 18 3 20ZM12 6V21','M5 22V3M5 4Q10 1 14 4T21 4V14Q17 17 13 14T5 14'];
const sprites=[
['................','...kkkkkkkkkk...','..krrrrrrrrrrk..','.krrppppppprrk..','.krpwwwwwwprrk..','.krrppppppprrk..','.krrrrrrrrrrrk..','.krrrrrrrrrrrk..','.krrrrrrrrrrrk..','.krrrrrrrrrrrk..','.krkkkkkkkkkkk..','.kkwwwwwwwwwkk..','.kwwwwwwbbwwkk..','.krrrrrrbbrrrk..','..kkkkkkbbkkk...','........bb......'],
['................','....kkkkkkkkkk..','...kbbbbbbbbbbk.','..kkkkkkkkkkkbk.','.kyyyyyyyyyykbk.','.kyyyywwyyyykbk.','.kyyywyywyyykbk.','.kyywyyyywyykbk.','.kyywwwwwwyykbk.','.kyywyyyywyykbk.','.kyywyyyywyykk..','.kyyyyyyyyyyk...','..kkkkkkkkkk....','................','................','................'],
['................','................','................','...kk......kk...','..kbbk....kbbk..','.kpbwk....kwbpk.','kkpbwkkkkkkwbpkk','kwpbwsssssswbpwk','kspbwwwwwwwwbpsk','kkpbwkkkkkkwbpkk','.kpbwk....kwbpk.','..kbbk....kbbk..','...kk......kk...','................','................','................'],
['.......y........','....kkkkkk...y..','...kyyyyyyk.....','..kywwyyyyyk....','..kywyyyyyyk....','y.kyyyyyyyyk..y.','..kyyyyyyyyk....','...kyywwyyk.....','....kywwyk......','....kywwyk......','....kkkkkk......','....kssssk......','....kwwwwk......','.....kssk.......','......kk........','................']];
function sprite(i){let colors={k:'#10172b',w:'#fff9df',r:'#e84b48',p:'#ff9c76',b:'#49adff',y:'#ffc737',s:'#92aacf'};return '<svg class="art" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'+sprites[i].map((r,y)=>[...r].map((v,x)=>v==='.'?'':'<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+colors[v]+'"/>').join('')).join('')+'</svg>'}
function daylight(hour=new Date().getHours()){
 return hour<5||hour>=19?'night':hour<10?'morning':hour<16?'day':'sunset';
}
function refreshScene(){
 const report=dialog.querySelector('.week-report .scene');
 if(report&&report.dataset.time!==daylight())report.dataset.time=daylight();
 const scene=root.querySelector('.forest .scene,.journey-home,.boarding .scene');
 if(scene && scene.dataset.time!==daylight())scene.dataset.time=daylight();
}

// Only locally constructed artwork passes through this parser.
function drawing(svg){
 const doc=new DOMParser().parseFromString(svg.replace("<svg ","<svg xmlns='http://www.w3.org/2000/svg' "),'image/svg+xml');
 return document.importNode(doc.documentElement,true);
}
function taskArt(c){
 if(c.category==='運動'||/体を動かす|運動|筋トレ|腕立|歩く|走る/.test(c.name))return 2;
 if(c.category==='読書'||/読書|本を/.test(c.name))return 0;
 if(c.category==='学習'||/英語|英単語/.test(c.name))return 1;
 return 3;
}
function decorate(shell,index,header){
 const settings=header.querySelector('.brand button');
 settings.setAttribute('aria-label','設定');
 settings.replaceChildren(drawing(icon('M10 2H14L15 5L18 6L21 5L23 9L20 12L23 15L21 19L18 18L15 19L14 22H10L9 19L6 18L3 19L1 15L4 12L1 9L3 5L6 6L9 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12')));
 header.querySelector('.brand span').replaceChildren(h('b',{},'1%'),' CHALLENGE');
 shell.querySelectorAll('.tabs button').forEach((b,i)=>{
  b.setAttribute('aria-label',b.textContent);
  b.replaceChildren(drawing(icon(paths[i])),h('span',{},nav[i]));
 });
 if(page==='growth'){
  shell.classList.add('journey-home');
  shell.dataset.time=daylight();
  const n=achievedDates(state.records).length, pct=Math.min(100,n*100/365);
  index.classList.add('home-index');
  if(index.querySelector('strong').textContent.length>8)index.querySelector('strong').classList.add('long-score');
  index.append(h('span',{class:'days'},n>365?'累計 '+n+' 日達成':n+' / 365 日',
   h('span',{class:'journey-progress'},h('progress',{max:365,value:Math.min(365,n)}),pct>0&&pct<1?pct.toFixed(1)+'%':Math.floor(pct)+'%')));
  return;
 }
 if(!['home','collection','goals','settings'].includes(page))return;
 if(page==='home')shell.classList.add('home-page');
 if(page==='settings')shell.classList.add('ropeway',settingsPage?'setting-detail':'setting-list');
 if(page==='goals')shell.classList.add('airport');
 if(page==='collection')shell.classList.add('journal');
 shell.classList.add('forest');
 const n=achievedDates(state.records).length;
 const scene=h('div',{class:'scene','data-time':daylight()},
  header.querySelector('.brand'),page==='home'&&h('span',{class:'place'},'日本'));
 header.prepend(scene);
 const strong=index.querySelector('strong');
 if(strong.textContent.length>8)strong.classList.add('long-score');
 index.append(h('span',{class:'days'},'累計 '+n+' 日達成'));
 index.setAttribute('aria-label',index.getAttribute('aria-label')+'。累計 '+n+' 日達成');
}
function render(){document.documentElement.dataset.theme=state.meta.theme;if(!state.meta.onboarded){renderWelcome();return;}
 const index=button('',()=>go('growth'),'index'+(['home','collection','goals','settings'].includes(page)?' home-index':''),{'aria-label':`成長指数 ${formatGrowth(growth(state.records))}。成長画面を開く`});index.append(h('span',{},'成長指数'),h('strong',{},formatGrowth(growth(state.records))));
 const header=h('header',{class:'header'},h('div',{class:'brand'},h('span',{},'1% CHALLENGE'),button('設定',()=>go('settings'))),index);
 const main=h('main',{},page==='growth'?null:h('h1',{tabindex:'-1'},{home:'今日の小さな1歩',collection:'成果',goals:'目標',settings:'設定'}[page]));
 ({home:renderHome,growth:renderGrowth,collection:renderCollection,goals:renderGoals,settings:renderSettings}[page])(main);
 root.replaceChildren(h('div',{class:'shell'},header,main,h('nav',{class:'tabs','aria-label':'メインメニュー'},[['home','ホーム'],['growth','成長'],['collection','成果'],['goals','目標']].map(([key,label])=>button(label,()=>go(key),'',{'aria-current':page===key?'page':null})))));
 decorate(root.firstElementChild,index,header);
 if(page==='collection'&&diaryView){
  root.firstElementChild.classList.add('diary');
  window.scrollTo(0,diaryView.y);
 }
}
function renderWelcome(choose=false,focus=false){
 const logo=choose?null:h('div',{class:'pixel-brand',role:'img','aria-label':'1%CHALLENGE'},
  h('div',{class:'pixel-grid','aria-hidden':true},Array.from({length:100},()=>h('i'))),
  h('div',{},h('b',{},'1%'),h('strong',{},'CHALLENGE')));
 const scene=h('div',{class:'scene','data-time':daylight()},logo?null:h('div',{class:'flight-brand'},h('b',{},'1%'),' CHALLENGE'));
 const title=h('h1',{tabindex:'-1'},choose?'最初の目標を選ぼう':['毎日の小さな1歩で、',h('span',{style:'display:inline-block'},'世界1周。')]);
 const body=h('div',{class:'departure'});
 if(choose){
  body.append(h('strong',{},'FIRST QUEST'),title);
  for(const t of templates){
   const pick=button(t.name,()=>editChallenge(null,t),'pick');
   pick.prepend(drawing(sprite(taskArt(t))));
   pick.append(h('span',{'aria-hidden':true},'›'));
   body.append(pick);
  }
  body.append(button('目標を追加',()=>editChallenge(),'custom-goal',{'aria-label':'目標を追加'}),button('戻る',()=>renderWelcome(false,true),'flight-back'));
 }else{
  const ticket=h('div',{class:'boarding-pass'},h('strong',{},'BOARDING PASS'),
   h('div',{class:'flight-route'},'日本',h('span',{'aria-hidden':true},h('i',{},'✈︎')),'世界1周'),
   h('div',{class:'flight-days'},'累計365日達成の旅'));
  body.append(title,h('p',{},'その日最初の達成で、成長指数が1%アップ。',h('br'),'休んだ日も、積み重ねは減りません。'),
   ticket,button('最初の目標を選ぶ',()=>renderWelcome(true,true),'flight-start'),
   h('p',{class:'flight-note'},'記録はこの端末のブラウザに保存されます。'));
 }
 root.replaceChildren(h('main',{class:'boarding airport'},logo,scene,body));
 if(focus){window.scrollTo(0,0);title.focus({preventScroll:true});}
}
const milestones=[
 [3,'NICE START!','いいスタートだね！！|続けられそ？|ここで終わっちゃったら、|まじウケるｗｗ'],
 [7,'GOOD JOB!!','最初の7日間、よく頑張った！！|勝負はここからだよ！！|一緒に頑張ろうぜー！！'],
 [14,'KEEP GOING!','疲れてない？大丈夫？|その調子でいっちゃいましょう！'],
 [30,'WELL DONE!','よくここまで続けたねー!!|なかなかやるじゃん！！'],
 [50,'IMPRESSIVE!','50日達成、よくやった！|ほめてつかわす！|そして自分を褒めてあげてね！'],
 [100,'RESPECT.','100日達成おめでとう!|今何％になった？|相当強くなったんじゃん？'],
 [150,'STAY STRONG.','立ち止まる日もある。|でも、まだ先へ行ける！|小さくてもいいから、|着実に1歩ずつ先へ行こう!!'],
 [200,'INCREDIBLE!','えっ、マジ、すごっww'],
 [250,'UNSTOPPABLE.','いらっしゃい、よくここまで来たね。|これはもっと先へ行ける証拠だよ！！'],
 [300,'LEGENDARY.','もう、ここまで来たら伝説級!!|どれだけのスキルや知識がついたか|振り返ってみて！'],
 [350,'ALMOST THERE!','あともうちょっと。|ラストスパート！！|もう言うことないわーww'],
 [365,'PROUD OF YOU.','たいへんよくがんばりました！','３６５日前の自分から|どれくらいパワーアップしたかな？？','相当強くなったはず!!','本当にここまで来たなら|おじさんに教えてねー','☺︎なんかいいことあるかもねー']
];

function showMilestone(i){
 const [n,en,...jp]=milestones[i],last=n===365;
 const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const lights=h('div',{class:'lights','aria-hidden':'true'});
 const lines=jp.map(t=>h('p',{},t.split('|').flatMap((line,j)=>j?[h('br'),line]:[line])));
 const total=h('div',{class:'total',autofocus:'',tabindex:'-1',id:'milestone-title'},'累計達成日数',h('div',{},h('strong',{},n),' 日'));
 const title=h('h2',{lang:'en'},en),sign=h('div',{class:'sign'},'by おじ');
 const back=button('タップしてホームへ',()=>panel.close(),'back');
 const panel=h('dialog',{class:'milestone','aria-labelledby':'milestone-title','aria-describedby':'milestone-note'},
  h('div',{class:last?'scene-body last':'scene-body'},
   h('header',{},h('b',{},'1% CHALLENGE'),String(i+1).padStart(2,'0')+' / '+milestones.length),
   total,lights,h('div',{id:'milestone-note'},title,lines,sign),back));
 panel.addEventListener('click',()=>{if(panel.open)panel.close()});
 panel.addEventListener('close',()=>{panel.remove();go('home')},{once:true});
 document.body.append(panel);
 panel.showModal();
 const cols=[3,4,5,6,10,12,15,17,19,22,23,29][i],rows=Math.ceil(n/cols);
 const gap=n<=14?2.5:last ? .72 : 1.1;
 const size=Math.min(18,(84-(cols-1)*gap)/cols,((last?37:58)-(rows-1)*gap)/rows);
 lights.style.setProperty('--gap',gap+'cqw');
 lights.style.gridTemplateColumns='repeat('+cols+','+size+'cqw)';
 lights.style.gridAutoRows=size+'cqw';
 const duration=850+Math.sqrt(n)*85;
 lights.replaceChildren();
 for(let j=0;j<n;j++){
  const tile=document.createElement('i'),f=j/(n-1);
  tile.style.setProperty('--lit','hsl('+(224-f*67)+' 79% '+(43+f*27+Math.sin(j*44)*7)+'%)');
  lights.append(tile);
  if(animate)tile.animate([{opacity:0,transform:'scale(.23)'},{opacity:1,transform:'scale(1.08)'},{opacity:1,transform:'scale(1)'}],{duration:360,delay:duration*f,fill:'backwards'});
 }
 if(!animate)return;
 function reveal(el,delay){
  el.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:580,delay,fill:'backwards',easing:'ease-out'});
 }
 reveal(total,0);
 reveal(title,duration+190);
 let t=duration+760;
 for(const p of lines){reveal(p,t);t+=last?Math.max(780,p.textContent.length*73):720}
 reveal(sign,t);
 reveal(back,t+360);
}
function dailyFinale(count){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const canvas=h('canvas',{'aria-hidden':'true'});
 const overlay=h('div',{class:'daily-finale',role:'status'},
  still?null:canvas,h('div',{},h('small',{},'✦　'+count+' / '+count+'　✦'),
   h('strong',{},'今日もおつかれ☺︎　',h('span',{},'by おじ'))));
 root.append(overlay);
 setTimeout(()=>overlay.remove(),3650);
 if(still)return;
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const w=overlay.clientWidth,v=overlay.clientHeight,scale=Math.min(devicePixelRatio,2);
 canvas.width=w*scale;canvas.height=v*scale;ctx.scale(scale,scale);
 const colors=['#ffca4b','#fff9c9','#93ffbd','#7edbff','#ff8a83','#c9a1ff'];
 const radii=Array.from({length:52},()=>Math.random());
 const start=performance.now();
 function tick(now){
  const t=now-start;
  if(!overlay.isConnected||t>3550)return;
  ctx.clearRect(0,0,w,v);
  ctx.globalAlpha=Math.min(1,(3550-t)/350);
 [[.19,.28,490,0],[.8,.21,880,2],[.53,.16,1370,4],[.16,.58,1900,3],[.83,.56,2200,0],[.5,.2,2570,1]].forEach(([x,y,at,p])=>{
 const u=(t-at)/990;
 if(u<-.36||u>1)return;
 ctx.save();ctx.translate(x*w,y*v);
 if(u<0){ctx.fillStyle='#ffe494';ctx.fillRect(0,-u*v*1.55,2,14)}
 else{
 ctx.globalAlpha*=1-u*u;
 for(let j=0;j<52;j++){
 const ang=j*2.4,r=w*(.08+radii[j]*.16),dx=Math.cos(ang)*r,dy=Math.sin(ang)*r;
 ctx.strokeStyle=j%4?colors[p]:'#fff7cb';ctx.lineWidth=j%2?1.6:1;
 ctx.beginPath();
 for(let n=0;n<2;n++){let s=Math.max(0,u-.073+n*.073),f=1-(1-s)**3;ctx.lineTo(dx*f,dy*f+52*s*s)}
 ctx.stroke()
 }}
 ctx.restore()
 })
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
async function recordStep(input){
 const previous=state.records.find(r=>input.originalId?r.id===input.originalId:r.challengeId===input.challengeId&&r.localDate===input.localDate);
 if(previous&&!input.originalId)throw new Error('この日にはすでに記録があります。既存の記録を編集してください。');
 const first=!state.records.some(r=>r.localDate===day&&r.completed);
 let result;
 await commit(s=>{result=saveRecord(s,input,day)});
 if(result.localDate!==day||!result.completed||previous?.completed){
  notify('記録を保存しました。');return;
 }
 const n=achievedDates(state.records).length;
 const milestone=first?milestones.findIndex(([days])=>days===n):-1;
 if(dialog.open)dialog.close();
 if(page!=='home')go('home');
 notify('');
 const home=root.firstElementChild;
 requestAnimationFrame(()=>setTimeout(()=>{
  // A new screen, record or dialog supersedes the pending celebration.
  if(!home.isConnected||dialog.open||document.hidden)return;
  celebrateRecord(first,milestone,result);
 },1000));
}
function celebrateRecord(first,milestone,result){
 if(milestone>=0){
  showMilestone(milestone);
  return;
 }
 notify(first?'今日の1%を達成！':'この目標も達成しました！');
 const active=state.challenges.filter(c=>c.status==='active');
 const done=new Set(state.records.filter(r=>r.localDate===day&&r.completed).map(r=>r.challengeId));
 if(active.length&&active.every(c=>done.has(c.id))){
  dailyFinale(active.length);return;
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const target=first?root.querySelector('.index strong'):Array.from(root.querySelectorAll('.quest')).find(t=>t.dataset.id===result.challengeId);
 if(!target)return;
 target.classList.add('shine');
 for(let i=0;i<16;i++){
  const dot=h('span',{class:'spark','aria-hidden':'true'});
  target.append(dot);
  dot.style.background=['#ffe379','#b4fa82','#fff'][i%3];
  dot.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.cos(i*2.4)*122+'px,'+Math.sin(i*2.4)*68+'px)',opacity:0}],{duration:660,easing:'ease-out'}).onfinish=()=>dot.remove();
 }
}
function slideAction(label,description,activate){
 const knob=h('span',{class:'slide-knob','aria-hidden':'true'},'→');
 const caption=h('span',{class:'slide-label'},label);
 const control=button('',event=>{
  // Native keyboard and screen reader activation has no pointer click count.
  if(event.detail===0&&!drag)activate();
 },'quest-slide',{'aria-label':'今日の記録：'+label,'aria-describedby':description});
 control.append(knob,caption);
 let drag=null;
 function reset(){
  drag=null;
  control.style.removeProperty('--offset');
  caption.style.removeProperty('opacity');
 }
 function move(e){
  if(e.pointerId!==drag?.id)return;
  const dx=e.clientX-drag.x,dy=Math.abs(e.clientY-drag.y);
  if(dy>14&&dy>Math.abs(dx)){reset();return}
  drag.distance=Math.max(0,Math.min(dx,drag.max));
  control.style.setProperty('--offset',drag.distance+'px');
  caption.style.opacity=Math.max(0,1-4*drag.distance/drag.max);
 }
 control.onpointerdown=e=>{
  if(busy||drag||!e.isPrimary||e.button!==0||e.clientX>knob.getBoundingClientRect().right+8)return;
  control.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,max:Math.max(1,control.clientWidth-knob.offsetWidth-8),distance:0};
 };
 control.onpointermove=move;
 control.onpointerup=e=>{
  move(e);
  if(e.pointerId!==drag?.id)return;
  const complete=drag.distance>=drag.max*.78&&Math.abs(e.clientY-drag.y)<control.clientHeight;
  reset();
  if(complete&&!busy)activate();
 };
 control.onpointercancel=control.onlostpointercapture=e=>{if(e.pointerId===drag?.id)reset()};
 return control;
}
function renderHome(main){
 const active=state.challenges.filter(c=>c.status==='active');
 const rows=new Map(state.records.filter(r=>r.localDate===day).map(r=>[r.challengeId,r]));
 const count=active.filter(c=>rows.get(c.id)?.completed).length;
 main.querySelector('h1').replaceChildren('今日のチャレンジ',h('span',{},count+' / '+active.length));
 if(!active.length)main.append(card(h('p',{},'進行中の目標はありません。'),button('目標を追加',()=>editChallenge(),'primary')));
 for(const c of active){
  const r=rows.get(c.id),snap=r?.challengeSnapshot||c;
  const details=[snap.type==='number'?((r?.numericValue??0)+' / ')+snap.targetValue+snap.unit:'',
   snap.description!==c.name&&!(snap.description===legacyExerciseDescription&&snap.category==='運動')?snap.description:'',c.cue,c.scheduleDays.length&&!c.scheduleDays.includes(weekday(day))?'予定外':'',r&&!r.completed?'実績を保存済み':''].filter(Boolean);
  const id='goal-'+active.indexOf(c);
  const title=h('h2',{id},c.name,r?.completed?h('span',{class:'sr'},' 達成済み'):null);
  const record=async()=>{
   if(r||c.type!=='check'){editRecord(c,day,r);return}
   try{await recordStep({challengeId:c.id,localDate:day,confirmed:true,numericValue:null,text:'',title:''})}
   catch(e){notify(e.message)}
  };
  const label=c.type==='check'?'スライドして達成':c.type==='number'?'スライドして数値を入力':'スライドして記録';
  const action=r?button('',record,'quest-action',{'aria-label':'記録を編集','aria-describedby':id}):slideAction(label,id,record);
  if(r)action.append(h('span',{class:'tick','aria-hidden':'true'},r.completed?'✓':'…'));
  main.append(h('section',{class:'card quest'+(r?.completed?' cleared':''),'data-id':c.id},
   drawing(sprite(taskArt(c))),h('div',{},title,h('small',{},r?.completed?'達成済み':details.join(' · ')||'今日の記録')),action));
 }
}
function editChallenge(existing=null,template={}) {
 const c=existing||{name:'',category:'その他',description:'',type:'check',targetValue:null,unit:'',outputRequired:false,scheduleDays:[0,1,2,3,4,5,6],cue:'',...template};
 const methods=[
  ['check','チェック','できたらチェック','例　本を3ページ読む','M4 12L10 18L20 6'],
  ['number','数字','数字で残す','例　3分だけ体を動かす','M5 20V10M12 20V4M19 20V14'],
  ['text','文章','文章で残す','例　疑問を1つ調べる','M4 20L9 19L21 7L17 3L5 15ZM14 6L18 10']
 ];
 const form=h('form',{class:'goal-entry'});
 const type=h('input',{type:'hidden',name:'type',value:c.type});
 const name=field('目標名','name','text',c.name,{required:true,maxlength:120});
 const methodButtons=methods.map(([id,label,full,example,path])=>{
  const b=button('',()=>{
   if(type.value===id)return;
   type.value=id;
   type.dispatchEvent(new Event('input',{bubbles:true}));
  },'',{'aria-label':full});
  b.append(drawing(icon(path)),label);
  return b;
 });
 const choices=h('div',{class:'goal-choices',role:'group','aria-label':'記録方法'},methodButtons);
 const numberFields=h('div',{class:'goal-numbers'},field('目標の数値','targetValue','number',c.targetValue??'',{required:true,step:'any',inputmode:'decimal',placeholder:'例 3'}),field('単位','unit','text',c.unit,{required:true,maxlength:2000,placeholder:'例 分'}));
 const category=select('カテゴリ','category',[['その他','指定なし（その他）'],...categories.filter(x=>x!=='その他').map(x=>[x,x])],c.category);
 // The original starter preset stored a redundant fixed three-minute description.
 const initialDescription=c.description===legacyExerciseDescription&&c.category==='運動'?'':c.description;
 const extra=h('details',{},h('summary',{},'詳細設定'),category,
  field('達成条件','description','text',initialDescription,{maxlength:2000}),
  field('行動のきっかけ（任意・通知は届きません）','cue','text',c.cue,{maxlength:2000}),
  existing?null:field('開始日','startDate','date',day,{required:true,min:state.meta.startDate,max:day}));
 const schedule=h('span');
 const weekdays=h('details',{},h('summary',{},'予定曜日',schedule),
  h('div',{class:'goal-week'},[1,2,3,4,5,6,0].map(i=>h('label',{},h('input',{type:'checkbox',name:'scheduleDays',value:i,checked:c.scheduleDays.includes(i)}),h('span',{},'日月火水木金土'[i])))),
  h('small',{},'予定外の日も記録できます。'));
 const art=h('div'),title=h('h3'),hint=h('small');
 const preview=h('section',{class:'record-hero record-goal'},art,h('div',{},h('div',{class:'record-kicker'},'DAILY QUEST'),title,hint));
 function update(){
  const method=methods.find(m=>m[0]===type.value);
  methodButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(method===methods[i])));
  numberFields.hidden=type.value!=='number';
  numberFields.querySelectorAll('input').forEach(input=>input.disabled=numberFields.hidden);
  const f=new FormData(form),days=f.getAll('scheduleDays').map(n=>'日月火水木金土'[n]);
  schedule.textContent=days.length===7?'毎日':days.join('・')||'曜日指定なし';
  name.querySelector('input').placeholder=method[3];
  const label=f.get('name').trim();
  title.textContent=label||'新しい目標';
  const unit=f.get('unit')?.trim();
  const numeric=type.value==='number'&&Number(f.get('targetValue'))>0&&unit;
  hint.textContent=[schedule.textContent,numeric?f.get('targetValue')+unit+'以上':method[2],!existing&&f.get('startDate')!==day?f.get('startDate')+'から':''].filter(Boolean).join('　');
  const spriteId=label?taskArt({name:label,category:f.get('category')}):[0,2,1][methods.indexOf(method)];
  if(art.dataset.icon!==String(spriteId)){art.dataset.icon=spriteId;art.replaceChildren(drawing(sprite(spriteId)));}
 }
 form.append(preview,name,type,h('div',{},'記録方法',choices),numberFields,
  h('div',{class:'goal-options'},weekdays,extra),
  h('p',{class:'error',role:'alert'}),h('button',{type:'submit',class:'primary'},existing?'変更を保存':'この目標を始める'));
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 update();
 form.addEventListener('invalid',e=>{const group=e.target.closest('details');if(group)group.open=true},true);
 form.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(form);const input={...(existing?{id:existing.id}:{}),name:f.get('name').trim(),category:f.get('category'),description:f.get('description'),type:f.get('type'),targetValue:f.get('type')==='number'?Number(f.get('targetValue')):null,unit:f.get('unit')?.trim()||'',outputRequired:false,scheduleDays:f.getAll('scheduleDays').map(Number),cue:f.get('cue'),startDate:f.get('startDate')};const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await commit(s=>{saveChallenge(s,input,day);s.meta.onboarded=true;},'目標を保存しました。');dialog.close();}catch(err){errorBox(form,err);}finally{submit.disabled=false;}});
 showDialog(existing?'目標を編集':'目標を追加',form);
 if(existing)dialog.append(goalActions(existing,form));
 editorHeader();
}
function editRecord(c,date=day,record=null){
 const snap=record?.challengeSnapshot||c;
 const numeric=snap.type==='number';
 const condition=numeric?`クリア条件　${snap.targetValue}${snap.unit}以上`:'';
 const goal=h('div',{class:'record-goal'},drawing(sprite(taskArt(snap))),
  h('div',{},h('div',{class:'record-kicker'},'DAILY QUEST'),h('h3',{},snap.name),
   condition&&h('small',{},condition),
   !(numeric&&snap.description===legacyExerciseDescription&&snap.category==='運動')&&snap.description&&snap.description!==snap.name&&!(numeric&&snap.description===snap.name.replace(snap.unit,snap.unit+'以上'))&&h('small',{},snap.description)));
 const hero=h('section',{class:'record-hero'},goal);
 const dateField=field('記録日','localDate','date',record?.localDate||date,{required:true,min:state.meta.startDate,max:day});
 dateField.className='record-date';
 const form=h('form',{class:'record-editor'},hero,dateField);
 const dateInput=dateField.querySelector('input');
 const conflict=h('div',{class:'date-conflict',hidden:true,role:'alert'});
 function checkDate(){
  const found=!record&&state.records.find(r=>r.challengeId===c.id&&r.localDate===dateInput.value);
  conflict.hidden=!found;
  submit.disabled=!!found;
  conflict.replaceChildren();
  if(found)conflict.append(h('p',{},'この日にはすでに記録があります。既存の記録を開くと、入力中の内容は破棄されます。'),
   button('既存の記録を編集',()=>editRecord(c,found.localDate,found)),
   button('元の日付に戻す',()=>{dateInput.value=date;checkDate();dateInput.focus();}));
  return !found;
 }
 form.append(conflict);
 dateInput.addEventListener('input',checkDate);
 dateInput.addEventListener('change',checkDate);
 const submit=h('button',{type:'submit',class:'primary'});
 function action(done){
  submit.replaceChildren(...(done?[drawing(icon('M4 12L9 17L20 6',21)),'達成']:['記録を保存']));
 }
 if(numeric){
  const status=h('span'),count=h('span'),fill=h('div');
  hero.append(h('div',{class:'record-progress','aria-live':'polite'},status,count),h('div',{class:'record-meter','aria-hidden':'true'},fill));
  const input=h('input',{type:'number',name:'numericValue',id:'numericValue',value:record?.numericValue??'',required:true,min:0,step:'any',inputmode:'decimal',placeholder:'0','aria-label':`実績（${snap.unit}）・${snap.targetValue}以上で達成`});
  const target=snap.targetValue;
  function update(){
   const n=input.valueAsNumber,valid=Number.isFinite(n)&&n>=0,done=valid&&n>=target;
   const left=valid&&!done?Number((target-n).toPrecision(12)):0;
   status.textContent=!valid?'実績を入力':done?'クリア条件達成！':`あと ${left} ${snap.unit}で達成`;
   count.textContent=`${valid?n:'—'} / ${target} ${snap.unit}`;
   fill.style.width=(valid?Math.min(100,n/target*100):0)+'%';
   action(done);
  }
  function adjust(delta){
   const next=Math.max(0,(input.valueAsNumber||0)+delta);
   input.value=Number(next.toPrecision(15));update();
  }
  form.append(h('div',{class:'record-stepper'},button('−',()=>adjust(-1),'',{'aria-label':'1'+snap.unit+'減らす'}),
   h('div',{},input,h('span',{},snap.unit)),button('＋',()=>adjust(1),'',{'aria-label':'1'+snap.unit+'増やす'})));
  input.addEventListener('input',update);update();
 }else action(true);
 if(snap.type==='text')form.append(field('タイトル（任意）','title','text',record?.title||'',{maxlength:300}));
 form.append(field('成果メモ','text','textarea',record?.text||'',{maxlength:100000,placeholder:'何でもOK!! 短い1言や感想、今の気持ち。何でもOK!!'}),h('p',{class:'error',role:'alert'}),submit);
 if(record)form.append(button('この記録を取消',()=>cancelRecord(record),'record-cancel'));
 form.addEventListener('submit',async e=>{e.preventDefault();if(!checkDate())return;const f=new FormData(form);const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await recordStep({challengeId:c.id,originalId:record?.id,localDate:f.get('localDate'),confirmed:snap.type!=='number',numericValue:snap.type==='number'?Number(f.get('numericValue')):null,text:f.get('text'),title:f.get('title')||''});dialog.close();}catch(err){errorBox(form,err);}finally{submit.disabled=false;}});showDialog(record?'記録を編集':'1歩を記録',form);
 editorHeader();
}
function editorHeader(){
 const close=dialog.querySelector('.dialoghead button');
 close.setAttribute('aria-label','閉じる');close.replaceChildren(drawing(icon('M6 6L18 18M18 6L6 18',18)));
 dialog.querySelector('.dialog-index').replaceChildren(h('small',{},'成長指数'),formatGrowth(growth(state.records)));
 dialog.scrollTop=0;
}
function cancelRecord(r){confirmAction('記録を取り消す','この記録を削除します。この日の最後の達成記録なら、成長指数も再計算されます。訂正であり、罰ではありません。',()=>commit(s=>removeRecord(s,r.id),'記録を取り消しました。'),'取り消す');}
function dayRecords(date){weekReport(date);}
function history(c){weekReport(day,c,true);}
function weekReport(date,goal=state.challenges[0],individual=false){
 const start=addDays(date,-((weekday(date)+6)%7)),end=addDays(start,6),min=state.meta.startDate;
 const label=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日';
 const dow=d=>'日月火水木金土'[weekday(d)];
 const shift=(d,c=goal,single=individual)=>weekReport(d<min?min:d>day?day:d,c,single);
 const records=state.records.filter(r=>!individual||r.challengeId===goal.id);
 const week=records.filter(r=>r.localDate>=start&&r.localDate<=end).sort((a,b)=>b.localDate.localeCompare(a.localDate));
 const done=new Set(achievedDates(week)),byId=new Map(week.filter(r=>r.localDate===date).map(r=>[r.challengeId,r]));
 const tasks=state.challenges.filter(c=>byId.has(c.id)||allowedDate(state,c,date,day));
 const panel=h('div',{class:'week-report airport'});
 panel.addEventListener('daychange',()=>shift(date));
 const hero=h('div',{class:'scene','data-time':daylight()},h('div',{class:'flight-brand'},h('b',{},'1%'),' CHALLENGE'));
 const body=h('div',{class:'week-body'});
 const tab=(name,on,path)=>button([drawing(icon(path,18)),name],()=>shift(date,goal,on),'',{'aria-pressed':String(on===individual),disabled:on&&!goal});
 const nav=h('div',{class:'week-tabs'},tab('日別の記録',false,'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7M8 15H10'),tab('個別履歴',true,'M3 11A9 9 0 1 1 6 19M3 5V11H9M12 7V12L15 14'));
 const arrow=n=>{
  const list=state.challenges,index=list.indexOf(goal);
  return button(drawing(icon(n<0?'M15 5L8 12L15 19':'M9 5L16 12L9 19')),()=>individual?shift(date,list[(index+n+list.length)%list.length]):shift(addDays(date,n)),'',{'aria-label':(n<0?'前の':'次の')+(individual?'目標':'日付'),disabled:individual?list.length<2:date===(n<0?min:day)});
 };
 const pivot=h('div',{class:'week-pivot'},arrow(-1),h('h3',{},individual?goal.name:label(date)+'（'+dow(date)+'）'),arrow(1));
 const picker=h('input',{type:'date',id:'selectedDate',min,max:day,value:date,'aria-label':'日付を選ぶ',onChange:e=>{if(e.target.value&&e.target.checkValidity())shift(e.target.value);}});
 const range=h('div',{class:'week-range'},button('前週',()=>shift(addDays(date,-7)),'',{disabled:start<=min}),picker,button('翌週',()=>shift(addDays(date,7)),'',{disabled:end>=day}));
 const strip=h('div',{class:'week-strip'},dateRange(start,end).map(d=>button([h('small',{},dow(d)),h('strong',{},Number(d.slice(8))),h('i',{})],()=>shift(d,goal,false),done.has(d)?'hit':'',{'aria-label':d+(done.has(d)?' 達成':'')+' 日別の記録','aria-pressed':String(d===date),disabled:d<min||d>day})));
 const totals=individual?Object.entries(stats(week,goal.id,date).units).map(([u,n])=>'計'+formatTotal(n)+u):[];
 const summary=individual?[done.size+'日達成',...totals].join(' ・ '):tasks.filter(c=>byId.get(c.id)?.completed).length+' / '+tasks.length+' 達成';
 body.append(nav,pivot,range,strip,h('div',{class:'week-stats'},h('span',{},individual?label(start)+'〜'+label(end):'この日の目標'),h('b',{},summary)));
 const row=(c,d,r)=>{
  const snap=r?.challengeSnapshot||c;
  const amount=r?.numericValue!=null?r.numericValue+' '+snap.unit+' ・ ':'';
  const status=!r?'未記録':r.completed?'達成済み':'実績を保存済み';
  const line=individual?[r.title,r.text,snap.name!==c.name?snap.name:''].filter(Boolean).join(' ／ '):'';
  const lead=individual?h('span',{class:'week-stamp'},d.slice(5).replace('-','/'),h('small',{},dow(d))):drawing(sprite(taskArt(snap)));
  const info=h('span',{class:'week-info'},h('strong',{},individual?amount+status:snap.name),h('small',{},individual?line||'メモなし':amount+status));
  const act=h('span',{class:'week-act'},drawing(icon(r?'M4 16L16 4Q18 2 21 6L8 19L3 20ZM14 6L18 10':'M12 4V20M4 12H20',18)));
  return button([lead,info,act],()=>editRecord(c,d,r),'week-row'+(r?'':' add'),{'aria-label':d+' '+snap.name+' '+amount+status+' '+(r?'記録を編集':'記録を追加')});
 };
 if(individual){
  const older=records.filter(r=>r.localDate<start).sort((a,b)=>b.localDate.localeCompare(a.localDate));
  body.append(...week.map(r=>row(goal,r.localDate,r)));
  if(!week.length)body.append(h('p',{class:'empty'},'この週の記録はありません。'));
  if(older.length){
   let offset=0;
   const more=button('以前の記録を見る（'+older.length+'件）',()=>{
    for(const r of older.slice(offset,offset+10)){
     if(!offset||older[offset-1].localDate.slice(0,7)!==r.localDate.slice(0,7))more.before(h('h4',{},r.localDate.slice(0,7).replace('-','年')+'月'));
     more.before(row(goal,r.localDate,r));offset++;
    }
    if(offset===older.length)more.remove();else more.textContent='以前の記録を見る（残り'+(older.length-offset)+'件）';
   },'week-more');
   body.append(more);
  }
 }else{
  for(const c of tasks)body.append(row(c,date,byId.get(c.id)));
  if(!tasks.length)body.append(h('p',{class:'empty'},'この日に活動中の目標はありません。'));
 }
 strip.after(h('small',{class:'week-key'},individual?'● この目標を達成した日':'● 達成した日'));
 panel.append(hero,body);
 const active=dialog.contains(document.activeElement)?document.activeElement.getAttribute('aria-label')||document.activeElement.textContent:null;
 showDialog(individual?'個別履歴':'日別の記録',panel);
 dialog.querySelector('.dialoghead button').setAttribute('aria-label','閉じる');
 dialog.scrollTop=0;
 if(active)Array.from(body.querySelectorAll('button,input')).find(el=>(el.getAttribute('aria-label')||el.textContent)===active)?.focus({preventScroll:true});
}
function renderGrowth(main){const dates=achievedDates(state.records),data=series(state.records,state.meta.startDate,day);
 main.append(journey(dates.length));
 const plot=card(h('p',{class:'muted'},`${state.meta.startDate} 〜 ${day} ／ ${dates.length}達成日`));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 600 180');svg.setAttribute('class','chart');svg.setAttribute('role','img');svg.setAttribute('aria-label',`成長指数の推移。開始100%、現在${formatGrowth(growth(state.records))}。未達成日は横ばい。`);
 const values=[100,...data.map(x=>x.value)],max=Math.max(101,...values);const line=document.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('points',values.map((v,i)=>`${10+i/(values.length-1)*580},${165-(v-100)/(max-100)*150}`).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','var(--accent)');line.setAttribute('stroke-width','3');svg.append(line);plot.append(svg,h('p',{class:'muted'},`100.00% → ${formatGrowth(growth(state.records))}・休んだ日は水平です。`));main.append(h('details',{class:'history-plot'},h('summary',{},'実績の推移'),plot));
 const cal=card(h('div',{class:'row between'},button('前月',()=>{month=addDays(month+'-01',-1).slice(0,7);render();},'',{disabled:month<=state.meta.startDate.slice(0,7)}),h('h2',{},month),button('翌月',()=>{const d=new Date(month+'-01T12:00:00');d.setMonth(d.getMonth()+1);month=today(d).slice(0,7);render();},'',{disabled:month>=day.slice(0,7)})));
 const grid=h('div',{class:'calendar'},['日','月','火','水','木','金','土'].map(x=>h('small',{},x)));for(let i=0;i<weekday(month+'-01');i++)grid.append(h('span'));
 const next=new Date(month+'-01T12:00:00');next.setMonth(next.getMonth()+1);for(const d of dateRange(month+'-01',addDays(today(next),-1))){const done=dates.includes(d);grid.append(button(`${Number(d.slice(-2))}${done?' ✓':''}`,()=>dayRecords(d),`${done?'done ':''}${d===day?'today':''}`,{disabled:d<state.meta.startDate||d>day,'aria-label':`${d} ${done?'達成':'記録を見る'}`}));}cal.append(grid,h('small',{},'✓ 達成した日 ／ 日付を選ぶと補記・訂正できます。'));main.append(cal,button('日付を指定して記録',()=>dayRecords(day)));

}
function summaryCard(c,openDiary){
 const st=stats(state.records,c.id,day);
 const metric=(label,n)=>h('div',{},h('small',{},label),h('strong',{},n,h('span',{},'日')));
 const totals=Object.entries(st.units).map(([unit,n])=>formatTotal(n)+unit);
 if(st.texts)totals.push('文章 '+st.texts+'件');
 const open=button('',()=>openDiary(c.id),'result-open',{'aria-label':c.name+'の日記を見る'});
 open.append(drawing(icon('M9 6L15 12L9 18',16)));
 return h('section',{class:'card result'},
  h('h2',{},drawing(sprite(taskArt(c))),c.name),
  h('div',{class:'result-stats'},metric('累計達成',st.days),metric('直近7日',st.week),metric('今月',st.month)),
  totals.length?h('div',{class:'result-bottom'},'合計 '+totals.join(' ・ ')):null,open);
}
function recordCard(r){return card(h('div',{class:'row between'},h('small',{},r.localDate),h('span',{class:'badge'},r.completed?'達成':'実績')),h('h3',{},r.title||r.challengeSnapshot.name),h('small',{},`${r.challengeSnapshot.category} ／ ${r.challengeSnapshot.name}`),r.numericValue!==null?h('p',{class:'metric'},`${r.numericValue} ${r.challengeSnapshot.unit}`):null,r.text?h('p',{class:'output'},r.text):null,button('詳細・編集',()=>editRecord(state.challenges.find(c=>c.id===r.challengeId),r.localDate,r)));}
function renderCollection(main){
 const summaries=h('div',{'aria-label':'目標別の記録'},state.challenges.map(c=>summaryCard(c,openDiary)));
 const records=h('div',{hidden:true}),list=h('div');
 const goal=select('目標','filterGoal',[['','すべて'],...state.challenges.map(c=>[c.id,c.name])],'');
 const search=field('内容を検索','search','search','');
 const input=search.querySelector('input'),filter=goal.querySelector('select');
 input.placeholder='内容を検索';
 const byGoal=button('実績',()=>switchView(false)),byDate=button('日記',()=>switchView(true));
 byGoal.prepend(drawing(icon(paths[1],18)));byDate.prepend(drawing(icon(paths[2],18)));
 let offset=diaryView?.offset||0;
 if(diaryView){input.value=diaryView.query;filter.value=diaryView.goal;}
 function switchView(all){
  if(!all)diaryView=null;
  records.hidden=!all;summaries.hidden=all;
  main.closest('.journal')?.classList.toggle('diary',all);
  byGoal.setAttribute('aria-pressed',String(!all));byDate.setAttribute('aria-pressed',String(all));
  if(all)update();
 }
 function openDiary(id){
  input.value='';filter.value=id;offset=0;switchView(true);
  window.scrollTo(0,0);byDate.focus({preventScroll:true});
 }
 function update(){
  const q=input.value.trim().toLocaleLowerCase();
  const rows=state.records.filter(r=>(!filter.value||r.challengeId===filter.value)&&
   [r.text,r.title,r.challengeSnapshot.name,r.challengeSnapshot.category,r.localDate,(r.numericValue??'')+r.challengeSnapshot.unit].join(' ').toLocaleLowerCase().includes(q))
   .sort((a,b)=>b.localDate.localeCompare(a.localDate)||b.createdAt.localeCompare(a.createdAt));
  offset=Math.min(offset,Math.max(0,Math.floor((rows.length-1)/3)*3));
  const units=Object.create(null);
  for(const r of rows)if(r.numericValue!==null)units[r.challengeSnapshot.unit]=(units[r.challengeSnapshot.unit]||0)+r.numericValue;
  list.replaceChildren(h('small',{},[rows.length+'件',...Object.entries(units).map(([u,n])=>'合計 '+formatTotal(n)+u)].join(' ・ ')));
  if(!rows.length)list.append(h('p',{class:'empty'},state.records.length?'一致する記録はありません。':'まだ記録はありません。'));
  let date='';
  for(const r of rows.slice(offset,offset+3)){
   if(date!==r.localDate){date=r.localDate;list.append(h('h2',{},date.replace(/-/g,' / ')));}
   const c=state.challenges.find(c=>c.id===r.challengeId);
   const edit=button('詳細・編集',()=>{
    diaryView={query:input.value,goal:filter.value,offset,y:window.scrollY};
    editRecord(c,r.localDate,r);
   });
   const entry=card(h('div',{class:'row between'},h('h3',{},drawing(sprite(taskArt(c))),r.challengeSnapshot.name),
    h('small',{},r.completed?'達成':'実績')),r.title&&h('strong',{},r.title),
    r.text&&h('p',{class:'output'},r.text),h('div',{class:'row between'},
    h('span',{class:'metric'},r.numericValue===null?'':r.numericValue+' '+r.challengeSnapshot.unit),edit));
   list.append(entry);
  }
  function move(n){offset+=n;update();list.scrollIntoView({block:'start'});}
  if(rows.length>3)list.append(h('div',{class:'row between'},button('前へ',()=>move(-3),'',{disabled:offset===0}),
   (offset/3+1)+' / '+Math.ceil(rows.length/3),button('次へ',()=>move(3),'',{disabled:offset+3>=rows.length})));
 }
 function reset(){offset=0;update();}
 filter.addEventListener('change',reset);input.addEventListener('input',reset);
 records.append(h('div',{class:'journal-search'},search,goal),list);
 main.append(h('div',{class:'result-switch',role:'group','aria-label':'成果の表示'},byGoal,byDate),summaries,records);
 switchView(!!diaryView);
}
function goalActions(c,form){
 const changes=c.status==='active'?['graduated','ended']:[];
 async function change(status){
  try{await commit(s=>setStatus(s,c.id,status,day),'状態を変更しました。');dialog.close();}
  catch(e){errorBox(form,e);}
 }
 const pause=c.status==='active';
 const actions=h('div',{class:'goal-manage'},
  button(pause?'この目標を休む':'再開',()=>pause?confirmAction('目標を休みますか？','これまでの記録は残ります。',()=>commit(s=>setStatus(s,c.id,'paused',day),'目標を休止しました。'),'休む'):change('active'),'goal-pause'),
  h('details',{},h('summary',{},'履歴・その他の操作'),h('div',{class:'actions'},button('履歴',()=>history(c)),
  ...changes.map(status=>button(statusNames[status],()=>change(status))),
  h('details',{},h('summary',{},'削除'),button('完全削除',()=>confirmAction('目標と記録の完全削除',`「${c.name}」と関連する${state.records.filter(r=>r.challengeId===c.id).length}件の記録・活動期間を削除します。成長指数も再計算され、元に戻せません。必要なら先に設定からバックアップしてください。`,()=>commit(s=>deleteChallenge(s,c.id),'目標と記録を削除しました。'),'完全に削除する'))))));
 form.addEventListener('input',()=>{actions.hidden=true;});
 return actions;
}
function renderGoals(main){
 const active=state.challenges.filter(c=>c.status==='active');
 main.querySelector('h1').append(h('span',{},'進行中 '+active.length+' / 4'));
 function tile(c){
  const days=[1,2,3,4,5,6,0].filter(i=>c.scheduleDays.includes(i)).map(i=>'日月火水木金土'[i]).join('・');
  const schedule=days==='月・火・水・木・金'?'平日':c.scheduleDays.length===7?'毎日':days||'曜日指定なし';
  const el=button('',()=>editChallenge(c),'goal-tile',{'aria-label':c.name+'を編集'});
  el.append(drawing(sprite(taskArt(c))),h('strong',{},c.name),h('small',{},c.status==='active'?schedule:statusNames[c.status]));
  return el;
 }
 const grid=h('div',{class:'goal-board'},active.map(tile));
 if(active.length<4){
  const add=button('目標を追加',()=>editChallenge(),'goal-tile goal-add');
  add.prepend(drawing(icon('M12 3V21M3 12H21',30)));grid.append(add);
 }
 main.append(grid);
 const past=state.challenges.filter(c=>c.status!=='active');
 if(past.length)main.append(h('details',{class:'past-goals'},h('summary',{},'休止・卒業・終了した目標（'+past.length+'）'),h('div',{class:'goal-board'},past.map(tile))));
}
// For large files require an explicit read step before parsing. Use the same schema checks.
const largeBackup=20*1024*1024;
async function readBackupFile(file){
 const text=await file.text();
 if(file.size<=largeBackup)return parseBackup(text,day);
 let data;
 try{data=JSON.parse(text);}catch{throw new Error('JSONを読み取れません。既存データは変更していません。');}
 return validateBackup(data,day);
}
function downloadBackup(){const blob=new Blob([exportBackup(state)],{type:'application/json'}),url=URL.createObjectURL(blob),a=h('a',{href:url,download:`1-percent-backup-${day}.json`});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);if(blob.size>largeBackup){notify('大容量のため、復元時はメモリに余裕のある端末をご利用ください。');return;}notify('バックアップファイルの保存先を確認してください。');}
const settingsItems={
 theme:['テーマ','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z'],
 data:['バックアップと復元','M12 3L3 6V12Q4 18 12 22Q20 18 21 12V6ZM8 12L11 15L16 9'],
 install:['スマホのホーム画面に追加','M5 10V21H19V10M12 15V2M8 6L12 2L16 6'],
 growth:['成長指数のしくみ',paths[1]],
 reset:['データの初期化','M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17']
};
function openSetting(key){
 const last=settingsPage;
 settingsPage=key;
 render();
 window.scrollTo(0,0);
 const target=key?document.querySelector('main h1'):document.getElementById('setting-'+last);
 target?.focus({preventScroll:true});
}
function renderSettings(main){
 main.className='settings-page';
 const key=settingsPage;
 const themeLabel=state.meta.theme==='light'?'ライト':'ダーク';
 if(!key){
  const row=id=>{
   const [label,path]=settingsItems[id];
   const item=button(label,()=>openSetting(id),'settings-item',{id:'setting-'+id,'aria-label':id==='install'?label:null});
   const caption=id==='install'?['スマホの',h('span',{class:'install-action'},'ホーム画面に追加')]:label;
   item.replaceChildren(drawing(icon(path)),h('span',{},caption),...(id==='theme'?[h('small',{},themeLabel)]:[]),drawing(icon('M9 5L16 12L9 19',16)));
   return item;
  };
  main.append(h('div',{class:'setting-tiles'},['theme','data','install','growth'].map(row)),h('div',{class:'settings-group'},row('reset')),
   h('div',{class:'settings-info'},h('div',{id:'offlineStatus'},navigator.serviceWorker?.controller?'オフライン対応が有効です。':'オフラインの準備中、またはこの環境では利用できません。'),h('div',{},'1% CHALLENGE v0.15.8 ／ データ形式 v1')));
  return;
 }
 const title=main.querySelector('h1');
 title.textContent=settingsItems[key][0];
 const back=button('',()=>openSetting(''),'settings-back',{'aria-label':'設定一覧に戻る'});
 back.append(drawing(icon('M15 5L8 12L15 19')));
 main.prepend(h('div',{class:'settings-heading'},back,title));
 if(key==='theme'){
  main.append(h('div',{class:'theme-options'},['dark','light'].map((value,i)=>button(i?'ライト':'ダーク',async()=>{
   if(state.meta.theme===value)return;
   await act(s=>{s.meta.theme=value;},'テーマを保存しました。');
   document.getElementById('theme-'+value)?.focus();
  },'',{id:'theme-'+value,'aria-pressed':String(state.meta.theme===value)}))));
 }else if(key==='install'){
  main.append(card(h('h2',{},'iPhone'),h('p',{},'Safariでこのページを開き、共有メニューから「ホーム画面に追加」を選びます。「Webアプリとして開く」があればオンにして「追加」を押します。'),
   h('h2',{},'Android'),h('p',{},'Chromeのメニューから「ホーム画面に追加」または「アプリをインストール」を選びます。')),
   h('p',{class:'muted'},'追加したアイコンから起動できます。初回はインターネットに接続してください。'));
 }else if(key==='growth'){
  main.append(card(h('h2',{},'達成した日は前回の1.01倍'),h('p',{},'100%から始まり、1日達成で101%、2日達成で102.01%になります。'),h('p',{},'同じ日に何件達成しても加算は1回。休んだ日は変わりません。'),h('p',{class:'muted'},'取消や日付の訂正後は記録から再計算します。実際の能力を測る数値ではありません。')));
 }else if(key==='data'){
 const file=h('input',{type:'file',id:'backupFile',accept:'.json,application/json'});file.addEventListener('change',async()=>{const f=file.files[0];if(!f)return;
 file.value='';
 async function preview(){
 try{
 const imported=await readBackupFile(f);showDialog('バックアップを復元',h('p',{},`目標 ${imported.challenges.length}件、記録 ${imported.records.length}件、活動期間 ${imported.periods.length}件。現在のデータをすべて置き換えます。マージや自動同期は行いません。`),h('p',{},'先に現在のバックアップを保存してください。'),button('現在のバックアップを保存',downloadBackup),h('p',{class:'error',role:'alert'}),button('全置換して復元',async()=>{try{await commit(s=>{for(const k of Object.keys(s))delete s[k];Object.assign(s,imported);},'復元しました。');month=day.slice(0,7);dialog.close();}catch(e){errorBox(dialog,e);}},'primary'));}catch(e){if(dialog.open)errorBox(dialog,e);else notify(e.message);}
 }
 if(f.size>largeBackup){
  const read=button('内容を確認する',async()=>{read.disabled=true;try{await preview();}finally{read.disabled=false;}},'primary');
  showDialog('大容量のバックアップ',h('p',{},(f.size/1024/1024).toFixed(1)+' MB のファイルです。端末の空きメモリによっては読み込めないことがあります。内容を確認するだけでは記録は変更されません。'),h('p',{class:'error',role:'alert'}),read);
 }else await preview();
 });

  main.append(card(h('h2',{},'記録を守る'),h('p',{},'記録はこの端末だけに保存されます。機種変更やブラウザのデータ消去の前に、コピーを保存してください。'),button('バックアップを保存',downloadBackup,'primary'),h('p',{class:'muted'},'個人の文章を含むため、信頼できる場所に保存してください。')),
   card(h('h2',{},'記録を復元'),h('p',{},'復元すると、今ある記録がすべて置き換わります。ファイルを選んだ後に件数を確認できます。'),h('label',{for:'backupFile'},'JSONバックアップを選択して復元'),file));
 }else if(key==='reset'){
  main.append(card(h('h2',{},'すべての記録を削除'),h('p',{},'目標・記録・設定が消え、元に戻せません。必要な記録は先に保存してください。'),button('バックアップを保存',downloadBackup),h('div',{class:'actions danger-zone'},button('すべてのデータを初期化',()=>{const input=field('確認のため「初期化」と入力','resetConfirm');showDialog('初期化の再確認',h('p',{},'全目標・全記録・設定を削除します。元に戻せません。先にバックアップを保存してください。'),button('バックアップを保存',downloadBackup),input,h('p',{class:'error',role:'alert'}),button('データを削除して初期化',async()=>{if(input.querySelector('input').value!=='初期化'){errorBox(dialog,new Error('「初期化」と入力してください。'));return;}try{await commit(s=>{for(const k of Object.keys(s))delete s[k];Object.assign(s,freshState(day));},'初期化しました。');page='home';dialog.close();render();}catch(e){errorBox(dialog,e);}}));}))));
 }
}
function refreshDay(){refreshScene();const current=today();if(current!==day){day=current;month=day.slice(0,7);if(state)render();if(dialog.open){const report=dialog.querySelector('.week-report');if(report){report.dispatchEvent(new Event('daychange'));return;}dialog.querySelectorAll('input[type=date]').forEach(el=>el.max=day);notify('日付が変わりました。記録日を確認してください。');}}}
async function start(){try{const saved=await readDB();if(saved){state=validateBackup(saved);revision=saved.revision||0;}else state=freshState();render();}catch(e){root.replaceChildren(h('main',{class:'onboarding'},h('h1',{},'データを読み込めませんでした'),h('p',{},e.message),h('p',{},'データは削除していません。端末の日付・ブラウザ設定を確認してください。'),button('再試行',start,'primary')));}}
window.addEventListener('pageshow',refreshDay);window.addEventListener('focus',refreshDay);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay();});setInterval(refreshDay,12300);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>{
 let controlled=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
 if(controlled)notify('更新しました。入力を保存してから再読み込みしてください。');
 controlled=true;
 const el=document.querySelector('#offlineStatus');if(el)el.textContent='オフライン対応が有効です。';});}).catch(()=>notify('オフラインの準備ができませんでした。HTTPSまたはlocalhostで起動してください。'));
await start();
