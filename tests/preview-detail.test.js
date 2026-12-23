const test=require('node:test'),assert=require('node:assert/strict');
const {PhotoZoom}=require('../app/src/main/assets/engine.js');
const {plan}=require('../app/src/main/assets/preview-detail.js');
test('long-image zoom covers the viewport using only a bounded source region',()=>{
  const z=new PhotoZoom();z.geometry(360,500,900,24000);z.maxScale=100;z.zoom(360/z.imageWidth);
  const first=plan(z,900,24000,3);assert.equal(first.x,0);assert.equal(first.w,900);assert.ok(first.h<1600);assert.ok(first.th<=1740);
  z.pan(0,1e9);const top=plan(z,900,24000,3);assert.equal(top.y,0);
  z.pan(0,-1e9);const bottom=plan(z,900,24000,3);assert.equal(bottom.y+bottom.h,24000);
});
test('panorama, portrait and rotated dimensions stay within original bounds',()=>{
  for(const [w,h] of [[900,24000],[24000,900],[8000,6000]])for(const s of [1,2.5,32,100]){
    const z=new PhotoZoom();z.maxScale=128;z.geometry(360,500,w,h);z.zoom(s);z.pan(-1e9,1e9);
    const p=plan(z,w,h,3);assert.ok(p.x>=0&&p.y>=0&&p.x+p.w<=w&&p.y+p.h<=h);assert.ok(p.tw<=4096&&p.th<=4096);
  }
});
