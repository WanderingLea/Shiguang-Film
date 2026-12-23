const {performance}=require('node:perf_hooks'),fs=require('node:fs'),path=require('node:path');
const baseline=process.argv[2]||path.join(__dirname,'../app/build/restore-0.11/Shiguang-Film/app/src/main/assets/engine.js');
if(!fs.existsSync(baseline)){console.error('Supply the engine.js extracted from the unchanged 0.11.0 source ZIP: node tests/experience-performance.cjs <baseline-engine-path>');process.exit(2);}
const before=require(path.resolve(baseline));
const after=require('../app/src/main/assets/engine.js');
const a={key:'external_primary|Pictures/Camera/',name:'Camera',path:'Pictures/Camera/',volume:'external_primary'};
const photos=Array.from({length:50000},(_,i)=>({id:'external_primary:image:'+i,name:'IMG_'+i+'.jpg',fingerprint:'fp'+i,albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,mime:'image/jpeg',size:4000000,date:1760000000000-i*1000,added:1760000000000-i*1000,taken:1760000000000-i*1000}));
const removed=photos.slice(0,300).map(p=>p.id),remaining=photos.slice(300);
const full=JSON.stringify({photos:remaining,albums:[a]}),delta=JSON.stringify({removed,updated:[]});
function trial(api,incremental){
  const m=new api.Model();m.setLibrary(photos,[a]);m.start('album',a.key);for(let i=0;i<300;i++)m.decide('delete');
  const results=m.executionPlan().map(d=>({id:d.id,token:d.token,ok:true}));
  const at=performance.now();m.applyResults(results);
  const parsed=JSON.parse(incremental?delta:full);
  if(incremental)m.applyDelta(parsed.removed,parsed.updated);else m.setLibrary(parsed.photos,parsed.albums);
  m.repeatSession();return performance.now()-at;
}
trial(before,false);trial(after,true);
const times=(api,inc)=>Array.from({length:7},()=>trial(api,inc)).sort((a,b)=>a-b);
const old=times(before,false),next=times(after,true);
const report={fixture:'50000 synthetic photos; 300 confirmed deletions; load next round in the same album',baselineMedianMs:Math.round(old[3]*100)/100,currentMedianMs:Math.round(next[3]*100)/100,baselineBridgeBytes:Buffer.byteLength(full),incrementalBridgeBytes:Buffer.byteLength(delta),scope:'Node host benchmark of payload parsing, result application, indexing and next queue. Not an Android frame-time measurement.'};
fs.mkdirSync(path.join(__dirname,'../app/build/qa-0.12.0'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'../app/build/qa-0.12.0/performance.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
