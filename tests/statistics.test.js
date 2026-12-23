const {test}=require('node:test'),assert=require('node:assert/strict'),S=require('../app/src/main/assets/statistics.js');
const at=new Date(2026,10,4,12).getTime();
function event(token,kind,bytes=100,ok=true){return {token,ok,statistics:{kind,bytes,at,batch:'run1',mime:'image/jpeg',mode:'app',album:'旅行',albumKey:'v|Pictures/Travel/'}};}
test('statistics record only successful results, once per receipt, persist without duplicates',()=>{
 const events=[event('a','delete'),event('b','move',200),event('c','delete',300,false)];const result=S.record(S.empty(at),events),reopened=JSON.parse(JSON.stringify(result));
 assert.deepEqual(S.record(reopened,events),result);assert.equal(result.totals.delete.count,1);assert.equal(result.totals.delete.bytes,100);assert.equal(result.totals.move.count,1);assert.equal(result.recent.length,2);
});
test('trash entry, permanent removal, restore and repeated moves have separate totals',()=>{
 const result=S.record(S.empty(at),[event('a','delete'),event('b','purge'),event('c','restore'),event('d','move'),event('e','move')]);
 assert.equal(result.totals.delete.count,1);assert.equal(result.totals.purge.bytes,100);assert.equal(result.totals.move.count,2);assert.equal(result.totals.restore.count,1);
});
test('daily chart fills missing days without inventing old history and caps recent rows',()=>{
 let s=S.empty(at);assert.deepEqual(s.totals,{});s=S.record(s,[event('a','move')]);const week=S.week(s,at);assert.equal(week.length,7);assert.equal(week[6].total,1);assert.equal(week.slice(0,6).reduce((n,d)=>n+d.total,0),0);
 for(let i=0;i<80;i++){let e=event('n'+i,'delete');e.statistics.batch='batch'+i;s=S.record(s,[e]);}assert.equal(s.recent.length,40);assert.equal(s.totals.delete.count,80);
});
