import {assert,SCHEMA,validateChallenge,completion} from './records.js';
import {validDate,today,addDays} from './dates.js';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const timestamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
export function validateBackup(data,clock=today()) {
 assert(obj(data)&&data.schemaVersion===SCHEMA,'対応していないバックアップ形式・バージョンです。');
 const {meta,challenges,periods,records}=data;
 assert(obj(meta)&&validDate(meta.startDate)&&meta.startDate<=clock&&['dark','light'].includes(meta.theme)&&typeof meta.onboarded==='boolean'&&timestamp(meta.createdAt)&&timestamp(meta.updatedAt),'設定データが不正です。');
 assert([challenges,periods,records].every(Array.isArray),'データの配列が不正です。');
 const ids=new Set();
 for(const item of [...challenges,...periods,...records]) {assert(obj(item)&&typeof item.id==='string'&&item.id.length>0&&item.id.length<=200&&!ids.has(item.id),'IDが不正または重複しています。');ids.add(item.id);}
 assert(challenges.filter(c=>c.status==='active').length<=4,'有効な目標が4件を超えています。');
 const byId=new Map(challenges.map(c=>[c.id,c]));
 for(const c of challenges) {validateChallenge(c);assert(['active','paused','graduated','ended'].includes(c.status)&&timestamp(c.createdAt)&&timestamp(c.updatedAt),'目標の状態・日時が不正です。');}
 for(const p of periods) assert(byId.has(p.challengeId)&&validDate(p.startDate)&&p.startDate>=meta.startDate&&p.startDate<=clock&&(p.endDate===null||(validDate(p.endDate)&&p.endDate>p.startDate&&p.endDate<=addDays(clock,1))),'活動期間・参照が不正です。');
 for(const c of challenges) {
  const ps=periods.filter(p=>p.challengeId===c.id).sort((a,b)=>a.startDate.localeCompare(b.startDate));
  assert(ps.length>0,'活動期間がありません。');
  for(let i=1;i<ps.length;i++) assert(ps[i-1].endDate!==null&&ps[i-1].endDate<=ps[i].startDate,'活動期間が重複しています。');
  assert(ps.filter(p=>p.endDate===null).length===(c.status==='active'?1:0),'活動期間と目標の状態が一致しません。');
 }
 const keys=new Set();
 for(const r of records) {
  assert(byId.has(r.challengeId)&&validDate(r.localDate)&&r.localDate>=meta.startDate&&r.localDate<=clock,'記録日・参照が不正です。');
  const key=r.challengeId+'|'+r.localDate;assert(!keys.has(key),'同じ目標・日付の記録が重複しています。');keys.add(key);
  assert(periods.some(p=>p.challengeId===r.challengeId&&p.startDate<=r.localDate&&(p.endDate===null||r.localDate<p.endDate)),'記録が活動期間外です。');
  assert(obj(r.challengeSnapshot),'記録の保存条件が不正です。');
  validateChallenge({...r.challengeSnapshot,cue:'',scheduleDays:[]});
  assert(typeof r.completed==='boolean'&&timestamp(r.createdAt)&&timestamp(r.updatedAt),'記録の状態・日時が不正です。');
  assert(r.challengeSnapshot.type==='number'||r.numericValue===null,'記録の数値が不正です。');
  assert(completion(r.challengeSnapshot,{text:r.text,title:r.title,numericValue:r.numericValue,confirmed:r.completed})===r.completed,'数値と達成判定が一致しません。');
 }
 assert(meta.onboarded||(!challenges.length&&!records.length&&!periods.length),'初回設定とデータが一致しません。');
 return structuredClone(data);
}
export function parseBackup(text,clock) {assert(text.length<=20*1024*1024,'バックアップは20MB以下にしてください。'); let data;try{data=JSON.parse(text);}catch{throw new Error('JSONを読み取れません。既存データは変更していません。');}return validateBackup(data,clock);}
export function exportBackup(state) {return JSON.stringify(state,null,2);}
