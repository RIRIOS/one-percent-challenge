import { dateRange, addDays } from './dates.js';
export const achievedDates = records => [...new Set(records.filter(r=>r.completed).map(r=>r.localDate))].sort();
export const growth = records => 100 * Math.pow(1.01, achievedDates(records).length);
export const formatGrowth = value => Number.isFinite(value) ? value.toLocaleString('ja-JP',{minimumFractionDigits:2,maximumFractionDigits:2})+'%' : '表示上限を超えました';
export function series(records,start,end) { const set=new Set(achievedDates(records)); let n=0; return dateRange(start,end).map(date=>({date,value:100*Math.pow(1.01,n+=set.has(date)?1:0)})); }
export function stats(records,id,today) {
 const rows=records.filter(r=>r.challengeId===id); const units=Object.create(null);
 for(const r of rows) if(r.numericValue!==null) { const u=r.challengeSnapshot.unit; units[u]=(units[u]||0)+r.numericValue; }
 return {days:rows.filter(r=>r.completed).length,week:rows.filter(r=>r.completed&&r.localDate>=addDays(today,-6)&&r.localDate<=today).length,month:rows.filter(r=>r.completed&&r.localDate.slice(0,7)===today.slice(0,7)).length,texts:rows.filter(r=>r.challengeSnapshot.type==='text'&&r.text.trim()).length,units};
}
