const test=require('node:test'),assert=require('node:assert/strict');
const Mounts=require('../app/src/main/assets/mounts.js');
const pixels=(...groups)=>Uint8ClampedArray.from(groups.flatMap(([count,r,g,b,a=255])=>Array.from({length:count},()=>[r,g,b,a]).flat()));
function contrast(hex1,hex2){const lum=h=>{const c=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const [a,b]=[lum(hex1),lum(hex2)].sort((a,b)=>b-a);return (a+.05)/(b+.05);}
test('dominant colours come from opaque photo content, not transparent RGB',()=>{
  const red=Mounts.extract(pixels([500,220,50,45],[500,0,240,0,0]));assert.ok(red.h<10||red.h>350);
  const green=Mounts.extract(pixels([500,70,180,65]));assert.ok(green.h>110&&green.h<130);
  const blue=Mounts.extract(pixels([500,40,80,200]));assert.ok(blue.h>215&&blue.h<235);
});
test('blank, monochrome, nearly black/white and tiny coloured defects use neutral paper',()=>{
  for(const data of [[],pixels([700,255,255,255]),pixels([500,88,88,88],[400,0,0,0],[1,255,0,0]),pixels([500,0,0,0,0])])assert.equal(Mounts.extract(data).s,0);
});
test('repeated colour areas outrank rare saturated details and pale backgrounds',()=>{
  const c=Mounts.extract(pixels([600,241,240,238],[380,75,140,125],[20,255,10,10]));assert.ok(c.h>150&&c.h<180,c.h);
});
test('photo styles are stable and all five designs are reachable',()=>{
  assert.equal(Mounts.hash('external_primary:231'),Mounts.hash('external_primary:231'));
  const found=new Set(Array.from({length:200},(_,i)=>Mounts.styles[Mounts.hash('photo-'+i)%5]));assert.equal(found.size,5);
});
test('reference editions have stable, fixed paper and ink colours and documented scan identities',()=>{
  const seen=new Set();for(let i=0;i<200;i++){const c=Mounts.classicFor('photo-'+i);seen.add(c.id);assert.equal(c,Mounts.classicFor('photo-'+i));assert.match(c.paper,/^#[0-9a-f]{6}$/);assert.match(c.ink,/^#[0-9a-f]{6}$/);assert.match(c.ref,/^m\d{2}$/);}
  assert.equal(seen.size,5);assert.equal(Mounts.classicFor('same-photo').id,Mounts.classicFor('same-photo').id);
});
test('contrasting palette uses the opposite hue, neutral photos remain neutral',()=>{
  const c={h:15,s:.8,l:.4};assert.notEqual(Mounts.palette(c).accent,Mounts.palette(c,'contrast').accent);
  assert.deepEqual(Mounts.palette({h:38,s:0,l:.5}),Mounts.palette({h:38,s:0,l:.5},'contrast'));
});
test('black date ink and dark red metadata remain readable on every printed panel',()=>{
  for(let h=0;h<360;h+=5)for(const mode of ['harmony','contrast']){
    const p=Mounts.palette({h,s:1,l:.5},mode);
    for(const paper of [p.paper,p.shade,p.soft])for(const ink of [p.ink,p.shooting])assert.ok(contrast(paper,ink)>=4.5,`${h} ${paper} ${ink}`);
    for(const value of Object.values(p))assert.match(value,/^#[0-9a-f]{6}$/);
  }
});
