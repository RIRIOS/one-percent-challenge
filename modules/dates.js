export function today(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
export function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '1900-01-01') return false;
  const d = new Date(`${s}T12:00:00`);
  return Number.isFinite(+d) && today(d) === s;
}
export function addDays(s,n) { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate()+n); return today(d); }
export function daysBetween(a,b) { return Math.round((Date.parse(`${b}T00:00:00Z`)-Date.parse(`${a}T00:00:00Z`))/86400000); }
export function weekday(s) { return new Date(`${s}T12:00:00`).getDay(); }
export function dateRange(a,b) { const out=[]; for(let d=a;d<=b;d=addDays(d,1)) out.push(d); return out; }
