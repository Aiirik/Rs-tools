(() => {
  const origin='https://rs-tools.aiirik.workers.dev', key='rs-tools-google-session-v1', ownerKey='rs-tools-local-account-v1';
  const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
  const session=()=>{const s=read();return s?.expires>Date.now()&&/^[a-f0-9]{64}$/.test(s.token)?s:null};
  let config,loading,initialized=false,notice='';
  async function request(path,body,token){
    const r=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
    const d=await r.json();if(!r.ok)throw Error(d.error||'Account service unavailable');return d;
  }
  const getConfig=()=>loading||(loading=request('/api/auth/config').then(d=>(config=d)).catch(e=>{loading=null;throw e}));
  async function accept(response){
    try{
      const s=await request('/api/auth/google',{credential:response.credential});
      const owner=localStorage.getItem(ownerKey);
      if(owner&&owner!==s.sub){await request('/api/auth/logout',{},s.token).catch(()=>{});throw Error('This browser contains another account’s local data. Use a separate browser profile to sign in with a different account.')}
      if(!owner&&!confirm('Connect this browser’s existing RS3 Tools data to your Google account?')){await request('/api/auth/logout',{},s.token).catch(()=>{});return}
      localStorage.setItem(ownerKey,s.sub);localStorage.setItem(key,JSON.stringify(s));
      localStorage.removeItem('runeNameForge.workerConnection.v1');localStorage.removeItem('rs-tools-sync-baseline-v1');
      await window.RS3Sync?.sync();location.reload();
    }catch(e){notice=e.message;renderAll()}
  }
  async function logout(){
    const s=session();if(s){await window.RS3Sync?.sync(false);await request('/api/auth/logout',{},s.token).catch(()=>{});}
    localStorage.removeItem(key);window.google?.accounts?.id?.disableAutoSelect();location.reload();
  }
  let script;
  function loadGoogle(){return script||(script=new Promise((resolve,reject)=>{if(window.google?.accounts?.id){resolve();return}const el=document.createElement('script');el.src='https://accounts.google.com/gsi/client';el.async=true;el.onload=resolve;el.onerror=()=>reject(Error('Google sign-in could not load'));document.head.append(el)}))}
  async function mount(el){
    if(!el||el.dataset.accountMounted)return;el.dataset.accountMounted='1';
    const status=document.createElement('p');status.className='rs-account-description';el.append(status);
    try{
      const cfg=await getConfig();
      if(!cfg.clientId){status.textContent='Google sign-in is awaiting administrator setup.';return}
      if(session()){status.textContent='Signed in with Google. '+(notice||'Your saved data can sync across devices.');const b=document.createElement('button');b.type='button';b.textContent='Sign out';b.className='rs-account-action';b.onclick=logout;el.append(b);return}
      status.textContent=notice||'Sign in to sync your saved data and access live name tools.';
      await loadGoogle();if(!initialized){google.accounts.id.initialize({client_id:cfg.clientId,callback:accept,auto_select:false});initialized=true}
      const holder=document.createElement('div');holder.className='rs-account-login';el.append(holder);google.accounts.id.renderButton(holder,{theme:'outline',size:'large',text:'signin_with',shape:'rectangular'});
    }catch(e){status.textContent=e.message}
  }
  function renderAll(){document.querySelectorAll('[data-rs-google-account]').forEach(el=>{el.replaceChildren();delete el.dataset.accountMounted;void mount(el)})}
  window.RS3Account={session,token:()=>session()?.token||'',mount,logout,config:getConfig};
  function updateBadge(){
    const b=document.getElementById('rs-global-account');if(!b)return;
    const signed=!!session(),status=window.RS3Sync?.status()||'',live=signed&&status.startsWith('Cloud synced');
    const label=!signed?'Sign in with Google':live?'Live connected':status.startsWith('Sync:')?'Sync unavailable':'Signed in · syncing';
    if(b.textContent!==label)b.textContent=label;
    b.dataset.connected=String(live);b.title=status||'Manage Google account';b.setAttribute('aria-label',label+' — account settings');
  }
  window.addEventListener('rs-tools-sync-status',updateBadge);
  window.addEventListener('storage',updateBadge);
  function scan(){
    updateBadge();
    const headings=[...document.querySelectorAll('#root h2')];const settings=headings.find(e=>e.textContent.trim()==='Settings');
    if(settings&&!settings.parentElement.querySelector('[data-rs-google-account]')){
      const card=document.createElement('section');card.className='bg-rs3-panel rounded-lg rs-account-card';const h=document.createElement('h3');h.className='text-lg font-semibold';h.textContent='Google account';const box=document.createElement('div');box.dataset.rsGoogleAccount='';card.append(h,box);settings.after(card);void mount(box);
    }
  }
  window.addEventListener('DOMContentLoaded',()=>{const root=document.getElementById('root');if(root)new MutationObserver(scan).observe(root,{childList:true,subtree:true});scan()});
})();