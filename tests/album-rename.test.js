const {test}=require('node:test');const assert=require('node:assert/strict');
const {Model,albumKey}=require('../app/src/main/assets/engine.js');
const album=(path,volume='external_primary')=>({key:albumKey(volume,path),path,volume,name:path.slice(0,-1).split('/').pop()});
const from=album('Pictures/Old/'),child=album('Pictures/Old/Sub/'),other=album('Pictures/Oldish/'),to=album('Pictures/New/');
const photo=(a,id)=>({id,name:id+'.jpg',albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,size:512,mime:'image/jpeg',fingerprint:id+'|'+a.path,date:10,taken:10});
function fixture(){const m=new Model();m.setLibrary([photo(from,'1'),photo(child,'2'),photo(other,'3')],[from,child,other]);return m;}
function record(m){return {token:'rename-test',from,to,photos:m.photos.filter(p=>p.path.startsWith(from.path))};}
function moved(m,changedIds=false){return m.photos.map(p=>p.path.startsWith(from.path)?{...p,id:changedIds?'new-'+p.id:p.id,path:to.path+p.path.slice(from.path.length),albumKey:to.key+p.albumKey.slice(from.key.length),albumName:p.albumKey===from.key?to.name:p.albumName,fingerprint:'renamed-'+p.id}:p);}
test('real rename remaps all descendants but never similar prefixes or other volumes',()=>{
 const m=fixture(),sameOtherVolume=album(from.path,'sdcard');m.state.pins=[from.key,child.key,other.key,sameOtherVolume.key];m.state.excluded=[child.key];m.state.customAlbums=[album('Pictures/Old/Pending/')];m.state.albumLabels[from.key]='alias';m.start('album',from.key);
 const op=record(m);m.applyAlbumRename(op);assert.deepEqual(m.state.pins,[to.key,album('Pictures/New/Sub/').key,other.key,sameOtherVolume.key]);assert.deepEqual(m.state.excluded,[album('Pictures/New/Sub/').key]);assert.equal(m.state.session.key,to.key);assert.equal(m.state.title,to.name);assert.equal(m.state.customAlbums[0].path,'Pictures/New/Pending/');assert.equal(m.state.albumLabels[from.key],undefined);
 const saved=JSON.stringify(m.state);m.applyAlbumRename(op);assert.equal(JSON.stringify(m.state),saved);
});
test('changed media IDs preserve decisions, undo, queue and reviewed markers only after matching fresh media',()=>{
 const m=fixture();m.start('album',from.key);m.decide('delete');m.navigate(-1);m.decide('keep');m.state.reviewed['2']=m.photos[1].fingerprint;
 const fresh=moved(m,true);m.applyAlbumRename(record(m));
 // A temporarily empty index must not erase the pending decision.
 m.setLibrary([],[]);assert.equal(m.state.draft['1'].kind,'keep');assert.equal(m.state.history.length,2);assert.ok(m.state.queue.includes('1'));
 const restored=new Model(JSON.parse(JSON.stringify(m.state)));restored.setLibrary(fresh,[to,album('Pictures/New/Sub/'),other]);
 assert.equal(restored.state.draft['new-1'].source.fingerprint,'renamed-1');assert.equal(restored.state.reviewed['new-2'],'renamed-2');assert.deepEqual(restored.state.queue,['new-1']);assert.deepEqual(restored.state.pendingRenamedPhotos,{});
 restored.undo();assert.equal(restored.state.draft['new-1'].kind,'delete');assert.equal(restored.state.draft['new-1'].source.path,to.path);
});
test('pending destinations and undo destinations follow the new real folder',()=>{
 const m=fixture();m.start('album',other.key);m.decide('move',child);m.navigate(-1);m.decide('delete');m.applyAlbumRename(record(m));m.setLibrary(moved(m),[to,album('Pictures/New/Sub/'),other]);m.undo();assert.equal(m.state.draft['3'].target.path,'Pictures/New/Sub/');
});
test('ambiguous or changed contents do not inherit old delete decisions',()=>{
 const m=fixture();m.start('album',from.key);m.decide('delete');m.applyAlbumRename(record(m));
 const fresh=moved(m,true);fresh[0].taken=99;m.setLibrary(fresh,[to]);assert.ok(m.state.pendingRenamedPhotos['1']);assert.equal(m.executionPlan().length,0);assert.equal(m.state.draft['1'].source.path,from.path);
});
test('pending custom albums change future directories and reject collisions',()=>{
 const m=fixture(),pending=album('Pictures/Pending/');m.state.customAlbums=[pending];const plan=m.planAlbumRename(pending.key,'Ready');assert.equal(plan.virtual,true);m.applyAlbumRename({...plan,token:'virtual',photos:[]});assert.equal(m.state.customAlbums[0].path,'Pictures/Ready/');assert.throws(()=>m.planAlbumRename(from.key,'Oldish'));assert.throws(()=>m.planAlbumRename(from.key,'Old'));assert.throws(()=>m.planAlbumRename(from.key,'../Oops'));
});
