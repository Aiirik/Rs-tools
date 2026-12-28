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
 const normalize=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 function cleanSet(set){
  if(!set||typeof set.id!=='string'||!set.id||set.id.length>100||typeof set.name!=='string'||!set.name.trim()||set.name.length>80||!Array.isArray(set.items)||!set.items.length||set.items.length>MAX_ITEMS)return null;
  const seen=new Set(),items=[];
  for(const i of set.items){
   if(!i||!Number.isSafeInteger(i.id)||i.id<=0||typeof i.name!=='string'||!i.name.trim()||i.name.length>200||seen.has(i.id))return null;
   seen.add(i.id);items.push({id:i.id,name:i.name,price:positive(i.price)?i.price:0,lastUpdated:positive(i.lastUpdated)?i.lastUpdated:0});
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
 async function resolvePreset(p,getCatalog){
  let catalog=null;if(p.items.some(i=>!i.id))catalog=await getCatalog();
  const items=p.items.map(i=>{
   if(i.id)return {...i,price:0,lastUpdated:0};
   const matches=catalog.filter(c=>normalize(c.name)===normalize(i.name));
   if(matches.length!==1)throw Error('Could not uniquely match '+i.name+' in the GE catalogue. Try a custom set.');
   return {id:matches[0].id,name:matches[0].name,price:0,lastUpdated:0};
  });
  const result=cleanSet({id:'preset:'+p.id,name:p.name,items});if(!result)throw Error('Invalid preset');return result;
 }
 function createComponent({React,jsx:runtime,exact,fmt,age,WikiIcon,find,getCatalog}){
  const {useState,useEffect,useRef}=React,{jsx:h,jsxs:hs}=runtime;
  const button=(label,onClick,props={})=>h('button',{type:'button',onClick,...props,children:label});
  const money=n=>positive(n)?exact(n):'—';
  function Total({label,metric,count,kind}){
   const missing=metric.count!==count;
   return hs('span',{className:'q29-set-total q29-'+kind,children:[
    h('span',{children:label}),
    h('strong',{title:metric.count?exact(metric.sum):'No quote available',children:metric.count?fmt(metric.sum)+' GP':'—'}),
    h('small',{children:missing?(metric.count?metric.count+'/'+count+' priced · partial':'No prices'):exact(metric.sum)})
   ]});
  }
  function SetCard({set,quotes,expanded,onToggle,onOpen,onEdit,onDelete}){
   const sum=totals(set.items,quotes),last=Math.max(0,...set.items.map(i=>i.lastUpdated||0)),stale=set.items.some(i=>!i.lastUpdated||last-i.lastUpdated>1000);
   return hs('article',{className:'q29-set-card',children:[
    hs('button',{type:'button',className:'q29-set-summary','aria-expanded':expanded,onClick:onToggle,children:[
     hs('span',{className:'q29-set-identity',children:[h('span',{className:'q29-set-icon-stack','aria-hidden':true,children:set.items.slice(0,3).map(i=>h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,width:25,height:25,alt:'',loading:'lazy',onError:e=>{e.currentTarget.hidden=true}},i.id))}),hs('span',{className:'q29-set-name',children:[h('strong',{children:set.name}),h('small',{children:set.items.length+' items'})]})]}),
     hs('span',{className:'q29-set-totals',children:[h(Total,{label:'GE guide total',metric:sum.guide,count:set.items.length,kind:'guide'}),h(Total,{label:'Instant buy total',metric:sum.buy,count:set.items.length,kind:'buy'}),h(Total,{label:'Instant sell total',metric:sum.sell,count:set.items.length,kind:'sell'})]}),
     h('span',{className:'q29-set-chevron','aria-hidden':true,children:expanded?'▲':'▼'})
    ]}),
    expanded&&hs('div',{className:'q29-set-details',children:[
     hs('div',{className:'q29-set-detail-bar',children:[h('small',{children:last?'Guide checked '+new Date(last).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(stale?' · some older or unavailable':''):'Guide prices not checked'}),hs('div',{className:'q29-set-actions',children:[button('Edit set',onEdit),button('Remove set',onDelete,{className:'q29-set-remove'})]})]}),
     h('div',{className:'q29-member-list',children:set.items.map(i=>{const q=quotes[i.id]||{};return hs('div',{className:'q29-member',children:[
      hs('div',{className:'q29-member-identity',children:[h(WikiIcon,{item:i,size:28}),button(i.name,()=>onOpen(i),{className:'q29-member-open',title:'Open item details for '+i.name})]}),
      hs('div',{className:'q29-member-prices',children:[hs('div',{children:[h('small',{children:'GE guide'}),h('strong',{children:money(i.price)})]}),hs('div',{className:'q29-buy',children:[h('small',{children:'Instant buy'}),h('strong',{children:money(q.high)}),q.highTime?h('small',{title:new Date(q.highTime).toLocaleString(),children:age(q.highTime)}):null]}),hs('div',{className:'q29-sell',children:[h('small',{children:'Instant sell'}),h('strong',{children:money(q.low)}),q.lowTime?h('small',{title:new Date(q.lowTime).toLocaleString(),children:age(q.lowTime)}):null]})]})
     ]},i.id)})}),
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
    draft.items.length>0?h('div',{className:'q29-set-draft-list',children:draft.items.map(i=>hs('div',{children:[h('img',{src:'https://services.runescape.com/m=itemdb_rs/obj_sprite.gif?id='+i.id,alt:'',width:24,height:24}),h('span',{children:i.name}),button('×',()=>setDraft(old=>({...old,items:old.items.filter(x=>x.id!==i.id)})),{'aria-label':'Remove '+i.name+' from draft',title:'Remove '+i.name})]},i.id))}):h('p',{className:'q29-set-status',children:'No items in this set yet.'}),
    hs('div',{className:'q29-set-actions',children:[h('span',{className:'q29-set-status',children:draft.items.length+' items'}),button('Save set',onSave,{className:'q29-set-primary',disabled:!draft.name.trim()||!draft.items.length})]})
   ]});
  }
  return function EquipmentSets({sets,quotes={},refreshing,refresh,onOpen,onSave,onRemove,pinControls,setPinControls,liveError}){
   const [picker,setPicker]=useState(sets.length===0),[search,setSearch]=useState(''),[draft,setDraft]=useState(null),[notice,setNotice]=useState(''),[adding,setAdding]=useState(null),[expanded,setExpanded]=useState(()=>new Set());
   const tokens=normalize(search).split(' ').filter(Boolean),matches=presets.filter(p=>tokens.every(t=>normalize(p.name+' '+p.tags).includes(t)));
   const toggle=id=>setExpanded(old=>{const n=new Set(old);n.has(id)?n.delete(id):n.add(id);return n});
   const open=id=>setExpanded(old=>new Set([...old,id]));
   const track=async p=>{if(adding)return;setNotice('');setAdding(p.id);try{const set=await resolvePreset(p,getCatalog);onSave(set);open(set.id);setPicker(false);setSearch('')}catch(e){setNotice(e.message||'Unable to track set')}finally{setAdding(null)}};
   const saveDraft=()=>{if(!draft)return;try{const id=draft.id||'custom:'+(window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)),set={...draft,id};onSave(set);open(id);setDraft(null);setNotice('');setPicker(false)}catch(e){setNotice(e.message||'Unable to save set')}};
   const edit=set=>{setDraft({id:set.id,name:set.name,items:set.items.map(i=>({...i}))});setPicker(false);setNotice('')};
   const remove=set=>{if(!window.confirm('Remove "'+set.name+'" from your tracked equipment sets?'))return;onRemove(set.id);setExpanded(old=>{const next=new Set(old);next.delete(set.id);return next});if(draft?.id===set.id)setDraft(null)};
   return hs('div',{className:'q29-equipment-sets',children:[
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-add-panel q23-price-controls q29-set-controls','data-pinned':pinControls&&!picker&&!draft,children:[
     hs('div',{className:'q23-price-controls-head',children:[h('h3',{className:'text-lg font-semibold',children:'Track equipment sets'}),hs('div',{className:'q23-price-actions',children:[button(refreshing?'Refreshing…':'Refresh all',refresh,{disabled:refreshing||sets.length===0,className:'q23-refresh-all'}),button(pinControls?'Unpin controls':'Pin controls',()=>setPinControls(v=>!v),{'aria-pressed':pinControls,className:'q29-pin-button'})]})]}),
     hs('div',{className:'q29-set-actions',children:[button(picker?'Close presets':'+ Track set',()=>{setPicker(v=>!v);setDraft(null);setNotice('')},{className:'q29-set-primary','aria-expanded':picker}),button('+ Custom set',()=>{setDraft({id:null,name:'',items:[]});setPicker(false);setNotice('')},{disabled:sets.length>=MAX_SETS})]}),
     picker&&hs('div',{className:'q29-set-picker',children:[h('input',{value:search,placeholder:'Search sets (e.g. T95 necro)',autoComplete:'off','aria-label':'Search equipment sets',onChange:e=>setSearch(e.target.value)}),matches.length?h('div',{className:'q29-preset-list',children:matches.map(p=>{const tracked=sets.some(s=>s.id==='preset:'+p.id);return hs('button',{type:'button',disabled:tracked||!!adding||sets.length>=MAX_SETS,onClick:()=>track(p),children:[hs('span',{children:[h('strong',{children:p.name}),h('small',{children:p.items.length+' items'})]}),h('span',{className:'q29-preset-add',children:tracked?'Tracked':adding===p.id?'Adding…':'+ Track'})]},p.id)})}):h('p',{className:'q29-set-status',children:'No matching presets. Create a custom set to choose individual items.'})]}),
     draft&&h(Editor,{draft,setDraft,onSave:saveDraft,onCancel:()=>{setDraft(null);setNotice('')}}),
     notice&&h('p',{className:'q29-set-status q29-set-error',role:'alert',children:notice})
    ]}),
    hs('div',{className:'bg-rs3-panel rounded-lg p-6 q22-tracked-panel q29-set-tracked',children:[
     hs('div',{className:'q29-set-list-head',children:[h('h3',{className:'text-lg font-semibold',children:'Tracked sets'}),h('span',{className:'q29-set-status',children:sets.length+' set'+(sets.length===1?'':'s')})]}),
     liveError&&h('p',{className:'q29-set-status',role:'status',children:liveError}),
     sets.length?h('div',{className:'q29-set-list',children:sets.map(set=>h(SetCard,{set,quotes,expanded:expanded.has(set.id),onToggle:()=>toggle(set.id),onOpen,onEdit:()=>edit(set),onDelete:()=>remove(set)},set.id))}):h('p',{className:'q29-set-empty',children:'No sets tracked yet. Choose a preset above or create your own.'})
    ]})
   ]});
  };
 }
 window.RS3EquipmentSets={presets,cleanSet,sanitizeSets,validSets,allItems,mergeSet,totals,resolvePreset,createComponent};
})();
