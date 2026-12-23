/* Original paper mounts, with local thumbnail colour sampling. No photo pixels are altered. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SlideMounts=api;
})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const styles=['band','rule','stripe','corners','label'];
  const modes=['harmony','contrast','original','realistic'];
  // Fixed print/stock colours, traced from the cited physical mount scans.
  const classics=[
    {id:'kodak-red',name:'Kodachrome · 红边',brand:'KODACHROME',sub:'',paper:'#d5c9ae',shade:'#c8bba1',ink:'#a7353f',ref:'m16'},
    {id:'ansco',name:'Ansco Color · 横线',brand:'ANSCO COLOR',sub:'',paper:'#d9cbb2',shade:'#cbbc9f',ink:'#a54f43',ref:'m15'},
    {id:'kodak-gold',name:'Kodachrome · 黄带',brand:'Kodachrome',sub:'SLIDE',paper:'#fcf4e1',shade:'#e9dcc0',ink:'#a3283c',ref:'m01'},
    {id:'kodak-corner',name:'Kodachrome · 角标',brand:'Kodachrome',sub:'TRANSPARENCY',paper:'#f6efdc',shade:'#e8dcc2',ink:'#b04954',ref:'m04'},
    {id:'ektachrome',name:'Ektachrome · 蓝字',brand:'EKTACHROME',sub:'',paper:'#faf8e8',shade:'#ede9d6',ink:'#397f9d',ref:'m32'}
  ];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function hash(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
  function rgbHsl(r,g,b){
    r/=255;g/=255;b/=255;const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
    let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=hi===r?((g-b)/d)%6:hi===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;}
    return {h,s,l};
  }
  function hex(h,s,l){
    h=((h%360)+360)%360/60;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h%2-1)),m=l-c/2;
    const v=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x];
    return '#'+v.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');
  }
  function extract(pixels){
    // A 32 x 32 sample is sufficient. Count coarse RGB clusters; ignore transparent pixels.
    const bins=new Map();let total=0,coloured=0;
    for(let i=0;i+3<pixels.length;i+=4){
      if(pixels[i+3]<160)continue;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2],key=(r>>4)*256+(g>>4)*16+(b>>4);
      let q=bins.get(key);if(!q){q={n:0,r:0,g:0,b:0};bins.set(key,q);}q.n++;q.r+=r;q.g+=g;q.b+=b;total++;
    }
    const candidates=[...bins.values()].map(q=>{const c=rgbHsl(q.r/q.n,q.g/q.n,q.b/q.n);if(c.s>.15&&c.l>.07&&c.l<.94)coloured+=q.n;return {...c,n:q.n};});
    if(!total||coloured/total<.025)return {h:38,s:0,l:.5}; // Neutral stock for monochrome media.
    let best=null,score=-1;
    for(const c of candidates){
      if(c.s<.15||c.l<.07||c.l>.94||c.n/total<.004)continue;
      const value=Math.pow(c.n,.85)*(.4+.6*c.s)*(1-.35*Math.abs(c.l-.5));
      if(value>score){best=c;score=value;}
    }
    return best?{h:Math.round(best.h),s:+best.s.toFixed(3),l:+best.l.toFixed(3)}:{h:38,s:0,l:.5};
  }
  function palette(source,mode='harmony'){
    const neutral=source.s<.15,h=(source.h+(mode==='contrast'&&!neutral?180:0))%360;
    const s=neutral?.12:clamp(source.s*.55,.26,.45);
    return {paper:hex(h,s*.42,.947),shade:hex(h,s*.45,.867),accent:hex(h,s,.60),soft:hex(h,s*.72,.79),deep:hex(h,s*.72,.36),ink:'#29251f',shooting:'#7f202b'};
  }
  const classicFor=id=>classics[hash(id)%classics.length];
  const api={hash,extract,palette,styles,modes,classics,classicFor};
  if(typeof document==='undefined')return api;
  // v1 enabled dynamic colour implicitly. The new opt-in switches start OFF on upgrade too.
  const storageKey='shiguang-slide-mounts-v2',cacheKey='shiguang-slide-mounts-v1-colours';
  const sources=new Map(),colours=new Map(),identities=new WeakMap(),pending=new Map(),failed=new Map(),inflight=new Set();
  let mode='original',active=0,scheduled=false,persistTimer=0;
  try{const saved=localStorage.getItem(storageKey);if(modes.includes(saved))mode=saved;
    const rows=JSON.parse(localStorage.getItem(cacheKey)||'[]');
    if(Array.isArray(rows))for(const [key,c] of rows.slice(-192))if(typeof key==='string'&&c&&Number.isFinite(c.h)&&c.h>=0&&c.h<360&&Number.isFinite(c.s)&&c.s>=0&&c.s<=1&&Number.isFinite(c.l)&&c.l>=0&&c.l<=1)colours.set(key,c);
  }catch(e){}
  document.documentElement.dataset.mountMode=mode;
  function trim(map,max){while(map.size>max)map.delete(map.keys().next().value);}
  function identity(item){
    const old=identities.get(item),signature=String(item.fingerprint||'');
    if(old&&old.signature===signature&&old.preview===item.preview)return old.key;
    const key=String(item.id)+'|'+signature+(item.preview?'|'+hash(item.preview):'');
    identities.set(item,{signature,preview:item.preview,key});return key;
  }
  function attrs(item){
    if(!item)return '';
    const key=identity(item),style=styles[hash(item.id)%styles.length],classic=classicFor(item.id);
    sources.delete(key);sources.set(key,{url:imageUrl(item,false,false),style});trim(sources,512);
    return 'data-mount-key="'+key.replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]))+'" data-mount-style="'+style+'" data-classic-style="'+classic.id+'"';
  }
  function decoration(item){if(!item)return '';const c=classicFor(item.id);return `<span class="mount-imprint" aria-hidden="true"><b class="mount-brand">${c.brand}<small>${c.sub}</small></b><b class="mount-reverse-brand">${c.brand}</b><b class="mount-corner-brand">Kodak</b></span>`;}
  function paint(node){
    if(mode==='realistic'){
      const c=classics.find(c=>c.id===node.dataset.classicStyle);if(!c)return;
      for(const [key,value] of Object.entries({paper:c.paper,shade:c.shade,print:c.ink}))node.style.setProperty('--classic-'+key,value);
      node.dataset.mountReady='true';return;
    }
    const key=node.dataset.mountKey,c=colours.get(key),p=palette(c||{h:38,s:0,l:.5},mode);
    node.dataset.mountReady=c?'true':'false';
    for(const [name,value] of Object.entries(p))node.style.setProperty('--mount-'+name,value);
  }
  function visible(){return [...document.querySelectorAll('[data-mount-key]')];}
  function save(){
    clearTimeout(persistTimer);persistTimer=setTimeout(()=>{try{localStorage.setItem(cacheKey,JSON.stringify([...colours].slice(-192)));}catch(e){}},700);
  }
  function sample(url){return new Promise(resolve=>{
    const img=new Image();let done=false;
    const finish=value=>{if(done)return;done=true;clearTimeout(timeout);img.onload=img.onerror=null;resolve(value);};
    const timeout=setTimeout(()=>{finish(null);img.src='';},5000);
    img.decoding='async';
    img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,32,32);finish(extract(ctx.getImageData(0,0,32,32).data));
    }catch(e){finish(null);}};
    img.onerror=()=>finish(null);img.src=url;
  });}
  function enabled(){return document.documentElement.dataset.design==='viewer'&&['harmony','contrast'].includes(mode);}
  function schedule(){
    if(scheduled||active>=2||!pending.size||!enabled())return;
    scheduled=true;
    const run=()=>{scheduled=false;drain();};
    if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:300});else setTimeout(run,32);
  }
  function drain(){
    if(!enabled()){pending.clear();return;}
    while(active<2&&pending.size){
      const [key,url]=pending.entries().next().value;pending.delete(key);
      if(colours.has(key)||inflight.has(key)||!visible().some(n=>n.dataset.mountKey===key))continue;
      active++;inflight.add(key);
      sample(url).then(c=>{
        if(c){colours.delete(key);colours.set(key,c);trim(colours,384);save();}
        else{failed.set(key,Date.now());trim(failed,128);}
        // A load may finish after a rapid swipe: only paint nodes still bound to its exact identity.
        if(enabled())visible().filter(n=>n.dataset.mountKey===key).forEach(paint);
      }).finally(()=>{active--;inflight.delete(key);schedule();});
    }
  }
  function sync(){
    if(document.documentElement.dataset.design==='viewer'&&mode==='realistic'){pending.clear();visible().forEach(paint);return;}
    if(!enabled()){pending.clear();return;}
    const nodes=visible(),wanted=new Set(nodes.map(n=>n.dataset.mountKey));
    for(const key of pending.keys())if(!wanted.has(key))pending.delete(key);
    // Prioritise the photo on the light table, then neighbours, then the visible feed.
    nodes.sort((a,b)=>(a.closest('.slide-frame:not([aria-hidden])')?-2:a.closest('.slide-frame')?-1:0)-(b.closest('.slide-frame:not([aria-hidden])')?-2:b.closest('.slide-frame')?-1:0));
    for(const node of nodes){
      paint(node);const key=node.dataset.mountKey,source=sources.get(key);
      if(!colours.has(key)&&!inflight.has(key)&&source&&Date.now()-(failed.get(key)||0)>30000)pending.set(key,source.url);
    }
    schedule();
  }
  function setMode(value){
    if(!modes.includes(value))return false;
    try{localStorage.setItem(storageKey,value);}catch(e){return false;}
    mode=value;document.documentElement.dataset.mountMode=mode;sync();return true;
  }
  function toggle(kind){if(kind==='dynamic')return setMode(['harmony','contrast'].includes(mode)?'original':'harmony');if(kind==='classic')return setMode(mode==='realistic'?'original':'realistic');return false;}
  function panel(){const dynamic=['harmony','contrast'].includes(mode);return `<section class="mount-settings" aria-label="观片器片夹"><h2>纸片夹</h2><div class="mount-cards" role="radiogroup" aria-label="观片器片夹">${[['original','经典黄框','swatch-original',mode==='original'],['harmony','照片取色','swatch-dynamic',dynamic],['realistic','经典复刻','swatch-classic',mode==='realistic']].map(([value,title,swatch,on])=>`<button class="mount-card ${on?'active':''}" role="radio" aria-checked="${on}" data-action="mountMode" data-value="${value==='harmony'&&mode==='contrast'?'contrast':value}"><i class="mount-swatch ${swatch}" aria-hidden="true"></i><strong>${title}</strong></button>`).join('')}</div>${dynamic?`<div class="mount-options" role="group" aria-label="动态配色关系">${[['harmony','柔和配色','呼应主色'],['contrast','撞色配色','主色对照']].map(([value,title,note])=>`<button class="mount-option ${mode===value?'active':''}" data-action="mountMode" data-value="${value}" aria-pressed="${mode===value}"><strong>${title}</strong><small>${note}</small></button>`).join('')}</div>`:''}${mode==='realistic'?`<div class="classic-catalog">${classics.map(c=>`<span><i style="--stock:${c.paper};--print:${c.ink}" aria-hidden="true"></i>${c.name}</span>`).join('')}</div>`:''}</section>`;}
  window.addEventListener('appearancechange',sync);
  return Object.defineProperty(Object.assign(api,{attrs,decoration,sync,setMode,toggle,panel}),'mode',{get:()=>mode});
});
