
(() => {
 if(window.parent!==window){
 document.documentElement.classList.add('embedded');
 try{
 const frame=window.frameElement, mq=parent.matchMedia('(max-width:1023px)');
 let pending=0;
 const size=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(()=>{
 const pinned=document.body.classList.contains('pin-top-controls');
 document.documentElement.classList.toggle('native-mobile',mq.matches&&!pinned);
 if(!frame)return;
 if(pinned)frame.dataset.pinControls='true';else delete frame.dataset.pinControls;
 if(pinned||!mq.matches){frame.style.removeProperty('height');return}
 const footer=document.querySelector('footer'), main=document.querySelector('main');
 const bottom=Math.max(footer?.getBoundingClientRect().bottom||0,main?.getBoundingClientRect().bottom||0);
 const header=document.querySelector('.topbar');
 const contentHeight=(header?.offsetHeight||0)+(main?.offsetHeight||0)+(footer?.offsetHeight||0)+24;
 const height=Math.ceil(Math.max(contentHeight,bottom+window.scrollY+12,parent.innerHeight-32));
 if(Number.isFinite(height)&&height>0&&Math.abs(frame.getBoundingClientRect().height-height)>2)frame.style.height=height+'px';
 })};
 const ro=new ResizeObserver(size);for(const el of document.querySelectorAll('main,footer,.topbar'))ro.observe(el);
 new MutationObserver(size).observe(document.querySelector('main'),{subtree:true,childList:true,attributes:true,characterData:true});
 mq.addEventListener('change',size);window.addEventListener('resize',size);window.addEventListener('forge-pin-layout-change',size);size();
 }catch(e){console.warn('Mobile frame sizing unavailable',e)}
 }
 const palettes={dark:["#151719","#202326","#191c1f","#353a3f","#e8ebed","#a6adb4","#80c8ac","#80c8ac","#e6b96b","#10261d"],light:["#f5f6f7","#fff","#f7f8f9","#dce1e4","#252b30","#5c6670","#216b54","#216b54","#946318","#fff"],midnight:["#101721","#192331","#121b27","#354459","#e4ebf4","#a5b3c5","#91baf5","#81cfad","#e6b96b","#11233b"],"runescapre-2026":["#191613","#25211d","#1c1916","#433b31","#e1d7c8","#b6a99a","#d7b77b","#83c7a2","#d7b77b","#21190b"]};
 window.addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=="rs3-forge-view")return;const d=e.data,p=palettes[d.theme]||palettes.dark;["bg","panel","panel2","line","text","muted","accent","accent2","warn","on"].forEach((k,i)=>document.documentElement.style.setProperty("--"+k,p[i]));document.documentElement.style.setProperty("--negative",d.theme==="light"?"#aa303a":"#f49b9b");document.documentElement.style.setProperty("--warn",d.theme==="light"?"#946318":p[8]);document.documentElement.style.colorScheme=d.theme==="light"?"light":"dark";document.documentElement.dataset.font=d.fontSize||"medium";document.documentElement.classList.toggle("no-animations",d.animations===false);if(["changes","watched","forge"].includes(d.mode)){const tab=document.querySelector('.tab[data-tab="'+d.mode+'"]');if(tab&&!tab.classList.contains("active"))tab.click()}});
})();
