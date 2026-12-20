const NAME='one-percent-challenge';
export function openDB() {
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(NAME,1);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('state'))db.createObjectStore('state');};
  req.onerror=()=>reject(req.error); req.onblocked=()=>reject(new Error('別のタブを閉じてから再試行してください。'));
  req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
 });
}
export async function readDB() {const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const req=tx.objectStore('state').get('main');tx.oncomplete=()=>{db.close();resolve(req.result||null);};tx.onerror=()=>{db.close();reject(tx.error);};});}
// Compare revisions in the same transaction: another tab must never silently overwrite records.
export async function writeDB(state,expectedRevision=0) {
 const db=await openDB(); return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite');const store=tx.objectStore('state');let conflict=false;
  const req=store.get('main');req.onsuccess=()=>{if((req.result?.revision||0)!==expectedRevision){conflict=true;tx.abort();return;}store.put({...state,revision:expectedRevision+1},'main');};
  tx.oncomplete=()=>{db.close();resolve(expectedRevision+1);};tx.onabort=tx.onerror=()=>{db.close();reject(new Error(conflict?'別のタブで更新されました。入力を控え、再読み込みしてから保存してください。':'端末への保存に失敗しました。空き容量やブラウザの設定を確認し、再試行してください。'));};
 });
}
