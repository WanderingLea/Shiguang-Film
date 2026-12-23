const {test}=require('node:test'),assert=require('node:assert/strict');
const {Model}=require('../app/src/main/assets/engine.js');
function fixture(){
  const model=new Model(),a={key:'v|Pictures/A/',name:'A',path:'Pictures/A/',volume:'v'},b={key:'v|Pictures/B/',name:'B',path:'Pictures/B/',volume:'v'};
  model.setLibrary(Array.from({length:100},(_,i)=>({id:String(i),fingerprint:'f'+i,albumKey:a.key,albumName:'A',volume:'v',path:a.path,name:i+'.jpg',mime:'image/jpeg',date:Date.now(),size:100})),[a,b]);return {model,a,b};
}
test('in-flight decisions stay durable and cannot be chosen again; independent drafts survive completion',()=>{
  const {model:m,a,b}=fixture();m.start('album',a.key);m.decide('delete');m.decide('move',b);
  const submitted=m.executionPlan().map(d=>({...d}));m.reserve(submitted);m.remove('0');
  assert.equal(m.state.draft['0'].token,submitted[0].token);
  assert.equal(m.executionPlan().length,0);assert.equal(m.eligible().length,98);
  m.repeatSession();assert.equal(m.current().id,'2');m.decide('delete');
  const newToken=m.state.draft['2'].token,current=m.current().id;
  m.applyResults([{...submitted[0],ok:true},{...submitted[1],ok:false,message:'授权已取消'}]);m.release();m.applyDelta(['0']);
  assert.equal(m.state.draft['2'].token,newToken);assert.equal(m.current().id,current);
  assert.equal(m.state.draft['1'].failure.message,'授权已取消');
  assert.equal(m.photos.length,99);assert.equal(m.executionPlan().length,2);
  assert.equal(m.undo(),true);assert.ok(!m.state.draft['2']);assert.ok(m.state.draft['1']);
});
test('confirmed move delta changes only the matching photo, retains next-session cursor and album metadata',()=>{
  const {model:m,a,b}=fixture();m.start('album',a.key);m.decide('move',b);const plan=m.executionPlan();m.reserve(plan);m.repeatSession();m.navigate(1);
  const current=m.current().id,untouched=m.photos[40],moved={...plan[0].source,albumKey:b.key,path:b.path,albumName:b.name,fingerprint:'moved'};
  m.applyResults([{...plan[0],ok:true,fingerprint:'moved'}]);m.release();m.applyDelta([],[moved]);
  assert.equal(m.current().id,current);assert.equal(m.photos[40],untouched);assert.equal(m.photos[0].path,b.path);
  assert.equal(m.state.reviewed['0'],'moved');assert.ok(!m.eligible().some(p=>p.id==='0'));
});
test('restart restores unfinished decisions, never persists a fake running task',()=>{
  const {model:m,a}=fixture();m.start('album',a.key);m.decide('delete');m.reserve(m.executionPlan());
  const restored=new Model(JSON.parse(JSON.stringify(m.state)));restored.setLibrary(m.photos,m.albums);
  assert.equal(restored.executionPlan().length,1);assert.equal(restored.inFlight.size,0);
});
