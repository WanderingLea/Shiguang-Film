/* Photo-local tools: delayed metadata reads, explicit external actions and cancellable holds. */
(function(){
  let panel=null,selected=null,previewPhoto=null,loadAbort=null,requestToken='',returnToMenu=false;
  const glyphs={edit:'m16 3 5 5-12 12-6 1 1-6z M14 5l5 5',share:'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M8.5 10.5l7-4 M8.5 13.5l7 4',info:'M12 8h.01 M12 11v6 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'};
  const glyph=key=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;
  function getPanel(){if(panel)return panel;panel=document.createElement('dialog');panel.id='photoToolsDialog';panel.setAttribute('aria-labelledby','photo-tools-title');document.body.append(panel);panel.addEventListener('close',()=>{loadAbort?.abort();requestToken='';});panel.addEventListener('click',event=>{const button=event.target.closest('[data-photo-tool]');if(button)act(button.dataset.photoTool);});return panel;}
  function close(){loadAbort?.abort();requestToken='';panel?.close();}
  function menu(photo){
    if(!photo||busy||advancing)return;selected=photo;loadAbort?.abort();requestToken='';returnToMenu=false;
    const d=getPanel();d.className='photo-tools-menu';d.innerHTML=`<h2 id="photo-tools-title">照片操作</h2><p class="photo-tools-name">${esc(photo.name)}</p><div class="photo-tool-options">${[['edit','编辑'],['share','分享'],['info','详情']].map(([key,title])=>`<button data-photo-tool="${key}">${glyph(key)}<span><strong>${title}</strong></span>${icon('arrow')}</button>`).join('')}</div><button class="secondary" data-photo-tool="close">取消</button>`;if(!d.open)d.showModal();
  }
  function value(data){return data==null||data===''?'未记录':String(data);}
  function row(label,text){return `<dt>${esc(label)}</dt><dd>${esc(value(text))}</dd>`;}
  function date(n){return Number.isFinite(n)&&n>0?new Date(n).toLocaleString('zh-CN',{hour12:false}):'未记录';}
  function rational(text){if(typeof text!=='string')return Number(text);const p=text.split('/');const n=p.length===2?Number(p[0])/Number(p[1]):Number(text);return Number.isFinite(n)?n:null;}
  function exifValue(part){
    const n=rational(part.value),enums={ExposureProgram:{0:'未定义',1:'手动',2:'程序自动',3:'光圈优先',4:'快门优先',5:'创意程序',6:'动作程序',7:'人像',8:'风景'},MeteringMode:{0:'未知',1:'平均',2:'中央重点',3:'点测光',4:'多点',5:'评价测光',6:'局部',255:'其他'},WhiteBalance:{0:'自动',1:'手动'},ExposureMode:{0:'自动曝光',1:'手动曝光',2:'包围曝光'},ColorSpace:{1:'sRGB',2:'Adobe RGB',65535:'未校准'}};
    if(enums[part.tag]?.[n])return enums[part.tag][n];
    if(part.tag==='Flash'&&n!==null)return (n&1?'已闪光':'未闪光')+(n&16?' · 自动模式':'')+(n&64?' · 防红眼':'')+`（${n}）`;
    if(n!==null&&['FNumber','FocalLength','ExposureBiasValue'].includes(part.tag))return (part.tag==='FNumber'?'f/':'')+Number(n.toFixed(3));
    if(part.tag==='ExposureTime'&&n>0)return n<1?`1/${Math.round(1/n)} 秒`:`${Number(n.toFixed(3))} 秒`;
    return part.value;
  }
  function demoDetails(photo){return {...photo,modified:photo.added,width:800,height:1000,colorSpace:'sRGB',locationState:'missing',camera:[{label:'相机型号',value:'演示相机'},{label:'光圈',tag:'FNumber',value:'2.8'},{label:'曝光时间',tag:'ExposureTime',value:'1/250'}],metadataNote:'演示图片没有真实拍摄位置。'};}
  function detailMarkup(data){
    const gps=data.gps,dimensions=data.width&&data.height?`${data.width} × ${data.height} 像素（${(data.width*data.height/1000000).toFixed(2)} MP）`:'未记录';
    const orientation={1:'正常',2:'水平镜像',3:'旋转 180°',4:'垂直镜像',5:'转置',6:'旋转 90°',7:'横向转置',8:'旋转 270°'}[data.orientation];
    return `<section class="photo-detail-section"><h3>文件信息</h3><dl>${row('文件名',data.name)}${row('文件大小',typeof data.size==='number'?`${size(data.size)} · ${data.size.toLocaleString()} 字节`:null)}${row('图像尺寸',dimensions)}${row('格式',data.mime)}${row('相册',data.albumName)}${row('文件目录',data.path)}${row('存储位置',data.volume==='external_primary'?'内部存储':data.volume)}${row('拍摄时间（系统）',date(data.taken))}${row('保存时间',date(data.added))}${row('修改时间',date(data.modified))}${orientation?row('原始方向',orientation):''}${data.colorSpace?row('色彩空间',data.colorSpace):''}${data.duration?row('视频时长',`${(data.duration/1000).toFixed(2)} 秒`):''}${data.bitrate?row('码率',`${(data.bitrate/1000000).toFixed(2)} Mbps`):''}${data.rotation!=null?row('视频旋转',`${data.rotation}°`):''}${data.uri?row('媒体标识',data.uri):''}</dl></section><section class="photo-detail-section"><h3>拍摄参数</h3>${data.camera?.length?`<dl>${data.camera.map(part=>row(part.label,exifValue(part))).join('')}</dl>`:'<p>此文件没有可读取的拍摄参数。</p>'}${data.metadataNote?`<p>${esc(data.metadataNote)}</p>`:''}</section><section class="photo-detail-section"><h3>拍摄位置</h3>${gps?`<dl>${row('纬度',Number(gps.latitude).toFixed(6)+'°')}${row('经度',Number(gps.longitude).toFixed(6)+'°')}${gps.altitude!=null?row('海拔',Number(gps.altitude).toFixed(1)+' 米'):''}${gps.datum?row('坐标基准',gps.datum):''}${gps.accuracy?row('水平定位误差',gps.accuracy+' 米'):''}${gps.direction?row('拍摄方向',gps.direction+(gps.directionRef==='T'?' · 真北':gps.directionRef==='M'?' · 磁北':'')):''}${gps.date?row('GPS 日期',gps.date):''}${gps.time?row('GPS 时间（UTC）',gps.time):''}</dl><div class="photo-place-card"><strong>地图地点</strong><p id="photoPlaceResult" role="status">尚未查询</p><div class="photo-map-actions"><button class="secondary" data-photo-tool="locate">查询地图地点</button><button class="secondary" data-photo-tool="map">在地图中查看</button></div></div>`:data.locationState==='permission'?`<p>需要媒体位置权限以读取照片自带坐标。</p><button class="secondary" data-photo-tool="permission">允许读取照片拍摄位置</button>`:'<p>此文件没有记录可读取的拍摄坐标。</p>'}</section>`;
  }
  async function details(){
    const d=getPanel(),photo=selected;if(!photo)return;loadAbort?.abort();const controller=loadAbort=new AbortController();requestToken='photo-'+Date.now()+'-'+Math.random().toString(36).slice(2);returnToMenu=true;
    d.className='photo-tools-details';d.innerHTML=`<header class="photo-detail-header"><h2 id="photo-tools-title">照片详情</h2><button data-photo-tool="back" aria-label="返回照片菜单">${icon('back')}</button></header><div class="photo-detail-body"><p role="status">正在读取原始信息…</p></div><button class="secondary" data-photo-tool="close">关闭详情</button>`;if(!d.open)d.showModal();
    try{let data;if(demo)data=demoDetails(photo);else{const response=await fetch(`https://app.local/photo-info/${encodeURIComponent(photo.id)}?v=${encodeURIComponent(photo.fingerprint)}`,{signal:controller.signal});if(!response.ok)throw new Error('暂时无法读取，请检查照片权限或刷新后重试。');data=await response.json();}
      if(controller.signal.aborted||!d.open)return;d.querySelector('.photo-detail-body').innerHTML=detailMarkup(data);
    }catch(error){if(error.name!=='AbortError'&&d.open)d.querySelector('.photo-detail-body').innerHTML=`<p role="alert">${esc(error.message)}</p><button class="secondary" data-photo-tool="info">重新读取</button>`;}
  }
  function act(action){
    if(action==='close'){close();return;}if(action==='back'){menu(selected);return;}if(action==='info'){details();return;}if(!selected)return;
    if(action==='edit'||action==='share'){const photo=selected;close();if(demo){toast(action==='edit'?'演示图片不能交给手机编辑器。':'演示模式不会分享真实照片。');return;}const method=action==='edit'?'editPhoto':'sharePhoto';if(typeof Android[method]==='function')Android[method](photo.id,photo.fingerprint);else toast('请更新安装包后使用此功能。');return;}
    if(action==='permission'){if(!native||demo)return;Android.requestPhotoLocation(requestToken);return;}
    if(action==='locate'||action==='map'){
      const result=document.getElementById('photoPlaceResult');if(demo){if(result)result.textContent='演示照片不查询真实地点。';return;}
      if(action==='locate'){const button=panel.querySelector('[data-photo-tool=locate]');button.disabled=true;if(result)result.textContent='正在查询地图地点…';Android.queryPhotoPlace(selected.id,selected.fingerprint,requestToken);}
      else Android.openPhotoMap(selected.id,selected.fingerprint,requestToken);
    }
  }
  window.onNativePhotoPlace=data=>{if(!panel?.open||data.token!==requestToken)return;const result=document.getElementById('photoPlaceResult');if(result)result.textContent=data.error||data.address||'未找到对应地点';const button=panel.querySelector('[data-photo-tool=locate]');if(button)button.disabled=false;};
  window.onNativePhotoLocationPermission=data=>{if(!panel?.open||data.token!==requestToken)return;if(data.granted)details();else toast('未获得读取权限，其他照片信息仍可查看。');};
  function targetPhoto(target){if(target.closest('button,.filmstrip,video,#photoToolsDialog'))return null;if(target.closest('.preview-viewer'))return previewPhoto;if(target.closest('.photo-stage')&&screen==='clean')return model.current();return null;}
  let hold=null,timer=0,suppressUntil=0;const pointers=new Set();
  function cancel(){clearTimeout(timer);hold=null;}
  document.addEventListener('pointerdown',event=>{
    if(!pointers.size)suppressUntil=0;pointers.add(event.pointerId);cancel();if(pointers.size!==1||!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0)||busy||advancing)return;
    const photo=targetPhoto(event.target);if(!photo)return;hold={id:event.pointerId,x:event.clientX,y:event.clientY,target:event.target,photo};
    timer=setTimeout(()=>{const p=hold;if(!p||pointers.size!==1||!p.target.isConnected||targetPhoto(p.target)?.fingerprint!==p.photo.fingerprint)return;cancel();suppressUntil=performance.now()+1000;const captured=p.target.closest('.photo-stage,.preview-viewer');if(captured?.hasPointerCapture(p.id))captured.releasePointerCapture(p.id);menu(p.photo);},550);
  },{capture:true,passive:true});
  document.addEventListener('pointermove',e=>{if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)cancel();},{capture:true,passive:true});
  for(const event of ['pointerup','pointercancel'])document.addEventListener(event,e=>{pointers.delete(e.pointerId);cancel();},{capture:true,passive:true});
  document.addEventListener('scroll',cancel,{capture:true,passive:true});
  document.addEventListener('click',e=>{if(performance.now()<suppressUntil&&e.target.closest('.photo-stage,.preview-viewer')){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('contextmenu',e=>{const photo=targetPhoto(e.target);if(photo){e.preventDefault();cancel();if(!panel?.open)menu(photo);}},true);
  document.addEventListener('keydown',e=>{if(e.shiftKey&&e.key==='F10'){const photo=targetPhoto(e.target);if(photo){e.preventDefault();menu(photo);}}});
  window.addEventListener('blur',()=>{cancel();pointers.clear();});
  window.PhotoTools={setPreview:p=>previewPhoto=p,open:menu,back(){if(!panel?.open)return false;if(returnToMenu)menu(selected);else close();return true;},exifValue};
})();
