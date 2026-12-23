const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Model,albumKey}=require('../app/src/main/assets/engine.js');
const a={name:'相机',volume:'external_primary',path:'Pictures/Camera/'};a.key=albumKey(a.volume,a.path);
const b={...a,name:'旅行',path:'Pictures/Travel/'};b.key=albumKey(b.volume,b.path);
function fixture(){const m=new Model();m.setLibrary(Array.from({length:8},(_,i)=>({...a,id:'photo'+i,albumKey:a.key,albumName:a.name,name:i+'.jpg',mime:'image/jpeg',date:1,size:12,fingerprint:'fp'+i})),[a,b]);m.start('album',a.key);return m;}
function reopen(m){const n=new Model(JSON.parse(JSON.stringify(m.state)));n.setLibrary(m.photos,m.albums);return n;}
test('resume retains all staged stamps, queue, cursor and undo after restart',()=>{
 const m=fixture();for(const kind of ['keep','skip','delete','move'])m.decide(kind,b);
 const n=reopen(m);assert.equal(n.state.cursor,4);assert.deepEqual(n.state.queue,m.state.queue);
 assert.deepEqual(n.queue().slice(0,4).map(p=>n.markFor(p).kind),['keep','skip','delete','move']);
 assert.equal(n.executionPlan().length,2);assert.ok(n.undo());assert.equal(n.markFor(n.queue()[3]),null);
});
test('review and restart preserve keep/skip stamps without adding execution items',()=>{
 const m=fixture();m.decide('keep');m.decide('skip');m.decide('delete');m.decide('move',b);m.settlePassive();
 const n=reopen(m);assert.equal(n.state.cursor,4);assert.deepEqual(n.queue().slice(0,4).map(p=>n.markFor(p).kind),['keep','skip','delete','move']);
 assert.equal(n.markFor(n.queue()[0]).settled,true);assert.equal(n.markFor(n.queue()[1]).settled,true);
 assert.deepEqual(n.executionPlan().map(d=>d.kind),['delete','move']);
 n.state.cursor=0;n.decide('move',b);assert.equal(n.markFor(n.queue()[0]).kind,'move');n.undo();assert.equal(n.markFor(n.queue()[0]).kind,'keep');
});
test('completed moves keep destination stamps, failures stay pending and changed identities do not inherit marks',()=>{
 const m=fixture();m.decide('move',b);m.decide('delete');const [move,del]=m.executionPlan();
 m.applyResults([{id:move.id,token:move.token,ok:true,fingerprint:'moved'},{id:del.id,token:del.token,ok:false,message:'cancelled'}]);
 m.applyDelta([],[{...move.source,path:b.path,albumKey:b.key,albumName:b.name,fingerprint:'moved'}]);
 const n=reopen(m),p=n.queue()[0];assert.equal(n.markFor(p).target.key,b.key);assert.equal(n.markFor(p).kind,'move');assert.equal(n.markFor(p).settled,true);
 assert.equal(n.executionPlan().length,1);assert.equal(n.markFor({...p,fingerprint:'replacement'}),null);
 n.state.cursor=0;n.decide('delete');n.remove(p.id);assert.equal(n.markFor(p).kind,'move');
});
test('legacy reviewed fingerprints show an honest generic stamp without inventing a move or restoring execution',()=>{
 const m=fixture();m.state.reviewed[m.current().id]=m.current().fingerprint;
 const n=reopen(m);assert.equal(n.markFor(n.current()).kind,'reviewed');assert.equal(n.executionPlan().length,0);
 assert.equal(n.markFor({...n.current(),fingerprint:'new-file'}),null);
});
