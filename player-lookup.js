(() => {
const key='rs3-player-lookup-v1',api='https://rs-tools.aiirik.workers.dev';
const fmt=n=>Number.isFinite(n)&&n>=0?n.toLocaleString():'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{const d=JSON.parse(localStorage.getItem(key));return {last:typeof d?.last==='string'?d.last:'',favorites:Array.isArray(d?.favorites)?d.favorites.filter(n=>typeof n==='string').slice(0,50):[]}}catch{return {last:'',favorites:[]}}};
function mount(host){
 let saved=read(),name='',data=null,view='skills',controller,seq=0,questData=null;
 host.innerHTML='<h2 class="rs-player-title">Player Lookup</h2><form class="rs-player-search"><input aria-label="RuneScape player name" placeholder="Enter a player name" maxlength="12" required><button type="submit">Search</button><button type="button" data-favorite disabled>☆ Save</button></form><div class="rs-player-favorites"></div><p class="rs-player-status" role="status"></p><div class="rs-player-overview"></div><div class="rs-player-tabs" hidden><button data-view="skills">Skills</button><button data-view="activities">Activities</button><button data-view="quests">Quests</button></div><div class="rs-player-results"></div>';
 const $=s=>host.querySelector(s),input=$('input'),status=$('.rs-player-status'),results=$('.rs-player-results'),overview=$('.rs-player-overview'),favorite=$('[data-favorite]'),tabs=$('.rs-player-tabs');
 function persist(){localStorage.setItem(key,JSON.stringify(saved))}
 function favorites(){const box=$('.rs-player-favorites');box.innerHTML=saved.favorites.map(n=>'<button type="button" data-name="'+esc(n)+'">'+esc(n)+'</button>').join('');box.querySelectorAll('button').forEach(b=>b.onclick=()=>{input.value=b.dataset.name;void lookup(b.dataset.name)});favorite.textContent=saved.favorites.some(n=>n.toLowerCase()===name.toLowerCase())?'★ Saved':'☆ Save';favorite.disabled=!data}
 favorite.onclick=()=>{if(!data)return;const exists=saved.favorites.some(n=>n.toLowerCase()===name.toLowerCase());saved.favorites=exists?saved.favorites.filter(n=>n.toLowerCase()!==name.toLowerCase()):[name,...saved.favorites].slice(0,50);persist();favorites()};
 async function fetchData(n,v,signal){
 const token=window.RS3Account?.token();if(!token)throw Error('Sign in with Google in Settings to look up players.');
 const r=await fetch(api+'/api/player-stats?'+new URLSearchParams({name:n,view:v}),{headers:{Authorization:'Bearer '+token},signal,credentials:'omit'});const d=await r.json();if(!r.ok)throw Error(d.error||'Player lookup unavailable');return d;
 }
 function table(headers,rows){return '<div class="rs-player-table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
 async function render(){
 if(!data)return;const id=seq;tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 if(view==='skills'){results.innerHTML=table(['Skill','Level','XP','Rank'],data.skills.filter(s=>s.id!==0).map(s=>[s.name,fmt(s.level),fmt(s.xp),s.rank>0?fmt(s.rank):'Unranked']));return}
 if(view==='activities'){results.innerHTML=table(['Activity','Score','Rank'],(data.activities||[]).filter(s=>s.rank>0||s.score>0).map(s=>[s.name,fmt(s.score),s.rank>0?fmt(s.rank):'Unranked']));return}
 results.textContent='Loading quests…';
 try{const d=questData||await fetchData(name,'quests',controller.signal);if(id!==seq||view!=='quests')return;questData=d;const rows=Object.values(d.quests);results.innerHTML='<p class="rs-player-quest-summary">'+fmt(d.qp)+' / '+fmt(d.qp_max)+' quest points · '+rows.filter(q=>q.status==='COMPLETED').length+' completed</p>'+table(['Quest','Progress','QP'],rows.sort((a,b)=>String(a.title).localeCompare(String(b.title))).map(q=>[q.title,String(q.status).replaceAll('_',' ').toLowerCase(),fmt(q.qp)]))}
 catch(e){if(id===seq&&view==='quests')results.textContent=e.message}
 }
 async function lookup(n){
 n=n.trim();if(!/^[a-z0-9]+(?:[ _-][a-z0-9]+)*$/i.test(n)||n.length>12){status.textContent='Enter a valid RuneScape name.';return}
 controller?.abort();controller=new AbortController();const id=++seq;data=null;questData=null;favorite.disabled=true;tabs.hidden=true;overview.replaceChildren();results.replaceChildren();status.textContent='Looking up '+n+'…';
 try{const d=await fetchData(n,'skills',controller.signal);if(id!==seq||!host.isConnected)return;data=d;name=d.name;input.value=name;saved.last=name;persist();favorites();const overall=d.skills.find(s=>s.id===0)||{};overview.innerHTML='<div><strong>'+esc(name)+'</strong><small>RuneScape 3 · Official HiScores</small></div>'+[['Total level',overall.level],['Total XP',overall.xp],['Overall rank',overall.rank]].map(([label,val])=>'<div><small>'+label+'</small><strong>'+fmt(val)+'</strong></div>').join('');status.textContent='Retrieved '+new Date(d.fetchedAt||Date.now()).toLocaleString()+' · HiScores update after game synchronization.';tabs.hidden=false;view='skills';void render()}
 catch(e){if(id===seq&&e.name!=='AbortError')status.textContent=e.message}
 }
 host.querySelector('form').onsubmit=e=>{e.preventDefault();void lookup(input.value)};tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{view=b.dataset.view;void render()});favorites();input.value=saved.last;if(saved.last&&window.RS3Account?.token())void lookup(saved.last);else if(!window.RS3Account?.token())status.textContent='Sign in with Google in Settings to use live player lookup.';
 return ()=>{seq++;controller?.abort()};
}
window.RS3PlayerLookup={mount};
})();