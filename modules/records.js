import {today,validDate,addDays} from './dates.js';
export const SCHEMA = 1;
export const categories=['学習','読書','知識','思考','創造','運動','生活','挑戦','その他'];
export const uid=()=>crypto.randomUUID();
export const freshState=(day=today())=>({schemaVersion:SCHEMA,meta:{startDate:day,theme:'dark',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),onboarded:false},challenges:[],periods:[],records:[]});
export function assert(ok,message) { if(!ok) throw new Error(message); }
export function validateChallenge(c) {
 assert(typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<=120,'目標名を1〜120文字で入力してください。');
 assert(categories.includes(c.category),'カテゴリを選んでください。');
 assert(['check','number','text'].includes(c.type),'記録形式が不正です。');
 for(const k of ['description','unit','cue']) assert(typeof c[k]==='string'&&c[k].length<=2000,'目標設定の文字列が不正です。');
 assert(typeof c.outputRequired==='boolean','メモ設定が不正です。');
 assert(Array.isArray(c.scheduleDays)&&c.scheduleDays.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&new Set(c.scheduleDays).size===c.scheduleDays.length,'曜日設定が不正です。');
 assert(c.type!=='number'||(Number.isFinite(c.targetValue)&&c.targetValue>0&&c.unit.trim()),'数値型は正のしきい値と単位を入力してください。');
 assert(c.type==='number'||c.targetValue===null,'しきい値が不正です。');
}
export function saveChallenge(s,input,date=today()) {
 validateChallenge(input);
 const old=s.challenges.find(c=>c.id===input.id);
 assert(old||s.challenges.filter(c=>c.status==='active').length<4,'同時進行は4件までです。先に目標を停止・卒業してください。');
 const now=new Date().toISOString();
 if(old) {Object.assign(old,input,{id:old.id,status:old.status,createdAt:old.createdAt,updatedAt:now});return old;}
 assert(validDate(input.startDate)&&input.startDate>=s.meta.startDate&&input.startDate<=date,'開始日は初回利用日から今日までにしてください。');
 const c={...input,id:uid(),status:'active',createdAt:now,updatedAt:now}; delete c.startDate;
 s.challenges.push(c); s.periods.push({id:uid(),challengeId:c.id,startDate:input.startDate,endDate:null}); return c;
}
export function setStatus(s,id,status,date=today()) {
 const c=s.challenges.find(c=>c.id===id); assert(c,'目標が見つかりません。');
 assert(['active','paused','graduated','ended'].includes(status),'状態が不正です。');
 if(c.status===status)return;
 if(status==='active') {
  assert(s.challenges.filter(x=>x.status==='active').length<4,'同時進行は4件までです。');
  const last=s.periods.filter(p=>p.challengeId===id).at(-1);
  if(last&&last.endDate>=date) last.endDate=null;
  else s.periods.push({id:uid(),challengeId:id,startDate:date,endDate:null});
 } else if(c.status==='active') { const p=s.periods.find(p=>p.challengeId===id&&p.endDate===null); p.endDate=addDays(date,1); }
 c.status=status;c.updatedAt=new Date().toISOString();
}
export function allowedDate(s,c,date,clock=today(),existing=false) {
 return validDate(date)&&date>=s.meta.startDate&&date<=clock&&s.periods.some(p=>p.challengeId===c.id&&p.startDate<=date&&(p.endDate===null||date<p.endDate))&&(date!==clock||c.status==='active'||existing);
}
export function snapshot(c) {return Object.fromEntries(['name','category','description','type','targetValue','unit','outputRequired'].map(k=>[k,c[k]]));}
export function completion(snap,input) {
 assert(typeof input.text==='string'&&typeof input.title==='string','文章が不正です。');
 assert(input.text.length<=100000&&input.title.length<=300,'文章が長すぎます。');
 assert(typeof input.confirmed==='boolean','達成確認が不正です。');
 if(snap.outputRequired) assert(input.text.trim().length>0,'必須の本文・メモを入力してください。短い一言で大丈夫です。');
 if(snap.type==='number') { assert(typeof input.numericValue==='number'&&Number.isFinite(input.numericValue)&&input.numericValue>=0,'数値は0以上の有限数を入力してください。'); return input.numericValue>=snap.targetValue; }
 return input.confirmed;
}
export function saveRecord(s,{challengeId,localDate,originalId,...input},clock=today()) {
 const c=s.challenges.find(c=>c.id===challengeId);assert(c,'目標が見つかりません。');
 const original=originalId?s.records.find(r=>r.id===originalId):null;
 assert(!originalId||original?.challengeId===challengeId,'編集元が見つかりません。');
 const found=s.records.find(r=>r.challengeId===challengeId&&r.localDate===localDate);
 assert(!original||!found||found.id===original.id,'変更先の日付には記録があります。その記録を編集してください。');
 const old=original||found;
 assert(allowedDate(s,c,localDate,clock,!!old&&old.localDate===localDate),'活動期間内の初回利用日〜今日を選んでください。停止中の当日新規記録はできません。');
 const snap=old?.challengeSnapshot||snapshot(c); const completed=completion(snap,input); const now=new Date().toISOString();
 const record={id:old?.id||uid(),challengeId,localDate,completed,numericValue:snap.type==='number'?input.numericValue:null,text:input.text,title:input.title,challengeSnapshot:snap,createdAt:old?.createdAt||now,updatedAt:now};
 if(old)s.records[s.records.indexOf(old)]=record;else s.records.push(record);return record;
}
export function removeRecord(s,id) {s.records=s.records.filter(r=>r.id!==id);}
export function deleteChallenge(s,id) {s.challenges=s.challenges.filter(c=>c.id!==id);s.periods=s.periods.filter(p=>p.challengeId!==id);s.records=s.records.filter(r=>r.challengeId!==id);}
