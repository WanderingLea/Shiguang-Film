const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const F=require('../app/src/main/assets/theme-format.js');
function sample(){const files={};for(const file of ['manifest.json','theme.css','layout.json','icons.json','motion.json'])files[file]={encoding:'text',data:fs.readFileSync(__dirname+'/../themes/night-signal/'+file,'utf8')};files['assets/paper.png']={encoding:'base64',data:fs.readFileSync(__dirname+'/../themes/night-signal/assets/paper.png').toString('base64')};return {files};}
test('full theme supports layout, icons, animations and assets',()=>{const t=F.validate(sample());assert.equal(t.layouts.length,7);assert.equal(t.motion.filmMs,620);assert.ok(t.icons.trash);});
test('rejects traversal, reserved paths, executable files and external CSS',()=>{
 for(const name of ['../a','/a','assets/../a','a//b','a\\b','assets/%2e/a'])assert.throws(()=>F.path(name));
 let t=sample();t.files['run.js']={encoding:'text',data:'Android.execute()'};assert.throws(()=>F.validate(t));
 for(const css of ['@import "https://evil.test";','a{background:url(https://evil.test/a)}','a{background:u\\72l(evil)}']){t=sample();t.files['theme.css'].data=css;assert.throws(()=>F.validate(t));}
});
test('rejects unsupported version, missing resource and unbounded motion',()=>{for(const update of [b=>{const m=JSON.parse(b.files['manifest.json'].data);m.formatVersion=2;b.files['manifest.json'].data=JSON.stringify(m)},b=>delete b.files['assets/paper.png'],b=>b.files['motion.json'].data='{"filmMs":999999}']){let b=sample();update(b);assert.throws(()=>F.validate(b));}});
test('packaged theme round-trip, corrupted payload rejected',async()=>{const raw=fs.readFileSync(__dirname+'/../dist/night-signal-1.0.0.sgtheme');const data=await F.unzip(raw,(p,max)=>zlib.inflateRawSync(p,{maxOutputLength:max}));assert.equal(F.validate(data).manifest.id,'night-signal');const bad=Buffer.from(raw);bad[70]^=1;await assert.rejects(F.unzip(bad));});
test('oversized archive rejected before inflate',async()=>{await assert.rejects(F.unzip(new Uint8Array(F.LIMIT+1)));});
