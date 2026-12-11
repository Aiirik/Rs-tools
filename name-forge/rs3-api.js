
(() => {
 const key="runeNameForge.rsToolsConnection.v1", original=window.fetch.bind(window);
 function read(){try{return JSON.parse(localStorage.getItem(key)||"{}")}catch{return {}}}
 function endpoint(value){const u=new URL(value);if(u.username||u.password||u.search||u.hash||u.pathname!=="/")throw Error("Enter the API origin only.");if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)))throw Error("Use HTTPS (HTTP is allowed only for localhost).");return u.origin}
 const fail=(message,status=503)=>new Response(JSON.stringify({error:message}),{status,headers:{"Content-Type":"application/json"}});
 window.fetch=(input,init={})=>{
  if(typeof input!=="string"||!input.startsWith("/api/"))return original(input,init);
  const cfg=read();if(!cfg.url||!cfg.token)return Promise.resolve(fail("Connect the Name Forge API in Name tools settings."));
  let origin;try{origin=endpoint(cfg.url)}catch{return Promise.resolve(fail("Invalid API address."))}
  const headers=new Headers(init.headers||{});headers.set("Authorization","Bearer "+cfg.token);
  return original(origin+input,{...init,headers,credentials:"omit",redirect:"error",cache:"no-store"}).catch(error=>{if(error.name==="AbortError")throw error;return fail("Name Forge API unreachable.")});
 };
 window.addEventListener("DOMContentLoaded",()=>{
  const url=document.getElementById("forgeApiUrl"),token=document.getElementById("forgeApiToken"),status=document.getElementById("forgeApiStatus"),badge=document.getElementById("forgeApiBadge"),cfg=read();
  url.value=cfg.url||"";token.value=cfg.token||"";
  const report=(message,connected=false)=>{status.textContent=message;badge.textContent=connected?"API connected":"API offline";badge.dataset.connected=String(connected)};
  async function test(){if(!read().url||!read().token){report("Connect the API for live checks and WOM history. Local generation and watchlists still work.");return false}try{const r=await fetch("/api/health",{signal:AbortSignal.timeout(5000)});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"Connection failed");report("Connected.",true);return true}catch(e){report(e.message||"Connection failed");return false}}
  document.getElementById("forgeApiSave").onclick=async()=>{try{const next={url:endpoint(url.value.trim()),token:token.value.trim()};if(!next.token)throw Error("Enter the private API token.");localStorage.setItem(key,JSON.stringify(next));if(await test()){document.getElementById("error").classList.add("hidden");await loadCache();await refreshProgress()}}catch(e){report(e.message)}};
  document.getElementById("forgeApiDisconnect").onclick=()=>{localStorage.removeItem(key);url.value="";token.value="";report("Disconnected. Local name tools are available.")};
  badge.onclick=()=>openSettings();void test();
 });
})();
