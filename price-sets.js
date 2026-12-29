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
 const styles=['All styles','Magic','Ranged','Melee','Necromancy','Hybrid','Other'];
 const RESULT_PAGE=24,ITEM_PAGE=12;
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
 add('ahrim','Ahrim the Blighted – armour & staff',magic,70,["Ahrim's hood","Ahrim's robe top","Ahrim's robe skirt","Ahrim's staff"],'barrows mage');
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
  ['undead-dhide','Undead dragonhide',75,'coif|body|chaps|vambraces|boots'],
 ]) add(id,name+' armour',range,tier,pref(name,parts),'range archer');
 add('karil','Karil the Tainted – armour & crossbow',range,70,["Karil's coif","Karil's leather top","Karil's leather skirt","Karil's crossbow"],'barrows range');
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
 add('akrisae','Akrisae the Doomed – armour & mace',hybrid,70,["Akrisae's hood","Akrisae's robe top","Akrisae's robe skirt","Akrisae's war mace"],'barrows');
 add('linza','Linza the Disgraced – armour & hammer',melee,80,["Linza's helm","Linza's cuirass","Linza's greaves","Linza's shield","Linza's hammer"],'barrows');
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
 // Rare clue-scroll equipment has irregular naming, so keep its authoritative
 // constituent lists rather than mixing pieces from different combat styles.
 const rare=(id,name,style,tier,items,extra='')=>presets.push({id,name,style,tier,tags:style+' t'+tier+' tier '+tier+' treasure trails clue scroll '+extra,items});
 rare('third-age-melee','Third age melee armour',melee,65,[item(10350,'Third age full helmet'),item(10348,'Third age platebody'),item(10346,'Third age platelegs'),item(10352,'Third age kiteshield')],'3rd age');
 rare('third-age-ranged','Third age ranged armour',range,65,[item(10334,'Third age ranger coif'),item(10330,'Third age ranger body'),item(10332,'Third age ranger chaps'),item(10336,'Third age vambraces')],'3rd age ranger range');
 rare('third-age-magic','Third age magic armour',magic,65,[item(10342,'Third age mage hat'),item(10338,'Third age robe top'),item(10340,'Third age robe'),item(10344,'Third age amulet')],'3rd age mage');
 const druidic=[item(19314,'Third age druidic wreath'),item(19317,'Third age druidic robe top'),item(19320,'Third age druidic robe bottom'),item(19311,'Third age druidic cloak')];
 rare('third-age-druidic','Third age druidic armour',magic,65,druidic,'3rd age prayer druid');
 rare('third-age-druidic-full','Third age druidic – armour & staff',magic,65,[...druidic,item(19308,'Third age druidic staff')],'3rd age prayer druid');
 rare('second-age-melee','Second-Age melee – armour & sword',melee,80,[item(41861,'Second-Age full helm'),item(41863,'Second-Age platebody'),item(41865,'Second-Age platelegs'),item(41867,'Second-Age sword')],'2nd age');
 rare('second-age-magic','Second-Age magic – armour & staff',magic,80,pref('Second-Age','mage mask|robe top|robe bottom|staff').map(name=>item(null,name)),'2nd age mage');
 rare('second-age-ranged','Second-Age ranged – armour & bow',range,80,pref('Second-Age','range coif|range top|range legs|bow').map(name=>item(null,name)),'2nd age ranger range');
 // Clue-scroll gilded armour uses a suffix on its actual rune items.
 rare('gilded-rune-lg','Gilded rune armour (legs)',melee,50,[item(3486,'Rune full helm (Gilded)'),item(3481,'Rune platebody (Gilded)'),item(3483,'Rune platelegs (Gilded)'),item(3488,'Rune kiteshield (Gilded)')],'gilded');
 rare('gilded-rune-sk','Gilded rune armour (skirt)',melee,50,[item(3486,'Rune full helm (Gilded)'),item(3481,'Rune platebody (Gilded)'),item(3485,'Rune plateskirt (Gilded)'),item(3488,'Rune kiteshield (Gilded)')],'gilded');
 // Armour classifications are explicit catalogue metadata, not guesses from tier or defence bonuses.
 // RuneScape Wiki: Armour, Armour/Magic_armour, Armour/Ranged_armour, Armour/Melee_armour,
 // Armour/Necromancy_armour and individual equipment pages.
 const powerPresets=new Set(['necro95-full','necro95-armour','elite-tectonic','vestments','trimmed-masterwork','masterwork-magic','elite-sirenic','elite-dracolich','skeletal','virtus','tectonic','tumeken-resplendence','subjugation','spined','armadyl','pernix','sirenic','masterwork-ranged','dracolich','bandos','torva','malevolent','masterwork','dragon','rock-shell','anima-seren','anima-zamorak','anima-zaros','refined-anima-seren','refined-anima-zamorak','refined-anima-zaros']);
 const tankPresets=new Set(['third-age-melee','third-age-ranged','third-age-magic','third-age-druidic','third-age-druidic-full','second-age-melee','second-age-magic','second-age-ranged','gilded-rune-lg','gilded-rune-sk','cryptbloom','batwing','mystic','splitbark','grifolic','ganodermic','ahrim','karil','linza','dharok','guthan','torag','verac','green-dhide','blue-dhide','red-dhide','black-dhide','royal-dhide','undead-dhide','granite','bronze-armour','iron-armour','steel-armour','mithril-armour','adamant-armour','rune-armour','orikalkum-armour','necronium-armour','bane-armour','elder-rune-armour']);
 const hybridPresets=new Set(['obsidian','akrisae','anima-sliske','refined-anima-sliske','gemstone']);
 function presetArmourClass(p){
  if(p.type==='Weapons')return null;
  if(powerPresets.has(p.id)||p.id.startsWith('deathdealer-'))return 'Power';
  if(tankPresets.has(p.id)||p.id.startsWith('deathwarden-'))return 'Tank';
  if(hybridPresets.has(p.id))return 'Hybrid';
  return null;
 }
 const types=['All types','Gear','Weapons','Full sets'];
 const mixedIds=new Set(['third-age-druidic-full','second-age-melee','second-age-magic','second-age-ranged','necro95-full','ahrim','karil','dharok','guthan','torag','verac','akrisae','linza']);
 for(const p of presets){
  p.type=mixedIds.has(p.id)?'Full sets':p.id.endsWith('-weapons')||/\bweapons?\b/i.test(p.tags)?'Weapons':'Gear';
  p.armourClass=presetArmourClass(p);if(p.armourClass)p.tags+=' '+p.armourClass.toLowerCase()+' armour';
 }
 // Keep the original full Barrows sets and also offer gear-only versions.
 for(const p of presets.filter(p=>mixedIds.has(p.id)&&!['necro95-full','third-age-druidic-full'].includes(p.id))){
  presets.push({...p,id:p.id+'-gear',name:p.name.replace(/ – armour & .+$/,' – armour only'),type:'Gear',items:p.items.slice(0,-1)});
 }
 const normalize=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const canonicalName=s=>normalize(s).replace(/\b(robetop|robeskirt|leathertop|leatherskirt)\b/g,v=>({robetop:'robe top',robeskirt:'robe skirt',leathertop:'leather top',leatherskirt:'leather skirt'})[v]).replace(/^karil s (top|skirt)$/, 'karil s leather $1').replace(/^ahrim s (top|skirt)$/, 'ahrim s robe $1').replace(/^(ahrim s|akrisae s) robe bottom$/, '$1 robe skirt');
 // Recognise the catalogue's actual equipment roles for both new and saved sets.
 const kinds=['armour','weapons','other'],roleById=new Map(),roleByName=new Map(),armourClassById=new Map(),armourClassByName=new Map();
 for(const p of presets){
  p.items.forEach((i,index)=>{
   const kind=p.type==='Weapons'?'weapons':p.type==='Full sets'?(p.id==='necro95-full'?(necroWeapons.some(w=>w.id===i.id)?'weapons':'armour'):(index===p.items.length-1?'weapons':'armour')):'armour';
   if(i.id)roleById.set(i.id,kind);
   roleByName.set(canonicalName(i.name),kind);
   if(kind==='armour'&&p.armourClass){if(i.id)armourClassById.set(i.id,p.armourClass);armourClassByName.set(canonicalName(i.name),p.armourClass)}
  });
 }
 function itemKind(i){
  if(kinds.includes(i.kind))return i.kind;
  const name=normalize(i.name);
  const known=roleById.get(i.id)||roleByName.get(canonicalName(i.name));
  if(known)return known;
  if(/^ahrim s book of magic(?: broken)?$/.test(name))return 'weapons';
  if(/\b(wand|staff|stave|orb|crossbow|bow|shortbow|longbow|sword|longsword|rapier|dagger|maul|hammer|greataxe|warspear|halberd|scimitar|mace|claw|glaive|flail|katana|khopesh|hammers|singularity)\b/.test(name))return 'weapons';
  if(equipmentPart(i.name))return 'armour';
  if(/\b(helm|helmet|hat|hood|cowl|coif|mask|crown|robe|robetop|robeskirt|platebody|platelegs|plateskirt|chestplate|hauberk|chaps|gloves|gauntlets|boots|vambraces|greaves|tassets|brassard|chainskirt|visor|poncho|leggings|hand wraps?|foot wraps?)\b/.test(name))return 'armour';
  return 'other';
 }
 function setArmourClass(set){
  const armour=set.items.filter(i=>itemKind(i)==='armour');
  const classes=armour.map(i=>armourClassById.get(i.id)||armourClassByName.get(canonicalName(i.name))||partMetadata(equipmentPart(i.name))?.armourClass);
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
 // Preview histories are read-only, shared across cards and requested only for
 // visible results. Pending members of hidden cards are dropped from the queue.
 function createPreviewHistoryLoader(fetchGuide,now=()=>Date.now()){
  const cache=new Map(),pending=new Map(),queue=[];
  let active=0;
  const snapshot=ids=>Object.fromEntries(ids.filter(id=>cache.has(id)).map(id=>[id,cache.get(id)]));
  const remember=(id,r)=>{cache.delete(id);cache.set(id,r);if(cache.size>384)cache.delete(cache.keys().next().value)};
  const pump=()=>{
   while(active<3&&queue.length){
    const job=queue.shift();
    if(!job.listeners.size){pending.delete(job.id);continue}
    active++;
    Promise.resolve().then(()=>fetchGuide(job.id,job.force)).then(record=>{
     if(!record?.points?.length)throw Error('Not enough history');
     const last=Math.max(...record.points.map(p=>p.timestamp));
     remember(job.id,{...record,points:record.points.filter(p=>p.timestamp>=last-40*DAY),attempted:now()});
    }).catch(error=>remember(job.id,{...cache.get(job.id),error:error?.message||'History unavailable',attempted:now()})).finally(()=>{
     pending.delete(job.id);active--;
     for(const update of job.listeners)update();
     pump();
    });
   }
  };
  function subscribe(ids,known={},refreshAt=0,onUpdate=()=>{}){
   ids=[...new Set(ids)];
   const notify=()=>onUpdate(snapshot(ids)),jobs=[];
   for(const id of ids){
    const history=known[id],old=cache.get(id);
    if(history?.points?.length&&(!old||(history.checked||0)>(old.checked||0))){
     const last=Math.max(...history.points.map(p=>p.timestamp));
     remember(id,{...history,points:history.points.filter(p=>p.timestamp>=last-40*DAY),attempted:history.checked||now()});
    }
    const cached=cache.get(id);
    let job=pending.get(id);
    if(!job&&(!cached||refreshAt>cached.attempted||now()-cached.attempted>=(cached.error?30000:300000))){
     job={id,force:!!cached||refreshAt>0,listeners:new Set()};
     pending.set(id,job);queue.push(job);
    }
    if(job){job.listeners.add(notify);jobs.push(job)}
   }
   notify();pump();
   return()=>{for(const job of jobs)job.listeners.delete(notify)};
  }
  return {snapshot,subscribe};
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
 function catalogueIndex(catalog){const index=new Map();for(const i of catalog||[]){const key=canonicalName(i.name);if(!index.has(key))index.set(key,i);else if(index.get(key)?.id!==i.id)index.set(key,null);index.set(i.id,i)}return index}
 function resolveFromIndex(p,index){
  const items=p.items.map(i=>{const match=i.id?index.get(i.id)||index.get(canonicalName(i.name)):index.get(canonicalName(i.name));const found=match||i;if(!found.id)throw Error('Could not match '+i.name+' in the GE catalogue.');return {id:found.id,name:found.name,price:positive(found.price)?found.price:0,lastUpdated:0}});
  const result=cleanSet({id:'preset:'+p.id,name:p.name,items});if(!result)throw Error('Invalid preset');return result;
 }
 async function resolvePreset(p,getCatalog){return resolveFromIndex(p,catalogueIndex(p.items.some(i=>!i.id)?await getCatalog():[]))}
 // Discover additional equipment families using the live GE catalogue. Matching
 // names are grouped only across distinct equipment slots; upgrades and cosmetic
 // variants are separate. Trusted metadata is applied when available; otherwise unknown.
 const slots=Object.entries({
  head:'full helmet|full helm|medium helm|med helm|helmet|helm|headpiece|headdress|hood|hat|mask|coif|cowl|crown|wreath|mitre|visor|cap|circlet',
  torso:'robe top|robe torso|robetop|leather top|leathertop|platebody|chestplate|chainbody|hauberk|brassard|cuirass|poncho|torso|jacket|shirt|tunic|body|top',
  legs:'robe bottom|robe bottoms|robe legs|robe skirt|robeskirt|leather skirt|leatherskirt|platelegs|plateskirt|chainskirt|leggings|trousers|greaves|tassets|chaps|bottoms|bottom|legs|skirt|robe',
  hands:'hand wraps|hand wrap|vambraces|gauntlets|gloves|bracers',
  feet:'armoured boots|foot wraps|foot wrap|boots|shoes|sandals',
  shield:'kiteshield|square shield|sq shield|shield|buckler',
  back:'cloak|cape',
 }).flatMap(([slot,names])=>names.split('|').map(word=>({word,slot}))).sort((a,b)=>b.word.length-a.word.length);
 const normalizeSearch=s=>normalize(s).replace(/\b3rd age\b/g,'third age').replace(/\b2nd age\b/g,'second age').replace(/\barmor\b/g,'armour');
 function equipmentPart(name){
  const original=String(name||'').trim(),tail=original.match(/\s*(\([^()]+\)|\+\d+)$/),base=(tail?original.slice(0,tail.index):original).trim(),n=normalize(base);
  const variant=tail?tail[1]:'';
  // Whole suffix or "slot of family" only; never substring-match an unrelated item.
  for(const {word,slot} of slots){
   let family,display;
   if(n.endsWith(' '+word)){family=n.slice(0,-word.length-1);display=base.slice(0,base.length-word.length).trim()}
   else if(n.startsWith(word+' of ')){family=n.slice(word.length+4);display=base.slice(base.toLowerCase().indexOf(' of ')+4).trim()}
   if(!family||family.length<2||/\b(?:token|kit|scroll|recipe|blueprint|protean|set|dummy)\b/.test(family)||(/^(top|bottom)$/.test(word)&&/\b(?:bow|crossbow|staff|wand|sword)\b/.test(family)))continue;
   return {family,display,variant,slot,word,key:family+'|'+variant.toLowerCase()};
  }
  return null;
 }
 // GE mapping has names/prices, not combat stats. Use audited exact families
 // and exact curated piece/slot identities, never a tier guessed from the name.
 const familyStats=new Map([
  ['ahrim s',[magic,'Tank',70]],['karil s',[range,'Tank',70]],
  ['akrisae s',[hybrid,'Hybrid',70]],['linza s',[melee,'Tank',80]],
  ['dharok s',[melee,'Tank',70]],['guthan s',[melee,'Tank',70]],['torag s',[melee,'Tank',70]],['verac s',[melee,'Tank',70]],
  ['carapace',[range,'Tank',30]],['demon slayer',[range,'Power',60]],['robin hood',[range,'Power',40]],
  ['dragonstone',[hybrid,'Hybrid',50]],['crystal',[hybrid,'Hybrid',70]],
  ['enchanted',[magic,'Tank',45]],['fungal',[magic,'Tank',25]],['imphide',[magic,'Tank',10]],
  ['spider silk',[magic,'Tank',20]],['infinity',[magic,'Tank',55]],['dagon hai',[magic,'Power',40]],
  ['starbloom',[magic,'Tank',85]],['seasinger s',[magic,'Tank',83]],
  ['zuriel s',[magic,null,null]],['corrupt zuriel s',[magic,null,65]],
  ['granite',[melee,'Tank',55]],['ancient',[magic,'Tank',40]],['elemental',[magic,'Tank',null]],['mind',[magic,'Tank',null]],['body',[magic,'Tank',null]],['cosmic',[magic,'Tank',null]],['chaos',[magic,'Tank',null]],['elite black',[melee,'Power',40]],
  ['cryptbloom',[magic,'Tank',90]],['warpriest of saradomin',[hybrid,'Hybrid',null]],
  ['warpriest of zamorak',[hybrid,'Hybrid',null]],['warpriest of armadyl',[hybrid,'Hybrid',null]],['warpriest of bandos',[hybrid,'Hybrid',null]]
 ]);
 // Match the complete family and slot name, not just a shared adjective
 // (e.g. Armadyl robes are not Armadyl chestplate armour).
 const curatedParts=new Map(),curatedItems=new Map();
 const partKey=part=>part.family+'|'+part.word.replace(/robetop/g,'robe top').replace(/robeskirt/g,'robe skirt').replace(/leathertop/g,'leather top').replace(/leatherskirt/g,'leather skirt');
 for(const p of presets)for(const i of p.items){
  const kind=roleById.get(i.id)||roleByName.get(canonicalName(i.name));
  const data={style:p.style,tier:p.tier,armourClass:kind==='armour'?p.armourClass:null};
  curatedItems.set(canonicalName(i.name),data);
  if(kind==='armour'){const part=equipmentPart(i.name);if(part)curatedParts.set(partKey(part),data)}
 }
 function partMetadata(part){
  if(!part)return null;
  const exact=curatedParts.get(partKey(part)),family=familyStats.get(part.family);
  let data=family?{style:family[0],armourClass:family[1],tier:family[2]}:exact;
  // Bandos clue-scroll robes have different stats from GWD armour.
  if(['bandos','armadyl'].includes(part.family)&&/robe|mitre|cloak|buckler/.test(part.word))data={style:part.family==='bandos'?melee:range,armourClass:'Tank',tier:40};
  if(!data)return null;
  const v=part.variant.toLowerCase();
  if(!v||/^(\(broken\)|\(t\)|\(g\)|\(new\))$/.test(v))return data;
  if(part.family==='starbloom'&&/^\+[1-5]$/.test(v))return {...data,tier:85+Number(v.slice(1))};
  // Other upgraded/incomplete variants are classified by style only unless
  // their specific tier is verified. No base-tier inheritance for upgrades.
  return {...data,tier:null,armourClass:/incomplete|damaged|dormant/.test(v)?null:data.armourClass};
 }
 function inferredStyle(parts){
  const known=parts.map(p=>partMetadata(p.part)?.style).filter(Boolean);
  if(known.length&&known.every(v=>v===known[0]))return known[0];
  if(known.length)return 'Other';
  const family=parts[0].part.family,words=parts.map(p=>p.part.word).join(' ');
  if(/\b(necro|necromancy|deathwarden|deathdealer)\b/.test(family))return necro;
  if(/\b(hybrid|trickster|vanguard|battlemage|warpriest)\b/.test(family))return hybrid;
  if(/\b(mage|magic|wizard|mystic|sorcerer|sorceress|infinity|dagon hai|splitbark|ganodermic|grifolic|batwing|skeletal)\b/.test(family))return magic;
  if(/\b(range|ranged|ranger|dragonhide|archer|dhide)\b/.test(family)||/\b(chaps|vambraces|coif|leathertop|leatherskirt|leather top|leather skirt)\b/.test(words))return range;
  if(/\b(melee|warrior)\b/.test(family)||/\b(platebody|platelegs|plateskirt|chainbody|full helm|full helmet|kiteshield)\b/.test(words))return melee;
  return 'Other';
 }
 function inferredMetadata(parts){
  const style=inferredStyle(parts),data=parts.map(p=>partMetadata(p.part));
  const same=key=>data.length&&data.every(d=>d?.[key]!=null&&d[key]===data[0]?.[key])?data[0][key]:null;
  return {style,tier:same('tier'),armourClass:same('armourClass')};
 }
 const signature=items=>items.map(i=>i.id).sort((a,b)=>a-b).join(',');
 const titleCase=s=>s.charAt(0).toUpperCase()+s.slice(1);
 function familyId(key){
  let hash=2166136261;for(const c of key){hash=Math.imul(hash^c.charCodeAt(0),16777619)}
  return 'catalogue:'+normalize(key).replace(/ /g,'-').slice(0,60)+':'+(hash>>>0).toString(36);
 }
 function discoverSets(catalogue,curated){
  const covered=new Set(curated.flatMap(p=>p.set.items.map(i=>i.id))),knownSignatures=new Set(curated.map(p=>signature(p.set.items))),families=new Map(),results=[];
  const addGroup=(key,name,style,type,entries,metadata={})=>{
   const items=entries.map(({item:i,kind})=>({id:i.id,name:i.name,price:i.price||0,lastUpdated:0,kind})),sig=signature(items);
   if(knownSignatures.has(sig))return;
   const id=familyId(key),set=cleanSet({id,name,items});if(!set)return;
   knownSignatures.add(sig);results.push({id,name,style,type,tier:metadata.tier??null,armourClass:metadata.armourClass??null,source:'catalogue',tags:(metadata.tier?' t'+metadata.tier+' tier '+metadata.tier:'')+' '+(metadata.armourClass||'')+' '+style+' '+(style===magic?'mage':style===range?'range ranger archer':style===necro?'necro':style===melee?'warrior':'')+' '+type+' equipment armour catalogue match',set});
  };
  for(const i of catalogue){
   if(covered.has(i.id))continue;
   const part=equipmentPart(i.name);if(!part)continue;
   if(!families.has(part.key))families.set(part.key,[]);
   families.get(part.key).push({item:i,part,kind:'armour'});
  }
  for(const [key,members] of families){
   const bySlot=new Map();
   for(const p of members){if(!bySlot.has(p.part.slot))bySlot.set(p.part.slot,[]);bySlot.get(p.part.slot).push(p)}
   // Require at least two core clothing/armour slots, not merely a hat and
   // similarly named cape or jewellery. Never sum two alternatives for one slot.
   if(['head','torso','legs'].filter(slot=>bySlot.has(slot)).length<2)continue;
   const ambiguous=[...bySlot].filter(([,pieces])=>pieces.length>1);
   if(ambiguous.length>1||ambiguous.some(([,pieces])=>pieces.length>4))continue;
   const alternates=ambiguous.length?ambiguous[0][1]:[null],first=members[0].part;
   for(const alt of alternates){
    const pieces=[...Object.keys({head:1,torso:1,legs:1,hands:1,feet:1,shield:1,back:1,neck:1})].flatMap(slot=>bySlot.has(slot)?[alt?.part.slot===slot?alt:bySlot.get(slot)[0]]:[]);
    const variantName=({'(t)':'(trimmed)','(g)':'(gold-trimmed)'})[first.variant.toLowerCase()]||first.variant;
    const name=titleCase(first.display)+' gear'+(variantName?' '+variantName:'')+(alt?' – '+alt.part.word:'');
    const metadata=inferredMetadata(pieces);
    addGroup(key+(alt?'|'+normalize(alt.item.name):''),name,metadata.style,'Gear',pieces,metadata);
   }
  }
  // Paired dual-wield weapons: require an exact main-hand name in the GE.
  const index=catalogueIndex(catalogue);
  for(const i of catalogue){
   const n=normalize(i.name);if(covered.has(i.id)||!n.startsWith('off hand '))continue;
   const main=index.get(n.slice(9));if(!main||covered.has(main.id)||itemKind(main)!=='weapons')continue;
   const style=/\b(wand|orb|staff|singularity)\b/.test(n)?magic:/\b(crossbow|bow|glaive)\b/.test(n)?range:melee;
   addGroup('weapons|'+n,main.name+' – dual wield',style,'Weapons',[{item:main,kind:'weapons'},{item:i,kind:'weapons'}]);
  }
  return results;
 }
 function availablePresets(catalog){
  const index=catalogueIndex(catalog);
  const curated=presets.flatMap(p=>{try{return [{...p,set:resolveFromIndex(p,index)}]}catch{return []}});
  return [...curated,...discoverSets(catalog||[],curated)].sort((a,b)=>(b.tier??-1)-(a.tier??-1)||a.name.localeCompare(b.name));
 }
 const DEFAULT_FILTERS={roles:[],tierOp:'any',tierMin:70,tierMax:95,includeUnknown:false,source:'any',condition:'any',tracking:'any',pieces:1,sort:'relevance'};
 const roleOptions=['Power','Tank','Hybrid','Unknown','Weapons'];
 const tierOps=['any','eq','gte','lte','gt','lt','between'];
 function normalizeFilters(value){
  const f=value&&typeof value==='object'?value:{},choice=(key,options)=>options.includes(f[key])?f[key]:DEFAULT_FILTERS[key],integer=(n,fallback,max)=>n!==''&&n!=null&&Number.isInteger(Number(n))?Math.max(1,Math.min(max,Number(n))):fallback;
  return {roles:roleOptions.filter(r=>Array.isArray(f.roles)&&f.roles.includes(r)),tierOp:choice('tierOp',tierOps),tierMin:integer(f.tierMin,70,120),tierMax:integer(f.tierMax,95,120),includeUnknown:f.includeUnknown===true,source:choice('source',['any','preset','catalogue']),condition:choice('condition',['any','ready','variant','damaged']),tracking:choice('tracking',['any','tracked','untracked']),pieces:integer(f.pieces,1,MAX_ITEMS),sort:choice('sort',['relevance','tier-desc','tier-asc','name','size'])};
 }
 function activeFilterCount(f){
  f=normalizeFilters(f);return Number(f.roles.length>0)+Number(f.tierOp!=='any')+Number(f.source!=='any')+Number(f.condition!=='any')+Number(f.tracking!=='any')+Number(f.pieces>1)+Number(f.sort!=='relevance');
 }
 function conditionOf(items){
  if(items.some(i=>/\b(?:broken|incomplete|damaged|dormant|depleted)\b/i.test(i.name)))return 'damaged';
  if(items.some(i=>/\+\d+$|\((?:t|g|trimmed|gold-trimmed|ornament|dyed)\)$/i.test(i.name)))return 'variant';
  return 'ready';
 }
 function matchesFilters(p,f,tracked){
  const role=p.type==='Weapons'?'Weapons':p.armourClass||'Unknown';
  if(f.roles.length&&!f.roles.includes(role))return false;
  if(f.tierOp!=='any'){
   const n=p.tier,a=f.tierMin,b=f.tierMax;
   if(!Number.isFinite(n)){if(!f.includeUnknown)return false}
   else if(!({eq:n===a,gte:n>=a,lte:n<=a,gt:n>a,lt:n<a,between:n>=Math.min(a,b)&&n<=Math.max(a,b)})[f.tierOp])return false;
  }
  if(f.source!=='any'&&(p.source||'preset')!==f.source)return false;
  const condition=conditionOf(p.set.items);
  if(f.condition==='ready'&&condition==='damaged'||f.condition==='variant'&&condition!=='variant'||f.condition==='damaged'&&condition!=='damaged')return false;
  if(f.pieces>p.set.items.length)return false;
  if(f.tracking!=='any'&&(p.source==='item'||tracked.has(p.set.id)!==(f.tracking==='tracked')))return false;
  return true;
 }
 function searchPresets(catalogue,query,style,type='All types',filters=DEFAULT_FILTERS,tracked=new Set()){
  const f=normalizeFilters(filters);
  const q=normalizeSearch(query),tokens=q.split(' ').filter(Boolean);
  const filtered=catalogue.filter(p=>(style==='All styles'||p.style===style)&&(type==='All types'||p.type===type)&&matchesFilters(p,f,tracked)&&tokens.every(t=>normalizeSearch(p.name+' '+p.tags+' '+p.type+' set '+p.set.items.map(i=>i.name).join(' ')).includes(t)));
  const byName=(a,b)=>a.name.localeCompare(b.name);
  if(f.sort==='tier-desc')return filtered.sort((a,b)=>(b.tier??-1)-(a.tier??-1)||byName(a,b));
  if(f.sort==='tier-asc')return filtered.sort((a,b)=>(a.tier??Infinity)-(b.tier??Infinity)||byName(a,b));
  if(f.sort==='name')return filtered.sort(byName);
  if(f.sort==='size')return filtered.sort((a,b)=>b.set.items.length-a.set.items.length||byName(a,b));
  if(!q)return filtered;
  const score=p=>{const n=normalizeSearch(p.name),items=p.set.items.map(i=>normalizeSearch(i.name));return n===q?0:n.startsWith(q)?1:n.includes(q)?2:items.some(n=>n===q)?3:items.some(n=>n.includes(q))?4:tokens.every(t=>n.includes(t))?5:6};
  return filtered.sort((a,b)=>score(a)-score(b)||Number(!!a.source)-Number(!!b.source)||(b.tier??-1)-(a.tier??-1)||a.name.localeCompare(b.name));
 }
 // A single match can seed the existing custom-set editor. The GE catalogue has
 // no reliable equipable flag, so make raw item search available rather than
 // claiming an unknown item belongs to an inferred complete set.
 function matchingItems(catalogue,query,style,type,covered,filters=DEFAULT_FILTERS,tracked=new Set()){
  const f=normalizeFilters(filters);
  const q=normalizeSearch(query),tokens=q.split(' ').filter(Boolean);
  if(q.length<2||type==='Full sets')return [];
  return catalogue.flatMap(i=>{
   if(covered.has(i.id))return [];
   const name=normalizeSearch(i.name);if(String(i.id)!==q&&!tokens.every(t=>name.includes(t)))return [];
   const part=equipmentPart(i.name),kind=part?'armour':itemKind(i);
   if(activeFilterCount(f)>0&&kind==='other')return [];
   if(type==='Gear'&&kind!=='armour'||type==='Weapons'&&kind!=='weapons')return [];
   const baseName=canonicalName(i.name.replace(/\s*\(broken\)$/i,''));
   const barrowsBox=name.match(/^barrows (ahrim|karil|dharok|guthan|torag|verac|akrisae|linza) s set$/);
   // Sealed GE set boxes aren't equippable, but their family still belongs
   // in the appropriate style's raw search, not Other.
   const boxStyle=barrowsBox?familyStats.get(barrowsBox[1]+' s')?.[0]:null;
   const meta=curatedItems.get(baseName)||partMetadata(part)||(baseName==='ahrim s book of magic'?{style:magic,tier:70,armourClass:null}:boxStyle?{style:boxStyle,tier:null,armourClass:null}:null);
   const inferred=meta?.style||(part?inferredStyle([{part}]):kind==='weapons'?(/\b(wand|orb|staff|singularity)\b/.test(name)?magic:/\b(crossbow|bow|glaive)\b/.test(name)?range:melee):'Other');
   if(style!=='All styles'&&style!==inferred)return [];
   const metadata={tier:meta?.tier??null,armourClass:meta?.armourClass??null};
   if(!matchesFilters({style:inferred,type:kind==='weapons'?'Weapons':'Gear',source:'item',...metadata,set:{id:'item:'+i.id,items:[i]}},f,tracked))return [];
   return [{item:i,kind,style:inferred,...metadata,score:String(i.id)===q||name===q?0:name.startsWith(q)?1:name.includes(q)?2:3}];
  }).sort((a,b)=>a.score-b.score||a.item.name.length-b.item.name.length||a.item.name.localeCompare(b.item.name));
 }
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
 // Fit the largest common square sprite size to the available area. All
 // pieces share that one size, including a short or partially filled strip.
 // Rows are centered and preferred on ties for natural reading order.
 function artworkLayout(count,width=76,height=52,gap=1){
  if(!count)return {direction:'row',unit:0,groups:[]};
  let best=null;
  for(const direction of ['column','row']){
   const primary=direction==='row'?width:height,cross=direction==='row'?height:width;
   for(let strips=1;strips<=count;strips++){
    const counts=Array.from({length:strips},(_,i)=>Math.floor(count/strips)+(i<count%strips?1:0));
    const unit=Math.floor(Math.min((primary-(strips-1)*gap)/strips,...counts.map(n=>(cross-(n-1)*gap)/n)));
    if(unit<1)continue;
    if(!best||unit>best.unit)best={direction,unit,area:count*unit**2,groups:counts.map(n=>({count:n,size:unit}))};
   }
  }
  return best||{direction:'row',unit:1,groups:[{count,size:1}]};
 }
 function createComponent({React,jsx:runtime,exact,fmt,age,WikiIcon,ItemSummary,find,getCatalog,getPrices,WatchDetail,getGuide,getSeries,GuideChart,GuideStats,trendData,TradeChart,SeasonControls,ControlsHead,TrackedHead,WatchToolbar,RemoveButton,Grip,usePrefs,useReorder,change}){
  const {useState,useEffect,useRef}=React,{jsx:h,jsxs:hs}=runtime;
  const button=(label,onClick,props={})=>{const {key,...rest}=props;return h('button',{type:'button',onClick,...rest,children:label},key)};
  const money=n=>positive(n)?exact(n):'—';
  const armourBadge=kind=>kind?h('span',{className:'q29-armour-class','data-armour-class':kind.toLowerCase(),title:kind+' armour',children:kind},'armour-class'):null;
  const previewLoader=createPreviewPriceLoader(getPrices||(()=>Promise.resolve({})));
  const previewHistory=createPreviewHistoryLoader(getGuide||(()=>Promise.reject(Error('History unavailable'))));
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
  function PreviewCard({preset,estimate,tracked,onTrack,disabled,onOpen,records,historyProps,quotes,quoteReady,quoteError,previewRefresh=0}){
   const [open,setOpen]=useState(false),[chart,setChart]=useState(false);
   const {set,guide,checking,cached}=estimate,complete=guide.count===set.items.length;
   const itemMatch=preset.source==='item';
   const label=guide.count&&!complete?'GE guide ('+guide.count+'/'+set.items.length+')':cached?'Cached GE guide':itemMatch?'GE guide price':'GE guide total';
   const metadata=itemMatch?'Matching GE item': [preset.style==='Other'?'Unclassified':preset.style,preset.tier!=null?'T'+preset.tier:null,preset.type,preset.set.items.length+' items',preset.source==='catalogue'?'Catalogue match':null].filter(Boolean).join(' · ');
   const value=guide.count?fmt(guide.sum)+' GP':checking?'Checking…':'Unavailable';
   const actionLabel=tracked?'Already tracking '+preset.name:(itemMatch?'Start set with ':'Track ')+preset.name;
   const actionTitle=tracked?'Set already tracked':disabled?'Maximum tracked sets reached':itemMatch?'Start custom set':'Track set';

   return hs('article',{className:'q29-catalog-card',children:[
    hs('div',{className:'q29-catalog-head',children:[
     hs('button',{type:'button',className:'q29-catalog-preview',onClick:()=>setOpen(v=>!v),'aria-expanded':open,children:[h('span',{className:'q29-catalog-icons',children:preset.set.items.map(sprite)}),hs('span',{className:'q29-catalog-text',children:[hs('span',{className:'q29-catalog-title',children:[h('strong',{children:preset.name}),armourBadge(preset.armourClass)]}),h('small',{children:metadata}),h('small',{className:'q29-preview-link',children:open?'Hide items ▲':itemMatch?'Preview item ▼':'Preview items ▼'})]})]}),
     hs('span',{className:'q29-preview-price','data-partial':guide.count>0&&!complete,title:guide.count?(complete?'Combined GE guide price: ':'Partial GE guide subtotal: ')+exact(guide.sum)+(cached?' · cached estimate':''):checking?'Checking Grand Exchange guide prices':'No guide price available',children:[hs('span',{className:'q29-preview-guide',children:[h('span',{children:label+':'}),h('strong',{children:value})]}),h(PreviewTradePrices,{metrics:estimate,count:set.items.length,quoteReady,quoteError})]}),
     h(PreviewSpark,{set,hist:historyProps.hist,refreshAt:previewRefresh}),
     button(h('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:h('path',{d:tracked?'m5 12 4 4L19 6':'M12 5v14M5 12h14'})}),onTrack,{disabled:tracked||disabled,className:'q29-set-primary q29-track-button','data-tracked':tracked,'aria-label':actionLabel,title:actionTitle})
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
  function PreviewSpark({set,hist={},refreshAt=0}){
   const ref=useRef(null),[visible,setVisible]=useState(false),[records,setRecords]=useState({});
   const ids=set.items.map(i=>i.id),key=ids.join(',');
   useEffect(()=>{
    const node=ref.current;
    if(!node)return;
    if(typeof IntersectionObserver==='undefined'){setVisible(true);return}
    const observer=new IntersectionObserver(entries=>setVisible(entries.some(e=>e.isIntersecting)),{threshold:0});
    observer.observe(node);
    return()=>observer.disconnect();
   },[]);
   useEffect(()=>{
    if(!visible)return;
    return previewHistory.subscribe(ids,hist,refreshAt,setRecords);
   },[visible,key,refreshAt]);
   const combined={...hist};
   for(const id of ids){
    const record=records[id],known=hist[id];
    if(record&&(!known?.points?.length||(record.checked||0)>=(known.checked||0)))combined[id]=record;
   }
   return h('span',{ref,className:'q29-preview-trend',children:h(SetSpark,{trend:setTrend(set,combined)})});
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
   return h('span',{className:'q29-set-icon-stack','data-art-direction':layout.direction,style:{'--q29-sprite-size':layout.unit+'px'},ref,'aria-hidden':true,children:layout.groups.map(({count},index)=>{
    const pieces=items.slice(start,start+count);start+=count;
    return h('span',{className:'q29-art-strip',children:pieces.map(i=>h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,width:layout.unit,height:layout.unit,alt:'',loading:'lazy',onError:e=>{e.currentTarget.style.visibility='hidden'}},i.id))},index)
   })});
  }
  function ScopeIcon({scope}){
   const paths=scope==='all'?['M12 3 3 8l9 5 9-5-9-5Z','m3 12 9 5 9-5','m3 16 9 5 9-5']:scope==='armour'?['M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6l-8-3Z','M12 7v10']:['M3 3h4l11 11-4 4L3 7V3Z','m12 20 8-8','m16 16 5 5','m19 21 2-2'];
   return h('svg',{className:'q29-scope-icon',width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.65,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:paths.map((d,i)=>h('path',{d},i))});
  }
  function SetCard({set,activeSet,parts,onScope,quotes,expanded,onToggle,onOpen,onEdit,onDelete,historyProps,trend,editing=false,compact=false,reorder,popout=false,dialogMode=false}){
   const [showHistory,setShowHistory]=useState(false);
   const view=editing?set:activeSet,items=view.items,scope=editing?'all':view.scope;
   const armourClass=setArmourClass(view),sum=totals(items,quotes),last=Math.max(0,...items.map(i=>i.lastUpdated||0)),stale=items.some(i=>!i.lastUpdated||last-i.lastUpdated>1000);
   const wideArtwork=compact&&!expanded&&!editing;
   const name=hs('span',{className:'q29-set-name',children:[!dialogMode&&h('strong',{children:set.name}),hs('small',{className:'q29-set-meta',children:[scope==='all'?items.length+' items':items.length+' of '+set.items.length+' items · '+(scope==='armour'?'Armour':'Weapons'),armourClass?' ':null,armourBadge(armourClass)]})]},'name');
   const artwork=h(SetArtwork,{items,wide:wideArtwork},'artwork');
   const identity=hs('span',{className:'q29-set-identity',children:wideArtwork?[name,artwork]:[artwork,name]});
   const prices=hs('span',{className:'q29-set-totals',children:[h(Total,{label:'GE guide total',metric:sum.guide,count:items.length,kind:'guide',mini:compact&&!expanded}),h(Total,{label:'Instant buy total',metric:sum.buy,count:items.length,kind:'buy',mini:compact&&!expanded}),h(Total,{label:'Instant sell total',metric:sum.sell,count:items.length,kind:'sell',mini:compact&&!expanded})]});
   const visual=reorder?.visual,dragging=visual?.id===set.id,drop=visual?.target===set.id&&!dragging?(visual.after?' q19-drop-after':' q19-drop-before'):'';
   if(editing)return hs('article',{className:'q29-set-card q29-set-edit-row q19-edit-row'+(dragging?' q19-dragging':'')+drop,'data-watch-id':set.id,children:[
    h('button',{type:'button',className:'q19-grip',title:'Drag to reorder or use arrow keys','aria-label':'Reorder '+set.name,...reorder?.handle?.(set.id),children:h(Grip,{})}),
    identity,prices,
    hs('div',{className:'q29-set-edit-actions',children:[button('Edit set',onEdit,{'aria-label':'Edit '+set.name}),h(RemoveButton,{onClick:onDelete,label:'Remove '+set.name})]})
   ]});
   return hs('article',{className:'q29-set-card'+(compact?' q29-compact-card':'')+(parts.mixed?' q29-has-scope':'')+(dialogMode?' q29-dialog-card':''),'data-expanded':expanded,children:[
    parts.mixed&&h('div',{className:'q29-set-scope',role:'group','aria-label':'Equipment included in '+set.name,children:[['all','All'],['armour','Armour'],['weapons','Weapons']].map(([value,label])=>button(h(ScopeIcon,{scope:value}),()=>onScope(value),{'aria-pressed':scope===value,'aria-label':label+' ('+parts[value].length+' items) for '+set.name,title:'Show '+label.toLowerCase()+' · '+parts[value].length+' items',key:value}))}),
    hs(dialogMode?'div':'button',{className:'q29-set-summary',...(!dialogMode?{type:'button','aria-expanded':popout?undefined:expanded,'aria-haspopup':popout?'dialog':undefined,onClick:onToggle}:{}),children:[
     identity,prices,
     h(SetSpark,{trend:trend||setTrend(view,historyProps.hist)}),
     !dialogMode&&h('span',{className:'q29-set-chevron','aria-hidden':true,children:popout?h('svg',{width:12,height:12,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round',children:h('path',{d:'M14 3h7v7M21 3l-9 9M21 14v7H3V3h7'})}):expanded?'▲':'▼'})
    ]}),
    expanded&&hs('div',{className:'q29-set-details',children:[
     hs('div',{className:'q29-set-detail-bar',children:[h('small',{children:last?'Guide checked '+new Date(last).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(stale?' · some older or unavailable':''):'Guide prices not checked'}),hs('div',{className:'q29-set-actions',children:[button(showHistory?'Hide set history':scope==='all'?'Full set price history':scope==='armour'?'Armour price history':'Weapons price history',()=>setShowHistory(v=>!v),{'aria-expanded':showHistory,className:'q29-set-primary'}),button('Edit set',onEdit),button('Remove set',onDelete,{className:'q29-set-remove'})]})]}),
     showHistory&&h(SetHistory,{set:view,refreshVersion:historyProps.refreshVersion}),
     h('div',{className:'q29-member-list q22-watch-list',children:items.map(i=>{const q=quotes[i.id]||{},summary=h(ItemSummary,{item:i,history:historyProps.hist[i.id],quote:q,onOpen,member:true});return h('div',{className:'q29-member-wrap q4-watch-row',children:WatchDetail?h(WatchDetail,{item:i,history:historyProps.hist[i.id],load:historyProps.load,quote:q,refreshAll:()=>historyProps.refreshMember?historyProps.refreshMember(i.id):historyProps.refresh(),refreshing:historyProps.refreshing,refreshVersion:historyProps.refreshVersion,suspended:historyProps.trendId===i.id,summary,onOpen}):summary},i.id)})}),
     h('p',{className:'q29-set-note',children:'Reported buy/sell totals combine the latest available trades, which may have different timestamps. Partial totals exclude items without prices.'})
    ]})
   ]});
  }
  // Same card/detail renderer as inline mode, using the native dialog used by
  // individual item details. Nested item details can open over it normally.
  function SetDialog({card,onClose}){
   const ref=useRef(null);
   useEffect(()=>{const el=ref.current,previous=document.activeElement;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();if(previous?.isConnected)previous.focus({preventScroll:true})}},[]);
   return h('dialog',{ref,className:'q5-trend-dialog q29-set-dialog','aria-label':card.set.name+' – equipment set details',onCancel:e=>{e.preventDefault();onClose()},onClick:e=>{if(e.target===e.currentTarget)onClose()},children:hs('div',{className:'q29-set-dialog-inner',children:[
    hs('div',{className:'q29-set-dialog-head',children:[h('h3',{children:card.set.name}),button(h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round','aria-hidden':true,children:h('path',{d:'M6 6l12 12M18 6L6 18'})}),onClose,{className:'q5-close q29-dialog-close','aria-label':'Close set details',title:'Close set details',autoFocus:true})]}),
    h(SetCard,{...card,expanded:true,compact:false,popout:false,dialogMode:true})
   ]})});
  }
  function FilterDialog({draft,setDraft,onClose,onApply,count,loading}){
   const ref=useRef(null),f=normalizeFilters(draft);
   useEffect(()=>{const el=ref.current,previous=document.activeElement;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();if(previous?.isConnected)previous.focus({preventScroll:true})}},[]);
   const set=(key,value)=>setDraft(old=>({...old,[key]:value}));
   const select=(label,key,options)=>hs('label',{className:'q29-filter-field',children:[h('span',{children:label}),h('select',{value:f[key],onChange:e=>set(key,e.target.value),children:options.map(([value,text])=>h('option',{value,children:text},value))})]});
   const tierInput=(key,label)=>hs('label',{className:'q29-filter-field',children:[h('span',{children:label}),h('input',{type:'number',min:1,max:120,step:1,value:draft[key]??f[key],onChange:e=>set(key,e.target.value),onBlur:()=>set(key,normalizeFilters(draft)[key])})]});
   return h('dialog',{ref,className:'q5-trend-dialog q29-filter-dialog','aria-label':'Equipment filters',onCancel:e=>{e.preventDefault();onClose()},onClick:e=>{if(e.target===e.currentTarget)onClose()},children:hs('div',{className:'q29-filter-inner',children:[
    hs('div',{className:'q29-set-dialog-head',children:[h('h3',{children:'Equipment filters'}),button('×',onClose,{className:'q5-close q29-dialog-close','aria-label':'Close equipment filters',title:'Close filters',autoFocus:true})]}),
    hs('div',{className:'q29-filter-body',children:[
     hs('fieldset',{className:'q29-filter-group',children:[h('legend',{children:'Armour type'}),h('div',{className:'q29-filter-roles',children:roleOptions.map(r=>button(r,()=>set('roles',f.roles.includes(r)?f.roles.filter(x=>x!==r):[...f.roles,r]),{'aria-pressed':f.roles.includes(r),'data-role':r,key:r}))}),h('small',{children:'Select one or more. None selected includes every type.'})]}),
     hs('fieldset',{className:'q29-filter-group',children:[h('legend',{children:'Equipment tier'}),h('div',{className:'q29-tier-fields',children:[select('Comparison','tierOp',[['any','Any tier'],['eq','Exactly'],['gte','At least (≥)'],['lte','At most (≤)'],['gt','Above (>)'],['lt','Below (<)'],['between','Between (inclusive)']]),f.tierOp!=='any'&&tierInput('tierMin',f.tierOp==='between'?'From tier':'Tier'),f.tierOp==='between'&&tierInput('tierMax','To tier')]}),f.tierOp!=='any'&&hs('label',{className:'q29-filter-check',children:[h('input',{type:'checkbox',checked:f.includeUnknown,onChange:e=>set('includeUnknown',e.target.checked)}),'Include unknown tiers']})]}),
     hs('div',{className:'q29-filter-grid',children:[
      select('Catalogue source','source',[['any','All sets'],['preset','Curated presets'],['catalogue','Discovered sets']]),
      select('Equipment condition','condition',[['any','All conditions'],['ready','Exclude broken / incomplete'],['variant','Upgraded / trimmed variants'],['damaged','Broken / incomplete']]),
      select('Tracking status','tracking',[['any','All sets'],['untracked','Not yet tracked'],['tracked','Already tracked']]),
      select('Minimum pieces','pieces',[['1','Any size'],...Array.from({length:7},(_,i)=>[String(i+2),(i+2)+'+ pieces'])]),
      select('Sort results','sort',[['relevance','Default / relevance'],['tier-desc','Highest tier first'],['tier-asc','Lowest tier first'],['name','Name (A–Z)'],['size','Most pieces first']])
     ]})
    ]}),
    hs('div',{className:'q29-filter-footer',children:[button('Reset filters',()=>setDraft({...DEFAULT_FILTERS,roles:[]})),h('small',{role:'status',children:loading?'Catalogue loading…':count+' matching set'+(count===1?'':'s')}),button('Cancel',onClose),button('Apply filters',onApply,{className:'q29-set-primary'})]})
   ]})});
  }
  function Editor({draft,setDraft,onSave,onCancel}){
   const [query,setQuery]=useState(()=>draft.query||''),[matches,setMatches]=useState([]),[status,setStatus]=useState(''),[retry,setRetry]=useState(0),editorRef=useRef(null);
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
   const [catalogItems,setCatalogItems]=useState([]),[resultLimit,setResultLimit]=useState(RESULT_PAGE),[itemLimit,setItemLimit]=useState(ITEM_PAGE),[showItems,setShowItems]=useState(false);
   const resetResults=()=>{setResultLimit(RESULT_PAGE);setItemLimit(ITEM_PAGE);setShowItems(false)};
   const [editing,setEditing]=useState(false),[sort,setSort]=usePrefs('priceSetSort','default'),[watchView,setWatchView]=usePrefs('priceSetView','list'),[scopes,setScopes]=usePrefs('priceSetScopes',{});
   const [savedFilters,setSavedFilters]=usePrefs('priceSetFilters',DEFAULT_FILTERS),[filterDraft,setFilterDraft]=useState(null);
   const filters=normalizeFilters(savedFilters),filterCount=activeFilterCount(filters),trackedIds=new Set(sets.map(s=>s.id));
   const [popout,setPopout]=usePrefs('priceSetPopout',false),[popupId,setPopupId]=useState(null);
   const [previewRecords,setPreviewRecords]=useState({}),[priceRetry,setPriceRetry]=useState(0),lastPriceRetry=useRef(0);
   const reorder=useReorder(onMove),compactWatch=watchView==='compact'&&!editing;
   const searchActive=!draft&&(browse||normalize(search).length>=1||style!=='All styles'||type!=='All types'||filterCount>0);
   const needsCatalogue=searchActive||filterDraft!==null;
   useEffect(()=>{if(!needsCatalogue||catStatus==='ready')return;let current=true;setCatStatus('loading');getCatalog().then(c=>{if(current){setCatalogItems(c);setCatalogue(availablePresets(c));setCatStatus('ready')}}).catch(()=>{if(current)setCatStatus('error')});return()=>{current=false}},[needsCatalogue,retry]);
   const matches=searchPresets(catalogue,search,style,type,filters,trackedIds),historyProps={hist,load,refresh,refreshing,refreshVersion,trendId,refreshMember};
   const visibleMatches=matches.slice(0,resultLimit);
   const rawMatches=searchActive?matchingItems(catalogItems,search,style,type,new Set(matches.flatMap(p=>p.set.items.map(i=>i.id))),filters,trackedIds):[];
   const showRaw=showItems||!matches.length,visibleRaw=showRaw?rawMatches.slice(0,itemLimit):[];
   const priceIds=searchActive?[...new Set([...visibleMatches.flatMap(p=>p.set.items.map(i=>i.id)),...visibleRaw.map(p=>p.item.id)])].sort((a,b)=>a-b):[],priceKey=priceIds.join(',');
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
   const refreshWithPreview=()=>{refresh();if(searchActive)setPriceRetry(()=>Date.now())};

   const toggle=id=>{if(popout){setExpanded(new Set());setPopupId(id);return}setExpanded(old=>{const n=new Set(compactWatch?[]:old);if(old.has(id))n.delete(id);else n.add(id);return n})};
   const switchView=v=>{setPopupId(null);setExpanded(new Set());setWatchView(v)};
   const togglePopout=()=>{setPopupId(null);setExpanded(new Set());setPopout(v=>!v)};
   const closePopup=()=>setPopupId(null);
   const toggleEditing=()=>{reorder.stop();closePopup();if(!editing){setSort('default');setExpanded(new Set())}else if(draft?.id)setDraft(null);setEditing(v=>!v)};
   const trackedItems=sets.flatMap(s=>s.items),guideChecked=Math.max(0,...trackedItems.map(i=>Number(i.lastUpdated)||0)),guidePartial=trackedItems.some(i=>!i.lastUpdated||guideChecked-Number(i.lastUpdated)>1000);
   const guideStatus=refreshing?'Checking guide prices…':guideChecked?'Guide checked: '+new Date(guideChecked).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(guidePartial?' (some older)':''):'Guide prices not checked';
   const partsById=new Map(sets.map(s=>[s.id,setParts(s)]));
   const views=new Map(sets.map(s=>[s.id,scopedSet(s,scopes[s.id],partsById.get(s.id))]));
   const trends=new Map(sets.map(s=>[s.id,setTrend(views.get(s.id),hist)]));
   const changeScope=(id,scope)=>setScopes(old=>({...old,[id]:scope}));
   const setChange=s=>trends.get(s.id)?.change??-1e12;
   const setPrice=s=>{const items=views.get(s.id).items,result=totals(items,quotes).guide;return result.count===items.length?result.sum:-1};
   const ordered=[...sets].sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='price'?setPrice(b)-setPrice(a):sort==='change'?setChange(b)-setChange(a):0);
   const open=id=>{if(popout){setExpanded(new Set());setPopupId(id)}else setExpanded(old=>new Set(compactWatch?[id]:[...old,id]))};
   const clearSearch=()=>{resetResults();setBrowse(false);setSearch('');setStyle('All styles');setType('All types')};
   const track=p=>{setNotice('');try{onSave(p.set);open(p.set.id);clearSearch()}catch(e){setNotice(e.message||'Unable to track set')}};
   const startCustom=(match,estimate)=>{const part=equipmentPart(match.item.name);clearSearch();setNotice('');setDraft({id:null,name:(part?titleCase(part.display)+' gear'+(part.variant?' '+part.variant:''):match.item.name).slice(0,80),query:part?.display||'',items:estimate.set.items})};
   const saveDraft=()=>{if(!draft)return;try{const id=draft.id||'custom:'+(window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)),set={...draft,id};onSave(set);open(id);setDraft(null);setNotice('');clearSearch()}catch(e){setNotice(e.message||'Unable to save set')}};
   const edit=set=>{closePopup();setDraft({id:set.id,name:set.name,items:set.items.map(i=>({...i}))});clearSearch();setNotice('')};
   const remove=set=>{if(!window.confirm('Remove "'+set.name+'" from your tracked equipment sets?'))return;onRemove(set.id);if(popupId===set.id)closePopup();setScopes(old=>{const next={...old};delete next[set.id];return next});setExpanded(old=>{const next=new Set(old);next.delete(set.id);return next});if(draft?.id===set.id)setDraft(null)};
   const cardProps=set=>({set,activeSet:views.get(set.id),parts:partsById.get(set.id),onScope:scope=>changeScope(set.id,scope),quotes,onToggle:()=>toggle(set.id),onOpen,onEdit:()=>edit(set),onDelete:()=>remove(set),historyProps,trend:trends.get(set.id)});
   const popupSet=popout&&!editing?sets.find(s=>s.id===popupId):null;
   return hs('div',{className:'q29-equipment-sets',children:[
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-add-panel q23-price-controls q29-set-controls','data-pinned':pinControls,children:[
     h(ControlsHead,{title:'Add equipment sets to track',count:sets.length,refreshing,refresh:refreshWithPreview,pinControls,setPinControls}),
     hs('div',{className:'q29-catalog-search',children:[hs('div',{className:'q29-search-input',children:[hs('svg',{className:'q29-search-icon',width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:[h('circle',{cx:11,cy:11,r:7}),h('path',{d:'m20 20-4-4'})]}),h('input',{value:search,placeholder:'Search equipment sets',autoComplete:'off',spellCheck:false,'aria-label':'Search equipment sets',onChange:e=>{resetResults();setSearch(e.target.value);setDraft(null)},onKeyDown:e=>{if(e.key==='Escape')clearSearch()}})]}),button('+ Custom set',()=>{setDraft({id:null,name:'',items:[]});clearSearch();setNotice('')},{disabled:sets.length>=MAX_SETS})]}),
     hs('div',{className:'q29-style-row',children:[
      h('div',{className:'q29-style-filters',role:'group','aria-label':'Combat style',children:styles.map(v=>button(v,()=>{resetResults();setStyle(v);setBrowse(true);setDraft(null)},{'aria-pressed':style===v&&(v!=='All styles'||searchActive),key:v}))}),
      button(hs('span',{className:'q29-filter-button-content',children:[h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':true,children:h('path',{d:'M4 7h16M4 17h16M9 4v6M15 14v6'})}), 'Filters'+(filterCount?' ('+filterCount+')':'')]}),()=>setFilterDraft(filters),{className:'q29-filter-button','aria-label':'Equipment filters'+(filterCount?' ('+filterCount+' active)':''),'aria-haspopup':'dialog','aria-pressed':filterCount>0,title:'Refine equipment results'})
     ]}),
     searchActive&&h('div',{className:'q29-type-filters',role:'group','aria-label':'Equipment type',children:types.map(v=>button(v,()=>{resetResults();setType(v);setBrowse(true);setDraft(null)},{'aria-pressed':type===v,key:v}))}),
     searchActive&&hs('div',{className:'q29-set-picker',children:[
      hs('div',{className:'q29-catalog-status',children:[h('small',{role:'status',children:catStatus==='loading'?'Loading equipment catalogue…':matches.length+' matching set'+(matches.length===1?'':'s')+(matches.length>resultLimit?' · showing '+resultLimit:'')}),button('Clear search',clearSearch)]}),
      catStatus==='error'&&hs('p',{className:'q29-set-status',children:['GE catalogue unavailable. Showing verified presets only. ',button('Retry',()=>setRetry(n=>n+1))]}),
      (previewFailed||liveError)&&hs('p',{className:'q29-set-status q29-preview-warning',children:[previewFailed?'Some GE prices are unavailable. ':null,liveError?(quoteReady?'Reported prices are cached. ':'Reported prices are unavailable. '):null,button('Retry prices',()=>setPriceRetry(()=>Date.now()))]}),
      matches.length?h('div',{className:'q29-catalog-results',children:[
       ...visibleMatches.map(p=>{const estimate=previewEstimate(p.set,previewRecords,known,quotes);return h(PreviewCard,{preset:p,estimate,quotes,quoteReady,quoteError:liveError,tracked:sets.some(s=>s.id===p.set.id),disabled:sets.length>=MAX_SETS,onTrack:()=>track({...p,set:estimate.set}),onOpen,records:previewRecords,historyProps,previewRefresh:priceRetry},p.id)}),
       matches.length>resultLimit&&button('Show more sets ('+(matches.length-resultLimit)+' remaining)',()=>setResultLimit(n=>n+RESULT_PAGE),{className:'q29-more-results'})
      ]}):catStatus!=='loading'&&h('p',{className:'q29-set-status',children:rawMatches.length?'No matching equipment group. Start a custom set with a matching GE item below.':'No matching tradeable sets. Try another search or create a custom set.'}),
      rawMatches.length>0&&hs('div',{className:'q29-raw-matches',children:[
       matches.length>0&&button((showRaw?'Hide':'Show')+' matching GE items ('+rawMatches.length+')',()=>setShowItems(v=>!v),{'aria-expanded':showRaw,className:'q29-more-results'}),
       showRaw&&h('div',{className:'q29-catalog-results',children:[
        ...visibleRaw.map(match=>{const i=match.item,set={id:'item:'+i.id,name:i.name,items:[{id:i.id,name:i.name,price:i.price||0,lastUpdated:0,kind:match.kind}]},p={id:set.id,name:i.name,style:match.style,type:match.kind==='weapons'?'Weapons':'Gear',source:'item',tier:match.tier,armourClass:match.armourClass,set},estimate=previewEstimate(set,previewRecords,known,quotes);return h(PreviewCard,{preset:p,estimate,quotes,quoteReady,quoteError:liveError,tracked:false,disabled:sets.length>=MAX_SETS,onTrack:()=>startCustom(match,estimate),onOpen,records:previewRecords,historyProps,previewRefresh:priceRetry},p.id)}),
        rawMatches.length>itemLimit&&button('Show more items ('+(rawMatches.length-itemLimit)+' remaining)',()=>setItemLimit(n=>n+ITEM_PAGE),{className:'q29-more-results'})
       ]})
      ]})
     ]}),
     draft&&h(Editor,{draft,setDraft,onSave:saveDraft,onCancel:()=>{setDraft(null);setNotice('')}}),
     notice&&h('p',{className:'q29-set-status q29-set-error',role:'alert',children:notice})
    ]}),
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-tracked-panel q29-set-tracked',children:[
     h(TrackedHead,{title:'Tracked Sets',count:sets.length,noun:'set',editing,onEdit:toggleEditing,guideStatus}),
     sets.length>0&&h(WatchToolbar,{editing,sort,setSort,refreshing,trendError:trackedItems.some(i=>hist[i.id]?.error),liveError,cachedQuotes:Object.keys(quotes).length>0,seriesError:false,compactWatch,setWatchView:switchView,popout,onTogglePopout:togglePopout}),
     sets.length?h('div',{ref:reorder.list,className:compactWatch?'q22-compact-grid q29-set-grid':'q29-set-list'+(editing?' q19-edit-list':''),'aria-label':compactWatch?'Compact tracked sets':'Tracked equipment sets',children:ordered.map(set=>h(SetCard,{...cardProps(set),expanded:!editing&&!popout&&expanded.has(set.id),editing,compact:compactWatch,reorder,popout},set.id))}):h('p',{className:'q29-set-empty',children:'No sets tracked yet. Search or select a combat style to find equipment.'})
    ]}),
    filterDraft&&h(FilterDialog,{draft:filterDraft,setDraft:setFilterDraft,onClose:()=>setFilterDraft(null),onApply:()=>{const f=normalizeFilters(filterDraft);setSavedFilters(f);setFilterDraft(null);resetResults();setBrowse(true);setDraft(null)},count:searchPresets(catalogue,search,style,type,filterDraft,trackedIds).length,loading:catStatus!=='ready'}),
    popupSet&&h(SetDialog,{card:cardProps(popupSet),onClose:closePopup},popupSet.id)
   ]});
  };
 }
 window.RS3EquipmentSets={presets,discoverSets,equipmentPart,matchingItems,cleanSet,sanitizeSets,validSets,allItems,mergeSet,totals,resolvePreset,availablePresets,searchPresets,normalizeFilters,activeFilterCount,conditionOf,combineGuide,combineTrades,setTrend,itemKind,setArmourClass,setParts,scopedSet,artworkLayout,createPreviewPriceLoader,createPreviewHistoryLoader,previewEstimate,createComponent};
})();
