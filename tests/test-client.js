const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
function context(storage=new Map(),reply={ok:false,error:'Unknown request'}){
 const elem=(id)=>({id,hidden:id==='goal-form',value:'',checked:false,textContent:'',dataset:{},addEventListener(){},replaceChildren(...c){this.children=c},append(){},prepend(){},setAttribute(){},querySelector(){return{}},focus(){}});
 const elements=Object.fromEntries(ids.map(id=>[id,elem(id)]));
 const ctx={document:{getElementById:id=>elements[id],createElement:t=>elem(t),querySelectorAll:()=>[],querySelector:()=>({hidden:true}),addEventListener(){}},location:{hash:'',pathname:'/'},history:{replaceState(){}},navigator:{},self:{},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},addEventListener(){},URLSearchParams,console,Date,setTimeout:()=>1,clearTimeout(){},setInterval(){},Math,URL,TextDecoder,AbortSignal,scrollTo(){},fetch:async()=>({json:async()=>reply})};
 const script=html.split('<script>')[1].split('</script>')[0].replace(/\}\s*$/,'\n globalThis.test={season:()=>season,current:()=>seasonOf(today()),fiveSeasons,metricProgress,render,syncGoals,refreshGoals,selectedGoals,goalStatus:()=>goalStatus,loadRows:r=>{rows=r;loaded=true;fresh=true;canWrite=true;render()},setDb:d=>db=d};\n}');
 vm.createContext(ctx);vm.runInContext(script,ctx);
 return {t:ctx.test,e:elements,storage}
}
(async()=>{
 const A=context(),{t,e,storage}=A,current=t.current();
 assert.equal(t.season(),current);
 const date=current+'-09-01';
 const create=(type,n,status='Completed',d=date)=>Array.from({length:n},(_,i)=>({id:type+status+i,data:{type,date:d,person:'Test',status,points:type==='swim'?2:undefined}}));
 t.syncGoals([{season:current,bingo:72,swim:24},{season:current-1,bingo:12,swim:16}]);
 t.loadRows([...create('bingo',36),...create('swim',6),...create('bingo',1,'Scheduled'),...create('swim',1,'Cancelled'),...create('bingo',2,'Completed',(current-1)+'-09-01')]);
 assert.equal(e.season.children.length,5);assert.equal(e['dash-b'].textContent,'36/72');assert.equal(e['goal-bar-b'].value,36);assert.equal(e['goal-bar-b'].max,72);assert.equal(e['dash-s'].textContent,'6/24');assert.equal(e['dash-pts'].textContent,12);assert.equal(e['dash-up'].textContent,1);
 e.season.onchange({target:{value:String(current-1)}});assert.equal(e['dash-b'].textContent,'2/12');assert.equal(storage.get('bingos-season-default'),String(current-1));
 const B=context(storage);assert.equal(B.t.season(),current-1);assert.equal(B.t.selectedGoals().bingo,12);
 let sent=null;t.setDb({saveGoals:async arg=>{sent=arg;return[{season:current-1,bingo:20,swim:30}]}});
 e['edit-goals'].onclick();assert.equal(e['goal-form'].hidden,false);assert.equal(e['goal-bingo'].value,12);e['goal-bingo'].value='20';e['goal-swim'].value='30';
 await e['goal-form'].onsubmit({preventDefault(){}});
 assert.equal(sent.season,current-1);assert.equal(sent.bingo,20);assert.equal(sent.swim,30);assert.equal(e['dash-b'].textContent,'2/20');assert.equal(e['goal-form'].hidden,true);
 const C=context();await C.t.refreshGoals();assert.equal(C.t.goalStatus(),'missing');assert(C.e['edit-goals'].disabled);
 console.log('PASS: 5 seasons, current default, saved selection after reload, per-season shared targets, exact progress, completed-only counts, form save, and old-backend compatibility.')
})().catch(e=>{console.error(e);process.exit(1)});
