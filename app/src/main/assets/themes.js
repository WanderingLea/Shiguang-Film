/* Importable presentation themes. No theme JavaScript runs in the app. */
(function(){
  'use strict';
  const native=typeof Android!=='undefined'&&typeof Android.themeCatalog==='function';
  let active=null,catalog=[],dbPromise,prepared=null,dialogObserver=null;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const message=s=>window.dispatchEvent(new CustomEvent('theme-message',{detail:s}));
  const refresh=()=>window.dispatchEvent(new Event('themechange'));
  function database(){return dbPromise||(dbPromise=new Promise((resolve,reject)=>{const request=indexedDB.open('shiguang-themes',1);request.onupgradeneeded=()=>{request.result.createObjectStore('packages');request.result.createObjectStore('preferences');};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);}));}
  async function db(store,mode,work){const d=await database();return new Promise((resolve,reject)=>{const tx=d.transaction(store,mode),request=work(tx.objectStore(store));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('主题保存失败'));});}
  async function readCatalog(){if(native){const r=JSON.parse(Android.themeCatalog());if(r.error)throw Error(r.error);return r;}const all=await db('packages','readonly',s=>s.getAll());return {themes:all.map(b=>ThemeFormat.validate(b).manifest),active:await db('preferences','readonly',s=>s.get('active'))||''};}
  async function read(id){if(native){const response=await fetch('https://app.local/theme-package/'+encodeURIComponent(id),{cache:'no-store'});if(!response.ok)throw Error('主题读取失败');return response.json();}return db('packages','readonly',s=>s.get(id));}
  async function save(bundle,token){const id=ThemeFormat.validate(bundle).manifest.id;if(!catalog.some(t=>t.id===id)&&catalog.length>=12)throw Error('最多保留 12 个导入主题，请先移除不使用的主题');if(native){const r=JSON.parse(Android.installTheme(token||''));if(r.error)throw Error(r.error);}else await db('packages','readwrite',s=>s.put(bundle,id));catalog=(await readCatalog()).themes;}
  async function remember(id){if(native){if(!Android.selectTheme(id))throw Error('主题选择保存失败');}else await db('preferences','readwrite',s=>s.put(id,'active'));}
  function asset(files,name){ThemeFormat.path(name);const f=files[name];if(!f||f.encoding!=='base64')throw Error('缺少主题资源：'+name);const ext=name.split('.').pop().toLowerCase(),mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',woff2:'font/woff2',ttf:'font/ttf'}[ext];if(!mime)throw Error('资源类型不支持');return 'data:'+mime+';base64,'+f.data;}
  const tags=new Set('div section header footer aside nav main h1 h2 h3 h4 p span small strong em i b u label hr br img sg-slot sg-text'.split(' '));
  function template(source,files){
    const t=document.createElement('template');t.innerHTML=source;
    for(const node of t.content.querySelectorAll('*')){
      if(!tags.has(node.localName))throw Error('布局只允许静态容器、图片和插槽：'+node.localName);
      for(const a of [...node.attributes]){
        const allowed=['class','title','role','aria-hidden','aria-label'].includes(a.name)||(node.localName==='sg-slot'&&a.name==='select')||(node.localName==='sg-text'&&a.name==='name')||(node.localName==='img'&&['src','alt'].includes(a.name));
        if(!allowed)throw Error('布局不支持属性：'+a.name);
        if(a.name==='src')node.setAttribute('src',asset(files,a.value));
      }
      if(node.localName==='sg-slot'&&node.hasAttribute('select'))document.createElement('div').querySelectorAll(node.getAttribute('select'));
      if(node.localName==='sg-text'&&!['title','position','total','photoName','captureDate','themeName'].includes(node.getAttribute('name')))throw Error('未知布局文字字段');
    }
    return t;
  }
  function prepare(bundle){const p=ThemeFormat.validate(bundle);if(p.motion.easing&&!CSS.supports('animation-timing-function',p.motion.easing))throw Error('动画曲线不正确');for(const d of p.motion.decorations||[]){document.createElement('div').querySelectorAll(d.select);let offset=0;for(const f of d.frames){if(f.transform&&!CSS.supports('transform',f.transform))throw Error('动画变换不正确');if(f.offset!==undefined){if(f.offset<offset)throw Error('动画关键帧应按时间排序');offset=f.offset;}}}p.css=ThemeFormat.css(p.files['theme.css'].data,name=>asset(p.files,name));p.compiled=p.layouts.map((r,index)=>{document.createElement('div').querySelectorAll(r.select);return {...r,index,fragment:template(r.template,p.files)};});return p;}
  function installStyle(p){let el=document.getElementById('imported-theme-style');if(!p){el?.remove();delete document.documentElement.dataset.importedTheme;return;}if(!el){el=document.createElement('style');el.id='imported-theme-style';document.head.append(el);}el.textContent=p.css;document.documentElement.dataset.importedTheme=p.manifest.id;}
  async function activate(id){
    const p=id?prepare(await read(id)):null;
    // Validate everything before changing the selected theme or its saved state.
    await remember(id||'');if(p&&!Appearance.setDesign(p.manifest.base)){await remember(active?.manifest.id||'');throw Error('基础主题无法保存');}
    active=p;prepared=p;installStyle(p);refresh();
  }
  function compose(root,screen,context={}){
    if(!prepared)return;
    for(const r of prepared.compiled){
      if(r.screen!=='*'&&r.screen!==screen)continue;
      const targets=[...(root.matches?.(r.select)?[root]:[]),...root.querySelectorAll(r.select)];
      for(const target of targets){
        if(target.querySelector(':scope > [data-sg-composition="'+r.index+'"]'))continue;
        const content=r.fragment.content.cloneNode(true),wrapper=document.createElement('div');wrapper.className='sg-composition';wrapper.dataset.sgComposition=String(r.index);wrapper.style.display='contents';
        for(const field of content.querySelectorAll('sg-text'))field.replaceWith(document.createTextNode(String(field.getAttribute('name')==='themeName'?prepared.manifest.name:(context[field.getAttribute('name')]??''))));
        for(const slot of content.querySelectorAll('sg-slot')){
          const selector=slot.getAttribute('select'),nodes=selector?[...target.querySelectorAll(selector)]:[...target.childNodes];
          const fragment=document.createDocumentFragment();for(const node of nodes)if(target.contains(node))fragment.append(node);slot.replaceWith(fragment);
        }
        // Unclaimed controls are retained, never silently dropped by a theme template.
        wrapper.append(content);wrapper.append(...target.childNodes);target.append(wrapper);
      }
    }
  }
  function markup(html,screen,context){if(!prepared)return html;try{const t=document.createElement('template');t.innerHTML=html;compose(t.content,screen,context);return t.innerHTML;}catch(e){disable('主题布局异常，已恢复内置主题：'+e.message);return html;}}
  function disable(reason){active=null;prepared=null;installStyle(null);remember('').catch(()=>{});message(reason);}
  function decorateDialog(){const d=document.querySelector('#dialog');if(!d)return;try{compose(d,'dialog');}catch(e){disable('弹窗主题异常，已恢复内置样式');}}
  function startObserver(){if(dialogObserver)return;const d=document.getElementById('dialog');if(!d)return;dialogObserver=new MutationObserver(decorateDialog);dialogObserver.observe(d,{childList:true});}
  function panel(){return `<section class="theme-import-panel"><h2>导入主题</h2><p class="subtle">支持导入 .sgtheme 主题包，随时可恢复内置主题。</p><button class="secondary" data-theme-action="import">选择主题文件</button><div class="installed-themes">${catalog.map(t=>`<div class="installed-theme"><div><strong>${escape(t.name)}</strong><small>${escape(t.author)} · ${escape(t.version)}${active?.manifest.id===t.id?' · 正在使用':''}</small></div><button class="textbutton" data-theme-action="apply" data-theme-id="${escape(t.id)}">${active?.manifest.id===t.id?'已启用':'使用'}</button><button class="textbutton" data-theme-action="remove" data-theme-id="${escape(t.id)}">移除</button></div>`).join('')}</div><button class="textbutton" data-theme-action="reset">恢复内置主题</button></section>`;}
  function showImport(bundle,token){
    const p=prepare(bundle),m=p.manifest,d=document.getElementById('dialog');
    d.className='theme-import-dialog';d.innerHTML=`<h2>导入「${escape(m.name)}」</h2><p>${escape(m.description)}</p>${p.files['preview.png']?`<img class="theme-package-preview" src="${asset(p.files,'preview.png')}" alt="主题作者提供的预览">`:''}<p class="subtle">${escape(m.author)} · ${escape(m.version)}<br>仅安装可信作者的主题包。${catalog.some(t=>t.id===m.id)?'<br>安装将更新同 ID 的已导入主题。':''}</p><button class="primary" id="installTheme">安装并使用</button><button class="secondary" id="cancelTheme">取消</button>`;
    if(!d.open)d.showModal();d.querySelector('#cancelTheme').onclick=()=>d.close();d.querySelector('#installTheme').onclick=async()=>{const b=d.querySelector('#installTheme');b.disabled=true;try{await save(bundle,token);await activate(m.id);d.close();message('主题已导入，可在外观设置中切换');}catch(e){message(e.message);b.disabled=false;}};
  }
  function pick(){if(native){Android.pickTheme();return;}const input=document.createElement('input');input.type='file';input.accept='.sgtheme,.zip,application/zip';input.onchange=async()=>{if(!input.files?.[0])return;try{if(input.files[0].size>ThemeFormat.LIMIT)throw Error('主题包应小于 8 MB');showImport(await ThemeFormat.unzip(await input.files[0].arrayBuffer()));}catch(e){message('无法导入：'+e.message);}};input.click();}
  window.onNativeTheme=async payload=>{if(payload.cancelled)return;if(payload.error)return message('无法导入：'+payload.error);try{if(!/^[a-f0-9-]{36}$/.test(payload.token||''))throw Error('主题请求无效');const response=await fetch('https://app.local/theme-import/'+payload.token,{cache:'no-store'});if(!response.ok)throw Error('主题文件已失效');showImport(await response.json(),payload.token);}catch(e){message('无法导入：'+e.message);}};
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-theme-action]');if(!b)return;e.preventDefault();const action=b.dataset.themeAction,id=b.dataset.themeId;
    try{if(action==='import')pick();else if(action==='apply')await activate(id);else if(action==='reset')await activate('');else if(action==='remove'){
      const d=document.getElementById('dialog'),m=catalog.find(t=>t.id===id);if(!m)return;d.className='';d.innerHTML=`<h2>移除「${escape(m.name)}」？</h2><p>只移除主题，照片和整理草稿不受影响。</p><button class="primary" id="removeTheme">移除</button><button class="secondary" id="cancelTheme">取消</button>`;if(!d.open)d.showModal();d.querySelector('#cancelTheme').onclick=()=>d.close();d.querySelector('#removeTheme').onclick=async()=>{try{if(active?.manifest.id===id)await activate('');if(native){if(!Android.removeTheme(id))throw Error('主题移除失败');}else await db('packages','readwrite',s=>s.delete(id));catalog=(await readCatalog()).themes;d.close();refresh();}catch(e){message(e.message);}};
    }}catch(e){message(e.message);}
  });
  function animate(root,direction){if(!prepared||matchMedia('(prefers-reduced-motion: reduce)').matches)return [];const animations=[];for(const d of prepared.motion.decorations||[])for(const node of root.querySelectorAll(d.select)){// Authored decorations only; media and controls stay under host animation.
    if(node.matches('img,video,button,input')||node.querySelector('img,video,button,input'))continue;
    animations.push(node.animate(d.frames,{duration:d.duration,easing:prepared.motion.easing||'ease',direction:direction<0?'reverse':'normal'}));
  }return animations;}
  const ready=(async()=>{try{const saved=await readCatalog();catalog=saved.themes;if(saved.active){const p=prepare(await read(saved.active));active=p;prepared=p;Appearance.setDesign(p.manifest.base);installStyle(p);}refresh();}catch(e){disable('导入主题无法读取，已恢复内置外观');}startObserver();})();
  window.ThemeKit={ready,get active(){return active?.manifest||null;},get motion(){return prepared?.motion||{};},get icons(){return prepared?.icons||{};},panel,markup,activate,prepare,showImport,animate,pick,reset:()=>activate(''),preview(bundle){const p=prepare(bundle);active=p;prepared=p;Appearance.setDesign(p.manifest.base);installStyle(p);refresh();},get catalog(){return catalog.slice();}};
})();
