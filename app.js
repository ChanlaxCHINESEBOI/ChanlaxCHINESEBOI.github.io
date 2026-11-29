'use strict';

(() => {
  const C = Object.assign({siteName:'BobbyBoJangles Challenge List',shortName:'BOBBYBOJANGLES CHALLENGE LIST',brandName:'BobbyBoJangles',brandSubtitle:'CHALLENGE LIST',ownerName:'Ch4nlax',discordUsername:'xgj7',description:'A Geometry Dash community ranking.',sheetId:'',sheetGid:'0',mainListEndsAt:50,extendedListEndsAt:75,enableDemoIfSheetUnavailable:false,automaticRefreshMinutes:5}, window.CHALLENGE_SITE_CONFIG || {});
  const SHEET_URL = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/edit#gid=${encodeURIComponent(C.sheetGid)}`;
  let levels = [], currentFilter = 'main', selectedId = null, activePage = 'home', isDemo = false, lastLoad = null, loadTimer = null;
  let selectedMember = 'Ch4nlax', memberSort = 'verified', memberQuery = '', memberLevelSort = 'rank';
  let rouletteSpinCount = 0, rouletteCurrent = null, rouletteBusy = false, rouletteTimer = null;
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
      const rankText=get('rank');
      // The sheet supplies #1–#50. Remaining rows are currently labelled
      // 'Legacy'; give those rows sequential positions from their sheet order.
      // This supports Main #1–50, Extended #51–75, Legacy #76+ without
      // requiring the owners to manually re-number the old Legacy entries.
      const rankMatch=rankText.match(/^\s*#?\s*(\d+)\s*$/);
      const rank=rankMatch?Number(rankMatch[1]):out.length+1;
      const video=extractLink(get('video'));
      // The BBJ list's ID header is in column J (zero-based index 9).
      // Prefer the mapped ID header, falling back to J if the Visualization
      // response omitted or rearranged the header labels.
      const id=normalizeLevelId(get('id')) || normalizeLevelId(row[9]);
      const rawStatus=get('status').toLowerCase();
      // Keep the spreadsheet label for reference; section membership now
      // follows the configured numeric ranges, regardless of 'Legacy' text.
      const status=rawStatus;
      out.push({uid:`${i}-${norm(name)}`,rank,name,creator:get('creator')||'Unknown creator',verifier:get('verifier'),video,id,description:get('description'),difficulty:get('difficulty'),status,records:get('records'),thumbnail:safeLink(get('thumbnail')),points:get('points'),sourceOrder:i});
    });
    out.sort(compareLevels);
    return out;
  }
  function extractLink(s){ const raw=clean(s); if(!raw)return ''; const match=raw.match(/https?:\/\/[^\s)>,]+/i);return safeLink(match?match[0]:raw); }
  function ytId(url){if(!url)return ''; try {const u=new URL(url);const host=u.hostname.toLowerCase().replace(/^www\./,'');let id='';if(host==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host))id=u.searchParams.get('v') || u.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';} catch{return '';} }
  // The list section always follows position, not the sheet's old labels.
  function kind(level){
    if(!Number.isInteger(level.rank)||level.rank<1)return 'legacy';
    if(level.rank<=C.mainListEndsAt)return 'main';
    if(level.rank<=C.extendedListEndsAt)return 'extended';
    return 'legacy';
  }
  // Main + Extended count as active ranked levels; Legacy remains archived.
  function ranked(level){return Number.isInteger(level.rank)&&level.rank>0&&kind(level)!=='legacy';}
  // Still show the position of a Legacy entry (#76+) for clarity.
  function rankLabel(level){return Number.isInteger(level.rank)&&level.rank>0?'#'+level.rank:'Legacy';}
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
  function filtered(){const q=norm($('#searchInput').value);return levels.filter(x=>(currentFilter==='all'||kind(x)===currentFilter)&&(!q||[x.name,x.creator,x.verifier,displayMemberName(x.creator),displayMemberName(x.verifier),x.id,x.difficulty].some(v=>norm(v).includes(q))));}
  function renderRanking(){
    const visible=filtered();const list=$('#levelList');list.replaceChildren();
    text($('#shownCount'),visible.length+' FOUND');text($('#rangeStat'),fmt(visible.length));
    if(!visible.length){const empty=el('div','list-empty');empty.append(el('span','empty-mark','◇'),el('strong','',levels.length?'No challenges found':'No rankings available yet'),el('p','',levels.length?'Try a different search or list section.':'The public spreadsheet could not be read. Use Refresh or check the spreadsheet viewing permissions.'));list.append(empty);renderDetail(null);return;}
    if(!visible.some(x=>x.uid===selectedId))selectedId=visible[0].uid;
    visible.forEach(level=>{
      const btn=el('button','level-row'+(level.uid===selectedId?' selected':''));btn.type='button';btn.setAttribute('aria-pressed',String(level.uid===selectedId));
      btn.append(el('span','level-position',rankLabel(level)));
      const mark=el('span','level-mark');mark.append(el('span','level-mark-inner','◆'));btn.append(mark);
      const info=el('span','level-info');
      info.append(el('strong','level-name',level.name),el('small','level-by','by '+displayMemberName(level.creator)));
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
    const header=el('div','detail-header');const crumb=el('div','detail-crumb');crumb.append(el('span','','CHALLENGE DETAILS'),el('span','crumb-dot','/'),el('span','crumb-highlight',rankLabel(level)));header.append(crumb);
    const actions=el('div','detail-actions');const share=el('button','small-icon-button');share.title='Copy link to this challenge';share.setAttribute('aria-label','Copy challenge link');share.textContent='↗';share.addEventListener('click',async()=>{const link=new URL(location.href);link.searchParams.set('challenge',level.name);try{await navigator.clipboard.writeText(link.href);toast('Challenge link copied.');}catch{toast('Challenge: '+level.name);}});actions.append(share);header.append(actions);root.append(header);
    const marquee=el('div','detail-titlebox');const pill=el('span','rank-pill',`${rankLabel(level)} · ${kind(level).toUpperCase()} LIST`);marquee.append(pill,el('h3','detail-title',level.name));
    const by=el('div','title-by');
    by.append(document.createTextNode('Created by '),el('strong','',displayMemberName(level.creator)));
    if (level.id) by.append(el('span','title-level-id',' · Level ID: '+level.id));
    marquee.append(by);root.append(marquee);
    const cover=el('div','video-showcase');const id=ytId(level.video);const imgUrl=level.thumbnail || (id?`https://i.ytimg.com/vi/${id}/hqdefault.jpg`:'');
    if(imgUrl){const img=el('img','cover-image');img.src=imgUrl;img.alt='Challenge video thumbnail';img.loading='lazy';img.onerror=()=>{img.remove();cover.classList.add('abstract-cover');};cover.append(img);}else cover.classList.add('abstract-cover');
    const texture=el('div','video-texture');texture.append(el('div','cover-decoration'),el('div','cover-cross','✧'));cover.append(texture);
    const play=playButton(level);if(play)cover.append(play);else if(level.video){const external=el('a','external-video','OPEN VERIFICATION VIDEO ↗');external.href=level.video;external.target='_blank';external.rel='noopener noreferrer';cover.append(external);}else {cover.append(el('div','no-video-icon','▷'),el('div','no-video-text','NO VIDEO ADDED YET'));}
    if(level.video){const watch=el('a','watch-overlay','WATCH VERIFICATION ↗');watch.href=level.video;watch.target='_blank';watch.rel='noopener noreferrer';cover.append(watch);}
    root.append(cover);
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
  const picture=user===norm(C.ownerName) ? 'owner-avatar.jpg'
    : user==='mrrasclat' ? 'mr-rasclat-pfp.png'
    : user==='krystianlolol' ? 'krystianlolol-pfp.png'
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
    button.append(el('span','home-level-rank','#'+level.rank));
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
  currentFilter='all';
  $$('.segment').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
  $('#searchInput').value='';
  selectedId=level.uid;navigate('rankings');renderRanking();
  if(window.innerWidth<780)$('#detailPanel').scrollIntoView({behavior:'smooth',block:'start'});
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

  function rouletteLevels(pool){
    return levels.filter(level => {
      if(!level.id) return false;
      if(pool === 'all') return true;
      return kind(level) === pool;
    });
  }
  function roulettePoolTitle(pool){
    return ({main:'MAIN LIST',extended:'EXTENDED',legacy:'LEGACY',all:'ALL CHALLENGES'})[pool] || 'MAIN LIST';
  }
  function rouletteRankText(level){
    if(!level) return '—';
    return kind(level)==='legacy' ? `#${level.rank} · LEGACY` : `#${level.rank} · ${kind(level).toUpperCase()}`;
  }
  function renderRoulette(){
    const select=$('#roulettePool');
    if(!select) return;
    const pool=select.value || 'main';
    const poolLevels=rouletteLevels(pool);
    text($('#roulettePoolLabel'), roulettePoolTitle(pool));
    text($('#rouletteAvailableCount'), fmt(poolLevels.length));
    text($('#rouletteLastType'), poolLevels.length ? 'ID ONLY' : 'NO IDS');
    text($('#rouletteRankType'), rouletteCurrent && (pool==='all' || kind(rouletteCurrent)===pool) ? rouletteRankText(rouletteCurrent) : '—');
    text($('#rouletteSpinCount'), rouletteSpinCount ? `SPIN ${String(rouletteSpinCount).padStart(2,'0')}` : 'READY');
    const display=$('#rouletteIdDisplay');
    const sub=$('#rouletteRankDisplay');
    const fill=$('#rouletteRevealFill');
    const copyBtn=$('#rouletteCopyBtn');
    copyBtn.disabled = !(rouletteCurrent && rouletteCurrent.id && !rouletteBusy && (pool==='all' || kind(rouletteCurrent)===pool));
    if(rouletteBusy){
      display.textContent='••••••••';
      sub.innerHTML='Scanning the list for a random <strong>ID</strong>…';
      fill.style.width='100%';
      return;
    }
    const validCurrent = rouletteCurrent && rouletteCurrent.id && (pool==='all' || kind(rouletteCurrent)===pool);
    if(validCurrent){
      text(display, rouletteCurrent.id);
      sub.innerHTML=`Rolled from <strong>${roulettePoolTitle(pool)}</strong> · Rank ${rankLabel(rouletteCurrent)}`;
      fill.style.width='100%';
    } else {
      text(display, '—');
      sub.innerHTML = poolLevels.length ? 'Press <strong>Spin roulette</strong> to begin.' : 'No challenges with level IDs are available in this pool.';
      fill.style.width='0%';
    }
  }
  function spinRoulette(){
    const select=$('#roulettePool');
    if(!select || rouletteBusy) return;
    const pool=select.value || 'main';
    const poolLevels=rouletteLevels(pool);
    if(!poolLevels.length){
      rouletteCurrent=null;
      renderRoulette();
      toast('No level IDs were found in that roulette pool.');
      return;
    }
    const spinBtn=$('#rouletteSpinBtn');
    rouletteBusy=true;
    spinBtn.disabled=true;
    spinBtn.textContent='Spinning…';
    const start=Date.now();
    clearInterval(rouletteTimer);
    const display=$('#rouletteIdDisplay');
    const sub=$('#rouletteRankDisplay');
    const fill=$('#rouletteRevealFill');
    fill.style.width='14%';
    renderRoulette();
    rouletteTimer=setInterval(()=>{
      const temp=poolLevels[Math.floor(Math.random()*poolLevels.length)];
      text(display,temp.id||'—');
      sub.innerHTML='Locking in a random <strong>ID</strong>…';
      const progress=Math.min(96,14+((Date.now()-start)/12));
      fill.style.width=progress+'%';
      if(Date.now()-start > 1350){
        clearInterval(rouletteTimer);
        const final=poolLevels[Math.floor(Math.random()*poolLevels.length)];
        rouletteCurrent=final;
        rouletteSpinCount+=1;
        rouletteBusy=false;
        spinBtn.disabled=false;
        spinBtn.textContent='Spin roulette ✦';
        const card=$('#rouletteResultCard');
        card.classList.remove('roulette-flash');
        void card.offsetWidth;
        card.classList.add('roulette-flash');
        renderRoulette();
        toast('Roulette landed on level ID '+final.id);
      }
    },90);
  }


  function navigate(page){if(!['home','rankings','stats','roulette','guidelines','contact'].includes(page))page='home';activePage=page;$$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+page));$$('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));history.replaceState(null,'','#'+page);if(window.scrollY>200)$('#page-'+page).scrollIntoView({behavior:'smooth',block:'start'});}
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
    $('.brand').addEventListener('click',()=>navigate('home'));
    $$('[data-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.page)));
    $$('[data-footer-page]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.footerPage)));
    $$('[data-page-link]').forEach(x=>x.addEventListener('click',()=>navigate(x.dataset.pageLink)));
    // Keep the URL, navigation, and visible page in sync, including direct links
    // such as https://bbjlist.space/#roulette and browser Back/Forward.
    window.addEventListener('hashchange',()=>{
      const page=(location.hash||'').slice(1);
      if(['home','rankings','stats','roulette','guidelines','contact'].includes(page))navigate(page);
    });
    $$('.segment').forEach(x=>x.addEventListener('click',()=>{currentFilter=x.dataset.filter;$$('.segment').forEach(b=>b.classList.toggle('active',b===x));renderRanking();}));
    $('#searchInput').addEventListener('input',renderRanking);
    $('#refreshBtn').addEventListener('click',()=>refresh());
    $('#copyDiscordBtn').addEventListener('click',async()=>{
      const handle=clean(C.discordUsername);
      try { await navigator.clipboard.writeText(handle); toast('Discord username copied: '+handle); }
      catch(_) { const t=document.createElement('textarea');t.value=handle;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');toast('Discord username copied: '+handle);}catch(e){toast('Discord: '+handle);}t.remove(); }
    });
    $('#roulettePool').addEventListener('change',()=>renderRoulette());
    $('#rouletteSpinBtn').addEventListener('click',spinRoulette);
    $('#rouletteCopyBtn').addEventListener('click',async()=>{
      if(!(rouletteCurrent && rouletteCurrent.id)) return;
      try { await navigator.clipboard.writeText(rouletteCurrent.id); toast('Level ID copied: '+rouletteCurrent.id); }
      catch(_) { toast('Level ID: '+rouletteCurrent.id); }
    });
    $('#exploreBtn').addEventListener('click',()=>{navigate('rankings');$('#page-rankings').scrollIntoView({behavior:'smooth',block:'start'});});
    const initial=(location.hash||'').replace('#','');if(['home','rankings','stats','roulette','guidelines','contact'].includes(initial))navigate(initial);
    refresh({quiet:true}).then(()=>{
      const wanted=new URLSearchParams(location.search).get('challenge');
      if(wanted){const found=levels.find(x=>norm(x.name)===norm(wanted));if(found){currentFilter='all';$$('.segment').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));selectedId=found.uid;renderRanking();}}
    });
    if(C.automaticRefreshMinutes>0)setInterval(()=>refresh({quiet:true}),Math.max(1,C.automaticRefreshMinutes)*60*1000);
  }
  document.addEventListener('DOMContentLoaded',init);
})();
