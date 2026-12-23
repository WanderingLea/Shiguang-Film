const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Model,albumKey,week,groupKey,validDestination}=require('../app/src/main/assets/engine.js');
const {FilmNavigation}=require('../app/src/main/assets/engine.js');
const {validateAlbumName}=require('../app/src/main/assets/engine.js');
test('album labels persist without changing album identity, exclusions or pending destinations',()=>{
  const m=fixture();m.state.pins=[a.key];m.exclude(b.key,true);m.start('album',a.key);m.decide('move',b);
  const draft=JSON.stringify(m.state.draft),history=JSON.stringify(m.state.history),photos=JSON.stringify(m.photos);
  m.renameAlbum(a.key,'新的相机名称');m.renameAlbum(b.key,'新的私人名称');
  assert.equal(m.state.title,'新的相机名称');assert.deepEqual(m.state.pins,[a.key]);assert.deepEqual(m.state.excluded,[b.key]);
  assert.equal(JSON.stringify(m.state.draft),draft);assert.equal(JSON.stringify(m.state.history),history);assert.equal(JSON.stringify(m.photos),photos);
  const restored=new Model(JSON.parse(JSON.stringify(m.state)));restored.setLibrary(m.photos,m.albums);
  assert.equal(restored.albumLabel(a),'新的相机名称');assert.equal(restored.albumLabel(b),'新的私人名称');
  restored.renameAlbum(a.key,a.name);assert.equal(restored.albumLabel(a),a.name);assert.equal(restored.state.albumLabels[a.key],undefined);
});
test('album naming validates new targets and handles custom, duplicate and unavailable albums',()=>{
  for(const name of ['', ' ', '../照片', '照片/相机', '.隐藏', '照片.', 'a:b', 'a'.repeat(61)])assert.throws(()=>validateAlbumName(name));
  assert.equal(validateAlbumName('旅途 2026 & 家人'),'旅途 2026 & 家人');
  const m=fixture();m.state.customAlbums.push(target);m.renameAlbum(target.key,'新旅行');assert.equal(m.albumLabel(target),'新旅行');
  m.renameAlbum(a.key,'同名');m.renameAlbum(b.key,'同名');assert.notEqual(a.key,b.key);assert.equal(m.albumLabel(a),m.albumLabel(b));
  assert.throws(()=>m.renameAlbum('missing','新名称'));assert.deepEqual(new Model({albumLabels:[]}).state.albumLabels,{});
});
const album=(name,volume='external_primary')=>({name,volume,path:'Pictures/'+name+'/',key:albumKey(volume,'Pictures/'+name+'/')});
const a=album('相机'),b=album('私人'),target=album('旅行');
function fixture(){const m=new Model();m.setLibrary(Array.from({length:40},(_,i)=>{const al=i%2?a:b;return {id:String(i),date:new Date(2026,10,1+i%12,12).getTime(),albumKey:al.key,albumName:al.name,volume:al.volume,path:al.path,mime:'image/jpeg',name:i+'.jpg',size:100,fingerprint:'fp'+i};}),[a,b,target]);return m;}
test('all six modes filter excluded albums, including random sampling',()=>{const m=fixture();m.exclude(b.key,true);assert.equal(m.visible().length,20);for(const mode of ['album','day','week','month','year']){for(const [,list]of m.groups(mode))assert.ok(list.every(p=>p.albumKey!==b.key));}const list=m.start('random',null,500,()=>.5);assert.equal(list.length,20);assert.equal(new Set(list.map(p=>p.id)).size,20);assert.ok(list.every(p=>p.albumKey===a.key));});
test('decisions only stage; same photo has one decision; undo restores previous action',()=>{const m=fixture(),original=JSON.stringify(m.photos);m.start('album',a.key);m.decide('delete');const id=m.queue()[0].id;m.state.cursor=0;m.decide('move',target);assert.equal(m.pending().length,1);assert.equal(m.state.draft[id].kind,'move');assert.equal(JSON.stringify(m.photos),original);m.undo();assert.equal(m.state.draft[id].kind,'delete');m.undo();assert.equal(m.pending().length,0);assert.equal(m.state.cursor,0);});
test('excluding an album removes queued items, drafts, and undo references',()=>{const m=fixture();m.start('album',a.key);m.decide('delete');m.decide('keep');m.exclude(a.key,true);assert.equal(m.queue().length,0);assert.equal(m.pending().length,0);assert.equal(m.state.history.length,0);assert.equal(m.undo(),false);});
test('natural weeks begin Monday, including a year boundary',()=>{assert.equal(week(new Date(2027,0,1,12)),'2026-12-28');assert.equal(week(new Date(2027,0,3,12)),'2026-12-28');assert.equal(week(new Date(2027,0,4,12)),'2027-01-04');});
test('months and days include year; groups do not merge across years',()=>{assert.equal(groupKey({date:new Date(2025,10,3).getTime()},'month'),'2025-11');assert.equal(groupKey({date:new Date(2026,10,3).getTime()},'day'),'2026-11-03');});
test('failed and cancelled operations remain pending; successful results are idempotent',()=>{const m=fixture();m.start('album',a.key);m.decide('delete');m.decide('move',target);const [d1,d2]=m.pending();m.applyResults([{id:d1.id,token:d1.token,ok:false},{id:d2.id,token:d2.token,ok:true,fingerprint:'moved'}]);assert.equal(m.pending().length,1);assert.equal(m.state.reviewed[d2.id],'moved');m.applyResults([{id:d2.id,token:d2.token,ok:true,fingerprint:'moved'}]);assert.equal(m.pending().length,1);});
test('stale completion tokens never apply to a newer decision',()=>{const m=fixture();m.start('album',a.key);m.decide('delete');const old=m.pending()[0];m.state.cursor=0;m.decide('keep');m.applyResults([{id:old.id,token:old.token,ok:true}]);assert.equal(m.pending()[0].kind,'keep');});
test('keep is only finalized after approval; skip becomes eligible again',()=>{const m=fixture();m.start('album',a.key);m.decide('keep');m.decide('skip');const [keep,skip]=m.pending();assert.equal(Object.keys(m.state.reviewed).length,0);m.state.reviewed[skip.id]=skip.source.fingerprint;m.applyResults([keep,skip].map(d=>({id:d.id,token:d.token,ok:true})));assert.ok(!m.eligible().some(p=>p.id===keep.id));assert.ok(m.eligible().some(p=>p.id===skip.id));});
test('snapshot persists choices, exclusions, pins, queue and undo',()=>{const m=fixture();m.exclude(b.key,true);m.state.pins=[target.key];m.start('random',null,10);m.decide('move',target);const loaded=new Model(JSON.parse(JSON.stringify(m.state)));loaded.setLibrary(m.photos,m.albums);assert.equal(loaded.pending().length,1);assert.deepEqual(loaded.state.pins,[target.key]);assert.deepEqual(loaded.state.excluded,[b.key]);assert.equal(loaded.state.cursor,1);assert.ok(loaded.undo());});
test('a changed or inaccessible source is pruned before review',()=>{const m=fixture();m.start('album',a.key);m.decide('delete');const id=m.pending()[0].id;const photos=JSON.parse(JSON.stringify(m.photos));photos.find(p=>p.id===id).fingerprint='changed';m.setLibrary(photos,m.albums);assert.equal(m.pending().length,0);});
test('move rejects current album, cross-volume and invalid paths; excluded targets are allowed',()=>{const m=fixture();m.start('album',a.key);assert.throws(()=>m.decide('move',a));assert.throws(()=>m.decide('move',album('旅行','sd_card')));assert.throws(()=>m.decide('move',{...target,path:'Pictures/../secret/'}));m.exclude(target.key,true);assert.ok(m.decide('move',target));});
test('destination MIME/root validation',()=>{assert.equal(validDestination('Movies/Trips/','image/jpeg'),false);assert.equal(validDestination('Movies/Trips/','video/mp4'),true);assert.equal(validDestination('Movies/Trips/',''),false);assert.equal(validDestination('Movies/Trips/',null),false);assert.equal(validDestination('Pictures/Trips/',''),true);assert.equal(validDestination('Pictures/Trips/','image/jpeg'),true);assert.equal(validDestination('/Pictures/Trips/','image/jpeg'),false);});
test('random size is bounded; sampling is without replacement',()=>{const m=fixture();assert.equal(m.start('random',null,10).length,10);assert.equal(m.start('random',null,0).length,1);assert.equal(m.start('random',null,5000).length,40);});
test('previous/next navigation never creates, removes, or commits decisions',()=>{const m=fixture();m.start('album',a.key);m.decide('delete');const draft=JSON.stringify(m.state.draft),history=JSON.stringify(m.state.history);assert.equal(m.navigate(-1),true);assert.equal(m.state.cursor,0);assert.equal(m.navigate(-1),false);assert.equal(m.navigate(1),true);assert.equal(JSON.stringify(m.state.draft),draft);assert.equal(JSON.stringify(m.state.history),history);assert.deepEqual(m.state.reviewed,{});});
test('revisiting a deletion and choosing an album replaces deletion with exactly one move',()=>{const m=fixture();m.start('album',a.key);const first=m.current(),original=JSON.stringify(m.photos);m.decide('delete');m.navigate(-1);assert.equal(m.current().id,first.id);m.decide('move',target);assert.equal(m.pending().length,1);assert.equal(m.pending()[0].kind,'move');assert.equal(m.pending()[0].target.key,target.key);assert.equal(m.pending().filter(d=>d.kind==='delete').length,0);assert.equal(JSON.stringify(m.photos),original);m.undo();assert.equal(m.pending()[0].kind,'delete');});
test('navigation handles last frame, finished queue, empty queue and excluded content',()=>{const m=fixture();m.exclude(b.key,true);m.start('random',null,2);assert.equal(m.navigate(1),true);assert.equal(m.navigate(1),false);assert.equal(m.navigate(2),false);m.decide('keep');assert.equal(m.current(),null);assert.equal(m.navigate(-1),true);assert.equal(m.current().albumKey,a.key);const empty=new Model();assert.equal(empty.navigate(1),false);assert.equal(empty.navigate(-1),false);});
test('rapid navigation requests accumulate while a frame is in flight',()=>{const n=new FilmNavigation();let cursor=3;n.request(1,cursor,20);cursor+=n.take(cursor);for(let i=0;i<5;i++)assert.ok(n.request(1,cursor,20));assert.equal(n.target,9);while(n.take(cursor))cursor+=n.take(cursor);assert.equal(cursor,9);assert.equal(n.target,null);});
test('rapid reversals coalesce without stale motion or extra steps',()=>{const n=new FilmNavigation();let cursor=5;n.request(1,cursor,20);cursor+=n.take(cursor);n.request(1,cursor,20);n.request(-1,cursor,20);n.request(-1,cursor,20);assert.equal(n.target,5);assert.equal(n.take(cursor),-1);cursor--;assert.equal(n.take(cursor),0);assert.equal(n.target,null);});
test('repeated boundary requests cannot move outside the media queue',()=>{const n=new FilmNavigation();for(let i=0;i<1000;i++)n.request(1,0,8);assert.equal(n.target,7);for(let i=0;i<1000;i++)n.request(-1,0,8);assert.equal(n.target,0);assert.equal(n.request(2,0,8),false);n.reset();assert.equal(n.target,null);});
test('burst navigation changes only cursor, preserving revised decisions',()=>{const m=fixture(),n=new FilmNavigation();m.start('album',a.key);m.decide('delete');m.navigate(-1);m.decide('move',target);const draft=JSON.stringify(m.state.draft),history=JSON.stringify(m.state.history);for(let i=0;i<12;i++)n.request(1,m.state.cursor,m.queue().length);for(let i=0;i<4;i++)n.request(-1,m.state.cursor,m.queue().length);let step;while((step=n.take(m.state.cursor)))assert.ok(m.navigate(step));assert.equal(m.state.cursor,9);assert.equal(JSON.stringify(m.state.draft),draft);assert.equal(JSON.stringify(m.state.history),history);});

test('film date uses capture metadata even when sorting date differs',()=>{const {captureDate}=require('../app/src/main/assets/engine.js');assert.equal(captureDate({taken:new Date(2024,1,29,12).getTime(),date:new Date(2026,10,3).getTime()}),'2024-02-29');});
test('missing or invalid capture date stays blank rather than using import time',()=>{const {captureDate}=require('../app/src/main/assets/engine.js');for(const taken of [undefined,null,0,-1,NaN,Infinity,'2024-02-29',1e20])assert.equal(captureDate({taken,date:Date.now()}),'');});

test('shooting edge formats actual EXIF values and avoids repeated camera make',()=>{const {shootingParts}=require('../app/src/main/assets/engine.js');assert.deepEqual(shootingParts({make:'ACME',model:'ACME Camera',focalLength:35,aperture:2.8,exposure:1/250,iso:200}),['ACME Camera','35mm','f/2.8','1/250s','ISO 200']);assert.deepEqual(shootingParts({make:'ACME',model:'X',exposure:2.5}),['ACME X','2.5s']);});
test('partial and absent EXIF never invent camera or exposure values',()=>{const {shootingParts}=require('../app/src/main/assets/engine.js');assert.deepEqual(shootingParts(),[]);assert.deepEqual(shootingParts({aperture:4,exposure:1/125}),['f/4','1/125s']);assert.deepEqual(shootingParts({aperture:0,exposure:-1,iso:NaN,focalLength:Infinity}),[]);});

test('year grouping separates years and respects exclusions when starting',()=>{const m=fixture();m.photos[0].date=new Date(2025,11,31,12).getTime();assert.equal(groupKey(m.photos[0],'year'),'2025');assert.equal(m.groups('year').length,2);m.exclude(b.key,true);const list=m.start('year','2026');assert.equal(list.length,20);assert.ok(list.every(p=>p.albumKey===a.key));});
test('custom random size validates whole numbers and caps by available photos',()=>{const {randomSize}=require('../app/src/main/assets/engine.js');for(const [input,n] of [['1',1],['17',17],[' 500 ',500]])assert.equal(randomSize(input),n);for(const input of ['',0,-3,501,2.5,'abc','1e2',null])assert.equal(randomSize(input),null);const m=fixture();m.exclude(b.key,true);assert.equal(m.start('random',null,17).length,17);assert.equal(m.start('random',null,500).length,20);});

test('album cover uses latest saved image rather than newest capture or a video',()=>{
  const {albumCovers}=require('../app/src/main/assets/engine.js');
  const photos=[{id:'new-shot',albumKey:a.key,mime:'image/jpeg',taken:900,date:900,added:100},{id:'old-shot-recent-save',albumKey:a.key,mime:'image/jpeg',taken:10,date:10,added:200},{id:'video',albumKey:a.key,mime:'video/mp4',added:300}];
  assert.equal(albumCovers(photos).get(a.key).id,'old-shot-recent-save');
  assert.deepEqual(photos.map(p=>p.id),['new-shot','old-shot-recent-save','video']);
});
test('excluded album has a register cover but stays out of cleanup',()=>{
  const {albumCovers}=require('../app/src/main/assets/engine.js');const m=fixture();m.exclude(b.key,true);
  assert.ok(albumCovers(m.photos).has(b.key));assert.ok(m.eligible().every(p=>p.albumKey!==b.key));
  assert.equal(albumCovers([]).size,0);
  assert.equal(albumCovers([{id:'v',albumKey:a.key,mime:'video/mp4',added:100}]).size,0);
});
test('missing saved time does not override a known saved time with capture time',()=>{
  const {albumCovers}=require('../app/src/main/assets/engine.js');
  assert.equal(albumCovers([{id:'z',albumKey:a.key,mime:'image/jpeg',date:99999,taken:99999},{id:'a',albumKey:a.key,mime:'image/jpeg',added:1}]).get(a.key).id,'a');
});

test('execution plan contains only file changes; Proceed settles local keep and skip',()=>{
  const m=fixture();m.start('album',a.key);m.decide('keep');m.decide('skip');m.decide('delete');m.decide('move',target);
  const staged=m.pending(),keep=staged[0],skip=staged[1];
  assert.deepEqual(m.executionPlan().map(d=>d.kind),['delete','move']);
  assert.equal(m.state.reviewed[keep.id],undefined);
  m.settlePassive();
  assert.equal(m.state.reviewed[keep.id],keep.source.fingerprint);
  assert.equal(m.state.reviewed[skip.id],undefined);
  assert.equal(m.pending().length,2);assert.equal(m.executionPlan().length,2);
  m.settlePassive();assert.equal(m.executionPlan().length,2);
});
test('kept, skipped and untouched photos never produce executable items',()=>{
  const m=fixture();m.start('album',a.key);m.decide('keep');m.decide('skip');m.settlePassive();
  assert.equal(m.executionPlan().length,0);
  m.state.cursor=0;m.decide('move',target);assert.equal(m.executionPlan().length,1);
  m.state.cursor=0;m.decide('keep');assert.equal(m.executionPlan().length,0);
});
const {reviewGroups}=require('../app/src/main/assets/engine.js');
test('review contact sheets group each destination separately, with deletion first',()=>{
 const other=album('家人');
 const decisions=[{id:'1',kind:'move',target},{id:'2',kind:'delete'},{id:'3',kind:'move',target:other},{id:'4',kind:'move',target},{id:'5',kind:'keep'},{id:'6',kind:'skip'}];
 const groups=reviewGroups(decisions);
 assert.deepEqual(groups.map(g=>g.items.map(d=>d.id)),[['2'],['1','4'],['3']]);
 assert.equal(groups[0].kind,'delete');assert.equal(groups[1].target.key,target.key);
 assert.equal(decisions.length,6);
});
test('same album names on different volumes stay in distinct review groups',()=>{
 const external=album('旅行','sd_card');
 const groups=reviewGroups([{kind:'move',target},{kind:'move',target:external}]);
 assert.equal(groups.length,2);assert.notEqual(groups[0].target.key,groups[1].target.key);
 assert.deepEqual(reviewGroups([{kind:'keep'},{kind:'skip'}]),[]);
});
test('navigation reuses the photo index and queue until the library or exclusions change',()=>{
 const m=fixture();m.start('album',a.key);const queue=m.queue(),visible=m.visible();
 for(let i=0;i<10;i++){m.navigate(1);m.pending();m.current();}
 assert.strictEqual(m.queue(),queue);assert.strictEqual(m.visible(),visible);
 m.exclude(a.key,true);assert.equal(m.queue().length,0);
 m.exclude(a.key,false);m.start('album',a.key);const old=m.queue();
 m.setLibrary(m.photos.filter(p=>p.id!==old[0].id),m.albums);
 assert.equal(m.queue().some(p=>p.id===old[0].id),false);
});
test('in-place media changes are reindexed when pruning after a confirmed move',()=>{
 const m=fixture();m.start('album',a.key);const item=m.current();m.visible();
 item.albumKey=b.key;m.state.excluded=[b.key];m.prune();
 assert.equal(m.visible().some(p=>p.id===item.id),false);
 assert.equal(m.queue().some(p=>p.id===item.id),false);
});
const {PhotoZoom,savedTime}=require('../app/src/main/assets/engine.js');
test('photo zoom anchors around the gesture, clamps panning and resets',()=>{
 const z=new PhotoZoom();z.geometry(400,400,800,800);z.zoom(2,50,20);
 assert.equal(z.scale,2);assert.equal(z.x,-50);assert.equal(z.y,-20);
 z.pan(999,-999);assert.equal(z.x,200);assert.equal(z.y,-200);
 z.zoom(99);assert.equal(z.scale,5);z.zoom(.2);assert.equal(z.scale,1);assert.equal(Math.abs(z.x),0);assert.equal(Math.abs(z.y),0);
 z.zoom(2.5);z.reset();assert.equal(z.scale,1);assert.equal(z.x,0);assert.equal(z.y,0);
});
test('wide and tall photo zoom cannot drag the image fully out of the viewport',()=>{
 const z=new PhotoZoom();z.geometry(400,400,1200,300);z.zoom(2);z.pan(500,500);
 assert.equal(z.x,200);assert.equal(Math.abs(z.y),0);
 z.geometry(400,400,300,1200);z.pan(500,500);assert.equal(Math.abs(z.x),0);assert.equal(z.y,200);
 z.geometry(300,250,300,1200);assert.ok(Math.abs(z.x)<=Math.max(0,(z.imageWidth*z.scale-300)/2));
});
test('saved time uses added metadata, never capture or modified time as a substitute',()=>{
 const added=new Date(2026,10,3,8,9,10).getTime();
 assert.equal(savedTime({added,taken:new Date(2020,1,1).getTime()}),'2026-11-03 08:09:10');
 for(const added of [null,undefined,0,-1,NaN,'123',Infinity])assert.equal(savedTime({added,taken:1,modified:2}), '');
});

test('repeat round preserves mode, scope and random count across saved state',()=>{
 const m=fixture();m.start('random',null,7);const n=new Model(JSON.parse(JSON.stringify(m.state)));n.setLibrary(m.photos,m.albums);
 assert.equal(n.repeatSession().length,7);assert.equal(n.state.mode,'random');
 for(const mode of ['album','day','week','month','year']){const key=groupKey(m.photos[0],mode);m.start(mode,key);const repeated=m.repeatSession();assert.ok(repeated.length);assert.ok(repeated.every(p=>groupKey(p,mode)===key));}
});
test('repeat respects exclusions and reviewed items, blocks unfinished work',()=>{
 const m=fixture();m.start('album',a.key);m.decide('delete');assert.throws(()=>m.repeatSession(),/未完成/);
 m.remove(m.pending()[0].id);for(const p of m.queue())m.state.reviewed[p.id]=p.fingerprint;
 assert.equal(m.repeatSession().length,0);
 const n=fixture();n.start('album',a.key);n.exclude(a.key,true);assert.equal(n.repeatSession().length,0);
 assert.equal(fixture().repeatSession(),null);
});
