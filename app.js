'use strict';

(() => {
  const C = Object.assign({siteName:'BobbyBoJangles Challenge List',shortName:'BOBBYBOJANGLES CHALLENGE LIST',brandName:'BobbyBoJangles',brandSubtitle:'CHALLENGE LIST',ownerName:'Ch4nlax',discordUsername:'xgj7',description:'A Geometry Dash community ranking.',sheetId:'',sheetGid:'0',mainListEndsAt:50,extendedListEndsAt:75,enableDemoIfSheetUnavailable:false,automaticRefreshMinutes:5}, window.CHALLENGE_SITE_CONFIG || {});
  const SHEET_URL = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/edit#gid=${encodeURIComponent(C.sheetGid)}`;
  let upcoming = [], levels = [], currentFilter = 'main', selectedId = null, activePage = 'home', isDemo = false, lastLoad = null, loadTimer = null;
  let selectedMember = 'Ch4nlax', memberSort = 'verified', memberQuery = '', memberLevelSort = 'rank';
  let rouletteBusy = false, rouletteTimer = null;
  const ROULETTE_KEY = 'bbj-roulette-progressive-v3';
  const ROULETTE_DEFAULT = () => ({version:4,pool:'main',noRepeat:true,target:1,completed:0,highest:0,best:0,used:[],history:[],spins:0,currentId:null,currentPool:null,lastId:null,finished:false});
  let rouletteRun = loadRouletteRun();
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
    let position=0;
    rows.forEach((row,i)=>{
      const get=(k)=>map[k]!=null ? clean(row[map[k]]) : '';
      let name=get('name');
      // Ignore visual separator rows and empty cells.
      if(!name || /^(main|extended|legacy)(\s+list)?$/i.test(name))return;
      if(norm(name)==='challengename' || norm(name)==='levelname')return;
      const rankText=get('rank');
      // The sheet supplies #1–#50. Remaining rows are currently labelled
      // 'Legacy'; give those rows sequential positions from their sheet order.
      // This supports Main #1–50, Extended #51–75, Legacy #76+ without
      // requiring the owners to manually re-number the old Legacy entries.
      const rankMatch=rankText.match(/^\s*#?\s*(\d+)\s*$/);
      const pending=[rankText,get('status')].some(value=>/^upcoming(?: levels?)?$/i.test(value));
      if(!pending)position++;
      const rank=pending?null:rankMatch?Number(rankMatch[1]):position;
      const video=extractLink(get('video')) || (norm(name)==='skediumlemon' ? 'https://www.youtube.com/watch?v=pkDL8TGtxZY' : '');
      // The BBJ list's ID header is in column J (zero-based index 9).
      // Prefer the mapped ID header, falling back to J if the Visualization
      // response omitted or rearranged the header labels.
      const id=normalizeLevelId(get('id')) || normalizeLevelId(row[9]);
      const rawStatus=get('status').toLowerCase();
      // Keep the spreadsheet label for reference; section membership now
      // follows the configured numeric ranges, regardless of 'Legacy' text.
      const status=rawStatus;
      out.push({pending,uid:`${i}-${norm(name)}`,rank,name,creator:get('creator')||'Unknown creator',verifier:get('verifier'),video,id,description:get('description'),difficulty:get('difficulty'),status,records:get('records'),thumbnail:safeLink(get('thumbnail')),points:get('points'),sourceOrder:i});
    });
    out.sort(compareLevels);
    return out;
  }
  function extractLink(s){ const raw=clean(s); if(!raw)return ''; const match=raw.match(/https?:\/\/[^\s)>,]+/i);return safeLink(match?match[0]:raw); }
  function ytId(url){if(!url)return ''; try {const u=new URL(url);const host=u.hostname.toLowerCase().replace(/^www\./,'');let id='';if(host==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host))id=u.searchParams.get('v') || u.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';} catch{return '';} }
  // The list section always follows position, not the sheet's old labels.
  function kind(level){
    if(level.pending)return 'upcoming';
    if(!Number.isInteger(level.rank)||level.rank<1)return 'legacy';
    if(level.rank<=C.mainListEndsAt)return 'main';
    if(level.rank<=C.extendedListEndsAt)return 'extended';
    return 'legacy';
  }
  // Main + Extended count as active ranked levels; Legacy remains archived.
  function ranked(level){return Number.isInteger(level.rank)&&level.rank>0&&kind(level)!=='legacy';}
  // Still show the position of a Legacy entry (#76+) for clarity.
  function rankLabel(level){if(level.pending)return 'Upcoming';return Number.isInteger(level.rank)&&level.rank>0?'#'+level.rank:'Legacy';}
  function compareLevels(a,b){
    const ar=Number.isInteger(a.rank)&&a.rank>0,br=Number.isInteger(b.rank)&&b.rank>0;
    if(ar!==br)return ar?-1:1;
    if(ar&&br&&a.rank!==b.rank)return a.rank-b.rank;
    return (a.sourceOrder??0)-(b.sourceOrder??0);
  }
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
      upcoming=loaded.filter(x=>x.pending);
      isDemo=false;levels=loaded.filter(x=>!x.pending);lastLoad=new Date();setSync('online','Live spreadsheet');setWarning('');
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
    text($('#homeOwner'),C.ownerName);text($('#homeDiscord'),C.discordUsername);
    const h=$('#heroTitle');h.replaceChildren(document.createTextNode(C.brandName || 'BobbyBoJangles'),document.createTextNode(' '),el('span','','Challenge List')); 
    ['sheetButton','footerSheet'].forEach(id=>{$('#'+id).href=SHEET_URL;});
    if(C.rulesUrl && safeLink(C.rulesUrl)){$('#rulesLink').href=C.rulesUrl;$('#rulesLink').hidden=false;}
  }
  function renderAll(){
    text($('#totalStat'),fmt(levels.filter(ranked).length));
    text($('#creatorStat'),fmt(new Set(levels.map(x=>norm(displayMemberName(x.creator))).filter(x=>x && x!=='unknowncreator')).size));
    text($('#videoStat'),fmt(levels.filter(x=>!!x.video).length));
    text($('#stripLabel'),isDemo?'Design preview — sample levels':lastLoad?'Live sheet · refreshed '+lastLoad.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'Community maintained');
    ['main','extended','legacy','all'].forEach(k=>text($('#'+k+'Count'),levels.filter(x=>k==='all'||kind(x)===k).length));
    renderRanking();renderHome();renderStats();renderRoulette();
  }
  function setRankingFilter(filter){
    currentFilter=filter;
    const intro=$('#page-rankings .section-intro');
    const subtitle=intro.querySelector('p');
    subtitle.dataset.original ??= subtitle.textContent;
    const pending=filter==='upcoming';
    text(intro.querySelector('h2'),pending?'Upcoming Levels':'Challenge rankings');
    text(subtitle,pending?'These challenges are waiting for a ranking.':subtitle.dataset.original);
    text($('.sidebar-heading span'),pending?'UPCOMING CHALLENGES':'RANK / CHALLENGE');
    $$('.segment').forEach(button=>{const active=button.dataset.filter===filter;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  }
  function filtered(){const q=norm($('#searchInput').value);return (currentFilter==='upcoming'?upcoming:levels).filter(x=>(currentFilter==='all'||kind(x)===currentFilter)&&(!q||[x.name,x.creator,x.verifier,displayMemberName(x.creator),displayMemberName(x.verifier),x.id,x.difficulty].some(v=>norm(v).includes(q))));}
  function levelThumbnail(level, klass) {
    const wrap=el('span',klass+' bbj-level-thumb');
    const videoId=ytId(level.video);
    const src=level.thumbnail || (videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : '');
    if (src) {
      const image=el('img','bbj-level-thumb-img');
      image.src=src;
      image.alt='';
      image.loading='lazy';
      image.decoding='async';
      image.referrerPolicy='no-referrer';
      image.onerror=()=>{image.remove();wrap.classList.add('bbj-thumb-fallback');};
      wrap.append(image);
    } else wrap.classList.add('bbj-thumb-fallback');
    const symbol=el('span','bbj-thumb-symbol','◆');
    symbol.setAttribute('aria-hidden','true');
    wrap.append(symbol);
    return wrap;
  }
  let bbjDetailOpened = false;
  let bbjListScroll = 0;
  function showRankedLevel(level){
    if(!bbjDetailOpened)bbjListScroll=window.scrollY;
    selectedId=level.uid;bbjDetailOpened=true;renderRanking();
    $('#detailPanel').scrollIntoView({block:'start',behavior:'instant'});
    const back=$('#bbjBackToRankings');if(back)back.focus({preventScroll:true});
  }
  function closeRankedLevel(){
    const last=selectedId;bbjDetailOpened=false;renderRanking();
    const url=new URL(location.href);url.searchParams.delete('challenge');history.replaceState(null,'',url.href);
    const row=$$('.level-row').find(b=>b.dataset.uid===last);if(row)row.focus({preventScroll:true});
    window.scrollTo({top:bbjListScroll,behavior:'instant'});
  }
  function renderRanking(){
    const visible=filtered(),list=$('#levelList'),panel=$('#detailPanel'),sidebar=$('.ranking-sidebar');
    const selected=(currentFilter==='upcoming'?upcoming:levels).find(x=>x.uid===selectedId);
    if(bbjDetailOpened&&!selected)bbjDetailOpened=false;
    sidebar.hidden=bbjDetailOpened;panel.hidden=!bbjDetailOpened;
    const toolbar=$('#page-rankings .list-toolbar');if(toolbar)toolbar.hidden=bbjDetailOpened;
    text($('#shownCount'),visible.length+' FOUND');text($('#rangeStat'),fmt(visible.length));
    if(bbjDetailOpened){
      // Avoid interrupting a playing video during automatic sheet refresh.
      if(panel.dataset.levelUid!==selected.uid){renderDetail(selected);panel.dataset.levelUid=selected.uid;}
      return;
    }
    panel.replaceChildren();delete panel.dataset.levelUid;list.replaceChildren();
    if(!visible.length && currentFilter==='upcoming' && !upcoming.length){
      list.append(el('div','list-empty',lastLoad?'No upcoming levels yet.':$('#dataWarning').hidden?'Loading upcoming levels…':'Upcoming levels are unavailable.'));
      return;
    }
    if(!visible.length){const empty=el('div','list-empty');empty.append(el('span','empty-mark','◇'),el('strong','',levels.length?'No challenges found':'No rankings available yet'),el('p','',levels.length?'Try a different search or list section.':'The public spreadsheet could not be read. Use Refresh or check the spreadsheet viewing permissions.'));list.append(empty);return;}
    visible.forEach(level=>{
      const btn=el('button','level-row');btn.type='button';btn.dataset.uid=level.uid;
      btn.setAttribute('aria-label',rankLabel(level)+' '+level.name+' — view challenge details');
      btn.append(levelThumbnail(level,'ranking-level-thumb'));
      const info=el('span','level-info');
      info.append(el('strong','level-name',rankLabel(level)+' – '+level.name),el('small','level-by','published by '+displayMemberName(level.creator)));
      if(level.id)info.append(el('small','level-id','Level ID: '+level.id));
      btn.append(info);
      btn.addEventListener('click',()=>showRankedLevel(level));list.append(btn);
    });
  }
  function detailMeta(label,value){const item=el('div','info-item');item.append(el('div','info-label',label),el('div','info-value',value||'Not listed'));return item;}
  function playButton(level){
    const id=ytId(level.video);if(!id)return null;
    const btn=el('button','video-play');btn.type='button';btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 10 6-10 6z" fill="currentColor"/></svg>';btn.setAttribute('aria-label','Play verification video');
    btn.addEventListener('click',()=>{const parent=btn.closest('.video-showcase');parent.replaceChildren();const frame=el('iframe','video-iframe');frame.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;frame.title='Verification for '+level.name;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;parent.append(frame);});return btn;
  }
  function renderDetail(level){const root=$('#detailPanel');root.replaceChildren();
    if(!level){const empty=el('div','detail-empty');empty.append(el('span','detail-empty-shape','◇'),el('h3','','Nothing to show yet'),el('p','','Try another list category or search.'));root.append(empty);return;}
    const back=el('button','bbj-back-button','← Back to rankings');back.id='bbjBackToRankings';back.type='button';back.addEventListener('click',closeRankedLevel);root.append(back);
    const header=el('div','detail-header');const crumb=el('div','detail-crumb');crumb.append(el('span','','CHALLENGE DETAILS'),el('span','crumb-dot','/'),el('span','crumb-highlight',rankLabel(level)));header.append(crumb);
    const actions=el('div','detail-actions');const share=el('button','small-icon-button');share.title='Copy link to this challenge';share.setAttribute('aria-label','Copy challenge link');share.textContent='↗';share.addEventListener('click',async()=>{const link=new URL(location.href);link.searchParams.set('challenge',level.name);try{await navigator.clipboard.writeText(link.href);toast('Challenge link copied.');}catch{toast('Challenge: '+level.name);}});actions.append(share);header.append(actions);root.append(header);
    const marquee=el('div','detail-titlebox');const pill=el('span','rank-pill',level.pending?'UPCOMING':`${rankLabel(level)} · ${kind(level).toUpperCase()} LIST`);marquee.append(pill,el('h3','detail-title',level.name));
    const by=el('div','title-by');
    by.append(document.createTextNode('Created by '),el('strong','',displayMemberName(level.creator)));
    if (level.id) by.append(el('span','title-level-id',' · Level ID: '+level.id));
    marquee.append(by);root.append(marquee);
    const cover=el('div','video-showcase');
    const videoId=ytId(level.video);
    // Detail view: show the video player if there is a YouTube verification.
    if(videoId){
      const frame=el('iframe','video-iframe');
      frame.src=`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
      frame.title='Verification video for '+level.name;
      frame.loading='lazy';
      frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.allowFullscreen=true;
      cover.append(frame);
    }else if(level.video){
      // Other video providers: show a working external video link.
      if(level.thumbnail){
        const img=el('img','cover-image');img.src=level.thumbnail;img.alt=level.name+' thumbnail';
        img.loading='lazy';cover.append(img);
      }
      const external=el('a','external-video','OPEN VERIFICATION VIDEO ↗');
      external.href=level.video;external.target='_blank';external.rel='noopener noreferrer';
      cover.append(external);
    }else if(level.thumbnail){
      const img=el('img','cover-image');img.src=level.thumbnail;
      img.alt=level.name+' thumbnail';img.loading='lazy';
      img.onerror=()=>{img.remove();cover.classList.add('abstract-cover');};
      cover.append(img);
    }else{
      cover.classList.add('abstract-cover');
      cover.append(el('div','no-video-text','NO VIDEO OR THUMBNAIL AVAILABLE'));
    }
    root.append(cover);
    if(videoId){const watch=el('a','bbj-watch-link','Watch on YouTube ↗');watch.href=level.video;watch.target='_blank';watch.rel='noopener noreferrer';root.append(watch);}
    const properties=el('div','detail-properties');properties.append(detailMeta('VERIFIED BY',displayMemberName(level.verifier)),detailMeta('DIFFICULTY',level.difficulty||'Challenge'),detailMeta('LEVEL ID',level.id||'Not listed'));
    if(level.id){const val=properties.lastElementChild.querySelector('.info-value');const a=el('a','inline-link',level.id+' ↗');a.href=`https://gdbrowser.com/${level.id}`;a.target='_blank';a.rel='noopener noreferrer';val.replaceChildren(a);}
    root.append(properties);
    const bottom=el('div','detail-bottom');if(level.description){const sec=el('div','detail-description');sec.append(el('h4','','ABOUT THIS CHALLENGE'),el('p','',level.description));bottom.append(sec);}if(level.records){const sec=el('div','detail-description');sec.append(el('h4','','RECORDS / COMPLETIONS'),el('p','',level.records));bottom.append(sec);}if(level.points){const sec=el('div','detail-description');sec.append(el('h4','','LIST POINTS'),el('p','',level.points));bottom.append(sec);}
    if(!bottom.childNodes.length){bottom.append(el('span','','Level details are maintained in the community spreadsheet.'),el('span','tiny-stars','✦ ✦ ✦'));}root.append(bottom);
  }

function knownMemberNames() {
  const mapping=new Map();
  const configured=Array.isArray(C.members)?C.members.map(clean).filter(Boolean):[];
  for (const displayName of configured) {
    const rawAliases=C.memberAliases?.[displayName];
    const names=[displayName,...(Array.isArray(rawAliases)?rawAliases:[])];
    names.forEach(alias=>{
      const key=norm(alias);
      if(key && !mapping.has(key)) mapping.set(key,displayName);
    });
  }
  return mapping;
}
// All profiles are discovered from the live spreadsheet. Every creator and
// verifier credit counts once under its canonical display name, with aliases.
function memberList() {
  const mapping=knownMemberNames(), found=new Map();
  for (const level of levels) {
    for (const [column,collection] of [['creator','created'],['verifier','verified']]) {
      const sheetName=clean(level[column]);
      if(!sheetName||norm(sheetName)==='unknowncreator'||norm(sheetName)==='unknownverifier')continue;
      const displayName=mapping.get(norm(sheetName))||sheetName;
      const key=norm(displayName);
      if(!found.has(key))found.set(key,{name:displayName,created:[],verified:[],sourceNames:new Set()});
      const person=found.get(key);
      person.sourceNames.add(sheetName);
      person[collection].push(level);
    }
  }
  return [...found.values()].map(p=>{
    p.created.sort(compareLevels);p.verified.sort(compareLevels);
    p.hardestCreated=p.created.find(ranked)||null;
    p.hardestVerified=p.verified.find(ranked)||null;
    p.rankedCreated=p.created.filter(ranked).length;
    p.rankedVerified=p.verified.filter(ranked).length;
    return p;
  });
}
  // Credits remain stored as typed in Google Sheets, but display using the
  // member's confirmed profile name (Kris -> K159, for example).
  function displayMemberName(name) {
    const raw=clean(name);
    return knownMemberNames().get(norm(raw))||raw;
  }
  function memberInitials(name) { return name.split(/\s+/).map(s=>s[0]).join('').slice(0,2).toUpperCase(); }
function memberAvatar(person,klass='member-avatar') {
  // Match each member's canonical BBJ name; aliases are resolved by memberList().
  const user=norm(person);
  const picture=user===norm(C.ownerName) ? 'owner-avatar.jpg?v=bbj-winter-20261205'
    : user==='mrrasclat' ? 'mr-rasclat-pfp.png'
    : user==='krystianlolol' ? 'krystianlolol-pfp.png'
    : user==='k159' ? 'k159-pfp.webp'
    : '';
  if(picture){
    const img=el('img',klass);
    img.src=picture;
    img.alt=person+' profile picture';
    img.loading='lazy';
    // If an image was not uploaded yet, show initials instead of a broken icon.
    img.addEventListener('error',()=>{
      img.replaceWith(el('span',klass+' avatar-placeholder',memberInitials(person)));
    },{once:true});
    return img;
  }
  return el('span',klass+' avatar-placeholder',memberInitials(person));
}
function renderHome() {
  const root=$('#homeTopLevels');root.replaceChildren();
  const top=levels.filter(ranked).slice().sort(compareLevels).slice(0,3);
  if(!top.length){ root.append(el('div','home-loading',lastLoad?'No ranked levels found yet.':'Waiting for the public spreadsheet.')); }
  else top.forEach(level=>{
    const button=el('button','home-level-row');button.type='button';
    button.append(el('span','home-level-rank','#'+level.rank),levelThumbnail(level,'home-level-thumb'));
    const info=el('span','home-level-info');info.append(el('strong','',level.name),el('small','',`by ${displayMemberName(level.creator)}`));
    button.append(info,el('span','home-level-verifier','Verified by '+(displayMemberName(level.verifier)||'—')),el('span','home-level-chevron','↗'));
    button.addEventListener('click',()=>openLevel(level));root.append(button);
  });
  const team=$('#homeMembers');team.replaceChildren();
  const people=memberList().sort((a,b)=>b.verified.length-a.verified.length||b.created.length-a.created.length||a.name.localeCompare(b.name));
  if(!people.length)team.append(el('p','member-none','Member credits will appear after the spreadsheet loads.'));
  people.forEach(person=>{
    const name=person.name;
    const btn=el('button','team-person');btn.type='button';
    btn.append(memberAvatar(name,'team-avatar'));
    const info=el('span','team-person-info');
    info.append(el('strong','',name),el('small','',person.verified.length+' '+(person.verified.length===1?'verifier credit':'verifier credits')+' · '+person.created.length+' '+(person.created.length===1?'creator credit':'creator credits')));
    btn.append(info,el('span','team-arrow','↗'));
    btn.addEventListener('click',()=>{selectedMember=name;navigate('stats');renderStats();});team.append(btn);
  });
}
function openLevel(level) {
  setRankingFilter(kind(level));
  $('#searchInput').value='';
  navigate('rankings');showRankedLevel(level);
}
function renderStats() {
  const root=$('#statsContent');root.replaceChildren();
  const people=memberList();
  const totalVerified=people.reduce((a,p)=>a+p.verified.length,0);
  const totalCreated=people.reduce((a,p)=>a+p.created.length,0);
  const cards=el('div','stats-cards');
  [['Ranked challenges',levels.filter(ranked).length,'#'],['Legacy challenges',levels.filter(l=>kind(l)==='legacy').length,'◷'],['Credited members',people.length,'◇'],['Verifier credits',totalVerified,'✓'],['Creator credits',totalCreated,'◈'],['Total list entries',levels.length,'≡']].forEach(([name,num,symbol])=>{
    const card=el('div','large-stat-card');card.append(el('span','large-stat-icon',symbol),el('strong','',fmt(num)),el('small','',name));cards.append(card);
  });root.append(cards);
  const note=el('div','stats-data-note');note.append(el('strong','', 'How these stats work'),el('span','',' The site uses sheet order for entries without a numeric rank. Main is #1–50, Extended is #51–75, Legacy is #76+. Creator/verifier credits are not completion records or Pointercrate points. Member aliases are editable in site-config.js.'));root.append(note);
  const viewer=el('div','member-stats-viewer');const sidebar=el('aside','member-stats-sidebar');
  const search=el('div','member-search-wrap');const searchInput=el('input','member-search');searchInput.type='search';searchInput.placeholder='Search members…';searchInput.setAttribute('aria-label','Search members');searchInput.value=memberQuery;
  searchInput.addEventListener('input',e=>{memberQuery=e.target.value;renderStats();const input=$('#memberStatsSearch');if(input){input.focus();input.setSelectionRange(memberQuery.length,memberQuery.length);}});
  searchInput.id='memberStatsSearch';search.append(searchInput);sidebar.append(search);
  const controls=el('div','member-view-controls');const sorter=el('select','member-sort');sorter.setAttribute('aria-label','Sort members');
  [['verified','Most verifications'],['created','Most creations'],['name','Name A–Z']].forEach(([v,title])=>{const opt=el('option','',title);opt.value=v;opt.selected=v===memberSort;sorter.append(opt);});
  sorter.addEventListener('change',()=>{memberSort=sorter.value;renderStats();});controls.append(sorter);sidebar.append(controls);
  const sorted=people.filter(p=>norm(p.name).includes(norm(memberQuery))||[...p.sourceNames].some(alias=>norm(alias).includes(norm(memberQuery))));
  if(memberSort==='verified')sorted.sort((a,b)=>b.verified.length-a.verified.length||b.created.length-a.created.length||a.name.localeCompare(b.name));
  if(memberSort==='created')sorted.sort((a,b)=>b.created.length-a.created.length||b.verified.length-a.verified.length||a.name.localeCompare(b.name));
  if(memberSort==='name')sorted.sort((a,b)=>a.name.localeCompare(b.name));
  const list=el('div','member-view-list');
  if(!sorted.length) list.append(el('div','member-none','No members match this search.'));
  sorted.forEach((p,i)=>{const row=el('button','member-view-row'+(p.name===selectedMember?' selected':''));row.type='button';row.setAttribute('aria-pressed',String(p.name===selectedMember));row.append(el('span','member-view-rank',String(i+1).padStart(2,'0')),memberAvatar(p.name,'member-mini-avatar'));
    const info=el('span','member-view-info');info.append(el('strong','',p.name),el('small','',p.verified.length+' '+(p.verified.length===1?'verifier credit':'verifier credits')+' · '+p.created.length+' '+(p.created.length===1?'creator credit':'creator credits')));row.append(info,el('span','member-view-chevron','›'));
    row.addEventListener('click',()=>{selectedMember=p.name;renderStats();});list.append(row);});
  sidebar.append(list);viewer.append(sidebar);
  const detail=el('section','member-view-detail');
  const p=sorted.find(p=>p.name===selectedMember)||sorted[0]||null;
  if(!p){detail.append(el('p','member-none',people.length?'No members match this search.':'No creator or verifier credits available yet.'));viewer.append(detail);root.append(viewer);return;}
  const header=el('div','member-profile-heading');header.append(memberAvatar(p.name,'member-profile-avatar'));
  const title=el('div','member-profile-heading-copy');title.append(el('span','section-kicker',norm(p.name)===norm(C.ownerName)?'LIST OWNER':'BBJ MEMBER'),el('h3','',p.name),el('p','','Credits from the current public spreadsheet'));
  const names=[...p.sourceNames];
  if(names.some(n=>norm(n)!==norm(p.name)))title.append(el('p','member-sheet-alias','Spreadsheet credit: '+names.join(', ')));
  header.append(title);detail.append(header);
  const metric=el('div','member-metric-grid');
  [
    ['Verifier credits',p.verified.length,`${p.rankedVerified} ranked · ${p.verified.length-p.rankedVerified} Legacy`],
    ['Creator credits',p.created.length,`${p.rankedCreated} ranked · ${p.created.length-p.rankedCreated} Legacy`],
    ['Highest active-list verification',p.hardestVerified?'#'+p.hardestVerified.rank:'—','Main + Extended (#1–75)'],
    ['Highest active-list creation',p.hardestCreated?'#'+p.hardestCreated.rank:'—','Main + Extended (#1–75)']
  ].forEach(([name,val,sub])=>{
    const stat=el('div','member-metric');stat.append(el('strong','',String(val)),el('small','',name),el('span','member-metric-breakdown',sub));metric.append(stat);
  });detail.append(metric);
  const tabs=el('div','member-detail-toolbar');tabs.append(el('h4','','Credited challenges'));
  const sort=el('select','member-level-sort');sort.setAttribute('aria-label','Sort credited levels');
  [['rank','List position (#1 onward)'],['name','Alphabetical']].forEach(([v,label])=>{const o=el('option','',label);o.value=v;o.selected=memberLevelSort===v;sort.append(o);});
  sort.addEventListener('change',()=>{memberLevelSort=sort.value;renderStats();});tabs.append(sort);detail.append(tabs);
  const section=el('div','member-credited-list');
  [['Verified',p.verified],['Created',p.created]].forEach(([heading,source])=>{
    section.append(el('h5','member-credit-heading',heading+' ('+source.length+')'));
    const ls=source.slice().sort(memberLevelSort==='rank'?compareLevels:(a,b)=>a.name.localeCompare(b.name));
    if(!ls.length) section.append(el('div','member-none','No '+heading.toLowerCase()+' levels credited under this name in the current sheet.'));
    ls.forEach(level=>{const row=el('button','member-credit-row');row.type='button';row.append(el('span','credit-rank',rankLabel(level)),el('span','credit-name',level.name),el('span','credit-id',level.id?'ID '+level.id:''),el('span','credit-arrow','↗'));row.addEventListener('click',()=>openLevel(level));section.append(row);});
  });detail.append(section);
  viewer.append(detail);root.append(viewer);
}

  // Progressive Roulette: submit the ACTUAL percentage reached. When it meets
  // the target, the following ID requires achieved percentage + 1 (up to 100).
  // Results are self-reported, stored locally, and never change sheet rankings.
  function loadRouletteRun(){
    const d=ROULETTE_DEFAULT();
    try{
      const s=JSON.parse(localStorage.getItem(ROULETTE_KEY)||'null');
      if(!s || typeof s!=='object')return d;
      if(['main','extended','legacy','all'].includes(s.pool))d.pool=s.pool;
      d.noRepeat=s.noRepeat!==false;
      if(Number.isInteger(s.target) && s.target>=1 && s.target<=100)d.target=s.target;
      if(Number.isInteger(s.best) && s.best>=0 && s.best<=100)d.best=s.best;
      if(Array.isArray(s.used))d.used=[...new Set(s.used.map(String).filter(v=>/^\d{4,15}$/.test(v)))].slice(-1000);
      if(Array.isArray(s.history))d.history=s.history.filter(x=>x && /^\d{4,15}$/.test(String(x.id)) && Number.isInteger(x.percent) && x.percent>=1 && x.percent<=100).slice(-100).map(x=>({id:String(x.id),percent:x.percent,target:Number.isInteger(x.target)&&x.target>=1&&x.target<=x.percent ? x.target : x.percent}));
      if(s.version===4){
        if(Number.isInteger(s.completed) && s.completed>=0 && s.completed<=100)d.completed=s.completed;
        if(Number.isInteger(s.highest) && s.highest>=0 && s.highest<=100)d.highest=s.highest;
      }else{
        // v3 stored "completed" as the LAST PERCENT, not the count of levels.
        if(Number.isInteger(s.completed)&&s.completed>=0&&s.completed<=100)d.highest=s.completed;
        d.completed=d.history.length;
      }
      d.highest=Math.max(d.highest,...d.history.map(x=>x.percent),0);
      d.completed=Math.max(d.completed,d.history.length);
      d.best=Math.max(d.best,d.highest);
      if(Number.isSafeInteger(s.spins)&&s.spins>=0)d.spins=Math.min(999999,s.spins);
      if(s.currentId && /^\d{4,15}$/.test(String(s.currentId)))d.currentId=String(s.currentId);
      if(['main','extended','legacy','all'].includes(s.currentPool))d.currentPool=s.currentPool;
      if(s.lastId && /^\d{4,15}$/.test(String(s.lastId)))d.lastId=String(s.lastId);
      d.finished=s.finished===true && d.highest===100;
      if(d.finished){d.target=100;d.currentId=null;d.currentPool=null;}
      else if(d.target<=d.highest)d.target=Math.min(100,d.highest+1);
    }catch(_){}
    return d;
  }
  function saveRouletteRun(){try{localStorage.setItem(ROULETTE_KEY,JSON.stringify(rouletteRun));}catch(_){}}
  function rouletteLevels(pool){return levels.filter(level=>level.id && (pool==='all' || kind(level)===pool));}
  function roulettePoolTitle(pool){return ({main:'MAIN LIST',extended:'EXTENDED',legacy:'LEGACY',all:'ALL CHALLENGES'})[pool]||'MAIN LIST';}
  function rouletteGetCurrent(){return rouletteRun.currentId ? levels.find(l=>l.id===rouletteRun.currentId)||null : null;}
  function rouletteInitControls(){ $('#roulettePool').value=rouletteRun.pool; $('#rouletteNoRepeat').checked=rouletteRun.noRepeat; }
  function rouletteCandidates(pool){
    const source=rouletteLevels(pool);
    if(!source.length)return [];
    let eligible=source;
    if(rouletteRun.noRepeat){
      const used=new Set(rouletteRun.used);
      eligible=source.filter(l=>!used.has(l.id));
      // Progressive mode may require 100 IDs. Automatically recycle a pool
      // after every ID has appeared, rather than trapping players at stage 50.
      if(!eligible.length){rouletteRun.used=[];eligible=source;}
    }
    if(source.length>1){
      const withoutLast=eligible.filter(l=>l.id!==rouletteRun.lastId);
      if(withoutLast.length)eligible=withoutLast;
    }
    return eligible;
  }
  function renderRoulette(){
    const pool=rouletteRun.pool;
    const poolLevels=rouletteLevels(pool);
    const current=rouletteGetCurrent();
    const pending=!!current && !rouletteBusy && !rouletteRun.finished;
    const finished=rouletteRun.finished;
    const target=rouletteRun.target;
    text($('#roulettePoolLabel'),roulettePoolTitle(pool));
    text($('#rouletteSpinCount'),finished?'RUN COMPLETE':`STEP ${rouletteRun.completed+1} · GOAL ${target}%`);
    $('#rouletteTargetDisplay').replaceChildren(document.createTextNode(String(target)),el('span','','%'));
    text($('#rouletteTargetCaption'),finished?'100% achieved. Run complete!':`Reach at least ${target}%. Your next target is your actual result + 1%.`);
    text($('#rouletteGoalInline'),target+'%');
    text($('#rouletteAvailableCount'),fmt(poolLevels.length));
    text($('#rouletteLastType'),rouletteRun.noRepeat?'FRESH FIRST':'REPEATS ON');
    text($('#rouletteRankType'),target+'%');
    text($('#rouletteClearedStat'),fmt(rouletteRun.completed));
    text($('#rouletteSkippedStat'),target+'%');
    text($('#rouletteStreakStat'),fmt(rouletteRun.spins));
    text($('#rouletteBestStreakStat'),rouletteRun.best+'%');
    text($('#rouletteProgressText'),`Highest: ${rouletteRun.highest}% · ${rouletteRun.completed} IDs passed`);
    const progress=$('#rouletteProgressTrack');progress.setAttribute('aria-valuenow',String(rouletteRun.highest));
    $('#rouletteProgressFill').style.width=rouletteRun.highest+'%';
    text($('#rouletteProgressHint'),finished?'100% ACHIEVED! Run complete. Restart whenever you want.':`Goal: ${target}%. Enter the exact percentage you managed. If it meets the goal, the next level needs your result + 1%.`);
    const spin=$('#rouletteSpinBtn'),copy=$('#rouletteCopyBtn'),clear=$('#rouletteClearBtn');
    spin.disabled=rouletteBusy || pending || finished || !poolLevels.length;
    text(spin,rouletteBusy?'✦ ROLLING NEXT ID…':finished?'★ RUN COMPLETE':pending?`◎ TARGET ${target}% ACTIVE`:`✦ START ${target}% RUN`);
    copy.disabled=!pending;
    const input=$('#rouletteAchievedInput');
    input.disabled=!pending;
    const report=Number(input.value);
    const valid=input.value.trim()!=='' && Number.isInteger(report) && report>=0 && report<=100;
    clear.disabled=!pending || !valid;
    text($('#rouletteClearLabel'),'DONE');
    $('#roulettePool').disabled=rouletteBusy;
    $('#rouletteNoRepeat').disabled=rouletteBusy;
    $('#rouletteResetBtn').disabled=rouletteBusy;
    $('#rouletteSkipBtn').disabled=rouletteBusy || !poolLevels.length;
    text($('#rouletteControlMessage'),!poolLevels.length?'No IDs have loaded in this pool yet.':rouletteBusy?'Rolling the next ID…':finished?'100% reached — run complete!':pending?`Target: at least ${target}%. Type what you actually reached, then press Done.`:`Ready to begin at ${target}%.`);
    const display=$('#rouletteIdDisplay'),desc=$('#rouletteRankDisplay'),fill=$('#rouletteRevealFill');
    if(!rouletteBusy){
      text(display,pending?current.id:finished?'★':'—');
      text(desc,pending?`ID only. Goal: ${target}%. Report the percentage you actually achieved.`:finished?'100% reached! Restart to begin again.':'Start to reveal a new level ID.');
      fill.style.width=(pending||finished)?'100%':'0%';
    }
    const history=$('#rouletteHistory');history.replaceChildren();
    text($('#rouletteHistoryCount'),`${rouletteRun.history.length} completed`);
    if(!rouletteRun.history.length)history.append(el('p','roulette-history-empty','Your completed targets will appear here, with IDs only.'));
    for(const item of rouletteRun.history.slice().reverse().slice(0,10)){
      const row=el('div','roulette-history-row');
      row.append(el('span','roulette-history-result success',item.percent>item.target?`✓ ${item.percent}% (needed ${item.target}%)`:`✓ ${item.percent}% REACHED`));
      row.append(el('strong','roulette-history-id','ID '+item.id));
      history.append(row);
    }
  }
  function spinRoulette(){
    if(rouletteBusy || rouletteRun.finished || rouletteGetCurrent())return;
    const pool=rouletteRun.pool;
    const candidates=rouletteCandidates(pool);
    if(!candidates.length){renderRoulette();toast('No level IDs available in this pool yet.');return;}
    rouletteBusy=true;
    clearInterval(rouletteTimer);
    renderRoulette();
    const display=$('#rouletteIdDisplay'),desc=$('#rouletteRankDisplay'),fill=$('#rouletteRevealFill');
    text(display,'••••••••');text(desc,`RANDOMIZING THE ${rouletteRun.target}% STAGE…`);
    fill.style.width='8%';
    const start=Date.now();
    const reduced=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=reduced?170:1050;
    rouletteTimer=setInterval(()=>{
      const temp=candidates[Math.floor(Math.random()*candidates.length)];
      text(display,temp.id);
      text(desc,`LOCKING IN AN ID FOR ${rouletteRun.target}%…`);
      fill.style.width=Math.min(96,8+(Date.now()-start)/duration*88)+'%';
      if(Date.now()-start<duration)return;
      clearInterval(rouletteTimer);rouletteTimer=null;
      const next=candidates[Math.floor(Math.random()*candidates.length)];
      rouletteRun.currentId=next.id;
      rouletteRun.currentPool=pool;
      rouletteRun.lastId=next.id;
      if(rouletteRun.noRepeat && !rouletteRun.used.includes(next.id))rouletteRun.used.push(next.id);
      rouletteRun.spins++;
      rouletteBusy=false;
      saveRouletteRun();
      const card=$('#rouletteResultCard');card.classList.remove('roulette-flash');void card.offsetWidth;card.classList.add('roulette-flash');
      renderRoulette();
    },reduced?40:65);
  }
  function completeRouletteTarget(){
    const current=rouletteGetCurrent();
    if(!current || rouletteBusy || rouletteRun.finished)return;
    const input=$('#rouletteAchievedInput');
    const raw=input.value.trim();
    const actual=Number(raw);
    const feedback=$('#roulettePercentFeedback');
    if(raw==='' || !Number.isInteger(actual) || actual<0 || actual>100){
      feedback.classList.add('is-warning');
      text(feedback,'Enter a whole number from 0 to 100.');
      input.focus();
      return;
    }
    const needed=rouletteRun.target;
    if(actual<needed){
      feedback.classList.add('is-warning');
      text(feedback,`You reached ${actual}%, but need ${needed}%. Try the same ID again or restart at 1%.`);
      toast(`Got ${actual}% — goal is ${needed}%. Keep trying or restart.`);
      return;
    }
    rouletteRun.completed++;
    rouletteRun.highest=Math.max(rouletteRun.highest,actual);
    rouletteRun.best=Math.max(rouletteRun.best,actual);
    rouletteRun.history.push({id:current.id,target:needed,percent:actual});
    rouletteRun.history=rouletteRun.history.slice(-100);
    rouletteRun.currentId=null;
    rouletteRun.currentPool=null;
    input.value='';
    feedback.classList.remove('is-warning');
    text(feedback,'Enter the percentage you actually got, not just the minimum.');
    if(actual===100){
      rouletteRun.target=100;
      rouletteRun.finished=true;
      saveRouletteRun();renderRoulette();
      toast('100% reached! Progressive Roulette completed!');
      return;
    }
    rouletteRun.target=actual+1;
    saveRouletteRun();renderRoulette();
    toast(`${actual}% achieved! Next goal: ${rouletteRun.target}% on a new ID.`);
    spinRoulette();
  }
  function resetRouletteInput(){
    const input=$('#rouletteAchievedInput'), feedback=$('#roulettePercentFeedback');
    input.value='';
    feedback.classList.remove('is-warning');
    text(feedback,'Enter the percentage you actually got, not just the minimum.');
  }
  function resetRoulette(){
    if(rouletteBusy)return;
    if((rouletteRun.currentId || rouletteRun.completed>0 || rouletteRun.finished) && !confirm('Restart this run from 1%? Your current run progress will reset and a new ID will be rolled.'))return;
    const {pool,noRepeat,best,lastId,currentId}=rouletteRun;
    rouletteRun={...ROULETTE_DEFAULT(),pool,noRepeat,best,lastId:currentId||lastId};
    resetRouletteInput();
    saveRouletteRun();renderRoulette();
    // Restart directly at 1% with another ID (not the previous one where possible).
    spinRoulette();
  }
  function navigate(page){if(page==='rankings'&&bbjDetailOpened){bbjDetailOpened=false;renderRanking();}if(!['home','rankings','stats','roulette','guidelines','submit','contact'].includes(page))page='home';activePage=page;$$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+page));$$('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));history.replaceState(null,'','#'+page);if(window.scrollY>200)$('#page-'+page).scrollIntoView({behavior:'smooth',block:'start'});}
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
  // Holiday styling is decorative only. Snow never handles pointer events or
  // obstructs the list. Reduced-motion users see a static winter header.
  function initHolidayTheme(){
    const today=new Date(), month=today.getMonth(), day=today.getDate();
    const winter=month===11 || (month===0 && day<=6) || (month===10 && day>=25);
    if(!winter)return;
    document.body.classList.add('holiday-mode');
    const layer=el('div','holiday-snow');layer.setAttribute('aria-hidden','true');
    for(let i=0;i<16;i++){
      const flake=el('span','holiday-snowflake',i%3===0?'✧':'❄');
      flake.style.setProperty('--x',((i*37+11)%101)+'%');
      flake.style.setProperty('--duration',(13+(i*7)%17)+'s');
      flake.style.setProperty('--delay',(-((i*13)%32))+'s');
      flake.style.setProperty('--size',(8+(i*5)%9)+'px');
      flake.style.setProperty('--drift',(-18+(i*11)%37)+'px');
      layer.append(flake);
    }
    document.body.append(layer);
  }
  function init(){applyConfig();
    initTheme();
    initHolidayTheme();
    rouletteInitControls();
    $('.brand').addEventListener('click',()=>navigate('home'));
    $$('[data-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.page)));
    const menu=$('#rankingMenu'), trigger=$('[data-page="rankings"]');
    if(menu){
      function alignMenu(){
        const rect=trigger.getBoundingClientRect();
        menu.style.minWidth=rect.width+'px';
        menu.style.left=Math.max(4,Math.min(rect.left,innerWidth-menu.offsetWidth-4))+'px';
        menu.style.top=(rect.bottom+menu.offsetHeight>innerHeight?rect.top-menu.offsetHeight:rect.bottom)+'px';
      }
      menu.addEventListener('toggle',()=>{if(menu.matches(':popover-open'))alignMenu();});
      for(const event of ['scroll','resize'])window.addEventListener(event,()=>{
        if(menu.matches(':popover-open'))alignMenu();
      },{passive:true});
      $('#upcomingLink').addEventListener('click',()=>{
        menu.hidePopover();
        $('#searchInput').value='';
        bbjDetailOpened=false;
        setRankingFilter('upcoming');
        navigate('rankings');
        renderRanking();
        $('#page-rankings').scrollIntoView({block:'start'});
        const heading=$('#page-rankings h2');
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      });
    }
    $$('[data-footer-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.footerPage)));
    $$('[data-page-link]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.pageLink)));
    // Keep the URL, navigation, and visible page in sync, including direct links
    // such as https://bbjlist.space/#roulette and browser Back/Forward.
    window.addEventListener('hashchange',()=>{
      const page=(location.hash||'').slice(1);
      if(['home','rankings','stats','roulette','guidelines','submit','contact'].includes(page))navigate(page);
    });
    $$('.segment').forEach(x=>x.addEventListener('click',()=>{bbjDetailOpened=false;setRankingFilter(x.dataset.filter);renderRanking();}));
    $('#searchInput').addEventListener('input',renderRanking);
    $('#refreshBtn').addEventListener('click',()=>refresh());
    $('#copyDiscordBtn').addEventListener('click',async()=>{
      const handle=clean(C.discordUsername);
      try { await navigator.clipboard.writeText(handle); toast('Discord username copied: '+handle); }
      catch(_) { const t=document.createElement('textarea');t.value=handle;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');toast('Discord username copied: '+handle);}catch(e){toast('Discord: '+handle);}t.remove(); }
    });
    $('#roulettePool').addEventListener('change',e=>{
      const next=e.target.value;
      if(next===rouletteRun.pool)return;
      if((rouletteRun.currentId || rouletteRun.completed>0 || rouletteRun.finished) && !confirm('Switch pools? This restarts the progressive run at 1% with a new ID.')){e.target.value=rouletteRun.pool;return;}
      rouletteRun={...ROULETTE_DEFAULT(),pool:next,noRepeat:rouletteRun.noRepeat,best:rouletteRun.best,lastId:rouletteRun.currentId||rouletteRun.lastId};
      resetRouletteInput();
      saveRouletteRun();renderRoulette();spinRoulette();
    });
    $('#rouletteNoRepeat').addEventListener('change',e=>{rouletteRun.noRepeat=e.target.checked;saveRouletteRun();renderRoulette();});
    $('#rouletteSpinBtn').addEventListener('click',spinRoulette);
    $('#rouletteClearBtn').addEventListener('click',completeRouletteTarget);
    $('#rouletteAchievedInput').addEventListener('input',()=>{
      const input=$('#rouletteAchievedInput');
      const value=Number(input.value);
      const valid=input.value.trim()!=='' && Number.isInteger(value) && value>=0 && value<=100;
      $('#rouletteClearBtn').disabled=rouletteBusy || !rouletteGetCurrent() || rouletteRun.finished || !valid;
      $('#roulettePercentFeedback').classList.remove('is-warning');
      text($('#roulettePercentFeedback'),valid ? (value>=rouletteRun.target ? (value===100 ? '100% means the whole roulette is complete!' : `Next ID will require ${value+1}%.`) : `Need at least ${rouletteRun.target}% to advance. You can keep trying.`) : 'Enter a whole percentage between 0 and 100.');
    });
    $('#rouletteAchievedInput').addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();completeRouletteTarget();}
    });
    $('#rouletteSkipBtn').addEventListener('click',resetRoulette);
    $('#rouletteResetBtn').addEventListener('click',resetRoulette);
    $('#rouletteCopyBtn').addEventListener('click',async()=>{
      const current=rouletteGetCurrent();
      if(!current)return;
      try{await navigator.clipboard.writeText(current.id);toast('Level ID copied: '+current.id);}
      catch(_){toast('Level ID: '+current.id);}
    });
    $('#exploreBtn').addEventListener('click',()=>{navigate('rankings');$('#page-rankings').scrollIntoView({behavior:'smooth',block:'start'});});
    const initial=(location.hash||'').replace('#','');if(['home','rankings','stats','roulette','guidelines','submit','contact'].includes(initial))navigate(initial);
    refresh({quiet:true}).then(()=>{
      const wanted=new URLSearchParams(location.search).get('challenge');
      if(wanted){const found=levels.concat(upcoming).find(x=>norm(x.name)===norm(wanted));if(found){setRankingFilter(kind(found));navigate('rankings');showRankedLevel(found);}}
    });
    if(C.automaticRefreshMinutes>0)setInterval(()=>refresh({quiet:true}),Math.max(1,C.automaticRefreshMinutes)*60*1000);
  }
  document.addEventListener('DOMContentLoaded',init);
})();

