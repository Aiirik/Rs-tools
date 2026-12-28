(() => {
const key='rs3-player-lookup-v1',api='https://rs-tools.aiirik.workers.dev';
const fmt=n=>Number.isFinite(n)&&n>=0?n.toLocaleString():'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{const d=JSON.parse(localStorage.getItem(key));return {last:typeof d?.last==='string'?d.last:'',favorites:Array.isArray(d?.favorites)?d.favorites.filter(n=>typeof n==='string').slice(0,50):[],compact:d?.compact===true}}catch{return {last:'',favorites:[],compact:false}}};
function combat(skills){
 const levels=Object.fromEntries(skills.map(s=>[String(s.name).toLowerCase(),s.level]));
 const v=k=>Number.isFinite(levels[k])&&levels[k]>0?levels[k]:null;
 const a=v('attack'),str=v('strength'),m=v('magic'),r=v('ranged'),n=v('necromancy'),d=v('defence'),c=v('constitution')??v('hitpoints'),p=v('prayer'),sum=v('summoning');
 if([a,str,m,r,n,d,c,p,sum].some(x=>x===null))return null;
 return Math.floor((1.3*Math.max(a+str,2*m,2*r,2*n)+d+c+Math.floor(p/2)+Math.floor(sum/2))/4);
}
function mount(host){
 let saved=read(),name='',data=null,view='skills',controller,seq=0,questData=null,eventData=null,rendered=null;
 host.innerHTML='<div class="rs-player-heading"><h2 class="rs-player-title">Player Lookup</h2><button type="button" data-compact aria-pressed="false">Compact view</button></div><form class="rs-player-search"><input aria-label="RuneScape player name" placeholder="Enter a player name" maxlength="12" required><button type="submit">Search</button><button type="button" data-favorite disabled>☆ Save</button><button type="button" data-refresh disabled title="Refresh current player data" aria-label="Refresh current player data"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 4v7h-7"/></svg><span>Refresh</span></button></form><div class="rs-player-favorites"></div><p class="rs-player-status" role="status"></p><div class="rs-player-overview"></div><div class="rs-player-tabs" hidden><button data-view="skills">Skills</button><button data-view="activities">Activities</button><button data-view="events">Recent activity</button><button data-view="quests">Quests</button></div><div class="rs-player-results"></div>';
 const $=s=>host.querySelector(s),input=$('input'),status=$('.rs-player-status'),results=$('.rs-player-results'),overview=$('.rs-player-overview'),favorite=$('[data-favorite]'),tabs=$('.rs-player-tabs'),refresh=$('[data-refresh]'),compact=$('[data-compact]');
 function persist(){localStorage.setItem(key,JSON.stringify(saved));window.RS3Sync?.queue?.()}
 function updateDensity(){
  results.classList.toggle('rs-player-compact',saved.compact);
  compact.setAttribute('aria-pressed',String(saved.compact));
  compact.title=saved.compact?'Switch results to table view':'Switch results to a compact grid';
 }
 compact.onclick=()=>{saved.compact=!saved.compact;updateDensity();persist();if(rendered)drawResults()};
 updateDensity();
 function isFavorite(n){return saved.favorites.some(f=>f.toLowerCase()===n.toLowerCase())}
 function removeFavorite(n){
  if(!isFavorite(n)||!window.confirm('Remove "'+n+'" from your saved players?'))return false;
  saved.favorites=saved.favorites.filter(f=>f.toLowerCase()!==n.toLowerCase());persist();favorites();return true;
 }
 function favorites(){
  const box=$('.rs-player-favorites');
  box.innerHTML=saved.favorites.map(n=>'<span class="rs-player-favorite-chip"><button type="button" data-name="'+esc(n)+'"'+(data&&n.toLowerCase()===name.toLowerCase()?' aria-current="true"':'')+'>'+esc(n)+'</button><button type="button" class="rs-player-favorite-remove" data-remove-name="'+esc(n)+'" aria-label="Remove '+esc(n)+' from saved players" title="Remove '+esc(n)+' from saved players">×</button></span>').join('');
  box.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>{input.value=b.dataset.name;void lookup(b.dataset.name)});
  box.querySelectorAll('[data-remove-name]').forEach((b,index)=>b.onclick=()=>{
   if(!removeFavorite(b.dataset.removeName))return;
   const remaining=box.querySelectorAll('[data-remove-name]');
   (remaining[Math.min(index,remaining.length-1)]||input).focus();
  });
  const exists=!!data&&isFavorite(name);
  favorite.textContent=exists?'★ Saved':'☆ Save';favorite.title=exists?'Remove from saved players':'Save this player';
  favorite.setAttribute('aria-pressed',String(exists));favorite.disabled=!data;
 }
 favorite.onclick=()=>{if(!data)return;if(isFavorite(name)){removeFavorite(name);return}saved.favorites=[name,...saved.favorites].slice(0,50);persist();favorites()};
 async function fetchData(n,v,signal,force=false){
 const token=window.RS3Account?.token();if(!token)throw Error('Sign in with Google in Settings to look up players.');
 const r=await fetch(api+'/api/player-stats?'+new URLSearchParams({name:n,view:v,...(force?{refresh:'1'}:{})}),{headers:{Authorization:'Bearer '+token},signal,credentials:'omit'});const d=await r.json();if(!r.ok)throw Error(d.error||'Player lookup unavailable');return d;
 }
 function skillLabel(c){return '<span class="rs-skill-label"><img class="rs-skill-icon" width="20" height="20" alt="" loading="lazy" src="https://runescape.wiki/images/'+encodeURIComponent((['runecraft','runecrafting'].includes(String(c).toLowerCase().replace(/[^a-z]/g,''))?'Runecrafting':String(c).toLowerCase()==='hitpoints'?'Constitution':String(c))+'-icon.png')+'"><span>'+esc(String(c).toLowerCase()==='hitpoints'?'Constitution':String(c).toLowerCase()==='runecraft'?'Runecrafting':c)+'</span></span>'}
 function table(headers,rows,skillIcons=false){return '<div class="rs-player-table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((c,i)=>'<td>'+(skillIcons&&i===0?skillLabel(c):esc(c))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
 function resultGrid(headers,rows,kind,skillIcons){
  if(!rows.length)return '<p class="rs-player-empty">No results.</p>';
  return '<div class="rs-player-result-grid rs-player-result-grid--'+kind+'" role="list">'+rows.map(row=>{
   const title=skillIcons?skillLabel(row[0]):esc(row[0]);
   const details=row.slice(1).map((value,i)=>'<dt>'+esc(headers[i+1])+'</dt><dd>'+esc(value)+'</dd>').join('');
   return '<div class="rs-player-result-cell" role="listitem"><div class="rs-player-result-name">'+title+'</div><dl class="rs-player-result-details">'+details+'</dl></div>';
  }).join('')+'</div>';
 }
 function drawResults(){
  if(!rendered)return;
  const {headers,rows,kind,skillIcons,summary}=rendered;
  results.innerHTML=summary+(saved.compact?resultGrid(headers,rows,kind,skillIcons):table(headers,rows,skillIcons));
  results.querySelectorAll('.rs-skill-icon').forEach(img=>{img.onerror=()=>{if(!img.dataset.fallback){img.dataset.fallback='1';img.src='https://raw.githubusercontent.com/slaytr/jax/main/assets/icons/'+encodeURIComponent(img.closest('.rs-skill-label').textContent.trim().toLowerCase().replace(/[^a-z]/g,''))+'.png'}else img.style.visibility='hidden'}});
 }
 function showRows(headers,rows,{skillIcons=false,summary=''}={}){
  rendered={headers,rows,kind:view,skillIcons,summary};drawResults();
 }
 async function render(){
 if(!data)return;rendered=null;const id=seq;tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 if(view==='events'){
 results.textContent='Loading recent activity…';
 try{const d=eventData||await fetchData(name,'events',controller.signal);if(id!==seq||view!=='events')return;eventData=d;if(d.events.length)showRows(['Activity','Date'],d.events.map(e=>[e.text||e.details,new Date(e.date).toLocaleString()]));else results.textContent='No public recent activity.'}catch(e){if(id===seq&&view==='events')results.textContent=e.message}return;
 }
 if(view==='skills'){showRows(['Skill','Level','XP','Rank'],data.skills.filter(s=>s.id!==0).map(s=>[s.name,fmt(s.level),fmt(s.xp),s.rank>0?fmt(s.rank):'Unranked']),{skillIcons:true});return}
 if(view==='activities'){showRows(['Activity','Score','Rank'],(data.activities||[]).filter(s=>s.rank>0||s.score>0).map(s=>[s.name,fmt(s.score),s.rank>0?fmt(s.rank):'Unranked']));return}
 results.textContent='Loading quests…';
 try{const d=questData||await fetchData(name,'quests',controller.signal);if(id!==seq||view!=='quests')return;questData=d;const rows=Object.values(d.quests);const summary='<p class="rs-player-quest-summary">'+fmt(d.qp)+' / '+fmt(d.qp_max)+' quest points · '+rows.filter(q=>q.status==='COMPLETED').length+' completed</p>';showRows(['Quest','Progress','QP'],rows.sort((a,b)=>String(a.title).localeCompare(String(b.title))).map(q=>[q.title,String(q.status).replaceAll('_',' ').toLowerCase(),fmt(q.qp)]),{summary})}
 catch(e){if(id===seq&&view==='quests')results.textContent=e.message}
 }
 async function lookup(n,force=false){
 n=n.trim();if(!/^[a-z0-9]+(?:[ _-][a-z0-9]+)*$/i.test(n)||n.length>12){status.textContent='Enter a valid RuneScape name.';return}
 controller?.abort();controller=new AbortController();const id=++seq;const previousView=force?view:'skills';refresh.disabled=true;refresh.setAttribute('aria-busy','true');data=null;questData=null;eventData=null;rendered=null;favorites();tabs.hidden=true;overview.replaceChildren();results.replaceChildren();status.textContent=(force?'Refreshing ':'Looking up ')+n+'…';
 try{const d=await fetchData(n,'skills',controller.signal,force);if(id!==seq||!host.isConnected)return;data=d;name=d.name;input.value=name;saved.last=name;persist();favorites();const overall=d.skills.find(s=>s.id===0)||{};overview.innerHTML='<div class="rs-player-identity"><img class="rs-player-avatar" alt="" referrerpolicy="no-referrer" src="https://secure.runescape.com/m=avatar-rs/'+encodeURIComponent(name)+'/chat.png"><div><strong>'+esc(name)+'</strong><small data-clan>Clan: checking…</small><small>RuneScape 3 · Official HiScores</small></div></div><div class="rs-player-metrics">'+[['Combat level',combat(d.skills)],['Total level',overall.level],['Total XP',overall.xp],['Overall rank',overall.rank]].map(([label,val])=>'<div class="rs-player-metric"><small>'+label+'</small><strong>'+fmt(val)+'</strong></div>').join('')+'</div>';
 const avatar=overview.querySelector('img');avatar.onerror=()=>{avatar.hidden=true};
 const fetched=new Date(d.fetchedAt||Date.now());const updateLabel=()=>{const mins=Math.max(0,Math.floor((Date.now()-fetched.getTime())/60000));status.textContent='Last fetched '+(mins===0?'just now':mins+' min ago')+' · '+fetched.toLocaleString()+' · Game updates on logout or world hop.'};updateLabel();
 tabs.hidden=false;view=previousView;void render();
 void (async()=>{try{await new Promise(r=>setTimeout(r,650));if(id!==seq)return;const details=await fetchData(name,'details',controller.signal,force);if(id===seq)overview.querySelector('[data-clan]').textContent=details.clan?'Clan: '+details.clan:'No clan listed'}catch{if(id===seq)overview.querySelector('[data-clan]').textContent='Clan unavailable'}})()}
 catch(e){if(id===seq&&e.name!=='AbortError')status.textContent=e.message}
 finally{if(id===seq){refresh.disabled=!name;refresh.removeAttribute('aria-busy')}}
 }
 refresh.onclick=()=>{if(name)void lookup(name,true)};
 host.querySelector('form').onsubmit=e=>{e.preventDefault();void lookup(input.value)};tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{view=b.dataset.view;void render()});favorites();input.value=saved.last;if(saved.last&&window.RS3Account?.token())void lookup(saved.last);else if(!window.RS3Account?.token())status.textContent='Sign in with Google in Settings to use live player lookup.';
 return ()=>{seq++;controller?.abort()};
}
window.RS3PlayerLookup={mount};
})();
