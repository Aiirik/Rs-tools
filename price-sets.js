/* Price Tracker equipment sets: preset catalogue, persistence helpers and UI. */
(() => {
 const MAX_SETS=40,MAX_ITEMS=40;
 const item=(id,name)=>({id,name});
 const necroArmour=[item(55488,'Crown of the First Necromancer'),item(55490,'Robe top of the First Necromancer'),item(55492,'Robe bottom of the First Necromancer'),item(55494,'Hand wrap of the First Necromancer'),item(55496,'Foot wraps of the First Necromancer')];
 const necroWeapons=[item(55480,'Omni guard'),item(55482,'Soulbound lantern')];
 // IDs are the tradeable base variants listed by the RuneScape Wiki.
 // Presets without verified IDs are resolved by exact name using the existing GE catalogue.
 const presets=[
  {id:'necro95-full',name:'T95 Necromancy – full set',tags:'tier 95 necro rasial first necromancer armour weapons',items:[...necroArmour,...necroWeapons]},
  {id:'necro95-armour',name:'T95 Necromancy – armour only',tags:'tier 95 necro rasial first necromancer robes',items:necroArmour},
  {id:'necro95-weapons',name:'T95 Necromancy – weapons',tags:'necro tier 95 rasial omni guard soulbound lantern',items:necroWeapons},
  {id:'magic95-weapons',name:'T95 Magic – wand & orb',tags:'tier 95 mage sanctum roar awakening ode deceit',items:[item(57162,'Roar of Awakening'),item(57158,'Ode to Deceit')]},
  {id:'cryptbloom',name:'Cryptbloom armour',tags:'t90 tier 90 magic mage tank',items:[item(52260,'Cryptbloom helm'),item(52272,'Cryptbloom top'),item(52278,'Cryptbloom bottoms'),item(52264,'Cryptbloom gloves'),item(52268,'Cryptbloom boots')]},
  {id:'elite-tectonic',name:'Elite tectonic armour',tags:'t92 tier 92 magic mage power',items:[item(43166,'Elite tectonic mask'),item(43169,'Elite tectonic robe top'),item(43172,'Elite tectonic robe bottom')]},
  {id:'vestments',name:'Vestments of havoc',tags:'t95 tier 95 melee power zamorak',items:[item(53375,'Vestments of havoc hood'),item(53378,'Vestments of havoc robe top'),item(53381,'Vestments of havoc robe bottom'),item(53384,'Vestments of havoc boots')]},
  {id:'trimmed-masterwork',name:'Trimmed masterwork melee armour',tags:'t92 tier 92 trimmed masterwork melee',items:[item(46038,'Trimmed masterwork melee helm'),item(46053,'Trimmed masterwork melee platebody'),item(46058,'Trimmed masterwork melee platelegs'),item(46043,'Trimmed masterwork melee gloves'),item(46048,'Trimmed masterwork melee boots')]},
  {id:'masterwork-magic',name:'Masterwork magic armour',tags:'mage masterwork power',items:[item(59104,'Masterwork magic hat'),item(59114,'Masterwork magic robe top'),item(59108,'Masterwork magic robe bottom'),item(59100,'Masterwork magic gloves'),item(59096,'Masterwork magic boots')]},
  {id:'elite-sirenic',name:'Elite sirenic armour',tags:'t92 tier 92 range ranged power',items:['Elite sirenic mask','Elite sirenic hauberk','Elite sirenic chaps'].map(name=>item(null,name))},
  {id:'elite-dracolich',name:'Elite Dracolich armour',tags:'t92 tier 92 range ranged power vorkath',items:['Elite Dracolich coif','Elite Dracolich hauberk','Elite Dracolich chaps','Elite Dracolich vambraces','Elite Dracolich boots'].map(name=>item(null,name))}
 ];
 // Only complete sets of tradeable base items are offered from the GE mapping.
 const styles=['All styles','Magic','Ranged','Melee','Necromancy','Hybrid'];
 const armour=(id,name,style,tier,names,extra='')=>({id,name,style,tier,tags:style+' t'+tier+' tier '+tier+' '+extra,items:names.map(name=>item(null,name))});
 const pref=(prefix,parts)=>parts.split('|').map(part=>prefix+' '+part);
 const magic='Magic',range='Ranged',melee='Melee',necro='Necromancy',hybrid='Hybrid';
 for(const p of presets){p.style=p.id.startsWith('necro')?necro:/magic|cryptbloom|tectonic/.test(p.id)?magic:/sirenic|dracolich/.test(p.id)?range:melee;p.tier=Number(p.tags.match(/tier (\d+)/)?.[1]||100);p.tags+=' '+p.style+' t'+p.tier+' tier '+p.tier}
 const add=(id,name,style,tier,names,extra)=>presets.push(armour(id,name,style,tier,names,extra));
 const robes='hat|robe top|robe bottom|gloves|boots',necroParts='hood|robe top|robe bottom|gloves|boots',plate='helm|platebody|platelegs|gloves|boots',hide='body|chaps|vambraces';
 // Search by name, constituent item, tier or combat style. Unavailable/renamed
 // pieces are not silently omitted; an incomplete configuration is not offered.
 for(const [id,name,tier,parts] of [
  ['batwing','Batwing',30,'hood|torso|legs|gloves|boots'],
  ['mystic','Mystic',50,robes],['splitbark','Splitbark',40,'helm|body|legs|gauntlets|boots'],
  ['skeletal','Skeletal',50,'helm|top|bottom|gloves|boots'],
  ['grifolic','Grifolic',60,'visor|poncho|leggings|gloves|boots'],
  ['ganodermic','Ganodermic',75,'visor|poncho|leggings'],
  ['virtus','Virtus',80,'mask|robe top|robe legs|gloves|boots'],
  ['tectonic','Tectonic',90,'mask|robe top|robe bottom'],
 ]) add(id,name+' armour',magic,tier,pref(name,parts),'mage');
 add('tumeken-resplendence','Tumeken’s resplendence armour',magic,95,['Mask','Robe top','Robe bottom','Gloves','Boots'].map(n=>n+" of Tumeken's resplendence"),'mage sanctum');
 add('subjugation','Robes of Subjugation',magic,70,['Hood of subjugation','Garb of subjugation','Gown of subjugation','Gloves of subjugation','Boots of subjugation'],'mage zamorak');
 add('ahrim','Ahrim the Blighted – armour & staff',magic,70,["Ahrim's hood","Ahrim's robetop","Ahrim's robeskirt","Ahrim's staff"],'barrows mage');
 for(const [id,name,tier,names] of [
  ['cywir','Cywir wand & orb',85,['Wand of the Cywir elders','Orb of the Cywir elders']],
  ['seismic','Seismic wand & singularity',90,['Seismic wand','Seismic singularity']],
  ['praesul','Praesul wand & imperium core',92,['Wand of the praesul','Imperium core']],
  ['virtus-weapons','Virtus wand & book',80,['Virtus wand','Virtus book']],
 ]) add(id,name,magic,tier,names,'mage weapons dual wield');
 for(const [id,name,tier,parts] of [
  ['green-dhide',"Green dragonhide",40,hide],['blue-dhide',"Blue dragonhide",50,hide],['red-dhide',"Red dragonhide",60,hide],['black-dhide',"Black dragonhide",70,hide],['royal-dhide',"Royal dragonhide",80,hide],
  ['spined','Spined',50,'helm|body|chaps|gloves|boots'],
  ['armadyl','Armadyl',70,'helmet|chestplate|chainskirt|gloves|boots'],
  ['pernix','Pernix',80,'cowl|body|chaps|gloves|boots'],
  ['sirenic','Sirenic',90,'mask|hauberk|chaps'],
  ['masterwork-ranged','Masterwork ranged',100,'cowl|body|chaps|vambraces|boots'],
  ['dracolich','Dracolich',90,'coif|hauberk|chaps|vambraces|boots'],
  ['undead-dhide','Undead dragonhide',85,'coif|body|chaps|vambraces|boots'],
 ]) add(id,name+' armour',range,tier,pref(name,parts),'range archer');
 add('karil','Karil the Tainted – armour & crossbow',range,70,["Karil's coif","Karil's leathertop","Karil's leatherskirt","Karil's crossbow"],'barrows range');
 for(const [id,name,tier,items] of [
  ['ascension','Ascension crossbows',90,['Ascension crossbow','Off-hand ascension crossbow']],
  ['blightbound','Blightbound crossbows',92,['Blightbound crossbow','Off-hand blightbound crossbow']],
  ['shadow-glaives','Shadow glaives',85,['Shadow glaive','Off-hand shadow glaive']],
  ['chaotic-crossbows','Chaotic crossbows',80,['Chaotic crossbow','Off-hand chaotic crossbow']],
 ]) add(id,name,range,tier,items,'range weapon dual wield');
 for(const [id,name,tier,parts] of [
  ['bandos','Bandos',70,'helmet|chestplate|tassets|gloves|boots'],
  ['torva','Torva',80,'full helm|platebody|platelegs|gloves|boots'],
  ['malevolent','Malevolent',90,'helm|cuirass|greaves'],
  ['masterwork','Masterwork melee',90,plate],
  ['dragon','Dragon',60,'full helm|platebody|platelegs|boots|gauntlets'],
  ['obsidian','Obsidian',60,'helm|platebody|platelegs|gloves|boots'],
  ['granite','Granite',55,'helm|body|legs|gloves|boots'],
  ['rock-shell','Rock-shell',50,'helm|plate|legs|gloves|boots'],
 ]) add(id,name+' armour',melee,tier,pref(name,parts),'warrior');
 for(const [name,tier] of [['Bronze',1],['Iron',10],['Steel',20],['Mithril',30],['Adamant',40],['Rune',50],['Orikalkum',60],['Necronium',70],['Bane',80],['Elder rune',90]]){
  const id=name.toLowerCase().replace(' ','-');
  add(id+'-armour',name+' armour',melee,tier,pref(name,'full helm|platebody|platelegs|gauntlets|armoured boots'),'smithing');
 }
 for(const [id,name,parts] of [['dharok','Dharok','helm|platebody|platelegs|greataxe'],['guthan','Guthan','helm|platebody|chainskirt|warspear'],['torag','Torag','helm|platebody|platelegs|hammers'],['verac','Verac','helm|brassard|plateskirt|flail']])add(id,name+' – armour & weapon',melee,70,parts.split('|').map(x=>name+"'s "+x),'barrows');
 for(const [id,name,tier,items] of [
  ['drygore-rapiers','Drygore rapiers',90,['Drygore rapier','Off-hand drygore rapier']],
  ['drygore-longswords','Drygore longswords',90,['Drygore longsword','Off-hand drygore longsword']],
  ['drygore-maces','Drygore maces',90,['Drygore mace','Off-hand drygore mace']],
  ['khopesh','Khopeshes',92,['Khopesh of Tumeken','Khopesh of Elidinis']],
  ['ezk','Leng swords',95,['Dark Shard of Leng','Dark Sliver of Leng']],
  ['dragon-claws','Dragon claws',60,['Dragon claw','Off-hand dragon claw']],
 ]) add(id,name,melee,tier,items,'weapons dual wield');
 for(const [god,style] of [['Seren',magic],['Zamorak',range],['Zaros',melee],['Sliske',hybrid]]){
  add('anima-'+god.toLowerCase(),'Anima core of '+god,style,80,['helm','body','legs'].map(x=>'Anima core '+x+' of '+god),'gwd2');
  add('refined-anima-'+god.toLowerCase(),'Refined anima core of '+god,style,85,['helm','body','legs'].map(x=>'Refined anima core '+x+' of '+god),'gwd2');
 }
 add('gemstone','Gemstone armour',hybrid,80,pref('Gemstone','helm|hauberk|greaves|gauntlets|boots'),'all styles');
 for(const t of [20,30,40,50,60,70,80,90]){
  const deaths=prefix=>pref(prefix,necroParts).map(n=>n+' (tier '+t+')');
  add('deathwarden-'+t,'T'+t+' Deathwarden robes',necro,t,deaths('Deathwarden'),'necro tank');
  if(t>=70)add('deathdealer-'+t,'T'+t+' Deathdealer robes',necro,t,deaths('Deathdealer'),'necro power');
  add('death-skull-'+t,'T'+t+' Death guard & skull lantern',necro,t,['Death guard','Skull lantern'].map(n=>n+' (tier '+t+')'),'necro weapons');
 }
 // Armour classifications are explicit catalogue metadata, not guesses from tier or defence bonuses.
 // RuneScape Wiki: Armour, Armour/Magic_armour, Armour/Ranged_armour, Armour/Melee_armour,
 // Armour/Necromancy_armour and individual equipment pages.
 const powerPresets=new Set(['necro95-full','necro95-armour','elite-tectonic','vestments','trimmed-masterwork','masterwork-magic','elite-sirenic','elite-dracolich','skeletal','virtus','tectonic','tumeken-resplendence','subjugation','spined','armadyl','pernix','sirenic','masterwork-ranged','dracolich','bandos','torva','malevolent','masterwork','dragon','rock-shell','anima-seren','anima-zamorak','anima-zaros','refined-anima-seren','refined-anima-zamorak','refined-anima-zaros']);
 const tankPresets=new Set(['cryptbloom','batwing','mystic','splitbark','grifolic','ganodermic','ahrim','karil','dharok','guthan','torag','verac','green-dhide','blue-dhide','red-dhide','black-dhide','royal-dhide','undead-dhide','granite','bronze-armour','iron-armour','steel-armour','mithril-armour','adamant-armour','rune-armour','orikalkum-armour','necronium-armour','bane-armour','elder-rune-armour']);
 const hybridPresets=new Set(['obsidian','anima-sliske','refined-anima-sliske','gemstone']);
 function presetArmourClass(p){
  if(p.type==='Weapons')return null;
  if(powerPresets.has(p.id)||p.id.startsWith('deathdealer-'))return 'Power';
  if(tankPresets.has(p.id)||p.id.startsWith('deathwarden-'))return 'Tank';
  if(hybridPresets.has(p.id))return 'Hybrid';
  return null;
 }
 const types=['All types','Gear','Weapons','Full sets'];
 const mixedIds=new Set(['necro95-full','ahrim','karil','dharok','guthan','torag','verac']);
 for(const p of presets){
  p.type=mixedIds.has(p.id)?'Full sets':p.id.endsWith('-weapons')||/\bweapons?\b/i.test(p.tags)?'Weapons':'Gear';
  p.armourClass=presetArmourClass(p);if(p.armourClass)p.tags+=' '+p.armourClass.toLowerCase()+' armour';
 }
 // Keep the original full Barrows sets and also offer gear-only versions.
 for(const p of presets.filter(p=>mixedIds.has(p.id)&&p.id!=='necro95-full')){
  presets.push({...p,id:p.id+'-gear',name:p.name.replace(/ – armour & .+$/,' – armour only'),type:'Gear',items:p.items.slice(0,-1)});
 }
 const normalize=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 // Recognise the catalogue's actual equipment roles for both new and saved sets.
 const kinds=['armour','weapons','other'],roleById=new Map(),roleByName=new Map(),armourClassById=new Map(),armourClassByName=new Map();
 for(const p of presets){
  p.items.forEach((i,index)=>{
   const kind=p.type==='Weapons'?'weapons':p.type==='Full sets'?(p.id==='necro95-full'?(necroWeapons.some(w=>w.id===i.id)?'weapons':'armour'):(index===p.items.length-1?'weapons':'armour')):'armour';
   if(i.id)roleById.set(i.id,kind);
   roleByName.set(normalize(i.name),kind);
   if(kind==='armour'&&p.armourClass){if(i.id)armourClassById.set(i.id,p.armourClass);armourClassByName.set(normalize(i.name),p.armourClass)}
  });
 }
 function itemKind(i){
  if(kinds.includes(i.kind))return i.kind;
  const name=normalize(i.name);
  const known=roleById.get(i.id)||roleByName.get(name);
  if(known)return known;
  if(/\b(wand|staff|stave|orb|crossbow|bow|shortbow|longbow|sword|longsword|rapier|dagger|maul|greataxe|warspear|halberd|scimitar|mace|claw|glaive|flail|katana|khopesh|hammers|singularity)\b/.test(name))return 'weapons';
  if(/\b(helm|helmet|hat|hood|cowl|coif|mask|crown|robe|robetop|robeskirt|platebody|platelegs|plateskirt|chestplate|hauberk|chaps|gloves|gauntlets|boots|vambraces|greaves|tassets|brassard|chainskirt|visor|poncho|leggings|hand wraps?|foot wraps?)\b/.test(name))return 'armour';
  return 'other';
 }
 function setArmourClass(set){
  const armour=set.items.filter(i=>itemKind(i)==='armour');
  const classes=armour.map(i=>armourClassById.get(i.id)||armourClassByName.get(normalize(i.name)));
  return classes.length&&classes.every(c=>c&&c===classes[0])?classes[0]:null;
 }
 function setParts(set){
  const armour=[],weapons=[];
  for(const i of set.items){const k=itemKind(i);if(k==='armour')armour.push(i);else if(k==='weapons')weapons.push(i)}
  return {all:set.items,armour,weapons,mixed:!!(armour.length&&weapons.length)};
 }
 function scopedSet(set,requested,parts=setParts(set)){
  const scope=parts.mixed&&['armour','weapons'].includes(requested)?requested:'all';
  return {...set,scope,items:parts[scope]};
 }
 const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 function cleanSet(set){
  if(!set||typeof set.id!=='string'||!set.id||set.id.length>100||typeof set.name!=='string'||!set.name.trim()||set.name.length>80||!Array.isArray(set.items)||!set.items.length||set.items.length>MAX_ITEMS)return null;
  const seen=new Set(),items=[];
  for(const i of set.items){
   if(!i||!Number.isSafeInteger(i.id)||i.id<=0||typeof i.name!=='string'||!i.name.trim()||i.name.length>200||seen.has(i.id))return null;
   seen.add(i.id);items.push({id:i.id,name:i.name,price:positive(i.price)?i.price:0,lastUpdated:positive(i.lastUpdated)?i.lastUpdated:0,...(kinds.includes(i.kind)?{kind:i.kind}:{})});
  }
  return {id:set.id,name:set.name.trim(),items};
 }
 function sanitizeSets(value){
  if(!Array.isArray(value))return [];
  const seen=new Set(),out=[];
  for(const raw of value){const s=cleanSet(raw);if(s&&!seen.has(s.id)){seen.add(s.id);out.push(s)}if(out.length>=MAX_SETS)break}
  return out;
 }
 function validSets(value){return Array.isArray(value)&&value.length<=MAX_SETS&&sanitizeSets(value).length===value.length}
 function allItems(state){return [...(Array.isArray(state.trackedItems)?state.trackedItems:[]),...sanitizeSets(state.trackedSets).flatMap(s=>s.items)]}
 function mergeSet(raw,state){
  const clean=cleanSet(raw);if(!clean)throw Error('Enter a set name and choose at least one valid item.');
  const sets=sanitizeSets(state.trackedSets),existing=sets.findIndex(s=>s.id===clean.id);
  if(existing<0&&sets.length>=MAX_SETS)throw Error('Maximum of '+MAX_SETS+' tracked sets reached.');
  const known=new Map();
  for(const i of allItems(state)){if(positive(i.price)&&(!known.has(i.id)||(i.lastUpdated||0)>=(known.get(i.id).lastUpdated||0)))known.set(i.id,i)}
  clean.items=clean.items.map(i=>{const old=known.get(i.id);return old&&(!positive(i.price)||(old.lastUpdated||0)>=(i.lastUpdated||0))?{...i,price:old.price,lastUpdated:old.lastUpdated||0}:i});
  if(existing<0)return [...sets,clean];
  return sets.map((s,index)=>index===existing?clean:s);
 }
 function totals(items,quotes={}){
  const metrics={guide:{sum:0,count:0},buy:{sum:0,count:0},sell:{sum:0,count:0}};
  for(const i of items){for(const [key,val] of [['guide',i.price],['buy',quotes[i.id]?.high],['sell',quotes[i.id]?.low]])if(positive(val)){metrics[key].sum+=val;metrics[key].count++}}
  return metrics;
 }
 // Read-only price preview cache, independent of persisted tracked items.
 // Deduplicate requests across filters and limit concurrency to the same batch size as the tracker.
 function createPreviewPriceLoader(fetchPrices,now=()=>Date.now()){
  const cache=new Map(),pending=new Map(),queue=[];
  let active=0;
  const snapshot=ids=>Object.fromEntries(ids.filter(id=>cache.has(id)).map(id=>[id,cache.get(id)]));
  const pump=()=>{
   while(active<3&&queue.length){
    const job=queue.shift();active++;
    Promise.resolve().then(()=>fetchPrices(job.ids)).catch(()=>({})).then(result=>{
     const attempted=now();
     for(const id of job.ids){
      const price=Number(result?.[id]?.price),old=cache.get(id);
      cache.set(id,positive(price)?{price,checked:attempted,attempted,failed:false}:{price:old?.price||0,checked:old?.checked||0,attempted,failed:true});
      pending.delete(id);
     }
    }).finally(()=>{active--;job.resolve();pump()});
   }
  };
  function load(ids,update=()=>{},force=false){
   ids=[...new Set(ids)];
   const due=ids.filter(id=>{
    const old=cache.get(id);
    return !pending.has(id)&&(force||!old||now()-old.attempted>=(old.failed?30000:300000));
   });
   for(let i=0;i<due.length;i+=40){
    const batch=due.slice(i,i+40);
    const task=new Promise(resolve=>queue.push({ids:batch,resolve}));
    for(const id of batch)pending.set(id,task);
   }
   const tasks=[...new Set(ids.map(id=>pending.get(id)).filter(Boolean))];
   update(snapshot(ids));
   for(const task of tasks)task.then(()=>update(snapshot(ids)));
   pump();
   return Promise.all(tasks).then(()=>snapshot(ids));
  }
  return {snapshot,load};
 }
 function previewEstimate(set,records={},known=new Map(),quotes={}){
  let checking=false,cached=false,failed=false;
  const items=set.items.map(i=>{
   const entry=records[i.id],old=known.get(i.id),fallback=positive(old?.price)?old:i;
   checking||=!entry;failed||=!!entry?.failed;
   const useEntry=positive(entry?.price)&&(!positive(fallback.price)||(entry.checked||0)>=(fallback.lastUpdated||0));
   const price=useEntry?entry.price:positive(fallback.price)?fallback.price:0;
   const lastUpdated=useEntry?entry.checked||0:fallback.lastUpdated||0;
   cached||=positive(price)&&(!entry||entry.failed||!useEntry);
   return {...i,price,lastUpdated};
  });
  const result={...set,items};
  return {set:result,...totals(items,quotes),checking,cached,failed};
 }
 function catalogueIndex(catalog){const index=new Map();for(const i of catalog||[]){const key=normalize(i.name);if(!index.has(key))index.set(key,i);else if(index.get(key)?.id!==i.id)index.set(key,null)}return index}
 function resolveFromIndex(p,index){
  const items=p.items.map(i=>{const match=index.get(normalize(i.name));const found=match||i;if(!found.id)throw Error('Could not match '+i.name+' in the GE catalogue.');return {id:found.id,name:found.name,price:positive(found.price)?found.price:0,lastUpdated:0}});
  const result=cleanSet({id:'preset:'+p.id,name:p.name,items});if(!result)throw Error('Invalid preset');return result;
 }
 async function resolvePreset(p,getCatalog){return resolveFromIndex(p,catalogueIndex(p.items.some(i=>!i.id)?await getCatalog():[]))}
 function availablePresets(catalog){const index=catalogueIndex(catalog);return presets.flatMap(p=>{try{return [{...p,set:resolveFromIndex(p,index)}]}catch{return []}}).sort((a,b)=>b.tier-a.tier||a.name.localeCompare(b.name))}
 function searchPresets(catalogue,query,style,type='All types'){const tokens=normalize(query).split(' ').filter(Boolean);return catalogue.filter(p=>(style==='All styles'||p.style===style)&&(type==='All types'||p.type===type)&&tokens.every(t=>normalize(p.name+' '+p.tags+' '+p.type+' '+p.set.items.map(i=>i.name).join(' ')).includes(t)))}
 const DAY=86400000;
 // Daily guide totals are computed only for dates with all member prices.
 function combineGuide(histories){
  if(!histories.length)return [];
  const maps=histories.map(rows=>{const m=new Map();for(const p of [...(rows||[])].sort((a,b)=>a.timestamp-b.timestamp)){if(Number.isFinite(p.timestamp)&&positive(p.price))m.set(Math.floor(p.timestamp/DAY)*DAY,p.price)}return m});
  return [...maps[0].keys()].filter(t=>maps.every(m=>m.has(t))).sort((a,b)=>a-b).map(timestamp=>({timestamp,price:maps.reduce((n,m)=>n+m.get(timestamp),0)}));
 }
 // Compact set trends deliberately use the same complete-day data as full charts.
 function setTrend(set,hist={}){
  const records=set.items.map(i=>hist[i.id]);
  if(records.some(r=>!r?.points?.length)){
   return {points:[],change:null,status:records.some(r=>!r?.points?.length&&r?.error)?'unavailable':'loading',stale:false};
  }
  const combined=combineGuide(records.map(r=>r.points));
  const last=combined.at(-1),points=last?combined.filter(p=>p.timestamp>=last.timestamp-30*DAY):[];
  const previous=last?[...combined].reverse().find(p=>p.timestamp<=last.timestamp-7*DAY):null;
  return {points,change:previous&&last.timestamp-previous.timestamp<=9*DAY?(last.price/previous.price-1)*100:null,status:points.length>1?'ready':'empty',stale:records.some(r=>!!r.error)||!!last&&Date.now()-last.timestamp>3*DAY};
 }
 // Use same-period member averages, not simulated set transactions. Missing
 // members on either side mean no observation for that side. No invented volume.
 function combineTrades(series){
  if(!series.length)return {rows:[],timestep:null};
  const positiveSteps=series.map(s=>s.timestep).filter(positive);
  const timestep=positiveSteps[0]||null;
  if(positiveSteps.some(s=>s!==timestep))return {rows:[],timestep:null};
  const maps=series.map(s=>new Map((s.rows||[]).filter(p=>Number.isFinite(p.timestamp)).map(p=>[p.timestamp,p])));
  const times=[...new Set(maps.flatMap(m=>[...m.keys()]))].sort((a,b)=>a-b);
  const rows=times.map(timestamp=>{const side=key=>maps.every(m=>positive(m.get(timestamp)?.[key]))?maps.reduce((n,m)=>n+m.get(timestamp)[key],0):null;return {timestamp,high:side('high'),low:side('low'),highVolume:null,lowVolume:null}});
  return {rows,timestep};
 }
 async function loadMembers(items,fetcher){const out=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(3,items.length)},async()=>{while(next<items.length){const j=next++;try{out[j]={value:await fetcher(items[j].id)}}catch(error){out[j]={error}}}}));return out}
 // Pack the sprites into flexible strips rather than assigning every piece an identical tile.
 // Select the arrangement giving the largest smallest sprite, then use spare room on shorter strips.
 function artworkLayout(count,width=76,height=52,gap=1){
  if(!count)return {direction:'row',groups:[]};
  let best=null;
  for(const direction of ['row','column']){
   const primary=direction==='row'?width:height,cross=direction==='row'?height:width;
   for(let strips=1;strips<=count;strips++){
    const counts=Array.from({length:strips},(_,i)=>Math.floor(count/strips)+(i<count%strips?1:0));
    const limits=counts.map(n=>(cross-(n-1)*gap)/n),room=primary-(strips-1)*gap;
    const unit=Math.floor(Math.min(room/strips,...limits));
    if(unit<1)continue;
    const sizes=counts.map(()=>unit);
    let spare=room-unit*strips;
    for(const i of sizes.map((_,i)=>i).sort((a,b)=>limits[b]-limits[a])){
     const extra=Math.max(0,Math.floor(Math.min(spare,limits[i]-sizes[i])));
     sizes[i]+=extra;spare-=extra;
    }
    const area=counts.reduce((sum,n,i)=>sum+n*sizes[i]**2,0);
    if(!best||unit>best.unit||unit===best.unit&&area>best.area)best={direction,unit,area,groups:counts.map((n,i)=>({count:n,size:sizes[i]}))};
   }
  }
  return best||{direction:'row',groups:[{count,size:1}]};
 }
 function createComponent({React,jsx:runtime,exact,fmt,age,WikiIcon,ItemSummary,find,getCatalog,getPrices,WatchDetail,getGuide,getSeries,GuideChart,GuideStats,trendData,TradeChart,SeasonControls,ControlsHead,TrackedHead,WatchToolbar,RemoveButton,Grip,usePrefs,useReorder,change}){
  const {useState,useEffect,useRef}=React,{jsx:h,jsxs:hs}=runtime;
  const button=(label,onClick,props={})=>{const {key,...rest}=props;return h('button',{type:'button',onClick,...rest,children:label},key)};
  const money=n=>positive(n)?exact(n):'—';
  const armourBadge=kind=>kind?h('span',{className:'q29-armour-class','data-armour-class':kind.toLowerCase(),title:kind+' armour',children:kind},'armour-class'):null;
  const previewLoader=createPreviewPriceLoader(getPrices||(()=>Promise.resolve({})));
  function Total({label,metric,count,kind,mini=false}){
   const missing=metric.count!==count;
   return hs('span',{className:'q29-set-total q29-'+kind,children:[
    h('span',{children:mini?label.replace(/ total$/,''):label}),
    h('strong',{className:kind==='buy'?'q9-high':kind==='sell'?'q9-low':undefined,title:metric.count?exact(metric.sum):'No quote available',children:metric.count?fmt(metric.sum)+' GP':'—'}),
    (!mini||missing)&&h('small',{className:missing?undefined:kind==='buy'?'q9-high':kind==='sell'?'q9-low':undefined,children:missing?(metric.count?metric.count+'/'+count+' priced · partial':'No prices'):exact(metric.sum)})
   ]});
  }
  const sprite=i=>h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,width:28,height:28,alt:i.name,loading:'lazy',onError:e=>{e.currentTarget.style.visibility='hidden'}},i.id);
  const guidePeriods=[[7,'7D'],[30,'1M'],[90,'3M'],[180,'6M'],[365,'1Y'],[730,'2Y'],[1825,'5Y'],[0,'All']];
  const tradePeriods=[['6h','6H'],['24h','24H'],['7d','7D'],['30d','1M'],['6m','6M'],['1y','1Y']];
  function BasketStats({rows}){
   return h('div',{className:'q29-basket-stats',children:['high','low'].map((key,index)=>{
    const data=trendData(rows.filter(p=>positive(p[key])).map(p=>({timestamp:p.timestamp,price:p[key]})),0);
    return hs('section',{children:[h('h4',{className:index?'q9-low':'q9-high',children:index?'Combined instant sell':'Combined instant buy'}),data?h(GuideStats,{data}):h('p',{className:'q29-set-status',children:'No complete price observations for this side.'})]},key);
   })});
  }
  function BasketDateTable({rows,month,day,timestep}){
   if(!month||!rows.length)return null;
   const results=[],first=rows[0].timestamp,last=rows[rows.length-1].timestamp;
   for(let y=new Date(first).getUTCFullYear();y<=new Date(last).getUTCFullYear();y++){
    const from=Date.UTC(y,month-1,day||1),to=day?from+DAY:Date.UTC(y,month,1);
    if(from>last||to<=first||day&&new Date(from).getUTCMonth()!==month-1)continue;
    const inPeriod=rows.filter(p=>p.timestamp>=from&&p.timestamp<to&&(!timestep||p.timestamp+timestep*1000<=to));
    const avg=key=>{const values=inPeriod.map(p=>p[key]).filter(positive);return values.length?values.reduce((a,b)=>a+b,0)/values.length:null};
    results.push({year:y,high:avg('high'),low:avg('low')});
   }
   return hs('div',{className:'q16-date-table',children:[h('h4',{children:'Recurring date comparison · complete set estimates'}),results.length?h('div',{className:'q4-scroll',children:hs('table',{className:'q4-table q16-table',children:[h('thead',{children:h('tr',{children:['Year','Avg buy total','Avg sell total'].map((k,i)=>h('th',{scope:'col',className:i===1?'q9-high':i===2?'q9-low':undefined,children:k},k))})}),h('tbody',{children:results.map(r=>hs('tr',{children:[h('td',{children:r.year}),h('td',{className:'q9-high',children:money(r.high)}),h('td',{className:'q9-low',children:money(r.low)})]},r.year))})]})}):h('p',{className:'q29-set-status',children:'No matching dates in this timeframe.'})]});
  }
  function SetHistory({set,refreshVersion=0}){
   const [mode,setMode]=useState('guide'),[period,setPeriod]=useState(90),[range,setRange]=useState('30d'),[month,setMonth]=useState(0),[day,setDay]=useState(0),[retry,setRetry]=useState(0),[record,setRecord]=useState(null);
   const ids=set.items.map(i=>i.id).join(','),key=mode+':'+(mode==='trades'?range:'all')+':'+ids+':'+retry+':'+refreshVersion;
   useEffect(()=>{let active=true;setRecord(null);const fetcher=mode==='guide'?id=>getGuide(id,retry>0||refreshVersion>0):id=>getSeries(id,range,retry>0||refreshVersion>0);loadMembers(set.items,fetcher).then(results=>{if(!active)return;const failed=set.items.filter((_,i)=>results[i].error).map(i=>i.name);if(failed.length){setRecord({key,failed});return}const values=results.map(r=>r.value);const result=mode==='guide'?{points:combineGuide(values.map(v=>v.points))}:combineTrades(values);setRecord({key,...result,failed:[]})});return()=>{active=false}},[key]);
   const current=record?.key===key?record:null,data=mode==='guide'&&current?.points?trendData(current.points,period):null,rows=current?.rows||[],available=rows.some(p=>p.high!==null||p.low!==null);
   const onMonth=m=>{setMonth(m);setDay(d=>m?Math.min(d,new Date(Date.UTC(2024,m,0)).getUTCDate()):0);if(m&&mode==='trades')setRange('1y')};
   const onMode=m=>{setMode(m);if(m==='trades'&&month)setRange('1y')};
   return hs('section',{className:'q29-history q11-history-panel',children:[
    h('h4',{children:set.scope==='armour'?'Armour price history & analysis':set.scope==='weapons'?'Weapons price history & analysis':'Full set price history & analysis'}),
    h('div',{className:'q9-mode',role:'group','aria-label':'Set price data source',children:[['trades','Reported trades'],['guide','GE guide history']].map(([v,label])=>button(label,()=>onMode(v),{'aria-pressed':mode===v,key:v}))}),
    hs('div',{className:'q5-periods',children:[h('div',{className:'q5-period-group',role:'group','aria-label':'Set price history period',children:(mode==='guide'?guidePeriods:tradePeriods).map(([v,label])=>button(label,()=>mode==='guide'?setPeriod(v):setRange(v),{'aria-pressed':(mode==='guide'?period:range)===v,key:v}))}),button(current?'Refresh history':'Loading…',()=>setRetry(n=>n+1),{disabled:!current})]}),
    h(SeasonControls,{month,day,onMonth,onDay:d=>{setDay(d);if(month&&mode==='trades')setRange('1y')}}),
    h('p',{className:'q29-set-note',children:mode==='guide'?'Total of all constituent GE guide prices on the same UTC date. Dates with missing members are excluded.':'Estimated total of all members’ reported buy or sell averages in the same time bucket. Missing member prices leave gaps. There is no actual set-wide trade volume.'}),
    !current?h('p',{className:'q5-empty',role:'status',children:'Loading history for '+set.items.length+' items…'}):current.failed.length?hs('div',{className:'q5-empty',role:'status',children:[h('p',{children:'History could not be loaded for: '+current.failed.join(', ')}),button('Retry',()=>setRetry(n=>n+1))]}):mode==='guide'?data?hs('div',{children:[h(GuideStats,{data}),h(GuideChart,{data,seasonMonth:month,seasonDay:day,basket:true,key:'guide:'+period+':'+ids})]}):h('p',{className:'q5-empty',children:'No dates with guide prices for every member of this set.'}):available?hs('div',{children:[h(BasketStats,{rows}),h(TradeChart,{rows,timestep:current.timestep,basket:true,seasonMonth:month,seasonDay:day,key:'trades:'+range+':'+ids}),h(BasketDateTable,{rows,month,day,timestep:current.timestep})]}):h('p',{className:'q5-empty',children:'No complete reported-price buckets for this timeframe. Try a longer timeframe or GE guide history.'})
   ]});
  }
  function PreviewTradePrices({metrics,count,quoteReady,quoteError,short=false}){
   return h('span',{className:'q29-preview-trades',children:['buy','sell'].map(kind=>{
    const metric=metrics[kind],label=kind==='buy'?'Instant buy':'Instant sell',partial=metric.count>0&&metric.count<count;
    const title=label+(metric.count?(count>1?' total':'')+': '+exact(metric.sum)+(partial?' · partial ('+metric.count+'/'+count+' items)':'')+' · latest reported trades'+(quoteError?' · cached prices':''):quoteReady||quoteError?' · no reported price available':' · checking reported trades');
    return hs('span',{className:'q29-preview-trade '+(kind==='buy'?'q9-high':'q9-low'),title,children:[h('span',{children:(short?(kind==='buy'?'Buy':'Sell'):label)+':'}),h('b',{children:metric.count?fmt(metric.sum)+' GP'+(partial?' ('+metric.count+'/'+count+')':''):quoteReady||quoteError?'—':'…'})]},kind)
   })});
  }
  function PreviewCard({preset,estimate,tracked,onTrack,disabled,onOpen,records,historyProps,quotes,quoteReady,quoteError}){
   const [open,setOpen]=useState(false),[chart,setChart]=useState(false);
   const {set,guide,checking,cached}=estimate,complete=guide.count===set.items.length;
   const label=guide.count&&!complete?'GE guide ('+guide.count+'/'+set.items.length+')':cached?'Cached GE guide':'GE guide total';
   const value=guide.count?fmt(guide.sum)+' GP':checking?'Checking…':'Unavailable';

   return hs('article',{className:'q29-catalog-card',children:[
    hs('div',{className:'q29-catalog-head',children:[
     hs('button',{type:'button',className:'q29-catalog-preview',onClick:()=>setOpen(v=>!v),'aria-expanded':open,children:[h('span',{className:'q29-catalog-icons',children:preset.set.items.map(sprite)}),hs('span',{className:'q29-catalog-text',children:[hs('span',{className:'q29-catalog-title',children:[h('strong',{children:preset.name}),armourBadge(preset.armourClass)]}),h('small',{children:preset.style+' · T'+preset.tier+' · '+preset.type+' · '+preset.set.items.length+' items'}),h('small',{className:'q29-preview-link',children:open?'Hide items ▲':'Preview items ▼'})]})]}),
     hs('span',{className:'q29-preview-price','data-partial':guide.count>0&&!complete,title:guide.count?(complete?'Combined GE guide price: ':'Partial GE guide subtotal: ')+exact(guide.sum)+(cached?' · cached estimate':''):checking?'Checking Grand Exchange guide prices':'No guide price available',children:[hs('span',{className:'q29-preview-guide',children:[h('span',{children:label+':'}),h('strong',{children:value})]}),h(PreviewTradePrices,{metrics:estimate,count:set.items.length,quoteReady,quoteError})]}),
     button(tracked?'Tracked':'+ Track set',onTrack,{disabled:tracked||disabled,className:'q29-set-primary','aria-label':'Track '+preset.name})
    ]}),
    open&&hs('div',{className:'q29-catalog-expanded',children:[
     h('div',{className:'q29-preview-items',children:set.items.map(i=>hs('div',{children:[
      button(hs('span',{className:'q29-preview-item-identity',children:[sprite(i),hs('span',{className:'q29-preview-item-text',children:[h('strong',{className:'q29-preview-item-name',children:i.name}),h('small',{className:'q29-preview-link',children:'Details'})]})]}),()=>onOpen(i),{className:'q29-preview-item-open','aria-label':'View details for '+i.name}),
      hs('span',{className:'q29-preview-item-values',children:[
       hs('span',{className:'q29-preview-guide',children:[h('span',{children:'GE guide:'}),h('strong',{className:'q29-preview-item-price',title:positive(i.price)?'GE guide: '+exact(i.price):records[i.id]?.failed?'Guide price unavailable':'Checking guide price',children:positive(i.price)?fmt(i.price)+' GP':records[i.id]?.failed?'—':'…'})]}),
       h(PreviewTradePrices,{metrics:totals([i],quotes),count:1,quoteReady,quoteError,short:true})
      ]})
     ]},i.id))}),
     button(chart?'Hide set history':'Full set price history',()=>setChart(v=>!v),{'aria-expanded':chart}),
     chart&&h(SetHistory,{set,refreshVersion:historyProps.refreshVersion})
    ]})
   ]});
  }
  function SetSpark({trend}){
   const {points,status,stale,change:delta}=trend;
   if(status!=='ready')return hs('span',{className:'q29-set-trend q29-spark-placeholder',title:status==='unavailable'?'Some member histories could not load. Use Refresh all to retry.':status==='empty'?'Not enough complete set observations in the last 30 days.':'Loading all members’ GE guide histories',children:[
    h('span',{className:'q29-spark-empty-line','aria-hidden':true}),
    h('small',{children:status==='loading'?'Loading trend…':status==='unavailable'?'Trend unavailable':'Not enough history'})
   ]});
   const w=120,hgt=32,pad=3,first=points[0],last=points.at(-1),lo=Math.min(...points.map(p=>p.price)),hi=Math.max(...points.map(p=>p.price)),dt=last.timestamp-first.timestamp;
   const x=p=>pad+(p.timestamp-first.timestamp)/Math.max(1,dt)*(w-2*pad),y=p=>hi===lo?hgt/2:pad+(hi-p.price)/(hi-lo)*(hgt-2*pad);
   const rising=last.price>=first.price,stroke=rising?'var(--ui-positive)':'var(--ui-negative)';
   const pct=delta===null?'—':(delta>0?'+':'')+delta.toFixed(1)+'%';
   const date=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'UTC',month:'short',day:'numeric'});
   const title='30-day combined GE guide trend · '+date(first.timestamp)+' – '+date(last.timestamp)+' · '+exact(first.price)+' → '+exact(last.price)+' · 7-day change '+pct+(stale?' · stale member data':'');
   return hs('span',{className:'q29-set-trend',title,children:[
    hs('svg',{className:'q29-set-spark',viewBox:'0 0 '+w+' '+hgt,preserveAspectRatio:'none',role:'img','aria-label':title,children:[
     h('line',{x1:pad,y1:hgt-pad,x2:w-pad,y2:hgt-pad,stroke:'var(--rs3-border)',strokeWidth:1,vectorEffect:'non-scaling-stroke'}),
     ...points.slice(1).map((p,i)=>{const prev=points[i];return h('line',{x1:x(prev),y1:y(prev),x2:x(p),y2:y(p),stroke,strokeWidth:1.7,strokeLinecap:'round',strokeDasharray:p.timestamp-prev.timestamp>DAY?'3 3':undefined,vectorEffect:'non-scaling-stroke'},p.timestamp)}),
     h('circle',{cx:x(last),cy:y(last),r:2.1,fill:stroke})
    ]}),
    hs('small',{className:'q29-spark-caption',children:[h('strong',{className:delta===null?'':delta>=0?'q29-spark-up':'q29-spark-down',children:pct}),h('span',{children:'GE / 7d'+(stale?' · stale':'')})]})
   ]});
  }
  function SetArtwork({items,wide=false}){
   const ref=useRef(null),[bounds,setBounds]=useState(wide?{width:260,height:44}:{width:76,height:52});
   useEffect(()=>{
    const node=ref.current;if(!node)return;
    const measure=()=>{const width=node.clientWidth,height=node.clientHeight;if(width>0&&height>0)setBounds(old=>old.width===width&&old.height===height?old:{width,height})};
    measure();
    if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(measure);observer.observe(node);return()=>observer.disconnect()}
    window.addEventListener('resize',measure);return()=>window.removeEventListener('resize',measure);
   },[]);
   const layout=artworkLayout(items.length,bounds?.width||76,bounds?.height||52,wide?3:1);
   let start=0;
   return h('span',{className:'q29-set-icon-stack','data-art-direction':layout.direction,ref,'aria-hidden':true,children:layout.groups.map(({count,size},index)=>{
    const pieces=items.slice(start,start+count);start+=count;
    return h('span',{className:'q29-art-strip',style:{'--q29-sprite-size':size+'px'},children:pieces.map(i=>h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,width:size,height:size,alt:'',loading:'lazy',onError:e=>{e.currentTarget.style.visibility='hidden'}},i.id))},index)
   })});
  }
  function ScopeIcon({scope}){
   const paths=scope==='all'?['M12 3 3 8l9 5 9-5-9-5Z','m3 12 9 5 9-5','m3 16 9 5 9-5']:scope==='armour'?['M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6l-8-3Z','M12 7v10']:['M3 3h4l11 11-4 4L3 7V3Z','m12 20 8-8','m16 16 5 5','m19 21 2-2'];
   return h('svg',{className:'q29-scope-icon',width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.65,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:paths.map((d,i)=>h('path',{d},i))});
  }
  function SetCard({set,activeSet,parts,onScope,quotes,expanded,onToggle,onOpen,onEdit,onDelete,historyProps,trend,editing=false,compact=false,reorder}){
   const [showHistory,setShowHistory]=useState(false);
   const view=editing?set:activeSet,items=view.items,scope=editing?'all':view.scope;
   const armourClass=setArmourClass(view),sum=totals(items,quotes),last=Math.max(0,...items.map(i=>i.lastUpdated||0)),stale=items.some(i=>!i.lastUpdated||last-i.lastUpdated>1000);
   const wideArtwork=compact&&!expanded&&!editing;
   const name=hs('span',{className:'q29-set-name',children:[h('strong',{children:set.name}),hs('small',{className:'q29-set-meta',children:[scope==='all'?items.length+' items':items.length+' of '+set.items.length+' items · '+(scope==='armour'?'Armour':'Weapons'),armourClass?' ':null,armourBadge(armourClass)]})]},'name');
   const artwork=h(SetArtwork,{items,wide:wideArtwork},'artwork');
   const identity=hs('span',{className:'q29-set-identity',children:wideArtwork?[name,artwork]:[artwork,name]});
   const prices=hs('span',{className:'q29-set-totals',children:[h(Total,{label:'GE guide total',metric:sum.guide,count:items.length,kind:'guide',mini:compact&&!expanded}),h(Total,{label:'Instant buy total',metric:sum.buy,count:items.length,kind:'buy',mini:compact&&!expanded}),h(Total,{label:'Instant sell total',metric:sum.sell,count:items.length,kind:'sell',mini:compact&&!expanded})]});
   const visual=reorder?.visual,dragging=visual?.id===set.id,drop=visual?.target===set.id&&!dragging?(visual.after?' q19-drop-after':' q19-drop-before'):'';
   if(editing)return hs('article',{className:'q29-set-card q29-set-edit-row q19-edit-row'+(dragging?' q19-dragging':'')+drop,'data-watch-id':set.id,children:[
    h('button',{type:'button',className:'q19-grip',title:'Drag to reorder or use arrow keys','aria-label':'Reorder '+set.name,...reorder?.handle?.(set.id),children:h(Grip,{})}),
    identity,prices,
    hs('div',{className:'q29-set-edit-actions',children:[button('Edit set',onEdit,{'aria-label':'Edit '+set.name}),h(RemoveButton,{onClick:onDelete,label:'Remove '+set.name})]})
   ]});
   return hs('article',{className:'q29-set-card'+(compact?' q29-compact-card':'')+(parts.mixed?' q29-has-scope':''),'data-expanded':expanded,children:[
    parts.mixed&&h('div',{className:'q29-set-scope',role:'group','aria-label':'Equipment included in '+set.name,children:[['all','All'],['armour','Armour'],['weapons','Weapons']].map(([value,label])=>button(h(ScopeIcon,{scope:value}),()=>onScope(value),{'aria-pressed':scope===value,'aria-label':label+' ('+parts[value].length+' items) for '+set.name,title:'Show '+label.toLowerCase()+' · '+parts[value].length+' items',key:value}))}),
    hs('button',{type:'button',className:'q29-set-summary','aria-expanded':expanded,onClick:onToggle,children:[
     identity,prices,
     h(SetSpark,{trend:trend||setTrend(view,historyProps.hist)}),
     h('span',{className:'q29-set-chevron','aria-hidden':true,children:expanded?'▲':'▼'})
    ]}),
    expanded&&hs('div',{className:'q29-set-details',children:[
     hs('div',{className:'q29-set-detail-bar',children:[h('small',{children:last?'Guide checked '+new Date(last).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(stale?' · some older or unavailable':''):'Guide prices not checked'}),hs('div',{className:'q29-set-actions',children:[button(showHistory?'Hide set history':scope==='all'?'Full set price history':scope==='armour'?'Armour price history':'Weapons price history',()=>setShowHistory(v=>!v),{'aria-expanded':showHistory,className:'q29-set-primary'}),button('Edit set',onEdit),button('Remove set',onDelete,{className:'q29-set-remove'})]})]}),
     showHistory&&h(SetHistory,{set:view,refreshVersion:historyProps.refreshVersion}),
     h('div',{className:'q29-member-list q22-watch-list',children:items.map(i=>{const q=quotes[i.id]||{},summary=h(ItemSummary,{item:i,history:historyProps.hist[i.id],quote:q,onOpen,member:true});return h('div',{className:'q29-member-wrap q4-watch-row',children:WatchDetail?h(WatchDetail,{item:i,history:historyProps.hist[i.id],load:historyProps.load,quote:q,refreshAll:()=>historyProps.refreshMember?historyProps.refreshMember(i.id):historyProps.refresh(),refreshing:historyProps.refreshing,refreshVersion:historyProps.refreshVersion,suspended:historyProps.trendId===i.id,summary,onOpen}):summary},i.id)})}),
     h('p',{className:'q29-set-note',children:'Reported buy/sell totals combine the latest available trades, which may have different timestamps. Partial totals exclude items without prices.'})
    ]})
   ]});
  }
  function Editor({draft,setDraft,onSave,onCancel}){
   const [query,setQuery]=useState(''),[matches,setMatches]=useState([]),[status,setStatus]=useState(''),[retry,setRetry]=useState(0),editorRef=useRef(null);
   useEffect(()=>{editorRef.current?.scrollIntoView({block:'nearest'})},[]);
   useEffect(()=>{let current=true;setMatches([]);if(normalize(query).length<2){setStatus('');return()=>{current=false}}setStatus('Loading item catalogue…');getCatalog().then(c=>{if(current){setMatches(find(c,query,12));setStatus('')}}).catch(()=>{if(current)setStatus('Item catalogue unavailable')});return()=>{current=false}},[query,retry]);
   const add=i=>{setDraft(old=>old.items.some(x=>x.id===i.id)||old.items.length>=MAX_ITEMS?old:{...old,items:[...old.items,{id:i.id,name:i.name,price:0,lastUpdated:0}]});setQuery('');setMatches([])};
   return hs('div',{className:'q29-set-editor',ref:editorRef,children:[
    hs('div',{className:'q29-set-edit-title',children:[h('h3',{children:draft.id?'Edit equipment set':'Create custom set'}),button('Cancel',onCancel)]}),
    hs('label',{className:'q29-set-field',children:['Set name',h('input',{value:draft.name,maxLength:80,placeholder:'e.g. My Necromancy gear',onChange:e=>setDraft(old=>({...old,name:e.target.value}))})]}),
    hs('label',{className:'q29-set-field',children:['Add equipment',h('input',{value:query,placeholder:'Search GE items…',autoComplete:'off',onChange:e=>setQuery(e.target.value),onKeyDown:e=>{if(e.key==='Escape')setQuery('');if(e.key==='Enter'&&matches.length){e.preventDefault();add(matches[0])}}})]}),
    status?h('div',{className:'q29-set-status',role:'status',children:status==='Item catalogue unavailable'?button(status+' · Retry',()=>setRetry(x=>x+1)):status}):normalize(query).length>=2&&!matches.length?h('p',{className:'q29-set-status',children:'No matching items'}):null,
    matches.length>0&&h('div',{className:'q29-set-matches',children:matches.map(i=>{const added=draft.items.some(x=>x.id===i.id);return hs('button',{type:'button',disabled:added||draft.items.length>=MAX_ITEMS,onClick:()=>add(i),children:[h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,alt:'',width:24,height:24}),h('span',{children:i.name}),h('strong',{children:added?'Added':'+'})]},i.id)})}),
    draft.items.length>0?h('div',{className:'q29-set-draft-list',children:draft.items.map(i=>hs('div',{children:[h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,alt:'',width:24,height:24}),h('span',{children:i.name}),h('select',{className:'q29-kind-select','aria-label':'Equipment type for '+i.name,value:i.kind||'auto',onChange:e=>{const value=e.target.value;setDraft(old=>({...old,items:old.items.map(x=>x.id===i.id?{...x,kind:value==='auto'?undefined:value}:x)}))},children:[['auto','Auto · '+itemKind({...i,kind:undefined})],['armour','Armour'],['weapons','Weapon'],['other','Other']].map(([value,label])=>h('option',{value,children:label},value))}),button('×',()=>setDraft(old=>({...old,items:old.items.filter(x=>x.id!==i.id)})),{'aria-label':'Remove '+i.name+' from draft',title:'Remove '+i.name})]},i.id))}):h('p',{className:'q29-set-status',children:'No items in this set yet.'}),
    hs('div',{className:'q29-set-actions',children:[h('span',{className:'q29-set-status',children:draft.items.length+' items'}),button('Save set',onSave,{className:'q29-set-primary',disabled:!draft.name.trim()||!draft.items.length})]})
   ]});
  }
  return function EquipmentSets({sets,quotes={},quoteReady=Object.keys(quotes).length>0,refreshQuotes,refreshing,refresh,onOpen,onSave,onRemove,pinControls,setPinControls,liveError,hist={},load,refreshVersion=0,trendId,refreshMember,onMove}){
   const [browse,setBrowse]=useState(false),[search,setSearch]=useState(''),[style,setStyle]=useState('All styles'),[type,setType]=useState('All types'),[draft,setDraft]=useState(null),[notice,setNotice]=useState(''),[expanded,setExpanded]=useState(()=>new Set()),[catalogue,setCatalogue]=useState(()=>availablePresets([])),[catStatus,setCatStatus]=useState('idle'),[retry,setRetry]=useState(0);
   const [editing,setEditing]=useState(false),[sort,setSort]=usePrefs('priceSetSort','default'),[watchView,setWatchView]=usePrefs('priceSetView','list'),[scopes,setScopes]=usePrefs('priceSetScopes',{});
   const [previewRecords,setPreviewRecords]=useState({}),[priceRetry,setPriceRetry]=useState(0),lastPriceRetry=useRef(0);
   const reorder=useReorder(onMove),compactWatch=watchView==='compact'&&!editing;
   const searchActive=browse||normalize(search).length>=1||style!=='All styles'||type!=='All types';
   useEffect(()=>{if(!searchActive||catStatus==='ready')return;let current=true;setCatStatus('loading');getCatalog().then(c=>{if(current){setCatalogue(availablePresets(c));setCatStatus('ready')}}).catch(()=>{if(current)setCatStatus('error')});return()=>{current=false}},[searchActive,retry]);
   const matches=searchPresets(catalogue,search,style,type),historyProps={hist,load,refresh,refreshing,refreshVersion,trendId,refreshMember};
   const priceIds=searchActive?[...new Set(matches.flatMap(p=>p.set.items.map(i=>i.id)))].sort((a,b)=>a-b):[],priceKey=priceIds.join(',');
   useEffect(()=>{
    if(!priceKey)return;
    let current=true;
    const ids=priceKey.split(',').map(Number),update=records=>{if(current)setPreviewRecords(records)};
    update(previewLoader.snapshot(ids));
    const timer=setTimeout(()=>{
     const force=lastPriceRetry.current!==priceRetry;lastPriceRetry.current=priceRetry;
     void previewLoader.load(ids,update,force);
     void refreshQuotes?.(force);
    },160);
    return()=>{current=false;clearTimeout(timer)};
   },[priceKey,priceRetry]);
   const known=new Map();
   for(const i of sets.flatMap(s=>s.items))if(positive(i.price)&&(!known.has(i.id)||(i.lastUpdated||0)>=(known.get(i.id).lastUpdated||0)))known.set(i.id,i);
   const previewFailed=priceIds.some(id=>previewRecords[id]?.failed);
   const refreshWithPreview=()=>{refresh();if(searchActive)setPriceRetry(n=>n+1)};

   const toggle=id=>setExpanded(old=>{const n=new Set(compactWatch?[]:old);if(old.has(id))n.delete(id);else n.add(id);return n});
   const switchView=v=>{setExpanded(new Set());setWatchView(v)};
   const toggleEditing=()=>{reorder.stop();if(!editing){setSort('default');setExpanded(new Set())}else if(draft?.id)setDraft(null);setEditing(v=>!v)};
   const trackedItems=sets.flatMap(s=>s.items),guideChecked=Math.max(0,...trackedItems.map(i=>Number(i.lastUpdated)||0)),guidePartial=trackedItems.some(i=>!i.lastUpdated||guideChecked-Number(i.lastUpdated)>1000);
   const guideStatus=refreshing?'Checking guide prices…':guideChecked?'Guide checked: '+new Date(guideChecked).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(guidePartial?' (some older)':''):'Guide prices not checked';
   const partsById=new Map(sets.map(s=>[s.id,setParts(s)]));
   const views=new Map(sets.map(s=>[s.id,scopedSet(s,scopes[s.id],partsById.get(s.id))]));
   const trends=new Map(sets.map(s=>[s.id,setTrend(views.get(s.id),hist)]));
   const changeScope=(id,scope)=>setScopes(old=>({...old,[id]:scope}));
   const setChange=s=>trends.get(s.id)?.change??-1e12;
   const setPrice=s=>{const items=views.get(s.id).items,result=totals(items,quotes).guide;return result.count===items.length?result.sum:-1};
   const ordered=[...sets].sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='price'?setPrice(b)-setPrice(a):sort==='change'?setChange(b)-setChange(a):0);
   const open=id=>setExpanded(old=>new Set(compactWatch?[id]:[...old,id]));
   const clearSearch=()=>{setBrowse(false);setSearch('');setStyle('All styles');setType('All types')};
   const track=p=>{setNotice('');try{onSave(p.set);open(p.set.id);clearSearch()}catch(e){setNotice(e.message||'Unable to track set')}};
   const saveDraft=()=>{if(!draft)return;try{const id=draft.id||'custom:'+(window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)),set={...draft,id};onSave(set);open(id);setDraft(null);setNotice('');clearSearch()}catch(e){setNotice(e.message||'Unable to save set')}};
   const edit=set=>{setDraft({id:set.id,name:set.name,items:set.items.map(i=>({...i}))});clearSearch();setNotice('')};
   const remove=set=>{if(!window.confirm('Remove "'+set.name+'" from your tracked equipment sets?'))return;onRemove(set.id);setScopes(old=>{const next={...old};delete next[set.id];return next});setExpanded(old=>{const next=new Set(old);next.delete(set.id);return next});if(draft?.id===set.id)setDraft(null)};
   return hs('div',{className:'q29-equipment-sets',children:[
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-add-panel q23-price-controls q29-set-controls','data-pinned':pinControls,children:[
     h(ControlsHead,{title:'Add equipment sets to track',count:sets.length,refreshing,refresh:refreshWithPreview,pinControls,setPinControls}),
     hs('div',{className:'q29-catalog-search',children:[hs('div',{className:'q29-search-input',children:[hs('svg',{className:'q29-search-icon',width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:[h('circle',{cx:11,cy:11,r:7}),h('path',{d:'m20 20-4-4'})]}),h('input',{value:search,placeholder:'Search equipment sets',autoComplete:'off',spellCheck:false,'aria-label':'Search equipment sets',onChange:e=>{setSearch(e.target.value);setDraft(null)},onKeyDown:e=>{if(e.key==='Escape')clearSearch()}})]}),button('+ Custom set',()=>{setDraft({id:null,name:'',items:[]});clearSearch();setNotice('')},{disabled:sets.length>=MAX_SETS})]}),
     h('div',{className:'q29-style-filters',role:'group','aria-label':'Combat style',children:styles.map(v=>button(v,()=>{setStyle(v);setBrowse(true);setDraft(null)},{'aria-pressed':style===v&&(v!=='All styles'||searchActive),key:v}))}),
     searchActive&&h('div',{className:'q29-type-filters',role:'group','aria-label':'Equipment type',children:types.map(v=>button(v,()=>{setType(v);setBrowse(true);setDraft(null)},{'aria-pressed':type===v,key:v}))}),
     searchActive&&hs('div',{className:'q29-set-picker',children:[
      hs('div',{className:'q29-catalog-status',children:[h('small',{role:'status',children:catStatus==='loading'?'Loading equipment catalogue…':matches.length+' matching set'+(matches.length===1?'':'s')}),button('Clear search',clearSearch)]}),
      catStatus==='error'&&hs('p',{className:'q29-set-status',children:['GE catalogue unavailable. Showing verified presets only. ',button('Retry',()=>setRetry(n=>n+1))]}),
      (previewFailed||liveError)&&hs('p',{className:'q29-set-status q29-preview-warning',children:[previewFailed?'Some GE prices are unavailable. ':null,liveError?(quoteReady?'Reported prices are cached. ':'Reported prices are unavailable. '):null,button('Retry prices',()=>setPriceRetry(n=>n+1))]}),
      matches.length?h('div',{className:'q29-catalog-results',children:matches.map(p=>{const estimate=previewEstimate(p.set,previewRecords,known,quotes);return h(PreviewCard,{preset:p,estimate,quotes,quoteReady,quoteError:liveError,tracked:sets.some(s=>s.id===p.set.id),disabled:sets.length>=MAX_SETS,onTrack:()=>track({...p,set:estimate.set}),onOpen,records:previewRecords,historyProps},p.id)})}):catStatus!=='loading'&&h('p',{className:'q29-set-status',children:'No matching tradeable sets. Try another search or create a custom set.'})
     ]}),
     draft&&h(Editor,{draft,setDraft,onSave:saveDraft,onCancel:()=>{setDraft(null);setNotice('')}}),
     notice&&h('p',{className:'q29-set-status q29-set-error',role:'alert',children:notice})
    ]}),
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-tracked-panel q29-set-tracked',children:[
     h(TrackedHead,{title:'Tracked Sets',count:sets.length,noun:'set',editing,onEdit:toggleEditing,guideStatus}),
     sets.length>0&&h(WatchToolbar,{editing,sort,setSort,refreshing,trendError:trackedItems.some(i=>hist[i.id]?.error),liveError,cachedQuotes:Object.keys(quotes).length>0,seriesError:false,compactWatch,setWatchView:switchView}),
     sets.length?h('div',{ref:reorder.list,className:compactWatch?'q22-compact-grid q29-set-grid':'q29-set-list'+(editing?' q19-edit-list':''),'aria-label':compactWatch?'Compact tracked sets':'Tracked equipment sets',children:ordered.map(set=>h(SetCard,{set,activeSet:views.get(set.id),parts:partsById.get(set.id),onScope:scope=>changeScope(set.id,scope),quotes,expanded:!editing&&expanded.has(set.id),onToggle:()=>toggle(set.id),onOpen,onEdit:()=>edit(set),onDelete:()=>remove(set),historyProps,trend:trends.get(set.id),editing,compact:compactWatch,reorder},set.id))}):h('p',{className:'q29-set-empty',children:'No sets tracked yet. Search or select a combat style to find equipment.'})
    ]})
   ]});
  };
 }
 window.RS3EquipmentSets={presets,cleanSet,sanitizeSets,validSets,allItems,mergeSet,totals,resolvePreset,availablePresets,searchPresets,combineGuide,combineTrades,setTrend,itemKind,setArmourClass,setParts,scopedSet,artworkLayout,createPreviewPriceLoader,previewEstimate,createComponent};
})();
