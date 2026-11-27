'use strict';

(() => {
  const C = Object.assign({siteName:'BobbyBoJangles Challenge List',shortName:'BOBBYBOJANGLES CHALLENGE LIST',brandName:'BobbyBoJangles',brandSubtitle:'CHALLENGE LIST',ownerName:'Ch4nlax',discordUsername:'xgj7',description:'A Geometry Dash community ranking.',sheetId:'',sheetGid:'0',mainListEndsAt:75,extendedListEndsAt:150,enableDemoIfSheetUnavailable:false,automaticRefreshMinutes:5}, window.CHALLENGE_SITE_CONFIG || {});
  const SHEET_URL = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/edit#gid=${encodeURIComponent(C.sheetGid)}`;
  let levels = [], currentFilter = 'main', selectedId = null, activePage = 'rankings', isDemo = false, lastLoad = null, loadTimer = null;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const text = (node, v) => { node.textContent = String(v ?? ''); return node; };
  const el = (tag, className, content) => { const node = document.createElement(tag); if (className) node.className = className; if (content != null) text(node, content); return node; };
  const clean = (s) => String(s ?? '').trim();
  const norm = (s) => clean(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const safeLink = (raw) => { try { const u=new URL(clean(raw)); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  const words = (s) => String(s ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const fmt = (n) => Number(n || 0).toLocaleString();
  const aliases = {
    rank:['rank','ranking','position','pos','place','number','#','placement'],
    name:['name','level','levelname','challenge','challengename','title'],
    creator:['creator','createdby','publisher','publishedby','author','builder','madeby','host'],
    verifier:['verifier','verifiedby','verificationby','firstvictor','verified','verifiername'],
    video:['video','videolink','youtube','youtubeurl','verificationvideo','verificationlink','showcase','showcaselink','proof','link','url'],
    id:['id','levelid','gdlevelid','gameid','geometrydashid'],
    description:['description','notes','note','details','comment','comments','extra','otherinfo'],
    difficulty:['difficulty','tier','rating'],
    status:['status','section','list','listsection','category','type'],
    records:['records','record','victors','victor','completions','completion','beatenby'],
    thumbnail:['thumbnail','image','imageurl','picture','screenshot'],
    points:['points','score','listpoints']
  };
  function headerField(s) { const n=norm(s); return Object.keys(aliases).find(k=>aliases[k].includes(n)) || null; }
  function pickHeaders(values) { return values.filter(v=>headerField(v)).length; }
  function vCell(cell) { if(cell==null) return ''; if (typeof cell==='object' && 'v' in cell) return clean(cell.f ?? cell.v ?? ''); return clean(cell); }
  function inferMap(headers) {
    const map={}; headers.forEach((h,i)=>{const key=headerField(h); if(key && map[key]==null) map[key]=i;});
    // Also support headings such as "Challenge (name)".
    headers.forEach((h,i)=>{const n=norm(h); if(map.name==null && /(challengename|levelname)/.test(n))map.name=i; if(map.video==null && /(video|youtube)/.test(n))map.video=i; if(map.creator==null && /(creator|publisher)/.test(n))map.creator=i; if(map.verifier==null && /verifier/.test(n))map.verifier=i;});
    if(map.name==null){ map.name=headers.findIndex((_,i)=>i!==map.rank && i!==map.creator && i!==map.verifier); if(map.name<0) map.name=0; }
    return map;
  }
  // Geometry Dash IDs in the BBJ sheet are in column J. Handle Google
  // Visualization returning either plain text, formatted numbers or notation.
  function normalizeLevelId(raw) {
    const value=clean(raw).replace(/,/g,'');
    if (!value) return '';
    if (/^\d+(?:\.\d+)?e\+?\d+$/i.test(value)) {
      const n=Number(value);
      return Number.isSafeInteger(n) && n > 0 ? String(n) : '';
    }
    const digits=value.replace(/[^0-9]/g,'');
    return digits.length>=4 && digits.length<=15 ? digits : '';
  }
  function normalizeRows(rows, headers) {
    rows=rows.map(row=>Array.isArray(row)?row:[]).filter(row=>row.some(c=>clean(c)));
    if(!rows.length) return [];
    // Some shared sheets have a title row and blank spacing before their actual
    // column headings (the BBJ sheet has headings in row 3). Look for them.
    let bestIndex = -1;
    let bestScore = pickHeaders(headers);
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const score = pickHeaders(rows[i]);
      const containsName = rows[i].some(cell => headerField(cell) === 'name');
      if (containsName && score >= 2 && score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    if (bestIndex >= 0) {
      headers = rows[bestIndex];
      rows = rows.slice(bestIndex + 1);
    }
    let map=inferMap(headers);
    // An unlabeled sheet with rank in the first column and name in the second.
    if(pickHeaders(headers)===0 && rows.length && /^#?\d+$/.test(clean(rows[0][0])) && rows[0].length>=2){map.rank=0;map.name=1;map.creator=2;map.verifier=3;map.video=4;map.id=5;}
    const out=[];
    rows.forEach((row,i)=>{
      const get=(k)=>map[k]!=null ? clean(row[map[k]]) : '';
      let name=get('name');
      // Ignore visual separator rows and empty cells.
      if(!name || /^(main|extended|legacy)(\s+list)?$/i.test(name))return;
      if(norm(name)==='challengename' || norm(name)==='levelname')return;
      const rankMatch=get('rank').match(/\d+/); const rank=rankMatch?Number(rankMatch[0]):i+1;
      const video=extractLink(get('video'));
      // The BBJ list's ID header is in column J (zero-based index 9).
      // Prefer the mapped ID header, falling back to J if the Visualization
      // response omitted or rearranged the header labels.
      const id=normalizeLevelId(get('id')) || normalizeLevelId(row[9]);
      const rawStatus=get('status').toLowerCase();
      const status=rawStatus.includes('legacy')?'legacy':rawStatus.includes('extend')?'extended':rawStatus.includes('main')?'main':'';
      out.push({uid:`${i}-${norm(name)}`,rank:rank>0?rank:i+1,name,creator:get('creator')||'Unknown creator',verifier:get('verifier'),video,id,description:get('description'),difficulty:get('difficulty'),status,records:get('records'),thumbnail:safeLink(get('thumbnail')),points:get('points')});
    });
    out.sort((a,b)=>a.rank-b.rank);
    return out;
  }
  function extractLink(s){ const raw=clean(s); if(!raw)return ''; const match=raw.match(/https?:\/\/[^\s)>,]+/i);return safeLink(match?match[0]:raw); }
  function ytId(url){if(!url)return ''; try {const u=new URL(url);const host=u.hostname.toLowerCase().replace(/^www\./,'');let id='';if(host==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host))id=u.searchParams.get('v') || u.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';} catch{return '';} }
  function kind(level){if(level.status)return level.status;if(level.rank>C.extendedListEndsAt)return 'legacy';return level.rank>C.mainListEndsAt?'extended':'main';}
  const demo = [
    {rank:1,name:'Neon Paradox',creator:'ExampleCreator',verifier:'ExamplePlayer',description:'A placeholder entry showing how your #1 challenge will appear.',difficulty:'Extreme',status:'main'},
    {rank:2,name:'Crystal Descent',creator:'SampleBuilder',verifier:'DemoVerifier',description:'Replace these example entries by enabling public viewing of the connected Google Sheet.',difficulty:'Extreme',status:'main'},
    {rank:3,name:'Violet Pulse',creator:'AnotherCreator',verifier:'ExamplePlayer',difficulty:'Insane',status:'main'},
    {rank:4,name:'Final Vector',creator:'SampleBuilder',verifier:'DemoVerifier',difficulty:'Hard',status:'main'},
    {rank:5,name:'Fractured Dimension',creator:'PlaceholderGD',verifier:'DemoVerifier',difficulty:'Hard',status:'main'},
    {rank:6,name:'Digital Storm',creator:'AnotherCreator',verifier:'ExamplePlayer',difficulty:'Hard',status:'main'},
    {rank:7,name:'Hyperdrive',creator:'ExampleCreator',verifier:'SamplePlayer',difficulty:'Medium',status:'main'}
  ].map((x,i)=>({uid:'demo-'+i,video:'',id:'',records:'',thumbnail:'',points:'',description:'',verifier:'',...x}));

  // JSONP avoids CORS restrictions on static websites. Google's gviz endpoint supports responseHandler.
  function requestSheet(timeoutMs=12500) {
    return new Promise((resolve,reject)=>{
      const cb=`__gd_sheet_${Date.now()}_${Math.floor(Math.random()*100000)}`;
      let finished=false; let timer; const script=document.createElement('script');
      const finish=(error,data)=>{ if(finished)return;finished=true;clearTimeout(timer);script.remove();try{delete window[cb];}catch{};error?reject(error):resolve(data); };
      window[cb]=(data)=>{
        try{if(data.status==='error')throw new Error(data.errors?.[0]?.detailed_message || 'Google Sheets returned an error.');
          const table=data.table; if(!table || !table.rows)throw new Error('No spreadsheet data found.');
          const headers=(table.cols||[]).map(x=>clean(x.label||x.id));
          const rows=table.rows.map(r=>(r.c||[]).map(vCell));
          finish(null,normalizeRows(rows,headers));
        }catch(e){finish(e);}
      };
      timer=setTimeout(()=>finish(new Error('The spreadsheet did not respond. Check sharing permissions.')),timeoutMs);
      script.onerror=()=>finish(new Error('Could not read the spreadsheet. It may not be public yet.'));
      const tqx=encodeURIComponent(`out:json;responseHandler:${cb}`);
      script.src=`https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/gviz/tq?gid=${encodeURIComponent(C.sheetGid)}&headers=1&tqx=${tqx}&_=${Date.now()}`;
      document.head.appendChild(script);
    });
  }
  function toast(message){ const node=$('#toast');text(node,message);node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),3000); }
  function setSync(mode, label){ const node=$('#headerSync');node.replaceChildren(el('span',`status-dot ${mode}`),document.createTextNode(' '+label)); }
  function setWarning(message) { const node=$('#dataWarning');node.hidden=!message;if(message){node.replaceChildren();node.append(el('span','warning-icon','ⓘ'),el('span','',message));} }
  async function refresh({quiet=false}={}){
    if(!quiet)setSync('loading','Syncing...');
    try{
      if(!C.sheetId)throw new Error('Add your sheet ID in site-config.js.');
      const loaded=await requestSheet();
      if(!loaded.length)throw new Error('The connected tab did not contain any recognised challenge rows.');
      isDemo=false;levels=loaded;lastLoad=new Date();setSync('online','Live spreadsheet');setWarning('');
      if(!quiet)toast('Rankings loaded from Google Sheets.');
    }catch(error){
      console.warn('Sheet loading:',error.message);
      if(!levels.length && C.enableDemoIfSheetUnavailable){isDemo=true;levels=demo;}
      setSync(isDemo?'demo':'error',isDemo?'Demo preview':'Sheet unavailable');
      setWarning((isDemo?'DEMO MODE — These are made-up sample levels, not your actual rankings. ':'')+'Could not load the Google Sheet. Check that the sheet is shared for viewing and the tab contains a Name or Challenge column. '+(error.message||''));
      if(!quiet)toast('Could not refresh the Google Sheet.');
    }
    renderAll();
  }
  function applyConfig(){
    document.title=`${C.siteName} · Geometry Dash`;
    text($('#heroDescription'), C.description || C.tagline);
    text($('#footerName'),C.shortName);
    text($('#brandName'),C.brandName || C.siteName);
    text($('#brandSubtitle'),C.brandSubtitle || 'CHALLENGE LIST');
    text($('#footerDetails'),`· Owner: ${C.ownerName} · Discord: ${C.discordUsername}`);
    text($('#heroOwner'),C.ownerName);text($('#contactOwner'),C.ownerName);text($('#discordName'),C.discordUsername);
    const h=$('#heroTitle');h.replaceChildren(document.createTextNode(C.siteName.replace(/\s*List\.?$/i,'')+' '),el('span','','List')); 
    ['sheetButton','footerSheet'].forEach(id=>{$('#'+id).href=SHEET_URL;});
    if(C.rulesUrl && safeLink(C.rulesUrl)){$('#rulesLink').href=C.rulesUrl;$('#rulesLink').hidden=false;}
  }
  function renderAll(){
    text($('#totalStat'),fmt(levels.length));
    text($('#creatorStat'),fmt(new Set(levels.map(x=>x.creator.toLowerCase()).filter(x=>x && x!=='unknown creator')).size));
    text($('#videoStat'),fmt(levels.filter(x=>!!x.video).length));
    text($('#stripLabel'),isDemo?'Design preview — sample levels':lastLoad?'Live sheet · refreshed '+lastLoad.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'Community maintained');
    ['main','extended','legacy','all'].forEach(k=>text($('#'+k+'Count'),levels.filter(x=>k==='all'||kind(x)===k).length));
    renderRanking();renderStats();
  }
  function filtered(){const q=norm($('#searchInput').value);return levels.filter(x=>(currentFilter==='all'||kind(x)===currentFilter)&&(!q||[x.name,x.creator,x.verifier,x.id,x.difficulty].some(v=>norm(v).includes(q))));}
  function renderRanking(){
    const visible=filtered();const list=$('#levelList');list.replaceChildren();
    text($('#shownCount'),visible.length+' FOUND');text($('#rangeStat'),fmt(visible.length));
    if(!visible.length){const empty=el('div','list-empty');empty.append(el('span','empty-mark','◇'),el('strong','',levels.length?'No challenges found':'No rankings available yet'),el('p','',levels.length?'Try a different search or list section.':'The public spreadsheet could not be read. Use Refresh or check the spreadsheet viewing permissions.'));list.append(empty);renderDetail(null);return;}
    if(!visible.some(x=>x.uid===selectedId))selectedId=visible[0].uid;
    visible.forEach(level=>{
      const btn=el('button','level-row'+(level.uid===selectedId?' selected':''));btn.type='button';btn.setAttribute('aria-pressed',String(level.uid===selectedId));
      btn.append(el('span','level-position','#'+level.rank));
      const mark=el('span','level-mark');mark.append(el('span','level-mark-inner','◆'));btn.append(mark);
      const info=el('span','level-info');
      info.append(el('strong','level-name',level.name),el('small','level-by','by '+level.creator));
      if (level.id) info.append(el('small','level-id','Level ID: '+level.id));
      btn.append(info,el('span','level-chevron','›'));
      btn.addEventListener('click',()=>{selectedId=level.uid;renderRanking();if(window.innerWidth<820)document.getElementById('detailPanel').scrollIntoView({behavior:'smooth',block:'start'});});list.append(btn);
    });
    renderDetail(visible.find(x=>x.uid===selectedId));
  }
  function detailMeta(label,value){const item=el('div','info-item');item.append(el('div','info-label',label),el('div','info-value',value||'Not listed'));return item;}
  function playButton(level){
    const id=ytId(level.video);if(!id)return null;
    const btn=el('button','video-play');btn.type='button';btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6z" fill="currentColor"/></svg>';btn.setAttribute('aria-label','Play verification video');
    btn.addEventListener('click',()=>{const parent=btn.closest('.video-showcase');parent.replaceChildren();const frame=el('iframe','video-iframe');frame.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;frame.title='Verification for '+level.name;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;parent.append(frame);});return btn;
  }
  function renderDetail(level){const root=$('#detailPanel');root.replaceChildren();
    if(!level){const empty=el('div','detail-empty');empty.append(el('span','detail-empty-shape','◇'),el('h3','','Nothing to show yet'),el('p','','Try another list category or search.'));root.append(empty);return;}
    const header=el('div','detail-header');const crumb=el('div','detail-crumb');crumb.append(el('span','','CHALLENGE DETAILS'),el('span','crumb-dot','/'),el('span','crumb-highlight','#'+level.rank));header.append(crumb);
    const actions=el('div','detail-actions');const share=el('button','small-icon-button');share.title='Copy link to this challenge';share.setAttribute('aria-label','Copy challenge link');share.textContent='↗';share.addEventListener('click',async()=>{const link=new URL(location.href);link.searchParams.set('challenge',level.name);try{await navigator.clipboard.writeText(link.href);toast('Challenge link copied.');}catch{toast('Challenge: '+level.name);}});actions.append(share);header.append(actions);root.append(header);
    const marquee=el('div','detail-titlebox');const pill=el('span','rank-pill',`#${level.rank} · ${kind(level).toUpperCase()} LIST`);marquee.append(pill,el('h3','detail-title',level.name));
    const by=el('div','title-by');
    by.append(document.createTextNode('Created by '),el('strong','',level.creator));
    if (level.id) by.append(el('span','title-level-id',' · Level ID: '+level.id));
    marquee.append(by);root.append(marquee);
    const cover=el('div','video-showcase');const id=ytId(level.video);const imgUrl=level.thumbnail || (id?`https://i.ytimg.com/vi/${id}/hqdefault.jpg`:'');
    if(imgUrl){const img=el('img','cover-image');img.src=imgUrl;img.alt='Challenge video thumbnail';img.loading='lazy';img.onerror=()=>{img.remove();cover.classList.add('abstract-cover');};cover.append(img);}else cover.classList.add('abstract-cover');
    const texture=el('div','video-texture');texture.append(el('div','cover-decoration'),el('div','cover-cross','✧'));cover.append(texture);
    const play=playButton(level);if(play)cover.append(play);else if(level.video){const external=el('a','external-video','OPEN VERIFICATION VIDEO ↗');external.href=level.video;external.target='_blank';external.rel='noopener noreferrer';cover.append(external);}else {cover.append(el('div','no-video-icon','▷'),el('div','no-video-text','NO VIDEO ADDED YET'));}
    if(level.video){const watch=el('a','watch-overlay','WATCH VERIFICATION ↗');watch.href=level.video;watch.target='_blank';watch.rel='noopener noreferrer';cover.append(watch);}
    root.append(cover);
    const properties=el('div','detail-properties');properties.append(detailMeta('VERIFIED BY',level.verifier),detailMeta('DIFFICULTY',level.difficulty||'Challenge'),detailMeta('LEVEL ID',level.id||'Not listed'));
    if(level.id){const val=properties.lastElementChild.querySelector('.info-value');const a=el('a','inline-link',level.id+' ↗');a.href=`https://gdbrowser.com/${level.id}`;a.target='_blank';a.rel='noopener noreferrer';val.replaceChildren(a);}
    root.append(properties);
    const bottom=el('div','detail-bottom');if(level.description){const sec=el('div','detail-description');sec.append(el('h4','','ABOUT THIS CHALLENGE'),el('p','',level.description));bottom.append(sec);}if(level.records){const sec=el('div','detail-description');sec.append(el('h4','','RECORDS / COMPLETIONS'),el('p','',level.records));bottom.append(sec);}if(level.points){const sec=el('div','detail-description');sec.append(el('h4','','LIST POINTS'),el('p','',level.points));bottom.append(sec);}
    if(!bottom.childNodes.length){bottom.append(el('span','','Level details are maintained in the community spreadsheet.'),el('span','tiny-stars','✦ ✦ ✦'));}root.append(bottom);
  }
  function renderStats(){const root=$('#statsContent');root.replaceChildren();
    const main=levels.filter(x=>kind(x)==='main').length,ext=levels.filter(x=>kind(x)==='extended').length,legacy=levels.filter(x=>kind(x)==='legacy').length;
    const cards=el('div','stats-cards');[['Total levels',levels.length,'◈'],['Main list',main,'◆'],['Extended list',ext,'⌁'],['Legacy list',legacy,'✳']].forEach(([a,b,c])=>{const card=el('div','large-stat-card');card.append(el('span','large-stat-icon',c),el('strong','',fmt(b)),el('small','',a));cards.append(card);});root.append(cards);
    const grid=el('div','stats-grid');const creators=el('div','stat-panel');creators.append(el('h3','','Most featured creators'),el('p','','Challenges on the current list'));
    const counts=new Map();levels.forEach(l=>{if(l.creator && l.creator!=='Unknown creator')counts.set(l.creator,(counts.get(l.creator)||0)+1);});
    const ranked=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,8);
    if(ranked.length){ranked.forEach(([name,count],i)=>{const row=el('div','creator-row');row.append(el('span','creator-rank',String(i+1).padStart(2,'0')),el('span','creator-name',name),el('strong','',count));creators.append(row);});}else creators.append(el('div','subdued','No creator credits available yet.'));
    const overview=el('div','stat-panel');overview.append(el('h3','','List breakdown'),el('p','','By section'));
    [['Main list',main,'main'],['Extended list',ext,'extended'],['Legacy list',legacy,'legacy']].forEach(([name,n,klass])=>{const label=el('div','bar-heading');label.append(el('span','',name),el('strong','',fmt(n)));overview.append(label);const outer=el('div','progress-track');const inner=el('div','progress-fill '+klass);inner.style.width=(levels.length?n/levels.length*100:0)+'%';outer.append(inner);overview.append(outer);});
    const note=el('div','stats-note','Stats are generated from the rankings. Player points and detailed completion tracking can be added as a future upgrade.');overview.append(note);
    grid.append(creators,overview);root.append(grid);
  }
  function navigate(page){if(!['rankings','stats','guidelines','contact'].includes(page))page='rankings';activePage=page;$$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+page));$$('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));history.replaceState(null,'','#'+page);if(window.scrollY>200)$('#page-'+page).scrollIntoView({behavior:'smooth',block:'start'});}
  // Choice is saved on the device. Light is the default for the Pointercrate-style layout.
  function initTheme(){
    const button=$('#themeToggle'), label=$('#themeLabel'), icon=$('#themeIcon');
    function syncTheme(){
      const dark=document.documentElement.dataset.theme==='dark';
      button.setAttribute('aria-pressed',String(dark));
      button.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
      button.title=dark?'Switch to light mode':'Switch to dark mode';
      text(label,dark?'Light mode':'Dark mode');
      text(icon,dark?'☀':'☾');
      const meta=document.querySelector('meta[name=theme-color]');
      if(meta)meta.content=dark?'#111a25':'#ffffff';
    }
    syncTheme();
    button.addEventListener('click',()=>{
      document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
      try{localStorage.setItem('bbj-theme',document.documentElement.dataset.theme);}catch(_){}
      syncTheme();
    });
  }
  function init(){applyConfig();
    initTheme();
    $('.brand').addEventListener('click',()=>navigate('rankings'));
    $$('[data-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.page)));
    $$('[data-footer-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.footerPage)));
    $$('.segment').forEach(x=>x.addEventListener('click',()=>{currentFilter=x.dataset.filter;$$('.segment').forEach(b=>b.classList.toggle('active',b===x));renderRanking();}));
    $('#searchInput').addEventListener('input',renderRanking);
    $('#refreshBtn').addEventListener('click',()=>refresh());
    $('#copyDiscordBtn').addEventListener('click',async()=>{
      const handle=clean(C.discordUsername);
      try { await navigator.clipboard.writeText(handle); toast('Discord username copied: '+handle); }
      catch(_) { const t=document.createElement('textarea');t.value=handle;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');toast('Discord username copied: '+handle);}catch(e){toast('Discord: '+handle);}t.remove(); }
    });
    $('#exploreBtn').addEventListener('click',()=>{navigate('rankings');$('#page-rankings').scrollIntoView({behavior:'smooth',block:'start'});});
    const initial=(location.hash||'').replace('#','');if(['rankings','stats','guidelines','contact'].includes(initial))navigate(initial);
    refresh({quiet:true}).then(()=>{
      const wanted=new URLSearchParams(location.search).get('challenge');
      if(wanted){const found=levels.find(x=>norm(x.name)===norm(wanted));if(found){currentFilter='all';$$('.segment').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));selectedId=found.uid;renderRanking();}}
    });
    if(C.automaticRefreshMinutes>0)setInterval(()=>refresh({quiet:true}),Math.max(1,C.automaticRefreshMinutes)*60*1000);
  }
  document.addEventListener('DOMContentLoaded',init);
})();
