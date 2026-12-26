(function () {
  'use strict';

  const DATA = window.__EBM_DATA__;
  const MEDIA = window.__EBM_MEDIA__ || { mode: 'path', base: 'ebm_media/', map: {} };
  const STORE_KEY = 'mdcu_ebm_3000502_v6_state';
  const V5_STORE_KEY = 'mdcu_ebm_3000502_v5_state';
  const OLD_STORE_KEY = 'mdcu_ebm_3000502_v2_state';
  const CORE_FAST_CHS = new Set([0, 2, 6, 7, 8, 9, 10, 12, 14]);
  const OPT_KEYS = ['A', 'B', 'C', 'D', 'E'];
  const MDCU_YEARS = [72, 73, 74, 75, 76, 77];

  const TOPIC_CATS = [
    { id: 'all',     label: 'All',                       color: 'var(--accent)',      chs: null },
    { id: 'basics',  label: 'Basics & Diagnosis',        color: 'var(--cat-basics)',  chs: new Set([1, 2, 3, 4, 5]) },
    { id: 'therapy', label: 'Therapy & SR',              color: 'var(--cat-therapy)', chs: new Set([6, 7]) },
    { id: 'obs',     label: 'Observational & Prognosis', color: 'var(--cat-obs)',     chs: new Set([8, 9]) },
    { id: 'econ',    label: 'Econ · CPG · AI · Groups',  color: 'var(--cat-econ)',    chs: new Set([10, 11, 12, 13, 14]) }
  ];

  const PALETTES = [
    { id: 'graphite',  nm: 'Graphite',  lb: '#f5f5f7', la: '#0071e3', db: '#000000', da: '#0a84ff' },
    { id: 'paper',     nm: 'Paper',     lb: '#efede4', la: '#1b365d', db: '#12110e', da: '#9fb8dc' },
    { id: 'seashore',  nm: 'Seashore',  lb: '#e6f2f6', la: '#0098c7', db: '#06161c', da: '#45c6ea' },
    { id: 'waterfall', nm: 'Waterfall', lb: '#e6f4ec', la: '#06a07b', db: '#06160f', da: '#2ed6a6' },
    { id: 'evergreen', nm: 'Evergreen', lb: '#ebf4e9', la: '#2f9e4f', db: '#0a140a', da: '#5ec970' },
    { id: 'harbor',    nm: 'Harbor',    lb: '#eaeff4', la: '#4a72a0', db: '#0a0e13', da: '#86abd2' },
    { id: 'midnight',  nm: 'Midnight',  lb: '#e9edfb', la: '#3250e0', db: '#060814', da: '#7f98ff' },
    { id: 'twilight',  nm: 'Twilight',  lb: '#f1eafb', la: '#7b3fd4', db: '#0f0a18', da: '#b48cff' },
    { id: 'rosewood',  nm: 'Rosewood',  lb: '#fbe9ef', la: '#c43264', db: '#160a0f', da: '#f07aa6' },
    { id: 'ember',     nm: 'Ember',     lb: '#fceee4', la: '#d1551f', db: '#160d06', da: '#ff925a' },
    { id: 'dune',      nm: 'Dune',      lb: '#f8f1df', la: '#b5871a', db: '#14110a', da: '#e8b23e' }
  ];

  // Dynamic Zero-Level Glossary (219+ EBM & stats terms from DATA.glossary)
  const GLOSS_LIST = Array.isArray(DATA.glossary) ? DATA.glossary : [];
  const GLOSS_BY_ID = Object.create(null);
  const GLOSS_CI = Object.create(null);
  const GLOSS_EXACT = Object.create(null);
  const _glossAllKeys = [];
  GLOSS_LIST.forEach(e => {
    if (!e || !e.id) return;
    GLOSS_BY_ID[e.id] = e;
    (e.terms || []).forEach(k => {
      if (!k) return;
      const kl = k.toLowerCase();
      if (!GLOSS_CI[kl]) { GLOSS_CI[kl] = e.id; _glossAllKeys.push(k); }
    });
    (e.exact || []).forEach(k => {
      if (!k) return;
      if (!GLOSS_EXACT[k]) { GLOSS_EXACT[k] = e.id; _glossAllKeys.push(k); }
    });
  });
  _glossAllKeys.sort((a, b) => b.length - a.length);
  const GLOSS_RE = _glossAllKeys.length
    ? new RegExp('(' + _glossAllKeys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi')
    : null;
  function resolveGlossId(tok) {
    if (GLOSS_EXACT[tok]) return GLOSS_EXACT[tok];
    const kl = tok.toLowerCase();
    if (GLOSS_CI[kl]) return GLOSS_CI[kl];
    return null;
  }

  // Default state + seamless migration from v5
  function defaultState() {
    return {
      tab: 'home',          // home | lessons | sba | crq
      ch: 0,
      fastOnly: false,
      railCollapsed: false,
      floatCdMode: 'full',  // full | mini | off
      readChs: {},
      grpFilter: 'ALL',
      qaDayFilter: 'ALL',
      // QBank filters (Friend's flow)
      qbCat: 'all',         // all | basics | therapy | obs | econ
      qbMode: 'study',      // study | saved | wrong | mock | progress
      qbSearch: '',
      qbSource: 'all',      // all | past | new | pred
      qbYrFrom: '72',
      qbYrTo: '77',
      qbYield: 'all',       // all | high | med | base
      qbCh: 'all',          // all | '1'..'14'
      qbShuffle: false,
      qbUnans: false,
      qbWrongOnly: false,
      qbRetry: false,
      qbShowAns: false,
      qbAutoNext: false,
      qbIdx: 0,
      hmMode: 'acc',        // acc | cov | weight
      mobFltOpen: false,
      // Progress data
      ans: {},
      elim: {},
      struck: {},           // qid -> { 'B': true }
      wrongEver: {},
      saved: {},
      notes: {},
      hints: {},
      mock: null,           // { mode, ids, ans, idx, endAt, pausedLeft, paused, done }
      // CRQ
      crqScope: 'all',      // all | past | pred | fw
      crqId: 'CRQ1',
      crqDrafts: {}, crqOpen: {}
    };
  }

  function loadState() {
    const def = defaultState();
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign(def, JSON.parse(raw));
      const v5Raw = localStorage.getItem(V5_STORE_KEY);
      if (v5Raw) {
        const v5 = JSON.parse(v5Raw);
        ['tab','ch','fastOnly','readChs','grpFilter','ans','elim','wrongEver','saved','notes','hints','crqScope','crqId','crqOpen'].forEach(k => {
          if (v5 && v5[k] !== undefined) def[k] = v5[k];
        });
        if (typeof v5.sbaShowAns === 'boolean') def.qbShowAns = v5.sbaShowAns;
        if (typeof v5.sbaRetry === 'boolean') def.qbRetry = v5.sbaRetry;
        if (typeof v5.sbaUnans === 'boolean') def.qbUnans = v5.sbaUnans;
        if (typeof v5.sbaShuffle === 'boolean') def.qbShuffle = v5.sbaShuffle;
        return def;
      }
      const oldRaw = localStorage.getItem(OLD_STORE_KEY);
      if (oldRaw) {
        const old = JSON.parse(oldRaw);
        if (old && old.read && typeof old.read === 'object') {
          Object.keys(old.read).forEach(k => { if (old.read[k]) def.readChs[k] = true; });
        }
      }
    } catch (_) {}
    return def;
  }

  let ST = loadState();
  if (!(ST.mock && !ST.mock.done && ST.qbMode==='mock' && ST.tab==='sba')) ST.tab='home';
  let mockTick = null;
  let shuffledOrder = null;
  let currentPool = [];
  let drawerChId = null;
  let openOpts = {};      // qid -> Set of manually toggled choice keys when solved
  let lastTriedKey = null;
  let autoNextTimer = null;
  let undoBackup = null;
  let undoTimer = null;
  let holdTimer = null;
  let toastSeq = 0;

  const syncFields=['readChs','ans','wrongEver','saved','notes','crqDrafts'];
  const sessionKey=STORE_KEY+'.login';
  function stored(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
  let session=stored(sessionKey),running=false,scheduleId,again=false,notice='';
  const baseKey=()=>STORE_KEY+'.base.'+session.user;
  const flatten=o=>Object.fromEntries(syncFields.flatMap(f=>Object.entries(o[f]||{}).map(([k,v])=>[f+':'+k,v])));
  function applyCloud(o){
    for(const f of syncFields)ST[f]={};
    for(const [k,v] of Object.entries(o)){
      const split=k.indexOf(':'),f=k.slice(0,split),id=k.slice(split+1);
      if(!syncFields.includes(f)||!(/^[0-9]{1,3}$/.test(id)||/^CRQ\d+:\d+\.\d+$/.test(id)))continue;
      if(f==='ans'&&(typeof v!=='string'||!/^[A-E]$/.test(v)))continue;
      if(f==='wrongEver'&&(!Number.isSafeInteger(v)||v<0))continue;
      if(['notes','crqDrafts'].includes(f)?typeof v!=='string':!['wrongEver','ans'].includes(f)&&typeof v!=='boolean')continue;
      ST[f][id]=v;
    }
  }
  const equal=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>v===b[k]);
  async function rpc(action,data){
    const r=await fetch('https://mxpdroshejnlhuipdyng.supabase.co/rest/v1/rpc/ebm_'+action+'_v1',{method:'POST',headers:{'Content-Type':'application/json',apikey:'sb_publishable_b0c9HgRM638oGPXa6569qA_gg7D8EpX'},body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Error('Connection failed. Retry sync.');
    const result=await r.json();
    if(result.error)throw Error(result.error);
    return result;
  }
  function status(msg){notice=msg;if($('syncStatus'))$('syncStatus').textContent=msg}
  function queueSync(){
    if(!session||equal(flatten(ST),stored(baseKey())||{}))return;
    clearTimeout(scheduleId);scheduleId=setTimeout(()=>syncNow(false),1100);
  }
  async function syncNow(manual){
    if(!session)return;
    if(running){again=true;return}
    const owner=session;
    if(stored(sessionKey)?.ticket!==owner.ticket)return;
    running=true;status('Syncing…');
    try{
      const base=stored(baseKey())||{};
      let remote=await rpc('sync',{ticket:owner.ticket});
      for(let attempt=0;attempt<4;attempt++){
        if(session!==owner||stored(sessionKey)?.ticket!==owner.ticket)return;
        const local=flatten(ST),merged={...remote.payload};
        for(const k of new Set([...Object.keys(base),...Object.keys(local)])){
          if(local[k]===base[k])continue;
          if(merged[k]!==base[k]&&merged[k]!==local[k]&&/^(notes|crqDrafts):/.test(k)&&merged[k]){
            merged[k]=local[k]?local[k]+'\n\n[Other device]\n'+merged[k]:merged[k];
          }else if(local[k]===undefined)delete merged[k];else merged[k]=local[k];
        }
        if(!equal(merged,remote.payload)){
          const result=await rpc('sync',{ticket:owner.ticket,expected:remote.rev,changes:merged});
          if(!result.saved){remote=result;continue}
        }
        if(session!==owner||stored(sessionKey)?.ticket!==owner.ticket)return;
        const current=flatten(ST);
        if(!equal(current,local)){
          localStorage.setItem(baseKey(),JSON.stringify(local));again=true;return;
        }
        if(!equal(merged,current)){
          if(document.activeElement?.matches('#viewRoot textarea,#viewRoot input')){status('Finish editing to refresh');scheduleId=setTimeout(()=>syncNow(false),2500);return}
          bookmark();applyCloud(merged);render(false);resume();
        }
        localStorage.setItem(STORE_KEY,JSON.stringify(ST));
        localStorage.setItem(baseKey(),JSON.stringify(merged));
        status('Synced · '+new Date().toLocaleTimeString());if(manual)toast('Progress synced');
        return;
      }
      throw Error('Changes pending. Retry sync.');
    }catch(e){status(e.message==='Session expired'?'Session expired. Sign in again.':'Sync pending · '+e.message);if(manual||e.message==='Session expired')toast(notice)}
    finally{running=false;if(again){again=false;setTimeout(()=>syncNow(false),300)}}
  }
  function cloudPanel(){
    return '<div class="set-sub">EBM Cloud Sync</div><div class="sync-panel">'+(session?
      '<div>Signed in · '+esc(session.user)+'</div><button class="btn sm pri" id="syncNow">Sync now</button> <button class="btn sm" id="syncOut">Sign out</button>':
      '<p>Separate EBM account · Use a new PIN. This browser stays signed in for 30 days.</p><input autocomplete="username" id="syncUser" aria-label="Username" placeholder="Username (3–32 letters, numbers, _)"><input id="syncPin" type="password" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="PIN" placeholder="PIN (6–12 digits)"><label><input type="checkbox" id="syncImport"> Merge this device’s progress, notes and CRQ drafts into this account</label><button class="btn sm pri" id="syncLogin">Sign in</button> <button class="btn sm" id="syncCreate">Create account</button>')+'<div role="status" id="syncStatus">'+esc(notice)+'</div></div>';
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('#syncLogin,#syncCreate,#syncOut,#syncNow');if(!b)return;
    if(b.id==='syncNow'){syncNow(true);return}
    if(running){status('Sync in progress');return}
    running=true;
    try{
      if(b.id==='syncOut'){
        if(!equal(flatten(ST),stored(baseKey())||{})&&!confirm('Unsynced edits will be removed from this browser. Sign out?'))return;
        try{await rpc('sync',{ticket:session.ticket,signout:true})}catch(e){if(e.message!=='Session expired')throw e}
        localStorage.removeItem(baseKey());localStorage.removeItem(sessionKey);session=null;
        ST=stored(STORE_KEY+'.guest')||defaultState();localStorage.removeItem(STORE_KEY+'.guest');
      }else{
        const user=$('syncUser').value.trim().toLowerCase(),passcode=$('syncPin').value,importLocal=$('syncImport').checked;
        if(!/^[a-z0-9_]{3,32}$/.test(user)||!/^\d{6,12}$/.test(passcode))throw Error('Check username and PIN format.');
        status('Connecting…');
        const result=await rpc('access',{handle:user,passcode,signup:b.id==='syncCreate'});
        const guest=flatten(ST);
        localStorage.setItem(STORE_KEY+'.guest',JSON.stringify(ST));
        session={user,...result};localStorage.setItem(sessionKey,JSON.stringify(session));
        localStorage.removeItem(baseKey());ST=defaultState();if(importLocal)applyCloud(guest);
      }
      clearTimeout(undoTimer);undoBackup=null;clearTimeout(autoNextTimer);clearInterval(mockTick);
      positions.clear();localStorage.setItem(STORE_KEY,JSON.stringify(ST));notice='';render(false);openSettings();
      if(session)setTimeout(()=>syncNow(true),0);
    }catch(err){status(err.message)}
    finally{running=false}
  });
  window.addEventListener('storage',e=>{if(e.key===sessionKey)location.reload()});
  window.addEventListener('online',()=>syncNow(false));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncNow(false)});

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(ST)); queueSync(); return true; } catch (_) { return false; }
  }

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function imgSrc(id) {
    const file = (MEDIA.map && MEDIA.map[id]) || `${id}.jpg`;
    return MEDIA.mode === 'inline' ? file : `${MEDIA.base || 'ebm_media/'}${file}`;
  }

  function renderFigs(figs) {
    if (!figs || !figs.length) return '';
    return `<div class="fig-grid">${figs.map(f => {
      const src = esc(imgSrc(f.id));
      const cap = esc(f.cap || '');
      return `<figure class="fig-box" data-lb="${src}" data-cap="${cap}"><img src="${src}" alt="${cap || 'Figure'}" loading="lazy">${cap ? `<figcaption class="fig-cap">${cap}</figcaption>` : ''}</figure>`;
    }).join('')}</div>`;
  }

  function linkGloss(html) {
    if (!GLOSS_RE || !html) return html || '';
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const walk = (node, seen) => {
      if (node.nodeType === 3) {
        const txt = node.nodeValue;
        if (!txt || txt.trim().length < 2) return;
        GLOSS_RE.lastIndex = 0;
        let match, lastIdx = 0;
        const frags = [];
        while ((match = GLOSS_RE.exec(txt)) !== null) {
          const term = match[1];
          const gid = resolveGlossId(term);
          if (!gid) continue;
          const before = match.index > 0 ? txt[match.index - 1] : ' ';
          const after = match.index + term.length < txt.length ? txt[match.index + term.length] : ' ';
          if (/[A-Za-z0-9]/.test(before) || /[A-Za-z0-9]/.test(after) || seen.has(gid)) continue;
          seen.add(gid);
          if (match.index > lastIdx) frags.push(document.createTextNode(txt.slice(lastIdx, match.index)));
          const sp = document.createElement('span');
          sp.className = 'gl';
          sp.dataset.gid = gid;
          sp.textContent = term;
          frags.push(sp);
          lastIdx = match.index + term.length;
        }
        if (frags.length) {
          if (lastIdx < txt.length) frags.push(document.createTextNode(txt.slice(lastIdx)));
          const wrap = document.createDocumentFragment();
          frags.forEach(n => wrap.appendChild(n));
          node.parentNode.replaceChild(wrap, node);
        }
      } else if (node.nodeType === 1 && !/^(CODE|PRE|BUTTON|A|SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(node.tagName)) {
        const nextSeen = /^(P|LI|TD|TH|H3|H4|BLOCKQUOTE)$/.test(node.tagName) ? new Set() : seen;
        Array.from(node.childNodes).forEach(ch => walk(ch, nextSeen));
      }
    };
    walk(tmp, new Set());
    return tmp.innerHTML;
  }

  // Stacked Toasts (MDCU AC style)
  function toast(msg) {
    const wrap = $('toast');
    if (!wrap) return;
    const item = document.createElement('div');
    item.className = 'ti in';
    item.dataset.id = String(++toastSeq);
    item.textContent = msg;
    wrap.appendChild(item);
    const items = Array.from(wrap.children);
    while (items.length > 3) {
      wrap.removeChild(items.shift());
    }
    restackToasts();
    setTimeout(() => {
      item.classList.add('out');
      setTimeout(() => { if (item.parentNode) item.parentNode.removeChild(item); restackToasts(); }, 260);
    }, 2200);
  }
  function restackToasts() {
    const wrap = $('toast');
    if (!wrap) return;
    const items = Array.from(wrap.children);
    items.forEach((el, i) => {
      el.style.setProperty('--k', String(items.length - 1 - i));
    });
  }

  // Rolling odometer digits helper
  function rollHTML(valStr) {
    return `<span class="roll" data-roll="${esc(valStr)}">${String(valStr).split('').map(ch => {
      if (!/\d/.test(ch)) return `<span>${esc(ch)}</span>`;
      const d = Number(ch);
      return `<span class="rd"><span class="rs" data-d="${d}" style="transform:translateY(${-d}em)">${'0123456789'.split('').map(n => `<span>${n}</span>`).join('')}</span></span>`;
    }).join('')}</span>`;
  }

  // Live countdown until exam (Mon 28 Dec 2026 09:00–11:30 +07:00)
  const EXAM_START_MS = new Date('2026-12-28T09:00:00+07:00').getTime();
  const EXAM_END_MS = new Date('2026-12-28T11:30:00+07:00').getTime();
  let countdownTimer = null;

  function examCountdownInfo() {
    const now = Date.now();
    const diff = EXAM_START_MS - now;
    if (diff <= 0) {
      if (now < EXAM_END_MS) {
        const left = EXAM_END_MS - now;
        const hh = Math.floor(left / 3600000);
        const mm = String(Math.floor((left % 3600000) / 60000)).padStart(2, '0');
        const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
        return { text: `In exam · ${hh}:${mm}:${ss} left`, short: `${hh}:${mm}:${ss}`, mini: `${hh}h ${mm}m`, state: 'live' };
      }
      return { text: 'Exam finished', short: 'Done', mini: 'Done', state: 'done' };
    }
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = n => String(n).padStart(2, '0');
    const hrsLeft = diff / 3600000;
    const state = hrsLeft < 6 ? 'urgent' : hrsLeft < 24 ? 'warn' : 'ok';
    const text = d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
    const short = d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
    const mini = d > 0 ? `${d}d ${h}h` : (h > 0 ? `${h}h ${pad(m)}m` : `${m}m ${pad(s)}s`);
    return { text, short, mini, state };
  }

  function examCountdownPillHTML() {
    const { text, state } = examCountdownInfo();
    return `<span class="hero-pill cd-pill cd-${state}" data-countdown-pill title="Exam: Mon 28 Dec 2026 · 09:00–11:30 (GMT+7)"><span class="pdot"></span><span class="cd-lbl">Exam in</span><span class="cd-txt" data-countdown-txt>${esc(text)}</span></span>`;
  }

  function updateCountdowns() {
    const info = examCountdownInfo();
    const { text, short, mini, state } = info;
    const pills = document.querySelectorAll('[data-countdown-pill]');
    pills.forEach(p => {
      p.className = `hero-pill cd-pill cd-${state}`;
      const lbl = p.querySelector('.cd-lbl');
      if (lbl) lbl.style.display = (state === 'live' || state === 'done') ? 'none' : '';
      const txt = p.querySelector('[data-countdown-txt]');
      if (txt) txt.textContent = text;
    });
    const fl = $('floatCd');
    if (fl) {
      const mode = ST.floatCdMode || 'full';
      const isOff = mode === 'off';
      const isMini = mode === 'mini';
      fl.className = `float-cd cd-${state}${isMini ? ' mini' : ''}${isOff ? ' hide' : ''}`;
      fl.title = isMini
        ? `Exam: Mon 28 Dec 2026 · 09:00–11:30 (GMT+7) · ${text} · Click to expand`
        : 'Exam: Mon 28 Dec 2026 · 09:00–11:30 (GMT+7) · Click for mini view';
      const fTxt = $('floatCdTxt');
      if (fTxt) fTxt.textContent = isMini ? mini : short;
    }
  }

  function startCountdownLoop() {
    updateCountdowns();
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(updateCountdowns, 1000);
  }

  function catOfCh(ch) {
    for (const c of TOPIC_CATS) {
      if (c.chs && c.chs.has(Number(ch))) return c;
    }
    return TOPIC_CATS[1];
  }

  function parseYears(q) {
    const yrs = (q.yrs && q.yrs.length ? q.yrs : [q.year]).map(y => Number(String(y).replace(/[^\d]/g, ''))).filter(n => n >= 70 && n <= 80);
    return yrs;
  }

  function qSourceBucket(q) {
    if (q.source_type === 'past') return 'past';
    if (q.source_type === 'extra_pred') return 'pred';
    return 'new';
  }

  function yieldLabel(y) {
    if (y === 'high') return 'High';
    if (y === 'med') return 'Medium';
    return 'Lower';
  }

  function starsText(n) { return '★'.repeat(Math.max(1, Math.min(3, n || 1))); }
  function getLesson(id) { return DATA.lessons.find(l => l.id === Number(id)) || DATA.lessons[0]; }

  function crqBadgeText(c) {
    if (c.source_type === 'past') return c.year_tag;
    if (/14/.test(c.year_tag)) return 'Predicted 2569 · Group 14';
    if (/WS3/i.test(c.year_tag)) return 'Predicted 2569 · WS3';
    if (/ToS/i.test(c.year_tag)) return 'Predicted 2569 · ToS Integrated';
    return 'Predicted 2569 · TIA Cohort';
  }

  function qSourceBadge(q) {
    if (q.source_type === 'past') return `<span class="chip past">Past exam · MDCU ${esc(q.year)}</span>`;
    if (q.source_type === 'extra_pred') return `<span class="chip extra">Predicted · 2569</span>`;
    return `<span class="chip new">New · ToS 2569</span>`;
  }

  // Sliding pill indicator helper (MDCU AC jelly feel)
  function syncIndicator(container, selector, indEl, padTop) {
    if (!container || !indEl) return;
    const active = container.querySelector(selector);
    if (!active) { indEl.style.opacity = '0'; return; }
    container.classList.add('has-ind');
    const cRect = container.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    if (!aRect.width) { indEl.style.opacity = '0'; return; }
    const x = aRect.left - cRect.left + container.scrollLeft;
    indEl.style.width = `${aRect.width}px`;
    if (padTop !== undefined) {
      indEl.style.top = `${padTop}px`;
      indEl.style.height = `${Math.max(20, aRect.height)}px`;
    }
    indEl.style.transform = `translateX(${x}px)`;
    indEl.style.opacity = '1';
  }

  function syncNavIndicator() {
    requestAnimationFrame(() => {
      syncIndicator($('topNav'), '.tnav.on', $('navInd'));
      const mSeg = document.querySelector('.mode-seg');
      const mInd = document.getElementById('modeSegInd');
      if (mSeg && mInd) syncIndicator(mSeg, 'button.on', mInd, 3);
    });
  }

  function attachPBlur(scrollEl) {
    if (!scrollEl || scrollEl.dataset.pblurBound) return;
    scrollEl.dataset.pblurBound = '1';
    const onScroll = () => {
      const pb = scrollEl.querySelector('.pblur');
      if (pb) pb.classList.toggle('on', scrollEl.scrollTop > 8);
    };
    scrollEl.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function updateNavUI() {
    document.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === ST.tab));
    const ftr = $('quizFtr');
    const showFtr = ST.tab === 'sba' && ST.qbMode !== 'progress' && !(ST.qbMode === 'mock' && (!ST.mock || ST.mock.done));
    ftr.classList.toggle('hide', !showFtr);
    if ($('navLesCount')) $('navLesCount').textContent = DATA.lessons.length;
    if ($('navSbaCount')) $('navSbaCount').textContent = DATA.qbank.length;
    if ($('navCrqCount')) $('navCrqCount').textContent = DATA.crqs.length;
    syncNavIndicator();
  }

  const positions=new Map();
  function pageKey(){return ST.tab==='home'?'home':ST.tab==='lessons'?'L'+ST.ch:ST.tab==='crq'?'C'+ST.crqId+ST.crqScope:'Q'+ST.qbMode+ST.qbIdx+ST.qbCat}
  function bookmark(){
    const el=$('lessonPane')||$('viewRoot');
    const list=document.querySelector('.rail-list');
    positions.set(pageKey(),[el.scrollTop,list?.scrollTop||0]);
  }
  function resume(){
    const el=$('lessonPane')||$('viewRoot'), list=document.querySelector('.rail-list');
    const [y,r]=positions.get(pageKey())||[0,0];
    el.scrollTop=y;
    if(list)list.scrollTop=r;
    refreshTrack();
  }
  function pinReadingLine(){
    const pane=$('lessonPane');
    if(!pane||pane.scrollTop<3)return;
    const top=pane.getBoundingClientRect().top;
    const candidates=pane.querySelectorAll('.lesson-inner h3,.lesson-inner p,.lesson-inner li,.lesson-inner tr,.lesson-inner .sec-card,.lesson-inner .callout,.lesson-inner .fm-card');
    const anchor=Array.from(candidates).filter(n=>n.getBoundingClientRect().top<=top+28).pop()||pane.firstElementChild;
    const offset=anchor.getBoundingClientRect().top-top;
    let end=performance.now()+350;
    function hold(){
      if(!pane.isConnected)return;
      pane.scrollTop+=anchor.getBoundingClientRect().top-pane.getBoundingClientRect().top-offset;
      if(performance.now()<end)requestAnimationFrame(hold);
    }
    requestAnimationFrame(hold);
  }
  function refreshTrack(){ $('readerTrack')?.dispatchEvent(new Event('refresh')) }
  function mountTrack(pane){
    const track=document.createElement('div');
    track.id='readerTrack';
    track.innerHTML='<i></i><b role="slider" tabindex="0" aria-label="Chapter position" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"></b><span></span>';
    $('lessonsLayout').append(track);
    const thumb=track.querySelector('b'),label=track.querySelector('span');
    const heads=[...pane.querySelectorAll('.sec-h,.table-heading,.m77 .callout-h,.recap-title')];
    let held=null, timer,frame,prev='',ratio=0;
    function draw(show=false){
      const max=pane.scrollHeight-pane.clientHeight;
      track.hidden=max<=1;
      if(max<=1)return;
      if(held===null)ratio=Math.min(1,Math.max(0,pane.scrollTop/max));
      const pos=14+ratio*(track.clientHeight-28);
      thumb.style.top=label.style.top=pos+'px';
      const top=pane.getBoundingClientRect().top;
      const h=ratio>=.999?heads.at(-1):heads.filter(n=>n.getBoundingClientRect().top-top+pane.scrollTop<=ratio*max+48).pop();
      const number=h?.querySelector('.sec-num')?.textContent||'';
      const name=h?(number?number+' · ':'')+h.textContent.slice(number.length).trim():'Chapter overview';
      thumb.setAttribute('aria-valuenow',Math.round(ratio*100));
      thumb.setAttribute('aria-valuetext',name);
      label.textContent=name;
      if(held!==null||(show&&prev!==name)){
        clearTimeout(timer);track.classList.add('peek');
        if(held===null)timer=setTimeout(()=>track.classList.remove('peek'),850);
      }
      prev=name;
    }
    function move(e){
      if(held!==e.pointerId)return;
      ratio=Math.min(1,Math.max(0,(e.clientY-track.getBoundingClientRect().top-14)/(track.clientHeight-28)));
      draw();
    }
    track.onpointerdown=e=>{
      if(e.button!==0||held!==null)return;
      held=e.pointerId;track.setPointerCapture(held);track.classList.add('dragging');move(e);
    };
    track.onpointermove=move;
    track.onlostpointercapture=track.onpointercancel=track.onpointerup=e=>{
      if(e.pointerId!==held)return;
      if(e.type==='pointerup'){move(e);pane.scrollTop=ratio*(pane.scrollHeight-pane.clientHeight)}
      held=null;track.classList.remove('dragging','peek');draw();
    };
    thumb.onkeydown=e=>{
      const steps={ArrowUp:-.05,ArrowDown:.05,Home:-1,End:1};
      if(Object.hasOwn(steps,e.key)){e.preventDefault();pane.scrollTop+=steps[e.key]*pane.scrollHeight}
    };
    pane.addEventListener('scroll',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>draw(true))},{passive:true});
    track.addEventListener('refresh',()=>draw());
    const observer=new ResizeObserver(()=>draw());
    observer.observe(pane.querySelector('.lesson-inner'));
    pane.querySelectorAll('img').forEach(i=>i.addEventListener('load',()=>draw()));
    draw();
  }

  function renderHome(animate) {
    const {lessons,qbank,crqs}=DATA;
    const read=lessons.filter(l=>ST.readChs[l.id]).length;
    const answered=qbank.filter(q=>ST.ans[q.id]);
    const correct=answered.filter(q=>ST.ans[q.id]===q.answer).length;
    const parts=crqs.flatMap(c=>c.subs.map(s=>c.id+':'+s.label));
    const written=parts.filter(k=>ST.crqDrafts[k]?.trim()).length;
    const full=crqs.filter(c=>c.subs.length&&c.subs.every(s=>ST.crqDrafts[c.id+':'+s.label]?.trim())).length;
    const count=f=>qbank.filter(q=>ST[f][q.id]).length;
    const now=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
    const current=getLesson(ST.ch);
    const next=ST.readChs[current.id]?(lessons.find(l=>l.id>current.id&&!ST.readChs[l.id])||lessons.find(l=>!ST.readChs[l.id])||current):current;
    const row=(tab,title,n,total,detail)=>`<button class="briefRow" data-go="${tab}">
      <span>${title}<small>${detail}</small></span><span class="briefTrack"><i style="width:${100*n/total}%"></i></span>
      <span class="briefCount">${n} <small>/ ${total}</small></span><span aria-hidden="true">↗</span></button>`;
    const m=ST.mock;
    const mockCount=m?m.ids.filter(id=>m.done?m.ans[id]===qbank[id-1]?.answer:m.ans[id]).length:0;
    $('viewRoot').innerHTML=`<section class="studyBrief${animate?' view-enter':''}">
      <div class="briefDate"><time>${now}</time><span>EBM &nbsp; / &nbsp; 3000502</span></div>
      <header><svg viewBox="0 0 900 200" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#556960" d="M0 44Q130 54 280 142T620 141Q760 72 900 45V200H0Z"/>
        <path fill="#364e47" d="M0 70Q95 82 260 155T630 155Q790 67 900 90V200H0Z"/>
        <path fill="#1b3531" d="M0 122Q118 95 300 178T691 158Q832 104 900 125V200H0Z"/>
        ${Array.from({length:16},(_,i)=>'<path transform="translate(0 '+i*5+')" fill="none" stroke="#e5d690" stroke-opacity=".24" d="M0 122Q118 95 300 178T691 158Q832 104 900 125"/>').join('')}</svg>
        <h1><em>The</em> Study Brief</h1></header>
      <button class="briefNext" data-continue><span><small>${next!==current?'Up next':read===lessons.length?'Review':!read&&!next.id&&!positions.has('L0')?'Start reading':'Continue reading'} · Chapter ${next.id}</small>${esc(next.title)}</span><b>→</b></button>
      ${row('lessons','Lessons',read,lessons.length,'Chapters read')}
      ${row('sba','QBank',answered.length,qbank.length,answered.length?Math.round(correct/answered.length*100)+'% accuracy · '+correct+' correct':'Questions answered')}
      ${row('crq','CRQ',written,parts.length,'Parts answered · '+full+'/'+crqs.length+' sets complete')}
      <footer><button data-mode-link="saved">Saved <b>${count('saved')}</b></button><button data-mode-link="wrong">Previously missed <b>${count('wrongEver')}</b></button>
      <button data-mode-link="mock">${!m?'Mock exam':(m.done?'Last mock · ':'Resume mock · ')+mockCount+'/'+m.ids.length+(m.done?' correct':' answered')}</button>
      <button data-mode-link="progress">Chapter stats ↗</button></footer>
    </section>`;
    $('viewRoot').querySelector('[data-continue]').onclick=()=>{ST.ch=next.id;switchTab('lessons')};
    $('viewRoot').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>switchTab(b.dataset.go));
    $('viewRoot').querySelectorAll('[data-mode-link]').forEach(b=>b.onclick=()=>{
      const mode=b.dataset.modeLink;
      ST.qbMode=mode;
      if(mode==='saved'||mode==='wrong')resetFiltersOnly();
      switchTab('sba');
    });
  }

  function openChapter(id) {
    clearTimeout(autoNextTimer);
    bookmark();
    ST.ch=Number(id);
    ST.tab='lessons';
    saveState();
    render(false);
    resume();
  }

  function switchTab(tab) {
    clearTimeout(autoNextTimer);
    if (ST.tab === tab) return;
    bookmark(); ST.tab = tab;
    saveState(); render(true); resume();
  }

  function render(animate) {
    updateNavUI();
    hideGloss();
    if (ST.tab === 'home') renderHome(animate);
    else if (ST.tab === 'lessons') renderLessons(animate);
    else if (ST.tab === 'sba') renderSba(animate);
    else if (ST.tab === 'crq') renderCrq(animate);
    attachPBlur($('viewRoot'));
    syncNavIndicator();
  }

  /* ============================================================
     TAB 1: LESSONS (100% English UI)
     ============================================================ */
  function railListHTML() {
    const list = ST.fastOnly ? DATA.lessons.filter(l => CORE_FAST_CHS.has(l.id)) : DATA.lessons;
    return list.map(l => {
      const active = l.id === ST.ch ? ' on' : '';
      const ch0 = l.id === 0 ? ' ch0' : '';
      const done = ST.readChs[l.id] ? ' done' : '';
      const numTxt = ST.readChs[l.id] ? '✓' : (l.id === 0 ? '0' : String(l.id));
      const metaTos = l.id === 0 ? 'Foundation' : esc(l.tos);
      return `<button type="button" class="rail-item${active}${ch0}${done}" data-pick-ch="${l.id}">
        <span class="ri-num">${numTxt}</span>
        <span class="ri-body">
          <span class="ri-name">${esc(l.title)}</span>
          <span class="ri-meta"><span class="ri-stars">${starsText(l.stars)}</span><span>${metaTos}</span><span>· ${l.mins} min</span></span>
        </span>
      </button>`;
    }).join('');
  }

  function renderTables(tables) {
    if (!tables || !tables.length) return '';
    return tables.map(t => `<div class="sec-card" style="padding:15px 17px">
      <div class="table-heading" style="font-weight:720;font-size:14.2px;margin-bottom:6px;color:var(--ink)">${esc(t.title)}</div>
      <div class="tbl-wrap" style="margin:6px 0 0"><table class="ebm-tbl"><thead><tr>${t.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${linkGloss(esc(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    </div>`).join('');
  }

  function renderCh14Extras() {
    const gw = DATA.groups_workshops;
    if (!gw) return '';
    const groups = gw.documented_groups || [];
    const gFilter = ST.grpFilter || 'ALL';
    const dFilter = ST.qaDayFilter || 'ALL';
    const shownGroups = gFilter === 'ALL' ? groups : groups.filter(g => g.design_cat === gFilter);
    const cats = ['ALL', 'RCT', 'SR/MA', 'Observational', 'Diagnostic'];
    const allQa = gw.prof_qa || [];
    const shownQa = dFilter === 'ALL' ? allQa : allQa.filter(r => r.day === dFilter);

    const quickRows = groups.map(g => `<tr>
      <td><b>G${g.g}</b></td>
      <td><span class="chip">${esc(g.design_cat || '')}</span></td>
      <td>${esc(g.topic)}</td>
      <td>${esc(g.keyword || '')}</td>
    </tr>`).join('');

    const grpCards = shownGroups.map(g => `<div class="grp-card">
      <div class="grp-top">
        <span class="grp-name">Group ${g.g} — ${esc(g.topic)}</span>
        <span class="chip accent">${esc(g.design_cat || '')}</span>
      </div>
      <div class="grp-kv" style="font-size:12px;color:var(--muted)">${esc(g.paper || '')}</div>
      ${g.pico ? `<div class="grp-kv"><b>PICO:</b> P: ${esc(g.pico.P)} · I: ${esc(g.pico.I)} · C: ${esc(g.pico.C)} · O: ${esc(g.pico.O)}</div>` : ''}
      <div class="grp-kv"><b>Design:</b> ${esc(g.design || '')}</div>
      <div class="grp-kv"><b>Key result:</b> ${linkGloss(esc(g.result || ''))}</div>
      ${g.pitfalls && g.pitfalls.length ? `<div class="grp-kv"><b>Critical appraisal points:</b> ${g.pitfalls.map(p => esc(p)).join(' · ')}</div>` : ''}
    </div>`).join('');

    const profRows = shownQa.map(row => `<tr>
      <td><span class="chip">${esc(row.day)}</span></td>
      <td><b>${esc(row.group)}</b></td>
      <td><b>${esc(row.topic)}</b><div style="font-size:12px;color:var(--muted);margin-top:2px">${esc(row.q)}</div></td>
      <td>${linkGloss(esc(row.a))}</td>
    </tr>`).join('');

    const wsCards = (gw.workshops || []).map(w => {
      const concepts = w.key_concepts || w.pearls || [];
      const takes = w.exam_takeaways || w.takeaways || [];
      return `<div class="grp-card">
        <div class="grp-top"><span class="grp-name">${esc(w.title || w.name || '')}</span><span class="chip accent">${esc(w.id || w.code || 'Workshop')}</span></div>
        ${w.citation ? `<div class="grp-kv" style="font-size:11.8px;color:var(--muted)">${esc(w.citation)}</div>` : ''}
        ${w.summary ? `<div class="grp-kv">${linkGloss(esc(w.summary))}</div>` : ''}
        ${concepts.length ? `<div class="grp-kv" style="margin-top:7px"><b>Key concepts:</b></div><ul style="margin:3px 0 0;padding-left:18px;font-size:13px;color:var(--ink-2)">${concepts.map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul>` : ''}
        ${takes.length ? `<div class="grp-kv" style="margin-top:7px"><b>Exam takeaways:</b></div><ul style="margin:3px 0 0;padding-left:18px;font-size:13px;color:var(--ink-2)">${takes.map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul>` : ''}
      </div>`;
    }).join('');

    return `
      <div class="sec-card">
        <div class="sec-h-row"><h3 class="sec-h"><span class="sec-num">14.A</span>Quick-Scan Matrix (16 / 18 Groups)</h3><span class="sec-cite">Missing files: G3, G15</span></div>
        <div class="tbl-wrap"><table class="ebm-tbl"><thead><tr><th>Group</th><th>Design</th><th>Topic</th><th>Exam keyword</th></tr></thead><tbody>${quickRows}</tbody></table></div>
      </div>

      <div class="sec-card">
        <div class="sec-h-row"><h3 class="sec-h"><span class="sec-num">14.B</span>Lecturer Q&amp;A (${allQa.length} questions · 3 days)</h3><span class="sec-cite">High-yield recall</span></div>
        <div class="grp-filter">${['ALL', 'Day 1', 'Day 2', 'Day 3'].map(d => `<button type="button" class="pill-btn${dFilter === d ? ' on' : ''}" data-qa-day="${d}">${d === 'ALL' ? `All (${allQa.length})` : `${d} (${allQa.filter(r => r.day === d).length})`}</button>`).join('')}</div>
        <div class="tbl-wrap"><table class="ebm-tbl"><thead><tr><th>Day</th><th>Group</th><th>Question / Focus</th><th>Slide-Verified Answer</th></tr></thead><tbody>${profRows}</tbody></table></div>
      </div>

      <div class="sec-card">
        <div class="sec-h-row"><h3 class="sec-h"><span class="sec-num">14.C</span>Detailed Group Cards (${groups.length})</h3></div>
        <div class="grp-filter">${cats.map(c => `<button type="button" class="pill-btn${gFilter === c ? ' on' : ''}" data-grp-flt="${c}">${c === 'ALL' ? `All (${groups.length})` : c}</button>`).join('')}</div>
        ${grpCards}
      </div>

      <div class="sec-card">
        <div class="sec-h-row"><h3 class="sec-h"><span class="sec-num">14.D</span>Workshop Summaries (${(gw.workshops || []).length})</h3></div>
        ${wsCards}
      </div>
    `;
  }

  function buildLessonBodyHTML(l) {
    const cs = l.crash_sheet || {};
    const qCount = l.id === 0 ? DATA.qbank.length : DATA.qbank.filter(q => q.ch === l.id).length;
    const isDone = !!ST.readChs[l.id];
    const readAction = `<button type="button" class="btn ${isDone ? 'ok' : ''}" aria-pressed="${isDone}" data-toggle-read="${l.id}">${isDone ? '✓ Completed' : 'Mark as read'}</button>`;
    const er = l.exam_rules;

    const ch0Hero = l.id === 0 ? `<div class="hero">
      <div class="hero-left">
        <div class="hero-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div>
        <div>
          <h1>Evidence-Based Medicine 3000502</h1>
          <p>Zero-to-Exam course pack · 15 chapters · 285 SBAs · 14 CRQs</p>
        </div>
      </div>
      <div class="hero-right">
        ${examCountdownPillHTML()}
        <button type="button" class="btn pri sm" data-go-sba-past="1">Practice Past Exams →</button>
      </div>
    </div>` : '';

    const examStrip = er ? `<div class="exam-strip">
      <div class="es-row"><b>Exam Date &amp; Venue</b>${esc(er.date)}</div>
      <div class="es-row"><b>Paper Format</b>${esc(er.format)}</div>
      <div class="es-row"><b>Grading Scale (A–F)</b>${esc(er.grading)}</div>
      <div class="es-row"><b>Mandatory Hurdles</b>${esc(er.hurdles)}</div>
    </div>` : '';

    const sections = (l.deep_sections || []).map(s => `<article class="sec-card">
      <div class="sec-h-row">
        <h3 class="sec-h"><span class="sec-num">${esc(s.num || '')}</span>${esc(s.title)}</h3>
        ${s.cite ? `<span class="sec-cite">${esc(s.cite)}</span>` : ''}
      </div>
      <div class="sec-body">${linkGloss(s.body_html || '')}</div>
      ${s.figures && s.figures.length ? renderFigs(s.figures) : ''}
      ${s.analogy ? `<div class="sec-analogy"><b>Analogy:</b> ${esc(s.analogy)}</div>` : ''}
      ${s.lecture_note ? `<div class="sec-lec"><b>Lecturer note:</b> ${linkGloss(esc(s.lecture_note))}</div>` : ''}
    </article>`).join('');

    const m77Box = (l.mdcu77_highlights && l.mdcu77_highlights.length) ? `<div class="callout m77">
      <div class="callout-h">MDCU 77 Past Exam Highlights</div>
      <ul>${l.mdcu77_highlights.map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul>
    </div>` : '';

    const formulas = (cs.formulas || []).map(f => `<div class="fm-card">
      <div class="fm-name">${esc(f.name)}</div>
      <div class="fm-eq">${esc(f.eq || f.expr || '')}</div>
      ${f.note ? `<div class="fm-note">${esc(f.note)}</div>` : ''}
    </div>`).join('');

    const recap = `<section class="recap-block">
      <h3 class="recap-title">Quick Recap · Formulas, Must-Know &amp; Traps</h3>
      ${formulas ? `<div class="formula-grid">${formulas}</div>` : ''}
      <div class="recap-cols">
        <div class="rc-box must"><h4>Must-Know</h4><ul>${(cs.must_remember || []).map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul></div>
        <div class="rc-box trap"><h4>Common Traps</h4><ul>${(cs.traps || []).map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul></div>
      </div>
    </section>`;

    const prevCh = DATA.lessons.find(x => x.id === l.id - 1);
    const nextCh = DATA.lessons.find(x => x.id === l.id + 1);
    const codeLabel = l.id === 0 ? 'Ch 0' : l.code;

    return `
      ${ch0Hero}
      ${examStrip}
      <div class="ch-head">
        <div class="ch-eyebrow">
          <span class="chip accent">${esc(codeLabel)}</span>
          <span class="chip">${starsText(l.stars)} · ${l.id === 0 ? 'Core Primer' : 'ToS ' + esc(l.tos)}</span>
          <span class="chip">~${l.mins} min</span>
          ${l.qrange ? `<span class="chip">${esc(l.qrange)}</span>` : ''}
        </div>
        <h1 class="ch-title">${esc(l.id === 0 ? l.title : `Chapter ${l.id} · ${l.title}`)}</h1>
        <p class="ch-sub">${esc(l.th || '')}</p>
        <div class="ch-actions">
          ${readAction}
          ${l.id > 0 && qCount ? `<button type="button" class="btn pri" data-go-sba-ch="${l.id}">Practice chapter (${qCount})</button>` : `<button type="button" class="btn pri" data-go-sba-past="1">Go to QBank (Past 72–77)</button>`}
        </div>
        ${l.freq_chips && l.freq_chips.length ? `<div class="ch-chips">${l.freq_chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
      </div>


      ${cs.skip_note ? `<div class="callout skip"><div class="callout-h">Low-Yield · Study Focus</div><div>${esc(l.id === 0 ? 'เน้นความหมายของศัพท์และวิธีเลือกเครื่องมือทางสถิติ ส่วนการท่องสมการยาว ๆ เป็นเรื่องรองในบทนี้' : cs.skip_note)}</div></div>` : ''}
      ${sections}
      ${renderTables(cs.decision_tables)}
      ${m77Box}
      ${l.id === 14 ? renderCh14Extras() : ''}
      ${recap}

      <div style="display:flex;justify-content:center;margin-top:20px">${readAction}</div>
      <div class="ch-foot-cta">
        <div>${prevCh ? `<button type="button" class="btn" data-pick-ch="${prevCh.id}">‹ Chapter ${prevCh.id}</button>` : ''}</div>
        <div>${l.id > 0 && qCount ? `<button type="button" class="btn pri" data-go-sba-ch="${l.id}">Practice Ch ${l.id} (${qCount} Qs)</button>` : ''}</div>
        <div>${nextCh ? `<button type="button" class="btn" data-pick-ch="${nextCh.id}">Chapter ${nextCh.id} ›</button>` : ''}</div>
      </div>
    `;
  }

  function renderLessons(animate) {
    const l = getLesson(ST.ch);
    const doneCnt = DATA.lessons.filter(x => ST.readChs[x.id]).length;
    const pct = Math.round((doneCnt / DATA.lessons.length) * 100);
    const collapsed = !!ST.railCollapsed;
    const root = $('viewRoot');
    root.innerHTML = `<div class="lessons-layout${animate ? ' view-enter' : ''}${collapsed ? ' rail-collapsed' : ''}" id="lessonsLayout">
      <aside class="ch-rail" id="chRail" aria-label="Chapter list">
        <div class="rail-full" id="railFull" aria-hidden="${collapsed}">
          <div class="rail-head">
            <div class="rail-title-row">
              <span class="rail-title">Chapters (0–14)</span>
              <div class="rail-title-actions">
                <span class="rail-prog">${doneCnt}/${DATA.lessons.length} (${pct}%)</span>
                <button type="button" class="rail-collapse-btn" id="railCollapseBtn" title="Collapse sidebar ([)" aria-label="Collapse sidebar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/><path d="M15 9l-3 3 3 3"/></svg>
                </button>
              </div>
            </div>
            <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
            <button type="button" class="rail-toggle${ST.fastOnly ? ' on' : ''}" id="fastToggleBtn">${ST.fastOnly ? 'High-yield only (9 ch)' : 'Showing all 15 chapters'}</button>
          </div>
          <div class="rail-list">${railListHTML()}</div>
        </div>
        <button type="button" class="rail-mini" id="railExpandBtn" title="Show chapters ([)" aria-label="Show chapters sidebar" aria-hidden="${!collapsed}">
          <span class="rail-mini-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/><path d="M13 9l3 3-3 3"/></svg>
          </span>
          <span class="rail-mini-lbl">Chapters</span>
          <span class="rail-mini-prog">${doneCnt}/${DATA.lessons.length}</span>
        </button>
      </aside>
      <div class="lesson-pane" id="lessonPane">
        <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="lesson-inner">
          <button type="button" class="mob-toc-bar" id="mobTocBtn">
            <span>☰ Ch ${l.id} · ${esc(l.title)}</span>
            <span class="chip accent">${doneCnt}/${DATA.lessons.length}</span>
          </button>
          ${buildLessonBodyHTML(l)}
        </div>
      </div>
    </div>`;
    attachPBlur($('lessonPane'));
    const pane=$('lessonPane');
    pane.querySelectorAll('table').forEach(table=>{
      if(!table.closest('.tbl-wrap')){
        const wrap=document.createElement('div');
        wrap.className='tbl-wrap';
        table.before(wrap);
        wrap.append(table);
      }
    });
    mountTrack(pane);
    const jump=document.createElement('button');
    jump.className='section-jump';
    jump.type='button';
    jump.title='In this chapter';
    jump.setAttribute('aria-label','In this chapter');
    jump.setAttribute('aria-haspopup','dialog');
    jump.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>';
    $('lessonsLayout').append(jump);
    jump.onclick=()=>{
      const heads=[pane.querySelector('.ch-title'),...pane.querySelectorAll('.sec-h,.table-heading,.m77 .callout-h,.recap-title')];
      const top=pane.getBoundingClientRect().top;
      let current=0;
      const rows=heads.map((h,i)=>{
        if(h.getBoundingClientRect().top<=top+48)current=i;
        const num=h.querySelector('.sec-num');
        if(num)return num.textContent+' · '+h.textContent.slice(num.textContent.length).trim();
        return i?h.innerText.trim().replace(/\s+/g,' '):'Chapter overview';
      });
      if(pane.scrollHeight-pane.scrollTop-pane.clientHeight<2)current=heads.length-1;
      openModal(`<div class="sheet-head"><h3>Chapter ${l.id} · In this chapter</h3><button class="xbtn" aria-label="Close" data-close-modal="1">✕</button></div>`+rows.map((r,i)=>`<button class="section-link" data-section="${i}" aria-current="${i===current}">${esc(r)}</button>`).join(''));
      const sheet=$('modalSheet');
      sheet.querySelectorAll('[data-section]').forEach((btn,i)=>{
        btn.onclick=()=>{
          closeModal();
          jump.focus({preventScroll:true});
          pane.scrollTo({top:i?pane.scrollTop+heads[i].getBoundingClientRect().top-pane.getBoundingClientRect().top-22:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        };
      });
      const active=sheet.querySelector('[aria-current=true]');
      active.focus({preventScroll:true});
      active.scrollIntoView({block:'nearest'});
    };

  }

  /* ============================================================
     TAB 2: QBANK (Friend's Flow × MDCU AC Design · 100% English UI)
     ============================================================ */
  function activeFilterCount() {
    let n = 0;
    if (ST.qbSource !== 'all') n++;
    if (ST.qbYrFrom !== '72' || ST.qbYrTo !== '77') n++;
    if (ST.qbYield !== 'all') n++;
    if (ST.qbCh !== 'all') n++;
    if (ST.qbUnans) n++;
    if (ST.qbWrongOnly) n++;
    if (ST.qbShuffle) n++;
    if ((ST.qbSearch || '').trim()) n++;
    return n;
  }

  function computePool() {
    if (ST.qbMode === 'mock' && ST.mock && ST.mock.ids) {
      return ST.mock.ids.map(id => DATA.qbank[id - 1]).filter(Boolean);
    }
    let list = DATA.qbank.slice();

    // Category pill
    const cat = TOPIC_CATS.find(c => c.id === ST.qbCat);
    if (cat && cat.chs) list = list.filter(q => cat.chs.has(q.ch));

    // Mode filter
    if (ST.qbMode === 'saved') list = list.filter(q => ST.saved[q.id]);
    else if (ST.qbMode === 'wrong') list = list.filter(q => ST.wrongEver[q.id]);

    // Search filter
    const rawQ = (ST.qbSearch || '').trim().toLowerCase();
    if (rawQ) {
      const mNum = rawQ.match(/^q(\d{1,3})$/);
      if (mNum) {
        const tid = Number(mNum[1]);
        list = list.filter(q => q.id === tid);
      } else {
        list = list.filter(q => {
          const hay = `${q.id} q${q.id} ${q.code || ''} ${q.stem || ''} ${q.pearl || ''} ${q.tag || ''} ${q.ref || ''}`.toLowerCase();
          return hay.includes(rawQ);
        });
      }
    }

    // Source filter
    if (ST.qbSource !== 'all') list = list.filter(q => qSourceBucket(q) === ST.qbSource);

    // Year range filter (applies when past exam recalls exist in item)
    const yf = Number(ST.qbYrFrom || 72);
    const yt = Number(ST.qbYrTo || 77);
    if (yf > 72 || yt < 77) {
      const lo = Math.min(yf, yt), hi = Math.max(yf, yt);
      list = list.filter(q => {
        if (q.source_type !== 'past') return false;
        return parseYears(q).some(y => y >= lo && y <= hi);
      });
    }

    // Yield filter
    if (ST.qbYield !== 'all') list = list.filter(q => q.yield === ST.qbYield);

    // Chapter filter
    if (ST.qbCh !== 'all') list = list.filter(q => q.ch === Number(ST.qbCh));

    // Option switches
    if (ST.qbUnans) list = list.filter(q => !ST.ans[q.id]);
    if (ST.qbWrongOnly) list = list.filter(q => ST.wrongEver[q.id]);

    // Shuffle
    if (ST.qbShuffle && list.length > 1) {
      const skey = JSON.stringify([ST.qbCat, ST.qbMode, rawQ, ST.qbSource, yf, yt, ST.qbYield, ST.qbCh, ST.qbUnans, ST.qbWrongOnly, list.length]);
      if (!shuffledOrder || shuffledOrder.key !== skey) {
        const arr = list.map(q => q.id);
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        shuffledOrder = { key: skey, ids: arr };
      }
      const orderMap = {};
      shuffledOrder.ids.forEach((id, idx) => { orderMap[id] = idx; });
      list.sort((a, b) => (orderMap[a.id] ?? 9999) - (orderMap[b.id] ?? 9999));
    }
    return list;
  }

  function startMock(mode) {
    const tosQuota = { 1: 2, 2: 7, 3: 2, 4: 2, 5: 3, 6: 7, 7: 7, 8: 6, 9: 6, 10: 2, 11: 1, 12: 2, 13: 1, 14: 2 };
    const picked = [];
    const pickFrom = (arr, n) => {
      const cp = arr.slice();
      for (let i = cp.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cp[i], cp[j]] = [cp[j], cp[i]]; }
      return cp.slice(0, n);
    };
    let mins = 90;
    if (mode === 'past') {
      pickFrom(DATA.qbank.filter(q => q.source_type === 'past'), 50).forEach(q => picked.push(q.id));
    } else if (mode === 'sprint') {
      mins = 30;
      pickFrom(DATA.qbank.filter(q => q.yield === 'high'), 20).forEach(q => picked.push(q.id));
    } else {
      Object.keys(tosQuota).forEach(chStr => {
        pickFrom(DATA.qbank.filter(q => q.ch === Number(chStr)), tosQuota[chStr]).forEach(q => picked.push(q.id));
      });
    }
    const target = mode === 'sprint' ? 20 : 50;
    ST.mock = { mode, ids: picked.slice(0, target), ans: {}, idx: 0, endAt: Date.now() + mins * 60000, pausedLeft: 0, paused: false, done: false };
    ST.qbMode = 'mock';
    saveState();
    startMockTimer();
    render(true);
  }

  function startMockTimer() {
    clearInterval(mockTick);
    if (!ST.mock || ST.mock.done || ST.mock.paused) return;
    mockTick = setInterval(() => {
      if (!ST.mock || ST.mock.paused || ST.mock.done) { clearInterval(mockTick); return; }
      const left = Math.max(0, ST.mock.endAt - Date.now());
      const el = $('mockTimer');
      if (el) {
        const mm = Math.floor(left / 60000);
        const ss = Math.floor((left % 60000) / 1000);
        el.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
        el.classList.toggle('low', left < 5 * 60000);
      }
      if (left <= 0) finishMock();
    }, 1000);
  }

  function finishMock() {
    clearInterval(mockTick);
    if (!ST.mock) return;
    ST.mock.done = true;
    let cor = 0;
    ST.mock.ids.forEach(id => {
      const q = DATA.qbank[id - 1];
      const chosen = ST.mock.ans[id];
      if (!q) return;
      if (chosen === q.answer) cor++;
      else if (chosen) ST.wrongEver[id] = (ST.wrongEver[id] || 0) + 1;
    });
    saveState();
    render(true);
    if (ST.mock.ids.length && (cor / ST.mock.ids.length) >= 0.8) fireConfetti();
  }

  function fireConfetti() {
    const cv = $('confetti');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width = window.innerWidth;
    const H = cv.height = window.innerHeight;
    const cols = ['#0071e3', '#1d8a4e', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
    const parts = Array.from({ length: 70 }, () => ({
      x: W * 0.5 + (Math.random() - 0.5) * 200,
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 9,
      vy: -6 - Math.random() * 8,
      sz: 5 + Math.random() * 5,
      c: cols[Math.floor(Math.random() * cols.length)],
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.25
    }));
    let frame = 0;
    const step = () => {
      ctx.clearRect(0, 0, W, H);
      parts.forEach(p => {
        p.vy += 0.25; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.65);
        ctx.restore();
      });
      if (++frame < 110) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(step);
  }

  function renderBarcode() {
    const bars = [];
    let seed = 42;
    for (let i = 0; i < 34; i++) {
      seed = (seed * 37 + 13) % 97;
      bars.push(`<i style="width:${(seed % 3) + 1}px;opacity:${seed % 7 === 0 ? 0.25 : 1}"></i>`);
    }
    return bars.join('');
  }

  function renderMockScreen() {
    if (!ST.mock) {
      return `<div class="mock-setup view-enter">
        <h2>Mock Exam Simulator</h2>
        <p style="color:var(--muted);margin:0;font-size:13.5px">Answers stay hidden until you submit. Finished mocks print a full score receipt and send misses to your Wrong queue.</p>
        <div class="mock-cards">
          <button type="button" class="mock-opt" data-start-mock="tos">
            <b>ToS 2569 Blueprint</b>
            <span>50 questions weighted to the real exam blueprint (DX 7, RCT 7, SR 7, OBS 6, PROG 6, Groups 2, etc.).</span>
            <span class="mtag">50 Q · 90 min</span>
          </button>
          <button type="button" class="mock-opt" data-start-mock="past">
            <b>Past Exams Only</b>
            <span>50 questions sampled purely from verified MDCU 72–77 recalls (132-item pool).</span>
            <span class="mtag">50 Q · 90 min</span>
          </button>
          <button type="button" class="mock-opt" data-start-mock="sprint">
            <b>High-Yield Sprint</b>
            <span>20 high-yield questions for a quick exam readiness check.</span>
            <span class="mtag">20 Q · 30 min</span>
          </button>
        </div>
        <button type="button" class="btn ghost sm" data-qb-mode="study">‹ Back to Study mode</button>
      </div>`;
    }
    if (ST.mock.done) {
      const ids = ST.mock.ids;
      let correct = 0, answered = 0;
      const byCh = {};
      ids.forEach(id => {
        const q = DATA.qbank[id - 1];
        if (!q) return;
        const c = ST.mock.ans[id];
        if (c) answered++;
        const ok = c === q.answer;
        if (ok) correct++;
        byCh[q.ch] = byCh[q.ch] || { c: 0, t: 0 };
        byCh[q.ch].t++;
        if (ok) byCh[q.ch].c++;
      });
      const pct = ids.length ? Math.round((correct / ids.length) * 100) : 0;
      const modeName = ST.mock.mode === 'past' ? 'Past Exams 72–77' : (ST.mock.mode === 'sprint' ? 'High-Yield Sprint' : 'ToS 2569 Blueprint');
      const nowStr = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const stamp = pct >= 80 ? 'DISTINCTION' : (pct >= 65 ? 'PASS READY' : 'REVIEW');
      const rcRows = Object.keys(byCh).map(Number).sort((a, b) => a - b).map(ch => {
        const l = getLesson(ch);
        return `<div class="rr"><span>Ch ${ch} ${esc(l.code)}</span><i></i><b>${byCh[ch].c}/${byCh[ch].t}</b></div>`;
      }).join('');
      const tblRows = Object.keys(byCh).map(Number).sort((a, b) => a - b).map(ch => {
        const l = getLesson(ch);
        const cp = Math.round(byCh[ch].c / byCh[ch].t * 100);
        return `<tr><td>Ch ${ch} · ${esc(l.title)}</td><td class="tnum">${byCh[ch].c} / ${byCh[ch].t}</td><td class="tnum" style="font-weight:700;color:${cp >= 70 ? 'var(--ok)' : (cp < 50 ? 'var(--no)' : 'var(--ink)')}">${cp}%</td></tr>`;
      }).join('');
      return `<div class="mock-setup view-enter" style="max-width:740px">
        <div class="rc">
          <div class="printer">
            <div class="pr-top"><span class="pr-ic">✓</span><span>Score Receipt Printed</span></div>
            <div class="pr-slot"></div>
          </div>
          <div class="rc-out">
            <div class="receipt">
              <div class="stamp">${stamp}</div>
              <div class="rc-h">MDCU EBM 3000502</div>
              <div class="rc-s">${esc(modeName)}</div>
              <div style="text-align:center;font-size:10.5px;color:#666;margin-top:4px">${esc(nowStr)} · ${answered}/${ids.length} answered</div>
              <hr>
              ${rcRows}
              <hr>
              <div class="rc-total"><span>SCORE</span><b>${correct}/${ids.length} (${pct}%)</b></div>
              <div class="rc-code">${renderBarcode()}</div>
              <div class="rc-foot">Missed items saved to Wrong queue</div>
            </div>
          </div>
        </div>
        <div class="tbl-wrap"><table class="ebm-tbl"><thead><tr><th>Chapter</th><th>Score</th><th>Accuracy</th></tr></thead><tbody>${tblRows}</tbody></table></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;justify-content:center">
          <button type="button" class="btn pri" data-qb-mode="wrong">Review Wrong Items</button>
          <button type="button" class="btn" id="mockResetBtn">Start New Mock</button>
          <button type="button" class="btn ghost" data-qb-mode="study">Back to Study</button>
        </div>
      </div>`;
    }
    return '';
  }

  function renderProgressView() {
    const total = DATA.qbank.length;
    const ansIds = Object.keys(ST.ans).filter(id => ST.ans[id]);
    const done = ansIds.length;
    const cor = ansIds.filter(id => { const q = DATA.qbank[Number(id) - 1]; return q && ST.ans[id] === q.answer; }).length;
    const acc = done ? Math.round((cor / done) * 100) : 0;
    const readCnt = DATA.lessons.filter(l => ST.readChs[l.id]).length;
    const hmMode = ST.hmMode || 'acc';

    const tiles = DATA.lessons.filter(l => l.id > 0).map(l => {
      const chQs = DATA.qbank.filter(q => q.ch === l.id);
      const chDone = chQs.filter(q => ST.ans[q.id]).length;
      const chCor = chQs.filter(q => ST.ans[q.id] === q.answer).length;
      const chAcc = chDone ? Math.round((chCor / chDone) * 100) : null;
      const chCov = chQs.length ? Math.round((chDone / chQs.length) * 100) : 0;
      let bgStyle = '';
      let valTxt = '—';
      let subTxt = `${chDone}/${chQs.length} done`;
      if (hmMode === 'acc') {
        if (chAcc !== null) {
          valTxt = `${chAcc}%`;
          subTxt = `${chCor}/${chDone} correct`;
          const t = chAcc / 100;
          bgStyle = t >= 0.7
            ? `background:color-mix(in srgb,var(--ok) ${Math.round(8 + (t - 0.5) * 34)}%,var(--surface));border-color:var(--ok-line)`
            : (t < 0.5 ? `background:color-mix(in srgb,var(--no) ${Math.round(10 + (0.6 - t) * 32)}%,var(--surface));border-color:var(--no-line)` : `background:var(--warn-bg);border-color:var(--warn-line)`);
        }
      } else if (hmMode === 'cov') {
        valTxt = `${chCov}%`;
        subTxt = `${chDone}/${chQs.length} answered`;
        if (chCov > 0) bgStyle = `background:color-mix(in srgb,var(--accent) ${Math.round(8 + chCov * 0.28)}%,var(--surface));border-color:var(--accent-ring)`;
      } else {
        valTxt = esc(l.tos);
        subTxt = `${chQs.length} Qs · ~${l.mins} min`;
        if (l.stars === 3) bgStyle = `background:var(--no-bg);border-color:var(--no-line)`;
        else if (l.stars === 2) bgStyle = `background:var(--warn-bg);border-color:var(--warn-line)`;
      }
      return `<button type="button" class="hc${hmMode === 'acc' && chAcc === null ? ' empty' : ''}" style="${bgStyle}" data-hm-ch="${l.id}">
        <span class="hcode">CH ${l.id} · ${esc(l.code)}</span>
        <span class="hn">${esc(l.title)}</span>
        <span class="hv">${valTxt}</span>
        <span class="hm2">${subTxt}</span>
        <span class="hcov"><i style="width:${chCov}%"></i></span>
      </button>`;
    }).join('');

    return `<div class="view-enter">
      <div class="hero-kpis">
        <div class="kpi"><div class="k">Answered</div><div class="v">${rollHTML(String(done))}<small>/ ${total}</small></div><div class="s">${Math.round((done / total) * 100)}% of full bank</div></div>
        <div class="kpi"><div class="k">Accuracy</div><div class="v" style="color:${done ? (acc >= 70 ? 'var(--ok)' : (acc < 50 ? 'var(--no)' : 'var(--ink)')) : 'var(--muted)'}">${done ? rollHTML(acc + '%') : '—'}</div><div class="s">${cor} correct · ${done - cor} missed</div></div>
        <div class="kpi"><div class="k">Chapters Read</div><div class="v">${rollHTML(String(readCnt))}<small>/ ${DATA.lessons.length}</small></div><div class="s">${Math.round((readCnt / DATA.lessons.length) * 100)}% course progress</div></div>
        <div class="kpi"><div class="k">Countdown</div><div class="v" style="font-size:19px">${esc(examCountdown())}</div><div class="s">Mon 28 Dec · 09:00–11:30</div></div>
      </div>

      <div class="hm-panel">
        <div class="hm-head">
          <h3>14-Chapter Mastery Map</h3>
          <div class="seg" role="group" aria-label="Heatmap metric">
            <button type="button" aria-pressed="${hmMode === 'acc'}" data-hm-mode="acc">Accuracy</button>
            <button type="button" aria-pressed="${hmMode === 'cov'}" data-hm-mode="cov">Coverage</button>
            <button type="button" aria-pressed="${hmMode === 'weight'}" data-hm-mode="weight">ToS Weight</button>
          </div>
        </div>
        <div class="hm">${tiles}</div>
        <div class="hm-leg">
          ${hmMode === 'acc' ? `<span class="grad acc"></span><span>Low → High accuracy</span>` : (hmMode === 'cov' ? `<span class="grad cov"></span><span>Unseen → Complete</span>` : `<span>Tap any chapter card to jump straight into its questions</span>`)}
        </div>
      </div>
    </div>`;
  }

  function renderSba(animate) {
    const root = $('viewRoot');
    const pastCnt = DATA.qbank.filter(q => q.source_type === 'past').length;
    const newCnt = DATA.qbank.filter(q => q.source_type === 'new').length;
    const predCnt = DATA.qbank.filter(q => q.source_type === 'extra_pred').length;
    const savedCnt = Object.keys(ST.saved).filter(k => ST.saved[k]).length;
    const wrongCnt = Object.keys(ST.wrongEver).filter(k => ST.wrongEver[k]).length;
    const totalAns = Object.keys(ST.ans).filter(k => ST.ans[k]).length;
    const totalCor = Object.keys(ST.ans).filter(k => { const q = DATA.qbank[Number(k) - 1]; return q && ST.ans[k] === q.answer; }).length;
    const totalPct = totalAns ? Math.round((totalCor / totalAns) * 100) : null;

    // Compact MDCU AC grain-gradient hero
    const heroHTML = `<div class="hero">
      <div class="hero-left">
        <div class="hero-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
        <div>
          <h1>EBM Question Bank</h1>
          <p>${DATA.qbank.length} MCQs (${pastCnt} past exam MDCU 72–77 + ${newCnt} new + ${predCnt} predicted) · ${DATA.crqs.length} CRQs</p>
        </div>
      </div>
      <div class="hero-right">
        ${examCountdownPillHTML()}
        <span class="hero-pill"><span class="pdot"></span>${totalAns}/${DATA.qbank.length} done${totalPct !== null ? ` · ${totalPct}%` : ''}</span>
      </div>
    </div>`;

    // Row 1: Category pills (Friend's exact grouping flow)
    const catStrip = `<div class="cat-strip" role="tablist" aria-label="Question categories">${TOPIC_CATS.map(c => {
      const cnt = c.chs ? DATA.qbank.filter(q => c.chs.has(q.ch)).length : DATA.qbank.length;
      const on = ST.qbCat === c.id;
      return `<button type="button" class="cat-pill${on ? ' on' : ''}" data-qb-cat="${c.id}" aria-pressed="${on}">
        <span class="cdot" style="background:${c.color}"></span>
        <span>${esc(c.label)}</span>
        <span class="ccnt">${cnt}</span>
      </button>`;
    }).join('')}</div>`;

    // Row 2: Mode Segmented Bar (Friend's flow + MDCU AC sliding jelly indicator)
    const modes = [
      { id: 'study',    label: 'Study' },
      { id: 'saved',    label: `Saved (${savedCnt})` },
      { id: 'wrong',    label: `Wrong (${wrongCnt})` },
      { id: 'mock',     label: 'Mock exam' },
      { id: 'progress', label: 'Progress' }
    ];
    const modeBar = `<div class="mode-bar-wrap">
      <div class="seg mode-seg" role="tablist" aria-label="QBank mode">
        <span class="seg-ind" id="modeSegInd" aria-hidden="true"></span>
        ${modes.map(m => `<button type="button" class="${ST.qbMode === m.id ? 'on' : ''}" data-qb-mode="${m.id}" aria-pressed="${ST.qbMode === m.id}">${esc(m.label)}</button>`).join('')}
      </div>
    </div>`;

    // Progress mode
    if (ST.qbMode === 'progress') {
      root.innerHTML = `<div class="qb-page${animate ? ' view-enter' : ''}">${heroHTML}${catStrip}${modeBar}${renderProgressView()}</div>`;
      updateNavUI();
      return;
    }

    // Mock Setup / Finished Receipt
    if (ST.qbMode === 'mock' && (!ST.mock || ST.mock.done)) {
      root.innerHTML = `<div class="qb-page${animate ? ' view-enter' : ''}">${heroHTML}${catStrip}${modeBar}${renderMockScreen()}</div>`;
      updateNavUI();
      return;
    }

    const isMockActive = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    currentPool = computePool();
    let idx = isMockActive ? ST.mock.idx : ST.qbIdx;
    if (idx >= currentPool.length) idx = Math.max(0, currentPool.length - 1);
    if (idx < 0) idx = 0;
    if (isMockActive) ST.mock.idx = idx; else ST.qbIdx = idx;

    // Row 3: Search Bar (skip in active mock)
    const searchBar = isMockActive ? '' : `<div class="qb-search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input type="search" id="qbSearchInput" value="${esc(ST.qbSearch)}" placeholder="Search questions: words, topic, or ID (e.g. NNT, E-value, 77-5)" autocomplete="off">
      ${ST.qbSearch ? `<button type="button" class="qb-search-clr" id="qbSearchClr" aria-label="Clear search">✕</button>` : ''}
    </div>`;

    // Row 4: Grouped Filter Box (Friend's layout, sleek MDCU AC controls)
    const fltActive = activeFilterCount();
    const catChs = TOPIC_CATS.find(c => c.id === ST.qbCat);
    const chList = DATA.lessons.filter(l => l.id > 0 && (!catChs || !catChs.chs || catChs.chs.has(l.id)));
    const chOpts = `<option value="all">All chapters (${chList.reduce((a, l) => a + DATA.qbank.filter(q => q.ch === l.id).length, 0)})</option>` +
      chList.map(l => {
        const cnt = DATA.qbank.filter(q => q.ch === l.id).length;
        return `<option value="${l.id}"${String(ST.qbCh) === String(l.id) ? ' selected' : ''}>Ch ${l.id}: ${esc(l.title)} (${cnt})</option>`;
      }).join('');
    const yrFromOpts = MDCU_YEARS.map(y => `<option value="${y}"${Number(ST.qbYrFrom) === y ? ' selected' : ''}>${y === 72 ? 'Oldest (72)' : 'MDCU ' + y}</option>`).join('');
    const yrToOpts = MDCU_YEARS.map(y => `<option value="${y}"${Number(ST.qbYrTo) === y ? ' selected' : ''}>${y === 77 ? 'Newest (77)' : 'MDCU ' + y}</option>`).join('');

    const fltCard = isMockActive ? '' : `
      <button type="button" class="btn sm flt-toggle-mob" id="mobFltBtn">
        <span>Filters &amp; Options${fltActive ? ` (${fltActive} active)` : ''}</span>
        <span>${ST.mobFltOpen ? 'Hide ▲' : 'Show ▼'}</span>
      </button>
      <div class="flt-card${ST.mobFltOpen ? '' : ' mob-closed'}">
        <div class="flt-row">
          <div class="flt-grp">
            <span class="flt-lbl">Source</span>
            <div class="pill-group">
              ${[['all','All'],['past','Past exam'],['new','New'],['pred','Predicted']].map(([id, lb]) => `<button type="button" class="pg-btn${ST.qbSource === id ? ' on' : ''}" data-qb-src="${id}">${lb}</button>`).join('')}
            </div>
          </div>
          <div class="flt-grp">
            <span class="flt-lbl">Years (MDCU)</span>
            <div class="yr-range">
              <select class="flt-sel" id="qbYrFromSel" aria-label="Year from">${yrFromOpts}</select>
              <span>to</span>
              <select class="flt-sel" id="qbYrToSel" aria-label="Year to">${yrToOpts}</select>
            </div>
          </div>
          <div class="flt-grp">
            <span class="flt-lbl">Yield</span>
            <div class="pill-group">
              <button type="button" class="pg-btn${ST.qbYield === 'all' ? ' on' : ''}" data-qb-yld="all">All</button>
              <button type="button" class="pg-btn${ST.qbYield === 'high' ? ' on' : ''}" data-qb-yld="high"><span class="yd" style="background:var(--no)"></span>High</button>
              <button type="button" class="pg-btn${ST.qbYield === 'med' ? ' on' : ''}" data-qb-yld="med"><span class="yd" style="background:var(--warn)"></span>Medium</button>
              <button type="button" class="pg-btn${ST.qbYield === 'base' ? ' on' : ''}" data-qb-yld="base"><span class="yd" style="background:var(--ok)"></span>Lower</button>
            </div>
          </div>
        </div>
        <div class="flt-row">
          <div class="flt-grp grow">
            <span class="flt-lbl">Chapter</span>
            <select class="flt-sel" id="qbChSel" aria-label="Filter by chapter">${chOpts}</select>
          </div>
          <div class="flt-grp">
            <span class="flt-lbl">Options</span>
            <div class="opt-switches">
              ${[
                ['qbShuffle',   'Shuffle'],
                ['qbUnans',     'Unanswered only'],
                ['qbWrongOnly', 'Wrong before'],
                ['qbRetry',     'Retry mode'],
                ['qbShowAns',   'Show answers'],
                ['qbAutoNext',  'Auto next']
              ].map(([k, lb]) => `<button type="button" class="sw-pill${ST[k] ? ' on' : ''}" data-qb-tgl="${k}" aria-pressed="${!!ST[k]}"><span class="sw-track" aria-hidden="true"></span><span>${lb}</span></button>`).join('')}
            </div>
          </div>
        </div>
      </div>`;

    // Mock active banner
    let mockBanner = '';
    if (isMockActive) {
      const answered = Object.keys(ST.mock.ans).length;
      const left = ST.mock.paused ? ST.mock.pausedLeft : Math.max(0, ST.mock.endAt - Date.now());
      const mm = Math.floor(left / 60000);
      const ss = Math.floor((left % 60000) / 1000);
      mockBanner = `<div class="mock-banner">
        <div class="mock-banner-l">
          <span>Mock exam · ${answered}/${currentPool.length} answered</span>
          <span class="mock-timer${left < 5 * 60000 ? ' low' : ''}" id="mockTimer">${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}</span>
          <button type="button" class="btn sm" id="mockPauseBtn">${ST.mock.paused ? 'Resume' : 'Pause'}</button>
        </div>
        <button type="button" class="btn ok sm" id="mockSubmitBtn">Submit exam</button>
      </div>`;
    }

    // Row 5: Set count + Clear / Redo
    const setMeta = isMockActive ? '' : `<div class="set-meta-bar">
      <span><strong>${currentPool.length}</strong> question${currentPool.length === 1 ? '' : 's'} in this set${fltActive || ST.qbCat !== 'all' ? ` · <button type="button" class="lnk-btn" id="resetFltBtn" style="padding:0 3px">Reset filters</button>` : ''}</span>
      <button type="button" class="lnk-btn" id="redoSetBtn" ${currentPool.length ? '' : 'disabled'}>↻ Redo this set</button>
    </div>`;

    // Build Card + Right Side Score & Answer Sheet
    let workspaceHTML = '';
    const q = currentPool[idx];

    if (!q) {
      workspaceHTML = `<div class="empty-state">
        <h3>No matching questions</h3>
        <p>${ST.qbMode === 'saved' ? 'You have not saved any questions yet. Star a question while studying to collect it here.' : (ST.qbMode === 'wrong' ? 'Clean slate! Missed questions will automatically appear here for review.' : 'Try adjusting your search or clearing the active filters.')}</p>
        <button type="button" class="btn pri" id="emptyResetBtn">${ST.qbMode === 'study' ? 'Clear filters' : 'Go to Study mode'}</button>
      </div>`;
    } else {
      const chosen = isMockActive ? ST.mock.ans[q.id] : ST.ans[q.id];
      const elimMap = isMockActive ? {} : (ST.elim[q.id] || {});
      const struckMap = ST.struck[q.id] || {};
      const isSolved = isMockActive ? false : (ST.qbShowAns || chosen === q.answer || (chosen && !ST.qbRetry));
      const catInfo = catOfCh(q.ch);
      const chObj = getLesson(q.ch);
      const optKeys = OPT_KEYS.filter(k => q.options && q.options[k] !== undefined);
      const manualSet = openOpts[q.id] || null;
      const allOpenNow = isSolved ? (manualSet ? optKeys.every(k => manualSet.has(k)) : true) : false;

      const optsHTML = optKeys.map(k => {
        const isCorrect = k === q.answer;
        const isChosen = chosen === k;
        const isElim = !!elimMap[k] && !isSolved;
        const isStruck = !!struckMap[k] && !isSolved && !isElim;
        let cls = '';
        let badge = '';
        let open = false;
        let rs = '';
        if (isSolved) {
          cls += ' done';
          open = manualSet ? manualSet.has(k) : true;
          if (isCorrect) { cls += ' correct'; badge = 'Correct'; rs = '✓'; }
          else if (isChosen) { cls += ' wrong'; badge = 'Your pick'; rs = '✗'; }
          else { badge = 'Incorrect'; }
        } else if (isElim) {
          cls += ' tried open';
          if (lastTriedKey === `${q.id}:${k}`) cls += ' just-tried';
          badge = 'Try again';
          rs = '✗';
          open = true;
        } else if (isMockActive && isChosen) {
          cls += ' picked';
        }
        if (isStruck) cls += ' struck';
        const hasOw = !!(q.opt_why && q.opt_why[k]);
        return `<div class="orow${cls}${open && hasOw ? ' open' : ''}" data-orow="${k}">
          <div class="ohead">
            <button type="button" class="opt-btn" data-ans="${k}" ${isElim ? 'disabled' : ''}>
              <span class="L">${k}</span>
              <span class="T">${esc(q.options[k])}</span>
              ${rs ? `<span class="rs">${rs}</span>` : ''}
              ${isSolved && hasOw ? `<span class="chev">›</span>` : ''}
            </button>
            ${!isSolved && !isElim ? `<button type="button" class="strike-btn" data-strike="${k}" title="Cross out option" aria-label="Cross out option ${k}">×</button>` : ''}
          </div>
          ${hasOw ? `<div class="oexp-wrap"><div class="oexp-inner"><div class="oexp"><span class="ow-badge">${badge}</span>${linkGloss(esc(q.opt_why[k]))}</div></div></div>` : ''}
        </div>`;
      }).join('');

      const hintVisible = !isMockActive && !isSolved && !!ST.hints[q.id];
      const hintHTML = (!isMockActive && !isSolved && q.hint) ? `<div class="hint-wrap">
        <button type="button" class="btn sm" id="toggleHintBtn">${hintVisible ? 'Hide hint' : 'Hint'}</button>
        ${hintVisible ? `<div class="hint-box"><strong>Hint:</strong> ${linkGloss(esc(q.hint))}</div>` : ''}
      </div>` : '';

      const statusBar = isMockActive ? '' : `<div class="status-bar">
        ${!isSolved ? (ST.qbRetry
          ? `<span class="status-pulse"></span><span>Retry mode on: wrong picks are crossed out so you can try again.</span>`
          : `<span>Pick an answer (A–E) or press × to eliminate choices.</span>`)
          : (chosen === q.answer
            ? `<span class="status-v ok">✓ Correct</span>`
            : (chosen ? `<span class="status-v no">✗ Incorrect · Answer is ${esc(q.answer)}</span>` : `<span>Showing answer: <strong>${esc(q.answer)}</strong></span>`))}
        ${isSolved ? `<button type="button" class="exp-all-btn" id="toggleAllOexpBtn">${allOpenNow ? 'Collapse choices' : 'Expand choices'}</button>` : ''}
      </div>`;

      const expHTML = isSolved ? `<div class="exp-box">
        <div class="exp-card">
          <div class="exp-card-head">
            <span style="font-size:13px;font-weight:740;color:var(--ink)">Zero-to-Pass Explanation · Answer ${esc(q.answer)}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm" data-open-drw="${q.ch}">Ch ${q.ch} recap</button>
              <button type="button" class="btn sm" id="retryOneBtn">↺ Try again</button>
            </div>
          </div>
          ${q.why_basis ? `<div style="margin-bottom:10px"><span class="elbl">1. Core Concept (From Zero)</span><div>${linkGloss(esc(q.why_basis))}</div></div>` : ''}
          ${q.why_solve ? `<div style="margin-bottom:10px"><span class="elbl" style="color:var(--ok)">2. Step-by-Step Walkthrough</span><div>${linkGloss(esc(q.why_solve))}</div></div>` : ''}
          ${q.why_trap ? `<div><span class="elbl" style="color:var(--no)">3. Common Exam Trap</span><div>${linkGloss(esc(q.why_trap))}</div></div>` : ''}
          ${(!q.why_basis && q.why) ? `<div>${linkGloss(esc(q.why).replace(/\n+/g, '<br><br>'))}</div>` : ''}
        </div>
        ${q.pearl ? `<div class="exp-card pearl"><span class="elbl">Exam Takeaway</span><div>${linkGloss(esc(q.pearl))}</div></div>` : ''}
        ${q.note ? `<div class="exp-card note"><strong>Note:</strong> ${esc(q.note)}</div>` : ''}
        ${q.ref ? `<div class="ref-line">Source: ${esc(q.ref)}</div>` : ''}
      </div>` : '';

      const noteHTML = isMockActive ? '' : `<div class="note-box">
        <label for="qNoteInput">My note (Q${q.id})</label>
        <textarea id="qNoteInput" placeholder="Write a quick reminder for this question...">${esc(ST.notes[q.id] || '')}</textarea>
      </div>`;

      // Right sticky Score card + Circular Answer Sheet
      const mapAns = isMockActive ? ST.mock.ans : ST.ans;
      const doneCnt = currentPool.filter(x => mapAns[x.id]).length;
      const okCnt = isMockActive ? 0 : currentPool.filter(x => mapAns[x.id] === x.answer).length;
      const badCnt = isMockActive ? 0 : (doneCnt - okCnt);
      const pctNum = !isMockActive && doneCnt ? Math.round((okCnt / doneCnt) * 100) : null;
      const oBar = currentPool.length ? ((isMockActive ? doneCnt : okCnt) / currentPool.length) * 100 : 0;
      const xBar = currentPool.length ? (badCnt / currentPool.length) * 100 : 0;

      const qCardHTML = `<article class="q-card">
        <div class="q-meta">
          <div class="q-meta-l">
            <span class="chip cat-${catInfo.id}">${esc(catInfo.label)}</span>
            ${qSourceBadge(q)}
            <button type="button" class="chip accent clickable" data-open-drw="${q.ch}">Ch ${q.ch} · ${esc(chObj.code)}</button>
            <span class="chip y-${esc(q.yield || 'med')}"><span class="ydot"></span>${yieldLabel(q.yield)}</span>
          </div>
          <div class="q-meta-r">
            <span class="q-idx">${idx + 1} / ${currentPool.length} · Q${q.id}</span>
            <button type="button" class="btn sm ghost" id="copyQBtn" title="Copy question">Copy</button>
            ${isMockActive ? '' : `<button type="button" class="btn sm${ST.saved[q.id] ? ' pri' : ''}" id="saveQBtn">${ST.saved[q.id] ? '★ Saved' : '☆ Save'}</button>`}
          </div>
        </div>
        <div class="q-stem">${isMockActive ? esc(q.stem) : linkGloss(esc(q.stem))}</div>
        ${renderFigs(q.imgs)}
        ${hintHTML}
        <div class="opts">${optsHTML}</div>
        ${statusBar}
        ${expHTML}
        ${noteHTML}
        <div class="q-desk-nav">
          <button type="button" class="btn" id="prevQBtn" ${idx <= 0 ? 'disabled' : ''}>‹ Previous</button>
          <span class="q-keys-hint">Keys: A–E answer · H hint · S save · ← → move</span>
          <button type="button" class="btn pri" id="nextQBtn" ${idx >= currentPool.length - 1 ? 'disabled' : ''}>${isSolved || isMockActive ? 'Next ›' : 'Skip ›'}</button>
        </div>
      </article>`;

      const sideColHTML = `<aside class="qb-side-col" aria-label="Score and answer sheet">
        <div class="side-card">
          <div class="sbs-top">
            <span class="sbs-lbl">${isMockActive ? 'Progress (mock)' : 'Score (this set)'}</span>
            <b class="sbs-pct${pctNum !== null ? (pctNum >= 70 ? ' ok' : (pctNum < 50 ? ' no' : '')) : ''}">${pctNum !== null ? pctNum + '%' : (isMockActive ? doneCnt + '/' + currentPool.length : '—')}</b>
          </div>
          <div class="sbs-bar">
            <i class="o" style="width:${oBar}%${isMockActive ? ';background:var(--accent)' : ''}"></i>
            <i class="x" style="width:${xBar}%"></i>
          </div>
          <div class="sbs-rows">
            ${isMockActive ? '' : `<div class="sbs-row"><span>Correct</span><b style="color:var(--ok)">${okCnt}</b></div>`}
            ${isMockActive ? '' : `<div class="sbs-row"><span>Incorrect</span><b style="color:var(--no)">${badCnt}</b></div>`}
            <div class="sbs-row"><span>Answered</span><b>${doneCnt} / ${currentPool.length}</b></div>
          </div>
        </div>

        <div class="side-card">
          <div class="ans-sheet-head">
            <span class="ans-sheet-title">Answer sheet · tap to jump</span>
            <span class="ans-sheet-sub tnum">Q${q.id}</span>
          </div>
          <div class="ans-grid">${currentPool.map((item, i) => {
            const a = mapAns[item.id];
            let cls = '';
            if (i === idx) cls += ' cur';
            if (a) cls += isMockActive ? ' a' : (a === item.answer ? ' o' : ' x');
            if (!isMockActive && ST.saved[item.id]) cls += ' f';
            return `<button type="button" class="agbtn${cls}" data-jump-idx="${i}" title="Q${item.id} (${esc(item.code || '')})">${i + 1}</button>`;
          }).join('')}</div>
          <div class="sheet-legend">
            ${isMockActive
              ? `<span><i style="background:var(--accent)"></i>Answered</span>`
              : `<span><i style="background:var(--ok)"></i>Correct</span><span><i style="background:var(--no)"></i>Wrong</span><span><i style="background:var(--warn)"></i>Saved</span>`}
          </div>
        </div>
      </aside>`;

      workspaceHTML = `<div class="qb-grid">${qCardHTML}${sideColHTML}</div>`;

      // Mobile sticky quiz footer
      const ftr = $('quizFtr');
      ftr.innerHTML = `
        <button type="button" class="btn" id="ftrPrevBtn" ${idx <= 0 ? 'disabled' : ''}>‹ Prev</button>
        ${isMockActive ? '' : (isSolved ? `<button type="button" class="btn sq" id="ftrRetryBtn" aria-label="Try again">↺</button>` : `<button type="button" class="btn sq" id="ftrHintBtn" aria-label="Hint">Hint</button>`)}
        <button type="button" class="btn sq" id="ftrGridBtn">${idx + 1}/${currentPool.length} ▾</button>
        <button type="button" class="btn pri" id="ftrNextBtn" ${idx >= currentPool.length - 1 ? 'disabled' : ''}>Next ›</button>
      `;
    }

    // Preserve search box focus during live filtering
    const activeId = document.activeElement && document.activeElement.id;
    const selStart = activeId === 'qbSearchInput' ? document.activeElement.selectionStart : null;

    root.innerHTML = `<div class="qb-page${animate ? ' view-enter' : ''}">
      <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
      ${heroHTML}${catStrip}${modeBar}${searchBar}${fltCard}${mockBanner}${setMeta}${workspaceHTML}
    </div>`;

    if (activeId === 'qbSearchInput' && $('qbSearchInput')) {
      const inp = $('qbSearchInput');
      inp.focus();
      if (selStart !== null) { try { inp.setSelectionRange(selStart, selStart); } catch (_) {} }
    }
    if (isMockActive) startMockTimer();
    updateNavUI();
  }

  function answerChoice(letter) {
    const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    const curIdx = isMock ? ST.mock.idx : ST.qbIdx;
    const q = currentPool[curIdx];
    if (!q || !q.options || q.options[letter] === undefined) return;

    if (isMock) {
      ST.mock.ans[q.id] = letter;
      saveState();
      render(false);
      return;
    }

    const chosen = ST.ans[q.id];
    const isSolved = ST.qbShowAns || chosen === q.answer || (chosen && !ST.qbRetry);
    if (isSolved) {
      // Smoothly toggle that individual option's explanation drawer!
      const optKeys = OPT_KEYS.filter(k => q.options && q.options[k] !== undefined);
      if (!openOpts[q.id]) openOpts[q.id] = new Set(optKeys);
      const set = openOpts[q.id];
      if (set.has(letter)) set.delete(letter);
      else set.add(letter);
      const row = document.querySelector(`[data-orow="${letter}"]`);
      if (row) row.classList.toggle('open', set.has(letter));
      const allOpen = optKeys.every(k => set.has(k));
      const allBtn = $('toggleAllOexpBtn');
      if (allBtn) allBtn.textContent = allOpen ? 'Collapse choices' : 'Expand choices';
      return;
    }

    if (ST.qbRetry && letter !== q.answer) {
      ST.elim[q.id] = ST.elim[q.id] || {};
      ST.elim[q.id][letter] = true;
      ST.wrongEver[q.id] = (ST.wrongEver[q.id] || 0) + 1;
      lastTriedKey = `${q.id}:${letter}`;
      saveState();
      render(false);
      setTimeout(() => { lastTriedKey = null; }, 320);
      return;
    }

    ST.ans[q.id] = letter;
    delete openOpts[q.id];
    if (letter !== q.answer) ST.wrongEver[q.id] = (ST.wrongEver[q.id] || 0) + 1;
    saveState();
    render(false);

    if (ST.qbAutoNext && letter === q.answer && curIdx < currentPool.length - 1) {
      clearTimeout(autoNextTimer);
      autoNextTimer = setTimeout(() => {
        if (ST.tab === 'sba' && ST.qbMode !== 'mock' && ST.qbIdx === curIdx) moveQ(1);
      }, 650);
    }
  }

  function moveQ(delta) {
    clearTimeout(autoNextTimer);
    const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    const cur = isMock ? ST.mock.idx : ST.qbIdx;
    const next = Math.max(0, Math.min(currentPool.length - 1, cur + delta));
    if (next === cur) return;
    if (isMock) ST.mock.idx = next; else ST.qbIdx = next;
    saveState();
    render(false);
    const vr = $('viewRoot');
    if (vr) vr.scrollTop = 0;
  }

  function resetFiltersOnly() {
    ST.qbCat = 'all';
    ST.qbSearch = '';
    ST.qbSource = 'all';
    ST.qbYrFrom = '72';
    ST.qbYrTo = '77';
    ST.qbYield = 'all';
    ST.qbCh = 'all';
    ST.qbUnans = false;
    ST.qbWrongOnly = false;
    ST.qbShuffle = false;
    ST.qbIdx = 0;
    shuffledOrder = null;
    saveState();
    render(false);
  }

  /* ============================================================
     TAB 3: CRQ (100% English UI + Smooth Accordions)
     ============================================================ */

  // One line per prompt, one group per rubric item. + requires all concepts.
  const crqChecks = Object.fromEntries(`
1.1 ischemic stroke|ischaemic stroke|สมองตีบ+who|24;ct|mri+mimic|เลียน|เลือดออก|hemorr;toast+und|17.5|18.5
1.2 consecutive|ทุกราย|ต่อเนื่อง;single center|hospital|โรงพยาบาล|ศูนย์เดียว+เบา|ตาย|เสียชีวิต|7 วัน;จีน|chinese|china|2006
1.3 selection|referral+surviv|รอด+recall|information+confound;selection|surviv+recall|information+confound;41|telephone|โทรศัพท์
1.4 anova+normal|ปกติ+independent|อิสระ+kruskal;post hoc|posthoc|รายคู่;confound|ตัวกวน+regression|ถดถอย
2.1 the;jour+nlm|มาตรฐาน|ชื่อเต็ม;jama+issn|catalog
2.2 medline+194|195|oldmedline;scholar|ห้องสมุด|library+jama|เว็บไซต์|website|archive
3.1 1+2+3+4+5+6;สหสาขา|multidisciplin+coi|ผลประโยชน์+ประชาพิจารณ์|public;รวม|merge|combine
3.2 ปลอดภัย+ประสิทธิผล+ประโยชน์+ประสิทธิภาพ;cor|คำแนะนำ+loe|หลักฐาน+อิสระ|independent|แยก
4.1 universal definition|troponin+ecg|อาการ|symptom|universal;angiogra|สวนหัวใจ|pci
4.2 inception|admit|แรกรับ|consecutive;referral|ส่งต่อ|single center+ตาย|เสียชีวิต|รักษาด้วยยา|death
4.3 retrospective|historical|ย้อนหลัง+cohort;missing|confound|เวชระเบียน|ข้อมูลสูญหาย
4.4 ordinal|อันดับ|monotonic+outlier|เบ้|non normal|not normal;pearson+linear|เส้นตรง
4.5 kaplan|km+log rank|logrank+cox;logistic+เวลา|time+censor
5.1 34000+naproxen+3;fda+20+ความดัน|hypertension
5.2 ข่าว|secondary+30000+ประมาณ|projection|estimate;naproxen+63
5.3 nsaid+cv|หัวใจ|cardio;cox 2|cox2|class effect|prostacyclin
5.4 systematic review|sr+ลด|lower|decrease;mortality|ตาย+competing|survival|รอด
5.5 etoricoxib+direct|ตรง;ทางเลือก|alternative|shared|ขนาดต่ำ|low dose|ระยะสั้น
6.1 metadata|citation|บรรณานุกรม+ภาพ|รูป|image|abstract|full text;n engl j med|mesh
7.1 surgisphere|ข้อมูลดิบ|raw data+ตรวจสอบ|audit|verif|เชื่อถือ;ถอน|retract
7.2 yes|ได้
7.3 โปร่งใส|transparent|ประวัติ|record;retracted publication|ถอน+notice|ลิงก์|link;ไม่ควร|ห้าม|avoid|should not
8.1 type i|type 1|false positive|ผลบวกลวง|family wise+เพิ่ม|higher|increas|สูง;บังเอิญ|chance|ฟลุก
8.2 1 (1 α)|1 (1 alpha)|1 (1 a)|1 (1 0.05);bonferroni|holm|primary|ตัวอย่าง|%
9.1 chulalongkorn|cmj+asian biomed+medical bioscience;1954|2007+2019|2007
9.2 volume|เล่ม+ปี|year;1+volume|เล่ม;1954|2007|2019
9.3 asian biomed;pubmed|res rev
9.4 corresponding author;corresponding author
9.5 editor|reviewer|บรรณาธิการ|manuscript;ผู้อ่าน|reader|ethic|coi|authorship|อนุมัติ|หลังตีพิมพ์
10.1 cohort;prospective|ไปข้างหน้า
10.2 community|ชุมชน|primary|outpatient|ผู้ป่วยนอก;หนัก|severe|mild|เบา|fatal
10.3 neurologist|ประสาทแพทย์|แพทย์ระบบประสาท+ct|mri;first ever|ครั้งแรก|silent|3 เดือน;misclass|จำแนก|เวชระเบียน
10.4 appropriate|เหมาะสม|yes|ใช่;log rank|censor
10.5 appropriate|เหมาะสม|yes|ใช่;cox|censor
11.1 retrospective|ย้อนหลัง+cohort+exposure|สัมผัส|e → o;ethic|จริยธรรม+งบ|cost|rare|หายาก;tte|target trial+rct
11.2 indication|severity|ความรุนแรง+table 1|ตาราง|reverse;0.98+confound|ตัวกวน|ตัดไม่ได้
11.3 immortal time;surviv|selection+7581|17.7|mala
11.4 29+34+18;0.94+กว้าง|wide|underpower|64
11.5 ไม่เปลี่ยน|ยังไม่|no change+confound|underpower|sglt2;egfr|aki+sglt2|sick day|shared
12.1 scale|สเกล|หน่วย|มาตรวัด+ต่าง|คนละ|different;78+สูง|high|มาก;random+heterogen|สาเหตุ|ต่าง
12.2 standard error|se+กลับ|invert|บน;95+ci|ความเชื่อมั่น;heterogen|small study|publication
12.3 rct+high|สูง;inconsisten|ไม่สอดคล้อง|78;publication|ตีพิมพ์+funnel|กรวย
13.1 28+ลด|lower|reduc;ci+ไม่คร่อม|significant|นัยสำคัญ;0.1+สมดุล|balance
13.2 measured|บันทึก|วัดได้;unmeasured|ไม่ได้วัด+indication|misclass;negative control|tte|sensitivity
13.3 คุ้มค่า|cost effective;งบ|budget|afford+18000|18 billion;ต่อรอง|จำกัด|bia|negotia|เสี่ยงสูง
14.1 hospital|โรงพยาบาล|รพ;selection|referral|คัดเลือก+เบา|ตาย|mild|death
14.2 who+ct|mri+toast;tia+neurologist|ประสาท+dwi|mri
14.3 incident|รายใหม่+prevalent|รายเก่า;neyman|surviv|รอด+ตาย|mortality|recurr|ซ้ำ
14.4 anova+kruskal+fisher|chi|χ+logistic;multiple|หลายคู่+bonferroni|holm|adjust|ปรับ
`.trim().split('\n').map(row=>[row.split(' ')[0],row.slice(row.indexOf(' ')+1).split(';')]));
  function checkDraft(s,raw){
    const clean=x=>x.normalize('NFKC').toLowerCase().replace(/[,](?=\d{3})/g,'').replace(/[-–—−_\s]+/g,' ').trim().replace(/[.!?]+$/,'');
    const a=clean(raw), id=s.label;
    if(!a)return 'Type an answer first.';
    const short={
      '7.2':[/^(yes|ได้|ใช่|ค้นได้|หาได้|ยังค้นได้|ยังหาได้|ยังค้นพบได้|พบ)$/, /^(no|ไม่ได้|ไม่พบ|หาไม่ได้|ค้นไม่ได้)$/],
      '9.3':[/^asian biomed(icine)?$/, /^(chulalongkorn medical journal|journal of medical bioscience|cmj)$/],
      '9.4':[/^(the )?corresponding author$/, /^(first|senior|last|lead) author$/],
      '10.1':[/^(prospective cohort( study)?|cohort แบบไปข้างหน้า)$/, /^(retrospective cohort|case control|cross sectional|rct)( study)?$/],
      '10.4':[/^(yes|appropriate|เหมาะสม|ใช่|เหมาะ)$/, /^(no|inappropriate|not appropriate|ไม่เหมาะสม|ไม่เหมาะ|ไม่ใช่)$/],
      '10.5':[/^(yes|appropriate|เหมาะสม|ใช่|เหมาะ)$/, /^(no|inappropriate|not appropriate|ไม่เหมาะสม|ไม่เหมาะ|ไม่ใช่)$/]
    }[id];
    if(a===clean(s.model)||short?.[0].test(a)) return '<b>Correct</b> · Matches the expected answer.';
    if(short?.[1].test(a)) return '<b>Incorrect</b> · '+esc(s.rubric[0]);
    const wrong={
      '4.3':/^(prospective cohort|case control|cross sectional|rct)( study)?$/,
      '8.1':/^(type (ii|2) error|false negative|ผลลบลวง)$/,
      '10.2':/^(hospital based|hospital|โรงพยาบาล)( study)?$/,
      '11.1':/^(prospective cohort|rct|randomized controlled trial)( study)?$/,
      '14.1':/^(community based|community|ชุมชน)( study)?$/,
      '14.3':/^prevalent( cases?)?$/
    }[id];
    if(wrong?.test(a))return '<b>Incorrect</b> · '+esc(s.rubric[0]);
    if(id==='8.2' && /^1\s*-(.*)/.test(raw.trim()) && /\(1\s*\+/.test(raw)) return '<b>Incorrect</b> · '+esc(s.rubric[0]);
    const has=w=>/^[a-z0-9]+$/.test(w)?new RegExp('\\b'+w+'\\b').test(a):a.includes(w);
    const items=s.rubric.map((r,i)=>{
      const hit=crqChecks[id][i].split('+').every(g=>g.split('|').some(has));
      return '<li><label style="text-transform:none;font-size:14px;letter-spacing:normal;color:inherit;font-weight:400;cursor:pointer"><input type="checkbox" data-self-mark> <b>'+(hit?'Keywords found':'Review')+'</b> · '+esc(r)+'</label></li>';
    });
    return '<b>Rubric check</b> · ตรวจคำสำคัญเท่านั้น เปิด Show answer แล้วติ๊กเฉพาะเกณฑ์ที่ตอบถูก<ul>'+items.join('')+'</ul><strong data-verdict>Self-check · 0 / '+items.length+'</strong>';
  }
  function renderCrq(animate) {
    const root = $('viewRoot');
    const pastCnt = DATA.crqs.filter(c => c.source_type === 'past').length;
    const predCnt = DATA.crqs.filter(c => c.source_type === 'extra_pred').length;

    const pills = `<div class="crq-top-bar">
      <div class="cat-strip">
        <button type="button" class="cat-pill${ST.crqScope === 'all' ? ' on' : ''}" data-crq-scope="all"><span class="cdot" style="background:var(--accent)"></span><span>All CRQs</span><span class="ccnt">${DATA.crqs.length}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'past' ? ' on' : ''}" data-crq-scope="past"><span class="cdot" style="background:var(--no)"></span><span>Past exams 72–77</span><span class="ccnt">${pastCnt}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'pred' ? ' on' : ''}" data-crq-scope="pred"><span class="cdot" style="background:var(--warn)"></span><span>Predicted 2569</span><span class="ccnt">${predCnt}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'fw' ? ' on' : ''}" data-crq-scope="fw"><span class="cdot" style="background:var(--ok)"></span><span>6 Answer Frameworks</span></button>
      </div>
      ${examCountdownPillHTML()}
    </div>`;

    if (ST.crqScope === 'fw') {
      const fws = (DATA.frameworks || []).map(fw => `<div class="fw-card">
        <h3>${esc(fw.title)}</h3>
        <div class="fw-when"><b>When to use:</b> ${esc(fw.when_use || '')}</div>
        <ol>${(fw.steps || []).map(st => `<li>${linkGloss(esc(st))}</li>`).join('')}</ol>
        <div class="fw-tpl"><b>Golden template:</b> ${esc(fw.golden_template || '')}
          <div style="margin-top:8px"><button type="button" class="btn sm" data-copy="${esc(fw.golden_template || '')}">Copy template</button></div>
        </div>
      </div>`).join('');
      root.innerHTML = `<div class="crq-wrap${animate ? ' view-enter' : ''}"><div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>${pills}${fws}</div>`;
      return;
    }

    let list = DATA.crqs.slice();
    if (ST.crqScope === 'past') list = list.filter(c => c.source_type === 'past');
    else if (ST.crqScope === 'pred') list = list.filter(c => c.source_type === 'extra_pred');

    let cur = list.find(c => c.id === ST.crqId) || list[0];
    if (cur) ST.crqId = cur.id;

    const selRow = `<div class="crq-sel-row">${list.map(c => `<button type="button" class="pill-btn${cur && cur.id === c.id ? ' on' : ''}" data-pick-crq="${esc(c.id)}">${esc(c.id)} · ${esc(c.source_type === 'past' ? c.year_tag.replace('MDCU ', '') : 'Pred')}</button>`).join('')}</div>`;

    let body = '';
    if (cur) {
      const allOpen = (cur.subs || []).every(s => ST.crqOpen[`${cur.id}:${s.label}`]);
      const subsHTML = (cur.subs || []).map(s => {
        const key = `${cur.id}:${s.label}`;
        const open = !!ST.crqOpen[key];
        return `<div class="sub-card${open ? ' open' : ''}" data-sub-card="${esc(key)}">
          <div class="sub-head">
            <div class="sub-q"><span class="chip accent" style="margin-right:6px">${esc(s.label)}</span>${linkGloss(esc(s.q))}${s.pts ? ` <span class="chip">${s.pts} pts</span>` : ''}</div>
            <button type="button" class="btn sm${open ? '' : ' pri'}" data-toggle-sub="${esc(key)}">${open ? 'Hide answer' : 'Show answer'}</button>
          </div>
          <div class="crq-write note-box">
            <label for="draft-${esc(key)}">Your answer</label>
            <textarea id="draft-${esc(key)}" rows="4" data-crq-draft="${esc(key)}" placeholder="Type your answer here…" aria-label="Your answer for ${esc(key)}">&#10;${esc(ST.crqDrafts[key] || '')}</textarea>
            <small>Autosaves in this browser</small>
            <button type="button" class="btn sm pri" data-check-draft>Check answer</button>
            <div class="sub-rubric" role="status" hidden></div>
          </div>
          <div class="sub-body-wrap"><div class="sub-body-inner"><div class="sub-body">
            <div>${linkGloss(esc(s.model || '').replace(/\n+/g, '<br><br>'))}</div>
            ${s.golden_4line ? `<div class="sub-golden"><b>4-Line Model Answer:</b> ${linkGloss(esc(s.golden_4line))} <button type="button" class="btn sm ghost" style="margin-left:6px" data-copy="${esc(s.golden_4line)}">Copy</button></div>` : ''}
            ${s.rubric && s.rubric.length ? `<div class="sub-rubric"><b>Scoring Rubric:</b><ul>${s.rubric.map(r => `<li>${linkGloss(esc(r))}</li>`).join('')}</ul></div>` : ''}
            ${s.trap ? `<div class="sub-trap"><b>Common Deduction:</b> ${linkGloss(esc(s.trap))}</div>` : ''}
          </div></div></div>
        </div>`;
      }).join('');

      body = `<article class="crq-card">
        <div class="q-meta">
          <div class="q-meta-l">
            <span class="chip ${cur.source_type === 'past' ? 'past' : 'extra'}">${esc(crqBadgeText(cur))}</span>
            <span class="chip">Ch ${cur.ch}</span>
            ${cur.points_total ? `<span class="chip">${cur.points_total} pts</span>` : ''}
          </div>
          <div class="q-meta-r">
            <button type="button" class="btn sm" data-open-drw="${cur.ch}">Ch ${cur.ch} recap</button>
            <button type="button" class="btn sm" id="crqToggleAllBtn" data-all-open="${allOpen ? '1' : '0'}">${allOpen ? 'Hide all' : 'Show all'}</button>
          </div>
        </div>
        <h2 style="font-family:var(--display-font);font-size:20px;margin:4px 0 8px">${esc(cur.id)} · ${esc(cur.title)}</h2>
        <div class="crq-stem">${linkGloss(esc(cur.stem || ''))}</div>
        ${renderFigs(cur.imgs)}
        ${subsHTML}
      </article>`;
    }

    root.innerHTML = `<div class="crq-wrap${animate ? ' view-enter' : ''}"><div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>${pills}${selRow}${body}</div>`;
  }

  /* ============================================================
     MODALS, SETTINGS (MDCU AC), DRAWER, COMMAND PALETTE
     ============================================================ */
  function openModal(html) {
    $('modalSheet').innerHTML = html;
    $('modalScrim').classList.add('open');
    $('modalScrim').setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    clearTimeout(holdTimer);
    if (document.activeElement && $('modalScrim').contains(document.activeElement)) document.activeElement.blur();
    $('modalScrim').classList.remove('open');
    $('modalScrim').setAttribute('aria-hidden', 'true');
  }

  function openSettings() {
    const curPal = document.documentElement.getAttribute('data-palette') || 'paper';
    const curTheme = localStorage.getItem('mdcu_ebm_v2_theme') || 'light';
    const curTs = document.documentElement.getAttribute('data-tsize') || '1';
    const curFn = document.documentElement.getAttribute('data-font') || 'sans';
    openModal(`
      <div class="sheet-head"><h3>Appearance &amp; Settings</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      ${cloudPanel()}
      <div class="set-sub">Mode</div>
      <div class="seg" style="display:flex;width:100%">
        ${[['light','Light'],['dark','Dark'],['system','System']].map(([id, lb]) => `<button type="button" style="flex:1" aria-pressed="${curTheme === id}" data-set-theme="${id}">${lb}</button>`).join('')}
      </div>
      <div class="set-sub">Color Theme (11 Palettes)</div>
      <div class="theme-grid">${PALETTES.map(p => `<button type="button" class="tcard" data-set-pal="${p.id}" aria-selected="${curPal === p.id}">
        <div class="prev">
          <div class="half" style="background:${p.lb}"><span class="dot" style="background:${p.la}"></span></div>
          <div class="half" style="background:${p.db}"><span class="dot" style="background:${p.da}"></span></div>
        </div>
        <span class="nm">${p.nm}</span>
      </button>`).join('')}</div>
      <div class="set-sub">Font Style (Thai + English)</div>
      <div class="font-grid">
        ${[
          ['sans', 'IBM Plex Thai', 'Modern · กขค ABC'],
          ['looped', 'IBM Plex Looped', 'Reading · กขค ABC'],
          ['system', 'System / Sukhumvit', 'Native · กขค ABC']
        ].map(([id, name, sub]) => `<button type="button" class="font-opt font-prev-${id}" data-set-font="${id}" aria-pressed="${curFn === id}"><b>${name}</b><span>${sub}</span></button>`).join('')}
      </div>
      <div class="set-sub">Text Size</div>
      <div class="seg" style="display:flex;width:100%">
        ${['0', '1', '2', '3'].map((t, i) => `<button type="button" style="flex:1" aria-pressed="${curTs === t}" data-set-ts="${t}">${['Small', 'Default', 'Large', 'X-Large'][i]}</button>`).join('')}
      </div>
      <div class="set-sub">Floating Exam Countdown</div>
      <div class="seg" style="display:flex;width:100%">
        ${[['full','Show'],['mini','Mini'],['off','Hide']].map(([id, lb]) => `<button type="button" style="flex:1" aria-pressed="${(ST.floatCdMode || 'full') === id}" data-set-fcd="${id}">${lb}</button>`).join('')}
      </div>
      <div class="ts-prev">
        <div class="tp-q">Which study design best assesses sensitivity &amp; specificity? — ดูยังไงว่าแยกโรคแม่นแค่ไหน</div>
        <div class="tp-o"><span>A</span>Cross-sectional diagnostic accuracy study (เทียบกับ Gold standard พร้อมกัน)</div>
      </div>
      <div class="set-sub">Keyboard Shortcuts</div>
      <div class="keys">
        <div class="row"><span class="kk"><kbd>⌘</kbd><kbd>K</kbd></span><span>Quick search</span></div>
        <div class="row"><span class="kk"><kbd>[</kbd></span><span>Collapse / expand chapters sidebar</span></div>
        <div class="row"><span class="kk"><kbd>A</kbd>–<kbd>E</kbd></span><span>Answer or toggle choice explanation</span></div>
        <div class="row"><span class="kk"><kbd>←</kbd><kbd>→</kbd></span><span>Previous / next question</span></div>
        <div class="row"><span class="kk"><kbd>H</kbd> <kbd>S</kbd></span><span>Toggle hint / save question</span></div>
        <div class="row"><span class="kk"><kbd>ESC</kbd></span><span>Close dialog or image</span></div>
      </div>
      <div class="set-sub">Reset Progress</div>
      <div class="hold-box" id="resetHoldBox">
        <button type="button" class="hold" id="resetHoldBtn">
          <span>Hold to reset all progress</span>
          <span class="hold-ov" aria-hidden="true">Keep holding…</span>
        </button>
        <div class="undo">
          <span class="ut">Progress cleared</span>
          <button type="button" class="btn sm pri" id="undoResetBtn">Undo</button>
          <span class="ubar"></span>
        </div>
      </div>
    `);
  }

  function openMobileToc() {
    openModal(`
      <div class="sheet-head"><h3>Chapters (0–14)</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <div style="margin-bottom:9px"><button type="button" class="rail-toggle${ST.fastOnly ? ' on' : ''}" id="mobFastToggleBtn">${ST.fastOnly ? 'High-yield only (9 ch)' : 'Showing all 15 chapters'}</button></div>
      <div>${railListHTML()}</div>
    `);
  }

  function openGridModal() {
    const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    const mapAns = isMock ? ST.mock.ans : ST.ans;
    const curIdx = isMock ? ST.mock.idx : ST.qbIdx;
    const doneCnt = currentPool.filter(x => mapAns[x.id]).length;
    const okCnt = isMock ? 0 : currentPool.filter(x => mapAns[x.id] === x.answer).length;
    openModal(`
      <div class="sheet-head"><h3>Answer Sheet (${currentPool.length})</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:10px;display:flex;justify-content:space-between">
        <span>Answered ${doneCnt} / ${currentPool.length}</span>
        ${isMock ? '' : `<span>Accuracy: <b style="color:var(--ink)">${doneCnt ? Math.round(okCnt / doneCnt * 100) + '%' : '—'}</b></span>`}
      </div>
      <div class="ans-grid" style="max-height:58vh">${currentPool.map((item, i) => {
        const a = mapAns[item.id];
        let cls = '';
        if (i === curIdx) cls += ' cur';
        if (a) cls += isMock ? ' a' : (a === item.answer ? ' o' : ' x');
        if (!isMock && ST.saved[item.id]) cls += ' f';
        return `<button type="button" class="agbtn${cls}" data-jump-idx="${i}">${i + 1}</button>`;
      }).join('')}</div>
    `);
  }

  function openDrawer(chId) {
    const l = getLesson(chId);
    drawerChId = l.id;
    $('drawerEyebrow').textContent = `Quick Recap · ${l.id === 0 ? 'Ch 0' : l.code}`;
    $('drawerTitle').textContent = `Ch ${l.id} · ${l.title}`;
    const cs = l.crash_sheet || {};
    $('drawerBody').innerHTML = `
      ${(cs.formulas || []).length ? `<div class="formula-grid">${cs.formulas.map(f => `<div class="fm-card"><div class="fm-name">${esc(f.name)}</div><div class="fm-eq">${esc(f.eq || f.expr || '')}</div></div>`).join('')}</div>` : ''}
      ${(cs.must_remember || []).length ? `<div class="rc-box must" style="margin-bottom:10px"><h4>Must-Know</h4><ul>${cs.must_remember.map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul></div>` : ''}
      ${(cs.traps || []).length ? `<div class="rc-box trap"><h4>Common Traps</h4><ul>${cs.traps.map(x => `<li>${linkGloss(esc(x))}</li>`).join('')}</ul></div>` : ''}
    `;
    $('drawerScrim').classList.add('open');
    $('drawerScrim').setAttribute('aria-hidden', 'false');
  }
  function closeDrawer() {
    if (document.activeElement && $('drawerScrim').contains(document.activeElement)) document.activeElement.blur();
    $('drawerScrim').classList.remove('open');
    $('drawerScrim').setAttribute('aria-hidden', 'true');
  }

  function openCmd() {
    $('cmdScrim').classList.add('open');
    $('cmdScrim').setAttribute('aria-hidden', 'false');
    $('cmdInput').value = '';
    renderCmd('');
    setTimeout(() => $('cmdInput').focus(), 40);
  }
  function closeCmd() {
    if (document.activeElement && $('cmdScrim').contains(document.activeElement)) document.activeElement.blur();
    $('cmdScrim').classList.remove('open');
    $('cmdScrim').setAttribute('aria-hidden', 'true');
  }
  function renderCmd(qStr) {
    const q = (qStr || '').trim().toLowerCase();
    const out = [];
    DATA.lessons.forEach(l => {
      const hay = `${l.id} ${l.code} ${l.title} ${l.th} ${(l.freq_chips || []).join(' ')}`.toLowerCase();
      if (!q || hay.includes(q)) {
        out.push(`<button type="button" class="cmd-row" data-cmd-ch="${l.id}"><div class="cmd-row-main"><div class="cmd-row-t">Ch ${l.id} · ${esc(l.title)}</div><div class="cmd-row-s">${esc(l.th || '')} · ${esc(l.code)}</div></div><span class="chip">Lesson</span></button>`);
      }
    });
    const mNum = q.match(/^q?\s*(\d{1,3})$/);
    if (mNum) {
      const target = DATA.qbank[Number(mNum[1]) - 1];
      if (target) out.unshift(`<button type="button" class="cmd-row" data-cmd-q="${target.id}"><div class="cmd-row-main"><div class="cmd-row-t">Q${target.id} (${esc(target.code)}) · ${esc(target.stem.slice(0, 74))}</div><div class="cmd-row-s">Ch ${target.ch} · ${target.source_type === 'past' ? 'MDCU ' + target.year : 'New / Predicted'}</div></div><span class="chip accent">SBA</span></button>`);
    } else if (q.length >= 2) {
      let gHits = 0;
      for (const e of GLOSS_LIST) {
        const hay = `${e.title} ${e.cat} ${(e.terms || []).join(' ')} ${(e.exact || []).join(' ')} ${e.def}`.toLowerCase();
        if (hay.includes(q)) {
          out.push(`<button type="button" class="cmd-row" data-cmd-gl="${esc(e.id)}"><div class="cmd-row-main"><div class="cmd-row-t">${esc(e.title)}</div><div class="cmd-row-s">${esc(e.cat)} · ${esc((e.def || '').slice(0, 74))}</div></div><span class="chip">Term</span></button>`);
          if (++gHits >= 8) break;
        }
      }
      let hits = 0;
      for (const item of DATA.qbank) {
        const hay = `${item.code || ''} ${item.stem} ${item.pearl || ''} ${item.tag || ''}`.toLowerCase();
        if (hay.includes(q)) {
          out.push(`<button type="button" class="cmd-row" data-cmd-q="${item.id}"><div class="cmd-row-main"><div class="cmd-row-t">Q${item.id} (${esc(item.code)}) · ${esc(item.stem.slice(0, 70))}</div><div class="cmd-row-s">Ch ${item.ch}</div></div><span class="chip accent">SBA</span></button>`);
          if (++hits >= 16) break;
        }
      }
      DATA.crqs.forEach(c => {
        const hay = `${c.id} ${c.title} ${c.stem}`.toLowerCase();
        if (hay.includes(q)) {
          out.push(`<button type="button" class="cmd-row" data-cmd-crq="${esc(c.id)}"><div class="cmd-row-main"><div class="cmd-row-t">${esc(c.id)} · ${esc(c.title)}</div><div class="cmd-row-s">${esc(crqBadgeText(c))}</div></div><span class="chip past">CRQ</span></button>`);
        }
      });
    }
    $('cmdList').innerHTML = out.length ? out.slice(0, 32).join('') : `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13.2px">No results for "${esc(qStr)}"</div>`;
  }

  let glossModalCat = 'All';
  let glossModalQuery = '';
  let glossModalFocus = null;
  function openGlossaryModal(focusId) {
    glossModalFocus = focusId || null;
    if (focusId) { glossModalCat = 'All'; glossModalQuery = ''; }
    const cats = ['All', ...Array.from(new Set(GLOSS_LIST.map(e => e.cat))).sort()];
    openModal(`
      <div class="sheet-head"><h3>EBM &amp; Stats Glossary (${GLOSS_LIST.length})</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <input type="search" class="gl-modal-search" id="glModalSearch" placeholder="Search any stats or EBM term (e.g., Odds, Hazard, p-value, CI, NNT, Cox)..." value="${esc(glossModalQuery)}" autocomplete="off">
      <div class="gl-cat-bar" id="glCatBar">${cats.map(c => `<button type="button" class="gl-cat-btn${glossModalCat === c ? ' on' : ''}" data-gl-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="gl-list" id="glModalList"></div>
    `);
    renderGlossModalList();
    setTimeout(() => {
      if (focusId) {
        const target = document.querySelector(`[data-gl-card="${CSS.escape(focusId)}"]`);
        if (target) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else {
        const inp = $('glModalSearch');
        if (inp) inp.focus();
      }
    }, 40);
  }
  function renderGlossModalList() {
    const listEl = $('glModalList');
    if (!listEl) return;
    const q = (glossModalQuery || '').trim().toLowerCase();
    const items = GLOSS_LIST.filter(e => {
      if (glossModalCat !== 'All' && e.cat !== glossModalCat) return false;
      if (!q) return true;
      const hay = `${e.title} ${e.cat} ${(e.terms || []).join(' ')} ${(e.exact || []).join(' ')} ${e.def} ${e.ex || ''}`.toLowerCase();
      return hay.includes(q);
    });
    if (!items.length) {
      listEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">No matching terms for "${esc(glossModalQuery)}"</div>`;
      return;
    }
    listEl.innerHTML = items.map(e => {
      const seeChips = (e.see || []).map(sid => GLOSS_BY_ID[sid]).filter(Boolean)
        .map(se => `<button type="button" class="gp-chip" data-gl-jump="${esc(se.id)}">→ ${esc(se.title.split(' (')[0])}</button>`).join('');
      return `<div class="gl-item${glossModalFocus === e.id ? ' hl' : ''}" data-gl-card="${esc(e.id)}">
        <div class="gl-item-top"><span class="gl-item-t">${esc(e.title)}</span><span class="gp-cat">${esc(e.cat)}</span></div>
        <div class="gl-item-d">${esc(e.def)}</div>
        ${e.ex ? `<div class="gl-item-e"><b>Ex:</b> ${esc(e.ex)}</div>` : ''}
        ${seeChips ? `<div class="gp-see" style="margin-top:6px"><span class="gp-see-lbl">Related:</span>${seeChips}</div>` : ''}
      </div>`;
    }).join('');
  }

  let glossAnchor = null;
  let glossPinned = false;
  let glossHistory = [];
  let glossHideTimer = null;
  function positionGlossPop(el) {
    const pop = $('glossPop');
    if (!el || !pop) return;
    const r = el.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    let left = r.left + r.width / 2 - pr.width / 2;
    left = Math.max(12, Math.min(window.innerWidth - pr.width - 12, left));
    let top = r.top - pr.height - 8;
    if (top < 12) top = r.bottom + 8;
    if (top + pr.height > window.innerHeight - 12) top = Math.max(12, window.innerHeight - pr.height - 12);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }
  function renderGlossPop(gid) {
    const entry = GLOSS_BY_ID[gid];
    if (!entry) return false;
    const pop = $('glossPop');
    const seeBtns = (entry.see || []).map(sid => GLOSS_BY_ID[sid]).filter(Boolean)
      .map(se => `<button type="button" class="gp-chip" data-gp-see="${esc(se.id)}">${esc(se.title.split(' (')[0])}</button>`).join('');
    pop.innerHTML = `
      <div class="gp-top">
        <div class="gp-head">
          <div class="gp-cat-row">
            <span class="gp-cat">${esc(entry.cat)}</span>
            ${glossHistory.length ? `<button type="button" class="gp-back" id="gpBackBtn">← Back</button>` : ''}
          </div>
          <div class="gp-title">${esc(entry.title)}</div>
        </div>
        <button type="button" class="gp-x" id="gpCloseBtn" aria-label="Close definition">✕</button>
      </div>
      <div class="gp-def">${esc(entry.def)}</div>
      ${entry.ex ? `<div class="gp-ex"><b>Ex:</b>${esc(entry.ex)}</div>` : ''}
      ${seeBtns ? `<div class="gp-see"><span class="gp-see-lbl">Related:</span>${seeBtns}</div>` : ''}
    `;
    pop.dataset.curGid = gid;
    return true;
  }
  function showGloss(el, pin) {
    clearTimeout(glossHideTimer);
    const gid = el.dataset.gid;
    if (!gid || !GLOSS_BY_ID[gid]) return;
    if (glossAnchor && glossAnchor !== el) glossAnchor.classList.remove('active');
    glossHistory = [];
    glossAnchor = el;
    if (pin) glossPinned = true;
    el.classList.add('active');
    renderGlossPop(gid);
    const pop = $('glossPop');
    pop.classList.add('show');
    positionGlossPop(el);
  }
  function scheduleHideGloss() {
    if (glossPinned) return;
    clearTimeout(glossHideTimer);
    glossHideTimer = setTimeout(() => { if (!glossPinned) hideGloss(); }, 220);
  }
  function hideGloss() {
    clearTimeout(glossHideTimer);
    if (glossAnchor) glossAnchor.classList.remove('active');
    $('glossPop').classList.remove('show');
    glossAnchor = null;
    glossPinned = false;
    glossHistory = [];
  }

  function applyTheme(mode) {
    localStorage.setItem('mdcu_ebm_v2_theme', mode);
    const dark = (mode === 'dark') || (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.setAttribute('data-mode', 'dark');
    else document.documentElement.removeAttribute('data-mode');
  }

  /* ============================================================
     EVENT DELEGATION
     ============================================================ */
  document.addEventListener('click', e => {
    const t = e.target;

    const gpClose = t.closest('#gpCloseBtn');
    if (gpClose) { hideGloss(); return; }
    const gpSee = t.closest('[data-gp-see]');
    if (gpSee) {
      const pop = $('glossPop');
      if (pop && pop.dataset.curGid) glossHistory.push(pop.dataset.curGid);
      glossPinned = true;
      renderGlossPop(gpSee.dataset.gpSee);
      if (glossAnchor) positionGlossPop(glossAnchor);
      return;
    }
    if (t.closest('#gpBackBtn') && glossHistory.length) {
      const prev = glossHistory.pop();
      renderGlossPop(prev);
      if (glossAnchor) positionGlossPop(glossAnchor);
      return;
    }

    const gl = t.closest('.gl');
    if (gl) {
      if (glossAnchor === gl && glossPinned) hideGloss();
      else showGloss(gl, true);
      return;
    }
    else if (!t.closest('.gloss-pop')) hideGloss();

    if (t.closest('#glossBtn')) { openGlossaryModal(null); return; }
    const glCat = t.closest('[data-gl-cat]');
    if (glCat) {
      glossModalCat = glCat.dataset.glCat;
      glossModalFocus = null;
      document.querySelectorAll('#glCatBar .gl-cat-btn').forEach(b => b.classList.toggle('on', b.dataset.glCat === glossModalCat));
      renderGlossModalList();
      return;
    }
    const glJump = t.closest('[data-gl-jump]');
    if (glJump) { openGlossaryModal(glJump.dataset.glJump); return; }

    const fig = t.closest('[data-lb]');
    if (fig) {
      $('lbImg').src = fig.dataset.lb;
      $('lbCap').textContent = fig.dataset.cap || '';
      $('lightbox').classList.add('open');
      $('lightbox').setAttribute('aria-hidden', 'false');
      return;
    }
    if (t.id === 'lbClose' || t.id === 'lightbox') {
      if (document.activeElement && $('lightbox').contains(document.activeElement)) document.activeElement.blur();
      $('lightbox').classList.remove('open');
      $('lightbox').setAttribute('aria-hidden', 'true');
      return;
    }

    const navBtn = t.closest('[data-nav]');
    if (navBtn) { switchTab(navBtn.dataset.nav); return; }
    if (t.closest('#brandBtn')) { switchTab('home'); return; }

    if (t.closest('#cmdBtn')) { openCmd(); return; }
    if (t.closest('#cmdClose') || t === $('cmdScrim')) { closeCmd(); return; }
    if (t.closest('#quickModeBtn')) {
      const isDark = document.documentElement.getAttribute('data-mode') === 'dark';
      applyTheme(isDark ? 'light' : 'dark');
      toast(isDark ? 'Light mode' : 'Dark mode');
      return;
    }
    if (t.closest('#settingsBtn')) { openSettings(); return; }
    if (t.closest('[data-close-modal]') || t === $('modalScrim')) { closeModal(); return; }
    if (t.closest('#drawerCloseBtn') || t === $('drawerScrim')) { closeDrawer(); return; }
    if (t.closest('#drawerFullBtn') && drawerChId !== null) {
      const id=drawerChId;
      closeDrawer();
      openChapter(id);
      return;
    }

    // Settings
    const thBtn = t.closest('[data-set-theme]');
    if (thBtn) { applyTheme(thBtn.dataset.setTheme); openSettings(); return; }
    const palBtn = t.closest('[data-set-pal]');
    if (palBtn) {
      document.documentElement.setAttribute('data-palette', palBtn.dataset.setPal);
      localStorage.setItem('mdcu_ebm_v2_palette', palBtn.dataset.setPal);
      openSettings();
      return;
    }
    const tsBtn = t.closest('[data-set-ts]');
    if (tsBtn) {
      document.documentElement.setAttribute('data-tsize', tsBtn.dataset.setTs);
      localStorage.setItem('mdcu_ebm_v2_tsize', tsBtn.dataset.setTs);
      openSettings();
      return;
    }
    const fnBtn = t.closest('[data-set-font]');
    if (fnBtn) {
      document.documentElement.setAttribute('data-font', fnBtn.dataset.setFont);
      localStorage.setItem('mdcu_ebm_v2_font', fnBtn.dataset.setFont);
      openSettings();
      return;
    }
    const fcdBtn = t.closest('[data-set-fcd]');
    if (fcdBtn) {
      ST.floatCdMode = fcdBtn.dataset.setFcd;
      saveState();
      updateCountdowns();
      openSettings();
      return;
    }
    if (t.closest('#floatCdClose')) {
      ST.floatCdMode = 'off';
      saveState();
      updateCountdowns();
      toast('Countdown hidden · Restore in Settings');
      return;
    }
    if (t.closest('#floatCdToggle')) {
      ST.floatCdMode = (ST.floatCdMode === 'mini') ? 'full' : 'mini';
      saveState();
      updateCountdowns();
      return;
    }
    if (t.closest('#railCollapseBtn') || t.closest('#railExpandBtn')) {
      ST.railCollapsed = !ST.railCollapsed;
      saveState();
      const lay = $('lessonsLayout');
      const rFull = $('railFull');
      const rExp = $('railExpandBtn');
      if (lay) {
        pinReadingLine();
        lay.classList.toggle('rail-collapsed', ST.railCollapsed);
        if (rFull) rFull.setAttribute('aria-hidden', String(ST.railCollapsed));
        if (rExp) rExp.setAttribute('aria-hidden', String(!ST.railCollapsed));
      } else {
        render(false);
      }
      return;
    }
    if (t.closest('#undoResetBtn') && undoBackup) {
      clearTimeout(undoTimer);
      ST = undoBackup;
      undoBackup = null;
      saveState();
      closeModal();
      render(true);
      toast('Progress restored');
      return;
    }

    // Lessons
    if (t.closest('#fastToggleBtn') || t.closest('#mobFastToggleBtn')) {
      bookmark(); ST.fastOnly = !ST.fastOnly;
      saveState();
      render(false);
      resume(); if (t.closest('#mobFastToggleBtn')) openMobileToc();
      return;
    }
    if (t.closest('#mobTocBtn')) { openMobileToc(); return; }
    const pickCh = t.closest('[data-pick-ch]');
    if (pickCh) {
      if(ST.tab==="lessons"&&ST.ch===Number(pickCh.dataset.pickCh)){closeModal();return}
      closeModal();
      openChapter(pickCh.dataset.pickCh);
      return;
    }
    const readBtn = t.closest('[data-toggle-read]');
    if (readBtn) {
      const id = Number(readBtn.dataset.toggleRead);
      ST.readChs[id] = !ST.readChs[id];
      saveState();
      const done=ST.readChs[id];
      document.querySelectorAll('[data-toggle-read="'+id+'"]').forEach(btn=>{
        btn.classList.toggle('ok',done);
        btn.setAttribute('aria-pressed',String(done));
        btn.textContent=done?'✓ Completed':'Mark as read';
      });
      const count=DATA.lessons.filter(l=>ST.readChs[l.id]).length;
      const summary=count+'/'+DATA.lessons.length, percent=Math.round(100*count/DATA.lessons.length)+'%';
      document.querySelectorAll('.rail-mini-prog,#mobTocBtn .chip').forEach(el=>el.textContent=summary);
      document.querySelectorAll('.rail-prog').forEach(el=>el.textContent=summary+' ('+percent+')');
      document.querySelectorAll('#chRail .prog-fill').forEach(el=>el.style.width=percent);
      document.querySelectorAll('.rail-item[data-pick-ch="'+id+'"]').forEach(el=>{
        el.classList.toggle('done',done);
        el.querySelector('.ri-num').textContent=done?'✓':String(id);
      });
      toast(ST.readChs[id] ? `Chapter ${id} marked complete` : `Chapter ${id} unmarked`);
      return;
    }
    const goSbaCh = t.closest('[data-go-sba-ch]');
    if (goSbaCh) {
      bookmark();
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbMode = 'study';
      ST.qbCh = String(goSbaCh.dataset.goSbaCh);
      saveState();
      render(true);
      return;
    }
    if (t.closest('[data-go-sba-past]')) {
      bookmark();
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbMode = 'study';
      ST.qbSource = 'past';
      saveState();
      render(true);
      return;
    }
    const grpFlt = t.closest('[data-grp-flt]');
    if (grpFlt) { ST.grpFilter = grpFlt.dataset.grpFlt; saveState(); render(false); return; }
    const qaDay = t.closest('[data-qa-day]');
    if (qaDay) { ST.qaDayFilter = qaDay.dataset.qaDay; saveState(); render(false); return; }

    // QBank controls
    const catBtn = t.closest('[data-qb-cat]');
    if (catBtn) {
      ST.qbCat = catBtn.dataset.qbCat;
      if (ST.qbMode === 'progress' || ST.qbMode === 'mock') ST.qbMode = 'study';
      ST.qbCh = 'all';
      ST.qbIdx = 0;
      shuffledOrder = null;
      saveState();
      render(false);
      return;
    }
    const modeBtn = t.closest('[data-qb-mode]');
    if (modeBtn) {
      clearTimeout(autoNextTimer);
      ST.qbMode = modeBtn.dataset.qbMode;
      ST.qbIdx = 0;
      if (ST.qbMode !== 'mock') clearInterval(mockTick);
      saveState();
      render(false);
      return;
    }
    const srcBtn = t.closest('[data-qb-src]');
    if (srcBtn) { ST.qbSource = srcBtn.dataset.qbSrc; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); return; }
    const yldBtn = t.closest('[data-qb-yld]');
    if (yldBtn) { ST.qbYield = yldBtn.dataset.qbYld; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); return; }
    const tglBtn = t.closest('[data-qb-tgl]');
    if (tglBtn) {
      const k = tglBtn.dataset.qbTgl;
      ST[k] = !ST[k];
      if (k === 'qbShuffle' || k === 'qbUnans' || k === 'qbWrongOnly') { ST.qbIdx = 0; shuffledOrder = null; }
      saveState();
      render(false);
      return;
    }
    if (t.closest('#qbSearchClr')) { ST.qbSearch = ''; ST.qbIdx = 0; saveState(); render(false); return; }
    if (t.closest('#mobFltBtn')) { ST.mobFltOpen = !ST.mobFltOpen; saveState(); render(false); return; }
    if (t.closest('#resetFltBtn')) { resetFiltersOnly(); toast('Filters cleared'); return; }
    if (t.closest('#emptyResetBtn')) {
      if (ST.qbMode !== 'study') ST.qbMode = 'study';
      resetFiltersOnly();
      return;
    }
    if (t.closest('#redoSetBtn')) {
      if (!currentPool.length) return;
      currentPool.forEach(item => { delete ST.ans[item.id]; delete ST.elim[item.id]; delete ST.struck[item.id]; delete ST.hints[item.id]; delete openOpts[item.id]; });
      ST.qbIdx = 0;
      saveState();
      render(false);
      toast(`Reset ${currentPool.length} questions in this set`);
      return;
    }

    // Heatmap tile click
    const hmModeBtn = t.closest('[data-hm-mode]');
    if (hmModeBtn) { ST.hmMode = hmModeBtn.dataset.hmMode; saveState(); render(false); return; }
    const hmCh = t.closest('[data-hm-ch]');
    if (hmCh) {
      resetFiltersOnly();
      ST.qbMode = 'study';
      ST.qbCh = String(hmCh.dataset.hmCh);
      saveState();
      render(true);
      return;
    }

    // Mock
    const startMockBtn = t.closest('[data-start-mock]');
    if (startMockBtn) { startMock(startMockBtn.dataset.startMock); return; }
    if (t.closest('#mockPauseBtn') && ST.mock && !ST.mock.done) {
      if (ST.mock.paused) {
        ST.mock.paused = false;
        ST.mock.endAt = Date.now() + ST.mock.pausedLeft;
        startMockTimer();
      } else {
        ST.mock.paused = true;
        ST.mock.pausedLeft = Math.max(0, ST.mock.endAt - Date.now());
        clearInterval(mockTick);
      }
      saveState();
      render(false);
      return;
    }
    if (t.closest('#mockSubmitBtn')) { finishMock(); return; }
    if (t.closest('#mockResetBtn')) { ST.mock = null; saveState(); render(false); return; }

    // Strike-through × option
    const strikeBtn = t.closest('[data-strike]');
    if (strikeBtn) {
      const k = strikeBtn.dataset.strike;
      const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
      const q = currentPool[isMock ? ST.mock.idx : ST.qbIdx];
      if (!q) return;
      ST.struck[q.id] = ST.struck[q.id] || {};
      ST.struck[q.id][k] = !ST.struck[q.id][k];
      saveState();
      const row = strikeBtn.closest('.orow');
      if (row) row.classList.toggle('struck', ST.struck[q.id][k]);
      return;
    }

    // Question actions
    const ansBtn = t.closest('[data-ans]');
    if (ansBtn) { answerChoice(ansBtn.dataset.ans); return; }
    if (t.closest('#toggleAllOexpBtn')) {
      const q = currentPool[ST.qbIdx];
      if (!q) return;
      const optKeys = OPT_KEYS.filter(k => q.options && q.options[k] !== undefined);
      const curSet = openOpts[q.id] || new Set(optKeys);
      const allOpen = optKeys.every(k => curSet.has(k));
      openOpts[q.id] = allOpen ? new Set() : new Set(optKeys);
      optKeys.forEach(k => {
        const row = document.querySelector(`[data-orow="${k}"]`);
        if (row) row.classList.toggle('open', !allOpen);
      });
      $('toggleAllOexpBtn').textContent = allOpen ? 'Expand choices' : 'Collapse choices';
      return;
    }
    if (t.closest('#toggleHintBtn') || t.closest('#ftrHintBtn')) {
      const q = currentPool[ST.qbIdx];
      if (q) { ST.hints[q.id] = !ST.hints[q.id]; saveState(); render(false); }
      return;
    }
    if (t.closest('#retryOneBtn') || t.closest('#ftrRetryBtn')) {
      const q = currentPool[ST.qbIdx];
      if (q) { delete ST.ans[q.id]; delete ST.elim[q.id]; delete ST.struck[q.id]; delete ST.hints[q.id]; delete openOpts[q.id]; ST.qbShowAns = false; saveState(); render(false); }
      return;
    }
    if (t.closest('#saveQBtn')) {
      const q = currentPool[ST.qbIdx];
      if (q) { ST.saved[q.id] = !ST.saved[q.id]; saveState(); render(false); toast(ST.saved[q.id] ? 'Saved' : 'Removed from Saved'); }
      return;
    }
    if (t.closest('#copyQBtn')) {
      const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
      const q = currentPool[isMock ? ST.mock.idx : ST.qbIdx];
      if (q) {
        const txt = `Q${q.id} (${q.code || ''}): ${q.stem}\n` + OPT_KEYS.filter(k => q.options[k] !== undefined).map(k => `${k}. ${q.options[k]}`).join('\n');
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Copied question')).catch(() => toast('Copy failed'));
        else toast('Copied question');
      }
      return;
    }
    if (t.closest('#prevQBtn') || t.closest('#ftrPrevBtn')) { moveQ(-1); return; }
    if (t.closest('#nextQBtn') || t.closest('#ftrNextBtn')) { moveQ(1); return; }
    if (t.closest('#ftrGridBtn')) { openGridModal(); return; }
    const jumpBtn = t.closest('[data-jump-idx]');
    if (jumpBtn) {
      const i = Number(jumpBtn.dataset.jumpIdx);
      if (ST.qbMode === 'mock' && ST.mock && !ST.mock.done) ST.mock.idx = i;
      else ST.qbIdx = i;
      saveState();
      closeModal();
      render(false);
      const vr = $('viewRoot');
      if (vr) vr.scrollTop = 0;
      return;
    }

    // Quick recap drawer
    const drwBtn = t.closest('[data-open-drw]');
    if (drwBtn) { openDrawer(Number(drwBtn.dataset.openDrw)); return; }

    // CRQ (smooth CSS accordion!)
    const crqSc = t.closest('[data-crq-scope]');
    if (crqSc) { ST.crqScope = crqSc.dataset.crqScope; saveState(); render(false); return; }
    const pickCrq = t.closest('[data-pick-crq]');
    if (pickCrq) { ST.crqId = pickCrq.dataset.pickCrq; saveState(); render(false); return; }
    const checkBtn=t.closest('[data-check-draft]');
    if(checkBtn){
      const box=checkBtn.parentElement, field=box.querySelector('textarea'), out=checkBtn.nextElementSibling;
      const q=DATA.crqs.find(c=>c.id===ST.crqId);
      const sub=q.subs.find(x=>q.id+':'+x.label===field.dataset.crqDraft);
      out.innerHTML=checkDraft(sub,field.value);
      out.hidden=false;
      return;
    }
    const subBtn = t.closest('[data-toggle-sub]');
    if (subBtn) {
      const k = subBtn.dataset.toggleSub;
      ST.crqOpen[k] = !ST.crqOpen[k];
      saveState();
      const card = document.querySelector(`[data-sub-card="${CSS.escape(k)}"]`);
      if (card) {
        card.classList.toggle('open', ST.crqOpen[k]);
        subBtn.textContent = ST.crqOpen[k] ? 'Hide answer' : 'Show answer';
        subBtn.classList.toggle('pri', !ST.crqOpen[k]);
        const cur = DATA.crqs.find(c => c.id === ST.crqId);
        const allBtn = $('crqToggleAllBtn');
        if (cur && allBtn) {
          const allOpen = (cur.subs || []).every(s => ST.crqOpen[`${cur.id}:${s.label}`]);
          allBtn.dataset.allOpen = allOpen ? '1' : '0';
          allBtn.textContent = allOpen ? 'Hide all' : 'Show all';
        }
      } else {
        render(false);
      }
      return;
    }
    if (t.closest('#crqToggleAllBtn')) {
      const cur = DATA.crqs.find(c => c.id === ST.crqId);
      const isAllOpen = t.closest('#crqToggleAllBtn').dataset.allOpen === '1';
      if (cur && cur.subs) cur.subs.forEach(s => { ST.crqOpen[`${cur.id}:${s.label}`] = !isAllOpen; });
      saveState();
      render(false);
      return;
    }

    // Copy helper
    const cpBtn = t.closest('[data-copy]');
    if (cpBtn) {
      const txt = cpBtn.dataset.copy || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Copied')).catch(() => toast('Copy failed'));
      else toast('Copied');
      return;
    }

    // Command palette jumps
    const cCh = t.closest('[data-cmd-ch]');
    if (cCh) { closeCmd(); openChapter(cCh.dataset.cmdCh); return; }
    const cQ = t.closest('[data-cmd-q]');
    if (cQ) {
      closeCmd();
      const targetId = Number(cQ.dataset.cmdQ);
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbMode = 'study';
      ST.qbIdx = Math.max(0, targetId - 1);
      saveState();
      render(true);
      return;
    }
    const cGl = t.closest('[data-cmd-gl]');
    if (cGl) { closeCmd(); openGlossaryModal(cGl.dataset.cmdGl); return; }
    const cCrq = t.closest('[data-cmd-crq]');
    if (cCrq) { closeCmd(); ST.tab = 'crq'; ST.crqScope = 'all'; ST.crqId = cCrq.dataset.cmdCrq; saveState(); render(true); return; }
  });

  // Hold-to-reset pointer events
  document.addEventListener('pointerdown', e => {
    const hb = e.target.closest('#resetHoldBtn');
    if (!hb) return;
    hb.classList.add('holding');
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      hb.classList.remove('holding');
      undoBackup = JSON.parse(JSON.stringify(ST));
      ST = defaultState();
      saveState();
      const box = $('resetHoldBox');
      if (box) box.classList.add('undoing');
      render(false);
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { undoBackup = null; if ($('resetHoldBox')) $('resetHoldBox').classList.remove('undoing'); }, 6000);
    }, 1400);
  });
  const cancelHold = () => {
    clearTimeout(holdTimer);
    const hb = $('resetHoldBtn');
    if (hb) hb.classList.remove('holding');
  };
  document.addEventListener('pointerup', cancelHold);
  document.addEventListener('pointerleave', cancelHold);
  document.addEventListener('pointercancel', cancelHold);

  document.addEventListener('change', e => {
    if (e.target.id === 'qbChSel') { ST.qbCh = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
    if (e.target.id === 'qbYrFromSel') { ST.qbYrFrom = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
    if (e.target.id === 'qbYrToSel') { ST.qbYrTo = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
  });

  let searchDeb = null;
  document.addEventListener('input', e => {
    if(e.target.matches('[data-self-mark]')){
      const b=e.target.closest('.sub-rubric'), n=b.querySelectorAll('input:checked').length, m=b.querySelectorAll('input').length;
      b.querySelector('[data-verdict]').textContent='Self-check · '+(n===m?'Correct':n?'Partially correct':'Incorrect')+' · '+n+' / '+m+' criteria';
      return;
    }
    if (e.target.matches('textarea[data-crq-draft]')) {
      e.target.parentElement.querySelector('[role=status]').hidden=true;
      const k = e.target.dataset.crqDraft;
      if (e.target.value) ST.crqDrafts[k] = e.target.value;
      else delete ST.crqDrafts[k];
      e.target.nextElementSibling.textContent = saveState() ?
        (e.target.value ? 'Saved in this browser' : 'Draft cleared') : 'Not saved · Browser storage unavailable';
      return;
    }
    if (e.target.id === 'cmdInput') renderCmd(e.target.value);
    if (e.target.id === 'glModalSearch') {
      glossModalQuery = e.target.value;
      glossModalFocus = null;
      renderGlossModalList();
    }
    if (e.target.id === 'qbSearchInput') {
      ST.qbSearch = e.target.value;
      ST.qbIdx = 0;
      shuffledOrder = null;
      saveState();
      clearTimeout(searchDeb);
      searchDeb = setTimeout(() => render(false), 110);
    }
    if (e.target.id === 'qNoteInput') {
      const q = currentPool[ST.qbIdx];
      if (q) { ST.notes[q.id] = e.target.value; saveState(); }
    }
  });

  document.addEventListener('mouseover', e => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const gl = e.target.closest('.gl');
    if (gl) {
      clearTimeout(glossHideTimer);
      if (!glossPinned || glossAnchor !== gl) {
        if (glossPinned && glossAnchor !== gl) glossPinned = false;
        showGloss(gl, false);
      }
      return;
    }
    if (e.target.closest('.gloss-pop')) clearTimeout(glossHideTimer);
  });
  document.addEventListener('mouseout', e => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    if (e.target.closest('.gl') || e.target.closest('.gloss-pop')) {
      const to = e.relatedTarget;
      if (to && (to.closest('.gl') || to.closest('.gloss-pop'))) return;
      scheduleHideGloss();
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); return; }
    if (e.key === 'Escape') {
      if ($('lightbox').classList.contains('open')) {
        if (document.activeElement && $('lightbox').contains(document.activeElement)) document.activeElement.blur();
        $('lightbox').classList.remove('open');
        $('lightbox').setAttribute('aria-hidden', 'true');
        return;
      }
      if ($('cmdScrim').classList.contains('open')) { closeCmd(); return; }
      if ($('drawerScrim').classList.contains('open')) { closeDrawer(); return; }
      if ($('modalScrim').classList.contains('open')) { closeModal(); return; }
      hideGloss();
      return;
    }
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === '[' && ST.tab === 'lessons' && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      ST.railCollapsed = !ST.railCollapsed;
      saveState();
      const lay = $('lessonsLayout');
      const rFull = $('railFull');
      const rExp = $('railExpandBtn');
      if (lay) {
        pinReadingLine();
        lay.classList.toggle('rail-collapsed', ST.railCollapsed);
        if (rFull) rFull.setAttribute('aria-hidden', String(ST.railCollapsed));
        if (rExp) rExp.setAttribute('aria-hidden', String(!ST.railCollapsed));
      }
      e.preventDefault();
      return;
    }
    if (ST.tab === 'sba' && ST.qbMode !== 'progress' && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      const k = e.key.toUpperCase();
      if (OPT_KEYS.includes(k) && k.length === 1) { answerChoice(k); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { moveQ(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { moveQ(-1); e.preventDefault(); }
      else if (k === 'H' && ST.qbMode !== 'mock') {
        const q = currentPool[ST.qbIdx];
        if (q && q.hint) { ST.hints[q.id] = !ST.hints[q.id]; saveState(); render(false); }
      } else if (k === 'S' && ST.qbMode !== 'mock') {
        const q = currentPool[ST.qbIdx];
        if (q) { ST.saved[q.id] = !ST.saved[q.id]; saveState(); render(false); toast(ST.saved[q.id] ? 'Saved' : 'Removed from Saved'); }
      }
    }
  });

  window.addEventListener('resize', syncNavIndicator, { passive: true });
  render(true);
  startCountdownLoop();
  syncNow(false);
})();
