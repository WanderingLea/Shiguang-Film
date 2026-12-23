/* Shiguang Theme Format v1. Pure validation shared by the app and authoring tools. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ThemeFormat=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const LIMIT=8*1024*1024,FILE_LIMIT=4*1024*1024,COUNT=128;
  const fail=message=>{throw new Error(message);};
  const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
  function path(name){if(typeof name!=='string'||name.length>180||!/^[a-zA-Z0-9_./-]+$/.test(name)||name.startsWith('/')||name.split('/').some(p=>!p||p==='.'||p==='..'))fail('主题包含无效路径');return name;}
  function text(value,label,max=200){if(typeof value!=='string'||!value.trim()||value.length>max)fail(label+'格式不正确');return value;}
  function css(source,asset){
    if(typeof source!=='string'||source.length>512*1024)fail('主题样式过大');
    // No escaped URL schemes, imports, executable legacy CSS or external requests.
    const clean=source.replace(/\/\*[\s\S]*?\*\//g,'');
    if(/\\|@import|@namespace|expression\s*\(|javascript\s*:|behavior\s*:|-moz-binding/i.test(clean))fail('主题样式包含不支持的外部引用');
    return clean.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi,(_,q,url)=>{path(url);if(!url.startsWith('assets/'))fail('样式资源必须位于 assets/');return 'url("'+asset(url)+'")';});
  }
  function validate(bundle){
    if(!plain(bundle)||!plain(bundle.files))fail('不是有效的主题包');
    const files=bundle.files,names=Object.keys(files);if(names.length>COUNT)fail('主题文件过多');
    let size=0;
    for(const name of names){path(name);const f=files[name];if(!plain(f)||typeof f.data!=='string'||!['text','base64'].includes(f.encoding))fail('主题文件编码不正确');size+=f.data.length;if(f.data.length>FILE_LIMIT*1.4)fail('单个主题资源过大');
      if(!(/^(manifest|layout|icons|motion)\.json$|^theme\.css$|^LICENSE(?:\.txt)?$|^preview\.png$|^assets\/[a-zA-Z0-9_./-]+\.(png|jpg|jpeg|webp|gif|woff2|ttf)$/i.test(name)))fail('不支持的主题文件：'+name);
      if(f.encoding==='base64'&&!/^[A-Za-z0-9+/]*={0,2}$/.test(f.data))fail('资源编码无效');
    }
    if(size>LIMIT*1.4)fail('主题解压后超过 8 MB');
    const read=name=>{if(!files[name]||files[name].encoding!=='text')fail('缺少 '+name);return files[name].data;};
    const json=name=>{try{return JSON.parse(read(name));}catch(e){fail(name+' 不是有效 JSON：'+e.message);}};
    const m=json('manifest.json');
    if(!plain(m)||m.format!=='shiguang-theme'||m.formatVersion!==1)fail('不支持此主题格式版本');
    if(!/^[a-z][a-z0-9-]{2,63}$/.test(m.id||''))fail('主题 ID 应为 3–64 位小写字母、数字或连字符');
    text(m.name,'主题名称',60);text(m.version,'主题版本',32);text(m.author,'作者',100);text(m.description,'介绍',300);
    if(!['classic','museum','viewer'].includes(m.base))fail('请选择有效的基础组件集');
    css(read('theme.css'),p=>{if(!files[p]||files[p].encoding!=='base64')fail('缺少资源：'+p);return p;});
    const layouts=files['layout.json']?json('layout.json'):[];
    if(!Array.isArray(layouts)||layouts.length>80)fail('布局规则最多 80 条');
    for(const r of layouts){if(!plain(r)||!['*','cover','home','clean','review','trash','settings','statistics','dialog'].includes(r.screen))fail('布局页面不正确');text(r.select,'布局选择器',180);text(r.template,'布局模板',32000);}
    const icons=files['icons.json']?json('icons.json'):{};
    if(!plain(icons)||Object.keys(icons).length>80)fail('图标格式不正确');
    for(const [key,value] of Object.entries(icons)){if(!/^[a-zA-Z][a-zA-Z0-9-]{0,40}$/.test(key)||typeof value!=='string'||value.length>6000||!/^[MmLlHhVvCcSsQqTtAaZzEe0-9.,+\s-]+$/.test(value))fail('图标必须是 SVG path 数据');}
    const motion=files['motion.json']?json('motion.json'):{};
    if(!plain(motion)||Object.keys(motion).some(k=>!['pageMs','filmMs','coverMs','easing','transport','decorations'].includes(k)))fail('动画设置不正确');
    for(const k of ['pageMs','filmMs','coverMs'])if(motion[k]!==undefined&&(!Number.isFinite(motion[k])||motion[k]<80||motion[k]>2000))fail('动画时长应为 80–2000 毫秒');
    if(motion.easing!==undefined&&!/^(linear|ease|ease-in|ease-out|ease-in-out|cubic-bezier\(\s*[0-9.,\s-]+\))$/.test(motion.easing))fail('动画曲线不正确');
    if(motion.transport!==undefined&&!['slide','mechanical','fade'].includes(motion.transport))fail('送片方式不正确');
    const dec=motion.decorations||[];if(!Array.isArray(dec)||dec.length>20)fail('装饰动画最多 20 项');
    for(const d of dec){text(d.select,'动画选择器',180);if(!d.select.startsWith('.sg-')||!Array.isArray(d.frames)||d.frames.length<2||d.frames.length>12)fail('装饰动画应使用 .sg- 元素和 2–12 个关键帧');if(!Number.isFinite(d.duration)||d.duration<80||d.duration>2000)fail('装饰动画时长不正确');for(const frame of d.frames){if(!plain(frame)||Object.keys(frame).some(k=>!['transform','opacity','offset'].includes(k)))fail('装饰动画只支持位移和透明度');for(const [k,v] of Object.entries(frame))if(k==='transform'?(typeof v!=='string'||v.length>160||!/^[a-zA-Z0-9().,%\s-]+$/.test(v)):(!Number.isFinite(v)||v<0||v>1))fail('动画关键帧不正确');}}
    return {manifest:m,layouts,icons,motion,files};
  }
  function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
  async function inflate(bytes,max){if(typeof DecompressionStream==='undefined')fail('浏览器不支持此 ZIP 压缩方式，请使用制作工具打包');const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let count=0;try{while(true){const {value,done}=await reader.read();if(done)break;count+=value.length;if(count>max)fail('压缩包数据超过声明大小');chunks.push(value);}}finally{await reader.cancel();}const out=new Uint8Array(count);let n=0;for(const c of chunks){out.set(c,n);n+=c.length;}return out;}
  async function unzip(input,inflater=inflate){
    const bytes=new Uint8Array(input),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),decode=new TextDecoder('utf-8',{fatal:true});
    if(bytes.length>LIMIT||bytes.length<22)fail('主题压缩包应小于 8 MB');
    let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50&&i+22+dv.getUint16(i+20,true)===bytes.length){end=i;break;}
    if(end<0||dv.getUint16(end+4,true)||dv.getUint16(end+6,true))fail('不是支持的 ZIP 压缩包');
    const count=dv.getUint16(end+10,true),central=dv.getUint32(end+16,true),centralSize=dv.getUint32(end+12,true);
    if(count>COUNT||dv.getUint16(end+8,true)!==count||central+centralSize!==end)fail('ZIP 目录不正确');
    let pos=central,total=0;const entries=[],seen=new Set();
    for(let i=0;i<count;i++){
      if(pos+46>end||dv.getUint32(pos,true)!==0x02014b50)fail('ZIP 目录损坏');
      const flags=dv.getUint16(pos+8,true),method=dv.getUint16(pos+10,true),crc=dv.getUint32(pos+16,true),compressed=dv.getUint32(pos+20,true),size=dv.getUint32(pos+24,true),len=dv.getUint16(pos+28,true),extra=dv.getUint16(pos+30,true),comment=dv.getUint16(pos+32,true),offset=dv.getUint32(pos+42,true);
      if(pos+46+len+extra+comment>end)fail('ZIP 条目越界');
      const name=decode.decode(bytes.subarray(pos+46,pos+46+len));pos+=46+len+extra+comment;
      if(name.endsWith('/')){path(name.slice(0,-1));continue;}path(name);
      if(seen.has(name)||flags&1||![0,8].includes(method)||size>FILE_LIMIT||(total+=size)>LIMIT||((dv.getUint32(pos-46-len-extra-comment+38,true)>>>16)&0xf000)===0xa000)fail('重复、加密、符号链接或过大的主题文件');seen.add(name);
      if(offset+30>central||dv.getUint32(offset,true)!==0x04034b50)fail('ZIP 文件头损坏');
      const localLen=dv.getUint16(offset+26,true),start=offset+30+localLen+dv.getUint16(offset+28,true);
      if(start+compressed>central||decode.decode(bytes.subarray(offset+30,offset+30+localLen))!==name||dv.getUint16(offset+8,true)!==method)fail('ZIP 文件头不一致');
      entries.push({name,method,crc,size,compressed,start});
    }
    if(pos!==end)fail('ZIP 目录长度不正确');
    const files=Object.create(null);for(const e of entries){const packed=bytes.subarray(e.start,e.start+e.compressed),data=e.method===0?packed:await inflater(packed,e.size);if(data.length!==e.size||crc32(data)!==e.crc)fail('主题文件校验失败');if(/\.(json|css|txt)$/.test(e.name)||e.name==='LICENSE')files[e.name]={encoding:'text',data:decode.decode(data)};else{let binary='';for(const byte of data)binary+=String.fromCharCode(byte);files[e.name]={encoding:'base64',data:btoa(binary)};}}
    const bundle={files};validate(bundle);return bundle;
  }
  return {LIMIT,FILE_LIMIT,COUNT,path,css,validate,unzip,crc32};
});
