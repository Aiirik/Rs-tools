import { loadOnlineWords } from './online-words.js';

const SYNC_KEYS = new Set(["rs3-player-lookup-v1","bond-storage","rs3-settings-storage","xp-calculator-form","money-maker-form","price-tracker-storage","rs-tools-sessions","rs-tools-watch-meta","rs-tools-timer","runeNameForge.watched.v1","runeNameForge.confirmedReleases.v1","runeNameForge.filters.v1","runeNameForge.ui.v1","runeNameForge.watchedChecks.v1","runeNameForge.exactSearch.v1","runeNameForge.nameStatus.v1","runeNameForge.pinTopControls.v1","runeNameForge.forgeChecks.v2","runeNameForge.forgeShortlist.v1","runeNameForge.forgeHistory.v1","runeNameForge.forgePreferences.v1","runeNameForge.watchPreferences.v1","rs-tools-view-preferences-v1"]);
const ORIGIN = 'https://aiirik.github.io';
const UA = 'RuneNameForge/3.0 personal-use (https://github.com/Aiirik/Rs-tools)';
const allowedName = /^[a-z0-9]+(?:[ _-][a-z0-9]+)*$/i;
const canonical = value => String(value || '').toLowerCase().replace(/[ _-]+/g,' ').trim();
const retryMs = value => {
  const n = Number(value), date = Date.parse(value);
  return value && Number.isFinite(n) ? Math.max(1000,n*1000) : Number.isFinite(date) ? Math.max(1000,date-Date.now()) : 60000;
};
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=502,extra={}) => json({error:message,...extra},status);
let jwks, jwksUntil=0;
const decode64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function googleIdentity(token,env){
  if(!env.GOOGLE_CLIENT_ID||typeof token!=='string'||token.length>10000)return null;
  try{
    const parts=token.split('.');if(parts.length!==3)return null;
    const [h,p,s]=parts,header=JSON.parse(new TextDecoder().decode(decode64(h))),claims=JSON.parse(new TextDecoder().decode(decode64(p))),now=Date.now()/1000;
    if(header.alg!=='RS256'||!header.kid||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||claims.aud!==env.GOOGLE_CLIENT_ID||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||typeof claims.sub!=='string'||!/^[0-9]{1,40}$/.test(claims.sub))return null;
    if(!jwks||jwksUntil<Date.now()||!jwks.some(k=>k.kid===header.kid)){
      const r=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(5000)});if(!r.ok)return null;
      jwks=(await r.json()).keys;jwksUntil=Date.now()+3600000;
    }
    const key=jwks.find(k=>k.kid===header.kid&&k.kty==='RSA');if(!key)return null;
    const imported=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',imported,decode64(s),new TextEncoder().encode(h+'.'+p)))return null;
    return claims.sub;
  }catch{return null}
}
async function authorized(request,env){
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
  if(env.GOOGLE_CLIENT_ID){
    if(!/^[a-f0-9]{64}$/.test(token))return null;
    const stub=env.RATE_GATE.get(env.RATE_GATE.idFromName('google-sessions-v1'));
    const r=await stub.fetch('https://internal/session/'+token);if(!r.ok)return null;return (await r.json()).sub;
  }
  if(typeof env.FORGE_API_TOKEN!=='string'||env.FORGE_API_TOKEN.length<32)return null;
  const enc=new TextEncoder();const [a,b]=await Promise.all([token,env.FORGE_API_TOKEN].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0?'legacy':null;
}
// Rate gate and authenticated personal settings sync use separate object instances.
export class RateGate {
  constructor(state){this.storage=state.storage}
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path.startsWith('/session/')){
      const token=path.slice(9);if(!/^[a-f0-9]{64}$/.test(token))return error('Invalid session',400);
      const k='session:'+token;
      if(request.method==='POST'){const data=await request.json();await this.storage.put(k,data);return json({ok:true})}
      if(request.method==='DELETE'){await this.storage.delete(k);return json({ok:true})}
      const data=await this.storage.get(k);if(!data||data.expires<=Date.now()){if(data)await this.storage.delete(k);return error('Session expired',401)}return json({sub:data.sub});
    }
    if(path.startsWith('/page/')){
      const k='page:'+path.slice(6);if(request.method==='POST'){await this.storage.put(k,await request.json());return json({ok:true})}
      const data=await this.storage.get(k);return data?json(data):error('Not cached',404);
    }
    if(new URL(request.url).pathname==='/sync'){
      if(request.method==='GET'){
        const rows=await this.storage.list({prefix:'sync:'});
        return json({entries:Object.fromEntries([...rows].map(([k,v])=>[k.slice(5),v]))});
      }
      const body=await request.text();if(body.length>1500000)return error('Sync request too large',413);
      let changes;try{changes=JSON.parse(body).changes}catch{return error('Invalid sync request',400)}
      if(!changes||typeof changes!=='object'||Array.isArray(changes)||Object.keys(changes).length>SYNC_KEYS.size)return error('Invalid sync changes',400);
      for(const [k,v] of Object.entries(changes)){
        if(!SYNC_KEYS.has(k)||!v||!Number.isSafeInteger(v.rev)||v.rev<0||(v.value!==null&&(typeof v.value!=='string'||new TextEncoder().encode(v.value).length>120000)))return error('Invalid or oversized sync entry',400);
        if(v.value!==null){try{JSON.parse(v.value)}catch{return error('Invalid saved data',400)}}
      }
      return this.storage.transaction(async txn=>{
        const entries={},conflicts=[];
        for(const [k,v] of Object.entries(changes)){
          const old=await txn.get('sync:'+k);
          if((old?.rev||0)!==v.rev){conflicts.push(k);entries[k]=old;continue}
          const next={rev:v.rev+1,value:v.value};await txn.put('sync:'+k,next);entries[k]=next;
        }
        return json({entries,conflicts});
      });
    }
    const {group,wait}=await request.json();
    if(!['wom','jagex','words','dictionary'].includes(group))return error('Invalid rate group',400);
    const limits={wom:[3400,450],jagex:[500,3600],words:[250,600],dictionary:[1000,60]};
    const [spacing,hourLimit]=limits[group];
    const result=await this.storage.transaction(async txn=>{
      const now=Date.now(),saved=await txn.get(group)||{times:[],until:0};
      if(Number.isFinite(wait)&&wait>0){saved.until=Math.max(saved.until,now+Math.min(wait,86400000));await txn.put(group,saved);return 0}
      const times=saved.times.filter(t=>t>now-3600000);
      const next=Math.max(saved.until||0,(times.at(-1)||0)+spacing,times.length>=hourLimit?times[0]+3600000:0);
      if(next>now)return next-now;
      times.push(now);await txn.put(group,{times,until:0});return 0;
    });
    return result?error('Request limit reached. Please retry.',429,{retryAfterMs:result,source:'local'}):json({ok:true});
  }
}
async function gate(env,group,wait){
  if(!env.RATE_GATE)return error('Cloudflare rate-limit binding is missing. Check the Worker deployment.',503);
  try{const stub=env.RATE_GATE.get(env.RATE_GATE.idFromName('global'));
  return await stub.fetch('https://rate-gate.internal/',{method:'POST',body:JSON.stringify({group,wait})});}catch(e){console.error('Rate gate failed',e?.name,e?.message);return error('Cloudflare rate-limit storage unavailable. Check Worker logs.',503)}
}
async function upstream(env,group,url,options={}){
  const headers={'User-Agent':UA,Accept:options.accept||'application/json'};
  if(group==='wom'&&new URL(url).origin==='https://api.wiseoldman.net'&&env.WOM_API_KEY)headers['x-api-key']=env.WOM_API_KEY;
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(options.timeout||12000),headers});
  if(r.status===429){const ms=retryMs(r.headers.get('Retry-After'));await gate(env,group,ms);await r.body?.cancel();return {limited:error('Upstream service is rate-limiting requests.',429,{upstreamStatus:429,retryAfterMs:ms,source:'upstream'})}}
  return {r};
}
async function definition(env,word){
  const first=await upstream(env,'words','https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(word),{timeout:4500}).catch(()=>({}));
  if(first.limited)return first.limited;
  if(first.r?.ok){const d=await first.r.json().catch(()=>null);const m=d?.[0]?.meanings?.find(x=>x?.definitions?.[0]?.definition);if(m)return json({word,partOfSpeech:m.partOfSpeech||'',definition:m.definitions[0].definition})}
  const second=await upstream(env,'words','https://en.wiktionary.org/api/rest_v1/page/definition/'+encodeURIComponent(word),{timeout:5000}).catch(()=>({}));
  if(second.limited)return second.limited;
  if(second.r?.ok){const d=await second.r.json().catch(()=>null);const rows=(Array.isArray(d?.en)?d.en:[]).map(m=>({partOfSpeech:m.partOfSpeech||'',definition:String(m?.definitions?.[0]?.definition||'').replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').trim()})).filter(m=>m.definition);const m=rows.find(x=>['noun','verb','adjective','adverb','pronoun','preposition','conjunction','interjection'].includes(x.partOfSpeech.toLowerCase()))||rows.find(x=>!['symbol','proper noun','abbreviation','initialism'].includes(x.partOfSpeech.toLowerCase()));if(m)return json({word,...m})}
  if(first.r?.status===404&&second.r?.status===404)return error('No definition found',404);
  return error('Definition lookup unavailable');
}
async function route(request,env,identity){
  const u=new URL(request.url),q=u.searchParams,path=u.pathname;
  if(path==='/api/personal-sync'){
    if(request.method==='POST'&&Number(request.headers.get('Content-Length')||0)>1500000)return error('Sync request too large',413);
    const stub=env.RATE_GATE.get(env.RATE_GATE.idFromName(identity==='legacy'?'personal-sync-v1':'google-user:'+identity));
    return stub.fetch('https://rate-gate.internal/sync',{method:request.method,...(request.method==='POST'?{body:request.body}: {})});
  }
  if(path==='/api/health')return json({ok:true,mode:'device',version:1});
  let group,target,name,source,game,length,word;
  if(path==='/api/player-stats'){
    name=(q.get('name')||'').trim();if(!name||name.length>12||!allowedName.test(name))return error('Invalid RuneScape name',400);
    const view=q.get('view')||'skills';if(!['skills','quests','details','events'].includes(view))return error('Invalid player view',400);
    group='jagex';target=view==='skills'?'https://secure.runescape.com/m=hiscore/index_lite.json?player='+encodeURIComponent(name):view==='details'?'https://secure.runescape.com/m=website-data/playerDetails.ws?'+new URLSearchParams({membership:'true',names:JSON.stringify([name]),callback:'jQuery000000000000000_0000000000',_:'0'}):view==='events'?'https://secure.runescape.com/m=adventurers-log/api/v1/playerEvents/'+encodeURIComponent(name):'https://secure.runescape.com/m=adventurers-log/api/v1/playerData/'+encodeURIComponent(name)+'?includeQuests=true';
  }else if(path==='/api/wom/page'){
    const status=q.get('status'),offset=q.get('offset');
    if(!['approved','pending'].includes(status)||!offset||!/^\d{1,8}$/.test(offset)||Number(offset)%50!==0)return error('Invalid WOM page',400);
    group='wom';target='https://api.wiseoldman.net/v2/names?'+new URLSearchParams({status,limit:'50',offset});
  }else if(path==='/api/hiscore'||path==='/api/forge/profile'){
    name=(q.get('name')||'').trim();if(!name||name.length>12||!allowedName.test(name))return error('Invalid RuneScape name',400);
    if(path==='/api/hiscore'){game=q.get('game')||'osrs';if(!['osrs','rs'].includes(game))return error('Invalid HiScores game',400);group='jagex';target='https://secure.runescape.com/m='+(game==='rs'?'hiscore':'hiscore_oldschool')+'/index_lite.ws?player='+encodeURIComponent(name)}
    else{source=q.get('source');if(!['wom','profile'].includes(source))return error('Invalid player lookup source',400);group=source==='wom'?'wom':'jagex';target=source==='wom'?'https://api.wiseoldman.net/v2/players/'+encodeURIComponent(canonical(name)):'https://secure.runescape.com/m=adventurers-log/api/v1/playerData/'+encodeURIComponent(canonical(name))+'?includeSkills=true'}
  }else if(path==='/api/forge/words'){length=Number(q.get('length'));if(!Number.isInteger(length)||length<1||length>12)return error('Choose a word length from 1 to 12.',400);group='words'}
  else if(path==='/api/definition'){word=(q.get('word')||'').toLowerCase().trim();if(!/^[a-z-]{1,40}$/.test(word))return error('Invalid dictionary word',400);group='words'}
  else if(path==='/api/dictionary'){group='dictionary';target='https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt'}
  else return error('Unknown API route',404);
  let shared,cacheKey,cached;
  if(path==='/api/player-stats'){shared=env.RATE_GATE.get(env.RATE_GATE.idFromName('player-cache-v1'));cacheKey='https://internal/page/'+(q.get('view')||'skills')+'/'+encodeURIComponent(name.toLowerCase());const hit=await shared.fetch(cacheKey);if(hit.ok){cached=await hit.json();if(Date.now()-cached.at<(q.get('refresh')==='1'?15000:300000))return json(cached.data)}}
  if(path==='/api/wom/page'){
    shared=env.RATE_GATE.get(env.RATE_GATE.idFromName('shared-wom-pages-v1'));
    cacheKey='https://internal/page/'+q.get('status')+'/'+q.get('offset');
    const hit=await shared.fetch(cacheKey);if(hit.ok)cached=await hit.json();
    // Offset pages shift as new records arrive. Use a short common refresh window.
    if(cached&&Date.now()-cached.at<3600000)return json(cached.data);
  }
  const reserved=await gate(env,group);if(!reserved.ok)return reserved;
  if(path==='/api/forge/words'){try{return json(await loadOnlineWords(length,env.DATAMUSE_API_KEY))}catch{return error('Online word sources unavailable')}}
  if(path==='/api/definition')return definition(env,word);
  let result;try{result=await upstream(env,group,target,{timeout:group==='wom'?25000:group==='dictionary'?30000:12000,accept:path==='/api/hiscore'||path==='/api/dictionary'?'text/plain,*/*':'application/json'})}catch(e){console.error('Upstream request failed',group,e?.name,e?.message);return error((group==='wom'?'Wise Old Man':'External service')+(e?.name==='TimeoutError'?' request timed out.':' could not be reached from Cloudflare.'),502)}
  const {r,limited}=result;
  if(limited)return limited;
  if(path==='/api/dictionary'){if(!r.ok)return error('Dictionary download unavailable');return new Response(r.body,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})}
  if(path==='/api/hiscore'){
    if(r.status===404)return json({name,found:false,upstreamStatus:404});
    if(r.ok&&/^-?\d+,-?\d+,-?\d+(?:\r?\n|$)/.test(await r.text()))return json({name,found:true,upstreamStatus:200});
    return error('HiScores returned an unexpected response',502,{upstreamStatus:r.status});
  }
  let data;
  if(path==='/api/player-stats'&&q.get('view')==='details'){
    const raw=await r.text();let rows;try{rows=JSON.parse(raw.replace(/^\s*jQuery000000000000000_0000000000\s*\(/,'').replace(/\)\s*;?\s*$/,''))}catch{}
    const item=Array.isArray(rows)?rows.find(x=>canonical(x?.name)===canonical(name)):null;
    if(!r.ok||!item){console.warn('Clan lookup response',r.status,'parsed array',Array.isArray(rows),'matched player',!!item);return error('Clan details unavailable (HTTP '+r.status+').',502)}
    data={name,clan:typeof item.clan==='string'?item.clan:null};
  }else data=await r.json().catch(()=>null);
  if(path==='/api/player-stats'){
    if(r.status===404)return error('Player not found or not ranked in this service.',404);
    if(!r.ok||!data||typeof data.name!=='string')return error('Player data unavailable (HTTP '+r.status+').',502);
    const view=q.get('view')||'skills';
    if(view==='skills'&&!Array.isArray(data.skills)||view==='quests'&&(!data.quests||typeof data.quests!=='object')||view==='events'&&!Array.isArray(data.events))return error('Unexpected player data response',502);
    const payload={...data,fetchedAt:new Date().toISOString()};
    await shared.fetch(cacheKey,{method:'POST',body:JSON.stringify({at:Date.now(),data:payload})});
    return json(payload);
  }
  if(path==='/api/wom/page'){
    if(!r.ok||!Array.isArray(data)||data.length>50)return error('Wise Old Man returned an invalid response (HTTP '+r.status+').',502,{upstreamStatus:r.status});
    if(shared)await shared.fetch(cacheKey,{method:'POST',body:JSON.stringify({at:Date.now(),data})});
    return json(data);
  }
  const isWom=source==='wom',normalized=canonical(isWom?data?.username:data?.name);
  if(r.ok&&normalized&&!data?.error){
    if(normalized!==canonical(name))return error('Player lookup returned a different name',502,{upstreamStatus:r.status});
    if(isWom){
      const updated=Date.parse(data.updatedAt),historical=data.status==='archived'||!Number.isFinite(updated)||Date.now()-updated>30*86400000;
      return json({found:true,historical,observedAt:Number.isFinite(updated)?data.updatedAt:null});
    }
    return json({found:true});
  }
  if(!isWom&&[400,403,404].includes(r.status)&&data?.error==='PLAYER_NOT_MEMBER')return json({found:true});
  const missing=isWom?data?.code==='PLAYER_NOT_FOUND'||/^Player not found\.?$/i.test(data?.message||''):data?.error==='PLAYER_NOT_FOUND';
  if(r.status===404&&missing)return json({found:false});
  return error('Player lookup did not return a valid result',502,{upstreamStatus:r.status});
}
export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin');
  if(origin&&origin!==ORIGIN)return error('Origin not allowed',403);
  const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store'};
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  let response;
  try{
    const path=new URL(request.url).pathname;
    if(path==='/api/auth/config'&&request.method==='GET')response=json({clientId:env.GOOGLE_CLIENT_ID||null});
    else if(path==='/api/auth/google'&&request.method==='POST'){
      if(!env.GOOGLE_CLIENT_ID)response=error('Google sign-in is not configured',503);
      else if(Number(request.headers.get('Content-Length')||0)>12000)response=error('Request too large',413);
      else {
        const raw=await request.text();const credential=raw.length<=12000?JSON.parse(raw).credential:null;
        const sub=await googleIdentity(credential,env);
        if(!sub)response=error('Google identity could not be verified',401);
        else{
          const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
          const expires=Date.now()+30*86400000;
          const stub=env.RATE_GATE.get(env.RATE_GATE.idFromName('google-sessions-v1'));
          await stub.fetch('https://internal/session/'+token,{method:'POST',body:JSON.stringify({sub,expires})});
          response=json({token,sub,expires});
        }
      }
    }
    else if(path==='/api/auth/logout'&&request.method==='POST'){
      const token=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
      if(!/^[a-f0-9]{64}$/.test(token))response=error('Invalid session',401);
      else {const stub=env.RATE_GATE.get(env.RATE_GATE.idFromName('google-sessions-v1'));response=await stub.fetch('https://internal/session/'+token,{method:'DELETE'})}
    }
    else if(request.method!=='GET'&&!(request.method==='POST'&&new URL(request.url).pathname==='/api/personal-sync'))response=error('Method not allowed',405);
    else if(!env.GOOGLE_CLIENT_ID&&(!env.FORGE_API_TOKEN||env.FORGE_API_TOKEN.length<32))response=error('Google sign-in is not configured.',503);
    else {const identity=await authorized(request,env);response=identity?await route(request,env,identity):error('Sign in to continue',401)}
  }catch(e){console.error('Worker request failed',new URL(request.url).pathname,e?.name,e?.message);response=error(e?.name==='TimeoutError'?'Upstream request timed out':'External service unavailable')}
  const headers=new Headers(response.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);
  return new Response(response.body,{status:response.status,headers});
 }
};
