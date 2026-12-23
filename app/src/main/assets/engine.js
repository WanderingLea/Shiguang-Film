(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Gallery=api;})(this,function(){
  'use strict';
  const kinds=['delete','keep','skip','move'];
  const albumKey=(volume,path)=>volume+'|'+path;
  function fileExtension(name){const dot=name.lastIndexOf('.');return dot>0&&dot<name.length-1?name.slice(dot):'';}
  function validFileName(name){if(!name||name!==name.trim()||name.startsWith('.')||name.endsWith('.')||/[\\/\u0000-\u001f:*?"<>|]/.test(name)||new TextEncoder().encode(name).length>240)throw Error('请输入有效文件名，不包含路径或特殊符号，长度不超过 240 字节');return name;}
  function manualFileName(original,input){let name=String(input??'').trim();if(!name)throw Error('请输入新文件名');const ext=fileExtension(original);if(ext&&!name.toLowerCase().endsWith(ext.toLowerCase()))name+=ext;return validFileName(name);}
  function suffixFileName(original,number){if(!Number.isInteger(number)||number<1)throw Error('编号无效');const ext=fileExtension(original),tail='_'+number+ext;let base=Array.from(original.slice(0,original.length-ext.length));while(base.length&&new TextEncoder().encode(base.join('')+tail).length>240)base.pop();return validFileName(base.join('')+tail);}
  function moveFileName(decision,occupied=()=>false){let name=decision.source.name;if(decision.rename?.mode==='auto'){for(let n=1;n<=10000;n++){name=suffixFileName(decision.source.name,n);if(!occupied(name))return name;}throw Error('同名编号过多，请手动输入新文件名');}if(decision.rename?.mode==='manual')name=manualFileName(name,decision.rename.name);else if(decision.rename)throw Error('文件改名方式无效');if(occupied(name)){const error=Error('目标中有同名文件，未覆盖；可选择重命名并移入');error.code='name_conflict';throw error;}return name;}
  function validateAlbumName(name){if(typeof name!=='string'||!name.trim()||name!==name.trim()||name.length>60||/[\\/\u0000-\u001f:*?"<>|]/.test(name)||name.includes('..')||name.startsWith('.')||name.endsWith('.'))throw Error('请输入有效相册名，不包含路径、特殊符号或首尾句点');return name;}
  function renameDestination(album,name){validateAlbumName(name);const path=album.path;if(!path?.endsWith('/')||path.startsWith('/')||path.includes('..')||path.includes('\\')||path.includes('//'))throw Error('相册目录无效');const parent=path.slice(0,-1).lastIndexOf('/');if(parent<1)throw Error('存储根目录和顶层系统目录请使用系统文件管理器改名');const next=path.slice(0,parent+1)+name+'/';return {...album,name,path:next,key:albumKey(album.volume,next)};}
  // Group by destination identity, never by display name (which can repeat).
  function reviewGroups(decisions){
    const deleted=[],moves=new Map();
    for(const d of decisions){
      if(d.kind==='delete')deleted.push(d);
      else if(d.kind==='move'&&d.target?.key){
        if(!moves.has(d.target.key))moves.set(d.target.key,{kind:'move',target:d.target,items:[]});
        moves.get(d.target.key).items.push(d);
      }
    }
    return [...(deleted.length?[{kind:'delete',target:null,items:deleted}]:[]),...moves.values()];
  }
  const pad=n=>String(n).padStart(2,'0');
  function savedTime(photo){const value=photo?.added;if(typeof value!=='number'||!Number.isFinite(value)||value<=0)return '';const date=new Date(value);return Number.isNaN(date.getTime())?'':day(date)+' '+pad(date.getHours())+':'+pad(date.getMinutes())+':'+pad(date.getSeconds());}
  class PhotoZoom {
    constructor(){this.maxScale=5;this.scale=1;this.x=0;this.y=0;this.width=1;this.height=1;this.imageWidth=1;this.imageHeight=1;}
    geometry(width,height,naturalWidth,naturalHeight){
      this.width=Math.max(1,width);this.height=Math.max(1,height);
      const fit=Math.min(this.width/Math.max(1,naturalWidth),this.height/Math.max(1,naturalHeight));
      this.imageWidth=Math.max(1,naturalWidth)*fit;this.imageHeight=Math.max(1,naturalHeight)*fit;this.pan(this.x,this.y);
    }
    pan(x,y){const maxX=Math.max(0,(this.imageWidth*this.scale-this.width)/2),maxY=Math.max(0,(this.imageHeight*this.scale-this.height)/2);this.x=Math.max(-maxX,Math.min(maxX,x));this.y=Math.max(-maxY,Math.min(maxY,y));}
    zoom(scale,anchorX=0,anchorY=0){const next=Math.max(1,Math.min(this.maxScale,scale)),ratio=next/this.scale;const x=anchorX-(anchorX-this.x)*ratio,y=anchorY-(anchorY-this.y)*ratio;this.scale=next;this.pan(x,y);}
    reset(){this.scale=1;this.x=0;this.y=0;}
  }
  function day(date){return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());}
  function captureDate(photo){const taken=photo?.taken;if(typeof taken!=='number'||!Number.isFinite(taken)||taken<=0)return '';const d=new Date(taken);return Number.isNaN(d.getTime())?'':day(d);}
  function shootingParts(data={}){
    const text=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,'').trim():'';
    const make=text(data.make),model=text(data.model),parts=[];
    const camera=model.toLowerCase().startsWith(make.toLowerCase())?model:[make,model].filter(Boolean).join(' ');
    if(camera)parts.push(camera);
    const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
    const number=v=>String(Number(v.toFixed(2)));
    if(positive(data.focalLength))parts.push(number(data.focalLength)+'mm');
    if(positive(data.aperture))parts.push('f/'+number(data.aperture));
    if(positive(data.exposure)){const n=data.exposure;parts.push(n<1?'1/'+number(1/n)+'s':number(n)+'s');}
    if(positive(data.iso))parts.push('ISO '+Math.round(data.iso));
    return parts;
  }
  function week(date){const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());d.setDate(d.getDate()-(d.getDay()+6)%7);return day(d);}
  function groupKey(p,mode){const d=new Date(p.date);return mode==='album'?p.albumKey:mode==='day'?day(d):mode==='week'?week(d):mode==='year'?String(d.getFullYear()):day(d).slice(0,7);}
  function randomSize(value){const text=String(value??'').trim();if(!/^\d+$/.test(text))return null;const n=Number(text);return Number.isSafeInteger(n)&&n>=1&&n<=500?n:null;}
  // Register covers deliberately use the full library, including excluded albums.
  // added is MediaStore DATE_ADDED converted to milliseconds, never DATE_TAKEN.
  function albumCovers(photos){
    const covers=new Map();
    for(const p of photos){
      if(!p.mime?.startsWith('image/'))continue;
      const old=covers.get(p.albumKey),at=Number.isFinite(p.added)&&p.added>0?p.added:0;
      const previous=old&&Number.isFinite(old.added)&&old.added>0?old.added:0;
      if(!old||at>previous||(at===previous&&String(p.id)>String(old.id)))covers.set(p.albumKey,p);
    }
    return covers;
  }
  class Model{
    constructor(saved={}){
      this.photos=[];this.albums=[];this.inFlight=new Map();
      this.state=Object.assign({version:1,excluded:[],pins:[],customAlbums:[],draft:{},reviewed:{},history:[],queue:[],cursor:0,title:'',mode:'month',hideReviewed:true},saved);
      for(const k of ['excluded','pins','customAlbums','history','queue','appliedRenames'])if(!Array.isArray(this.state[k]))this.state[k]=[];
      for(const k of ['draft','reviewed','marks','albumLabels','pendingRenamedPhotos'])if(!this.state[k]||typeof this.state[k]!=='object'||Array.isArray(this.state[k]))this.state[k]={};
    }
    setLibrary(photos,albums){this.photos=photos;this.albums=albums;this.reconcileRenamedPhotos();this.prune();}
    planAlbumRename(key,name){
      const from=[...this.albums,...this.state.customAlbums].find(a=>a.key===key);if(!from)throw Error('相册已不可用，请刷新后重试');
      const to=renameDestination(from,name);
      if(to.path.toLowerCase()===from.path.toLowerCase())throw Error('请输入不同的相册名称');
      if([...this.albums,...this.state.customAlbums].some(a=>a.volume===to.volume&&a.path.toLowerCase()===to.path.toLowerCase()))throw Error('目标相册已存在，请使用其他名称');
      return {from,to,virtual:!this.albums.some(a=>a.key===key)&&!this.photos.some(p=>p.volume===from.volume&&p.path.startsWith(from.path))};
    }
    applyAlbumRename(record){
      if(!record?.token||this.state.appliedRenames.includes(record.token))return;
      const {from,to}=record;if(!from?.key||!to?.key||from.volume!==to.volume||!from.path?.endsWith('/')||!to.path?.endsWith('/'))throw Error('改名结果无效');
      const key=k=>typeof k==='string'&&k.startsWith(from.key)?to.key+k.slice(from.key.length):k;
      const album=a=>a&&a.volume===from.volume&&a.path.startsWith(from.path)?{...a,key:key(a.key),path:to.path+a.path.slice(from.path.length),name:a.key===from.key?to.name:a.name}:a;
      this.state.pins=[...new Set(this.state.pins.map(key))];this.state.excluded=[...new Set(this.state.excluded.map(key))];
      this.state.customAlbums=this.state.customAlbums.map(album);this.albums=this.albums.map(album);
      for(const k of Object.keys(this.state.albumLabels))if(k.startsWith(from.key))delete this.state.albumLabels[k];
      const decision=d=>{if(d?.target)d.target=album(d.target);};
      Object.values(this.state.draft).forEach(decision);Object.values(this.state.marks).forEach(decision);this.state.history.forEach(h=>decision(h.previous));
      if(this.state.session?.mode==='album'){this.state.session.key=key(this.state.session.key);if(this.state.session.key===to.key)this.state.title=to.name;}
      for(const p of record.photos||[])if(p.volume===from.volume&&p.path.startsWith(from.path))this.state.pendingRenamedPhotos[p.id]={source:p,path:to.path+p.path.slice(from.path.length)};
      this.state.appliedRenames=[...this.state.appliedRenames.slice(-39),record.token];this._visible=null;
    }
    reconcileRenamedPhotos(){
      if(!Object.keys(this.state.pendingRenamedPhotos).length)return;
      const byIdentity=new Map(),byId=new Map(this.photos.map(p=>[p.id,p]));
      const identity=p=>JSON.stringify([p.volume,p.path,p.name,p.size,p.mime]);
      for(const p of this.photos){const k=identity(p);if(!byIdentity.has(k))byIdentity.set(k,[]);byIdentity.get(k).push(p);}
      for(const [oldId,entry] of Object.entries(this.state.pendingRenamedPhotos)){
        const old=entry.source,expected={...old,path:entry.path},matches=byIdentity.get(identity(expected))||[];
        const same=byId.get(oldId);const fresh=same&&identity(same)===identity(expected)?same:matches.length===1?matches[0]:null;
        if(!fresh)continue;
        // Never attach an old decision to a file whose metadata identifies different contents.
        if(old.taken&&fresh.taken!==old.taken)continue;
        const update=d=>{if(d&&d.id===oldId&&d.source.fingerprint===old.fingerprint){d.id=fresh.id;d.source=fresh;}};
        const d=this.state.draft[oldId];if(d){update(d);delete this.state.draft[oldId];if(d.id===fresh.id)this.state.draft[fresh.id]=d;}
        this.state.history.forEach(h=>{if(h.id===oldId)h.id=fresh.id;update(h.previous);});
        this.state.queue=this.state.queue.map(id=>id===oldId?fresh.id:id);
        if(this.state.reviewed[oldId]===old.fingerprint){delete this.state.reviewed[oldId];this.state.reviewed[fresh.id]=fresh.fingerprint;}
        const mark=this.state.marks[oldId];if(mark?.fingerprint===old.fingerprint){delete this.state.marks[oldId];this.state.marks[fresh.id]={...mark,fingerprint:fresh.fingerprint};}
        delete this.state.pendingRenamedPhotos[oldId];
      }
    }
    albumLabel(album){const label=Object.prototype.hasOwnProperty.call(this.state.albumLabels,album.key)?this.state.albumLabels[album.key]:null;return typeof label==='string'&&label.trim()?label:album.name;}
    renameAlbum(key,name){
      validateAlbumName(name);
      const album=[...this.albums,...this.state.customAlbums].find(a=>a.key===key);
      if(!album)throw Error('相册已不可用，请刷新后重试');
      if(name===album.name)delete this.state.albumLabels[key];else this.state.albumLabels[key]=name;
      if(this.state.session?.mode==='album'&&this.state.session.key===key)this.state.title=name;
    }
    visible(){
      const excludedKey=JSON.stringify(this.state.excluded);
      if(this._photosRef!==this.photos||this._excludedKey!==excludedKey||!this._visible){
        const ex=new Set(this.state.excluded);for(const {source,path} of Object.values(this.state.pendingRenamedPhotos))if(ex.has(albumKey(source.volume,path)))ex.add(source.albumKey);this._visible=this.photos.filter(p=>!ex.has(p.albumKey));
        this._visibleMap=new Map(this._visible.map(p=>[p.id,p]));this._photosRef=this.photos;this._excludedKey=excludedKey;
      }
      return this._visible;
    }
    eligible(){return this.visible().filter(p=>!this.inFlight.has(p.id)&&(!this.state.hideReviewed||this.state.reviewed[p.id]!==p.fingerprint||this.state.draft[p.id]));}
    groups(mode){const map=new Map();for(const p of this.eligible()){const key=groupKey(p,mode);if(!map.has(key))map.set(key,[]);map.get(key).push(p);}return [...map].sort((a,b)=>mode==='album'?a[0].localeCompare(b[0]):b[0].localeCompare(a[0]));}
    start(mode,key,limit=30,rng=Math.random){let list;if(mode==='random'){list=this.eligible().slice();for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}list=list.slice(0,Math.max(1,Math.min(500,Number.isFinite(Number(limit))?Math.floor(Number(limit)):30)));}else list=this.eligible().filter(p=>groupKey(p,mode)===key);this.state.queue=list.map(p=>p.id);this.state.cursor=0;this.state.mode=mode;this.state.session={mode,key:mode==='random'?null:key,count:Math.max(1,Math.min(500,Number(limit)||30))};return list;}
    repeatSession(){
      if(Object.keys(this.state.pendingRenamedPhotos).length)throw Error('相册改名后的照片索引尚未更新，请先刷新相册');
      const session=this.state.session;
      if(!session||!['album','day','week','month','year','random'].includes(session.mode)||(session.mode!=='random'&&typeof session.key!=='string'))return null;
      if(this.executionPlan().length)throw Error('还有未完成的删除或移动，请先处理当前清单');
      this.state.history=[];return this.start(session.mode,session.key,session.count);
    }
    queue(){const visible=this.visible();if(this._queueIds!==this.state.queue||this._queueVisible!==visible){this._queueIds=this.state.queue;this._queueVisible=visible;this._queue=this.state.queue.filter(id=>!this.inFlight.has(id)).map(id=>this._visibleMap.get(id)).filter(Boolean);}return this._queue;}
    current(){return this.queue()[this.state.cursor]||null;}
    // Presentation history is independent of executable drafts. Match file identity
    // before showing a saved stamp, including when MediaStore reuses an ID.
    markFor(photo){
      if(!photo)return null;
      const draft=this.state.draft[photo.id];if(draft?.source?.fingerprint===photo.fingerprint)return {...draft,settled:false};
      const mark=this.state.marks[photo.id];if(mark?.fingerprint===photo.fingerprint&&kinds.includes(mark.kind))return {...mark,settled:true};
      // Older versions kept only a fingerprint; do not invent its original action.
      return this.state.reviewed[photo.id]===photo.fingerprint?{kind:'reviewed',settled:true,fingerprint:photo.fingerprint}:null;
    }
    remember(d,fingerprint=d.source.fingerprint){this.state.marks[d.id]={kind:d.kind,fingerprint,target:d.kind==='move'?{...d.target}:null};}
    markSignature(photo){const m=this.markFor(photo);return m?(m.token||[m.kind,m.fingerprint,m.target?.key].join(':')):'';}
    navigate(delta){if(delta!==1&&delta!==-1)return false;const count=this.queue().length;const next=this.state.cursor+delta;if(next<0||next>=count)return false;this.state.cursor=next;return true;}
    decide(kind,target){if(!kinds.includes(kind))throw Error('未知操作');const p=this.current();if(!p)return false;if(kind==='move'&&(!target||target.key===p.albumKey||target.volume!==p.volume||!validDestination(target.path,p.mime)))throw Error('请选择同一存储空间中的有效目标相册');
      this.state.history.push({id:p.id,previous:this.state.draft[p.id]||null,cursor:this.state.cursor});if(this.state.history.length>200)this.state.history.shift();
      this.state.draft[p.id]={id:p.id,token:Date.now()+'-'+Math.random().toString(36).slice(2),kind,target:kind==='move'?target:null,source:p};this.state.cursor++;return true;}
    undo(){const h=this.state.history.pop();if(!h)return false;if(h.previous)this.state.draft[h.id]=h.previous;else delete this.state.draft[h.id];const i=this.queue().findIndex(p=>p.id===h.id);if(i>=0)this.state.cursor=i;return true;}
    remove(id){if(this.inFlight.has(id))return;delete this.state.draft[id];this.state.history=this.state.history.filter(h=>h.id!==id);}
    setMoveRename(id,mode,input){
      if(this.inFlight.has(id))throw Error('这张照片正在执行，完成后才可继续操作');
      const d=this.state.draft[id];if(!d||d.kind!=='move')throw Error('这项待移动记录已变化，请返回清单查看');
      if(!['manual','auto','original'].includes(mode))throw Error('请选择改名方式');
      const rename=mode==='original'?null:mode==='auto'?{mode}:{mode,name:manualFileName(d.source.name,input)};
      this.state.history.push({id,previous:JSON.parse(JSON.stringify(d)),cursor:this.state.cursor});if(this.state.history.length>200)this.state.history.shift();
      const next={...d,token:Date.now()+'-'+Math.random().toString(36).slice(2)};delete next.failure;delete next.resolvedName;if(rename)next.rename=rename;else delete next.rename;this.state.draft[id]=next;
    }
    exclude(key,value){this.state.excluded=this.state.excluded.filter(x=>x!==key);if(value)this.state.excluded.push(key);this.prune();}
    prune(){this._visible=null;this.visible();const map=this._visibleMap,protectedIds=this.state.pendingRenamedPhotos;for(const [id,d] of Object.entries(this.state.draft)){if(protectedIds[id]||this.inFlight.has(id))continue;const p=map.get(id);if(!p||p.fingerprint!==d.source.fingerprint)delete this.state.draft[id];}this.state.history=this.state.history.filter(h=>protectedIds[h.id]||(map.has(h.id)&&(!h.previous||h.previous.source.fingerprint===map.get(h.id).fingerprint)));const currentId=this.state.queue[this.state.cursor];this.state.queue=this.state.queue.filter(id=>map.has(id)||protectedIds[id]);const i=this.state.queue.indexOf(currentId);this.state.cursor=i>=0?i:Math.min(this.state.cursor,this.state.queue.length);}
    pending(){this.visible();return Object.values(this.state.draft).filter(d=>!this.inFlight.has(d.id)&&this._visibleMap.get(d.id)?.fingerprint===d.source.fingerprint);}
    executionPlan(){return this.pending().filter(d=>d.kind==='move'||d.kind==='delete');}
    reserve(items){
      for(const item of items){const d=this.state.draft[item.id];if(d&&d.token===item.token)this.inFlight.set(item.id,item.token);}
      this.state.history=this.state.history.filter(h=>!this.inFlight.has(h.id));this._queueIds=null;
    }
    release(){this.inFlight.clear();this._queueIds=null;}
    applyDelta(removed=[],updated=[]){
      const deleted=new Set(removed),fresh=new Map(updated.map(p=>[p.id,p]));
      this.photos=this.photos.filter(p=>!deleted.has(p.id)).map(p=>fresh.get(p.id)||p);
      const albums=new Map(this.albums.map(a=>[a.key,a]));for(const p of updated)albums.set(p.albumKey,{key:p.albumKey,name:p.albumName,path:p.path,volume:p.volume});
      this.albums=[...albums.values()];this.prune();
    }
    settlePassive(){
      // Proceed saves local review decisions, never submits them as file operations.
      const removed=new Set();for(const d of this.pending())if(d.kind==='keep'||d.kind==='skip'){
        this.remember(d);
        if(d.kind==='keep')this.state.reviewed[d.id]=d.source.fingerprint;
        else delete this.state.reviewed[d.id];
        delete this.state.draft[d.id];removed.add(d.id);
      }this.state.history=this.state.history.filter(h=>!removed.has(h.id));
    }
    applyResults(results){const removed=new Set();for(const r of results){const d=this.state.draft[r.id];if(!d||d.token!==r.token)continue;if(r.ok){this.remember(d,r.fingerprint||d.source.fingerprint);if(d.kind!=='skip')this.state.reviewed[d.id]=r.fingerprint||d.source.fingerprint;else delete this.state.reviewed[d.id];delete this.state.draft[d.id];removed.add(d.id);}else d.failure={code:r.code||(String(r.message).includes('同名')?'name_conflict':'failed'),message:r.message||'尚未完成'};}this.state.history=this.state.history.filter(h=>!removed.has(h.id));}
  }
  function validDestination(path,mime){if(!path||!path.endsWith('/')||path.includes('..')||path.startsWith('/'))return false;const root=path.split('/')[0];return root==='DCIM'||root==='Pictures'||(String(mime||'').startsWith('video/')&&root==='Movies');}
  // Requests coalesce into a bounded destination while a single transport is running.
  // Browsing never changes a photo decision, and direction changes cancel excess travel.
  class FilmNavigation {
    constructor(){this.target=null;}
    request(delta,current,count){if(delta!==1&&delta!==-1)return false;const base=this.target===null?current:this.target;const next=base+delta;if(next<0||next>=count)return false;this.target=next;return true;}
    take(current){if(this.target===null)return 0;const direction=Math.sign(this.target-current);if(direction===0)this.target=null;return direction;}
    reset(){this.target=null;}
  }
  return {Model,FilmNavigation,PhotoZoom,savedTime,reviewGroups,albumCovers,albumKey,validateAlbumName,renameDestination,fileExtension,validFileName,manualFileName,suffixFileName,moveFileName,day,captureDate,shootingParts,randomSize,week,groupKey,validDestination};
});
