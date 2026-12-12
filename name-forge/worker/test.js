import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import worker,{RateGate} from './worker.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const token='test-token-'.repeat(4),origin='https://aiirik.github.io';
const env={FORGE_API_TOKEN:token,RATE_GATE:{idFromName:x=>x,get:()=>({fetch:async()=>Response.json({ok:true})})}};
const req=(path,auth=token,method='GET',from=origin)=>new Request('https://example.workers.dev'+path,{method,headers:{Origin:from,Authorization:'Bearer '+auth}});
test('authentication, CORS and fixed routes',async()=>{
 assert.equal((await worker.fetch(req('/api/health'),env)).status,200);
 assert.equal((await worker.fetch(req('/api/health','wrong'),env)).status,401);
 assert.equal((await worker.fetch(req('/api/health',token,'GET','https://bad.example'),env)).status,403);
 assert.equal((await worker.fetch(req('/api/health',token,'POST'),env)).status,405);
 assert.equal((await worker.fetch(req('/api/health'),{})).status,503);
 assert.equal((await worker.fetch(req('/api/unknown?url=https://bad.example'),env)).status,404);
 assert.equal((await worker.fetch(req('/api/wom/page?status=approved&offset=3'),env)).status,400);
 assert.equal((await worker.fetch(req('/api/hiscore?name=longerthan12letters'),env)).status,400);
});
test('global WOM gate and cooldown',async()=>{
 const map=new Map(),storage={transaction:fn=>fn({get:k=>map.get(k),put:(k,v)=>map.set(k,v)})},gate=new RateGate({storage});
 const call=wait=>gate.fetch(new Request('https://internal/',{method:'POST',body:JSON.stringify({group:'wom',wait})}));
 assert.equal((await call()).status,200);
 assert.equal((await call()).status,429);
 await call(60000);assert.ok((await (await call()).json()).retryAfterMs>50000);
});
test('mock upstream result semantics',async()=>{
 const old=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{assert.match(url,/^https:\/\/secure\.runescape\.com\/m=hiscore_oldschool\/index_lite\.ws\?player=/);return new Response('1,99,13000000\n')};
  assert.equal((await (await worker.fetch(req('/api/hiscore?name=Example'),env)).json()).found,true);
  globalThis.fetch=async()=>new Response('not found',{status:404});
  assert.equal((await (await worker.fetch(req('/api/hiscore?name=Example'),env)).json()).found,false);
  globalThis.fetch=async()=>new Response('<html>blocked</html>');
  assert.equal((await worker.fetch(req('/api/hiscore?name=Example'),env)).status,502);
  globalThis.fetch=async()=>new Response('slow',{status:429,headers:{'Retry-After':'60'}});
  assert.equal((await worker.fetch(req('/api/hiscore?name=Example'),env)).status,429);
  globalThis.fetch=async()=>Response.json([{oldName:'A',newName:'B',resolvedAt:'2026-12-01'}]);
  assert.equal((await (await worker.fetch(req('/api/wom/page?status=approved&offset=0'),env)).json()).length,1);
 }finally{globalThis.fetch=old}
});
test('device page planning and backup secret exclusion',()=>{
 const context=vm.createContext({});vm.runInContext(fs.readFileSync(new URL('../local-core.js',import.meta.url),'utf8'),context);
 const c=context.ForgeLocalCore,record={id:1,oldName:'A',newName:'B',resolvedAt:'2026-12-01'};
 const known=new Set(),first=c.planPage([record,record],known);assert.equal(first.records.length,1);assert.equal(first.overlap,true);
 assert.equal(c.planPage([{...record,id:2,resolvedAt:'2020-01-01'}],known,Date.parse('2026-01-01')).reachedCutoff,true);
 const value={format:'rs3-name-forge-device',version:1,approved:[record],pending:[],preferences:{'runeNameForge.workerConnection.v1':'secret','runeNameForge.watched.v1':'[]'}};
 const b=c.validateBackup(value);assert.equal(b.preferences['runeNameForge.workerConnection.v1'],undefined);assert.equal(b.preferences['runeNameForge.watched.v1'],'[]');
 assert.throws(()=>c.validateBackup({...value,approved:[{}]}));
});
