/* Resolve the saved palette before loading styles, so the first page never flashes light. */
(function(){
  'use strict';
  const modes=['system','light','dark','black'],key='shiguang-appearance';
  const system=window.matchMedia('(prefers-color-scheme: dark)');
  const bridge=typeof Android!=='undefined'&&typeof Android.readAppearance==='function';
  let mode='system',systemDark=system.matches,design='classic',preset='';
  try{const saved=localStorage.getItem('shiguang-design');if(['museum','viewer'].includes(saved))design=saved;}catch(e){}
  try{const savedPreset=localStorage.getItem('shiguang-preset');if(['craft','modern'].includes(savedPreset))preset=savedPreset;}catch(e){}
  function accept(data){if(!data||!modes.includes(data.mode))return false;mode=data.mode;if(typeof data.systemDark==='boolean')systemDark=data.systemDark;return true;}
  try{if(bridge)accept(JSON.parse(Android.readAppearance()));else{const saved=localStorage.getItem(key);if(modes.includes(saved))mode=saved;}}catch(e){}
  function resolved(){return mode==='system'?(systemDark?'dark':'light'):mode;}
  function apply(){
    const theme=resolved();document.documentElement.dataset.theme=theme;document.documentElement.dataset.design=design;
    if(preset)document.documentElement.dataset.preset=preset;else delete document.documentElement.dataset.preset;
    document.documentElement.style.colorScheme=theme==='light'?'light':'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='black'?'#000000':theme==='dark'?'#101110':'#d9d6d1');
    window.dispatchEvent(new Event('appearancechange'));
  }
  window.Appearance={
    get design(){return design;},
    get preset(){return preset;},
    setDesign(next,nextPreset=''){if(!['classic','museum','viewer'].includes(next)||!['','craft','modern'].includes(nextPreset))return false;try{localStorage.setItem('shiguang-design',next);if(nextPreset)localStorage.setItem('shiguang-preset',nextPreset);else localStorage.removeItem('shiguang-preset');design=next;preset=nextPreset;apply();return true;}catch(e){return false;}},
    setPreset(nextDesign,nextPreset='craft'){return this.setDesign(nextDesign,nextPreset);},
    get mode(){return mode;},get theme(){return resolved();},get systemDark(){return systemDark;},
    setMode(next){
      if(!modes.includes(next))return false;
      try{
        if(bridge){if(!accept(JSON.parse(Android.setAppearance(next))))return false;}
        else{localStorage.setItem(key,next);mode=next;}
      }catch(e){return false;}
      apply();return true;
    }
  };
  // WebView's media query can reflect the Activity theme, so Android sends actual uiMode.
  window.onNativeAppearance=data=>{if(accept(data))apply();};
  system.addEventListener('change',event=>{if(!bridge){systemDark=event.matches;apply();}});
  apply();
})();
