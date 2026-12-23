const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(require('path').join(__dirname,'../backend/season-goals-update.gs'),'utf8');
let tabs={},savedShifts=0,locked=false;
function sheet(){
 const rows=[];let max=1000;
 return {rows,getLastRow:()=>{let n=rows.length;while(n&&!(rows[n-1]||[]).some(v=>v!==''&&v!=null))n--;return n},
 setFrozenRows(){},getMaxRows:()=>max,insertRowsAfter:(a,n)=>max+=n,
 getRange(r,c,h,w){const out={setNumberFormat(){return out},setValues(v){v.forEach((row,i)=>row.forEach((x,j)=>(rows[r+i-1]??=[])[c+j-1]=x));return out},
 getValues(){return Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>rows[r+i-1]?.[c+j-1]??''))},
 getDisplayValues(){return out.getValues().map(x=>x.map(String))}};return out}};
}
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='FAMILY_KEY'?'test-key':'sheet-1'})},
 SpreadsheetApp:{openById:()=>({getSheetByName:n=>tabs[n],insertSheet:n=>tabs[n]=sheet()}),flush(){}},
 LockService:{getScriptLock:()=>({waitLock(){assert(!locked);locked=true},releaseLock(){locked=false}})},
 ContentService:{createTextOutput:t=>({t,setMimeType(){return this}}),MimeType:{JSON:1}},
 listShifts_:()=>[{id:'existing'}],saveShifts_:()=>{savedShifts++;return[]},removeShifts_:()=>[]};
vm.createContext(ctx);vm.runInContext(code,ctx);
function call(fn,arg,key='test-key'){return JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({fn,arg,key})}}).t)}
assert(!call('listGoals',null,'wrong').ok);assert(!tabs['Season goals']);
assert.deepEqual(call('listGoals').list,[]);
assert.deepEqual(call('listShifts').list,[{id:'existing'}]);
assert.deepEqual(call('saveGoals',{season:2026,bingo:72,swim:36}).list,[{season:2026,bingo:72,swim:36}]);
assert.equal(call('saveGoals',{season:2025,bingo:20,swim:null}).list.length,2);
assert.deepEqual(call('saveGoals',{season:2026,bingo:80,swim:40}).list[0],{season:2026,bingo:80,swim:40});
assert.equal(call('saveGoals',{season:2026,bingo:null,swim:null}).list[0].bingo,null);
assert(!call('saveGoals',{season:2026,bingo:-1,swim:3}).ok);
assert(!call('saveGoals',{season:2026,bingo:1.5,swim:3}).ok);
assert(!call('saveGoals',{season:2026,bingo:1}).ok);
assert(!call('saveGoals',{season:'2026',bingo:1,swim:3}).ok);
assert(!call('saveGoals',{season:2026,bingo:1,swim:3},'wrong').ok);
assert.equal(savedShifts,0);assert(!locked);
console.log('PASS: new tab, per-season save/update/clear, shared read, validation, authorization, unchanged shift route.');
