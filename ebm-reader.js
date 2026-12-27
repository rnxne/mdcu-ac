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
      qbView: 'hub',        // hub | active
      qbSummaryOpen: false,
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
      crqView: 'hub',       // hub | active
      crqScope: 'all',      // all | past | pred | fw
      crqId: 'CRQ1',
      crqDrafts: {}, crqOpen: {},
      // Rapid Review
      rrCat: 'all',
      rrCover: false,
      rrHyOnly: false,
      rrUnchecked: false,
      rrSearch: '',
      rrFmClosed: false,
      rrChecked: {},
      // Text highlights
      highlights: {},       // scope -> [{ id, scope, label, color, text, prefix, suffix, occ, at }]
      hlPen: false,         // quick highlighter pen (auto-highlight on desktop select)
      hlColor: 'yellow',    // yellow | green | blue | pink
      hlVisible: true,
      revealed: {}          // qid -> true when user clicked "Don't know · Reveal"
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
  if (ST.qbRetry) ST.qbShowAns = false;
  if (!(ST.mock && !ST.mock.done && ST.qbMode==='mock' && ST.tab==='sba')) ST.tab='home';
  let mockTick = null;
  let shuffledOrder = null;
  let unansSession = null;
  let currentPool = [];
  let drawerChId = null;
  let openOpts = {};      // qid -> Set of manually toggled choice keys when solved
  let lastTriedKey = null;
  let retrying = {};      // qid -> true while still guessing in Retry mode (first wrong pick already saved in ST.ans)
  let autoNextTimer = null;
  let setSummaryOpen = !!ST.qbSummaryOpen;
  let rrRevealed = new Set();
  const RR_DATA = DATA.rapid_review || { formulas_cutoffs: [], sections: [] };
  const RR_ALL = (RR_DATA.sections || []).flatMap(s => (s.items || []).map(it => Object.assign({ secId: s.id, secTitle: s.title }, it)));
  let printedReceiptSig = '';
  let setSummaryPrintTimer = null;
  const RC_CLIP = 'polygon(0 0,100% 0,100% calc(100% - 7px),96% 100%,92% calc(100% - 7px),88% 100%,84% calc(100% - 7px),80% 100%,76% calc(100% - 7px),72% 100%,68% calc(100% - 7px),64% 100%,60% calc(100% - 7px),56% 100%,52% calc(100% - 7px),48% 100%,44% calc(100% - 7px),40% 100%,36% calc(100% - 7px),32% 100%,28% calc(100% - 7px),24% 100%,20% calc(100% - 7px),16% 100%,12% calc(100% - 7px),8% 100%,4% calc(100% - 7px),0 calc(100% - 7px))';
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

  function copyText(txt, okMsg = 'Copied') {
    const done = () => toast(okMsg);
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        toast(ok ? okMsg : 'Copy failed');
      } catch {
        toast('Copy failed');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function plainText(html) {
    if (!html) return '';
    const d = document.createElement('div');
    d.innerHTML = String(html);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function buildRapidCopyText(it) {
    if (!it) return '';
    const hdr = [
      'Rapid Review',
      it.ch !== undefined && it.ch !== null ? `Ch ${it.ch}` : '',
      it.secTitle || ''
    ].filter(Boolean).join(' · ');
    const lines = [`[${hdr}]`];
    const clue = plainText(it.clue || '');
    if (clue) lines.push(`ประเด็น: ${clue}`);
    if (it.ans) lines.push(`คำตอบ: ${it.ans}`);
    if (it.why) lines.push(`ขยายความ: ${it.why}`);
    return lines.join('\n');
  }

  function buildAiMcqPrompt(q, userChoice) {
    if (!q) return '';
    const lines = [
      `[${[ `Q${q.id}`, q.code ? `รหัส ${q.code}` : '', q.ch ? `Ch ${q.ch}` : '', q.year || '' ].filter(Boolean).join(' · ')}]`,
      `โจทย์: ${q.stem || ''}`,
      '',
      'ตัวเลือก:',
      ...OPT_KEYS.filter(k => q.options && q.options[k] !== undefined).map(k => `${k}. ${q.options[k]}`)
    ];
    if (q.imgs && q.imgs.length) {
      lines.push('', '(หมายเหตุ: ข้อนี้มีรูปประกอบในเว็บ/ไฟล์ข้อสอบต้นฉบับ)');
    }
    if (userChoice && userChoice !== '?') {
      lines.push('', `คำตอบที่ผมเลือก: ${userChoice}${q.options?.[userChoice] ? `. ${q.options[userChoice]}` : ''}`);
    }
    lines.push('', `เฉลย: ${q.answer}${q.options?.[q.answer] ? `. ${q.options[q.answer]}` : ''}`);
    const expParts = [];
    if (q.why_basis) expParts.push(`- หลักคิด: ${q.why_basis}`);
    if (q.why_solve) expParts.push(`- วิธีคิดทีละขั้น: ${q.why_solve}`);
    if (q.why_trap) expParts.push(`- กับดักข้อสอบ: ${q.why_trap}`);
    if (!expParts.length && q.why) expParts.push(q.why);
    if (expParts.length) {
      lines.push('', 'คำอธิบายในคลัง:', ...expParts);
    }
    if (q.pearl) lines.push('', `สรุปจำเข้าห้องสอบ: ${q.pearl}`);
    if (q.opt_why) {
      const optNotes = OPT_KEYS.filter(k => q.opt_why[k]).map(k => `- ${k}: ${q.opt_why[k]}`);
      if (optNotes.length) lines.push('', 'เหตุผลรายตัวเลือก:', ...optNotes);
    }
    return lines.join('\n');
  }

  function buildAiCrqPrompt(cur, subLabel) {
    if (!cur) return '';
    const subs = subLabel ? (cur.subs || []).filter(s => s.label === subLabel) : (cur.subs || []);
    const lines = [
      `[${[cur.id, cur.year_tag || '', cur.ch ? `Ch ${cur.ch}` : '', cur.points_total ? `${cur.points_total} pts` : ''].filter(Boolean).join(' · ')}] ${cur.title || ''}`
    ];
    if (cur.stem) lines.push('', `โจทย์หลัก: ${cur.stem}`);
    if (cur.imgs && cur.imgs.length) lines.push('', '(หมายเหตุ: ข้อนี้มีรูปประกอบ/paper ในเว็บ/ไฟล์ข้อสอบต้นฉบับ)');
    subs.forEach(s => {
      const key = `${cur.id}:${s.label}`;
      lines.push('', `--- ข้อย่อย ${s.label}${s.pts ? ` (${s.pts} pts)` : ''} ---`, `คำถาม: ${s.q || ''}`);
      const draft = ST.crqDrafts?.[key]?.trim();
      if (draft) lines.push(`ร่างคำตอบของผม: ${draft}`);
      if (s.guide) {
        if (s.guide.where) lines.push(`ควรมองตรงไหนใน paper: ${s.guide.where}`);
        if (s.guide.why) lines.push(`วิธีคิด: ${s.guide.why}`);
        if (s.guide.write) lines.push(`ตัวอย่างคำตอบสั้น: ${s.guide.write}`);
      }
      if (s.model) lines.push(`เฉลยละเอียด: ${s.model}`);
      if (s.golden_4line) lines.push(`คำตอบสรุป 4 บรรทัด: ${s.golden_4line}`);
      if (s.rubric && s.rubric.length) lines.push(`เกณฑ์ให้คะแนน:\n${s.rubric.map(r => `- ${r}`).join('\n')}`);
      if (s.trap) lines.push(`จุดที่มักโดนหักคะแนน: ${s.trap}`);
    });
    return lines.join('\n');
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

  function formatNowParts(d = new Date()) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const time = `${hh}:${mm}`;
    const longDate = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
    const shortDate = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    const year = d.getFullYear();
    return {
      time,
      fullTitle: `${longDate} · ${time}`,
      longHTML: `<span class="clk-dl">${longDate}</span><span class="clk-ds">${shortDate} ${year}</span> · <span class="clk-t">${time}</span>`,
      compactHTML: `<span class="clk-ds">${shortDate}</span><span class="clk-y"> ${year}</span> · <span class="clk-t">${time}</span>`,
    };
  }

  function updateClocks() {
    const now = formatNowParts();
    document.querySelectorAll('[data-clock-long]').forEach(el => {
      if (el.innerHTML !== now.longHTML) el.innerHTML = now.longHTML;
      el.title = now.fullTitle;
    });
    document.querySelectorAll('[data-clock-compact]').forEach(el => {
      if (el.innerHTML !== now.compactHTML) el.innerHTML = now.compactHTML;
      el.title = now.fullTitle;
    });
  }

  function updateCountdowns() {
    updateClocks();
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
    const showFtr = spMode() || (ST.tab === 'sba' && ST.qbView === 'active' && !setSummaryOpen && ST.qbMode !== 'progress' && !(ST.qbMode === 'mock' && (!ST.mock || ST.mock.done)));
    ftr.classList.toggle('hide', !showFtr);
    document.body.classList.toggle('has-quiz-ftr', showFtr);
    if ($('navLesCount')) $('navLesCount').textContent = DATA.lessons.length;
    if ($('navSbaCount')) $('navSbaCount').textContent = DATA.qbank.length;
    if ($('navCrqCount')) $('navCrqCount').textContent = DATA.crqs.length;
    if ($('navRapidCount')) $('navRapidCount').textContent = RR_ALL.length;
    syncNavIndicator();
  }

  let viewingStatsGuide = false;
  const positions=new Map();
  function pageKey(){if(spMode())return 'sprint:'+spState().id+':'+(spNow()?.key||ST.tab);return ST.tab==='home'?'home':ST.tab==='lessons'?'L'+ST.ch+(ST.ch===8 && viewingStatsGuide?'-guide':''):ST.tab==='crq'?(ST.crqView==='hub'?'Chub':'C'+ST.crqId+ST.crqScope):ST.tab==='rapid'?'RR'+ST.rrCat:(ST.qbView==='hub'&&!setSummaryOpen?'Qhub':'Q'+ST.qbMode+ST.qbIdx+ST.qbCat+(setSummaryOpen?'S':''))}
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
      const name=h?(number?number+' · ':'')+h.textContent.slice(number.length).trim():(viewingStatsGuide && ST.ch === 8 ? 'ฝึกเลือกสถิติ' : 'Chapter overview');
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

  const fmtDur = m => {
    m = Math.round(m);
    if (m <= 0) return 'Done';
    const h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? `~${h}h ${r}m` : `~${h}h`) : `~${r}m`;
  };
  function tabTimes(hyOnly = false) {
    const lesList = hyOnly ? DATA.lessons.filter(l => CORE_FAST_CHS.has(l.id)) : DATA.lessons;
    const lesRem = lesList.filter(l => !ST.readChs[l.id]).reduce((s, l) => s + (l.mins || 0), 0);
    const qbRem = DATA.qbank.filter(q => !ST.ans[q.id]).length * 1.5;
    const crqRem = DATA.crqs.flatMap(c => c.subs.map(s => c.id + ':' + s.label)).filter(k => !ST.crqDrafts[k]?.trim()).length * 4;
    const rrRem = RR_ALL.length * (10 / 60);
    const rrScopeList = ST.rrHyOnly ? RR_ALL.filter(x => x.hy) : RR_ALL;
    const rrScopeRem = rrScopeList.length * (10 / 60);
    return { lesRem, qbRem, crqRem, rrRem, rrScopeRem, totalRem: lesRem + qbRem + crqRem };
  }

  function renderHome(animate) {
    const {lessons,qbank,crqs}=DATA;
    const read=lessons.filter(l=>ST.readChs[l.id]).length;
    const answered=qbank.filter(q=>ST.ans[q.id]);
    const correct=answered.filter(q=>ST.ans[q.id]===q.answer).length;
    const parts=crqs.flatMap(c=>c.subs.map(s=>c.id+':'+s.label));
    const written=parts.filter(k=>ST.crqDrafts[k]?.trim()).length;
    const full=crqs.filter(c=>c.subs.length&&c.subs.every(s=>ST.crqDrafts[c.id+':'+s.label]?.trim())).length;
    const fmCnt=(RR_DATA.formulas_cutoffs||[]).reduce((s,b)=>s+(b.items||[]).length,0);
    const count=f=>qbank.filter(q=>ST[f][q.id]).length;
    const tt=tabTimes();
    const estTxt=m=>m>0?fmtDur(m)+' left':'Complete';
    const now=formatNowParts();
    const current=getLesson(ST.ch);
    const next=ST.readChs[current.id]?(lessons.find(l=>l.id>current.id&&!ST.readChs[l.id])||lessons.find(l=>!ST.readChs[l.id])||current):current;
    const row=(tab,title,n,total,detail)=>`<button class="sb-row" data-go="${tab}">
      <div class="sb-row-top"><span>${title}</span><span class="sb-count">${n}<small> / ${total}</small></span></div>
      <span class="sb-track"><i style="width:${total?100*n/total:0}%"></i></span>
      <small class="sb-detail">${detail}</small></button>`;
    const m=ST.mock;
    const mockCount=m?m.ids.filter(id=>m.done?m.ans[id]===qbank[id-1]?.answer:m.ans[id]).length:0;
    const label=next!==current?'Up next':read===lessons.length?'Review':!read&&!next.id&&!positions.has('L0')?'Start reading':'Continue reading';
    const totalLeft=tt.totalRem>0?` · ${fmtDur(tt.totalRem)} left`:' · All complete';
    $('viewRoot').innerHTML=`<section class="studyBrief${animate?' view-enter':''}">
      <div class="sb-hero">
        <img alt="The Oxbow, Thomas Cole, 1836" src="data:image/jpeg;base64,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">
        <div class="sb-scrim" aria-hidden="true"></div>
        <div class="sb-top"><div class="sb-dateline"><time data-clock-long title="${now.fullTitle}">${now.longHTML}</time><button type="button" class="sb-exam" data-exam-info aria-haspopup="dialog">สอบจริง · 50 SBA + 2 CRQ <span aria-hidden="true">ⓘ</span></button></div><span>EBM &nbsp;/&nbsp; 3000502</span></div>
        <h1>EVIDENCE-BASED <span>MEDICINE</span></h1>
        <div class="sb-credit"><i>The Oxbow</i> · Thomas Cole, 1836 · The Met</div>
      </div>
      <div class="sb-ledger">
        <button class="sb-next" data-continue>
          <span><small>${label} · Chapter ${next.id}${totalLeft}</small>${esc(next.title)}</span>
          <b aria-hidden="true">→</b>
        </button>
        <div class="sb-rows">
          ${row('lessons','Lessons',read,lessons.length,'Chapters read · '+estTxt(tt.lesRem))}
          ${row('sba','QBank',answered.length,qbank.length,(answered.length?Math.round(correct/answered.length*100)+'% accuracy · '+correct+' correct':'Questions answered')+' · '+estTxt(tt.qbRem))}
          ${row('crq','CRQ',written,parts.length,'Parts · '+full+'/'+crqs.length+' sets · '+estTxt(tt.crqRem))}
          <button class="sb-row" data-go="rapid">
            <div class="sb-row-top"><span>Rapid Review</span><span class="sb-count">${RR_ALL.length}<small> terms</small></span></div>
            <span class="sb-track"><i style="width:100%;opacity:.28"></i></span>
            <small class="sb-detail">${fmCnt} formulas · Quick scan ${fmtDur(tt.rrRem)}</small></button>
        </div>
        <footer class="sb-foot">
          <button data-mode-link="saved">Saved <b>${count('saved')}</b></button>
          <button data-mode-link="wrong">Previously missed <b>${count('wrongEver')}</b></button>
          <button data-mode-link="mock">${!m?'Mock exam':(m.done?'Last mock · ':'Resume mock · ')+mockCount+'/'+m.ids.length+(m.done?' correct':' answered')}</button>
          <button data-mode-link="progress">Chapter stats ↗</button>
        </footer>
      </div>
    </section>`;
    $('viewRoot').querySelector('[data-exam-info]').onclick = () => {
      openModal(`<div class="sheet-head"><h3>สอบปลายภาค EBM</h3><button type="button" class="xbtn" aria-label="ปิด" data-close-modal="1">✕</button></div>
        <div class="exam-brief">
          <p><strong>จันทร์ 28 ธ.ค. 2569 · 09:00–11:30 น.</strong><br>150 นาที · โถงแพทย์พัฒน์ · สอบบน iPad</p>
          <dl><dt>SBA · 50 คะแนน</dt><dd>ปรนัย 50 ข้อ ข้อละ 1 คะแนน เลือกคำตอบที่ดีที่สุดจาก 5 ตัวเลือก</dd>
          <dt>CRQ · 10 คะแนน</dt><dd>ข้อเขียน 2 ข้อใหญ่ รวมกัน 10 คะแนน</dd></dl>
          <p><strong>เกณฑ์ผ่าน</strong><br>คะแนน SBA กับ CRQ รวมกันเต็ม 60 ต้องถึงเกณฑ์ผ่านภาคสอบ (Academic MPL) และคะแนนรวมทั้งวิชาต้องถึง Course MPL ด้วย งานกลุ่มต้องได้อย่างน้อย 20/40 และพฤติกรรมใน Workshop อย่างน้อย 60% โดยไม่ปัดเศษ</p>
          <small>อ้างอิงจากสรุปรายวิชา 3000502 ซึ่งระบุประกาศวันที่ 3 ธ.ค. 2569</small>
        </div>`);
      $('modalSheet').querySelector('[data-close-modal]').focus();
    };
    $('viewRoot').querySelector('[data-continue]').onclick=()=>{ST.ch=next.id;switchTab('lessons')};
    $('viewRoot').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>switchTab(b.dataset.go));
    $('viewRoot').querySelectorAll('[data-mode-link]').forEach(b=>b.onclick=()=>{
      const mode=b.dataset.modeLink;
      if (ST.sprint?.on) ST.sprint.all = true;
      setSummaryOpen = false;
      ST.qbSummaryOpen = false;
      ST.qbView = 'active';
      ST.qbMode=mode;
      if(mode==='saved'||mode==='wrong')resetFiltersOnly();
      switchTab('sba');
    });
  }

  function openChapter(id, guide = false) {
    clearTimeout(autoNextTimer);
    bookmark();
    viewingStatsGuide = guide && Number(id) === 8;
    ST.ch=Number(id);
    ST.tab='lessons';
    saveState();
    render(false);
    resume();
  }

  function switchTab(tab) {
    clearTimeout(autoNextTimer);
    if (tab !== 'sba' && spMode()) bookmark();
    if (tab !== 'sba') { retrying = {}; clearTimeout(setSummaryPrintTimer); }
    if (ST.tab === tab) return;
    bookmark(); ST.tab = tab;
    saveState(); render(true); resume();
  }

  // The rendered key belongs to the outgoing DOM, even if a click already changed ST.
  const deskPositions = new Map();
  const deskParts = ['.qb-tracks','.qb-chapters','.qb-chrome','.q-body','.q-main-pane','.q-exp-pane','.sp-reading','.qb-side-col > .side-card:first-child','.ans-grid'];
  const deskScreen = matchMedia('(min-width:861px) and (min-height:540px)');
  function rememberDesk(){
    const desk = $('viewRoot').querySelector('[data-desk-key]');
    if (!desk || !deskScreen.matches) return;
    const y = deskParts.map(sel=>desk.querySelector(sel)?.scrollTop || 0);
    const opened = [...desk.querySelectorAll('details[open]')].map(el=>el.className);
    deskPositions.set(desk.dataset.deskKey,{y,opened});
    if(deskPositions.size > 500) deskPositions.delete(deskPositions.keys().next().value);
  }
  function restoreDesk(){
    const desk = $('viewRoot').querySelector('.qb-locked,.qb-overview');
    if (!desk) return;
    const id = pageKey() + (desk.querySelector('.q-idx')?.textContent || '');
    desk.dataset.deskKey = id;
    if(!deskScreen.matches) return;
    const saved = deskPositions.get(id);
    if(saved){
      desk.querySelectorAll('details').forEach(el=>{if(saved.opened.includes(el.className)) el.open = true});
      deskParts.forEach((sel,i)=>{const el=desk.querySelector(sel); if(el && saved.y[i]) el.scrollTop=saved.y[i]});
    }
    const current=desk.querySelector('.ans-grid .cur');
    if(current && !saved){
      const grid=current.parentElement;
      const delta=current.getBoundingClientRect().top-grid.getBoundingClientRect().top;
      if(delta+current.offsetHeight>grid.clientHeight) grid.scrollTop+=delta-grid.clientHeight/2;
    }
  }
  function render(animate) {
    if (location.hash === '#choose-a-test' && !(ST.tab === 'lessons' && ST.ch === 8 && viewingStatsGuide)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    paceBefore();
    rememberDesk();
    updateNavUI();
    hideGloss();
    hideHlPop();
    if (spMode()) spRefresh();
    if (ST.tab === 'home') renderHome(animate);
    else if (spMode()) spBody();
    else if (ST.tab === 'lessons') renderLessons(animate);
    else if (ST.tab === 'sba') renderSba(animate);
    else if (ST.tab === 'crq') renderCrq(animate);
    else if (ST.tab === 'rapid') renderRapid(animate);
    attachPBlur($('viewRoot'));
    syncNavIndicator();
    formatMath($('viewRoot'));
    applyHighlights();
    restoreDesk();
    paceAfter();
  }

  const MATH_RE = /(vᵢ|wᵢ|ρ_c|α_adj|n_adj|C_new|C_old|E_new|E_old|Cost_new|Cost_old|Effect_new|Effect_old|QALY_new|QALY_old|e\^β₁|e\^β|H₀)/g;
  const MATH_HTML = {
    'vᵢ': '<var class="mvar">v</var><sub>i</sub>',
    'wᵢ': '<var class="mvar">w</var><sub>i</sub>',
    'ρ_c': '<var class="mvar">ρ</var><sub>c</sub>',
    'α_adj': '<var class="mvar">α</var><sub>adj</sub>',
    'n_adj': '<var class="mvar">n</var><sub>adj</sub>',
    'C_new': 'C<sub>new</sub>',
    'C_old': 'C<sub>old</sub>',
    'E_new': 'E<sub>new</sub>',
    'E_old': 'E<sub>old</sub>',
    'Cost_new': 'Cost<sub>new</sub>',
    'Cost_old': 'Cost<sub>old</sub>',
    'Effect_new': 'Effect<sub>new</sub>',
    'Effect_old': 'Effect<sub>old</sub>',
    'QALY_new': 'QALY<sub>new</sub>',
    'QALY_old': 'QALY<sub>old</sub>',
    'e^β₁': '<var class="mvar">e</var><sup>β₁</sup>',
    'e^β': '<var class="mvar">e</var><sup>β</sup>',
    'H₀': 'H<sub>0</sub>',
  };
  function formatMath(root) {
    if (!root) return;
    const isWord = ch => ch && /[A-Za-z0-9_]/.test(ch);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || !n.nodeValue) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'OPTION' || tag === 'SELECT' || tag === 'SUB' || tag === 'SUP' || tag === 'VAR' || tag === 'SVG') return NodeFilter.FILTER_REJECT;
        MATH_RE.lastIndex = 0;
        return MATH_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const s = n.nodeValue;
      MATH_RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, m, changed = false;
      while ((m = MATH_RE.exec(s)) !== null) {
        const before = s[m.index - 1], after = s[m.index + m[0].length];
        if (isWord(before) || isWord(after)) continue;
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        const tmp = document.createElement('span');
        tmp.innerHTML = MATH_HTML[m[1]];
        while (tmp.firstChild) frag.appendChild(tmp.firstChild);
        last = m.index + m[0].length;
        changed = true;
      }
      if (!changed) continue;
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      n.parentNode.replaceChild(frag, n);
    }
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
    const cats = ['ALL', 'RCT', 'SR/MA', 'Observational', 'Diagnostic', 'Surgical'];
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
        ${concepts.length ? `<div class="grp-kv" style="margin-top:7px"><b>Key concepts:</b></div><ul style="margin:3px 0 0;padding-left:18px;font-size:13px;color:var(--ink-2)">${concepts.map(x => typeof x === 'string' ? `<li>${linkGloss(esc(x))}</li>` : `<li><b>${esc(x.term || '')}:</b> ${linkGloss(esc(x.explain || ''))}</li>`).join('')}</ul>` : ''}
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

  function bindTestPractice(guide) {
    const picker = guide.querySelector('[data-case-picker]');
    const cases = [...guide.querySelectorAll('[data-practice-case]')];
    function showCase() {
      for (const item of cases) item.hidden = item.dataset.practiceCase !== picker.value;
    }
    picker.onchange = showCase;
    guide.addEventListener('click', event => {
      const button = event.target.closest('[data-case-answer]');
      if (button) {
        const step = button.closest('fieldset');
        const feedback = step.querySelector('output');
        feedback.textContent = button.dataset.caseAnswer;
        for (const choice of step.querySelectorAll('button')) {
          choice.setAttribute('aria-pressed', String(button === choice));
        }
        const next = step.nextElementSibling;
        next.hidden = !button.hasAttribute('data-right');
        if (next.hidden && next.matches('fieldset')) {
          next.querySelector('output').textContent = '';
          next.querySelectorAll('button').forEach(choice => choice.setAttribute('aria-pressed','false'));
          next.nextElementSibling.hidden = true;
        }
      }
      const nextCase = event.target.closest('[data-next-case]');
      if (nextCase) {
        picker.selectedIndex = (picker.selectedIndex + 1) % cases.length;
        showCase();
        picker.focus();
      }
    });
  }

  function lessonSectionHTML(s){return `<article class="sec-card">
      <div class="sec-h-row">
        <h3 class="sec-h"><span class="sec-num">${esc(s.num || '')}</span>${esc(s.title)}</h3>
        ${s.cite ? `<span class="sec-cite">${esc(s.cite)}</span>` : ''}
      </div>
      <div class="sec-body">${linkGloss(s.body_html || '')}</div>
      ${s.figures && s.figures.length ? renderFigs(s.figures) : ''}
      ${s.analogy ? `<div class="sec-analogy"><b>Analogy:</b> ${esc(s.analogy)}</div>` : ''}
      ${s.lecture_note ? `<div class="sec-lec"><b>Lecturer note:</b> ${linkGloss(esc(s.lecture_note))}</div>` : ''}
    </article>`}
  function buildLessonBodyHTML(l) {
    const chapterPages = l.stats_guide ? `<nav class="chapter-pages" aria-label="หน้าของบท 8">
      <button type="button" data-ch-page="main" ${viewingStatsGuide ? '' : 'aria-current="page"'}>บทเรียนหลัก</button>
      <button type="button" data-ch-page="guide" ${viewingStatsGuide ? 'aria-current="page"' : ''}>ฝึกเลือกสถิติ</button>
    </nav>` : '';
    if (chapterPages && viewingStatsGuide) {
      return `<p class="ch-eyebrow">Chapter 8</p>${chapterPages}${l.stats_guide}`;
    }
    const cs = l.crash_sheet || {};
    const qCount = l.id === 0 ? DATA.qbank.length : DATA.qbank.filter(q => q.ch === l.id).length;
    const isDone = !!ST.readChs[l.id];
    const readAction = `<button type="button" class="btn ${isDone ? 'ok' : ''}" aria-pressed="${isDone}" data-toggle-read="${l.id}">${isDone ? '✓ Completed' : 'Mark as read'}</button>`;
    const lesRemHero = tabTimes(ST.fastOnly).lesRem;

    const ch0Hero = l.id === 0 ? `<div class="hero">
      <div class="hero-left">
        <div class="hero-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div>
        <div>
          <h1>Evidence-Based Medicine 3000502</h1>
          <p>15 chapters · 285 SBAs · 14 CRQs</p>
        </div>
      </div>
      <div class="hero-right">
        ${examCountdownPillHTML()}
        <span class="hero-pill" data-les-est><span class="pdot"></span>${lesRemHero > 0 ? `${fmtDur(lesRemHero)} left` : 'All read'}</span>
        <button type="button" class="btn pri sm" data-go-sba-past="1">Practice Past Exams →</button>
      </div>
    </div>` : '';

    const sections = (l.deep_sections || []).map(lessonSectionHTML).join('');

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

    const objList = (l.objectives || []);
    const objBox = objList.length ? `<section class="obj-card" aria-label="Chapter objectives">
      <div class="obj-head"><span>What you need to know</span><span>${objList.length} objectives</span></div>
      <ul class="obj-list">${objList.map(o => {
        const tp = String(o.type || 'Understand');
        const cls = 't-' + tp.toLowerCase();
        return `<li class="obj-item"><span class="obj-tag ${cls}">${esc(tp)}</span><span>${esc(o.text || '')}</span></li>`;
      }).join('')}</ul>
    </section>` : '';

    return `
      ${ch0Hero}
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

      ${chapterPages}
      ${objBox}
      ${cs.skip_note ? `<div class="callout skip"><div class="callout-h">Low-Yield · Study Focus</div><div>${esc(cs.skip_note)}</div></div>` : ''}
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
    const scopeLessons = ST.fastOnly ? DATA.lessons.filter(x => CORE_FAST_CHS.has(x.id)) : DATA.lessons;
    const doneCnt = scopeLessons.filter(x => ST.readChs[x.id]).length;
    const pct = Math.round((doneCnt / scopeLessons.length) * 100);
    const lesRem = tabTimes(ST.fastOnly).lesRem;
    const lesEstTxt = lesRem > 0 ? `${fmtDur(lesRem)} left` : 'All read';
    const lesEstTitle = ST.fastOnly ? 'Estimated reading time remaining (high-yield chapters)' : 'Estimated reading time remaining';
    const hyTag = ST.fastOnly ? ' · High-yield' : '';
    const collapsed = !!ST.railCollapsed;
    const totalReadCnt = DATA.lessons.filter(x => ST.readChs[x.id]).length;
    const root = $('viewRoot');
    root.innerHTML = `<div class="lessons-layout${animate ? ' view-enter' : ''}${collapsed ? ' rail-collapsed' : ''}" id="lessonsLayout">
      <aside class="ch-rail" id="chRail" aria-label="Chapter list">
        <div class="rail-full" id="railFull" aria-hidden="${collapsed}">
          <div class="rail-head">
            <div class="rail-title-row">
              <span class="rail-title">${ST.fastOnly ? 'High-yield chapters' : 'Chapters (0–14)'}</span>
              <div class="rail-title-actions">
                <span class="rail-prog">${doneCnt}/${scopeLessons.length} (${pct}%)</span>
                <button type="button" class="rail-collapse-btn" id="railCollapseBtn" title="Collapse sidebar ([)" aria-label="Collapse sidebar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/><path d="M15 9l-3 3 3 3"/></svg>
                </button>
              </div>
            </div>
            <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
            <div class="rail-sub-row">
              <button type="button" class="rail-toggle${ST.fastOnly ? ' on' : ''}" id="fastToggleBtn">${ST.fastOnly ? `High-yield only (${scopeLessons.length} ch)` : `All ${DATA.lessons.length} chapters`}</button>
              <span class="rail-est" title="${lesEstTitle}">${lesEstTxt}</span>
            </div>
            ${totalReadCnt > 0 ? `<div class="rail-reset-row"><span>${totalReadCnt}/${DATA.lessons.length} read</span>${holdBtnHTML('lessons', 'Hold · Reset read', { cls: 'xs', holdText: 'Resetting…', title: 'Hold to clear all chapter read checkmarks' })}</div>` : ''}
          </div>
          <div class="rail-list">${railListHTML()}</div>
        </div>
        <button type="button" class="rail-mini${ST.fastOnly ? ' hy-on' : ''}" id="railExpandBtn" title="Show chapters ([)${hyTag} · Ch ${l.id}: ${esc(l.title)} · ${lesEstTxt}" aria-label="Show chapters sidebar" aria-hidden="${!collapsed}">
          <span class="rail-mini-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/><path d="M13 9l3 3-3 3"/></svg>
          </span>
          ${ST.fastOnly ? `<span class="rail-mini-hy">High-yield</span>` : ''}
          <span class="rail-mini-lbl">Ch ${l.id} · ${esc(l.title)}</span>
          <span class="rail-mini-meta">
            <span class="rail-mini-est">${lesEstTxt}</span>
            <span class="rail-mini-prog">${doneCnt}/${scopeLessons.length}</span>
          </span>
        </button>
      </aside>
      <div class="lesson-pane" id="lessonPane">
        <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="lesson-inner">
          <button type="button" class="mob-toc-bar" id="mobTocBtn">
            <span class="mob-toc-title">☰ Ch ${l.id} · ${esc(l.title)}</span>
            <span class="mob-toc-r">
              <span class="chip accent">${ST.fastOnly ? `HY · ${doneCnt}/${scopeLessons.length}` : `${doneCnt}/${scopeLessons.length}`}</span>
              <span class="mob-toc-chev" aria-hidden="true">▾</span>
            </span>
          </button>
          ${buildLessonBodyHTML(l)}
        </div>
      </div>
    </div>`;
    attachPBlur($('lessonPane'));
    const pane=$('lessonPane');
    const guide = pane.querySelector('#choose-a-test');
    if (guide) bindTestPractice(guide);
    pane.querySelectorAll('[data-ch-page]').forEach(btn => {
      btn.onclick = () => {
        const guide = btn.dataset.chPage === 'guide';
        if (viewingStatsGuide === guide) return;
        openChapter(8, guide);
        if (guide) history.replaceState(null, '', '#choose-a-test');
        $('lessonPane').querySelector('[aria-current="page"]')?.focus({preventScroll:true});
      };
    });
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
      const heads=[...pane.querySelectorAll('.ch-title,.sec-h,.stat-guide > h3,.table-heading,.m77 .callout-h,.recap-title')];
      const top=pane.getBoundingClientRect().top;
      let current=0;
      const rows=heads.map((h,i)=>{
        if(h.getBoundingClientRect().top<=top+48)current=i;
        const num=h.querySelector('.sec-num');
        if(num)return num.textContent+' · '+h.textContent.slice(num.textContent.length).trim();
        return i?h.innerText.trim().replace(/\s+/g,' '):(viewingStatsGuide && l.id === 8 ? 'ฝึกเลือกสถิติ' : 'Chapter overview');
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
    if (ST.qbUnans) {
      const ukey = JSON.stringify([ST.qbCat, ST.qbMode, rawQ, ST.qbSource, yf, yt, ST.qbYield, ST.qbCh, ST.qbWrongOnly]);
      if (!unansSession || unansSession.key !== ukey) {
        unansSession = { key: ukey, ids: new Set(list.filter(q => !ST.ans[q.id]).map(q => q.id)) };
      }
      list = list.filter(q => unansSession.ids.has(q.id));
    } else {
      unansSession = null;
    }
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
      if (chosen && !ST.ans[id]) ST.ans[id] = chosen;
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
            <span>50 questions sampled purely from verified MDCU 72–77 recalls (${DATA.qbank.filter(q => q.source_type === 'past').length}-item pool).</span>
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
      const stamp = pct >= 80 ? 'DISTINCTION' : (pct >= 65 ? 'KEEP GOING' : 'REVIEW');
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
          ${holdBtnHTML('mock', 'Hold · Reset Mock', { cls: 'sm', holdText: 'Resetting…', title: 'Hold to clear this mock and start a new one' })}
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
        <div class="kpi"><div class="k">Countdown</div><div class="v" style="font-size:19px">${examCountdownPillHTML()}</div><div class="s">Mon 28 Dec · 09:00–11:30</div></div>
      </div>

      <div class="hm-panel">
        <div class="hm-head">
          <h3>Chapter Map</h3>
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

  function currentSetTitle() {
    const parts = [];
    if (ST.qbMode === 'saved') parts.push('Saved Questions');
    else if (ST.qbMode === 'wrong') parts.push('Wrong Queue');
    else parts.push('Study Set');
    const cat = TOPIC_CATS.find(c => c.id === ST.qbCat);
    if (cat && cat.id !== 'all') parts.push(cat.label);
    if (ST.qbCh !== 'all') parts.push(`Ch ${ST.qbCh}`);
    if (ST.qbSource !== 'all') parts.push(ST.qbSource === 'past' ? 'Past exam' : (ST.qbSource === 'new' ? 'New' : 'Predicted'));
    if (ST.qbYield !== 'all') parts.push(`${ST.qbYield} yield`);
    return parts.join(' · ');
  }

  function openSetSummary() {
    clearTimeout(autoNextTimer);
    retrying = {};
    setSummaryOpen = true;
    ST.qbSummaryOpen = true;
    ST.qbView = 'active';
    saveState();
    render(false);
    const vr = $('viewRoot');
    if (vr) vr.scrollTop = 0;
  }

  function clearSetSummary() {
    setSummaryOpen = false;
    ST.qbSummaryOpen = false;
    clearTimeout(setSummaryPrintTimer);
  }

  function renderQBankHub(animate) {
    const root = $('viewRoot');
    const qbank = DATA.qbank;
    const pastAll = qbank.filter(q => q.source_type === 'past');
    const newAll = qbank.filter(q => q.source_type === 'new');
    const predAll = qbank.filter(q => q.source_type === 'extra_pred');
    const hyAll = qbank.filter(q => q.yield === 'high');
    const unansAll = qbank.filter(q => !qStudied(q));
    const savedCnt = qbank.filter(q => ST.saved[q.id]).length;
    const wrongCnt = qbank.filter(q => ST.wrongEver[q.id]).length;
    const totalAns = qbank.filter(qStudied).length;
    const totalCor = qbank.filter(q => ST.ans[q.id] === q.answer).length;
    const totalPct = totalAns ? Math.round((totalCor / totalAns) * 100) : null;
    const bankEst=setEstimate(qbank),qbRem=bankEst.sec*bankEst.left/60;

    // Active set summary for resume card
    const pool = computePool();
    const poolDone = pool.filter(qStudied).length;
    const poolOk = pool.filter(q => ST.ans[q.id] === q.answer).length;
    const hasCustomSet = activeFilterCount() > 0 || ST.qbCat !== 'all' || ST.qbMode !== 'study';
    const isMockRunning = ST.mock && !ST.mock.done;
    const resumeLbl = isMockRunning
      ? 'Resume mock exam'
      : (poolDone > 0 && poolDone < pool.length ? 'Continue set' : (poolDone === pool.length && pool.length > 0 ? 'Review finished set' : 'Start studying'));
    const resumeTitle = isMockRunning
      ? `${Object.keys(ST.mock.ans).length} / ${ST.mock.ids.length} answered`
      : currentSetTitle();
    const resumeMeta = isMockRunning
      ? `${ST.mock.paused ? 'Paused' : 'In progress'} · Timed simulator`
      : `${poolDone}/${pool.length} studied · ${setEstimate(pool).label}${poolDone ? ` · ${Math.round((poolOk / poolDone) * 100)}% accuracy` : ''}${hasCustomSet ? ' · Active filters' : ''}`;
    const resumePct = isMockRunning
      ? (ST.mock.ids.length ? Math.round((Object.keys(ST.mock.ans).length / ST.mock.ids.length) * 100) : 0)
      : (pool.length ? Math.round((poolDone / pool.length) * 100) : 0);

    const catCards = TOPIC_CATS.filter(c => c.id !== 'all').map(c => {
      const list = qbank.filter(q => c.chs.has(q.ch));
      const done = list.filter(qStudied).length;
      const ok = list.filter(q => ST.ans[q.id] === q.answer).length;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      const acc = done ? Math.round((ok / done) * 100) : null;
      const remMins = (list.length - done) * setEstimate(list).sec/60;
      const chRange = [...c.chs];
      return `<button type="button" class="hub-card" data-qb-launch="cat:${c.id}">
        <div class="hub-card-top">
          <span class="hub-dot-lbl"><i class="cdot" style="background:${c.color}"></i>${esc(c.label)}</span>
          <span class="hub-card-ch">Ch ${chRange[0]}–${chRange[chRange.length - 1]}</span>
        </div>
        <div class="hub-card-nums">
          <b class="tnum">${done}<small> / ${list.length}</small></b>
          <span class="hub-card-acc${acc !== null ? (acc >= 70 ? ' ok' : (acc < 50 ? ' no' : '')) : ''}">${acc !== null ? `${acc}% acc` : (remMins > 0 ? 'Not started' : 'Done')}</span>
        </div>
        <span class="hub-track"><i style="width:${pct}%;background:${c.color}"></i></span>
        <div class="hub-card-sub">${remMins > 0 ? `Est. ${fmtDur(remMins)} left` : 'All questions studied'}</div>
      </button>`;
    }).join('');

    const quickSets = [
      { id: 'past', label: 'Past exams 72–77', cnt: pastAll.length, done: pastAll.filter(qStudied).length, tone: 'var(--no)' },
      { id: 'high', label: 'High-yield only', cnt: hyAll.length, done: hyAll.filter(qStudied).length, tone: 'var(--warn)' },
      { id: 'pred', label: 'Predicted 2569', cnt: predAll.length, done: predAll.filter(qStudied).length, tone: 'var(--accent)' },
      { id: 'unans', label: 'Unanswered queue', cnt: unansAll.length, done: 0, tone: 'var(--ok)' },
      { id: 'shuffle', label: 'Shuffle all 285', cnt: qbank.length, done: totalAns, tone: 'var(--ink-2)' }
    ].map(s => `<button type="button" class="hub-qset" data-qb-launch="quick:${s.id}">
      <span class="cdot" style="background:${s.tone}"></span>
      <span class="hub-qset-t">${esc(s.label)}</span>
      <span class="hub-qset-n tnum">${s.id === 'unans' ? s.cnt : `${s.done}/${s.cnt}`}</span>
    </button>`).join('');

    const chTiles = DATA.lessons.filter(l => l.id > 0).map(l => {
      const list = qbank.filter(q => q.ch === l.id);
      const done = list.filter(qStudied).length;
      const ok = list.filter(q => ST.ans[q.id] === q.answer).length;
      const acc = done ? Math.round((ok / done) * 100) : null;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      return `<button type="button" class="hub-ch" data-qb-launch="ch:${l.id}">
        <div class="hub-ch-top">
          <span class="hub-ch-num">Ch ${l.id}</span>
          <span class="hub-ch-cnt tnum">${done}/${list.length}${acc !== null ? ` · ${acc}%` : ''}</span>
        </div>
        <div class="hub-ch-title">${esc(l.title)}</div>
        <span class="hub-track sm"><i style="width:${pct}%"></i></span>
      </button>`;
    }).join('');

    root.innerHTML = `<div class="hub-wrap qb-overview${animate ? ' view-enter' : ''}">
      <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="hub-head">
        <div>
          <h1>Question Bank</h1>
          <p class="hub-sub">${qbank.length} MCQs · ${pastAll.length} past (MDCU 72–77) · ${newAll.length} new · ${predAll.length} predicted</p>
        </div>
        <div class="hub-head-r">
          ${examCountdownPillHTML()}
          <span class="hero-pill"><span class="pdot"></span>${totalAns}/${qbank.length} done${totalPct !== null ? ` · ${totalPct}%` : ''}${qbRem > 0 ? ` · ${fmtDur(qbRem)} left` : ''}</span>
        </div>
      </div>

      <div class="qb-launches"><button type="button" class="hub-resume" data-qb-launch="${isMockRunning ? 'mode:mock' : 'resume'}">
        <div class="hub-resume-l">
          <span class="hub-eyebrow">${esc(resumeLbl)}</span>
          <div class="hub-resume-t">${esc(resumeTitle)}</div>
          <div class="hub-resume-m">${esc(resumeMeta)}</div>
          <span class="hub-track lg"><i style="width:${resumePct}%"></i></span>
        </div>
        <span class="hub-arrow" aria-hidden="true">→</span>
      </button>

      ${spQbHubCard()}</div>

      <div class="hub-modes">
        <button type="button" class="hub-mode" data-qb-launch="mode:study"><span class="hub-mode-t">Custom study</span><span class="hub-mode-n tnum">Filters &amp; search</span></button>
        <button type="button" class="hub-mode" data-qb-launch="mode:mock"><span class="hub-mode-t">Mock exam</span><span class="hub-mode-n tnum">${isMockRunning ? 'In progress' : (ST.mock && ST.mock.done ? 'View last score' : '50 Q · 90 min')}</span></button>
        <button type="button" class="hub-mode" data-qb-launch="mode:saved"><span class="hub-mode-t">Saved</span><span class="hub-mode-n tnum">${savedCnt} question${savedCnt === 1 ? '' : 's'}</span></button>
        <button type="button" class="hub-mode" data-qb-launch="mode:wrong"><span class="hub-mode-t">Wrong queue</span><span class="hub-mode-n tnum">${wrongCnt} missed</span></button>
        <button type="button" class="hub-mode" data-qb-launch="mode:progress"><span class="hub-mode-t">Chapter stats</span><span class="hub-mode-n tnum">Heatmap &amp; ToS</span></button>
      </div>

      ${(() => {
        const rs = getResetStats();
        const pills = [
          rs.qbank.has ? holdBtnHTML('qbank', 'Hold · Reset QBank', { cls: 'xs', holdText: 'Resetting…', title: 'Hold to clear QBank answers & wrong queue (keeps Saved & Notes)' }) : '',
          rs.sprint.has ? holdBtnHTML('sprint', 'Hold · Reset Sprint', { cls: 'xs', holdText: 'Resetting…', title: 'Hold to end and clear Exam Sprint queue' }) : '',
          rs.mock.has ? holdBtnHTML('mock', 'Hold · Reset Mock', { cls: 'xs', holdText: 'Resetting…', title: 'Hold to clear Mock exam session' }) : '',
          rs.saved_notes.has ? holdBtnHTML('saved_notes', 'Hold · Clear Saved & Notes', { cls: 'xs', holdText: 'Clearing…', title: 'Hold to clear bookmarked questions and notes' }) : ''
        ].filter(Boolean);
        return pills.length ? `<div class="hub-reset-bar"><span class="hub-reset-lbl">Reset progress:</span>${pills.join('')}</div>` : '';
      })()}

      <div class="qb-catalog"><div class="qb-tracks"><section class="hub-sec">
        <div class="hub-sec-h"><h2>By Topic</h2><span>Pick a track to start immediately</span></div>
        <div class="hub-grid-4">${catCards}</div>
      </section>

      <section class="hub-sec">
        <div class="hub-sec-h"><h2>Quick Sets</h2><span>One-tap exam drills</span></div>
        <div class="hub-qsets">${quickSets}</div>
      </section>

      </div><section class="hub-sec qb-chapters">
        <div class="hub-sec-h"><h2>By Chapter</h2><span>Chapters 1–14</span></div>
        <div class="hub-ch-grid">${chTiles}</div>
      </section></div>
    </div>`;
    updateNavUI();
  }

  function renderSetSummaryHTML(pool) {
    let ok = 0, bad = 0, sk = 0, hints = 0, revealed = 0;
    const chMap = {};
    pool.forEach(item => {
      if (ST.hints[item.id]) hints++;
      const b = chMap[item.ch] || (chMap[item.ch] = { ch: item.ch, n: 0, ans: 0, ok: 0 });
      b.n++;
      const a = ST.ans[item.id];
      if (a) {
        b.ans++;
        if (a === item.answer) { ok++; b.ok++; }
        else bad++;
      } else if(ST.revealed?.[item.id]){b.ans++;bad++;revealed++;} else {
        sk++;
      }
    });
    const ansN = ok + bad;
    const pct = ansN ? Math.round((ok / ansN) * 100) : 0;
    const perfect = ansN >= 5 && bad === 0 && sk === 0;
    const head = bad ? 'SET COMPLETE' : (ansN ? (sk ? 'NO MISTAKES' : 'PERFECT SCORE') : 'NOTHING ANSWERED YET');
    const stamp = perfect ? 'PERFECT' : (ansN && pct >= 80 ? 'DISTINCTION' : (ansN && pct >= 65 ? 'KEEP GOING' : (ansN ? 'REVIEW' : '')));
    const nowStr = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    const sig = `${currentSetTitle()}|${pool.length}|${ansN}|${ok}|${bad}`;
    const fresh = printedReceiptSig !== sig;
    printedReceiptSig = sig;
    if (fresh) {
      clearTimeout(setSummaryPrintTimer);
      setSummaryPrintTimer = setTimeout(() => {
        const ic = $('setPrIc'), st = $('setPrSt');
        if (ic) ic.textContent = '✓';
        if (st) st.textContent = 'Session complete';
        if (perfect || (ansN >= 5 && pct >= 85)) fireConfetti();
      }, 1750);
    }
    const row = (k, v) => `<div class="rr"><span>${esc(k)}</span><i></i><b>${esc(v)}</b></div>`;
    const chRows = Object.keys(chMap).map(Number).sort((a, b) => a - b).map(ch => {
      const b = chMap[ch];
      const l = getLesson(ch);
      const bp = b.ans ? Math.round((b.ok / b.ans) * 100) : 0;
      const col = !b.ans ? 'var(--muted)' : (bp >= 70 ? 'var(--ok)' : (bp < 50 ? 'var(--no)' : 'var(--ink)'));
      return `<div class="sum-ch-row">
        <span class="sum-ch-name">Ch ${ch} · ${esc(l.title)}</span>
        <span class="sum-ch-cnt">${b.ans}/${b.n}</span>
        <span class="sum-ch-pct" style="color:${col}">${b.ans ? bp + '%' : '—'}</span>
        <span class="sum-cbar"><i style="width:${bp}%;background:${!b.ans ? 'transparent' : (bp < 50 ? 'var(--no)' : 'var(--ok)')}"></i></span>
      </div>`;
    }).join('');
    return `<div class="set-sum-wrap view-enter">
      <div class="rc rc-set">
        <div class="printer${fresh ? ' printing' : ''}">
          <div class="pr-top"><span class="pr-ic" id="setPrIc">${fresh ? '<i class="spin"></i>' : '✓'}</span><span id="setPrSt">${fresh ? 'Printing your summary…' : 'Session complete'}</span></div>
          <div class="pr-slot"></div>
        </div>
        <div class="rc-out">
          <article class="receipt" style="clip-path:${RC_CLIP}">
            ${stamp ? `<div class="stamp">${stamp}</div>` : ''}
            <div class="rc-h">MDCU EBM 3000502</div>
            <div class="rc-s">${head}</div>
            <div class="rc-meta">${esc(currentSetTitle())}<br>${pool.length} question${pool.length === 1 ? '' : 's'} · ${esc(nowStr)}</div>
            <hr>
            ${row('Studied', `${ansN} / ${pool.length}`)}
            ${row('Correct', String(ok))}
            ${row('Wrong', String(bad-revealed))}${revealed?row('Revealed',String(revealed)):''}
            ${sk ? row('Skipped', String(sk)) : ''}
            ${hints ? row('Hints used', String(hints)) : ''}
            <hr>
            <div class="rc-total"><span>SCORE</span><b>${ansN ? pct + '%' : '—'}</b></div>
            <div class="rc-code">${renderBarcode()}</div>
            <div class="rc-foot">${ok}/${ansN || pool.length} correct · thank you, doctor</div>
          </article>
        </div>
      </div>
      <div class="rbtns">
        ${sk ? `<button type="button" class="btn pri" id="sumContinueBtn">▶ Continue set (${sk} left)</button>` : ''}
        ${bad ? `<button type="button" class="btn${sk ? '' : ' pri'}" id="sumReviewWrongBtn">Review ${bad} mistake${bad === 1 ? '' : 's'}</button>` : ''}
        <button type="button" class="btn${!sk && !bad ? ' pri' : ''}" id="sumReviewAllBtn">Review all answers</button>
        ${holdBtnHTML('qbank-set', '↺ Hold · Reset this set', { cls: 'sm', holdText: 'Keep holding…', title: 'Hold to clear answers in this set only' })}
        <button type="button" class="btn" id="sumHomeBtn">⌂ Home</button>
      </div>
      <div class="sum-ch-card">
        <div class="sum-ch-head">By chapter</div>
        ${chRows}
      </div>
    </div>`;
  }

  function questionHTML(q,idx,isMockActive,poolAllDone,ST,retrying,focus){
      const rawChosen = isMockActive ? ST.mock.ans[q.id] : ST.ans[q.id];
      const isRevealed = !isMockActive && (rawChosen === '?' || (!!ST.revealed?.[q.id] && !rawChosen));
      const chosen = rawChosen === '?' ? '' : rawChosen;
      const elimMap = isMockActive ? {} : (ST.elim[q.id] || {});
      const struckMap = ST.struck[q.id] || {};
      const isRetrying = !isMockActive && !!retrying[q.id] && !!chosen && chosen !== q.answer && ST.qbRetry && !ST.qbShowAns;
      const isSolved = isMockActive ? false : (ST.qbShowAns || isRevealed || (!!chosen && !isRetrying));
      const catInfo = catOfCh(q.ch);
      const chObj = getLesson(q.ch);
      const optKeys = OPT_KEYS.filter(k => q.options && q.options[k] !== undefined);
      const manualSet = openOpts[q.id] || null;
      const allOpenNow = isSolved ? (manualSet ? optKeys.every(k => manualSet.has(k)) : false) : false;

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
          open = manualSet ? manualSet.has(k) : false;
          if (isCorrect) { cls += ' correct'; badge = 'Correct'; rs = '✓'; }
          else if (isChosen) { cls += ' wrong'; badge = 'Your pick'; rs = '✗'; }
          else { badge = 'Incorrect'; }
        } else if (isElim) {
          cls += ' tried';
          if (lastTriedKey === `${q.id}:${k}`) cls += ' just-tried';
          rs = '✗';
        } else if (isMockActive && isChosen) {
          cls += ' picked';
        }
        if (isStruck) cls += ' struck';
        const hasOw = isSolved && !!(q.opt_why && q.opt_why[k]);
        return `<div class="orow${cls}${open && hasOw ? ' open' : ''}" data-orow="${k}">
          <div class="ohead">
            <button type="button" class="opt-btn" data-ans="${k}" ${isElim ? 'disabled' : ''}>
              <span class="L">${k}</span>
              <span class="T">${esc(q.options[k])}</span>
              ${rs ? `<span class="rs">${rs}</span>` : ''}
              ${isSolved && hasOw ? `<span class="chev">›</span>` : ''}
            </button>
            ${!isSolved && !isElim ? `<button type="button" class="strike-btn" data-strike="${k}" title="Toggle strike · Shift + ${OPT_KEYS.indexOf(k)+1}" aria-label="Cross out option ${k}">×</button>` : ''}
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
        ${isRetrying
          ? `<span class="status-pulse"></span><span>Counted as wrong (first try: <strong>${esc(chosen)}</strong>). Try again or press 0 for the explanation.</span>`
          : (!isSolved ? (ST.qbRetry
            ? `<span class="status-pulse"></span><span>Pick your first answer (1–5 / A–E). If wrong, it still counts and lets you keep thinking.</span>`
            : `<span>Pick an answer (1–5 / A–E) or press × to eliminate choices.</span>`)
            : (isRevealed
              ? `<span class="status-v warn">Revealed · Answer is ${esc(q.answer)}${focus ? ' · Queued for re-drill' : ' · Saved to Missed'}</span>`
              : (chosen === q.answer
                ? `<span class="status-v ok">✓ Correct</span>`
                : (chosen ? `<span class="status-v no">✗ Incorrect · First try: ${esc(chosen)} · Answer is ${esc(q.answer)}</span>` : `<span>Showing answer: <strong>${esc(q.answer)}</strong></span>`))))}
        ${isRetrying
          ? `<button type="button" class="exp-all-btn" id="revealExpBtn">Show explanation</button>`
          : (isSolved
            ? `<button type="button" class="exp-all-btn" id="toggleAllOexpBtn">${allOpenNow ? 'Collapse choices' : 'Expand choices'}</button>`
            : `<button type="button" class="exp-all-btn idk-btn" id="idkBtn" title="Skip guessing and study explanation (Key: 0)">Don’t know · Reveal</button>`)}
      </div>`;

      const verdictTxt = isRevealed
        ? `Revealed · Answer is ${esc(q.answer)}`
        : (chosen === q.answer
          ? `✓ Correct · Answer ${esc(q.answer)}`
          : (chosen ? `✗ Incorrect · Answer is ${esc(q.answer)}` : `Showing answer: ${esc(q.answer)}`));
      const verdictCls = isRevealed ? 'warn' : (chosen === q.answer ? 'ok' : (chosen ? 'no' : ''));
      const expHTML = isSolved ? `<div class="exp-box">
        <div class="exp-card">
          <div class="exp-card-head">
            <span class="exp-verdict${verdictCls ? ' ' + verdictCls : ''}">${verdictTxt}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm" data-open-drw="${q.ch}">Ch ${q.ch} recap</button>
              ${focus?"":`<button type="button" class="btn sm" id="retryOneBtn">↺ Try again</button>`}
            </div>
          </div>
          ${q.why_basis ? `<div style="margin-bottom:10px"><span class="elbl">1. Core Concept</span><div>${linkGloss(esc(q.why_basis))}</div></div>` : ''}
          ${q.why_solve ? `<div style="margin-bottom:10px"><span class="elbl" style="color:var(--ok)">2. Step-by-Step Walkthrough</span><div>${linkGloss(esc(q.why_solve))}</div></div>` : ''}
          ${q.why_trap ? `<div><span class="elbl" style="color:var(--no)">3. Common Exam Trap</span><div>${linkGloss(esc(q.why_trap))}</div></div>` : ''}
          ${(!q.why_basis && q.why) ? `<div>${linkGloss(esc(q.why).replace(/\n+/g, '<br><br>'))}</div>` : ''}
        </div>
        ${q.pearl ? `<div class="exp-card pearl"><span class="elbl">Exam Takeaway</span><div>${linkGloss(esc(q.pearl))}</div></div>` : ''}
        ${q.note ? `<div class="exp-card note"><strong>Note:</strong> ${esc(q.note)}</div>` : ''}
        ${q.ref ? `<div class="ref-line">Source: ${esc(q.ref)}</div>` : ''}
      </div>` : '';

      const noteHTML = isMockActive || (focus && spNow()?.redrill && !isSolved) ? '' : `<div class="note-box">
        <label for="qNoteInput">My note (Q${q.id})</label>
        <textarea id="qNoteInput" placeholder="Write a quick reminder for this question...">${esc(ST.notes[q.id] || '')}</textarea>
      </div>`;

      const qCardHTML = `<article class="q-card">
        <div class="q-meta">
          <div class="q-meta-l">
            <span class="chip cat-${catInfo.id}">${esc(catInfo.label)}</span>
            ${qSourceBadge(q)}
            <button type="button" class="chip accent clickable" data-open-drw="${q.ch}">Ch ${q.ch} · ${esc(chObj.code)}</button>
            <span class="chip y-${esc(q.yield || 'med')}"><span class="ydot"></span>${yieldLabel(q.yield)}</span>
          </div>
          <div class="q-meta-r">
            <span class="q-idx">${focus?"":(idx+1)+" / "+currentPool.length+" · "}Q${q.id}</span>
            <button type="button" class="btn sm ghost" id="copyQBtn" title="${isMockActive ? 'Copy question' : 'Copy question and answer'}">Copy</button>
            ${isMockActive ? '' : `<button type="button" class="btn sm${ST.saved[q.id] ? ' pri' : ''}" id="saveQBtn">${ST.saved[q.id] ? '★ Saved' : '☆ Save'}</button>`}
          </div>
        </div>
        <div class="q-body${isSolved ? ' has-exp' : ''}">
          <div class="q-main-pane">
            <div class="q-stem">${isMockActive ? esc(q.stem) : linkGloss(esc(q.stem))}</div>
            ${renderFigs(q.imgs)}
            ${hintHTML}
            <div class="opts">${optsHTML}</div>
            ${statusBar}
            ${noteHTML}
          </div>
          ${isSolved ? `<div class="q-exp-pane">${expHTML}</div>` : ''}
        </div>
        ${focus?"":`<div class="q-desk-nav">
          <button type="button" class="btn" id="prevQBtn" ${idx <= 0 ? 'disabled' : ''}>‹ Previous</button>
          <span class="q-keys-hint">1–5 answer · Shift + 1–5 strike · 0 reveal · Space next · ← prev</span>
          <button type="button" class="btn pri" id="nextQBtn" ${idx >= currentPool.length - 1 && !poolAllDone ? 'disabled' : ''}>${idx >= currentPool.length - 1 && poolAllDone ? 'Finish & summary ›' : (isSolved || isMockActive ? 'Next ›' : 'Skip ›')}</button>
        </div>`}
      </article>`;

    return {qCardHTML,isSolved};
  }
  function renderSba(animate) {
    if (ST.qbView === 'hub' && !setSummaryOpen) {
      renderQBankHub(animate);
      return;
    }
    const root = $('viewRoot');
    const pastCnt = DATA.qbank.filter(q => q.source_type === 'past').length;
    const newCnt = DATA.qbank.filter(q => q.source_type === 'new').length;
    const predCnt = DATA.qbank.filter(q => q.source_type === 'extra_pred').length;
    const savedCnt = Object.keys(ST.saved).filter(k => ST.saved[k]).length;
    const wrongCnt = Object.keys(ST.wrongEver).filter(k => ST.wrongEver[k]).length;
    const totalAns = Object.keys(ST.ans).filter(k => ST.ans[k]).length;
    const totalCor = Object.keys(ST.ans).filter(k => { const q = DATA.qbank[Number(k) - 1]; return q && ST.ans[k] === q.answer; }).length;
    const totalPct = totalAns ? Math.round((totalCor / totalAns) * 100) : null;

    // Compact single-line header in active study/mock view to keep QBank scroll-free
    const isWorkspaceMode = ST.qbMode !== 'progress' && !(ST.qbMode === 'mock' && (!ST.mock || ST.mock.done));
    if(isWorkspaceMode) currentPool=computePool();
    const estimate=isWorkspaceMode && ST.qbMode!=='mock'?setEstimate(currentPool):null;
    const qbEstTxt = tabTimes().qbRem > 0 ? ` · ${fmtDur(tabTimes().qbRem)} left` : '';
    const heroHTML = isWorkspaceMode ? `<div class="qb-slim-hdr">
      <div class="qb-slim-l">
        <button type="button" class="hub-back-btn" id="qbToHubBtn" title="Back to QBank overview">‹ Overview</button>
        <h1>EBM Question Bank</h1>
        <span class="qb-slim-sub">${DATA.qbank.length} MCQs · ${pastCnt} past · ${newCnt} new · ${predCnt} pred</span>
      </div>
      <div class="hero-right">
        ${examCountdownPillHTML()}
        <span class="hero-pill"><span class="pdot"></span>${estimate?`${currentPool.length-estimate.left}/${currentPool.length} studied · ${estimate.pace}`:'Timed mock'}</span>
      </div>
    </div>` : `<div class="hero">
      <div class="hero-left">
        <div class="hero-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><button type="button" class="hub-back-btn" id="qbToHubBtn" title="Back to QBank overview">‹ Overview</button><h1 style="margin:0">EBM Question Bank</h1></div>
          <p>${DATA.qbank.length} MCQs (${pastCnt} past exam MDCU 72–77 + ${newCnt} new + ${predCnt} predicted) · ${DATA.crqs.length} CRQs</p>
        </div>
      </div>
      <div class="hero-right">
        ${examCountdownPillHTML()}
        <span class="hero-pill"><span class="pdot"></span>${totalAns}/${DATA.qbank.length} done${totalPct !== null ? ` · ${totalPct}%` : ''}${qbEstTxt}</span>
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
    let idx = isMockActive ? ST.mock.idx : ST.qbIdx;
    if (idx >= currentPool.length) idx = Math.max(0, currentPool.length - 1);
    if (idx < 0) idx = 0;
    if (isMockActive) ST.mock.idx = idx; else ST.qbIdx = idx;

    // Row 3: Search + Filter toggle on one sleek row (skip in active mock)
    const fltActive = activeFilterCount();
    const searchBar = isMockActive ? '' : `<div class="qb-toolbar-row">
      <div class="qb-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input type="search" id="qbSearchInput" value="${esc(ST.qbSearch)}" placeholder="Search: NNT, 77-5..." autocomplete="off">
        ${ST.qbSearch ? `<button type="button" class="qb-search-clr" id="qbSearchClr" aria-label="Clear search">✕</button>` : ''}
      </div>
      <button type="button" class="btn sm qb-flt-btn${ST.mobFltOpen || fltActive ? ' on' : ''}" id="mobFltBtn" aria-expanded="${!!ST.mobFltOpen}">
        <span>Filters${fltActive ? ` (${fltActive})` : ''}</span>
        <span>${ST.mobFltOpen ? '▲' : '▼'}</span>
      </button>
    </div>`;

    // Row 4: Grouped Filter Box (collapsible on both desktop & mobile to keep workspace scroll-free)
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
      <div class="flt-card${ST.mobFltOpen ? '' : ' is-closed'}">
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
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          ${holdBtnHTML('mock', 'Hold · Reset mock', { cls: 'sm', holdText: 'Resetting…', title: 'Hold to abort and clear this mock exam' })}
          <button type="button" class="btn ok sm" id="mockSubmitBtn">Submit exam</button>
        </div>
      </div>`;
    }

    // Row 5: Set count + Summary + Redo
    const poolDoneCnt = isMockActive ? 0 : currentPool.filter(x => ST.ans[x.id] || ST.revealed?.[x.id]).length;
    const poolAllDone = !isMockActive && currentPool.length > 0 && currentPool.every(qStudied);
    const savedTotalCnt = Object.keys(ST.saved || {}).filter(k => ST.saved[k]).length;
    const setMeta = isMockActive ? '' : `<div class="set-meta-bar">
      <span><strong>${currentPool.length}</strong> question${currentPool.length === 1 ? '' : 's'} in this set · <strong class="set-eta" title="${estimate?.pace}">${estimate?.label}</strong>${fltActive || ST.qbCat !== 'all' ? ` · <button type="button" class="lnk-btn" id="resetFltBtn" style="padding:0 3px">Reset filters</button>` : ''}</span>
      <span class="set-meta-actions">
        ${!setSummaryOpen && poolDoneCnt > 0 ? `<button type="button" class="lnk-btn pri-lnk" id="openSummaryBtn">${poolAllDone ? 'View summary' : `Summary (${poolDoneCnt}/${currentPool.length})`}</button>` : ''}
        ${ST.qbMode === 'saved' && savedTotalCnt > 0 ? holdBtnHTML('saved_notes', 'Hold · Clear saved', { cls: 'xs', holdText: 'Clearing…', title: 'Hold to clear saved questions & notes' }) : ''}
        ${poolDoneCnt > 0 ? holdBtnHTML('qbank-set', '↻ Hold · Reset set', { cls: 'xs', holdText: 'Resetting…', title: 'Hold to clear answers in this set' }) : ''}
      </span>
    </div>`;

    // Build Card + Right Side Score & Answer Sheet (or Thermal Receipt Summary)
    let workspaceHTML = '';
    const q = currentPool[idx];

    if (!q) {
      clearSetSummary();
      workspaceHTML = `<div class="empty-state">
        <h3>No matching questions</h3>
        <p>${ST.qbMode === 'saved' ? 'You have not saved any questions yet. Star a question while studying to collect it here.' : (ST.qbMode === 'wrong' ? 'Clean slate! Missed questions will automatically appear here for review.' : 'Try adjusting your search or clearing the active filters.')}</p>
        <button type="button" class="btn pri" id="emptyResetBtn">${ST.qbMode === 'study' ? 'Clear filters' : 'Go to Study mode'}</button>
      </div>`;
    } else if (setSummaryOpen && !isMockActive) {
      workspaceHTML = renderSetSummaryHTML(currentPool);
    } else {
      const {qCardHTML,isSolved}=questionHTML(q,idx,isMockActive,poolAllDone,ST,retrying,false);
      // Right sticky Score card + Circular Answer Sheet
      const mapAns = isMockActive ? ST.mock.ans : ST.ans;
      const doneCnt = isMockActive ? currentPool.filter(x => mapAns[x.id]).length : poolDoneCnt;
      const okCnt = isMockActive ? 0 : currentPool.filter(x => mapAns[x.id] === x.answer).length;
      const badCnt = isMockActive ? 0 : (doneCnt - okCnt);
      const pctNum = !isMockActive && doneCnt ? Math.round((okCnt / doneCnt) * 100) : null;
      const oBar = currentPool.length ? ((isMockActive ? doneCnt : okCnt) / currentPool.length) * 100 : 0;
      const xBar = currentPool.length ? (badCnt / currentPool.length) * 100 : 0;

      const recHTML = isMockActive ? '' : setPaceHTML(estimate)+readNext(currentPool);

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
            ${isMockActive ? '' : `<div class="sbs-row"><span>Incorrect / Revealed</span><b style="color:var(--no)">${badCnt}</b></div>`}
            <div class="sbs-row"><span>${isMockActive?'Answered':'Studied'}</span><b>${doneCnt} / ${currentPool.length}</b></div>
          </div>
          ${recHTML}
        </div>

        <div class="side-card">
          <div class="ans-sheet-head">
            <span class="ans-sheet-title">Answer sheet</span>
            <span class="ans-sheet-sub tnum">Q${q.id}</span>
          </div>
          <div class="ans-grid">${currentPool.map((item, i) => {
            const a = mapAns[item.id] || (!isMockActive && ST.revealed?.[item.id]?'?':'');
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
        <button type="button" class="btn pri" id="ftrNextBtn" ${idx >= currentPool.length - 1 && !poolAllDone ? 'disabled' : ''}>${idx >= currentPool.length - 1 && poolAllDone ? 'Summary ›' : 'Next ›'}</button>
      `;
    }

    // Preserve search box focus during live filtering
    const activeId = document.activeElement && document.activeElement.id;
    const selStart = activeId === 'qbSearchInput' ? document.activeElement.selectionStart : null;

    const isLocked = currentPool.length > 0 && !setSummaryOpen;
    root.innerHTML = `<div class="qb-page${isLocked ? ' qb-locked' : ''}${animate ? ' view-enter' : ''}">
      <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="qb-chrome">${heroHTML}${catStrip}<div class="qb-controls-line">${modeBar}${searchBar}</div>${fltCard}${mockBanner}${setMeta}</div>
      ${workspaceHTML}
    </div>`;

    if (activeId === 'qbSearchInput' && $('qbSearchInput')) {
      const inp = $('qbSearchInput');
      inp.focus();
      if (selStart !== null) { try { inp.setSelectionRange(selStart, selStart); } catch (_) {} }
    }
    if (isMockActive) startMockTimer();
    updateNavUI();
  }

  function revealDontKnow() {
    const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    if (isMock) return;
    const q = currentPool[ST.qbIdx];
    if (!q) return;
    if (ST.revealed?.[q.id] || (ST.ans[q.id] && !retrying[q.id])) return;
    ST.revealed = ST.revealed || {};
    delete retrying[q.id];
    delete openOpts[q.id];
    ST.revealed[q.id] = true;
    ST.wrongEver[q.id] = (ST.wrongEver[q.id] || 0) + 1;
    const y = $('viewRoot').scrollTop;
    saveState();
    render(false);
    $('viewRoot').scrollTop = y;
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
    const isRevealed = !!ST.revealed?.[q.id] && !chosen;
    const isRetrying = !!retrying[q.id] && !!chosen && chosen !== q.answer && ST.qbRetry && !ST.qbShowAns;
    const isSolved = ST.qbShowAns || isRevealed || (!!chosen && !isRetrying);
    if (isSolved) {
      // Smoothly toggle that individual option's explanation drawer!
      const optKeys = OPT_KEYS.filter(k => q.options && q.options[k] !== undefined);
      if (!openOpts[q.id]) openOpts[q.id] = new Set();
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
      if (ST.elim[q.id] && ST.elim[q.id][letter]) return;
      ST.elim[q.id] = ST.elim[q.id] || {};
      ST.elim[q.id][letter] = true;
      if (!chosen) {
        // Lock first-try wrong pick in ST.ans so score/receipt/stats never inflate to 100%
        ST.ans[q.id] = letter;
        ST.wrongEver[q.id] = (ST.wrongEver[q.id] || 0) + 1;
      }
      retrying[q.id] = true;
      lastTriedKey = `${q.id}:${letter}`;
      saveState();
      render(false);
      setTimeout(() => { lastTriedKey = null; }, 320);
      return;
    }

    if (isRetrying && letter === q.answer) {
      // Found the right answer on retry — reveal explanation, but keep first wrong pick in ST.ans!
      delete retrying[q.id];
      delete openOpts[q.id];
      const allDoneNow = currentPool.length > 0 && currentPool.every(qStudied);
      saveState();
      render(false);
      if (allDoneNow) toast('Set complete · tap Finish & summary');
      return;
    }

    const wasAllDone = currentPool.length > 0 && currentPool.every(qStudied);
    ST.ans[q.id] = letter;
    delete openOpts[q.id];
    if (letter !== q.answer) ST.wrongEver[q.id] = (ST.wrongEver[q.id] || 0) + 1;
    const allDoneNow = currentPool.length > 0 && currentPool.every(qStudied);
    saveState();
    render(false);

    if (allDoneNow && !wasAllDone) {
      if (ST.qbAutoNext && letter === q.answer) {
        clearTimeout(autoNextTimer);
        autoNextTimer = setTimeout(() => {
          if (ST.tab === 'sba' && ST.qbMode !== 'mock' && currentPool.every(qStudied)) openSetSummary();
        }, 650);
      } else {
        toast('Set complete · tap Finish & summary');
      }
      return;
    }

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
    if (!isMock && currentPool[cur]) delete retrying[currentPool[cur].id];
    if (isMock) ST.mock.idx = next; else ST.qbIdx = next;
    saveState();
    render(false);
    const vr = $('viewRoot');
    if (vr) vr.scrollTop = 0;
    document.querySelectorAll('.q-body,.q-main-pane,.q-exp-pane').forEach(el => { el.scrollTop = 0; });
  }

  function resetFiltersOnly() {
    clearSetSummary();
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
    unansSession = null;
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
    return '<b>Rubric check</b> · ตรวจคำสำคัญเท่านั้น เทียบเฉลยแล้วติ๊กเฉพาะเกณฑ์ที่ตอบถูก<ul>'+items.join('')+'</ul><strong data-verdict>Self-check · 0 / '+items.length+'</strong>';
  }
  function paperLinks(id) {
    const pm=n=>'https://pubmed.ncbi.nlm.nih.gov/'+n+'/';
    const tan=['Tan et al. · 2018',pm(30074188)];
    const papers={
      CRQ1:[tan],
      CRQ2:[['Related · PubMed search guide',pm('help')],['Related · Best Match',pm(30153250)]],
      CRQ3:[['Related · Guidelines 2.0',pm(24344144)]],
      CRQ4:[['Tomaszuk-Kazberuk et al. · 2012',pm(22718372)]],
      CRQ5:[['Related · MEDAL trial',pm(17113426)]],
      CRQ6:[['NEJM · Clinical image','https://www.nejm.org/doi/full/10.1056/NEJMicm1109272']],
      CRQ7:[['Retracted paper',pm(32450107)],['Retraction notice',pm(32511943)]],
      CRQ8:[['Related · Multiple testing','https://www.bmj.com/content/310/6973/170.abstract']],
      CRQ9:[['Asian Biomedicine · 2025','https://pmc.ncbi.nlm.nih.gov/articles/PMC12404654/']],
      CRQ10:[['Lv et al. · 2013','https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0075019']],
      CRQ11:[['Yang et al. · 2024',pm(38586590)],['FDA · Metformin label','https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/021574s032lbl.pdf']],
      CRQ12:[['Cochrane · Tuberculosis','https://www.cochrane.org/evidence/CD009913_fixed-dose-combinations-treating-pulmonary-tuberculosis'],['Cochrane · LDCT',pm(35921047)]],
      CRQ13:[['Related · Propensity scores',pm(21818162)],['Related · CHEERS 2022',pm(35081920)]],
      CRQ14:[tan]
    };
    return '<div class="paperLinks">'+(papers[id]||[]).map(([label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')+'</div>';
  }

  function renderCrqHub(animate) {
    const root = $('viewRoot');
    const allCrqs = DATA.crqs;
    const pastCrqs = allCrqs.filter(c => c.source_type === 'past');
    const predCrqs = allCrqs.filter(c => c.source_type === 'extra_pred');
    const allParts = allCrqs.flatMap(c => (c.subs || []).map(s => `${c.id}:${s.label}`));
    const writtenAll = allParts.filter(k => ST.crqDrafts[k]?.trim()).length;
    const completedSets = allCrqs.filter(c => (c.subs || []).length && c.subs.every(s => ST.crqDrafts[`${c.id}:${s.label}`]?.trim())).length;
    const crqRem = tabTimes().crqRem;

    let scopeList = allCrqs.slice();
    if (ST.crqScope === 'past') scopeList = pastCrqs;
    else if (ST.crqScope === 'pred') scopeList = predCrqs;

    const resumeCrq = allCrqs.find(c => c.id === ST.crqId)
      || allCrqs.find(c => (c.subs || []).some(s => !ST.crqDrafts[`${c.id}:${s.label}`]?.trim()))
      || allCrqs[0];
    const rSubs = resumeCrq ? (resumeCrq.subs || []) : [];
    const rDone = resumeCrq ? rSubs.filter(s => ST.crqDrafts[`${resumeCrq.id}:${s.label}`]?.trim()).length : 0;
    const rRem = Math.max(0, rSubs.length - rDone) * 4;
    const rPct = rSubs.length ? Math.round((rDone / rSubs.length) * 100) : 0;

    const scopeBar = `<div class="crq-top-bar">
      <div class="cat-strip">
        <button type="button" class="cat-pill${ST.crqScope === 'all' || ST.crqScope === 'fw' ? ' on' : ''}" data-crq-hub-scope="all"><span class="cdot" style="background:var(--accent)"></span><span>All CRQs</span><span class="ccnt">${allCrqs.length}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'past' ? ' on' : ''}" data-crq-hub-scope="past"><span class="cdot" style="background:var(--no)"></span><span>Past exams 72–77</span><span class="ccnt">${pastCrqs.length}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'pred' ? ' on' : ''}" data-crq-hub-scope="pred"><span class="cdot" style="background:var(--warn)"></span><span>Predicted 2569</span><span class="ccnt">${predCrqs.length}</span></button>
        <button type="button" class="cat-pill" data-crq-open-fw="1"><span class="cdot" style="background:var(--ok)"></span><span>6 Answer Frameworks</span></button>
      </div>
    </div>`;

    const cardsHTML = scopeList.map(c => {
      const subs = c.subs || [];
      const done = subs.filter(s => ST.crqDrafts[`${c.id}:${s.label}`]?.trim()).length;
      const pct = subs.length ? Math.round((done / subs.length) * 100) : 0;
      const rem = (subs.length - done) * 4;
      const statusCls = done === 0 ? '' : (done === subs.length ? ' ok' : ' warn');
      const statusTxt = done === 0 ? 'Not started' : (done === subs.length ? 'Complete' : 'In progress');
      return `<button type="button" class="hub-crq-card" data-crq-launch="${esc(c.id)}">
        <div class="hub-crq-top">
          <div class="hub-crq-tags">
            <span class="chip ${c.source_type === 'past' ? 'past' : 'extra'}">${esc(crqBadgeText(c))}</span>
            <span class="chip">Ch ${c.ch}</span>
            ${c.points_total ? `<span class="chip">${c.points_total} pts</span>` : ''}
          </div>
          <span class="hub-crq-stat${statusCls}">${statusTxt}</span>
        </div>
        <div class="hub-crq-title">${esc(c.id)} · ${esc(c.title)}</div>
        <div class="hub-crq-foot">
          <span class="hub-track"><i style="width:${pct}%"></i></span>
          <span class="hub-crq-meta tnum">${done}/${subs.length} parts · ${rem > 0 ? `${fmtDur(rem)} left` : 'Done'}</span>
        </div>
      </button>`;
    }).join('');

    root.innerHTML = `<div class="hub-wrap hub-crq-wrap${animate ? ' view-enter' : ''}">
      <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="hub-head">
        <div>
          <h1>CRQ Practice</h1>
          <p class="hub-sub">${allCrqs.length} written sets · ${allParts.length} sub-parts · ${pastCrqs.length} past (MDCU 72–77) · ${predCrqs.length} predicted</p>
        </div>
        <div class="hub-head-r">
          ${examCountdownPillHTML()}
          <span class="hero-pill"><span class="pdot"></span>${completedSets}/${allCrqs.length} sets · ${writtenAll}/${allParts.length} parts${crqRem > 0 ? ` · ${fmtDur(crqRem)} left` : ''}</span>
          ${(writtenAll > 0 || Object.keys(ST.crqOpen || {}).some(k => ST.crqOpen[k])) ? holdBtnHTML('crq', 'Hold · Reset CRQ', { cls: 'sm', holdText: 'Resetting…', title: 'Hold to clear all CRQ drafts & revealed answers' }) : ''}
        </div>
      </div>

      ${resumeCrq ? `<button type="button" class="hub-resume" data-crq-launch="${esc(resumeCrq.id)}">
        <div class="hub-resume-l">
          <span class="hub-eyebrow">${rDone > 0 && rDone < rSubs.length ? 'Continue drafting' : (rDone === rSubs.length && rSubs.length ? 'Review completed set' : 'Start drafting')} · ${esc(resumeCrq.id)}</span>
          <div class="hub-resume-t">${esc(resumeCrq.title)}</div>
          <div class="hub-resume-m">${rDone}/${rSubs.length} parts drafted${rRem > 0 ? ` · Est. ${fmtDur(rRem)} left` : ' · Complete'} · Ch ${resumeCrq.ch}</div>
          <span class="hub-track lg"><i style="width:${rPct}%"></i></span>
        </div>
        <span class="hub-arrow" aria-hidden="true">→</span>
      </button>` : ''}

      <button type="button" class="hub-fw-banner" data-crq-open-fw="1">
        <div>
          <b>6 Answer Frameworks</b>
          <span>Structured step-by-step golden templates for appraisal, search, prognosis, SR/MA, and HTA questions</span>
        </div>
        <span class="hub-fw-go">Open templates ›</span>
      </button>

      ${scopeBar}
      <div class="hub-crq-grid">${cardsHTML}</div>
    </div>`;
  }

  function crqCardHTML(cur,focus){
      const allOpen = (cur.subs || []).every(s => ST.crqOpen[`${cur.id}:${s.label}`]);
      const subsHTML = (cur.subs || []).map(s => {
        const key = `${cur.id}:${s.label}`;
        const open = !!ST.crqOpen[key];
        const saved=focus && !!spState()?.guides?.[key];
        return `<div class="sub-card${focus ? ' guided' : open ? ' open' : ''}" data-sub-card="${esc(key)}">
          <div class="sub-head">
            <div class="sub-q"><span class="chip accent" style="margin-right:6px">${esc(s.label)}</span>${linkGloss(esc(s.q))}${s.pts ? ` <span class="chip">${s.pts} pts</span>` : ''}</div>
            <div class="sub-head-acts">
              <button type="button" class="btn sm ghost" data-copy-ai-crq="${esc(cur.id)}" data-copy-ai-sub="${esc(s.label)}" title="Copy sub-question and answer">Copy</button>
              ${focus ? `<button type="button" class="btn sm" data-sp="flag-guide" aria-pressed="${saved}">${saved?'★ Saved':'☆ Save guide'}</button>` : `<button type="button" class="btn sm${open ? '' : ' pri'}" data-toggle-sub="${esc(key)}">${open ? 'Hide answer' : 'Show answer'}</button>`}
            </div>
          </div>
          ${focus ? `${guideText(s)}
            <details class="sp-more guide-full"><summary>เฉลยละเอียดและจุดให้คะแนน · 0</summary>
              <div class="guide-detail">${linkGloss(esc(s.model))}</div>
              <div class="sub-rubric"><b>จุดให้คะแนน</b><ul>${s.rubric.map(r=>`<li>${linkGloss(esc(r))}</li>`).join('')}</ul></div>
              ${s.trap?`<div class="sub-trap"><b>จุดที่มักพลาด</b> ${linkGloss(esc(s.trap))}</div>`:''}
            </details>
            <details class="sp-more guide-source"><summary>โจทย์เต็ม ภาพและแหล่งอ้างอิง</summary>
              <div>${paperLinks(cur.id)}<div class="crq-stem">${linkGloss(esc(cur.stem||''))}</div>${renderFigs(cur.imgs)}</div>
            </details>`:''}
          <div class="crq-write note-box">
            <label for="draft-${esc(key)}">Your answer</label>
            <textarea id="draft-${esc(key)}" rows="4" data-crq-draft="${esc(key)}" placeholder="Type your answer here…" aria-label="Your answer for ${esc(key)}">&#10;${esc(ST.crqDrafts[key] || '')}</textarea>
            <small>Autosaves in this browser</small>
            <button type="button" class="btn sm pri" data-check-draft>Check answer</button>
            <div class="sub-rubric" role="status" hidden></div>
          </div>
          ${focus ? '' : `<div class="sub-body-wrap"><div class="sub-body-inner"><div class="sub-body">
            <div>${linkGloss(esc(s.model || '').replace(/\n+/g, '<br><br>'))}</div>
            ${s.golden_4line ? `<div class="sub-golden"><b>4-Line Model Answer:</b> ${linkGloss(esc(s.golden_4line))} <button type="button" class="btn sm ghost" style="margin-left:6px" data-copy="${esc(s.golden_4line)}">Copy</button></div>` : ''}
            ${s.rubric && s.rubric.length ? `<div class="sub-rubric"><b>Scoring Rubric:</b><ul>${s.rubric.map(r => `<li>${linkGloss(esc(r))}</li>`).join('')}</ul></div>` : ''}
            ${s.trap ? `<div class="sub-trap"><b>Common Deduction:</b> ${linkGloss(esc(s.trap))}</div>` : ''}
          </div></div></div>`}
        </div>`;
      }).join('');

    const curEstMins = cur ? (cur.subs || []).filter(s => !ST.crqDrafts[`${cur.id}:${s.label}`]?.trim()).length * 4 : 0;
    const curHasProgress = cur ? (cur.subs || []).some(s => ST.crqDrafts[`${cur.id}:${s.label}`]?.trim() || ST.crqOpen[`${cur.id}:${s.label}`]) : false;
      return `<article class="crq-card">
        <div class="q-meta">
          <div class="q-meta-l">
            <span class="chip ${cur.source_type === 'past' ? 'past' : 'extra'}">${esc(crqBadgeText(cur))}</span>
            <span class="chip">Ch ${cur.ch}</span>
            ${cur.points_total ? `<span class="chip">${cur.points_total} pts</span>` : ''}
            <span ${focus?"hidden":""} class="chip" data-crq-est-cur="${esc(cur.id)}">${curEstMins > 0 ? `Est. ${fmtDur(curEstMins)} left` : 'Done'}</span>
          </div>
          <div class="q-meta-r">
            <button type="button" class="btn sm ghost" data-copy-ai-crq="${esc(cur.id)}" title="Copy CRQ and answers">Copy</button>
            <button type="button" class="btn sm" data-open-drw="${cur.ch}">Ch ${cur.ch} recap</button>
            ${focus ? '' : `${curHasProgress ? holdBtnHTML('crq-one:' + cur.id, 'Hold · Reset ' + cur.id, { cls: 'xs', holdText: 'Resetting…', title: 'Hold to clear drafts and revealed answers for ' + cur.id }) : ''}<button type="button" class="btn sm" id="crqToggleAllBtn" data-all-open="${allOpen ? '1' : '0'}">${allOpen ? 'Hide all' : 'Show all'}</button>`}
          </div>
        </div>
        <h2 style="font-family:var(--display-font);font-size:20px;margin:4px 0 8px">${esc(cur.id)} · ${esc(cur.title)}</h2>
        ${focus ? '' : `${paperLinks(cur.id)}
        <div class="crq-stem">${linkGloss(esc(cur.stem || ''))}</div>
        ${renderFigs(cur.imgs)}`}
        ${subsHTML}
      </article>`;
  }
  function renderCrq(animate) {
    if (ST.crqView === 'hub') {
      renderCrqHub(animate);
      return;
    }
    const root = $('viewRoot');
    const pastCnt = DATA.crqs.filter(c => c.source_type === 'past').length;
    const predCnt = DATA.crqs.filter(c => c.source_type === 'extra_pred').length;

    const crqRem = tabTimes().crqRem;
    const pills = `<div class="crq-top-bar">
      <div class="cat-strip">
        <button type="button" class="hub-back-btn" id="crqToHubBtn" title="Back to CRQ overview">‹ Overview</button>
        <button type="button" class="cat-pill${ST.crqScope === 'all' ? ' on' : ''}" data-crq-scope="all"><span class="cdot" style="background:var(--accent)"></span><span>All CRQs</span><span class="ccnt">${DATA.crqs.length}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'past' ? ' on' : ''}" data-crq-scope="past"><span class="cdot" style="background:var(--no)"></span><span>Past exams 72–77</span><span class="ccnt">${pastCnt}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'pred' ? ' on' : ''}" data-crq-scope="pred"><span class="cdot" style="background:var(--warn)"></span><span>Predicted 2569</span><span class="ccnt">${predCnt}</span></button>
        <button type="button" class="cat-pill${ST.crqScope === 'fw' ? ' on' : ''}" data-crq-scope="fw"><span class="cdot" style="background:var(--ok)"></span><span>6 Answer Frameworks</span></button>
      </div>
      <div class="crq-meta-pills">
        <span class="hero-pill" data-crq-est-total title="Estimated time remaining (4 min per unanswered sub-part)"><span class="pdot"></span>${crqRem > 0 ? `Est. ${fmtDur(crqRem)} left` : 'All done'}</span>
        ${examCountdownPillHTML()}
      </div>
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
      body=crqCardHTML(cur,false);
    }

    root.innerHTML = `<div class="crq-wrap${animate ? ' view-enter' : ''}"><div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>${pills}${selRow}${body}</div>`;
  }

  /* ============================================================
     TAB 4: RAPID REVIEW (High-Yield Association Sheet)
     ============================================================ */
  function rapidRowsHTML(items){return items.map(it => {
              const isRev = rrRevealed.has(it.id);
              return `<div class="rr-row${isRev ? ' revealed' : ''}" id="rr_${esc(it.id)}" data-rr-row="${esc(it.id)}">
                <div class="rr-clue-cell">
                  <div class="rr-clue">${linkGloss(it.clue || '')}</div>
                  <div class="rr-clue-meta">
                    ${it.hy ? `<span class="rr-hy-tag">High-yield</span>` : ''}
                    <button type="button" class="rr-ch-btn" data-open-drw="${it.ch}" title="Open Chapter ${it.ch} Quick Recap">Ch ${it.ch}</button>
                    <button type="button" class="rr-copy-btn" data-rr-copy="${esc(it.id)}" title="Copy item">Copy</button>
                  </div>
                </div>
                <div class="rr-ans-cell" data-rr-reveal="${esc(it.id)}">
                  <div class="rr-ans-inner">
                    <div class="rr-ans">${linkGloss(esc(it.ans || ''))}</div>
                    ${it.why ? `<div class="rr-why">${linkGloss(esc(it.why))}</div>` : ''}
                  </div>
                  <span class="rr-mask-pill">Tap to reveal</span>
                </div>
              </div>`;
            }).join('')}
  function renderRapid(animate) {
    const root = $('viewRoot');
    const activeEl = document.activeElement;
    const activeId = activeEl ? activeEl.id : '';
    const selStart = (activeId === 'rrSearchInput' && activeEl) ? activeEl.selectionStart : null;

    const q = (ST.rrSearch || '').trim().toLowerCase();
    const fmBlocks = RR_DATA.formulas_cutoffs || [];
    const secs = RR_DATA.sections || [];
    const fmTotal = fmBlocks.reduce((s, b) => s + (b.items || []).length, 0);

    const matchItem = it => {
      if (ST.rrHyOnly && !it.hy) return false;
      if (!q) return true;
      const hay = `${it.clue || ''} ${it.ans || ''} ${it.why || ''} ch${it.ch}`.toLowerCase();
      return hay.includes(q);
    };

    const matchFm = f => {
      if (!q) return true;
      return `${f.name || ''} ${f.eq || ''} ${f.cue || ''}`.toLowerCase().includes(q);
    };

    const scopeList = ST.rrHyOnly ? RR_ALL.filter(x => x.hy) : RR_ALL;
    const scanMins = scopeList.length * (10 / 60);

    const catPills = [
      { id: 'all', label: `All (${scopeList.length})` },
      { id: 'formulas', label: `Formulas & Cutoffs (${fmTotal})` },
      ...secs.map(s => {
        const cnt = (s.items || []).filter(it => !ST.rrHyOnly || it.hy).length;
        return { id: s.id, label: `${s.title.split(' (')[0]} (${cnt})` };
      })
    ].map(c => `<button type="button" class="pill-btn${ST.rrCat === c.id ? ' on' : ''}" data-rr-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('');

    let fmHTML = '';
    if (ST.rrCat === 'all' || ST.rrCat === 'formulas') {
      const filteredBlocks = fmBlocks.map(b => ({
        group: b.group,
        ch: b.ch,
        items: (b.items || []).filter(matchFm)
      })).filter(b => b.items.length > 0);

      if (filteredBlocks.length) {
        const isCollapsed = ST.rrCat === 'all' && ST.rrFmClosed && !q;
        const shownFmCnt = filteredBlocks.reduce((s, b) => s + b.items.length, 0);
        fmHTML = `<section class="rr-fm-sec${isCollapsed ? ' collapsed' : ''}" id="rrFmSec">
          <div class="rr-fm-hdr" id="rrFmToggle" role="button" tabindex="0" aria-expanded="${!isCollapsed}">
            <h2><span>Master Formulas &amp; Exam Cutoffs</span><span class="chip">${shownFmCnt} rules</span></h2>
            <span class="chip">${isCollapsed ? 'Show ▼' : 'Collapse ▲'}</span>
          </div>
          <div class="rr-fm-grid">
            ${filteredBlocks.map(b => `<div class="rr-fm-card">
              <div class="rr-fm-card-h">
                <span>${esc(b.group)}</span>
                <button type="button" class="rr-ch-btn" data-open-drw="${b.ch}">Ch ${b.ch}</button>
              </div>
              ${b.items.map(f => `<div class="rr-fm-row">
                <div class="rr-fm-nm">${esc(f.name)}</div>
                <div class="rr-fm-eq">${esc(f.eq)}</div>
                ${f.cue ? `<div class="rr-fm-cue">${linkGloss(esc(f.cue))}</div>` : ''}
              </div>`).join('')}
            </div>`).join('')}
          </div>
        </section>`;
      }
    }

    let secsHTML = '';
    let shownIds = [];
    if (ST.rrCat !== 'formulas') {
      const activeSecs = ST.rrCat === 'all' ? secs : secs.filter(s => s.id === ST.rrCat);
      secsHTML = activeSecs.map(s => {
        const items = (s.items || []).filter(matchItem);
        if (!items.length) return '';
        items.forEach(it => shownIds.push(it.id));
        return `<section class="rr-sec" data-rr-sec="${esc(s.id)}">
          <div class="rr-sec-hdr">
            <div>
              <h2><span>${esc(s.title)}</span>${s.badge ? `<span class="chip accent">${esc(s.badge)}</span>` : ''}</h2>
              ${s.sub ? `<div class="rr-sec-sub">${esc(s.sub)}</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="chip">${items.length} terms</span>
            </div>
          </div>
          <div class="rr-col-hdr">
            <div>Exam Stem Clue · Trigger Keyword</div>
            <div>Instant Answer · Differentiator &amp; Trap</div>
          </div>
          <div class="rr-list">
            ${rapidRowsHTML(items)}
          </div>
        </section>`;
      }).join('');
    }

    const emptyHTML = (!fmHTML && !secsHTML)
      ? `<div class="sec-card" style="text-align:center;padding:32px 18px;color:var(--muted)">
          <div style="font-size:15px;font-weight:650;color:var(--ink);margin-bottom:6px">No matching Rapid Review items</div>
          <div style="font-size:13px;margin-bottom:12px">Try clearing your search or turning off the High-yield filter.</div>
          <button type="button" class="btn sm pri" id="rrClearAllFltBtn">Reset Rapid Review filters</button>
        </div>`
      : '';

    root.innerHTML = `<div class="rr-wrap${ST.rrCover ? ' rr-covered' : ''}${animate ? ' view-enter' : ''}" id="rrWrap">
      <div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="rr-head">
        <div>
          <h1>Rapid Review</h1>
          <p class="rr-sub">High-yield keyword associations &amp; master cutoffs · Scan trigger words → lock in the answer</p>
        </div>
        <div class="rr-head-r">
          ${examCountdownPillHTML()}
          <span class="hero-pill" title="Estimated quick-scan time"><span class="pdot"></span>Quick scan ${fmtDur(scanMins)}</span>
          <span class="chip accent">${scopeList.length} terms</span>
        </div>
      </div>

      <div class="rr-toolbar">
        <div class="rr-ctrl-top">
          <div class="rr-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input type="search" id="rrSearchInput" placeholder="Search keywords, biases, formulas..." value="${esc(ST.rrSearch || '')}" autocomplete="off">
            ${ST.rrSearch ? `<button type="button" class="xbtn" id="rrSearchClr" aria-label="Clear filter">✕</button>` : ''}
          </div>
          <div class="rr-toggles">
            <button type="button" class="btn sm${ST.rrCover ? ' pri' : ''}" id="rrCoverBtn" aria-pressed="${!!ST.rrCover}" title="Active recall: hide answers and tap any row to reveal (Shortcut: C)">${ST.rrCover ? 'Answers covered' : 'Cover answers'}</button>
            <button type="button" class="btn sm${ST.rrCover && rrRevealed.size ? '' : ' hide'}" id="rrRecoverBtn">Re-cover (${rrRevealed.size})</button>
            <button type="button" class="btn sm${ST.rrHyOnly ? ' pri' : ''}" id="rrHyBtn" aria-pressed="${!!ST.rrHyOnly}">${ST.rrHyOnly ? 'High-yield only' : 'All yields'}</button>
          </div>
        </div>
        <div class="rr-cats">${catPills}</div>
      </div>

      ${fmHTML}
      ${secsHTML}
      ${emptyHTML}
    </div>`;

    if (activeId === 'rrSearchInput' && $('rrSearchInput')) {
      const inp = $('rrSearchInput');
      inp.focus();
      if (selStart !== null) { try { inp.setSelectionRange(selStart, selStart); } catch (_) {} }
    }
  }

  /* ============================================================
     MODALS, SETTINGS (MDCU AC), DRAWER, COMMAND PALETTE
     ============================================================ */
  function openModal(html) {
    $('modalSheet').innerHTML = html;
    formatMath($('modalSheet'));
    $('modalScrim').classList.add('open');
    $('modalScrim').setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    clearTimeout(holdTimer);
    if (document.activeElement && $('modalScrim').contains(document.activeElement)) document.activeElement.blur();
    $('modalScrim').classList.remove('open');
    $('modalScrim').setAttribute('aria-hidden', 'true');
  }

  /* ============================================================
     GRANULAR HOLD-TO-RESET + GLOBAL UNDO ENGINE
     ============================================================ */
  function holdBtnHTML(scope, label, opts = {}) {
    const cls = opts.cls || 'sm';
    const holdText = opts.holdText || 'Keep holding…';
    const ms = opts.ms || (scope === 'all' ? 1400 : 950);
    const disabled = opts.disabled ? ' disabled' : '';
    const title = opts.title ? ` title="${esc(opts.title)}"` : '';
    return `<button type="button" class="hold-btn ${cls}" data-hold-reset="${esc(scope)}" data-hold-ms="${ms}"${disabled}${title}><span class="hold-lbl">${label}</span><span class="hold-ov" aria-hidden="true">${holdText}</span></button>`;
  }

  function getResetStats() {
    const readCnt = DATA.lessons.filter(l => ST.readChs[l.id]).length;
    const ansCnt = Object.keys(ST.ans || {}).filter(k => ST.ans[k]).length;
    const wrongCnt = Object.keys(ST.wrongEver || {}).filter(k => ST.wrongEver[k]).length;
    const revCnt = Object.keys(ST.revealed || {}).filter(k => ST.revealed[k]).length;
    const miscQb = Object.keys(ST.elim || {}).length + Object.keys(ST.struck || {}).length + Object.keys(ST.hints || {}).length;
    const qbHas = (ansCnt + wrongCnt + revCnt + miscQb) > 0;
    const sp = ST.sprint;
    const spDone = sp ? Object.keys(sp.done || {}).length : 0;
    const spRd = sp ? (sp.redrill || []).length : 0;
    const mk = ST.mock;
    const savedCnt = Object.keys(ST.saved || {}).filter(k => ST.saved[k]).length;
    const notesCnt = Object.keys(ST.notes || {}).filter(k => (ST.notes[k] || '').trim()).length;
    const allCrqParts = DATA.crqs.flatMap(c => (c.subs || []).map(s => `${c.id}:${s.label}`));
    const crqDraftCnt = allCrqParts.filter(k => ST.crqDrafts[k]?.trim()).length;
    const crqOpenCnt = Object.keys(ST.crqOpen || {}).filter(k => ST.crqOpen[k]).length;
    const rrCnt = Object.keys(ST.rrChecked || {}).filter(k => ST.rrChecked[k]).length;
    const hlCnt = allHighlightsFlat().length;
    return {
      lessons: {
        title: 'Lessons',
        has: readCnt > 0,
        detail: readCnt > 0 ? `${readCnt} / ${DATA.lessons.length} chapters read` : 'No chapters marked'
      },
      qbank: {
        title: 'QBank Answers',
        has: qbHas,
        detail: qbHas
          ? (ansCnt > 0 ? `${ansCnt}/${DATA.qbank.length} answered${wrongCnt ? ` · ${wrongCnt} wrong` : ''}` : (wrongCnt > 0 ? `${wrongCnt} wrong recorded` : 'Attempts / hints saved'))
          : 'No answers yet (keeps Saved & Notes)'
      },
      sprint: {
        title: 'Exam Sprint',
        has: !!sp,
        detail: sp ? `${spDone} done${spRd ? ` · ${spRd} re-drill` : ''}` : 'Not active'
      },
      mock: {
        title: 'Mock Exam',
        has: !!mk,
        detail: mk ? (mk.done ? 'Last score saved' : `${Object.keys(mk.ans || {}).length}/${(mk.ids || []).length} in progress`) : 'No session'
      },
      saved_notes: {
        title: 'Saved & Notes',
        has: (savedCnt + notesCnt) > 0,
        detail: (savedCnt + notesCnt) > 0 ? `${savedCnt} saved · ${notesCnt} note${notesCnt === 1 ? '' : 's'}` : 'None saved'
      },
      crq: {
        title: 'CRQ Practice',
        has: (crqDraftCnt + crqOpenCnt) > 0,
        detail: (crqDraftCnt + crqOpenCnt) > 0 ? `${crqDraftCnt}/${allCrqParts.length} drafted${crqOpenCnt ? ` · ${crqOpenCnt} revealed` : ''}` : 'No drafts yet'
      },
      rapid: {
        title: 'Rapid Review',
        has: rrCnt > 0,
        detail: rrCnt > 0 ? `${rrCnt} / ${RR_ALL.length} checked` : 'None checked'
      },
      highlights: {
        title: 'Highlights',
        has: hlCnt > 0,
        detail: hlCnt > 0 ? `${hlCnt} highlight${hlCnt === 1 ? '' : 's'}` : 'None yet'
      }
    };
  }

  let modalKind = '';
  let activeHoldBtn = null;
  let holdStartX = 0;
  let holdStartY = 0;
  let holdStartAt = 0;
  let holdFired = false;

  function hideUndoBar() {
    const bar = $('undoBar');
    if (bar) {
      bar.classList.remove('open');
      bar.setAttribute('aria-hidden', 'true');
    }
  }

  function showUndoBar(label) {
    const bar = $('undoBar');
    if (!bar) return;
    bar.innerHTML = `<div class="undo-float-inner"><span class="ut">${esc(label)}</span><button type="button" class="btn sm pri" id="undoResetBtn">Undo</button><span class="ubar"></span></div>`;
    bar.classList.add('open');
    bar.setAttribute('aria-hidden', 'false');
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      undoBackup = null;
      hideUndoBar();
    }, 6000);
  }

  function performScopedReset(scope) {
    const wasModalOpen = $('modalScrim')?.classList.contains('open');
    const prevModalKind = wasModalOpen ? modalKind : '';
    const prevModalScroll = $('modalSheet') ? $('modalSheet').scrollTop : 0;

    undoBackup = JSON.parse(JSON.stringify(ST));
    let label = 'Progress cleared';

    if (scope === 'lessons') {
      ST.readChs = {};
      label = 'Lessons read progress cleared';
    } else if (scope === 'qbank') {
      clockItem=null; ST.qPace={};
      ST.ans = {};
      ST.elim = {};
      ST.struck = {};
      ST.wrongEver = {};
      ST.hints = {};
      ST.revealed = {};
      ST.qbIdx = 0;
      ST.qbSummaryOpen = false;
      shuffledOrder = null;
      unansSession = null;
      retrying = {};
      openOpts = {};
      setSummaryOpen = false;
      printedReceiptSig = '';
      label = 'QBank answers cleared (Saved & Notes kept)';
    } else if (scope === 'qbank-set') {
      if (!currentPool.length) { undoBackup = null; return; }
      clearSetSummary();
      retrying = {};
      printedReceiptSig = '';
      clockItem=null;
      currentPool.forEach(item => {
        if(ST.qPace)delete ST.qPace[item.id];
        delete ST.ans[item.id];
        delete ST.elim[item.id];
        delete ST.struck[item.id];
        delete ST.hints[item.id];
        if (ST.revealed) delete ST.revealed[item.id];
        delete openOpts[item.id];
      });
      ST.qbIdx = 0;
      label = `Reset ${currentPool.length} question${currentPool.length === 1 ? '' : 's'} in this set`;
    } else if (scope === 'sprint') {
      if (ST.sprint?.id) try { localStorage.removeItem(STORE_KEY + '.sprint.' + ST.sprint.id); } catch {}
      const wasInSprint = ST.tab === 'sba' && ST.sprint?.on && !ST.sprint.all;
      delete ST.sprint;
      if (wasInSprint) {
        ST.qbView = 'hub';
        setSummaryOpen = false;
        ST.qbSummaryOpen = false;
      }
      label = 'Exam Sprint cleared';
    } else if (scope === 'sprint-restart') {
      if (ST.sprint?.id) try { localStorage.removeItem(STORE_KEY + '.sprint.' + ST.sprint.id); } catch {}
      spStart(true);
      showUndoBar('Exam Sprint restarted');
      return;
    } else if (scope === 'mock') {
      clearInterval(mockTick);
      ST.mock = null;
      label = 'Mock exam cleared';
    } else if (scope === 'saved_notes') {
      ST.saved = {};
      ST.notes = {};
      label = 'Saved questions & notes cleared';
    } else if (scope === 'crq') {
      ST.crqDrafts = {};
      ST.crqOpen = {};
      label = 'CRQ drafts & progress cleared';
    } else if (scope.startsWith('crq-one:')) {
      const cid = scope.slice(8);
      const prefix = cid + ':';
      Object.keys(ST.crqDrafts || {}).forEach(k => { if (k.startsWith(prefix)) delete ST.crqDrafts[k]; });
      Object.keys(ST.crqOpen || {}).forEach(k => { if (k.startsWith(prefix)) delete ST.crqOpen[k]; });
      label = `${cid} progress cleared`;
    } else if (scope === 'rapid') {
      ST.rrChecked = {};
      rrRevealed.clear();
      label = 'Rapid Review checks cleared';
    } else if (scope === 'highlights') {
      ST.highlights = {};
      hideHlPop();
      updateHlHeaderUI();
      label = 'All highlights cleared';
    } else if (scope === 'hl-page') {
      const ctx = getHighlightContext();
      const store = ensureHlStore();
      if (ctx) delete store[ctx.scope];
      hideHlPop();
      updateHlHeaderUI();
      label = 'Page highlights cleared';
    } else if (scope === 'all') {
      clearInterval(mockTick);
      if (ST.sprint?.id) try { localStorage.removeItem(STORE_KEY + '.sprint.' + ST.sprint.id); } catch {}
      ST = defaultState();
      shuffledOrder = null;
      unansSession = null;
      retrying = {};
      openOpts = {};
      rrRevealed.clear();
      setSummaryOpen = false;
      printedReceiptSig = '';
      hideHlPop();
      updateHlHeaderUI();
      label = 'All progress cleared';
    }

    saveState();
    render(false);
    applyHighlights();
    updateHlHeaderUI();

    if (prevModalKind === 'settings') {
      openSettings(prevModalScroll);
    } else if (prevModalKind === 'highlights') {
      openHighlightsModal();
    } else if (prevModalKind === 'toc') {
      openMobileToc();
    } else if (prevModalKind === 'sprint' && scope === 'sprint') {
      closeModal();
    }

    showUndoBar(label);
  }

  function openSettings(restoreScroll) {
    const curPal = document.documentElement.getAttribute('data-palette') || 'paper';
    const curTheme = localStorage.getItem('mdcu_ebm_v2_theme') || 'light';
    const curTs = document.documentElement.getAttribute('data-tsize') || '1';
    const curFn = document.documentElement.getAttribute('data-font') || 'sans';
    const rs = getResetStats();
    const resetOrder = ['lessons', 'qbank', 'sprint', 'mock', 'saved_notes', 'crq', 'highlights'];
    const resetRowsHTML = resetOrder.map(k => {
      const it = rs[k];
      return `<div class="reset-row${it.has ? '' : ' empty'}">
        <div class="reset-row-info">
          <span class="reset-row-t">${esc(it.title)}</span>
          <span class="reset-row-s">${esc(it.detail)}</span>
        </div>
        ${holdBtnHTML(k, 'Hold to reset', { cls: 'sm', holdText: 'Keep holding…', disabled: !it.has })}
      </div>`;
    }).join('');
    modalKind = 'settings';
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
        <div class="row"><span class="kk"><kbd>1</kbd>–<kbd>5</kbd> / <kbd>A</kbd>–<kbd>E</kbd></span><span>Answer or toggle choice explanation</span></div>
        <div class="row"><span class="kk"><kbd>0</kbd></span><span>Don’t know · reveal answer &amp; explanation</span></div>
        <div class="row"><span class="kk"><kbd>R</kbd></span><span>Toggle chapter Quick Recap drawer</span></div>
        <div class="row"><span class="kk"><kbd>←</kbd><kbd>→</kbd></span><span>Previous / next question (Enter in Sprint)</span></div>
        <div class="row"><span class="kk"><kbd>H</kbd> <kbd>S</kbd></span><span>Toggle hint / save question</span></div>
        <div class="row"><span class="kk"><kbd>C</kbd></span><span>Cover / reveal answers in Rapid Review</span></div>
        <div class="row"><span class="kk"><kbd>M</kbd></span><span>Toggle quick highlighter pen</span></div>
        <div class="row"><span class="kk"><kbd>ESC</kbd></span><span>Close dialog, popover, or image</span></div>
      </div>
      <div class="set-sub">Reset Progress</div>
      <div class="reset-hint">Hold any button to reset · Undo available for 6 seconds</div>
      <div class="reset-list">${resetRowsHTML}</div>
      <div class="reset-all-wrap">
        <div class="hold-box" id="resetHoldBox">
          <button type="button" class="hold" id="resetHoldBtn" data-hold-reset="all" data-hold-ms="1400">
            <span class="hold-lbl">Hold to reset all progress</span>
            <span class="hold-ov" aria-hidden="true">Keep holding…</span>
          </button>
        </div>
      </div>
    `);
    if (typeof restoreScroll === 'number' && $('modalSheet')) {
      $('modalSheet').scrollTop = restoreScroll;
    }
  }

  function openMobileToc() {
    const lesRem = tabTimes(ST.fastOnly).lesRem;
    const lesEstTxt = lesRem > 0 ? `${fmtDur(lesRem)} left` : 'All read';
    const lesEstTitle = ST.fastOnly ? 'Estimated reading time remaining (high-yield chapters)' : 'Estimated reading time remaining';
    const totalReadCnt = DATA.lessons.filter(x => ST.readChs[x.id]).length;
    modalKind = 'toc';
    openModal(`
      <div class="sheet-head"><h3>Chapters (0–14)</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <div class="rail-sub-row" style="margin-bottom:9px"><button type="button" class="rail-toggle${ST.fastOnly ? ' on' : ''}" id="mobFastToggleBtn">${ST.fastOnly ? 'High-yield only (9 ch)' : 'Showing all 15 chapters'}</button><span class="rail-est" title="${lesEstTitle}">${lesEstTxt}</span></div>
      ${totalReadCnt > 0 ? `<div class="rail-reset-row" style="margin:0 0 9px;padding:7px 0;border-top:none;border-bottom:1px solid var(--line)"><span>${totalReadCnt}/${DATA.lessons.length} chapters read</span>${holdBtnHTML('lessons', 'Hold · Reset read', { cls: 'xs', holdText: 'Resetting…' })}</div>` : ''}
      <div>${railListHTML()}</div>
    `);
  }

  function openGridModal() {
    const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
    const mapAns = isMock ? ST.mock.ans : ST.ans;
    const curIdx = isMock ? ST.mock.idx : ST.qbIdx;
    const doneCnt = currentPool.filter(x => isMock ? mapAns[x.id] : qStudied(x)).length;
    const okCnt = isMock ? 0 : currentPool.filter(x => mapAns[x.id] === x.answer).length;
    openModal(`
      <div class="sheet-head"><h3>Answer Sheet (${currentPool.length})</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:10px;display:flex;justify-content:space-between">
        <span>${isMock?'Answered':'Studied'} ${doneCnt} / ${currentPool.length}</span>
        ${isMock ? '' : `<span>Accuracy: <b style="color:var(--ink)">${doneCnt ? Math.round(okCnt / doneCnt * 100) + '%' : '—'}</b></span>`}
      </div>
      ${isMock?'':setPaceHTML(setEstimate(currentPool))+readNext(currentPool)}
      <div class="ans-grid" style="max-height:58vh">${currentPool.map((item, i) => {
        const a = mapAns[item.id] || (!isMock && ST.revealed?.[item.id]?'?':'');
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
    formatMath($('drawerBody'));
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
      let rrHits = 0;
      for (const it of RR_ALL) {
        const plainClue = (it.clue || '').replace(/<[^>]+>/g, '');
        const hay = `${plainClue} ${it.ans || ''} ${it.why || ''}`.toLowerCase();
        if (hay.includes(q)) {
          out.push(`<button type="button" class="cmd-row" data-cmd-rr="${esc(it.id)}"><div class="cmd-row-main"><div class="cmd-row-t">${esc(it.ans)}</div><div class="cmd-row-s">${esc(plainClue.slice(0, 82))}</div></div><span class="chip accent">Rapid</span></button>`);
          if (++rrHits >= 8) break;
        }
      }
      let hlHits = 0;
      for (const item of allHighlightsFlat()) {
        if (`${item.text} ${item.label || ''}`.toLowerCase().includes(q)) {
          out.push(`<button type="button" class="cmd-row" data-cmd-hl="${esc(item.id)}" data-cmd-hl-scope="${esc(item.scope)}"><div class="cmd-row-main"><div class="cmd-row-t">${esc(item.text.slice(0, 80))}</div><div class="cmd-row-s">${esc(item.label || item.scope)}</div></div><span class="chip">Highlight</span></button>`);
          if (++hlHits >= 6) break;
        }
      }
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
    const isMob = window.innerWidth <= 860;
    const topMin = isMob ? 58 : 12;
    const botRes = isMob ? (document.querySelector('#quizFtr:not(.hide)') ? 124 : 72) : 12;
    const r = el.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    let left = r.left + r.width / 2 - pr.width / 2;
    left = Math.max(12, Math.min(window.innerWidth - pr.width - 12, left));
    let top = r.top - pr.height - 8;
    if (top < topMin) top = r.bottom + 8;
    if (top + pr.height > window.innerHeight - botRes) top = Math.max(topMin, window.innerHeight - pr.height - botRes);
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
    formatMath(pop);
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
     TEXT HIGHLIGHTER SYSTEM (Persistent across Lessons, QBank, CRQ, Rapid Review)
     ============================================================ */
  const HL_COLORS = [
    { id: 'yellow', label: 'Yellow' },
    { id: 'green',  label: 'Green' },
    { id: 'blue',   label: 'Blue' },
    { id: 'pink',   label: 'Pink' }
  ];
  const HL_SKIP_SEL = 'script,style,button,input,textarea,select,svg,kbd,.hl-skip,.ch-actions,.ch-foot-cta,.mob-toc-bar,.q-meta,.q-desk-nav,.crq-write,.rr-chk-cell,.rr-clue-meta,.rr-mask-pill,.rr-toolbar,.rr-head,.rr-sec-hdr,.rr-col-hdr,.rr-fm-hdr,.grp-filter,.exp-card-head,.sub-head .btn';
  let hlModalScope = 'page'; // page | all
  let hlModalColor = 'all';  // all | yellow | green | blue | pink
  let hlClearArm = '';       // '' | 'page' | 'all'
  let hlSavedRange = null;
  let hlEditTarget = null;   // { scope, id, el, gid }
  let hlSelTimer = null;
  let hlPointerDown = false;
  let hlPendingAuto = false;
  let hlLastPointerType = 'mouse';

  function ensureHlStore() {
    if (!ST.highlights || typeof ST.highlights !== 'object' || Array.isArray(ST.highlights)) ST.highlights = {};
    if (!HL_COLORS.some(c => c.id === ST.hlColor)) ST.hlColor = 'yellow';
    if (typeof ST.hlVisible !== 'boolean') ST.hlVisible = true;
    return ST.highlights;
  }

  function allHighlightsFlat() {
    const store = ensureHlStore();
    const out = [];
    Object.keys(store).forEach(sc => {
      const arr = store[sc];
      if (!Array.isArray(arr)) return;
      arr.forEach(it => { if (it && it.id && it.text) out.push(it); });
    });
    out.sort((a, b) => (b.at || 0) - (a.at || 0));
    return out;
  }

  function getHighlightContext() {
    if(spMode())return spContext();
    if (ST.tab === 'lessons') {
      const root = document.querySelector('#lessonPane .lesson-inner');
      if (!root) return null;
      const l = getLesson(ST.ch);
      return { scope: 'L:' + l.id, label: `Ch ${l.id} · ${l.title}`, root };
    }
    if (ST.tab === 'sba') {
      if (ST.qbView !== 'active' || setSummaryOpen || ST.qbMode === 'progress') return null;
      if (ST.qbMode === 'mock' && (!ST.mock || ST.mock.done)) return null;
      const root = document.querySelector('.q-card');
      const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
      const q = currentPool[isMock ? ST.mock.idx : ST.qbIdx];
      if (!root || !q) return null;
      return { scope: 'Q:' + q.id, label: `Q${q.id}${q.code ? ' (' + q.code + ')' : ''} · Ch ${q.ch}`, root };
    }
    if (ST.tab === 'crq') {
      if (ST.crqView !== 'active') return null;
      if (ST.crqScope === 'fw') {
        const root = document.querySelector('.crq-wrap');
        return root ? { scope: 'C:fw', label: 'CRQ Frameworks', root } : null;
      }
      const root = document.querySelector('.crq-card');
      const cur = DATA.crqs.find(c => c.id === ST.crqId);
      return (root && cur) ? { scope: 'C:' + cur.id, label: `${cur.id} · ${cur.title}`, root } : null;
    }
    if (ST.tab === 'rapid') {
      const root = $('rrWrap');
      return root ? { scope: 'RR', label: 'Rapid Review', root } : null;
    }
    return null;
  }

  function updateHlHeaderUI() {
    ensureHlStore();
    document.body.classList.toggle('hl-hidden', ST.hlVisible === false);
    const total = allHighlightsFlat().length;
    const badge = $('hlBadge');
    const dot = $('hlPenDot');
    const btn = $('hlBtn');
    if (badge) {
      badge.textContent = String(total);
      badge.classList.toggle('hide', total === 0);
    }
    if (dot) {
      dot.dataset.c = ST.hlColor || 'yellow';
      dot.classList.toggle('hide', !ST.hlPen);
    }
    if (btn) {
      btn.classList.toggle('pen-on', !!ST.hlPen);
      btn.setAttribute('aria-pressed', String(!!ST.hlPen));
    }
  }

  function collectHighlightableNodes(root) {
    const nodes = [];
    const parts = [];
    let offset = 0;
    const isRrCovered = root.id === 'rrWrap' && root.classList.contains('rr-covered');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest(HL_SKIP_SEL)) return NodeFilter.FILTER_REJECT;
        if (isRrCovered && p.closest('.rr-row:not(.revealed) .rr-ans-cell')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walker.nextNode())) {
      const len = n.nodeValue.length;
      if (!len) continue;
      nodes.push({ node: n, start: offset, end: offset + len });
      parts.push(n.nodeValue);
      offset += len;
    }
    return { nodes, fullText: parts.join('') };
  }

  function unwrapHighlights(root) {
    const marks = root.querySelectorAll('mark.hl-mk');
    if (!marks.length) return;
    const parents = new Set();
    marks.forEach(mk => {
      const p = mk.parentNode;
      if (!p) return;
      parents.add(p);
      while (mk.firstChild) p.insertBefore(mk.firstChild, mk);
      p.removeChild(mk);
    });
    parents.forEach(p => { try { p.normalize(); } catch (_) {} });
  }

  function locateHighlightSpan(fullText, item) {
    const needle = item.text;
    if (!needle) return null;
    const hits = [];
    let from = 0;
    while (true) {
      const idx = fullText.indexOf(needle, from);
      if (idx === -1) break;
      hits.push(idx);
      from = idx + 1;
    }
    if (!hits.length) return null;
    if (hits.length === 1) return { start: hits[0], end: hits[0] + needle.length };
    const pre = item.prefix || '';
    const suf = item.suffix || '';
    let bestIdx = hits[0];
    let bestScore = -1;
    hits.forEach((pos, occ) => {
      let score = 0;
      const before = fullText.slice(Math.max(0, pos - pre.length), pos);
      for (let i = 1; i <= Math.min(before.length, pre.length); i++) {
        if (before[before.length - i] === pre[pre.length - i]) score += 2;
        else break;
      }
      const after = fullText.slice(pos + needle.length, pos + needle.length + suf.length);
      for (let i = 0; i < Math.min(after.length, suf.length); i++) {
        if (after[i] === suf[i]) score += 2;
        else break;
      }
      if (occ === item.occ) score += 1;
      if (score > bestScore) { bestScore = score; bestIdx = pos; }
    });
    return { start: bestIdx, end: bestIdx + needle.length };
  }

  function applyHighlights() {
    updateHlHeaderUI();
    const ctx = getHighlightContext();
    if (!ctx || !ctx.root) return;
    unwrapHighlights(ctx.root);
    const store = ensureHlStore();
    const items = store[ctx.scope];
    if (!Array.isArray(items) || !items.length) return;

    const { nodes, fullText } = collectHighlightableNodes(ctx.root);
    if (!nodes.length) return;

    // Resolve spans, newer highlights take precedence over older overlapping segments
    const located = [];
    items.forEach(it => {
      const sp = locateHighlightSpan(fullText, it);
      if (sp && sp.end > sp.start) located.push({ start: sp.start, end: sp.end, item: it });
    });
    if (!located.length) return;
    located.sort((a, b) => (a.item.at || 0) - (b.item.at || 0));

    let segs = [];
    located.forEach(cur => {
      const next = [];
      segs.forEach(ex => {
        if (ex.end <= cur.start || ex.start >= cur.end) {
          next.push(ex);
        } else {
          if (ex.start < cur.start) next.push({ start: ex.start, end: cur.start, item: ex.item });
          if (ex.end > cur.end) next.push({ start: cur.end, end: ex.end, item: ex.item });
        }
      });
      next.push(cur);
      segs = next;
    });
    segs.sort((a, b) => a.start - b.start);

    // Map segments onto individual text nodes and wrap from back to front
    const ops = [];
    let si = 0;
    for (let ni = 0; ni < nodes.length && si < segs.length; ni++) {
      const nd = nodes[ni];
      while (si < segs.length && segs[si].end <= nd.start) si++;
      let k = si;
      while (k < segs.length && segs[k].start < nd.end) {
        const s = Math.max(nd.start, segs[k].start) - nd.start;
        const e = Math.min(nd.end, segs[k].end) - nd.start;
        if (e > s) ops.push({ node: nd.node, start: s, end: e, item: segs[k].item });
        if (segs[k].end <= nd.end) k++;
        else break;
      }
    }

    for (let i = ops.length - 1; i >= 0; i--) {
      const op = ops[i];
      const node = op.node;
      if (!node.parentNode) continue;
      const val = node.nodeValue;
      if (op.start < 0 || op.end > val.length || op.end <= op.start) continue;
      let target = node;
      if (op.end < val.length) target.splitText(op.end);
      if (op.start > 0) target = target.splitText(op.start);
      const mk = document.createElement('mark');
      mk.className = 'hl-mk';
      mk.dataset.hlId = op.item.id;
      mk.dataset.hlScope = op.item.scope;
      mk.dataset.hlColor = op.item.color || 'yellow';
      target.parentNode.insertBefore(mk, target);
      mk.appendChild(target);
    }
  }

  function getSelectionOffsetsInRoot(range, root) {
    const { nodes, fullText } = collectHighlightableNodes(root);
    let selStart = -1;
    let selEnd = -1;
    for (const item of nodes) {
      const len = item.node.nodeValue.length;
      if (!len) continue;
      let s = 0, e = len;
      if (item.node === range.startContainer) {
        s = range.startOffset;
      } else {
        try { if (range.comparePoint(item.node, 0) < 0) continue; } catch (_) { continue; }
      }
      if (item.node === range.endContainer) {
        e = range.endOffset;
      } else {
        try { if (range.comparePoint(item.node, len) > 0) continue; } catch (_) { continue; }
      }
      if (e <= s) continue;
      if (selStart === -1) selStart = item.start + s;
      selEnd = item.start + e;
    }
    if (selStart < 0 || selEnd <= selStart) return null;
    // Trim leading/trailing whitespace so highlights look crisp
    while (selStart < selEnd && /\s/.test(fullText[selStart])) selStart++;
    while (selEnd > selStart && /\s/.test(fullText[selEnd - 1])) selEnd--;
    if (selEnd <= selStart) return null;
    const text = fullText.slice(selStart, selEnd);
    const prefix = fullText.slice(Math.max(0, selStart - 36), selStart);
    const suffix = fullText.slice(selEnd, selEnd + 36);
    let occ = 0, pos = 0;
    while ((pos = fullText.indexOf(text, pos)) !== -1 && pos < selStart) { occ++; pos += 1; }
    return { start: selStart, end: selEnd, text, prefix, suffix, occ, fullText };
  }

  function addHighlightFromRange(range, color) {
    const ctx = getHighlightContext();
    if (!ctx || !ctx.root || !range || range.collapsed) return false;
    const info = getSelectionOffsetsInRoot(range, ctx.root);
    if (!info || !info.text) return false;

    const store = ensureHlStore();
    const list = Array.isArray(store[ctx.scope]) ? store[ctx.scope].slice() : [];
    const useColor = HL_COLORS.some(c => c.id === color) ? color : (ST.hlColor || 'yellow');

    // Replace existing highlights completely contained inside or identical to the new range
    const kept = [];
    for (const ex of list) {
      const sp = locateHighlightSpan(info.fullText, ex);
      if (sp && sp.start >= info.start && sp.end <= info.end) continue;
      kept.push(ex);
    }

    const item = {
      id: 'hl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      scope: ctx.scope,
      label: ctx.label,
      color: useColor,
      text: info.text,
      prefix: info.prefix,
      suffix: info.suffix,
      occ: info.occ,
      at: Date.now()
    };
    kept.push(item);
    store[ctx.scope] = kept;
    ST.hlColor = useColor;
    ST.hlVisible = true;
    saveState();
    try { window.getSelection()?.removeAllRanges(); } catch (_) {}
    hlSavedRange = null;
    hideHlPop();
    applyHighlights();
    return true;
  }

  function recolorHighlight(scope, id, color) {
    const store = ensureHlStore();
    const list = store[scope];
    if (!Array.isArray(list)) return;
    const it = list.find(x => x.id === id);
    if (!it) return;
    it.color = color;
    ST.hlColor = color;
    saveState();
    applyHighlights();
    if (hlEditTarget && hlEditTarget.id === id) {
      document.querySelectorAll('#hlPop .hl-sw').forEach(b => b.classList.toggle('on', b.dataset.hlC === color));
    }
  }

  function removeHighlight(scope, id) {
    const store = ensureHlStore();
    const list = store[scope];
    if (!Array.isArray(list)) return;
    const next = list.filter(x => x.id !== id);
    if (next.length) store[scope] = next;
    else delete store[scope];
    saveState();
    hideHlPop();
    applyHighlights();
  }

  function hideHlPop() {
    const pop = $('hlPop');
    if (pop) {
      pop.classList.remove('show');
      pop.setAttribute('aria-hidden', 'true');
    }
    if (hlEditTarget && hlEditTarget.scope && hlEditTarget.id) {
      document.querySelectorAll(`mark.hl-mk.hl-active`).forEach(m => m.classList.remove('hl-active'));
    }
    hlEditTarget = null;
  }

  function positionHlPop(rect) {
    const pop = $('hlPop');
    if (!pop) return;
    if (window.innerWidth <= 860) {
      pop.style.left = '';
      pop.style.top = '';
      return;
    }
    const pr = pop.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - pr.width / 2;
    left = Math.max(12, Math.min(window.innerWidth - pr.width - 12, left));
    let top = rect.top - pr.height - 10;
    if (top < 60) top = rect.bottom + 10;
    if (top + pr.height > window.innerHeight - 14) top = Math.max(60, window.innerHeight - pr.height - 14);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function showHlPopForSelection(range) {
    const pop = $('hlPop');
    if (!pop || !range || range.collapsed) return;
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    hlEditTarget = null;
    hlSavedRange = range.cloneRange();
    const activeCol = ST.hlColor || 'yellow';
    pop.innerHTML = `
      ${HL_COLORS.map(c => `<button type="button" class="hl-sw${c.id === activeCol ? ' on' : ''}" data-hl-pick="${c.id}" data-hl-c="${c.id}" aria-label="Highlight ${c.label}" title="Highlight ${c.label}"></button>`).join('')}
      <span class="hl-sep" aria-hidden="true"></span>
      <button type="button" class="hl-act" data-hl-copy-sel="1" title="Copy selected text">Copy</button>
      <button type="button" class="hl-act${ST.hlPen ? ' on' : ''}" data-hl-pen-toggle="1" title="Quick highlighter pen (auto-highlight on select)">Pen${ST.hlPen ? ' · On' : ''}</button>
    `;
    pop.classList.add('show');
    pop.setAttribute('aria-hidden', 'false');
    positionHlPop(rect);
  }

  function showHlPopForMark(mk) {
    const pop = $('hlPop');
    if (!pop || !mk) return;
    const scope = mk.dataset.hlScope;
    const id = mk.dataset.hlId;
    const color = mk.dataset.hlColor || 'yellow';
    const glEl = mk.closest('.gl') || mk.querySelector('.gl');
    const gid = glEl ? glEl.dataset.gid : null;

    hideHlPop();
    hlSavedRange = null;
    hlEditTarget = { scope, id, el: mk, gid };
    document.querySelectorAll(`mark.hl-mk[data-hl-id="${CSS.escape(id)}"]`).forEach(m => m.classList.add('hl-active'));

    pop.innerHTML = `
      ${HL_COLORS.map(c => `<button type="button" class="hl-sw${c.id === color ? ' on' : ''}" data-hl-recolor="${c.id}" data-hl-c="${c.id}" aria-label="Change to ${c.label}" title="${c.label}"></button>`).join('')}
      <span class="hl-sep" aria-hidden="true"></span>
      ${gid ? `<button type="button" class="hl-act" data-hl-define="${esc(gid)}" title="Show glossary definition">Define</button>` : ''}
      <button type="button" class="hl-act danger" data-hl-del-cur="1" title="Remove highlight">Remove</button>
    `;
    pop.classList.add('show');
    pop.setAttribute('aria-hidden', 'false');
    positionHlPop(mk.getBoundingClientRect());
  }

  function evaluateSelection(fromPointerUp) {
    if ($('modalScrim').classList.contains('open') || $('cmdScrim').classList.contains('open')) return;
    const ctx = getHighlightContext();
    if (!ctx || !ctx.root) { if (!hlEditTarget) hideHlPop(); return; }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      if (!hlEditTarget) hideHlPop();
      return;
    }
    const txt = sel.toString().trim();
    if (!txt) { if (!hlEditTarget) hideHlPop(); return; }
    const range = sel.getRangeAt(0);
    const anc = range.commonAncestorContainer;
    const ancEl = anc.nodeType === 1 ? anc : anc.parentElement;
    if (!ancEl || !ctx.root.contains(ancEl)) {
      if (!hlEditTarget) hideHlPop();
      return;
    }
    if (ancEl.closest('input,textarea,select,button,.hl-pop')) return;

    const isTouch = hlLastPointerType === 'touch' || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 860);
    if (ST.hlPen && fromPointerUp && !isTouch) {
      if (addHighlightFromRange(range, ST.hlColor)) return;
    }
    showHlPopForSelection(range);
  }

  function jumpToHighlight(scope, id) {
    closeModal();
    closeCmd();
    if (ST.hlVisible === false) { ST.hlVisible = true; saveState(); }
    const flash = () => {
      const mk = document.querySelector(`mark.hl-mk[data-hl-id="${CSS.escape(id)}"]`);
      if (mk) {
        mk.scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.querySelectorAll(`mark.hl-mk[data-hl-id="${CSS.escape(id)}"]`).forEach(m => {
          m.classList.remove('hl-flash');
          void m.offsetWidth;
          m.classList.add('hl-flash');
        });
        return true;
      }
      return false;
    };

    if (scope.startsWith('L:')) {
      const ch = Number(scope.slice(2));
      if (ST.tab !== 'lessons' || ST.ch !== ch) openChapter(ch);
      setTimeout(() => {
        if (flash()) return;
        if (ch === 8) {
          openChapter(8, !viewingStatsGuide);
          if (!flash()) openChapter(8, !viewingStatsGuide);
          return;
        }
        if (ch === 14 && (ST.grpFilter !== 'ALL' || ST.qaDayFilter !== 'ALL')) {
          ST.grpFilter = 'ALL'; ST.qaDayFilter = 'ALL'; saveState(); render(false);
          setTimeout(flash, 40);
        }
      }, 60);
      return;
    }
    if (scope.startsWith('Q:')) {
      const qid = Number(scope.slice(2));
      if (ST.sprint?.on) ST.sprint.all = true;
      clearSetSummary();
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbView = 'active';
      ST.qbMode = 'study';
      ST.qbIdx = Math.max(0, qid - 1);
      saveState();
      render(true);
      setTimeout(() => {
        const mk = document.querySelector(`mark.hl-mk[data-hl-id="${CSS.escape(id)}"]`);
        if (mk) {
          const orow = mk.closest('.orow');
          if (orow && !orow.classList.contains('open')) orow.classList.add('open');
          flash();
        }
      }, 60);
      return;
    }
    if (scope === 'C:fw') {
      ST.tab = 'crq'; ST.crqView = 'active'; ST.crqScope = 'fw';
      saveState(); render(true);
      setTimeout(flash, 60);
      return;
    }
    if (scope.startsWith('C:')) {
      const cid = scope.slice(2);
      ST.tab = 'crq'; ST.crqView = 'active'; ST.crqScope = 'all'; ST.crqId = cid;
      saveState(); render(true);
      setTimeout(() => {
        const mk = document.querySelector(`mark.hl-mk[data-hl-id="${CSS.escape(id)}"]`);
        if (mk) {
          const sc = mk.closest('.sub-card');
          if (sc && !sc.classList.contains('open')) {
            const k = sc.dataset.subCard;
            if (k) { ST.crqOpen[k] = true; saveState(); }
            sc.classList.add('open');
          }
          flash();
        }
      }, 60);
      return;
    }
    if (scope === 'RR') {
      ST.tab = 'rapid';
      saveState(); render(true);
      setTimeout(() => {
        if (!flash()) {
          ST.rrCat = 'all'; ST.rrSearch = ''; ST.rrHyOnly = false; ST.rrUnchecked = false; ST.rrFmClosed = false;
          saveState(); render(false);
          setTimeout(flash, 50);
        }
      }, 60);
    }
  }

  function openHighlightsModal() {
    ensureHlStore();
    hideHlPop();
    hlClearArm = '';
    const ctx = getHighlightContext();
    const curScope = ctx ? ctx.scope : null;
    if (!curScope) hlModalScope = 'all';
    const all = allHighlightsFlat();
    const pageList = curScope ? (ST.highlights[curScope] || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)) : [];
    const baseList = (hlModalScope === 'page' && curScope) ? pageList : all;
    const shown = hlModalColor === 'all' ? baseList : baseList.filter(x => (x.color || 'yellow') === hlModalColor);

    const listHTML = shown.length
      ? shown.map(it => `<div class="hl-item" data-c="${esc(it.color || 'yellow')}">
          <div class="hl-item-txt">${esc(it.text)}</div>
          <div class="hl-item-foot">
            <span class="hl-item-meta"><span class="chip">${esc(it.label || it.scope)}</span></span>
            <div class="hl-item-acts">
              <button type="button" class="btn sm" data-hl-jump="${esc(it.id)}" data-hl-jscope="${esc(it.scope)}">Jump →</button>
              <button type="button" class="xbtn" data-hl-rm="${esc(it.id)}" data-hl-rscope="${esc(it.scope)}" aria-label="Delete highlight" title="Delete">✕</button>
            </div>
          </div>
        </div>`).join('')
      : `<div class="hl-empty"><b>${all.length ? 'No highlights match this filter' : 'No highlights yet'}</b>${all.length ? 'Switch to All pages or clear the color filter.' : 'Select any text in Lessons, QBank, CRQ, or Rapid Review to highlight as you read.'}</div>`;

    const clearScopeKey = (hlModalScope === 'page' && curScope) ? 'page' : 'all';
    const clearCount = (clearScopeKey === 'page') ? pageList.length : all.length;
    modalKind = 'highlights';

    openModal(`
      <div class="sheet-head"><h3>Highlights (${all.length})</h3><button type="button" class="xbtn" data-close-modal="1" aria-label="Close">✕</button></div>
      <div class="hl-pen-box">
        <div class="hl-pen-row">
          <div class="hl-pen-info">
            <b>Quick highlighter pen</b>
            <span>Auto-highlight immediately when selecting text on desktop (Shortcut: M)</span>
          </div>
          <div class="hl-pen-controls">
            <button type="button" class="btn sm${ST.hlPen ? ' pri' : ''}" id="hlModalPenBtn" aria-pressed="${!!ST.hlPen}">${ST.hlPen ? 'Pen: On' : 'Pen: Off'}</button>
            <button type="button" class="btn sm" id="hlModalVisBtn" aria-pressed="${ST.hlVisible !== false}">${ST.hlVisible !== false ? 'Visible' : 'Hidden'}</button>
          </div>
        </div>
        <div class="hl-pen-row">
          <span style="font-size:12px;color:var(--muted);font-weight:600">Default color</span>
          <div style="display:flex;align-items:center;gap:6px">
            ${HL_COLORS.map(c => `<button type="button" class="hl-sw${(ST.hlColor || 'yellow') === c.id ? ' on' : ''}" data-hl-def-c="${c.id}" data-hl-c="${c.id}" aria-label="${c.label}" title="${c.label}"></button>`).join('')}
          </div>
        </div>
      </div>

      <div class="hl-bar">
        <div class="hl-bar-l">
          ${curScope ? `<button type="button" class="pill-btn${hlModalScope === 'page' ? ' on' : ''}" data-hl-mscope="page">This page (${pageList.length})</button>` : ''}
          <button type="button" class="pill-btn${hlModalScope === 'all' ? ' on' : ''}" data-hl-mscope="all">All (${all.length})</button>
          <div class="hl-color-flt">
            <button type="button" class="hl-cf-btn${hlModalColor === 'all' ? ' on' : ''}" data-hl-mcol="all">All</button>
            ${HL_COLORS.map(c => `<button type="button" class="hl-cf-btn${hlModalColor === c.id ? ' on' : ''}" data-hl-mcol="${c.id}" aria-label="${c.label}" title="${c.label}"><span class="hl-cf-dot" style="background:var(--hl-${c.id}-dot)"></span></button>`).join('')}
          </div>
        </div>
        <div class="hl-bar-r">
          ${shown.length ? `<button type="button" class="btn sm" id="hlCopyAllBtn">Copy (${shown.length})</button>` : ''}
          ${clearCount ? holdBtnHTML(clearScopeKey === 'page' ? 'hl-page' : 'highlights', clearScopeKey === 'page' ? 'Hold · Clear page' : 'Hold · Clear all', { cls: 'sm', holdText: 'Clearing…' }) : ''}
        </div>
      </div>
      <div class="hl-list">${listHTML}</div>
    `);
  }

  /* ============================================================
     EVENT DELEGATION
     ============================================================ */
  document.addEventListener('click', e => {
    const t = e.target;

    if(spHandle(t))return;
    const gpClose = t.closest('#gpCloseBtn');
    if (gpClose) { hideGloss(); return; }

    // Highlight popover & manager interactions
    if (t.closest('#hlBtn')) { openHighlightsModal(); return; }
    const hlPick = t.closest('[data-hl-pick]');
    if (hlPick) {
      const col = hlPick.dataset.hlPick;
      const sel = window.getSelection();
      const rng = (sel && !sel.isCollapsed && sel.rangeCount > 0) ? sel.getRangeAt(0) : hlSavedRange;
      if (rng) addHighlightFromRange(rng, col);
      return;
    }
    if (t.closest('[data-hl-copy-sel]')) {
      const sel = window.getSelection();
      const txt = (sel && !sel.isCollapsed ? sel.toString() : (hlSavedRange ? hlSavedRange.toString() : '')).trim();
      if (txt && navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Copied text')).catch(() => toast('Copy failed'));
      hideHlPop();
      return;
    }
    if (t.closest('[data-hl-pen-toggle]')) {
      ST.hlPen = !ST.hlPen;
      saveState();
      updateHlHeaderUI();
      const btn = t.closest('[data-hl-pen-toggle]');
      btn.classList.toggle('on', ST.hlPen);
      btn.textContent = ST.hlPen ? 'Pen · On' : 'Pen';
      toast(ST.hlPen ? `Highlighter pen ON (${ST.hlColor})` : 'Highlighter pen OFF');
      return;
    }
    const hlRec = t.closest('[data-hl-recolor]');
    if (hlRec && hlEditTarget) {
      recolorHighlight(hlEditTarget.scope, hlEditTarget.id, hlRec.dataset.hlRecolor);
      return;
    }
    if (t.closest('[data-hl-del-cur]') && hlEditTarget) {
      removeHighlight(hlEditTarget.scope, hlEditTarget.id);
      toast('Highlight removed');
      return;
    }
    const hlDef = t.closest('[data-hl-define]');
    if (hlDef && hlEditTarget) {
      const anchor = hlEditTarget.el;
      const gid = hlDef.dataset.hlDefine;
      hideHlPop();
      if (anchor) {
        const glTarget = anchor.closest('.gl') || anchor.querySelector('.gl');
        if (glTarget) showGloss(glTarget, true);
        else openGlossaryModal(gid);
      }
      return;
    }
    if (t.closest('#hlModalPenBtn')) {
      ST.hlPen = !ST.hlPen;
      saveState();
      updateHlHeaderUI();
      openHighlightsModal();
      return;
    }
    if (t.closest('#hlModalVisBtn')) {
      ST.hlVisible = ST.hlVisible === false;
      saveState();
      updateHlHeaderUI();
      openHighlightsModal();
      return;
    }
    const hlDefC = t.closest('[data-hl-def-c]');
    if (hlDefC) {
      ST.hlColor = hlDefC.dataset.hlDefC;
      saveState();
      updateHlHeaderUI();
      openHighlightsModal();
      return;
    }
    const hlMScope = t.closest('[data-hl-mscope]');
    if (hlMScope) { hlModalScope = hlMScope.dataset.hlMscope; openHighlightsModal(); return; }
    const hlMCol = t.closest('[data-hl-mcol]');
    if (hlMCol) { hlModalColor = hlMCol.dataset.hlMcol; openHighlightsModal(); return; }
    const hlJump = t.closest('[data-hl-jump]');
    if (hlJump) { jumpToHighlight(hlJump.dataset.hlJscope, hlJump.dataset.hlJump); return; }
    const hlRm = t.closest('[data-hl-rm]');
    if (hlRm) {
      removeHighlight(hlRm.dataset.hlRscope, hlRm.dataset.hlRm);
      openHighlightsModal();
      return;
    }
    if (t.closest('#hlCopyAllBtn')) {
      const ctx = getHighlightContext();
      const curScope = ctx ? ctx.scope : null;
      const all = allHighlightsFlat();
      const pageList = curScope ? (ST.highlights[curScope] || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)) : [];
      const base = (hlModalScope === 'page' && curScope) ? pageList : all;
      const shown = hlModalColor === 'all' ? base : base.filter(x => (x.color || 'yellow') === hlModalColor);
      const out = shown.map(x => `[${x.label || x.scope}] ${x.text}`).join('\n');
      if (out && navigator.clipboard) navigator.clipboard.writeText(out).then(() => toast(`Copied ${shown.length} highlights`)).catch(() => toast('Copy failed'));
      else toast('Copied highlights');
      return;
    }
    if (t.closest('#hlClearBtn')) {
      const btn = t.closest('#hlClearBtn');
      const kind = btn.dataset.clearKind;
      if (hlClearArm !== kind) {
        hlClearArm = kind;
        btn.classList.add('pri');
        btn.textContent = kind === 'page' ? 'Confirm clear page?' : 'Confirm clear all?';
        return;
      }
      hlClearArm = '';
      const store = ensureHlStore();
      if (kind === 'page') {
        const ctx = getHighlightContext();
        if (ctx) delete store[ctx.scope];
        toast('Page highlights cleared');
      } else {
        ST.highlights = {};
        toast('All highlights cleared');
      }
      saveState();
      applyHighlights();
      openHighlightsModal();
      return;
    }

    const hlMk = !document.body.classList.contains('hl-hidden') ? t.closest('mark.hl-mk') : null;
    if (hlMk) {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        hideGloss();
        if (hlEditTarget && hlEditTarget.id === hlMk.dataset.hlId) hideHlPop();
        else showHlPopForMark(hlMk);
        return;
      }
    } else if (!t.closest('#hlPop')) {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) hideHlPop();
    }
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
      const wasModalOpen = $('modalScrim')?.classList.contains('open');
      const prevKind = wasModalOpen ? modalKind : '';
      const prevScroll = $('modalSheet') ? $('modalSheet').scrollTop : 0;
      clearTimeout(undoTimer);
      ST = undoBackup;
      undoBackup = null;
      hideUndoBar();
      saveState();
      render(false);
      applyHighlights();
      updateHlHeaderUI();
      if (prevKind === 'settings') openSettings(prevScroll);
      else if (prevKind === 'highlights') openHighlightsModal();
      else if (prevKind === 'toc') openMobileToc();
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
      const scopeLessons=ST.fastOnly?DATA.lessons.filter(l=>CORE_FAST_CHS.has(l.id)):DATA.lessons;
      const count=scopeLessons.filter(l=>ST.readChs[l.id]).length;
      const summary=count+'/'+scopeLessons.length, percent=Math.round(100*count/scopeLessons.length)+'%';
      const lesRemNow=tabTimes(ST.fastOnly).lesRem;
      const lesEst=lesRemNow>0?fmtDur(lesRemNow)+' left':'All read';
      document.querySelectorAll('.rail-mini-prog').forEach(el=>el.textContent=summary);
      document.querySelectorAll('#mobTocBtn .chip').forEach(el=>el.textContent=ST.fastOnly?'HY · '+summary:summary);
      document.querySelectorAll('.rail-est,.rail-mini-est').forEach(el=>el.textContent=lesEst);
      document.querySelectorAll('[data-les-est]').forEach(el=>{el.innerHTML=`<span class="pdot"></span>${lesEst}`;});
      const miniBtn=$('railExpandBtn');
      if(miniBtn){const curL=getLesson(ST.ch);miniBtn.title=`Show chapters ([)${ST.fastOnly?' · High-yield':''} · Ch ${curL.id}: ${curL.title} · ${lesEst}`;}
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
      if (ST.sprint?.on) ST.sprint.all = true;
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbView = 'active';
      ST.qbMode = 'study';
      ST.qbCh = String(goSbaCh.dataset.goSbaCh);
      saveState();
      render(true);
      return;
    }
    if (t.closest('[data-go-sba-past]')) {
      bookmark();
      if (ST.sprint?.on) ST.sprint.all = true;
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbView = 'active';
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

    // QBank Hub actions
    if (t.closest('#qbToHubBtn')) {
      clearSetSummary();
      clearTimeout(autoNextTimer);
      clearInterval(mockTick);
      ST.qbView = 'hub';
      saveState();
      render(true);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    const qbLaunch = t.closest('[data-qb-launch]');
    if (qbLaunch) {
      const act = qbLaunch.dataset.qbLaunch || '';
      clearTimeout(autoNextTimer);
      if (act === 'resume') {
        ST.qbView = 'active';
        if (ST.qbMode === 'mock' && ST.mock && !ST.mock.done) startMockTimer();
        saveState();
        render(true);
        const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
        return;
      }
      if (act.startsWith('mode:')) {
        clearSetSummary();
        ST.qbView = 'active';
        ST.qbMode = act.slice(5);
        ST.qbIdx = 0;
        if (ST.qbMode !== 'mock') clearInterval(mockTick);
        saveState();
        render(true);
        const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
        return;
      }
      resetFiltersOnly();
      ST.qbView = 'active';
      ST.qbMode = 'study';
      if (act.startsWith('cat:')) {
        ST.qbCat = act.slice(4);
      } else if (act.startsWith('ch:')) {
        ST.qbCh = act.slice(3);
      } else if (act === 'quick:past') {
        ST.qbSource = 'past';
      } else if (act === 'quick:high') {
        ST.qbYield = 'high';
      } else if (act === 'quick:pred') {
        ST.qbSource = 'pred';
      } else if (act === 'quick:unans') {
        ST.qbUnans = true;
      } else if (act === 'quick:shuffle') {
        ST.qbShuffle = true;
      }
      saveState();
      render(true);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }

    // QBank controls
    const catBtn = t.closest('[data-qb-cat]');
    if (catBtn) {
      clearSetSummary();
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
      clearSetSummary();
      ST.qbView = 'active';
      ST.qbMode = modeBtn.dataset.qbMode;
      ST.qbIdx = 0;
      if (ST.qbMode !== 'mock') clearInterval(mockTick);
      saveState();
      render(false);
      return;
    }
    const srcBtn = t.closest('[data-qb-src]');
    if (srcBtn) { clearSetSummary(); ST.qbSource = srcBtn.dataset.qbSrc; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); return; }
    const yldBtn = t.closest('[data-qb-yld]');
    if (yldBtn) { clearSetSummary(); ST.qbYield = yldBtn.dataset.qbYld; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); return; }
    const tglBtn = t.closest('[data-qb-tgl]');
    if (tglBtn) {
      const k = tglBtn.dataset.qbTgl;
      ST[k] = !ST[k];
      if (k === 'qbRetry' && ST[k]) ST.qbShowAns = false;
      if (k === 'qbRetry' && !ST[k]) retrying = {};
      if (k === 'qbShowAns' && ST[k]) { ST.qbRetry = false; retrying = {}; }
      if (k === 'qbShuffle' || k === 'qbUnans' || k === 'qbWrongOnly') { clearSetSummary(); ST.qbIdx = 0; shuffledOrder = null; unansSession = null; }
      saveState();
      render(false);
      return;
    }
    if (t.closest('#qbSearchClr')) { clearSetSummary(); ST.qbSearch = ''; ST.qbIdx = 0; saveState(); render(false); return; }
    if (t.closest('#mobFltBtn')) { ST.mobFltOpen = !ST.mobFltOpen; saveState(); render(false); return; }
    if (t.closest('#resetFltBtn')) { resetFiltersOnly(); toast('Filters cleared'); return; }
    if (t.closest('#openSummaryBtn')) { openSetSummary(); return; }
    if (t.closest('#sumContinueBtn')) {
      clearSetSummary();
      const firstUn = currentPool.findIndex(x => !qStudied(x));
      if (firstUn >= 0) ST.qbIdx = firstUn;
      saveState(); render(false);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    if (t.closest('#sumReviewWrongBtn')) {
      clearSetSummary();
      const firstWrong = currentPool.findIndex(x => qStudied(x) && ST.ans[x.id] !== x.answer);
      if (firstWrong >= 0) ST.qbIdx = firstWrong;
      saveState(); render(false);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    if (t.closest('#sumReviewAllBtn')) {
      clearSetSummary();
      ST.qbIdx = 0;
      saveState(); render(false);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    if (t.closest('#sumResetSetBtn') || t.closest('#redoSetBtn')) {
      if (!currentPool.length) return;
      clearSetSummary();
      retrying = {};
      printedReceiptSig = '';
      clockItem=null; currentPool.forEach(item => { if(ST.qPace)delete ST.qPace[item.id];if(ST.revealed)delete ST.revealed[item.id];delete ST.ans[item.id]; delete ST.elim[item.id]; delete ST.struck[item.id]; delete ST.hints[item.id]; delete openOpts[item.id]; });
      ST.qbIdx = 0;
      saveState();
      render(false);
      toast(`Reset ${currentPool.length} questions in this set`);
      return;
    }
    if (t.closest('#sumHomeBtn')) { switchTab('home'); return; }
    if (t.closest('#emptyResetBtn')) {
      if (ST.qbMode !== 'study') ST.qbMode = 'study';
      resetFiltersOnly();
      return;
    }

    // Heatmap tile click
    const hmModeBtn = t.closest('[data-hm-mode]');
    if (hmModeBtn) { ST.hmMode = hmModeBtn.dataset.hmMode; saveState(); render(false); return; }
    const hmCh = t.closest('[data-hm-ch]');
    if (hmCh) {
      resetFiltersOnly();
      ST.qbView = 'active';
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
      const curSet = openOpts[q.id] || new Set();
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
    if (t.closest('#idkBtn')) {
      revealDontKnow();
      return;
    }
    if (t.closest('#revealExpBtn')) {
      const q = currentPool[ST.qbIdx];
      if (q) { delete retrying[q.id]; render(false); }
      return;
    }
    if (t.closest('#retryOneBtn') || t.closest('#ftrRetryBtn')) {
      const q = currentPool[ST.qbIdx];
      if (q) { clockItem=null; if(ST.qPace)delete ST.qPace[q.id]; delete ST.ans[q.id]; if (ST.revealed) delete ST.revealed[q.id]; delete ST.elim[q.id]; delete retrying[q.id]; delete ST.struck[q.id]; delete ST.hints[q.id]; delete openOpts[q.id]; ST.qbShowAns = false; saveState(); render(false); }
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
        const txt = isMock
          ? `Q${q.id} (${q.code || ''}): ${q.stem}\n` + OPT_KEYS.filter(k => q.options[k] !== undefined).map(k => `${k}. ${q.options[k]}`).join('\n')
          : buildAiMcqPrompt(q, ST.ans[q.id]);
        copyText(txt, isMock ? 'Copied question' : 'Copied');
      }
      return;
    }
    const aiCrqBtn = t.closest('[data-copy-ai-crq]');
    if (aiCrqBtn) {
      const cur = DATA.crqs.find(c => c.id === aiCrqBtn.dataset.copyAiCrq);
      if (cur) copyText(buildAiCrqPrompt(cur, aiCrqBtn.dataset.copyAiSub || ''), 'Copied');
      return;
    }
    const rrCopyBtn = t.closest('[data-rr-copy]');
    if (rrCopyBtn) {
      const it = RR_ALL.find(x => x.id === rrCopyBtn.dataset.rrCopy);
      if (it) copyText(buildRapidCopyText(it), 'Copied');
      return;
    }
    if (t.closest('#prevQBtn') || t.closest('#ftrPrevBtn')) { moveQ(-1); return; }
    if (t.closest('#nextQBtn') || t.closest('#ftrNextBtn')) {
      const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
      if (!isMock && ST.qbIdx >= currentPool.length - 1 && currentPool.length > 0 && currentPool.every(qStudied)) {
        openSetSummary();
        return;
      }
      moveQ(1);
      return;
    }
    if (t.closest('#ftrGridBtn')) { openGridModal(); return; }
    const jumpBtn = t.closest('[data-jump-idx]');
    if (jumpBtn) {
      clearSetSummary();
      retrying = {};
      ST.qbView = 'active';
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
    if (drwBtn && spMode()) spAid();
    if (drwBtn) { if(drwBtn.closest('#modalSheet'))closeModal(); openDrawer(Number(drwBtn.dataset.openDrw)); return; }

    // CRQ Hub actions
    if (t.closest('#crqToHubBtn')) {
      ST.crqView = 'hub';
      if (ST.crqScope === 'fw') ST.crqScope = 'all';
      saveState();
      render(true);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    const crqHubSc = t.closest('[data-crq-hub-scope]');
    if (crqHubSc) { ST.crqScope = crqHubSc.dataset.crqHubScope; saveState(); render(false); return; }
    if (t.closest('[data-crq-open-fw]')) {
      ST.crqScope = 'fw';
      ST.crqView = 'active';
      saveState();
      render(true);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    const crqLaunch = t.closest('[data-crq-launch]');
    if (crqLaunch) {
      const id = crqLaunch.dataset.crqLaunch;
      ST.crqId = id;
      if (ST.crqScope === 'fw') ST.crqScope = 'all';
      ST.crqView = 'active';
      saveState();
      render(true);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }

    // CRQ (smooth CSS accordion!)
    const crqSc = t.closest('[data-crq-scope]');
    if (crqSc) { ST.crqScope = crqSc.dataset.crqScope; ST.crqView = 'active'; saveState(); render(false); return; }
    const pickCrq = t.closest('[data-pick-crq]');
    if (pickCrq) { ST.crqId = pickCrq.dataset.pickCrq; saveState(); render(false); return; }
    const checkBtn=t.closest('[data-check-draft]');
    if(checkBtn){
      const box=checkBtn.parentElement, field=box.querySelector('textarea'), out=checkBtn.nextElementSibling;
      const q=DATA.crqs.find(c=>c.id===field.dataset.crqDraft.split(':')[0]);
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
      if (ST.sprint?.on) ST.sprint.all = true;
      resetFiltersOnly();
      ST.tab = 'sba';
      ST.qbView = 'active';
      ST.qbMode = 'study';
      ST.qbIdx = Math.max(0, targetId - 1);
      saveState();
      render(true);
      return;
    }
    const cGl = t.closest('[data-cmd-gl]');
    if (cGl) { closeCmd(); openGlossaryModal(cGl.dataset.cmdGl); return; }
    const cCrq = t.closest('[data-cmd-crq]');
    if (cCrq) { closeCmd(); ST.tab = 'crq'; ST.crqView = 'active'; ST.crqScope = 'all'; ST.crqId = cCrq.dataset.cmdCrq; saveState(); render(true); return; }
    const cRr = t.closest('[data-cmd-rr]');
    if (cRr) {
      closeCmd();
      const id = cRr.dataset.cmdRr;
      ST.tab = 'rapid';
      ST.rrCat = 'all';
      ST.rrSearch = '';
      ST.rrHyOnly = false;
      ST.rrUnchecked = false;
      rrRevealed.add(id);
      saveState();
      render(true);
      setTimeout(() => {
        const row = document.getElementById('rr_' + id);
        if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 40);
      return;
    }
    const cHl = t.closest('[data-cmd-hl]');
    if (cHl) { jumpToHighlight(cHl.dataset.cmdHlScope, cHl.dataset.cmdHl); return; }

    // Rapid Review actions
    const rrCatBtn = t.closest('[data-rr-cat]');
    if (rrCatBtn) {
      ST.rrCat = rrCatBtn.dataset.rrCat;
      if (ST.rrCat === 'formulas') ST.rrFmClosed = false;
      saveState();
      render(false);
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
      return;
    }
    if (t.closest('#rrFmToggle') && !t.closest('[data-open-drw]')) {
      if (ST.rrCat === 'all') {
        ST.rrFmClosed = !ST.rrFmClosed;
        saveState();
        render(false);
      }
      return;
    }
    if (t.closest('#rrCoverBtn')) {
      ST.rrCover = !ST.rrCover;
      rrRevealed.clear();
      saveState();
      render(false);
      toast(ST.rrCover ? 'Answers covered · tap any row to reveal' : 'All answers revealed');
      return;
    }
    if (t.closest('#rrRecoverBtn')) {
      rrRevealed.clear();
      render(false);
      return;
    }
    if (t.closest('#rrHyBtn')) { ST.rrHyOnly = !ST.rrHyOnly; saveState(); render(false); return; }
    if (t.closest('#rrSearchClr')) { ST.rrSearch = ''; saveState(); render(false); return; }
    if (t.closest('#rrClearAllFltBtn')) {
      ST.rrCat = 'all'; ST.rrSearch = ''; ST.rrHyOnly = false;
      saveState(); render(false);
      return;
    }
    const rrRev = t.closest('[data-rr-reveal]');
    if (rrRev && ST.rrCover && !t.closest('.gl')) {
      const id = rrRev.dataset.rrReveal;
      if (rrRevealed.has(id)) rrRevealed.delete(id);
      else rrRevealed.add(id);
      const row = rrRev.closest('.rr-row');
      if (row) row.classList.toggle('revealed', rrRevealed.has(id));
      const rec = $('rrRecoverBtn');
      if (rec) {
        rec.textContent = `Re-cover (${rrRevealed.size})`;
        rec.classList.toggle('hide', rrRevealed.size === 0);
      }
      applyHighlights();
      return;
    }
  });

  // Hold-to-reset pointer events (unified across Settings + all tabs)
  const cancelHold = (showHint = false) => {
    clearTimeout(holdTimer);
    if (activeHoldBtn) {
      const btn = activeHoldBtn;
      const elapsed = Date.now() - holdStartAt;
      btn.classList.remove('holding');
      activeHoldBtn = null;
      if (showHint && !holdFired && elapsed < 550) {
        toast('Hold button briefly to reset');
      }
    }
    holdFired = false;
  };
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const hb = e.target.closest('[data-hold-reset]');
    if (!hb || hb.disabled) return;
    cancelHold(false);
    activeHoldBtn = hb;
    holdStartX = e.clientX;
    holdStartY = e.clientY;
    holdStartAt = Date.now();
    holdFired = false;
    const ms = Number(hb.dataset.holdMs) || 950;
    hb.style.setProperty('--hold-ms', ms + 'ms');
    hb.classList.add('holding');
    holdTimer = setTimeout(() => {
      if (!activeHoldBtn) return;
      const scope = activeHoldBtn.dataset.holdReset;
      activeHoldBtn.classList.remove('holding');
      activeHoldBtn = null;
      holdFired = true;
      performScopedReset(scope);
    }, ms);
  });
  document.addEventListener('pointermove', e => {
    if (!activeHoldBtn) return;
    if (Math.hypot(e.clientX - holdStartX, e.clientY - holdStartY) > 16) cancelHold(false);
  });
  document.addEventListener('pointerup', () => cancelHold(true));
  document.addEventListener('pointercancel', () => cancelHold(false));
  window.addEventListener('blur', () => cancelHold(false));
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('[data-hold-reset]')) e.preventDefault();
  });

  document.addEventListener('change', e => {
    if (e.target.id === 'qbChSel') { clearSetSummary(); ST.qbCh = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
    if (e.target.id === 'qbYrFromSel') { clearSetSummary(); ST.qbYrFrom = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
    if (e.target.id === 'qbYrToSel') { clearSetSummary(); ST.qbYrTo = e.target.value; ST.qbIdx = 0; shuffledOrder = null; saveState(); render(false); }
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
      const totRem = tabTimes().crqRem;
      document.querySelectorAll('[data-crq-est-total]').forEach(el => {
        el.innerHTML = `<span class="pdot"></span>${totRem > 0 ? `Est. ${fmtDur(totRem)} left` : 'All done'}`;
      });
      const curId = k.split(':')[0];
      const curObj = DATA.crqs.find(c => c.id === curId);
      if (curObj) {
        const cm = (curObj.subs || []).filter(s => !ST.crqDrafts[`${curObj.id}:${s.label}`]?.trim()).length * 4;
        document.querySelectorAll('[data-crq-est-cur]').forEach(el => { el.textContent = cm > 0 ? `Est. ${fmtDur(cm)} left` : 'Done'; });
      }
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
      clearSetSummary();
      ST.qbSearch = e.target.value;
      ST.qbIdx = 0;
      shuffledOrder = null;
      saveState();
      clearTimeout(searchDeb);
      searchDeb = setTimeout(() => render(false), 110);
    }
    if (e.target.id === 'rrSearchInput') {
      ST.rrSearch = e.target.value;
      saveState();
      clearTimeout(searchDeb);
      searchDeb = setTimeout(() => render(false), 90);
    }
    if (e.target.id === 'qNoteInput') {
      const q = spMode()?DATA.qbank[spNow().q-1]:currentPool[ST.qbIdx];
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

  let tabFocus=false;
  document.addEventListener('pointerdown',()=>{tabFocus=false},true);
  document.addEventListener('keydown', e => {
    if(e.key==='Tab')tabFocus=true;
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
      hideHlPop();
      return;
    }
    if (e.isComposing || e.target?.isContentEditable || e.target?.closest?.('input, textarea, select,[role="textbox"]')) return;
    if(ST.tab==='sba'){
      if(e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || $('lightbox').classList.contains('open'))return;
      const digit=/^(?:Digit|Numpad)([0-5])$/.exec(e.code)?.[1] || (/^[0-5]$/.test(e.key)?e.key:null);
      if(e.shiftKey && digit && !paceBlocked() && document.querySelector('.qb-locked .q-card')){
        e.preventDefault();
        const opt=OPT_KEYS[Number(digit)-1];
        if(opt&&!e.repeat)document.querySelector('.q-card [data-strike="'+opt+'"]')?.click();
        return;
      }
      const space=e.code==='Space'||e.key===' ';
      if(e.repeat && (space || digit || /^[0-5a-e]$/i.test(e.key) || ['ArrowLeft','ArrowRight','Enter'].includes(e.key))){
        if(space && !paceBlocked())e.preventDefault();
        return;
      }
      if(space && !e.shiftKey && !paceBlocked() && document.querySelector('.qb-locked')){
        if((e.target?.closest?.('summary,a,[data-hold-reset]') && (tabFocus || !e.target.closest('.guided'))) || (tabFocus && e.target?.closest?.('button')))return;
        e.preventDefault();
        clearTimeout(autoNextTimer);
        if(spMode()){
          const item=spNow();
          if(!spState().peek && item?.q && spAtTip() && spState().tries[item.q] && spState().picks[item.q]){
            delete spState().tries[item.q];
            spAdvance('done');
            return;
          }
          document.querySelector('.sp-actions [data-sp="next-step"],.sp-actions [data-sp="done"],.sp-actions [data-sp="peek-next"]')?.click();
        }else if(ST.qbView==='active' && !setSummaryOpen){
          const mock=ST.qbMode==='mock';
          const q=currentPool[mock?ST.mock?.idx:ST.qbIdx];
          if(q && (mock?ST.mock?.ans[q.id]:qStudied(q)||ST.qbShowAns))$('nextQBtn')?.click();
        }
        return;
      }
    }
    if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      ST.hlPen = !ST.hlPen;
      saveState();
      updateHlHeaderUI();
      toast(ST.hlPen ? `Highlighter pen ON (${ST.hlColor}) · select text to highlight` : 'Highlighter pen OFF');
      e.preventDefault();
      return;
    }
    if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey && ST.tab === 'rapid' && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      ST.rrCover = !ST.rrCover;
      rrRevealed.clear();
      saveState();
      render(false);
      toast(ST.rrCover ? 'Answers covered · tap any row to reveal' : 'All answers revealed');
      e.preventDefault();
      return;
    }
    const keyToOpt = k => {
      if(!e.shiftKey && (/^Digit[1-5]$/.test(e.code)||(/^Numpad[1-5]$/.test(e.code) && /^[1-5]$/.test(e.key))))return OPT_KEYS[Number(e.code.slice(-1))-1];
      if (OPT_KEYS.includes(k)) return k;
      if (/^[1-5]$/.test(k)) return OPT_KEYS[Number(k) - 1];
      return null;
    };
    if (spMode()) {
      const k = e.key.toUpperCase();
      if (!e.metaKey && !e.ctrlKey && !e.altKey && k === 'F' && !document.querySelector('.lightbox.open,#cmdScrim.open')) {
        if ($('modalScrim').classList.contains('open')) {
          if (modalKind === 'sp-formulas') { closeModal(); e.preventDefault(); }
        } else {
          spFormulasModal('formulas');
          e.preventDefault();
        }
        return;
      }
      const overlayOpen = !!document.querySelector('.modal-scrim.open,.lightbox.open,#cmdScrim.open');
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !overlayOpen) {
        const x = spNow();
        if (k === 'R' && x && x.ch != null) {
          if ($('drawerScrim').classList.contains('open')) closeDrawer();
          else { spAid(); openDrawer(x.ch); }
          e.preventDefault();
          return;
        }
        if ($('drawerScrim').classList.contains('open')) return;
        if (e.key === 'ArrowLeft') {
          const pb = document.querySelector('[data-sp="prev"]:not([disabled])');
          if (pb) { e.preventDefault(); pb.click(); }
          return;
        }
        if (x?.q) {
          const opt = keyToOpt(k);
          const b = opt ? document.querySelector('[data-ans="' + opt + '"]')
            : k === '0' ? ($('idkBtn') || $('revealExpBtn'))
            : k === 'H' ? $('toggleHintBtn')
            : k === 'S' ? $('saveQBtn')
            : (e.key === 'Enter' || e.key === 'ArrowRight') ? document.querySelector('.sp-actions [data-sp="next-step"], .sp-actions [data-sp="done"], .sp-actions [data-sp="peek-next"]')
            : null;
          if (b) { e.preventDefault(); b.click(); }
        } else if (x) {
          const b = k === '0' ? document.querySelector('.sp-work .guide-full>summary')
            : (e.key === 'Enter' || e.key === 'ArrowRight') ? document.querySelector('.sp-actions [data-sp="next-step"], .sp-actions [data-sp="done"], .sp-actions [data-sp="peek-next"]')
            : null;
          if (b) {
            e.preventDefault(); b.click();
            if(x.c && k==='0' && b.parentElement.open){
              const panel=b.closest('.sp-reading');
              if(panel && panel.scrollHeight>panel.clientHeight)panel.scrollTop+=b.getBoundingClientRect().top-panel.getBoundingClientRect().top-8;
              else if(b.getBoundingClientRect().bottom>window.innerHeight-140)b.scrollIntoView({block:'start'});
            }
          }
        }
      }
      return;
    }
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
    if (ST.tab === 'sba' && ST.qbView === 'active' && !setSummaryOpen && ST.qbMode !== 'progress' && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      const k = e.key.toUpperCase();
      const opt = keyToOpt(k);
      if (k === 'R' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if ($('drawerScrim').classList.contains('open')) closeDrawer();
        else { const q = currentPool[ST.qbIdx]; if (q) openDrawer(q.ch); }
        e.preventDefault();
      } else if ($('drawerScrim').classList.contains('open')) {
        return;
      } else if (opt) { answerChoice(opt); e.preventDefault(); }
      else if (k === '0' && ST.qbMode !== 'mock') { if($('revealExpBtn'))$('revealExpBtn').click();else revealDontKnow(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') {
        const isMock = ST.qbMode === 'mock' && ST.mock && !ST.mock.done;
        if (!isMock && ST.qbIdx >= currentPool.length - 1 && currentPool.length > 0 && currentPool.every(qStudied)) openSetSummary();
        else moveQ(1);
        e.preventDefault();
      }
      else if (e.key === 'ArrowLeft') { moveQ(-1); e.preventDefault(); }
      else if (k === 'H' && ST.qbMode !== 'mock') {
        const q = currentPool[ST.qbIdx];
        if (q && q.hint) { ST.hints[q.id] = !ST.hints[q.id]; saveState(); render(false); }
      } else if (k === 'S' && ST.qbMode !== 'mock') {
        const q = currentPool[ST.qbIdx];
        if (q) { ST.saved[q.id] = !ST.saved[q.id]; saveState(); render(false); toast(ST.saved[q.id] ? 'Saved' : 'Removed from Saved'); }
      }
    } else if (ST.tab === 'crq' && ST.crqView === 'active' && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toUpperCase() === 'R' && !$('cmdScrim').classList.contains('open') && !$('modalScrim').classList.contains('open')) {
      if ($('drawerScrim').classList.contains('open')) closeDrawer();
      else { const c = DATA.crqs.find(c => c.id === ST.crqId); if (c) openDrawer(c.ch); }
      e.preventDefault();
    }
  });

  window.addEventListener('resize', syncNavIndicator, { passive: true });
  // Prevent tapping/clicking highlight popover buttons from clearing active text selection on desktop & mobile
  $('hlPop')?.addEventListener('pointerdown', e => { e.preventDefault(); });
  document.addEventListener('pointerdown', e => {
    hlLastPointerType = e.pointerType || 'mouse';
    const el = e.target && e.target.closest ? e.target : null;
    if (!el || !el.closest('#hlPop')) {
      hlPointerDown = true;
      hlPendingAuto = false;
    }
  }, { passive: true });
  document.addEventListener('pointerup', e => {
    hlLastPointerType = e.pointerType || 'mouse';
    const wasDown = hlPointerDown;
    hlPointerDown = false;
    const el = e.target && e.target.closest ? e.target : null;
    if (el && el.closest('#hlPop')) return;
    if (wasDown) {
      hlPendingAuto = true;
      clearTimeout(hlSelTimer);
      hlSelTimer = setTimeout(() => {
        const auto = hlPendingAuto;
        hlPendingAuto = false;
        evaluateSelection(auto);
      }, hlLastPointerType === 'touch' ? 160 : 30);
    }
  }, { passive: true });
  document.addEventListener('selectionchange', () => {
    if (hlPointerDown) return;
    clearTimeout(hlSelTimer);
    hlSelTimer = setTimeout(() => {
      const auto = hlPendingAuto;
      hlPendingAuto = false;
      evaluateSelection(auto);
    }, hlPendingAuto ? 30 : 150);
  });
  document.addEventListener('scroll', () => {
    if ($('hlPop')?.classList.contains('show') && window.innerWidth > 860) hideHlPop();
  }, { capture: true, passive: true });

  // Time only the active study surface. No account fields or background timers.
  let clockItem=null, paceLast=performance.now(), paceActive=paceLast;
  const paceBlocked=()=>document.hidden || !!document.querySelector('#modalScrim.open,#cmdScrim.open,#drawerScrim.open,#lightbox.open');
  function paceTick(){
    const now=performance.now();
    if(clockItem && !paceBlocked() && now-paceLast<6500)
      clockItem.ms+=Math.max(0,Math.min(now,paceActive+90000)-paceLast);
    paceLast=now;
  }
  function wakePace(){paceTick();paceActive=performance.now()}
  for(const evt of ['keydown','pointerdown','wheel','touchstart','scroll'])
    document.addEventListener(evt,wakePace,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{paceLast=paceActive=performance.now()});
  window.addEventListener('focus',()=>{paceLast=paceActive=performance.now()});
  setInterval(paceTick,2000);
  const qStudied=q=>!!(ST.ans[q.id] || ST.revealed?.[q.id]);
  function paceBefore(){
    paceTick();
    if(!clockItem || clockItem.owner!==ST){clockItem=null;return}
    const item=clockItem;
    if(item.mode==='sprint'){
      if(!spMode() || spNow()?.key!==item.key || ST.sprint.id!==item.session) clockItem=null;
      return;
    }
    const visible=ST.tab==='sba' && ST.qbView==='active' && !spMode() && !setSummaryOpen && !['mock','progress'].includes(ST.qbMode);
    const same=visible && computePool()[ST.qbIdx]?.id===item.q.id;
    if(!same){
      clockItem=null;
      if(item.fresh && qStudied(item.q) && item.ms>=4000){
        (ST.qPace ||= {})[item.q.id]={sec:Math.round(item.ms/1000),at:Date.now()};
        saveState();
      }
    }
  }
  function paceAfter(){
    if(clockItem || !document.querySelector('.qb-locked'))return;
    if(spMode()){
      const x=spNow();
      if(!x || !spAtTip() || ST.sprint.done[x.key] || ST.sprint.peek)return;
      clockItem={owner:ST,mode:'sprint',key:x.key,session:ST.sprint.id,ms:0};
    }else{
      const q=currentPool[ST.qbIdx];
      if(!q || ST.qbMode==='mock' || ST.qbShowAns)return;
      clockItem={owner:ST,mode:'set',q,fresh:!qStudied(q),ms:0};
    }
    paceLast=paceActive=performance.now();
  }
  function recordSprintTime(a,x){
    paceTick();
    if(clockItem?.mode!=='sprint'||clockItem.session!==a.id||clockItem.key!==x.key)return;
    const seconds=clockItem.ms/1000;
    clockItem=null;
    if(seconds<4)return;
    const pace=a.pace ||= {};
    const list=pace[x.tab] ||= [];
    list.push(Math.round(seconds/(x.ids?.length||1)*10)/10);
    if(list.length>16)list.shift();
  }
  function avgSeconds(samples,base){
    const vals=(samples||[]).slice(-16).filter(t=>Number.isFinite(t)&&t>0);
    const pad=Math.max(0,3-vals.length);
    return (vals.reduce((s,v)=>s+Math.min(v,base*5),0)+base*pad)/(vals.length+pad);
  }
  const etaLabel=sec=>sec<=0?'Done':sec<60?'<1m':fmtDur(sec/60);
  const perLabel=sec=>Math.round(sec)<60?Math.round(sec)+'s':Math.floor(Math.round(sec)/60)+'m '+String(Math.round(sec)%60).padStart(2,'0')+'s';
  function setEstimate(pool){
    const samples=pool.map(q=>ST.qPace?.[q.id]).filter(Boolean).sort((a,b)=>a.at-b.at).map(t=>t.sec);
    const left=pool.filter(q=>!qStudied(q)).length;
    const sec=avgSeconds(samples,90);
    return {left,sec,label:!pool.length?'Empty set':left?etaLabel(left*sec)+' left':'Set covered',pace:(samples.length?'Recent':'Default')+' · '+perLabel(sec)+'/Q'};
  }
  function readNext(pool,a=null,plan=[]){
    const groups=new Map();
    const row=ch=>{
      if(!groups.has(ch))groups.set(ch,{ch,wrong:0,left:0,hy:0,weight:spWeight(ch)});
      return groups.get(ch);
    };
    if(a){
      for(const x of plan){
        if(a.done[x.key]||x.redrill||x.tab==='lessons')continue;
        if(x.q && a.picks[x.q])continue;
        const r=row(x.ch);r.left++;
        if(x.c||x.q&&DATA.qbank[x.q-1]?.yield==='high')r.hy++;
      }
      const missed=new Set();
      for(const rd of a.redrill||[]){
        row(rd.ch).wrong++;
        if(rd.q)missed.add(rd.q);
      }
      for(const [id,v] of Object.entries(a.picks||{})){
        const q=DATA.qbank[+id-1];
        if(q && v!==q.answer && !missed.has(q.id))row(q.ch).wrong++;
      }
    }else for(const q of pool){
      const r=row(q.ch);
      if(qStudied(q)){
        if(ST.revealed?.[q.id]||ST.ans[q.id]!==q.answer)r.wrong++;
      }else{r.left++;if(q.yield==='high')r.hy++}
    }
    const score=r=>1000*Number(!!r.wrong)+35*r.wrong+r.weight*2+Math.min(10,r.hy)*2+Math.min(10,r.left)-(a?.recapAt?.[r.ch]!=null?12:0);
    const picks=[...groups.values()].filter(r=>r.left||r.wrong).sort((x,y)=>score(y)-score(x)||x.ch-y.ch).slice(0,3);
    const rows=picks.map(r=>{
      const title=getLesson(r.ch).title;
      const tag=r.wrong?r.wrong+(a?' to review':' missed'):r.hy?r.hy+' priority':r.left+' left';
      return `<button type="button" class="sbs-rec-btn" data-open-drw="${r.ch}" title="Ch ${r.ch} · ${esc(title)} · ${tag}"><span class="sbs-rec-name"><b>Ch ${r.ch}</b>${esc(title)}</span><span class="sbs-rec-stat${r.wrong?' low':''}">${tag}</span></button>`;
    }).join('');
    const label='Read next (High-yield) · '+(a?'Sprint':'This set');
    return `<div class="sbs-rec"><div class="sbs-rec-lbl"><span>${label}</span></div><div class="sbs-rec-list">${rows||'<span class="sbs-rec-empty">No priority chapters left.</span>'}</div></div>`;
  }
  const RETRY_GAP=20*60*1000;
  const retryId=rd=>rd.crqKey||'Q'+rd.q;
  const retryKey=rd=>(rd.crqKey?'RDC:'+rd.crqKey:'RD'+rd.q)+'x'+(rd.round||rd.misses||1);
  const retryWait=(a,rd,now=Date.now())=>({
    q:Math.max(0,(rd.dueQ??0)-a.qStep),
    min:Math.max(0,Math.ceil(((rd.after||0)-now)/60000))
  });
  const retryReady=(a,rd)=>{const w=retryWait(a,rd);return !w.q&&!w.min};
  function retryHistory(a,rd){
    const key=retryId(rd);
    const entries=Object.entries(a.done).filter(([k,d])=>d.bad && (k===key || k.startsWith((rd.crqKey?'RDC:'+key:'RD'+rd.q)+'x')));
    let wrong=0,revealed=0,shaky=0;
    for(const [,d] of entries){
      if(d.revealed||d.pick==='?')revealed++;
      else if(rd.q&&d.pick&&d.pick!==DATA.qbank[rd.q-1]?.answer)wrong++;
      else shaky++;
    }
    return [wrong&&('Wrong ×'+wrong),revealed&&('Revealed ×'+revealed),shaky&&('Shaky / aided ×'+shaky)].filter(Boolean).join(' · ')||'Retry';
  }
  function scheduleRetry(a,x,skip=false){
    if(!x.q)return;
    const key='Q'+x.q;
    let rd=a.redrill.find(r=>retryId(r)===key);
    if(!rd){
      rd={ch:x.ch,misses:0,q:x.q};
      a.redrill.push(rd);
    }
    rd.round=(rd.round||rd.misses||0)+1;
    if(!skip)rd.misses=(rd.misses||0)+1;
    rd.dueQ=a.qStep+10;
    rd.after=Date.now()+RETRY_GAP;
  }
  function delayAfterReview(a,x){
    const q=x.triggerQ||x.q,c=x.triggerC||x.c,part=x.triggerPart||x.part;
    const rd=a.redrill.find(r=>q?r.q===q:c&&r.crqKey===c+':'+part);
    if(rd)rd.after=Date.now()+RETRY_GAP;
  }
  function sprintEstimate(a,plan){
    const times={sba:90,crq:75,lessons:45,rapid:10};
    let n=0;
    for(const k in times){const samples=a.pace?.[k]||[];times[k]=avgSeconds(samples,times[k]);n+=samples.length}
    const attempts=Object.values(a.done).filter(d=>d.tab==='sba').slice(-20);
    const recapChance=(attempts.filter(d=>d.bad).length+1)/(attempts.length+3);
    const cost=x=>times[x.tab]*(x.ids?.length||1);
    const tip=a.trail?.at(-1);
    if(tip && !a.done[tip.key] && !a.skip.includes(tip.key) && !plan.some(item=>item.key===tip.key))plan=[tip,...plan];
    const active=plan.filter(x=>!a.done[x.key] && !a.skip.includes(x.key));
    const planned=new Set(active.filter(x=>x.redrill).map(x=>x.c?x.c+':'+x.part:'Q'+x.q));
    const pending=a.redrill.filter(rd=>!planned.has(retryId(rd)));
    const remaining=active.length+pending.length;
    let total=0,mcq=0,crq=0,rapid=0,retry=0,recaps=0,fresh=0;
    let gap=a.qsSinceRedrill??3;
    const delayed=pending.slice();
    const take=x=>{
      let seconds=cost(x);
      let expected=0;
      if(x.q){
        expected=x.q&&a.picks[x.q] ? Number(a.picks[x.q]!==DATA.qbank[x.q-1].answer) : recapChance;
        seconds+=expected*times.lessons;
      }
      total+=seconds;
      if(total<=1800){
        if(x.redrill)retry++;
        else if(x.q)mcq++;
        else if(x.c)crq++;
        else if(x.ids)rapid++;
        else recaps++;
        recaps+=expected;
      }
      if(x.redrill)gap=0;
      else if(x.q||x.c){fresh++;gap++}
    };
    const now=Date.now();
    for(let i=0;i<active.length;i++){
      const x=active[i];
      if(i && delayed.length && gap>=2 && x.tab!=='lessons' && !x.redrill){
        const j=delayed.findIndex(rd=>a.qStep+fresh>=rd.dueQ && now+total*1000>=rd.after);
        if(j>=0){const rd=delayed.splice(j,1)[0];take({...rd,tab:rd.q?'sba':'crq',redrill:true})}
      }
      take(x);
    }
    for(const rd of delayed)total+=(rd.q?times.sba:times.crq)+recapChance*times.lessons;
    const rate=(n?'Adaptive pace':'Default pace')+' · '+perLabel(times.sba)+'/MCQ · '+perLabel(times.crq)+'/CRQ · '+perLabel(times.rapid)+'/term · '+perLabel(times.lessons)+'/recap';
    const target=`${mcq} MCQ · ${crq} CRQ · ${rapid} Rapid · ${retry} retries · ~${Math.round(recaps)} recaps`;
    const label=remaining?etaLabel(total)+' left':'Queue covered';
    return {label,rate,remaining,target,html:`<div class="pace-panel"><div class="pace-title">Next 30 min <span>Estimate</span></div><div class="pace-target">${target}</div><details><summary>${n?"Recent":"Default"} pace · ${perLabel(times.sba)}/MCQ</summary><small>${rate}</small><small>${remaining} steps left including queued retries. Allows for recaps. Excludes idle waits and future retries.</small></details></div>`};
  }
  function setPaceHTML(e){
    const count=Math.min(Math.floor(1800/e.sec),e.left);
    return `<div class="pace-panel"><div class="pace-title">${e.label}<span>${e.left} remaining</span></div><div class="pace-target">Next 30 min · ~${count} MCQs</div><small>${e.pace} · includes explanations</small></div>`;
  }


  // Exam Sprint: question-first high-yield drill -> instant recap -> spaced re-drill (no timer setup).
  // Uses safe sp- prefixes everywhere so adblockers never hide any controls.
  if (ST.adaptive) {
    try { localStorage.removeItem(STORE_KEY + '.focus.' + ST.adaptive.id); } catch {}
    delete ST.adaptive;
    saveState();
  }
  const spNames = { sba: 'MCQ', lessons: 'Recap', crq: 'CRQ', rapid: 'Rapid Review' };
  const spTabs = Object.keys(spNames);
  const spMode = () => ST.tab === 'sba' && !!(ST.sprint?.on && !ST.sprint.all);
  const spState = () => ST.sprint;
  const spStepTab = () => spNow()?.tab || ST.sprint?.stepTab || 'sba';
  function spEnsureTrail(a) {
    if (!a) return;
    if (!a.seed) a.seed = ((a.id || Date.now()) % 999983) || 17;
    if (!Array.isArray(a.trail)) {
      a.trail = [];
      const cur = a.pins?.[a.stepTab || 'sba'];
      if (cur) a.trail.push(cur);
      a.cursor = a.trail.length ? a.trail.length - 1 : -1;
    }
    if (typeof a.cursor !== 'number' || a.cursor < 0) a.cursor = a.trail.length - 1;
    if (a.cursor >= a.trail.length) a.cursor = a.trail.length - 1;
  }
  function spJitter(seed, key) {
    let h = (seed | 0) ^ 2166136261;
    const s = String(key);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }
  const spNow = () => {
    const a = spState();
    if (!a) return null;
    spEnsureTrail(a);
    return (a.cursor >= 0 && a.trail[a.cursor]) ? a.trail[a.cursor] : a.pins?.[a.stepTab || 'sba'] || null;
  };
  const spAtTip = () => {
    const a = spState();
    if (!a) return true;
    spEnsureTrail(a);
    return a.cursor >= a.trail.length - 1;
  };
  const spLabel = x => x.redrill ? (x.q ? 'Re-drill · Q' + x.q : 'Re-drill · ' + x.c + ' · ' + x.part) : x.tab === 'sba' ? ('Q' + x.q) : x.tab === 'crq' ? (x.c + ' · ' + x.part) : x.tab === 'rapid' ? (x.ids.length + ' keywords') : 'Crash Recap';
  let spPlan = [];

  const spQuestions = DATA.qbank.map(q => (q.stem + ' ' + (q.pearl || '') + ' ' + (q.why_basis || '')).toLowerCase());
  const spTosWeight = l => {
    if (l.id === 0) return 6;
    const nums = String(l.tos || '').match(/\d+/g);
    return nums ? Math.max(...nums.map(Number)) : 4;
  };
  const spByChapter = DATA.lessons.map(l => {
    const qs = DATA.qbank.filter(q => q.ch === l.id);
    const past = qs.filter(q => q.source_type === 'past').length;
    const pred = qs.filter(q => q.source_type === 'extra_pred').length;
    const weight = spTosWeight(l) + (l.stars || 1) * 2 + Math.min(8, past * 0.35) + Math.min(4, pred * 0.6);
    return { l, qs, past, pred, weight };
  });

  function spBestFocusIndex(ch, qid) {
    const list = spFocus[ch] || [];
    if (!list.length) return -1;
    if (!qid) return 0;
    const text = spQuestions[qid - 1] || '';
    let bestIdx = 0, bestHits = -1;
    list.forEach(([title, cue], idx) => {
      const terms = [...new Set((title + ' ' + cue).toLowerCase().match(/[a-z]{3,}/g) || [])];
      const hits = terms.filter(t => text.includes(t)).length;
      if (hits > bestHits) { bestHits = hits; bestIdx = idx; }
    });
    return bestIdx;
  }

  function spQuestionTier(q) {
    const isPast = q.source_type === 'past';
    const isPred = q.source_type === 'extra_pred';
    const isHy = q.yield === 'high';
    if (isPast && isHy) return { pts: 48, tag: 'Past · High-yield' };
    if (isPred) return { pts: 44, tag: 'Predicted exam' };
    if (isPast) return { pts: 38, tag: 'Past MDCU' };
    if (isHy) return { pts: 30, tag: 'High-yield' };
    if (q.yield === 'med') return { pts: 14, tag: 'Practice' };
    return { pts: 6, tag: 'Foundation' };
  }

  // A slot belongs to new content. Recaps, retries and navigation never spend one.
  const spCore = [2,6,7,8,9,14];
  const spWeight = ch => ch === 14 ? 10 : spCore.includes(ch) ? 12.5 : [4,5,12].includes(ch) ? 5 : 3.5;
  const spFresh = a => Object.entries(a.done || {}).filter(([k,d]) => !k.startsWith('RD') && (d.tab === 'sba' || d.tab === 'crq'));
  function spUpgrade(a) {
    if(!a.guides || a.redrill?.some(r=>r.crqKey)){
      a.guides ||= {};
      // Old self-ratings become bookmarks. Keep the trail, drafts and current page.
      for(const rd of a.redrill||[])if(rd.crqKey)a.guides[rd.crqKey]=true;
      a.redrill=(a.redrill||[]).filter(rd=>rd.q);
      if(a.last?.c)a.needRecapCh=null;
      if(a.pace)delete a.pace.crq;
      if(ST.sprint===a)saveState();
    }
    const legacy=(a.redrill||[]).filter(r=>!Number.isFinite(r.after));
    for(const r of legacy)r.after=Date.now()+RETRY_GAP;
    if(legacy.length && ST.sprint===a)saveState();
    if (a.mixV2) return;
    const first = spFresh(a);
    // Keep the old attempt history. Translate pending waits into fresh-question units.
    const oldClock = a.qStep ?? first.length;
    a.qStep = first.length;
    for (const rd of a.redrill || []) {
      const at = Object.keys(a.done).findLastIndex(k => k === (rd.crqKey || 'Q'+rd.q) || k.startsWith((rd.crqKey ? 'RDC:'+rd.crqKey : 'RD'+rd.q)+'x'));
      const gap = at < 0 ? 0 : Object.entries(a.done).slice(at+1).filter(([k,d]) => !k.startsWith('RD') && ['sba','crq'].includes(d.tab)).length;
      rd.dueQ = a.qStep + Math.max(0,10-gap, (rd.dueQ ?? oldClock)-oldClock);
    }
    a.mixV2 = true;
    a.drillCh = null;
    a.mixSlot = 0;
  }
  function spBuild(a) {
    spUpgrade(a);
    const used = new Set([...Object.keys(a.done || {}), ...(a.skip || [])]);
    const pinned = Object.values(a.pins || {}).sort((x, y) => Number(y.key === a.current) - Number(x.key === a.current));
    const rrUsed = new Set(pinned.flatMap(x => x.ids || []));
    const pinnedQids = new Set(pinned.filter(x => x.q).map(x => x.q));
    const pinnedCrqs = new Set(pinned.filter(x => x.tab === 'crq' && x.c && x.part).map(x => x.c + ':' + x.part));
    const picked = pinned.slice();
    const nByTab = {}, nByCh = {}, nByKind = {};
    function count(x) {
      used.add(x.key);
      for (const [map, key] of [[nByTab, x.tab], [nByCh, x.ch], [nByKind, x.tab + x.ch]]) map[key] = (map[key] || 0) + 1;
    }
    pinned.forEach(count);

    const rows = [];
    const practice = {}, cases = {};
    for (const [key,d] of spFresh(a)) {
      const k = d.tab + d.ch;
      practice[k] = (practice[k] || 0) + 1;
      if (d.tab === 'crq') cases[key.split(':')[0]] = true;
    }
    const cycle = ['sba','sba','sba','crq','sba','sba','rapid'];
    let slot = a.mixSlot || 0;
    const track = x => {
      if (x.tab === 'lessons' || x.redrill) return;
      const k = x.tab + x.ch;
      practice[k] = (practice[k] || 0) + 1;
      if (x.c) cases[x.c] = true;
      slot++;
    };
    pinned.forEach(track);
    const stepNow = a.stepCount || 0;
    const qNow = a.qStep ?? Object.keys(a.picks || {}).length;
    const recent = (a.history || []).slice(-6);
    const redrillList = a.redrill || [];
    const redrillMap = new Map(redrillList.filter(r => r.q).map(r => [r.q, r]));
    // 1. Targeted Chapter Crash Recap right after a miss / reveal / shaky flag
    if (a.needRecapCh != null) {
      const ch = a.needRecapCh;

      const focusIdx = spBestFocusIndex(ch, a.last?.q);

      if (!pinned.some(x => x.urgentRecap)) {
        const l = getLesson(ch);
        const key = 'RC' + ch + '-' + stepNow;
        if (!used.has(key) && l) {
          rows.push({
            tab: 'lessons', key, ch,
            title: l.title,
            focusIdx,
            triggerQ: a.last?.q || null, triggerC: a.last?.c, triggerPart: a.last?.part,
            urgentRecap: true,
            why: a.last?.q ? ('Targeted recap for Q' + a.last.q) : ('Crash recap · Ch ' + ch),
            rank: 340
          });
        }
      }
    }

    // 2. Spaced re-drills require both the time gap and new questions.
    for (const rd of redrillList) {
      const dueQ = rd.dueQ ?? ((rd.dueAt || 0) + 7);
      const due = retryReady(a,rd);
      if (pinnedQids.has(rd.q)) continue;
      const q = DATA.qbank[rd.q - 1];
      if (!q) continue;
      const key = retryKey(rd);
      if (used.has(key)) continue;
      const l = getLesson(q.ch);
      const item = {
        tab: 'sba', key, ch: q.ch, q: q.id,
        title: l.title,
        redrill: true,
        dueNow: due,
        dueQ,
        misses: rd.misses || 1,
        why: due ? (retryHistory(a,rd)) : ('Re-drill in ' + Math.max(1, dueQ - qNow) + ' Qs'),
        rank: 260 + Math.min(30, Math.max(0, qNow - dueQ) * 5) + (rd.misses || 1) * 8
      };
      if (due) rows.push(item);

    }

    // 3. All MCQs, Chapter Crash Recaps, CRQ Fast-Cram parts, and High-Yield Rapid Review bursts
    for (const { l, qs, weight } of spByChapter) {
      const ch = l.id;
      let bad = 0, good = 0;
      for (const q of qs) {
        const ans = a.picks?.[q.id] || ST.ans[q.id];
        if (ans === '?') bad++;
        else if (ans) ans === q.answer ? good++ : bad++;
      }
      const weakRatio = (bad + 1) / (good + bad + 3);
      const boost = Math.max(-8, Math.min(28, a.weak?.[ch] || 0));

      const baseScore = weight + 8 * weakRatio + boost * .25 - recent.filter(x => x === ch).length * 1.2;

      const add = (tab, key, extra, info) => {
        if (used.has(key)) return;
        const jit = spJitter(a.seed || 17, key) * (tab === 'sba' || tab === 'crq' ? 7 : 5);
        rows.push({ tab, key, ch, rank: baseScore + extra + jit, ...info });
      };

      // MCQs (strictly prioritized by exam importance!)
      for (const q of qs) {
        if (pinnedQids.has(q.id) || redrillMap.has(q.id)) continue;
        const pickedInSprint = a.picks?.[q.id];
        if (pickedInSprint) continue;
        const alreadyRight = ST.ans[q.id] === q.answer && !ST.wrongEver[q.id];
        if (alreadyRight) continue;
        const tier = spQuestionTier(q);
        const prevWrong = !!(ST.wrongEver[q.id] || (ST.ans[q.id] && ST.ans[q.id] !== q.answer) || ST.revealed?.[q.id]);
        const multiYr = Math.min(12, Math.max(0, (q.yrs?.length || 1) - 1) * 6);
        const extra = tier.pts + multiYr + (prevWrong ? 22 : 0) + (ST.saved[q.id] ? 6 : 0);
        const why = prevWrong
            ? ('Previously missed · ' + tier.tag)
            : (tier.tag + (q.yrs?.length > 1 ? ' · ' + q.yrs.length + ' yrs' : ''));
        add('sba', 'Q' + q.id, extra, { q: q.id, title: l.title, why });
      }

      // Note: Crash Recaps are strictly miss/reveal-triggered (never injected unprompted into the regular queue).

      // High-value CRQ parts (Past & Predicted, fast-cram style)
      for (const c of DATA.crqs.filter(c => c.ch === ch)) {
        const isPastC = c.source_type === 'past';
        const isPredC = c.source_type === 'extra_pred';
        c.subs.forEach((s, i) => {
          const k = c.id + ':' + s.label;
          if (pinnedCrqs.has(k)) return;
          if (!a.started?.[k] && ST.crqDrafts[k]?.trim()) return;
          const extra = (isPredC ? 36 : isPastC ? 34 : 18) - i * 2 + (a.started?.[k] ? 10 : 0);
          add('crq', k, extra, {
            c: c.id, part: s.label, title: c.title,
            why: (isPredC ? 'Predicted CRQ' : 'Past MDCU CRQ') + ' · Guided answer'
          });
        });
      }

      // High-yield Rapid Review formula/keyword bursts
      const rrSeen = a.rrSeen || {};
      const rr = RR_ALL.filter(it => +it.ch === ch && !rrSeen[it.id] && !rrUsed.has(it.id) && !(a.rrSkip || []).includes(it.id))
        .sort((x, y) => Number(y.hy) - Number(x.hy));
      for (let i = 0; i < rr.length; i += 5) {
        const ids = rr.slice(i, i + 5).map(it => it.id);
        add('rapid', 'R' + ids[0], (rr[i].hy ? 14 : 2) + (bad ? 8 : 0), {
          ids, title: l.title,
          why: rr[i].hy ? 'High-yield rapid formulas & keywords' : 'Quick recall burst'
        });
      }
    }

    // Breadth-first high-yield practice cycle: 3 MCQs -> 1 CRQ -> 2 MCQs -> 1 Rapid Review burst.
    // Recaps are triggered by missed, revealed or uncertain MCQs.
    let qsSinceRedrill = a.last?.redrill ? 0 : (a.qsSinceRedrill ?? 3);
    if (pinned.some(x=>x.redrill)) qsSinceRedrill = 0;
    else if (pinned.some(x=>x.q || x.c)) qsSinceRedrill++;
    while (rows.length) {
      const slotTab = cycle[slot % cycle.length];
      const hasNonRedrill = rows.some(r => !r.redrill);
      let bestIdx = -1, bestScore = -Infinity;

      // Priority 1: Instant Crash Recap right after a miss / reveal
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].urgentRecap && rows[i].rank > bestScore) { bestScore = rows[i].rank; bestIdx = i; }
      }
      // Retry only after two fresh questions, never count a recap as spacing.
      if (bestIdx < 0 && (qsSinceRedrill >= 2 || !hasNonRedrill && qsSinceRedrill > 0)) {
        for (let i = 0; i < rows.length; i++) {
          const x = rows[i];
          if (x.dueNow && x.rank > bestScore) { bestScore = x.rank; bestIdx = i; }
        }
      }
      // Priority 4: Strictly honor the cycle slot's tab (so CRQ, Rapid Review, and Recap actually appear on schedule!)
      if (bestIdx < 0) {
        const wantTab = slotTab;
        const slotMatches = [];
        for (let i = 0; i < rows.length; i++) {
          if (!rows[i].dueNow && rows[i].tab === wantTab) slotMatches.push(i);
        }
        const candidates = slotMatches.length ? slotMatches : rows.map((_, i) => i).filter(i => !rows[i].dueNow);
        // First sample the six major chapters, then all remaining MCQ chapters.
        // Once covered, allocate the next question by practice count / syllabus weight.
        const scores = {};
        for (const i of candidates) {
          const x = rows[i];
          const k = x.tab + x.ch;
          if (!(k in scores)) {
            const n = practice[k] || 0;
            scores[k] = x.q ? (!n ? (spCore.includes(x.ch) ? 2000 : 1000) : -180 * n / spWeight(x.ch))
              : x.c ? -18*n : -8*(nByCh[x.ch]||0);
          }
          const sc = x.rank + scores[k] + (x.c && !cases[x.c] ? 24 : 0);
          if (sc > bestScore) { bestScore = sc; bestIdx = i; }
        }
      }
      if (bestIdx < 0) break;
      const best = rows[bestIdx];
      rows[bestIdx] = rows[rows.length - 1];
      rows.pop();
      picked.push(best);
      count(best);
      if (best.redrill) qsSinceRedrill = 0;
      else if (best.tab === 'sba' || best.tab === 'crq') qsSinceRedrill++;
      track(best);
    }
    return picked;
  }

  function spRefresh() {
    if (!spMode()) return;
    const a = spState();
    spPlan = spBuild(a);
    if (a.current) spPlan.sort((x, y) => Number(y.key === a.current) - Number(x.key === a.current));
  }

  // One decision and one common distractor per source section, in source order.
  const spFocus=[
    [
      ["EBM · 5A · Three pillars", "Evidence-Based Medicine (EBM) ไม่ใช่การทำตามงานวิจัยหรือ RCT อย่างเดียว แต่คือการผสาน 3 เสาหลัก ได้แก่ หลักฐานวิจัยที่ดีที่สุด ประสบการณ์ทางคลินิกของแพทย์ และค่านิยมหรือบริบทของผู้ป่วย เวลาเจอโจทย์ทางคลินิกให้เดินตามวงจร 5A คือ Ask (ตั้งคำถาม PICO), Acquire, Appraise, Apply และ Assess", "ข้อสอบชอบหลอกว่า EBM คือการยึดผลวิจัยเป็นใหญ่จนตัดความต้องการผู้ป่วยออก หรือหลอกลืมขั้นสุดท้ายคือ Assess ซึ่งต้องกลับมาประเมินผลหลังนำไปใช้จริงเสมอ"],
      ["Study design · Cohort vs case-control", "วิธีแยก Study design ให้แม่นใน 5 วินาทีคือถาม 2 ข้อตามลำดับ: (1) ผู้วิจัยเป็นคนกำหนดหรือสุ่ม exposure เองไหม ถ้าสุ่มคือ RCT ถ้าสังเกตตามจริงคือ Observational (2) ในงาน observational เริ่มแบ่งกลุ่มจากอะไร ถ้าเริ่มจาก exposure แล้วตามดูผลคือ Cohort ถ้าเลือกคนป่วยกับไม่ป่วยก่อนแล้วย้อนดูประวัติคือ Case-control", "เห็นคำว่า retrospective หรือดึงข้อมูลเวชระเบียนย้อนหลัง (claims database) ห้ามเหมารวมว่าเป็น case-control ทันที ต้องดูว่าแบ่งกลุ่มตั้งต้นจาก exposure หรือจากโรค"],
      ["Critical appraisal · Bias vs random error", "ประเมินงานวิจัยทุกบทด้วย 3 คำถามหลักตามลำดับ ได้แก่ Validity (เชื่อถือได้ไหม มี bias ไหม), Results (ขนาดผลใหญ่แค่ไหนและ 95% CI แม่นแค่ไหน) และ Applicability (คนไข้ในงานคล้ายคนไข้เราไหม) โดยแยก error 2 แบบให้ชัด: Random error ลดได้ด้วยการเพิ่ม sample size แต่ Systematic error หรือ Bias เกิดจากวิธีทำวิจัยที่เอนเอียง", "การเพิ่มขนาดตัวอย่างให้ใหญ่มากช่วยลดแค่ random error ให้ CI แคบลง แต่ไม่ช่วยแก้ bias เดิม และไม่ได้ทำให้กลุ่มตัวอย่างเป็นตัวแทนประชากร (ต้องใช้ random sampling)"],
      ["p-value · Power · Type I/II error", "ค่า p-value คือความน่าจะเป็นที่จะเห็นผลต่างขนาดนี้หรือสุดโต่งกว่านี้หากสมมติฐานว่าง H₀ เป็นจริง (สองกลุ่มไม่ต่างกัน) ไม่ใช่โอกาสที่ H₀ เป็นจริง ส่วน Type I error (α) คือสรุปผิดว่าต่างทั้งที่ไม่ต่าง และ Type II error (β) คือพลาดความต่างที่มีจริง โดย Power = 1 − β และ 95% CI ของ ratio ห้ามคร่อม 1 ส่วน difference ห้ามคร่อม 0", "ค่า p น้อยกว่า 0.05 บอกแค่ไม่น่าเกิดจากความบังเอิญ ไม่ได้แปลว่ายาออกฤทธิ์แรงหรือสำคัญทางคลินิก และถ้า 95% CI ของ RR หรือ HR คร่อมเลข 1 ถือว่าไม่มีนัยสำคัญทางสถิติ"],
      ["Risk · Odds · RR · OR · NNT", "Risk คือคนเกิดเหตุหารคนทั้งหมด ส่วน Odds คือคนเกิดเหตุหารคนไม่เกิดเหตุ เช่น เกิดเหตุ 20 ใน 100 คน จะได้ risk 20/100 (20%) แต่ odds คือ 20/80 (0.25) โดย RR ใช้ใน RCT หรือ Cohort, OR ใช้ใน Case-control หรือ logistic regression และ HR ใช้กับอัตราเร็วการเกิดเหตุตามเวลา เวลาแปลให้คนไข้ฟังให้หา ARR = CER − EER แล้วคำนวณ NNT = 1 / ARR ปัดขึ้นเป็นจำนวนเต็ม", "เมื่อโรคพบบ่อยตั้งแต่ 10% ขึ้นไป ค่า OR จะห่างออกจากเลข 1 มากกว่า RR เสมอจนดูเหมือนผลแรงเกินจริง และอย่าเผลอเอา RRR ไปเป็นตัวหารหา NNT แทน ARR"],
      ["Regression · Statistical test", "เลือก regression จากชนิดของ outcome ก่อนเสมอ: ถ้าผลลัพธ์เป็นตัวเลขต่อเนื่องใช้ linear regression (ได้ค่า Beta หรือ adjusted mean difference), ถ้าเป็นใช่หรือไม่ (binary) ใช้ logistic regression (ได้ adjusted OR) และถ้าสนใจระยะเวลาจนเกิดเหตุพร้อมมีผู้ป่วยหลุดติดตาม (censoring) ใช้ Cox proportional hazards regression (ได้ HR)", "ถ้าข้อมูลมีทั้งระยะเวลาก่อนเกิดเหตุและ censoring ห้ามใช้ logistic regression เพราะจะทิ้งข้อมูลเวลาทั้งหมด ส่วนข้อมูลเบ้ที่มีศูนย์เยอะอย่าง ICU-free days ไม่ควรใช้ t-test"]
    ],
    [
      ["PICO · Scientific thinking", "วิทยาศาสตร์ก้าวหน้าด้วยการตั้งสมมติฐานแล้วพยายามหักล้าง (refute) สิ่งที่ขัดแย้งออก ไม่ใช่หาหลักฐานมาเชียร์ความเชื่อเดิม (confirmation bias) ก่อนค้นงานวิจัยต้องจัดคำถามคลินิกให้ครบ 4 ช่องตามกรอบ PICO คือ P (กลุ่มผู้ป่วย), I (การรักษาหรือปัจจัยที่สนใจ), C (ตัวเปรียบเทียบ) และ O (ผลลัพธ์ที่ต้องการวัด)", "โจทย์มักให้คำถามที่ฟังดูละเอียดแต่ขาดตัวเปรียบเทียบ (C) หรือขาดผลลัพธ์ที่วัดได้จริง (O) และจำไว้ว่าหลักฐานวิจัยไม่เคยพิสูจน์ยืนยันสมมติฐานได้ 100%"],
      ["Cohort vs case-control · Research designs", "การเลือก study design ขึ้นอยู่กับคำถามวิจัย ไม่ใช่ว่า RCT ดีที่สุดทุกเรื่อง: ถ้าอยากเข้าใจมุมมองหรือเหตุผลคนไข้ใช้ Qualitative, วัดความชุก ณ จุดเวลาเดียวใช้ Cross-sectional และพิสูจน์ผลการรักษาใช้ RCT ส่วนงานสังเกตเชิงเปรียบเทียบ ถ้าแบ่งตาม exposure แล้วตามดูโรคคือ Cohort แต่ถ้าเลือกคนมีโรคกับไม่มีโรคก่อนแล้วย้อนดูประวัติคือ Case-control", "คำว่า retrospective อย่างเดียวใช้ตัดสิน design ไม่ได้ และอย่าตอบว่า RCT เหมาะกับทุกคำถาม เพราะเรื่องที่สุ่มให้รับความเสี่ยงไม่ได้หรือคำถามเชิงประสบการณ์ต้องใช้วิธีอื่น"],
      ["Sampling vs randomization", "แยกสองคำนี้ให้ขาด: Random sampling (probability sampling) คือการสุ่มดึงคนจากประชากรเป้าหมายเพื่อให้ได้กลุ่มตัวอย่างที่เป็นตัวแทนจริง (เพิ่ม external validity) ส่วน Randomization คือการสุ่มแบ่งคนที่เข้าร่วมแล้วเข้ากลุ่มทดลองกับควบคุมเพื่อให้ตัวแปรกวนสมดุลกัน (เพิ่ม internal validity)", "กลุ่มตัวอย่างขนาดใหญ่ยังลำเอียงได้ถ้าเลือกคนผิดกลุ่ม และการตั้งเกณฑ์คัดเข้า–คัดออกเข้มงวดเกินไปยิ่งลดความเป็นตัวแทนประชากร ส่วน informed consent เป็นเรื่องจริยธรรมไม่เกี่ยวกับอคติการสุ่ม"]
    ],
    [
      ["Diagnostic bias · Verification & incorporation", "หัวใจความน่าเชื่อถือของงานวิจัยชุดตรวจ (index test) คือผู้ป่วยทุกคนควรได้รับ reference standard (gold standard) ที่เชื่อถือได้และประเมินผลแบบ blind กัน หากส่งเฉพาะคนที่ index test บวกไปตรวจยืนยันจะเกิด partial verification bias (work-up bias) ทำให้ Sensitivity สูงเกินจริงและ Specificity ต่ำเกินจริง ส่วนการนำ index test ไปเป็นเกณฑ์วินิจฉัยเองเรียก incorporation bias", "หากงานวิจัยคัดเฉพาะคนป่วยหนักชัดเจนมาเทียบกับคนแข็งแรงสมบูรณ์ (spectrum bias) ชุดตรวจจะดูแม่นเกินจริง ทั้งที่พอเจอผู้ป่วยอาการก้ำกึ่งในคลินิกอาจแยกโรคได้ไม่ดี"],
      ["2×2 · Sensitivity vs PPV", "เขียนตาราง 2×2 ด้วย TP, FP, FN, TN จะไม่สลับช่อง: Sensitivity = TP/(TP+FN) คือในคนเป็นโรคตรวจเจอเท่าไร ใช้คัดกรองและตัดโรค (SnNOut) ส่วน Specificity = TN/(TN+FP) คือในคนไม่ป่วยตรวจลบเท่าไร ใช้ยืนยันโรค (SpPIn) ขณะที่ PPV = TP/(TP+FP) และ NPV = TN/(TN+FN) หารตามแถวผลตรวจเพื่อดูว่าเชื่อผลบวกหรือลบได้แค่ไหน", "Sensitivity กับ Specificity คงที่ตามตัวชุดตรวจ แต่ถ้าความชุก (prevalence) ลดลง PPV จะลดลงทันที ดังนั้นเวลาโจทย์ถามคุณสมบัติชุดตรวจสำหรับยืนยันโรค (rule in) ต้องตอบ high specificity ไม่ใช่ PPV"],
      ["ROC · AUC", "เมื่อผลตรวจเป็นค่าต่อเนื่อง การขยับจุดตัด (cut-off) จะทำให้ Sensitivity กับ Specificity เปลี่ยนสวนทางกันเสมอ จึงนำทุกจุดตัดมาพล็อตเป็นกราฟ ROC โดยแกนตั้ง Y คือ Sensitivity (TPR) และแกนนอน X คือ 1 − Specificity (FPR) ยิ่งเส้นโค้งชิดมุมซ้ายบนยิ่งแยกโรคได้ดี โดย AUC = 0.50 คือเดาสุ่ม และเข้าใกล้ 1.0 คือแยกคนป่วยออกจากคนไม่ป่วยได้แม่นมาก", "ระวังจำแกนนอนผิดเป็น Specificity เฉยๆ (ที่ถูกคือ 1 − Specificity) และจำไว้ว่า AUC สูงบอกแค่ความสามารถแยกกลุ่มโดยรวม แต่ไม่ได้บอก cut-off ที่เหมาะกับคนไข้ของเรา"],
      ["Likelihood ratio · Post-test odds", "Likelihood ratio (LR) บอกว่าผลตรวจที่ได้มีโอกาสพบในคนป่วยเป็นกี่เท่าของคนไม่ป่วย โดย LR+ = Sens/(1−Spec) และ LR− = (1−Sens)/Spec (ฝั่งคนป่วยอยู่ตัวเศษเสมอ) ข้อดีคือไม่ขึ้นกับ prevalence และใช้กับผลตรวจหลายระดับได้ วิธีคำนวณทำ 3 ขั้น: แปลง pre-test probability เป็น odds = p/(1−p), คูณด้วย LR เพื่อหา post-test odds แล้วแปลงกลับเป็น probability = odds/(1+odds)", "ห้ามนำ probability ไปคูณกับค่า LR โดยตรงโดยไม่แปลงเป็น odds ก่อนเด็ดขาด และระวังจำสูตร LR− สลับเศษส่วน (ตัวเศษต้องเป็น 1 − Sens เสมอ)"],
      ["Test threshold · Applicability", "ผลตรวจที่แม่นยำจะมีประโยชน์ทางคลินิกก็ต่อเมื่อช่วยให้ตัดสินใจรักษาเปลี่ยนไป โดยเทียบความน่าจะเป็นโรคกับ 2 เส้นแบ่ง: Testing threshold (ต่ำกว่านี้ไม่ตรวจไม่รักษา) และ Treatment threshold (สูงกว่านี้รักษาเลยไม่ต้องรอตรวจ) ชุดตรวจจึงคุ้มสั่งเมื่อ pre-test probability อยู่ตรงกลางและผลบวกหรือลบดัน post-test probability ข้ามเส้นแบ่งได้", "ชุดตรวจมี AUC หรือ LR ดีแค่ไหนก็ไม่ช่วย ถ้าทั้งผลบวกและผลลบยังนำไปสู่แผนการรักษาเดิมไม่ข้าม threshold หรือถ้าโรงพยาบาลเราไม่สามารถทำซ้ำและแปลผลตามเกณฑ์ในงานวิจัยได้จริง"],
      ["Screening bias · Lead-time & length-time", "การคัดกรองโรค (screening) มักเจอ 2 อคติที่หลอกให้ดูเหมือนคนไข้อยู่ได้นานขึ้น: Lead-time bias คือเจอโรคเร็วขึ้นแต่วันเสียชีวิตเท่าเดิม ระยะรอดชีวิตหลังวินิจฉัยจึงดูยาวขึ้นปลอมๆ ส่วน Length-time bias คือการคัดกรองตามรอบมักจับได้แต่โรคที่โตช้าพยากรณ์ดี ขณะที่โรคดุโตเร็วจะแสดงอาการก่อนถึงรอบตรวจ", "อัตรารอดชีวิต 5 ปีที่สูงขึ้นในกลุ่มคัดกรองอาจเป็นภาพลวงตาจาก lead-time หรือ length-time bias ต้องดูว่าลดอัตราการตายจริงจากโรค (mortality) ได้หรือไม่ ส่วนโจทย์คำนวณที่มี prevalence กับ Sens/NPV ให้สมมติ 1,000 คนลงตาราง 2×2"]
    ],
    [
      ["PubMed search · Boolean syntax", "การค้น PubMed ให้รวมคำพ้องความหมายในแนวคิดเดียวกันด้วย OR ภายในวงเล็บ แล้วค่อยเชื่อมคนละแนวคิดด้วย AND เพื่อบีบผลให้ตรงโจทย์ ใส่แท็กฟิลด์ต่อท้ายคำเสมอ เช่น [AU] สำหรับผู้แต่ง และ [jour] สำหรับชื่อวารสารที่สะกดตรงมาตรฐาน NLM ข้อจำกัดสำคัญของ PubMed คือค้นเฉพาะ citation (title, abstract, MeSH) ไม่ค้น full text หรือรูปภาพ และ MEDLINE ย้อนหลังได้ถึงราวปี 1945–1950", "ตัวเชื่อม NOT สลับที่ไม่ได้ (A NOT B ไม่เท่ากับ B NOT A) และอาจเผลอตัดบทความที่ตอบคำถามหลักแต่มีคำนั้นโผล่มาผ่านๆ ทิ้งไปด้วย ส่วนรูปใน NEJM Images ที่ไม่มี abstract จึงค้นชื่อใน PubMed ไม่เจอ"],
      ["Full text · CU Library access", "เมื่อค้นเจอ citation แล้วเปิดอ่าน full text ไม่ได้ ให้ตรวจสอบสิทธิ์ห้องสมุดคณะก่อนอย่าเพิ่งซื้อเอง โดยนอกเครือข่ายคณะสามารถเข้าผ่าน CUML1 Proxy Server (cuml1.md.chula.ac.th), ต่อ Chula VPN หรือ OpenAthens ส่วนบน Google Scholar ให้ตั้งค่า Settings → Library links → ค้นหา Chulalongkorn เพื่อแสดงปุ่ม Find it@Chula และถ้าคณะไม่ได้บอกรับให้ขอผ่านระบบ ILL", "การค้น citation ไม่เจอกับไม่มีสิทธิ์เปิดอ่าน full text เป็นคนละปัญหา และหากเปิด Google Scholar จากนอกคณะโดยยังไม่ตั้ง Library links หรือไม่ต่อ VPN/proxy จะมองไม่เห็นปุ่ม Find it@Chula"],
      ["Search errors · PubMed tags", "เวลาค้นบทความหรือภาพใน PubMed ไม่เจอให้ตรวจ 3 จุดหลัก ได้แก่ (1) ชื่อวารสารในแท็ก [jour] สะกดตรงมาตรฐาน NLM ทุกคำหรือยัง, (2) วางแท็ก [AU] ต่อท้ายชื่อผู้แต่งถูกต้องไหม และ (3) คำที่ค้นอาจอยู่ในเนื้อหาเต็มหรือในรูปภาพอย่างเดียวซึ่ง PubMed ไม่ดัชนี กรณีนั้นให้หาจากชื่อวารสาร ปี เล่ม และหน้า หรือค้นเสริมใน Google Scholar และ Scopus", "ข้อสอบเก่าออกซ้ำว่าต้องวางแท็ก [AU] ต่อท้ายชื่อเสมอ และอย่าด่วนสรุปว่าค้น PubMed ไม่เจอแปลว่าไม่มีบทความนั้นตีพิมพ์ เพราะคำที่อยู่ในรูปภาพอย่างเดียวหรือบทความเก่ากว่าปี 1945 จะไม่ขึ้นใน PubMed"]
    ],
    [
      ["Vulnerability · Belmont · Privacy", "หลักจริยธรรม Belmont Report มี 3 ข้อคือ Respect for persons (เคารพ autonomy และปกป้องกลุ่มเปราะบาง), Beneficence (เพิ่มประโยชน์ ลดโทษ) และ Justice (คัดเลือกอย่างเป็นธรรม) กลุ่มเปราะบาง (vulnerable subjects) คือผู้ที่มีอำนาจตัดสินใจลดลงหรือถูกกดดันง่าย เช่น เด็ก ผู้ป่วยระยะสุดท้าย (terminally ill) หรือคนไข้ของผู้วิจัยเอง ส่วนในแบบเก็บข้อมูล (CRF) ต้องใช้รหัส study code และบันทึกเฉพาะอายุ", "การเป็นผู้ป่วยทั่วไปไม่ได้แปลว่าให้ consent ไม่ได้ แต่ผู้ป่วยมะเร็งระยะสุดท้ายหรือคนไข้ในความดูแลของผู้วิจัยถือว่าเปราะบางต้องให้คนกลางช่วยขอ consent และใน CRF ห้ามใส่ชื่อหรือวันเดือนปีเกิด (Date of birth)"],
      ["IRB review · ICF", "การพิจารณา IRB แบ่ง 3 ระดับตามความเสี่ยง: Exempt (เสี่ยงต่ำมาก เช่น ข้อมูลสาธารณะหรือระบุตัวตนไม่ได้แล้ว), Expedited (ไม่เกิน minimal risk เช่น เวชระเบียนหรือตัวอย่างเหลือทิ้ง) และ Full Board (เกิน minimal risk เช่น ทดลองยาใหม่หรือกลุ่มเปราะบาง) เอกสาร ICF ประกอบด้วย Information sheet กับ Consent form โดยผู้ใหญ่อายุตั้งแต่ 18 ปีเซ็น consent ส่วนเด็ก 7–12 ปีเซ็น assent ร่วมกับผู้ปกครอง", "งาน retrospective chart review ไม่ได้เข้าข่าย Exempt โดยอัตโนมัติ (มักเป็น Expedited) และต้องแยกระดับการพิจารณา IRB ออกจากคำถามว่าขอยกเว้น consent (waiver) ได้หรือไม่"],
      ["Research misconduct · FFP", "ความผิดร้ายแรงทางจริยธรรมวิจัย (FFP) มี 3 แบบ: Fabrication คือเมคข้อมูลหรือผู้ป่วยที่ไม่มีจริงขึ้นมาทั้งหมด, Falsification คือบิดเบือนข้อมูลจริง เช่น ตัด outlier ทิ้งตามใจเพื่อให้ได้ p น้อยกว่า 0.05 และ Plagiarism คือคัดลอกข้อความหรือไอเดียผู้อื่นโดยไม่อ้างอิง วิธีเลี่ยง plagiarism คืออ่านให้เข้าใจ ปิดต้นฉบับ แล้วเขียนใหม่ด้วยภาษาตัวเองพร้อมอ้างอิง", "การตีพิมพ์ผลลบ (negative result) หรือการขอขยายเวลาทุนวิจัยเมื่อทำไม่เสร็จไม่ถือว่าผิดจริยธรรม และวิธีที่ช่วยลด plagiarism ได้น้อยที่สุดตามข้อสอบเก่าคือการแจ้งเจ้าของวารสารก่อนเขียน"],
      ["Retraction · PubMed notice", "เมื่อบทความวิจัยมีปัญหาความน่าเชื่อถือร้ายแรง วารสารจะประกาศถอนตีพิมพ์ (Retraction) เช่น คดีฐานข้อมูลปลอม Surgisphere เรื่อง HCQ ใน Lancet 2020 บทความที่ถูกถอนจะไม่ถูกลบหายไปจาก PubMed แต่จะยังค้นเจอพร้อมป้ายกำกับ Retracted Publication และมี retraction notice ชี้แจงเหตุผลเพื่อป้องกันการนำไปอ้างอิงผิดต่อ", "เห็นคำว่า retracted อย่าด่วนสรุปทันทีว่าเป็นการทุจริตเสมอไป เพราะบางครั้งเกิดจากความผิดพลาดโดยสุจริต (honest error) เช่น วิเคราะห์สถิติผิด ต้องอ่านเหตุผลใน retraction notice ก่อนเสมอ"]
    ],
    [
      ["Data types · Nominal, ordinal, interval, ratio", "ชนิดของตัวแปรเป็นตัวกำหนดทั้งกราฟและสถิติ: Nominal คือกลุ่มที่เรียงลำดับไม่ได้ (หมู่เลือด เพศ), Ordinal คือกลุ่มที่เรียงมากน้อยได้แต่ช่วงห่างแต่ละขั้นไม่เท่ากัน (NYHA class, staging, pain score), Interval คือตัวเลขที่ช่วงห่างเท่ากันแต่ไม่มีศูนย์แท้ (อุณหภูมิ °C หรือ °F) และ Ratio คือตัวเลขที่มีศูนย์แท้จริงเทียบเป็นเท่าได้ (น้ำหนัก ส่วนสูง อายุ)", "ตัวเลขที่ใช้เป็นรหัสแทนกลุ่ม (เช่น 1 = ชาย, 2 = หญิง) ก็ยังเป็น nominal และอย่าหลงตอบว่าอุณหภูมิ °F เป็น ratio เพราะ 0 °F ไม่ได้แปลว่าไร้ความร้อน (ศูนย์แท้มีเฉพาะหน่วย Kelvin)"],
      ["Surrogate outcome · PROMs", "ผลลัพธ์ทางคลินิกแบ่งเป็น 2 ฝั่ง: Patient-important outcome คือสิ่งที่ผู้ป่วยรู้สึก ใช้ชีวิต หรือรอดชีวิตได้จริง (mortality, stroke, คุณภาพชีวิต) ส่วน Surrogate outcome คือตัวชี้วัดตัวแทนหรือค่า lab (LDL, ความดัน, HbA1c, PVC) ซึ่งวัดได้เร็วกว่า สำหรับอาการที่วัดด้วยเครื่องไม่ได้ เช่น ปวดหรือซึมเศร้า ใช้แบบประเมิน PROMs ที่ผ่านการ validate ในบริบทไทยแล้ว", "ค่า lab หรือ surrogate ที่ดีขึ้นไม่ได้รับประกันว่าจะลดการเสียชีวิตหรือช่วยผู้ป่วยได้จริง เพราะตัวชี้วัดนั้นอาจไม่อยู่บนเส้นทางสาเหตุหลักหรือยามีผลข้างเคียงร้ายแรงทางอื่น"],
      ["Reliability vs validity · FCCC", "กฎเหล็กเครื่องมือวัดคือ Random error ทำลาย Reliability (ความเที่ยง วัดซ้ำแล้วได้ค่าเกาะกลุ่มเดิม เช่น test-retest, inter-rater, Cronbach's α) ส่วน Systematic error ทำลาย Validity (ความตรง วัดได้ตรงเป้าที่ตั้งใจ) ประเภทหลักของ Test Validity มี 4 แบบจำว่า FCCC ได้แก่ Face, Content, Criterion และ Construct และในงานหลายศูนย์ต้องคุมมาตรฐานวิธีวัดให้เหมือนกัน", "รูปเป้าธนูที่ลูกศรเกาะกลุ่มแน่นแต่นอกกลางเป้าแปลว่า Reliable, not valid และระวังข้อสอบหลอกถามประเภทหลักของ test validity โดยเอา Convergent validity มาเป็นตัวลวง"],
      ["Inter-rater agreement · Kappa & ICC", "เวลาดูว่าผู้ประเมิน 2 คนอ่านผลตรงกันแค่ไหน ห้ามดูแค่ร้อยละที่ตรงกันเพราะมีโอกาสเดาตรงกันโดยบังเอิญ ถ้าผลเป็นข้อมูลกลุ่ม (nominal/ordinal) ใช้ Cohen's kappa (κ) ซึ่งหักความบังเอิญออกแล้ว (ค่าเข้าใกล้ 1 คือตรงกันสูงมาก) ส่วนถ้าเป็นตัวเลขต่อเนื่องให้ใช้ ICC (Intraclass Correlation Coefficient) หรือ Bland–Altman plot ตามรูปแบบการวัด", "อย่าใช้ค่าสหสัมพันธ์ (correlation, r) แทนการวัด agreement เพราะต่อให้ผู้วัดคนหนึ่งให้ค่าสูงกว่าอีกคน +10 หน่วยทุกครั้งจนค่าไม่ตรงกันเลย ค่า r ก็ยังสูงใกล้ 1.0 ได้"]
    ],
    [
      ["Allocation concealment · Randomization", "RCT ต้องมีกลุ่มควบคุมเพื่อแยกฤทธิ์ยาจากธรรมชาติของโรคและ placebo effect และต้องสุ่ม (randomization) เพื่อให้ตัวแปรกวนทั้งที่รู้และไม่รู้สมดุลกัน แต่การสุ่มจะเสียทันทีถ้าขาด Allocation concealment ซึ่งเป็นขั้นตอนก่อนรับคนเข้าวิจัยที่ทำให้คนรับสมัครเดาไม่ได้ว่าคนไข้รายถัดไปจะได้อยู่กลุ่มไหน (เช่น สุ่มผ่านคอมพิวเตอร์ส่วนกลางหรือซองทึบปิดผนึกเรียงเลข) เพื่อป้องกัน selection bias", "ข้อสอบชอบสลับ Allocation concealment กับ Blinding: concealment เกิดก่อนจัดกลุ่มเพื่อกันคนรับสมัครเลือกคนไข้ ส่วน blinding เกิดหลังจัดกลุ่มแล้ว และใน Table 1 ให้ใช้สายตาดูความสมดุล ห้ามใช้ p-value ตัดสิน"],
      ["Intention-to-treat · Blinding", "หลังจัดกลุ่มแล้วการทำ Blinding (ผู้ป่วย แพทย์ ผู้ประเมินผล ผู้วิเคราะห์) ช่วยลด performance bias และ detection bias โดยถ้าวิธีให้ยาต่างกันจะใช้เทคนิค double-dummy ส่วนการวิเคราะห์ผลมาตรฐานต้องใช้ Intention-to-treat (ITT) คือวิเคราะห์ทุกคนตามกลุ่มที่สุ่มไว้ตั้งแต่แรกเสมอแม้ตอนหลังจะหยุดยาหรือเปลี่ยนกลุ่ม เพื่อรักษาความสมดุลของการสุ่มไว้", "เห็นคำว่า ITT ก็ยังต้องเช็กต่อว่ามีผู้ป่วยหลุดติดตาม (missing outcomes) เยอะไหมและจัดการข้อมูลที่หายอย่างไร เพราะการดึงค่าเก่ามาแทนแบบ LOCF อาจทำให้ผลบิดเบือนได้มาก"],
      ["ARR · RRR · NNT · Sample size", "คำนวณขนาดผล RCT จากความเสี่ยงกลุ่มทดลอง (EER) และกลุ่มควบคุม (CER): RR = EER/CER, ARR = CER − EER, RRR = ARR/CER = 1 − RR และ NNT = 1/ARR (แปลง ARR เป็นทศนิยมแล้วปัดขึ้นเป็นจำนวนเต็ม พร้อมระบุระยะเวลา) เช่น ลดจาก 10% เหลือ 6% ได้ ARR = 0.04 และ NNT = 25 ส่วน NNH = 1/ARI ใช้กับผลข้างเคียง และสูตรเผื่อ drop-out คือ n_adj = n / (1 − dropout rate)", "ค่า RRR มักดูสูงกว่า ARR มาก (ตัวอย่างข้างต้นได้ RRR 40%) ห้ามเผลอเอา RRR (0.40) ไปเป็นตัวหารหา NNT เด็ดขาด ต้องใช้ ARR (0.04) เท่านั้น"],
      ["Non-inferiority · Margin", "Non-inferiority (NI) trial ใช้เมื่อมียามาตรฐานดีอยู่แล้วจนเทียบยาหลอกไม่ได้ เป้าหมายคือพิสูจน์ว่ายาใหม่ไม่ด้อยกว่ายามาตรฐานเกินขอบเขตที่ยอมรับได้ (NI margin, −Δ) วิธีอ่าน 95% CI: ระบุฝั่ง favor new drug และเส้น NI margin หากเส้น 95% CI ทั้งเส้นตกอยู่ฝั่งที่ดีกว่า NI margin โดยไม่ล้ำข้ามเส้นไปก็สรุปได้ว่า non-inferior", "งาน superiority ที่ได้ p มากกว่า 0.05 ห้ามสรุปว่ายาใหม่ non-inferior เพราะอาจแค่ขาด power และใน NI trial ต้องดูทั้ง ITT กับ per-protocol คู่กัน พร้อมระวัง margin ที่ตั้งกว้างเกินจริง"],
      ["Subgroup analysis · Interaction", "การวิเคราะห์กลุ่มย่อย (subgroup analysis) ที่น่าเชื่อถือต้องกำหนดไว้ล่วงหน้า (pre-specified) มีเหตุผลทางชีววิทยา และต้องพิสูจน์ว่าผลการรักษาต่างกันระหว่างกลุ่มย่อยจริงด้วยค่า p for interaction เช่นเดียวกัน การทดสอบผลลัพธ์หลายตัวพร้อมกัน (multiplicity) หรือใช้ composite endpoint ที่เอา soft outcome ปนกับ hard outcome จะเพิ่มความเสี่ยงผลบวกลวงและทำให้แปลผลพลาดได้", "การที่กลุ่มย่อยหนึ่ง significant (p น้อยกว่า 0.05) แต่อีกกลุ่มไม่ significant ยังสรุปไม่ได้ว่าผลการรักษาต่างกันระหว่างสองกลุ่ม ต้องดูค่า p for interaction เท่านั้น"],
      ["Applicability · Baseline risk", "ต่อให้งานวิจัย RCT มี internal validity ดีเยี่ยมก็ยังนำไปใช้ไม่ได้หากผู้ป่วยในงานไม่เหมือนคนไข้จริง (ขาด external validity / applicability) ดังบทเรียน Parachute RCT ที่สุ่มกระโดดร่มจากเครื่องบินที่จอดนิ่งบนพื้น ก่อนนำผลไปใช้จริงจึงต้องเทียบเกณฑ์คัดเลือกและเทียบ baseline risk ของผู้ป่วยเรากับในงานวิจัยเสมอ", "แม้ค่า RR จะคงที่เท่าเดิม แต่ถ้า baseline risk ของผู้ป่วยเราต่ำกว่ากลุ่มทดลองมาก ค่า ARR จะลดลงและ NNT จะพุ่งสูงขึ้นจนประโยชน์ที่ได้อาจไม่คุ้มกับผลข้างเคียงหรือค่าใช้จ่าย"],
      ["Interim analysis · Stopping rule", "การวิเคราะห์ข้อมูลระหว่างที่งานวิจัยยังไม่จบ (interim analysis) เพื่อพิจารณาหยุดการทดลองก่อนกำหนด จะต้องวางแผนช่วงเวลาตรวจและกำหนด stopping rule ที่เข้มงวดขึ้นไว้ล่วงหน้า (เช่น O'Brien–Fleming) เพื่อคุมโอกาสผลบวกลวง นอกจากนี้ใน RCT ยังมีรูปแบบเฉพาะอย่าง Cluster RCT (สุ่มระดับวอร์ดเพื่อกัน contamination) และ Factorial design (ทดสอบ 2 การรักษาพร้อมกัน)", "การเปิดดูข้อมูลซ้ำหลายรอบโดยยังใช้เกณฑ์ p น้อยกว่า 0.05 เหมือนเดิมทุกครั้งจะทำให้ Type I error พุ่งสูงขึ้นมาก และงานที่หยุดก่อนกำหนดมักได้ขนาดผลที่ดูดีเกินความเป็นจริง"]
    ],
    [
      ["Protocol vs reporting · PROSPERO & PRISMA", "Narrative review ผู้เขียนเลือกอ้างอิงเองจึงเสี่ยง selection bias สูง ส่วน Systematic review (SR) ตั้งคำถามแคบตาม PICO ใช้คำค้นและเกณฑ์คัดเลือกแบบทำซ้ำได้ โดยมีผู้ประเมินอิสระ 2 คนช่วยคัดกรอง สกัดข้อมูล และประเมินอคติ หากนำตัวเลขมารวมด้วยสถิติจึงเรียก Meta-analysis (MA) ก่อนเริ่มทำลงทะเบียนแผนใน PROSPERO และตอนเขียนรายงานตรวจความครบตาม PRISMA", "Systematic review ไม่จำเป็นต้องรวมผลเป็น Meta-analysis เสมอไป หากงานแต่ละชิ้นต่างกันมากจนรวมตัวเลขไม่ได้ให้สรุปเชิงคุณภาพแทน และอย่าสลับ PROSPERO (ลงทะเบียน protocol) กับ PRISMA (แนวทางรายงาน)"],
      ["Risk of bias · GRADE", "การประเมินคุณภาพใน SR แบ่งเป็น 2 ขั้นแยกกัน: ขั้นแรกประเมินความเสี่ยงอคติของงานวิจัยแต่ละฉบับ (เช่น RoB 2 สำหรับ RCT, ROBINS-I สำหรับ non-RCT, QUADAS-2 สำหรับ diagnostic) จากนั้นขั้นที่สองใช้ระบบ GRADE ตัดสินความเชื่อมั่นของหลักฐานรวมแยกตามแต่ละ outcome เป็น High, Moderate, Low หรือ Very low โดย RCT เริ่มที่ High แล้วค่อยหักคะแนนตาม 5 โดเมน", "หลักฐานชุดเดียวกันอาจมีความเชื่อมั่นแบบ GRADE ต่างกันในแต่ละ outcome เช่น อัตราตายได้ระดับ High แต่ผลข้างเคียงได้ระดับ Low เพราะเหตุการณ์น้อยจน 95% CI กว้าง"],
      ["Forest plot · Heterogeneity", "วิธีอ่าน Forest plot: สี่เหลี่ยมแทนผลและน้ำหนักของแต่ละงาน (n มากสี่เหลี่ยมใหญ่), เส้นแนวนอนคือ 95% CI และข้าวหลามตัด (diamond) คือ pooled estimate ซึ่งถ้าไม่แตะเส้น no effect (ratio = 1, difference = 0) ถือว่า significant เมื่อ I² = 0% (τ² = 0) โมเดล Fixed-effect กับ Random-effects จะให้ผลเท่ากัน แต่ถ้าเชื่อว่า true effect ต่างกันจริงให้ใช้ Random-effects", "อย่าใช้เกณฑ์ I² มากกว่า 50% เพียงอย่างเดียวตัดสินใจเลือกโมเดลเพราะ I² มองไม่เห็นความต่างทางคลินิก และการเปลี่ยนเป็น random-effects ไม่ได้ทำให้ความต่างหายไป ต้องหาสาเหตุต่อด้วย subgroup หรือ sensitivity analysis"],
      ["Funnel plot · Publication bias", "Publication bias เกิดจากงานขนาดเล็กที่ได้ผลลบหรือไม่ต่างมักไม่ได้รับการตีพิมพ์ (file-drawer problem) ทำให้ผลรวมดูดีเกินจริง จึงควรค้น conference abstracts และ ClinicalTrials.gov เพิ่มด้วย วิธีตรวจใช้ Funnel plot (แกน X คือ effect size, แกน Y คือ SE โดยงานใหญ่ SE ต่ำอยู่ยอดบน งานเล็ก SE สูงอยู่ด้านล่าง) ร่วมกับ Egger's test หากรูปร่างกรวยเบี้ยวแหว่งให้สงสัยความไม่สมมาตร", "กรวยเบี้ยวไม่ได้แปลว่าเป็น publication bias เสมอไป (อาจเกิดจาก heterogeneity หรือคุณภาพงานเล็กต่ำกว่าก็ได้) และยิ่งจำนวนงานน้อยกว่า 10 ชิ้น ยิ่งแปลผล Funnel plot และ Egger's test ได้ยาก"],
      ["Pooling outcomes · MD vs SMD", "การรวมผลตัวเลขต่อเนื่องใน Meta-analysis ให้ดูหน่วยและสเกลวัดของแต่ละงานก่อน: ถ้าทุกงานวัด outcome เดียวกันด้วยหน่วยหรือสเกลเดียวกันเป๊ะ (เช่น mmHg) ให้รวมด้วย Mean Difference (MD) แต่ถ้าวัดสิ่งเดียวกันด้วยแบบสอบถามคนละสเกลจึงแปลงเป็นมาตรฐานด้วย Standardized Mean Difference (SMD) ส่วนผลลัพธ์แบบใช่/ไม่ใช่มักรวมเป็น RR หรือ OR", "ต้องเช็กทิศทางคะแนนของแต่ละเครื่องมือให้ตรงกันก่อนนำมารวมผลเสมอ (เช่น บางชุดคะแนนสูงแปลว่าอาการดี แต่บางชุดคะแนนสูงแปลว่าแย่ลง) และสำหรับคำถามการรักษา งานตั้งต้นที่ดีที่สุดสำหรับทำ SR/MA คือ RCT"]
    ],
    [
      ["Cohort entry · Immortal time bias", "ด่านแรกในการแยกงานวิจัยคือผู้วิจัยกำหนด exposure เองหรือไม่ ถ้าไม่ได้กำหนด (เก็บจากการรักษาปกติในคลินิก) จัดเป็น Observational study แม้จะเปรียบเทียบยา A กับยา B ก็ตาม ในงาน Cohort ต้องหาจุดเริ่มติดตาม (cohort entry / time zero) ให้เจอ แล้วเช็กว่าตอนนั้นรู้สถานะ exposure ได้จริงหรือยังและทุกคนยังไม่เกิดโรค", "ถ้าผู้ป่วยต้องมีชีวิตรอดมาระยะหนึ่งก่อนจึงจะได้รับยาและถูกนับเข้ากลุ่มได้ยา แต่ไปนับเวลาตั้งแต่เริ่มติดตามเหมือนกัน จะเกิด immortal time bias ทำให้ยาดูลดอัตราตายดีเกินจริง"],
      ["Incidence vs prevalence · RR vs OR", "Incidence นับเฉพาะผู้ป่วยรายใหม่ในช่วงติดตามหารด้วยประชากรที่ยังเสี่ยงตอนเริ่มต้น ส่วน Prevalence นับทั้งผู้ป่วยเก่าที่ยังป่วยอยู่บวกรายใหม่ ณ ช่วงเวลานั้น ในตาราง 2×2 งาน Cohort คำนวณ risk และ RR ได้ตรงๆ ส่วนงาน Case-control คำนวณได้เฉพาะ OR ซึ่งจะใกล้เคียง RR ก็ต่อเมื่อโรคพบได้น้อย (น้อยกว่า 10%)", "ใน Case-control ทั่วไป จำนวนคนป่วยกับคนไม่ป่วยถูกกำหนดตั้งแต่ตอนเลือกตัวอย่าง จึงห้ามคำนวณ incidence, prevalence หรือ risk และ RR จากสัดส่วนในตาราง 2×2 ตรงๆ"],
      ["Confounding · Propensity score", "Confounding คือปัจจัยที่สามซึ่งสัมพันธ์กับทั้ง exposure และ outcome (แต่ไม่อยู่ตรงกลางเส้นทางสาเหตุ) จนทำให้เห็นความสัมพันธ์ลวง ในงาน observational มักเจอ confounding by indication จึงใช้ multivariable regression หรือ Propensity score ใน retrospective cohort เพื่อปรับสมดุล ส่วนเกณฑ์ Bradford Hill 9 ข้อ มี Temporality (เหตุเกิดก่อนผล) เป็นข้อเดียวที่ขาดไม่ได้", "Propensity score ช่วยปรับสมดุลได้เฉพาะตัวแปรที่วัดและใส่ลงในโมเดลเท่านั้น ไม่สามารถกัน unmeasured confounding ได้เหมือน randomization ใน RCT และไม่ได้ใช้แก้ sampling bias"],
      ["Choosing a test · Parametric vs non-parametric", "เลือกสถิติจากชนิด outcome, จำนวนกลุ่ม และเป็นคนละกลุ่มหรือวัดซ้ำคนเดิม: ตัวเลข 2 กลุ่มอิสระใช้ unpaired t-test (ไม่ปกติใช้ Mann–Whitney U), วัดซ้ำคนเดิมใช้ paired t-test (ไม่ปกติใช้ Wilcoxon) และ 3 กลุ่มขึ้นไปใช้ ANOVA (ไม่ปกติใช้ Kruskal–Wallis) ข้อมูลกลุ่มใช้ Chi-square (ถ้า expected น้อยกว่า 5 เกิน 20% ของช่องใช้ Fisher's exact) และกลุ่มวัดซ้ำใช้ McNemar's test", "เกณฑ์เลือก Fisher's exact test ดูที่ expected frequency น้อยกว่า 5 ไม่ใช่ observed frequency และถ้าวัดคนเดิมก่อน–หลังแล้วจะใช้ paired t-test ต้องตรวจ normality ที่ผลต่าง (difference) ของแต่ละคู่"],
      ["Appraise a cohort · Observational critique", "เวลาวิพากษ์งาน observational ในข้อสอบให้ไล่เช็ก 4 จุดหลัก: วิธีเลือกคนเข้าและกลุ่มควบคุมเป็นตัวแทนไหม (ระวัง Berkson bias), นิยามและวิธีวัด exposure กับ outcome เหมือนกันทั้งสองกลุ่มไหม (ระวัง recall bias ใน case-control), บอกลำดับเวลาก่อนหลังได้ไหม (cross-sectional บอก temporality ไม่ได้) และปรับตัวแปรกวนครบหรือยัง", "งาน observational ขนาดใหญ่มักได้ p น้อยกว่า 0.001 แม้ขนาดความสัมพันธ์จะเล็กมาก (เช่น ค่า r เพียง 0.1) จึงต้องแยกความสำคัญทางสถิติออกจากทางคลินิก และแม้ปรับหลายตัวแปรก็ยังเหลือ residual confounding ได้"],
      ["Distribution · Normality · SD vs SE", "เช็ก normal distribution ก่อนเลือกรายงานค่ากลางจาก 4 ข้อ: histogram เป็นระฆังคว่ำ, Mean ใกล้เคียง Median, SD น้อยกว่าครึ่งหนึ่งของ Mean และผลทดสอบ normality ไม่ significant หากกระจายปกติรายงาน Mean ± SD แต่ถ้าข้อมูลเบ้มากให้ใช้ Median กับ IQR เพื่อลดอิทธิพลค่าสุดโต่ง ส่วน Nested case-control คือการคัดเคสและคอนโทรลแบบจับคู่มาจาก cohort ที่ติดตามไว้แล้ว", "แยก SD กับ SE ให้ขาด: SD บอกความกระจายของข้อมูลรายบุคคล ส่วน SE บอกความไม่แน่นอนของค่าประมาณค่าเฉลี่ย และจำไว้ว่า Mean, Median, Mode เป็นค่ากลาง ไม่ใช่ตัวชี้วัดการกระจาย (dispersion)"]
    ],
    [
      ["Inception cohort · QUIPS", "งานวิจัยพยากรณ์โรค (Prognosis) ตอบว่าต่อไปจะเกิดอะไรขึ้นกับผู้ป่วย รูปแบบมาตรฐานสูงสุดคือ Inception cohort study ซึ่งรวบรวมผู้ป่วยที่อยู่ในจุดเริ่มต้นใกล้เคียงกันของโรค (common early point / time zero) แล้วติดตามไปข้างหน้าจนเกิด outcome ส่วนเครื่องมือประเมินความเสี่ยงอคติของงานพยากรณ์โรคคือ QUIPS 6 โดเมน", "หากคัดเฉพาะผู้รอดชีวิตที่เป็นโรคมานานแล้ว (prevalent cases) หรือเก็บเฉพาะโรงพยาบาลมหาวิทยาลัย (referral bias) จะพลาดกลุ่มที่อาการทรุดหรือเสียชีวิตเร็ว ทำให้พยากรณ์โรคดูดีเกินจริง"],
      ["Kaplan–Meier · Censoring · Cox PH", "ข้อมูลแบบ time-to-event ใช้ Kaplan–Meier วาดกราฟรอดชีวิต โดยเส้นจะหักลดลงเฉพาะเมื่อเกิด event ส่วนผู้ที่หลุดติดตามหรือจบการศึกษาก่อนเกิดเหตุ (right-censored) ยังให้ข้อมูลจนถึงเวลาสุดท้ายที่ตามเจอ เทียบเส้นกราฟ 2 กลุ่มใช้ Log-rank test และปรับตัวแปรกวนหลายตัวใช้ Cox proportional hazards regression เพื่อหา HR โดยต้องเช็กว่าอัตราส่วน hazard คงที่ตามเวลา (PH assumption)", "Censoring ทำให้จำนวนคนที่ยังเสี่ยงหลังจากนั้นลดลงแต่ไม่ทำให้เส้น Kaplan–Meier ตกทันที และระวังกราฟ cumulative incidence ที่วิ่งขึ้นด้านบน (ไม่ใช่ค่า HR) รวมถึงไม่ใช้ logistic regression แทน survival analysis"],
      ["Discrimination vs calibration", "การประเมิน Prognostic model หรือ risk score ต้องดูคู่กัน 2 มิติ: Discrimination (วัดด้วย C-statistic / AUC) คือความสามารถจัดลำดับแยกคนเสี่ยงสูงออกจากคนเสี่ยงต่ำ ส่วน Calibration (ดู Calibration plot เทียบเส้นทแยง 45° หรือ Hosmer–Lemeshow test) คือความตรงกันระหว่างเปอร์เซ็นต์ความเสี่ยงที่ทำนายกับที่เกิดขึ้นจริง เช่น ทำนาย 20% แล้วเกิดจริงใกล้ 20%", "ค่า AUC สูงอย่างเดียวไม่ได้แปลว่าตัวเลขความเสี่ยงแม่นยำ โมเดลอาจทำนายสูงเกินจริง (จุดตกใต้เส้น 45° = overestimate) หรือต่ำเกินจริง (เหนือเส้น = underestimate) จึงต้องดู calibration เสมอ"],
      ["Follow-up · Attrition & prognosis appraisal", "ความน่าเชื่อถือของงานพยากรณ์โรคขึ้นกับ 2 เงื่อนไขการติดตามผล: ระยะติดตามต้องนานพอให้โรคมีเวลาเกิด outcome จริง และต้องตามได้ครบถ้วน (ถ้าหลุดติดตามเกิน 20% เสี่ยง attrition bias สูง โดยเฉพาะเมื่อคนหายมีความเสี่ยงต่างจากคนอยู่ต่อ) เวลาวิพากษ์ใน CRQ ให้ไล่ครบทั้ง inception/time zero, ความครบของการติดตาม, การวัดผลแบบ objective และวิธีปรับตัวกวน", "ระยะติดตามนานกับติดตามได้ครบเป็นคนละเรื่องกัน และแม้ส่วน Validity จะมีจุดอ่อนชัดเจนในข้อสอบ CRQ ก็ยังต้องอ่านต่อและตอบส่วน Results กับ Applicability ให้ครบทุกข้อ"]
    ],
    [
      ["Perspective · Economic costs", "Full Economic Evaluation ต้องเทียบอย่างน้อย 2 ทางเลือกและประเมินทั้งต้นทุนกับผลลัพธ์ ก่อนรวมต้นทุนต้องเช็กมุมมอง (Perspective) เสมอ: Direct medical cost นับทุกมุมมอง, Direct non-medical cost (ค่าเดินทาง ค่าอาหารผู้ป่วย) ยังนับเป็น direct cost แม้ไม่ได้จ่ายโรงพยาบาล ส่วน Indirect cost (productivity loss) นับเฉพาะมุมมองสังคม (Societal) และผู้ป่วย", "Cost analysis ที่คิดเฉพาะเงินโดยไม่เทียบผลลัพธ์ไม่ใช่ Full Economic Evaluation และอย่าสับสนระหว่าง Direct non-medical cost (ค่าเดินทาง) กับ Indirect cost (รายได้ที่เสียจากการลางาน) หรือ Intangible cost (ความเจ็บปวด)"],
      ["QALY · TTO & standard gamble", "QALY = Utility × ปีที่มีชีวิต (Utility มีค่า 0 คือตาย ถึง 1 คือสุขภาพสมบูรณ์) หากผู้ป่วยเปลี่ยนภาวะสุขภาพหลายช่วงให้นำแต่ละช่วงมาคูณแล้วบวกกัน วิธีวัด Utility โดยตรงคือ VAS (ขีดสเกล), Time Trade-Off หรือ TTO (ยอมแลกปีชีวิตเพื่อสุขภาพดี) และ Standard Gamble หรือ SG (ยอมรับความเสี่ยงตายเพื่อลุ้นหายขาด) ส่วนวิธีอ้อมที่นิยมคือ EQ-5D", "แยกโจทย์ TTO กับ SG ให้ชัด: ถ้าให้ยอมแลกหรือสละปีชีวิตคือ Time Trade-Off แต่ถ้าให้เสี่ยงดวงกับการผ่าตัดที่มีโอกาสเสียชีวิตคือ Standard Gamble"],
      ["ICER · CE plane · WTP threshold", "ICER คือต้นทุนส่วนเพิ่มต่อผลลัพธ์ที่เพิ่มขึ้น 1 หน่วย คำนวณจาก (C_new − C_old) ÷ (E_new − E_old) โดยตั้งทิศทางลบเหมือนกันทั้งเศษและส่วน บน CE plane หากตกขวาล่าง (ถูกลงและดีกว่า = Dominant) ให้รับเลย, ซ้ายบน (แพงขึ้นและแย่กว่า = Dominated) ให้ตัดทิ้ง และขวาบน (แพงขึ้นแต่ดีกว่า) ต้องเทียบ ICER กับเกณฑ์ WTP threshold (ของไทยคือ 160,000 บาทต่อ QALY)", "ห้ามใช้ Average CER (ต้นทุนหารผลของทางเลือกเดียว) แทน ICER และหากได้ ICER ติดลบต้องดูทิศทางเศษกับส่วนเสมอ เพราะทั้งฝั่ง Dominant (ถูกลง-ดีกว่า) และ Dominated (แพงขึ้น-แย่กว่า) ให้ค่าติดลบได้ทั้งคู่"],
      ["Decision tree vs Markov · Sensitivity analysis", "เมื่อรอผล RCT ระยะยาวไม่ได้จึงใช้ Decision modeling 2 แบบ: Decision tree (decision node สี่เหลี่ยม, chance node วงกลม, terminal node สามเหลี่ยม) เดินหน้าทางเดียว เหมาะกับเหตุการณ์เฉียบพลันระยะสั้น คำนวณย้อนกลับด้วย EV = Σ(prob × outcome) ส่วน Markov model เหมาะกับโรคเรื้อรังที่ย้ายสถานะสุขภาพซ้ำหลายรอบ แล้วทำ Sensitivity analysis เช็กว่าเปลี่ยนสมมติฐานแล้วผลเปลี่ยนไหม", "โรคเรื้อรังที่กลับมาเป็นซ้ำได้ (เช่น มะเร็ง โรคหัวใจ) ห้ามเลือก Decision tree ต้องใช้ Markov model และอย่าสับสนระหว่างการคำนวณ expected value กับ sensitivity analysis ที่ทดสอบความทนทานของข้อสรุป"],
      ["Budget impact · Affordability vs cost-effectiveness", "ความคุ้มค่า (Cost-effectiveness / CUA) ดูต้นทุนส่วนเพิ่มต่อ 1 QALY ในระดับรายบุคคลว่าต่ำกว่าเกณฑ์ WTP ไหม ส่วนภาระงบประมาณ (Budget Impact Analysis / Affordability) ต้องคูณจำนวนผู้ป่วยทั้งหมดที่จะเข้าถึงจริงเพื่อดูว่าคลังจ่ายไหวไหม นอกจากนี้ให้แยก Full EE 4 แบบให้แม่น: ผลเท่ากันใช้ CMA, ผลหน่วยคลินิกใช้ CEA, ผลเป็น QALY ใช้ CUA และตีผลเป็นเงินใช้ CBA", "ยาหรือวัคซีนที่คุ้มค่าต่อคน (cost-effective) ยังอาจจ่ายไม่ไหวในระดับประเทศ (unaffordable) หากมีจำนวนผู้ป่วยมหาศาลจนงบประมาณรวมเกินเพดานคลัง"]
    ],
    [
      ["CPG development · 6 vs 7 steps", "Clinical Practice Guideline (CPG) คือหลักฐานระดับ Secondary evidence ที่สังเคราะห์จาก systematic review เพื่อเป็นแนวทางกลางช่วยดูแลผู้ป่วยส่วนใหญ่ ไม่ใช่ข้อบังคับตายตัวสำหรับทุกคน ในข้อสอบมีวงจรสร้าง CPG 2 แบบคือ สไลด์ปี 2569 ที่ยุบเหลือ 6 ขั้นตอน และแผนภาพเก่า 7 ขั้นตอนจากข้อสอบรุ่น 72/74 ซึ่งมักเว้นช่องถามขั้นที่ 4 (วิเคราะห์ข้อมูล) และขั้นที่ 7 (ปรับปรุงแนวทางเวชปฏิบัติ)", "หากโจทย์แนบแผนภาพมาให้ยึดชื่อกล่องก่อนและหลังช่องว่างในรูปนั้นเป็นหลัก (แผนภาพ 7 ขั้นตอบขั้น 4 วิเคราะห์ข้อมูล, ขั้น 7 ปรับปรุงแนวทาง) แต่ถ้าถามหลักการทั่วไปไม่มีรูปให้ยึด 6 ขั้นตอนตามสไลด์ปัจจุบัน"],
      ["COR vs LOE · Trustworthy CPG", "COR (Class/Strength of Recommendation) บอกว่าแนะนำให้ทำมากน้อยแค่ไหน โดยชั่งทั้งประโยชน์ โทษ ค่าใช้จ่าย และความพร้อม ส่วน LOE (Level of Evidence) บอกระดับความมั่นใจในหลักฐานวิจัยเท่านั้น (เช่น ระบบ AHA จาก A คือหลาย RCT/MA ลงมาถึง C-EO คือความเห็นผู้เชี่ยวชาญ) CPG ที่ดีต้องมาจาก systematic review, มีอ้างอิงชัดเจน, แยก COR กับ LOE อิสระ และมีทีมสหสาขาพร้อมจัดการ COI", "หลักฐานระดับดีมาก (LOE A) อาจยังได้แค่คำแนะนำแบบมีเงื่อนไขถ้าประโยชน์กับโทษใกล้เคียงกันหรือราคาสูงมาก และหลักฐานปานกลางก็อาจได้ Strong recommendation ถ้าประโยชน์ชัดเจนและโทษต่ำ"],
      ["Conflict of interest · CPG voting", "กรรมการ CPG ที่มี Financial COI (เช่น รับค่าบรรยายหรือถือหุ้นบริษัทยา) ไม่จำเป็นต้องถูกห้ามเข้าประชุม แต่ต้องทำครบ 2 กฎคือ ประกาศ COI อย่างโปร่งใสต่อคณะทำงาน และงดออกเสียงโหวตในวาระที่เกี่ยวข้อง โดยยังแสดงความเห็นทางวิชาการได้ ส่วนประธานคณะทำงานไม่ควรมี COI นอกจากนี้ผู้ใช้ CPG ต้องเช็กสถานะงานอ้างอิงที่อาจถูกถอนตีพิมพ์ทีหลัง (VITALITY study พบ 8.4%)", "การแค่มีรายชื่อเปิดเผย COI ท้ายเล่มยังไม่ได้รับประกันว่าจัดการ COI แล้ว ต้องดูว่าคนเหล่านั้นงดออกเสียงโหวตจริงไหม และคำแนะนำที่ได้ Class 2a เหมือนกัน (เช่น เคส Acute PE) ห้ามเอามาจัดอันดับว่าวิธีไหนดีกว่าเพราะไม่ได้เทียบกันโดยตรง"]
    ],
    [
      ["AI · Machine learning · Hallucination", "Machine Learning (ML) เด่นเรื่องจับความสัมพันธ์ที่ซับซ้อนและไม่เป็นเส้นตรง แต่ยังต้องทำ data cleaning เข้มงวด โปร่งใสน้อยกว่า (black box) และไม่ได้แม่นกว่า logistic regression เสมอไป หากข้อมูลฝึกสอนขาดตัวแทนบางกลุ่มจะเกิด equity bias (Garbage in, garbage out) ส่วน LLM Hallucination เกิดจากโมเดลเลือกสร้างข้อความที่มีความน่าจะเป็นสูงสุดโดยขาดการใช้เหตุผลและตรวจข้อเท็จจริง", "คำตอบจาก AI ที่อ่านลื่นเป็นภาษาวิชาการอาจอ้างอิงชื่อบทความที่ไม่มีอยู่จริง (hallucination) จึงต้องตรวจเสมอว่ามีงานนั้นจริงและเนื้อหาสนับสนุนข้อสรุปจริงก่อนนำไปใช้"],
      ["External validation · Overfitting · Calibration", "ความน่าเชื่อถือของ Clinical AI อยู่ที่ 3 หลักคือ ข้อมูลฝึกสอนคุณภาพดีและเป็นตัวแทนประชากรเป้าหมาย, ผ่าน External validation ในโรงพยาบาลหรือช่วงเวลาอื่นเพื่อกัน dataset shift และอธิบายตรวจสอบย้อนกลับได้ (explainability) ต้องระวัง Overfitting คือโมเดลจำ noise ของชุดฝึกจนแม่นเฉพาะในชุดฝึกแต่พังกับข้อมูลใหม่ และเช็ก Calibration plot (แกน X ทำนาย, แกน Y เกิดจริง) ควบคู่เสมอ", "การแบ่ง test set จากโรงพยาบาลแหล่งเดิม (internal validation) ยังไม่ตอบว่าโมเดลจะใช้ได้ดีในที่อื่นไหม และบน Calibration plot จุดที่อยู่ใต้เส้นทแยง 45° แปลว่าทำนายสูงเกินจริง (overestimate)"]
    ],
    [
      ["Surgical RCT · Sham surgery · Learning curve", "Surgical RCT มีข้อจำกัดเฉพาะ 3 ด้าน: (1) Blind ศัลยแพทย์ไม่ได้ ส่วน sham surgery ทำได้เฉพาะเมื่อครบ equipoise, minimal risk และ full informed consent, (2) ผลผ่าตัดขึ้นกับ learning curve จึงแก้ด้วยการคุมมาตรฐานขั้นตอนหรือทำ Expertise-based RCT และ (3) มักเกิด crossover เมื่อ blind ผู้ผ่าไม่ได้ให้ลด detection bias ด้วยการ blind ผู้ประเมินผลและเน้น hard outcome", "หากความชำนาญของศัลยแพทย์ในสองหัตถการต่างกัน ผลที่ได้อาจสะท้อน learning curve มากกว่าตัววิธีผ่าตัด และเมื่อ blind ไม่ได้ คะแนนอัตวิสัยอย่าง Harris Hip Score จะเสี่ยง detection bias มากกว่าอัตราผ่าตัดซ้ำหรือการเสียชีวิต"]
    ],
    [
      ["Appraisal · Clinical relevance · MCID", "ข้อสอบจากเปเปอร์กลุ่มนักศึกษามักหยิบแก่น EBM บทที่ 5–13 มาถาม โดยเฉพาะการแยก statistical significance ออกจาก clinical relevance เมื่อโจทย์ให้ 95% CI คู่กับ MCID (Minimal Clinically Important Difference) ต้องตรวจ 2 ชั้นคือ CI ไม่คร่อมเส้น no effect และขนาดผลกับขอบ CI ใหญ่เกินค่า MCID ที่ผู้ป่วยรู้สึกได้จริง พร้อมเช็กว่า composite outcome เอา soft outcome มาดึงผลไหม", "ผลต่างที่มีนัยสำคัญทางสถิติอาจยังเล็กกว่าค่า MCID จนไม่มีความหมายทางคลินิก และหาก 95% CI คร่อม 1 (เช่น HR 0.87, 95% CI 0.70–1.08) ห้ามสรุปว่าดีกว่าหรือ non-inferior"],
      ["Group papers · Target trial · Confounding", "งาน observational จากฐานข้อมูลใหญ่ (เช่น G14, G16) มักใช้กรอบ Target trial emulation จำลอง RCT จากข้อมูลย้อนหลัง โดยต้องตั้งวันเข้าเกณฑ์ (eligibility), วันแบ่งกลุ่มรักษา และวันเริ่มติดตาม (time zero) ให้ตรงกันเป๊ะเพื่อกัน immortal time bias ส่วนงาน diagnostic agreement (เช่น G5) ต้องดู Bland–Altman 95% LOA และ QUADAS-2 ไม่ใช่ดูแค่ค่า r หรือ MD", "แม้จับคู่ด้วย propensity score จนค่า SMD ต่ำมาก (เช่น น้อยกว่า 0.001) ก็ยังสมดุลได้เฉพาะตัวแปรที่วัดไว้ในฐานข้อมูล ยังเหลือ unmeasured clinical confounding (เช่น frailty, uACR, eGFR slope) และยังต้องเช็ก immortal time bias เสมอ"]
    ]
  ];


  function spQbHubCard() {
    const a = spState();
    const on = !!a?.on;
    if(on)spUpgrade(a);
    const done = on ? Object.keys(a.done || {}).length : 0;
    const rd = on ? (a.redrill || []).length : 0;
    const eyebrow = on ? '⚡ Exam Sprint · In progress' : '⚡ Exam Sprint · Question-first drill';
    const title = on ? 'Resume Exam Sprint' : 'Exam Sprint';
    const meta = on
      ? `${done} step${done === 1 ? '' : 's'} done${rd ? ' · ' + rd + ' queued for re-drill' : ''} · ${sprintEstimate(a,spBuild(a)).label}`
      : 'Auto mix · MCQ, CRQ and Rapid Review. Missed or revealed MCQs get a recap and a later retry.';
    return `<button type="button" class="sp-hub-card" data-sp="start">
      <div class="hub-resume-l">
        <span class="hub-eyebrow">${eyebrow}</span>
        <div class="hub-resume-t">${title}</div>
        <div class="hub-resume-m">${meta}</div>
      </div>
      <span class="hub-arrow" aria-hidden="true">→</span>
    </button>`;
  }

  const spBtn = (act, label, cls = '') => `<button type="button" class="btn sm ${cls}" data-sp="${act}">${label}</button>`;
  const spHeading = t => `<div class="sheet-head"><h3>${t}</h3><button class="xbtn" aria-label="Close" data-close-modal="1">✕</button></div>`;

  function spStart(fresh = false) {
    if (ST.mock && !ST.mock.done) {
      toast('Finish your current mock exam before starting Exam Sprint.');
      return;
    }
    bookmark(); clearTimeout(autoNextTimer);
    const prev = spState();
    if (!fresh && prev?.on) {
      prev.all = false;
      delete prev.kind; delete prev.ms; delete prev.until; delete prev.paused;
      spEnsureTrail(prev);
      spRefresh();
      const curTrail = (prev.cursor >= 0 && prev.trail[prev.cursor]) ? prev.trail[prev.cursor] : null;
      if (!prev.current && !spPlan.length) {
        prev.all = true; spList('redrill'); return;
      }
      if (curTrail && prev.current) { spGo(curTrail, { trailIdx: prev.cursor, reviewing: true }); toast('Resumed Exam Sprint · Ch ' + curTrail.ch); return; }
      const target = spPlan.find(r => r.key === prev.current) || spPlan[0];
      if (target) { spGo(target); toast('Resumed Exam Sprint · Ch ' + target.ch); return; }
    }
    ST.sprint = {
      on: true, id: Date.now(), seed: Math.floor(Math.random() * 900000) + 17, all: false, stepTab: 'sba',
      stepCount: 0, qStep: 0, qsSinceRedrill: 3, done: {}, pins: {}, started: {}, skip: [], rrSkip: [],
      weak: {}, recapAt: {}, redrill: [], history: [], picks: {}, tries: {},
      trail: [], cursor: -1,
      current: '', last: null, needRecapCh: null, drillCh: null
    };
    spRefresh();
    if (spPlan[0]) {
      spGo(spPlan[0]);
      toast((fresh ? 'Exam Sprint restarted' : 'Exam Sprint started') + ' · Ch ' + spPlan[0].ch);
    } else {
      ST.sprint.all = true; ST.tab = 'sba'; ST.qbView = 'hub'; closeModal(); saveState(); render(false); resume();
      toast('All items are already complete');
    }
  }

  function spGuideLink(a){
    return spBtn('saved-guides',`<span>Saved CRQs (<span data-guide-count>${Object.keys(a.guides||{}).length}</span>)</span>`);
  }

  function guideText(s){
    const g=s.guide;
    return `<div class="guide-grid">
      <div><b>Where to look</b><strong>${esc(g.where)}</strong><b>วิธีคิด</b>${linkGloss(esc(g.why))}</div>
      <div><b>ตัวอย่างคำตอบ</b>${linkGloss(esc(g.write))}</div>
    </div>`;
  }
  function spSavedGuides(){
    const a=spState(), cards=[];
    for(const c of DATA.crqs)for(const s of c.subs){
      const key=c.id+':'+s.label;
      if(!a.guides?.[key])continue;
      cards.push(`<details class="guide-saved"><summary>${esc(s.label)} · ${esc(s.q)}</summary>
        ${guideText(s)}<div class="guide-detail">${esc(s.model)}${paperLinks(c.id)}</div>
        ${spBtn('forget-guide:'+esc(key),'Remove from saved')}</details>`);
    }
    modalKind='sprint';
    openModal(spHeading('Saved CRQs · '+cards.length)+`<div class="sp-list">
      <p>Optional review only. These guides stay out of the automatic retry queue.</p>
      ${cards.join('')||'<p>Choose ☆ Save guide on a CRQ to keep it here.</p>'}
      <div class="sp-line">${spBtn('list','Sprint queue')}${spBtn('close','Back to Sprint','pri')}</div>
    </div>`);
    $('modalSheet').scrollTop=0;
  }

  function spList(filter = 'all') {
    spRefresh();
    const a = spState(), done = Object.values(a.done || {});
    spUpgrade(a);
    const qs = Object.entries(a.picks || {});
    const correct = qs.filter(([id, v]) => v !== '?' && DATA.qbank[id - 1]?.answer === v).length;
    const rdList = a.redrill || [];
    const qNow = a.qStep ?? Object.keys(a.picks || {}).length;
    const rows = filter === 'redrill'
      ? rdList.map(rd => {
          const l = getLesson(rd.ch);
          const dueQ = rd.dueQ ?? ((rd.dueAt || 0) + 7);
          const w=retryWait(a,rd);
          const wait=[w.q && w.q+' new',w.min && w.min+'m'].filter(Boolean).join(' + ');
          return { x: { tab: 'sba', key: retryKey(rd), ch: rd.ch, q: rd.q, title: l.title, redrill: true, wait, misses: rd.misses || 1, why: retryHistory(a,rd) }, rdQ: rd.q };
        })
      : spPlan.map((x, i) => ({ x, i })).filter(({ x }) => filter === 'all' || filter === x.tab);
    const shown = rows.slice(0, 80);
    const tabs = [['all', 'All'], ['redrill', 'Re-drill (' + rdList.length + ')'], ...spTabs.map(t => [t, spNames[t]])];
    const tagRight = x => x.redrill ? (x.wait ? x.wait : a.qsSinceRedrill===0 ? 'Wait' : 'Ready') : x.tab === 'lessons' ? 'Recap' : x.tab === 'crq' ? 'CRQ' : x.tab === 'rapid' ? (x.ids.length + ' terms') : ('Ch ' + x.ch);
    modalKind = 'sprint';
    openModal(spHeading('Exam Sprint Queue') + `<div class="sp-list">
      <div class="sp-line"><span><b>${done.length}</b> done · ${correct}/${qs.length} correct · ${rdList.length} re-drill</span><div style="display:flex;gap:6px;flex-wrap:wrap">${spBtn('shuffle', '↻ Shuffle mix')}${holdBtnHTML('sprint-restart', 'Hold · Restart', { cls: 'sm', holdText: 'Restarting…' })}${holdBtnHTML('sprint', 'Hold · End Sprint', { cls: 'sm', holdText: 'Ending…' })}</div></div>
      ${spGuideLink(a)}
      ${sprintEstimate(a,spPlan).html}
      ${filter==='all'?readNext(null,a,spPlan):''}
      <p>MCQ re-drills need 20 minutes and 10 new questions after review. Completed MCQs and CRQ guides count toward the gap. Saved CRQs never trigger retries.</p>
      <p>Follow the main button for the automatic mix. Missed, revealed or shaky MCQs trigger a recap. Jumping is optional.</p>
      <div class="sp-type-pills" role="navigation" aria-label="Optional jump"><span>Jump to</span>
        ${[['sba', 'MCQ'], ['lessons', 'Recap'], ['crq', 'CRQ'], ['rapid', 'Rapid']].map(([tb, lb]) => `<button type="button" class="sp-tpill${spNow()?.tab === tb ? ' on' : ''}" data-sp="jump-tab:${tb}" title="Switch to next ${lb} in Sprint">${lb}</button>`).join('')}
      </div>
      <div class="sp-presets" style="margin:10px 0 8px">${tabs.map(([id, lb]) => spBtn('list-' + id, lb, filter === id ? 'pri' : '')).join('')}</div>
      <p>${rows.length ? rows.length + ' queued · Ranked by Past MDCU, High-Yield &amp; Predicted priority.' + (rows.length > shown.length ? ' Showing top ' + shown.length + '.' : '') : (filter === 'redrill' ? 'No questions waiting for re-drill right now.' : filter === 'lessons' ? 'Crash Recaps trigger automatically right after a missed or revealed question (or pick any chapter from the sidebar).' : 'No further steps in this filter.')}</p>
      ${shown.map(({ x, i, rdQ }) => `<button class="sp-item" ${x.redrill && (x.wait || a.qsSinceRedrill===0) ? 'disabled' : ''} data-sp="${rdQ ? 'rd' + rdQ : 'go' + i}"><span><small>${spNames[x.tab]} · Ch ${x.ch} · ${spLabel(x)}</small><b>${esc(x.why || x.title)}</b></span><strong>${tagRight(x)}</strong></button>`).join('')}
      <div class="sp-line" style="margin-top:14px">${spBtn('all', '‹ QBank')}${spBtn('close', 'Keep drilling', 'pri')}</div>
    </div>`);
    $('modalSheet').scrollTop = 0;
  }

  function spAid() {
    if (!spMode()) return;
    const x = spNow();
    if (x?.q && !spState().picks[x.q]) { x.assisted = true; saveState(); }
  }
  function spFormulasModal(mode = 'formulas') {
    spAid();
    const curCh = spNow()?.ch ?? spState()?.last?.ch ?? null;
    const groups = (RR_DATA.formulas_cutoffs || []).slice();
    const isMatch = g => curCh != null && (Number(g.ch) === Number(curCh) || (Number(g.ch) === 7 && Number(curCh) === 9) || (Number(g.ch) === 4 && [1, 3, 4, 11].includes(Number(curCh))));
    groups.sort((u, v) => Number(isMatch(v)) - Number(isMatch(u)));
    const fws = DATA.frameworks || [];
    const body = mode === 'crq'
      ? fws.map(fw => `<div class="sp-fm-grp"><div class="sp-fm-gh"><b>${esc(fw.title)}</b><span class="chip">${esc(fw.when_use || '')}</span></div>
          <ol class="sp-fm-ol">${(fw.steps || []).map(st => `<li>${linkGloss(esc(st))}</li>`).join('')}</ol>
          ${fw.golden_template ? `<div class="sp-fm-tpl"><b>Golden template:</b> ${linkGloss(esc(fw.golden_template))}</div>` : ''}
        </div>`).join('')
      : groups.map(g => {
          const cur = isMatch(g);
          return `<div class="sp-fm-grp${cur ? ' cur' : ''}">
            <div class="sp-fm-gh"><b>${esc(g.group)}</b>${cur ? '<span class="chip accent">Current chapter</span>' : `<span class="chip">Ch ${g.ch}</span>`}</div>
            <div class="sp-fm-list">${(g.items || []).map(it => `<div class="sp-fm-row">
              <div class="sp-fm-top"><strong>${esc(it.name)}</strong><code>${esc(it.eq)}</code></div>
              <div class="sp-fm-cue">${linkGloss(esc(it.cue || ''))}</div>
            </div>`).join('')}</div>
          </div>`;
        }).join('');
    modalKind = 'sp-formulas';
    openModal(spHeading('Quick Formulas & CRQ Templates (Key: F)') + `<div class="sp-list sp-fm-modal">
      <div class="sp-presets" style="margin:0 0 12px">
        ${spBtn('fm:formulas', '36 Formulas & Cutoffs', mode === 'formulas' ? 'pri' : '')}
        ${spBtn('fm:crq', '6 CRQ Answer Templates', mode === 'crq' ? 'pri' : '')}
      </div>
      ${body}
      <div class="sp-line" style="margin-top:14px"><span class="sp-why">Press F or Esc to close back to your question</span>${spBtn('close', 'Back to question', 'pri')}</div>
    </div>`);
    formatMath($('modalSheet'));
    $('modalSheet').scrollTop = 0;
  }

  function spGo(x, opts = {}) {
    if (!x) return;
    const a = spState(); clearTimeout(autoNextTimer);
    spEnsureTrail(a);
    if (spMode() && spNow()) bookmark();
    if (x.q && !opts.reviewing && !x.redrill && !a.picks[x.q]) {
      x.seen = !!(ST.ans[x.q] || ST.revealed?.[x.q] || ST.wrongEver[x.q]);
    }
    if (x.redrill && !opts.reviewing && a.current !== x.key) {
      const rd = a.redrill.find(r => x.q ? r.q === x.q : r.crqKey === x.c+':'+x.part);
      if (!rd || !retryReady(a,rd) || a.qsSinceRedrill === 0 || retryKey(rd)!==x.key) {
        toast('Re-drill is still waiting. Continue the mix.'); return;
      }
    }
    if (x.redrill && x.q && !opts.reviewing && !a.peek && a.current !== x.key) {
      x.showHint=false; x.crossed={};
      delete a.picks[x.q];
      delete a.tries[x.q];
      delete openOpts[x.q];
    }
    if(x.redrill && !x.prior)x.prior=retryHistory(a,x.c?{crqKey:x.c+':'+x.part}:x);
    a.all = false; a.stepTab = x.tab; a.pins = { [x.tab]: x }; a.current = x.key;
    if (x.tab === 'crq') a.started[x.key] = true;
    if (typeof opts.trailIdx === 'number') {
      a.cursor = opts.trailIdx;
    } else {
      const existingIdx = a.trail.findIndex(it => it.key === x.key);
      if (existingIdx >= 0 && !a.done[x.key] && existingIdx < a.trail.length-1) {
        // A question left for a manual detour must become actionable again.
        a.trail.splice(existingIdx,1);
        a.trail.push(x);
        a.cursor = a.trail.length-1;
      } else if (existingIdx >= 0) {
        a.trail[existingIdx] = x;
        a.cursor = existingIdx;
      } else {
        a.trail.push(x);
        a.cursor = a.trail.length - 1;
      }
    }
    ST.tab = 'sba';
    closeModal(); saveState(); render(false); resume();
  }

  function spMoveTrail(delta) {
    const a = spState(); if (!a) return;
    spEnsureTrail(a);
    const nextIdx = a.cursor + delta;
    if (nextIdx >= 0 && nextIdx < a.trail.length) {
      spGo(a.trail[nextIdx], { trailIdx: nextIdx, reviewing: true });
      const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
    }
  }

  function spTab(t) {
    spRefresh();
    const a = spState();
    const cur = spNow();
    if (t === 'lessons') {
      const ch = a.needRecapCh ?? cur?.ch ?? a.last?.ch ?? 6;
      const l = getLesson(ch);
      if (l) {
        const x = {
          tab: 'lessons',
          key: 'RC' + ch + '-tab' + (a.stepCount || 0),
          ch,
          title: l.title,
          focusIdx: spBestFocusIndex(ch, cur?.q || a.last?.q),
          triggerQ: cur?.q || a.last?.q || null,
          why: 'Chapter Crash Recap · Ch ' + ch
        };
        spGo(x);
        return;
      }
    }
    const x = spPlan.find(r => r.tab === t && r.key !== cur?.key) || spPlan.find(r => r.tab === t);
    if (x) { spGo(x); return; }
    toast('No more ' + spNames[t] + ' items left in Sprint queue');
  }

  function spAdvance(action) {
    const a = spState(), x = spNow(); if (!x) return;
    spUpgrade(a);
    if (a.done[x.key] || !spAtTip()) return;
    a.stepCount = (a.stepCount || 0) + 1;
    const pick = x.q ? a.picks[x.q] : null;
    const revealed = pick === '?';
    const miss = x.q && (revealed || pick !== DATA.qbank[x.q - 1].answer);
    const skip = action === 'skip' && !(x.q && pick);

    // Skips rotate formats, but never earn credit or shorten the re-drill interval.
    if (!x.redrill && x.tab !== 'lessons') a.mixSlot = ((a.mixSlot || 0) + 1) % 7;
    if(!skip)recordSprintTime(a,x);
    if (skip) {
      if (x.redrill) {
        const rd = a.redrill.find(r=>x.q ? r.q===x.q : r.crqKey===x.c+':'+x.part);
        if(rd)scheduleRetry(a,x,true);
      }
      a.skip.push(x.key);
      if (x.ids) a.rrSkip.push(...x.ids);
      if (x.tab === 'lessons' && a.needRecapCh === x.ch) { a.needRecapCh = null; a.recapAt[x.ch] = a.stepCount; }
      a.last = null;
    } else {
      const bad = action === 'weak' || !!miss || !!(x.q && x.assisted);
      if (x.tab === 'sba' || x.tab === 'crq') {
        if (!x.redrill) a.qStep++;
        a.qsSinceRedrill = x.redrill ? 0 : ((a.qsSinceRedrill ?? 3) + 1);
      }
      if (x.ids) { a.rrSeen = a.rrSeen || {}; x.ids.forEach(id => a.rrSeen[id] = true); }
      a.done[x.key] = { tab: x.tab, ch: x.ch, bad, revealed, pick, q:x.q, assisted: !!x.assisted, seen: !!x.seen, redrill: !!x.redrill };
      a.weak[x.ch] = (a.weak[x.ch] || 0) + (bad ? 12 : x.q ? -4 : x.c ? 0 : -2);
      a.last = { ch: x.ch, tab: x.tab, q: x.q, c:x.c, part:x.part, bad, revealed, redrill: !!x.redrill };
      a.history.push(x.ch);

      if (x.q) {
        if (bad) {
          scheduleRetry(a,x);
          a.needRecapCh = miss || action === 'weak' ? x.ch : null;
          a.drillCh = null;
        } else {
          // Got it right! Graduate out of re-drill if it was in there
          const before = (a.redrill || []).length;
          a.redrill = (a.redrill || []).filter(r => r.q !== x.q);
          if (a.redrill.length < before) toast('Locked in! Cleared from re-drill');
          if (a.drillCh === x.ch) a.drillCh = null;
        }
      } else if (x.tab === 'lessons') {
        delayAfterReview(a,x);
        a.recapAt = a.recapAt || {};
        a.recapFocus = a.recapFocus || {};
        a.recapAt[x.ch] = a.stepCount;
        if (typeof x.focusIdx === 'number') a.recapFocus[x.ch] = x.focusIdx;
        if (a.needRecapCh === x.ch) a.needRecapCh = null;
        a.drillCh = null;
      }
    }

    delete a.pins[x.tab]; a.current = '';
    spRefresh();
    if (spPlan.length) spGo(spPlan[0]);
    else { a.all = true; ST.tab = 'sba'; ST.qbView = 'hub'; saveState(); render(false); spList(); }
  }

  function spBody() {
    const a = spState(), root = $('viewRoot'), x = spNow();
    spEnsureTrail(a);
    const trail = a.trail || [];
    const cursor = a.cursor >= 0 ? a.cursor : 0;
    const atTip = spAtTip();
    const canPrev = cursor > 0;
    const doneKeys = Object.keys(a.done || {});
    const doneCount = doneKeys.length;
    const rdCount = (a.redrill || []).length;

    // Live Sprint stats (matching regular QBank sidebar!)
    const latest = {...a.picks};
    for (const rd of a.redrill) if (rd.q && !latest[rd.q]) latest[rd.q] = Object.values(a.done).findLast(d=>d.tab==='sba' && d.q===rd.q)?.pick || '?';
    const pickEntries = Object.entries(latest);
    const mcqDone = pickEntries.length;
    const mcqOk = pickEntries.filter(([id, v]) => v !== '?' && DATA.qbank[Number(id) - 1]?.answer === v).length;
    const mcqBad = mcqDone - mcqOk;
    const pctNum = mcqDone ? Math.round((mcqOk / mcqDone) * 100) : null;
    const upcoming = spPlan.filter(it => !trail.some(tr => tr.key === it.key));
    const pendingOnly=a.redrill.filter(r=>!spPlan.some(it=>it.redrill && (r.q?r.q===it.q:r.crqKey===it.c+':'+it.part))).length;
    const totalSteps = trail.length + upcoming.length + pendingOnly;
    const oBar = totalSteps ? (mcqOk / Math.max(mcqDone, 1)) * (mcqDone / Math.max(totalSteps, 1)) * 100 : 0;
    const xBar = totalSteps ? (mcqBad / Math.max(mcqDone, 1)) * (mcqDone / Math.max(totalSteps, 1)) * 100 : 0;
    const barOk = mcqDone ? (mcqOk / mcqDone) * 100 : 0;
    const barBad = mcqDone ? (mcqBad / mcqDone) * 100 : 0;
    const crqDone = Object.values(a.done || {}).filter(d => d.tab === 'crq').length;
    const recapDone = Object.values(a.done || {}).filter(d => d.tab === 'lessons').length;
    const rapidDone = Object.values(a.done || {}).filter(d => d.tab === 'rapid').length;

    // Preview what comes right after current step
    const nextPlanned = !atTip
      ? trail[cursor + 1]
      : a.peek
        ? (upcoming[0] || null)
        : (x?.q && a.picks[x.q] && !a.tries[x.q] && (a.picks[x.q] === '?' || a.picks[x.q] !== DATA.qbank[x.q - 1].answer))
          ? { tab: 'lessons', ch: x.ch, key: 'PREVIEW-RC', title: 'Crash Recap · Ch ' + x.ch }
          : spPlan.find(it=>it.key!==x?.key && !a.done[it.key]) || null;
    const nextPreviewTxt = nextPlanned
      ? (nextPlanned.tab === 'lessons' ? ('Crash Recap · Ch ' + nextPlanned.ch) : nextPlanned.tab === 'crq' ? ('CRQ ' + nextPlanned.part) : nextPlanned.tab === 'rapid' ? ('Rapid Review · Ch ' + nextPlanned.ch) : (nextPlanned.redrill ? ('Re-drill Q' + nextPlanned.q) : ('Q' + nextPlanned.q + ' · Ch ' + nextPlanned.ch)))
      : '';

    const forecast=sprintEstimate(a,spPlan);
    const headRow = `<div class="sp-head-row">
      <button type="button" class="hub-back-btn" data-sp="all">‹ QBank</button>
      <button type="button" class="sp-link" data-sp="list">Exam Sprint ▾</button>
      <span class="sp-auto"><b>Auto mix</b> MCQ · CRQ · Rapid <span>+ Recap on misses</span></span>
      <button type="button" class="sp-shuf-btn${a.peek ? ' on' : ''}" data-sp="peek" aria-pressed="${!!a.peek}" title="View answers quickly without affecting stats, history, or re-drill">Show answers</button>
      <button type="button" class="sp-shuf-btn" data-sp="fm:formulas" title="Open 36 Formulas &amp; 6 CRQ Templates (Key: F)">ƒ Formulas</button>
      <button type="button" class="sp-shuf-btn" data-sp="shuffle" title="Shuffle upcoming high-yield mix (keeps progress &amp; re-drill queue)">↻ Shuffle</button>
      <button type="button" class="sp-stat" data-sp="list" title="${forecast.rate}"><span class="queue-eta">${forecast.label}</span> · ${cursor + 1}/${Math.max(totalSteps, 1)}${pctNum !== null ? ' · ' + pctNum + '%' : ''}</button>
      ${rdCount ? `<button type="button" class="btn sm sp-rd-pill" data-sp="list-redrill">Re-drill ${rdCount}</button>` : ''}
    </div>`;

    if (!x) {
      root.innerHTML = `<div class="qb-page sp-page"><div class="sp-work">${headRow}<article class="sec-card"><h2>${spNames[spStepTab()]}</h2><p>No more items queued here. Jump to the next step in your queue or head back to QBank.</p><div class="sp-line">${spBtn('all', '‹ QBank')}${spBtn(spPlan.length ? 'next' : 'list', spPlan.length ? 'Next in Sprint →' : 'Sprint summary', 'pri')}</div></article></div></div>`;
      updateNavUI();
      return;
    }

    const prior=x.redrill ? (x.prior || retryHistory(a,x.c?{crqKey:x.c+':'+x.part}:x)) : '';
    const rdBadge = x.redrill ? `<span class="sp-rd-tag">↺ ${esc(prior)}</span>` : '';
    const tabBadgeCls = x.tab === 'lessons' ? 'recap' : x.tab === 'crq' ? 'crq' : x.tab === 'rapid' ? 'rapid' : 'mcq';
    const heading = `<div class="sp-caption">
      <div class="sp-cap-l">
        <span class="sp-kind-tag ${tabBadgeCls}">${spNames[x.tab]}</span>
        <button type="button" data-sp="list-${x.tab}">Ch ${x.ch} · ${spLabel(x)} ▾</button>
        ${rdBadge}
        ${a.peek ? '<span class="sp-peek-tag">Preview · No stats</span>' : ''}
        <span class="sp-why">${a.peek && x.q ? 'Answers visible · Not recorded' : x.c ? 'Guided answer · Read once' : x.redrill ? 'Recall before checking' : esc(x.why || x.title)}</span>
      </div>
      ${nextPreviewTxt ? `<span class="sp-upnext">Up next: <b>${esc(nextPreviewTxt)}</b></span>` : ''}
    </div>`;

    const oldPick = a.done[x.key]?.pick;
    const shownPick = oldPick || a.picks[x.q];
    const answeredQ = !!(x.q && shownPick && (oldPick || !a.tries[x.q]));
    const missedOrRev = answeredQ && (shownPick === '?' || shownPick !== DATA.qbank[x.q - 1].answer);
    const nextAct = !atTip ? 'next-step' : (a.peek ? 'peek-next' : 'done');
    const nextLabel = !atTip || a.peek
      ? 'Next ›'
      : x.q
        ? (missedOrRev ? 'Recap & Re-drill →' : 'Next ›')
        : x.tab === 'lessons'
          ? 'Continue mix ›'
          : 'Next ›';
    const showNextBtn = !atTip || a.peek || !x.q || answeredQ;
    const footer = `<div class="sp-actions">
      <button type="button" class="btn sm" data-sp="prev"${canPrev ? '' : ' disabled'}>‹ Prev</button>
      ${!a.peek && atTip && x.q && !answeredQ ? spBtn('skip', 'Skip') : ''}
      ${!a.peek && atTip && x.q && answeredQ && !missedOrRev ? spBtn('weak', 'Shaky · Recap') : ''}

      <span class="sp-keys-hint">${a.peek ? 'Preview only · Space next · ← prev · F formulas' : x.q ? '1–5 answer · Shift + 1–5 strike · 0 reveal · Space next · ← prev' : x.c ? 'Space next · ← prev · 0 details · F formulas' : 'Space continue · ← prev · F formulas · R recap'}</span>
      ${showNextBtn ? spBtn(nextAct, nextLabel, 'pri') : ''}
    </div>`;

    let html = '';
    if (x.tab === 'lessons') {
      const l = getLesson(x.ch);
      const cs = l.crash_sheet || {};
      const srcQ = x.triggerQ ? DATA.qbank[x.triggerQ-1] : null;
      const srcC = x.triggerC && DATA.crqs.find(c=>c.id===x.triggerC)?.subs.find(s=>s.label===x.triggerPart);
      const fix = srcQ || srcC;
      const focusItem = (spFocus[x.ch] && x.focusIdx >= 0) ? spFocus[x.ch][x.focusIdx] : null;
      html = `<div class="lesson-inner sp-recap"><article class="sec-card">
        <div class="sp-recap-top">
          <h1 class="ch-title">Ch ${l.id} Crash Recap · ${esc(l.title)}</h1>
          <button type="button" class="btn sm sp-full-ch-btn" data-sp="full-ch:${l.id}" title="Open full Chapter ${l.id} (QBank tab brings you right back here)">Full chapter ↗</button>
        </div>
        ${fix ? `<div class="sp-focus-box">
          <div class="sp-focus-eyebrow">Quick fix · ${srcQ ? 'Q'+srcQ.id : esc(x.triggerC+' · '+x.triggerPart)}</div>
          <div class="sec-body">${linkGloss(esc(srcQ ? srcQ.pearl : srcC.golden_4line || srcC.model))}</div>
          ${srcC?.rubric?.length ? `<div class="sp-trap"><b>Scoring points</b><ul>${srcC.rubric.map(t=>`<li>${linkGloss(esc(t))}</li>`).join('')}</ul></div>` : ''}
          ${(srcQ?.why_trap || srcC?.trap) ? `<div class="sp-trap"><b>Exam trap</b>${linkGloss(esc(srcQ?.why_trap || srcC?.trap))}</div>` : ''}
          <div class="sp-recall">ก่อนกดไปต่อ ลองไม่มองเฉลยแล้วตอบให้ได้ว่า ${srcQ ? 'โจทย์ให้เบาะแสอะไร แล้วทำไมถึงเลือกข้อนี้' : 'ถ้าเขียนใหม่ ต้องใส่ประเด็นไหนถึงได้คะแนน'}</div>
        </div><details class="sp-more"><summary>Chapter formulas &amp; notes</summary>` : ''}
        ${!fix && focusItem ? `<div class="sp-focus-box">
          <div class="sp-focus-eyebrow">${x.triggerQ ? 'Targeted fix for Q' + x.triggerQ : 'Core takeaway'}</div>
          <h2>${esc(focusItem[0])}</h2>
          <div class="sec-body">${linkGloss(esc(focusItem[1]))}</div>
          <div class="sp-trap"><b>Exam trap</b>${linkGloss(esc(focusItem[2]))}</div>
        </div>` : ''}
        ${(cs.formulas || []).length ? `<div class="formula-grid" style="margin-bottom:14px">${cs.formulas.map(f => `<div class="fm-card"><div class="fm-name">${esc(f.name)}</div><div class="fm-eq">${esc(f.eq || f.expr || '')}</div></div>`).join('')}</div>` : ''}
        ${(cs.must_remember || []).length ? `<div class="rc-box must" style="margin-bottom:12px"><h4>Must-Know for Tomorrow</h4><ul>${cs.must_remember.map(m => `<li>${linkGloss(esc(m))}</li>`).join('')}</ul></div>` : ''}
        ${(cs.traps || []).length ? `<div class="rc-box trap"><h4>Common Exam Traps</h4><ul>${cs.traps.map(tp => `<li>${linkGloss(esc(tp))}</li>`).join('')}</ul></div>` : ''}
        ${fix ? '</details>' : ''}
        ${!fix && focusItem && l.deep_sections?.[x.focusIdx] ? `<details class="sp-more"><summary>Peek full section text</summary>${lessonSectionHTML(l.deep_sections[x.focusIdx])}</details>` : ''}
      </article></div>`;
    } else if (x.tab === 'crq') {
      const c = DATA.crqs.find(c => c.id === x.c);
      html = crqCardHTML({ ...c, points_total: 0, subs: c.subs.filter(s => s.label === x.part) }, true);
    } else if (x.tab === 'sba') {
      const q = DATA.qbank[x.q - 1], trying = !oldPick && a.tries[x.q];
      const state = {
        ...ST,
        hints: { [x.q]: !!x.showHint },
        struck: { [x.q]: x.crossed || {} },
        qbShowAns: !!a.peek,
        qbRetry: a.peek ? false : (!!trying || (!shownPick && ST.qbRetry)),
        ans: { [x.q]: shownPick },
        revealed: shownPick === '?' ? { [x.q]: true } : {},
        elim: a.tries
      };
      html = questionHTML(q, cursor, false, false, state, a.tries, true).qCardHTML;
      if (!a.peek && answeredQ && atTip) {
        if (missedOrRev) {
          html += `<div class="sp-banner"><span><b>Queued for re-drill</b> · Q${q.id} can return after 20 min and 10 new questions. Quick fix next.</span><button type="button" class="btn sm" data-open-drw="${q.ch}">Peek Ch ${q.ch} Recap</button></div>`;
        } else if (x.assisted) {
          html += `<div class="sp-banner">Correct with help. Try it again without hints after 20 min and 10 new questions.</div>`;
        } else if (x.redrill) {
          html += `<div class="sp-banner ok"><span><b>Correct on repeat</b> Next clears this item from the queue.</span></div>`;
        }
      }
    } else {
      const items = x.ids.map(id => RR_ALL.find(it => it.id === id)).filter(Boolean);
      html = `<div id="rrWrap" class="${ST.rrCover ? 'rr-covered' : ''}"><div class="sp-line"><h2>${esc(x.title)}</h2>${spBtn('cover', ST.rrCover ? 'Uncover' : 'Cover answers')}</div>
        <section class="rr-sec"><div class="rr-list">${rapidRowsHTML(items)}</div></section></div>`;
    }

    const recHTML=readNext(null,a,spPlan);

    // Build clickable Session Sheet (visited trail + next 16 upcoming preview circles!)
    const previewCount = Math.min(upcoming.length, Math.max(12, 30 - trail.length));
    const sheetItems = [
      ...trail.map((item, i) => ({ item, trailIdx: i, upIdx: -1 })),
      ...upcoming.slice(0, previewCount).map((item, j) => ({ item, trailIdx: -1, upIdx: j }))
    ];
    const sheetBtns = sheetItems.map((entry, n) => {
      const it = entry.item;
      let cls = '';
      if (entry.trailIdx === cursor) cls += ' cur';
      if (entry.trailIdx >= 0) {
        if (it.q) {
          const p = a.done[it.key]?.pick || a.picks?.[it.q];
          if (p) cls += (p !== '?' && p === DATA.qbank[it.q - 1]?.answer) ? ' o' : ' x';
          if (ST.saved[it.q]) cls += ' f';
        } else if (a.done?.[it.key]) {
          cls += ' sp-m';
        }
      } else {
        cls += ' sp-up';
      }
      const badge = it.tab === 'lessons' ? 'R' : it.tab === 'crq' ? 'C' : it.tab === 'rapid' ? '⚡' : String(n + 1);
      const act = entry.trailIdx >= 0 ? `trail:${entry.trailIdx}` : `up:${entry.upIdx}`;
      return `<button type="button" class="agbtn${cls}" data-sp="${act}" title="Step ${n + 1} · ${spNames[it.tab]} · Ch ${it.ch} · ${spLabel(it)}">${badge}</button>`;
    }).join('');

    // Distinguish exposure, first attempts and delayed recall. No predicted grade.
    const freshRows = spFresh(a).map(([,d])=>d);
    const sbaRows = freshRows.filter(d=>d.tab==='sba');
    const coverage = new Set(sbaRows.map(d=>d.ch));
    const written = freshRows.length - sbaRows.length;
    const recentNew = sbaRows.filter(d=>d.pick && !d.seen).slice(-10);
    const repeatRows = Object.values(a.done).filter(d=>d.tab==='sba' && d.redrill);
    const ratio = rows => rows.length ? rows.filter(d=>!d.bad && !d.assisted).length + '/' + rows.length : '–';
    const coreChs = spCore;
    let coreTouched = 0;
    const coreChipsHTML = coreChs.map(ch => {
      const samples = sbaRows.filter(d=>d.ch===ch);
      const tot = samples.length, ok = samples.filter(d=>!d.bad).length;
      if (tot) coreTouched++;
      const cls = !tot ? '' : !ok ? ' low' : ' seen';
      const l = getLesson(ch);
      return `<button type="button" class="sp-core-chip${cls}" data-sp="recap-ch:${ch}" title="Ch ${ch} · ${esc(l.title)}${tot ? ` (${ok}/${tot} correct)` : ' (not started)'} — click for Crash Recap">Ch ${ch}</button>`;
    }).join('');
    const recovered=new Set(repeatRows.filter(d=>d.q && d.pick===DATA.qbank[d.q-1]?.answer && !d.bad && !d.assisted).map(d=>d.q)).size;
    const passRadarHTML = `<div class="sp-radar">
      <div class="sp-radar-top"><span>MCQ chapters</span><b>${coverage.size}/14</b></div>
      <div class="sp-radar-bar"><i style="width:${coverage.size/14*100}%"></i></div>
      <div class="sp-core-row" aria-label="6 core exam chapters">${coreChipsHTML}</div>
      <div class="sp-radar-sub">Core ${coreTouched}/6 · ${sbaRows.length} MCQs · ${written} CRQ parts</div>
      <div class="sbs-row"><span>New · last 10</span><b>${ratio(recentNew)}</b></div>
      <div class="sbs-row"><span>MCQ re-drills</span><b>${ratio(repeatRows)}</b></div>
      <div class="sbs-row"><span>Recovered unaided</span><b>${recovered} MCQs</b></div>
      <div class="sp-radar-sub">Correct without help / attempts since update. Reveals and shaky answers count as misses.</div>
    </div>`;

    const pulse = `<details class="sp-pulse"><summary>MCQ ${coverage.size}/14 chapters · New ${ratio(recentNew)} · Re-drill ${ratio(repeatRows)}</summary>
      <div>Recovered unaided · ${recovered} MCQs. Next 30 min · ${forecast.target}</div>
      <div>New counts the last 10 unseen MCQs. Re-drill counts repeated MCQs. Only unaided, confident answers count as correct here. The first number is correct, the second is attempts. Both start with this update.</div>
      <div>Use 0 for MCQ answers or CRQ details. Read each CRQ once. Save a guide to revisit it manually.</div></details>`;
    const sideColHTML = `<aside class="qb-side-col" aria-label="Exam Sprint score and sheet">
      <div class="side-card">
        <div class="sbs-top">
          <span class="sbs-lbl">MCQ · latest answers</span>
          <b class="sbs-pct${pctNum !== null ? (pctNum >= 70 ? ' ok' : (pctNum < 50 ? ' no' : '')) : ''}">${pctNum !== null ? pctNum + '%' : '—'}</b>
        </div>
        <div class="sbs-bar">
          <i class="o" style="width:${barOk}%"></i>
          <i class="x" style="width:${barBad}%"></i>
        </div>
        <div class="sbs-rows">
          <div class="sbs-row"><span>Correct</span><b style="color:var(--ok)">${mcqOk}</b></div>
          <div class="sbs-row"><span>Incorrect / Revealed</span><b style="color:var(--no)">${mcqBad}</b></div>
          <div class="sbs-row"><span>Step</span><b>${cursor + 1} / ${Math.max(totalSteps, 1)}</b></div>
          <div class="sbs-row"><span>Done</span><b>${doneCount} · ${crqDone} CRQ · ${recapDone} Recap · ${rapidDone} Rapid</b></div>
          <div class="sbs-row"><span>Re-drill queue</span><b style="color:${rdCount ? 'var(--warn)' : 'var(--muted)'}">${rdCount}</b></div>
        </div>
        ${spGuideLink(a)}
        ${forecast.html}
        ${recHTML}
        ${passRadarHTML}
      </div>

      <div class="side-card">
        <div class="ans-sheet-head">
          <span class="ans-sheet-title">Sprint sheet</span>
          <button type="button" class="lnk-btn" data-sp="list" style="font-size:11.5px">Full queue ▾</button>
        </div>
        <div class="ans-grid">${sheetBtns}</div>
        <div class="sheet-legend">
          <span><i style="background:var(--ok)"></i>Correct</span>
          <span><i style="background:var(--no)"></i>Wrong</span>
          <span><i style="background:var(--accent)"></i>Recap/CRQ</span>
          <span><i style="background:var(--line-strong)"></i>Up next</span>
        </div>
      </div>
    </aside>`;

    root.innerHTML = `<div class="qb-page qb-locked sp-page"><div class="pblur" aria-hidden="true"><i></i><i></i><i></i></div><div class="sp-work">${headRow}<div class="qb-grid"><div class="sp-main-col">${heading}${pulse}${x.q ? html : `<div class="sp-reading" tabindex="0" role="region" aria-label="${spNames[x.tab]}">${html}</div>`}${footer}</div>${sideColHTML}</div></div></div>`;

    // Mobile sticky footer (same familiar layout as QBank!)
    const ftr = $('quizFtr');
    if (ftr) {
      ftr.innerHTML = `
        <button type="button" class="btn" data-sp="prev" ${canPrev ? '' : 'disabled'}>‹ Prev</button>
        ${x.q && !answeredQ ? `<button type="button" class="btn sq" data-sp="hint">Hint</button>` : `<button type="button" class="btn sq" data-open-drw="${x.ch}">Recap</button>`}
        <button type="button" class="btn sq" data-sp="list">${cursor + 1}/${Math.max(totalSteps, 1)} ▾</button>
        <button type="button" class="btn pri" data-sp="${showNextBtn ? nextAct : 'skip'}">${showNextBtn ? (atTip && x.q && missedOrRev ? 'Recap ›' : 'Next ›') : 'Skip ›'}</button>
      `;
    }
    updateNavUI();

    // For CRQ in Sprint mode, tuck only the slow typing box into an optional toggle so fast-cramming is effortless.
    root.querySelectorAll('.crq-write').forEach(box => {
      const d = document.createElement('details');
      d.className = 'sp-write-opt';
      const sm = document.createElement('summary');
      sm.textContent = 'Practice typing answer (optional)';
      box.before(d);
      d.append(sm, box);
    });
    root.querySelector('[data-crq-est-cur]')?.remove();
    root.querySelectorAll('table').forEach(el => {
      if (!el.closest('.tbl-wrap')) {
        const wrap = document.createElement('div');
        wrap.className = 'tbl-wrap';
        el.before(wrap);
        wrap.append(el);
      }
    });
  }

  function spHandle(t) {
    const act = t.closest('[data-sp]')?.dataset.sp;
    if (spMode() && spAtTip() && act && /^(jump-tab:|recap-ch:|up:|go[0-9]|rd[0-9]|rdc:)/.test(act)) {
      const x = spNow(), a = spState();
      if (x?.q && a.picks[x.q] && !a.done[x.key]) {
        toast('Tap Next to save this attempt first'); return true;
      }
    }
    if (act) {
      const a = spState();
      if (act === 'start') spStart(false);
      else if (act === 'reset') spStart(true);
      else if (act==='flag-guide'){
        const x=spNow();
        if(!x?.c)return true;
        const key=x.c+':'+x.part;
        if(a.guides[key])delete a.guides[key];else a.guides[key]=true;
        saveState();
        const b=t.closest('[data-sp]');
        b.textContent=a.guides[key]?'★ Saved':'☆ Save guide';
        b.setAttribute('aria-pressed',String(!!a.guides[key]));
        document.querySelectorAll('[data-guide-count]').forEach(v=>v.textContent=Object.keys(a.guides).length);
      }
      else if (act==='saved-guides')spSavedGuides();
      else if (act.startsWith('forget-guide:')){
        delete a.guides[act.slice(13)];
        saveState();
        document.querySelectorAll('[data-guide-count]').forEach(v=>v.textContent=Object.keys(a.guides).length);
        const b=document.querySelector('[data-sp="flag-guide"]');
        if(b && spNow()?.c && !a.guides[spNow().c+':'+spNow().part]){
          b.textContent='☆ Save guide'; b.setAttribute('aria-pressed','false');
        }
        spSavedGuides();
      }
      else if (act === 'prev') spMoveTrail(-1);
      else if (act === 'next-step') spMoveTrail(1);
      else if (act === 'peek') {
        a.peek = !a.peek;
        if (a.peek) clockItem = null;
        saveState();
        render(false);
        toast(a.peek ? 'Show answers ON · No stats or history affected' : 'Show answers OFF · Back to normal drill');
      } else if (act === 'peek-next') {
        if (!spAtTip()) { spMoveTrail(1); }
        else {
          const next = spPlan.find(it => !(a.trail || []).some(tr => tr.key === it.key));
          if (next) { spGo(next); const vr = $('viewRoot'); if (vr) vr.scrollTop = 0; }
          else toast('No more items in this queue');
        }
      }
      else if (act === 'hint') {
        const curX = spNow();
        if (curX?.q) { spAid(); curX.showHint = !curX.showHint; saveState(); render(false); }
      } else if (act.startsWith('trail:')) {
        const ti = Number(act.slice(6));
        if (!Number.isNaN(ti) && a?.trail?.[ti]) {
          spGo(a.trail[ti], { trailIdx: ti, reviewing: true });
          const vr = $('viewRoot'); if (vr) vr.scrollTop = 0;
        }
      } else if (act.startsWith('up:')) {
        const ui = Number(act.slice(3));
        const upcoming = spPlan.filter(it => !(a?.trail || []).some(tr => tr.key === it.key));
        if (!Number.isNaN(ui) && upcoming[ui]) spGo(upcoming[ui]);
      } else if (act.startsWith('jump-tab:')) {
        const tb = act.slice(9);
        spTab(tb);
      } else if (act === 'shuffle') {
        if (a) {
          a.seed = ((a.seed || 17) * 1664525 + 1013904223 + Date.now()) % 999983 || 31;
          spRefresh();
          saveState();
          if (modalKind === 'sprint') spList('all');
          else render(false);
          toast('Shuffled upcoming high-yield mix');
        }
      } else if (act.startsWith('recap-ch:')) {
        const ch = Number(act.slice(9));
        const l = getLesson(ch);
        if (l) {
          spGo({
            tab: 'lessons',
            key: 'RC' + ch + '-pick' + (a?.stepCount || 0) + '-' + Date.now() % 1000,
            ch,
            title: l.title,
            focusIdx: spBestFocusIndex(ch, null),
            why: 'Priority Crash Recap · Ch ' + ch
          });
        }
      } else if (act.startsWith('fm:')) {
        spFormulasModal(act.slice(3) || 'formulas');
      } else if (act.startsWith('full-ch:')) {
        const ch = Number(act.slice(8));
        bookmark();
        saveState();
        openChapter(ch);
      } else if (act === 'close') closeModal();
      else if (act === 'off' || act === 'all') {
        bookmark();
        if (act === 'off') {
          if (a?.id) try { localStorage.removeItem(STORE_KEY + '.sprint.' + a.id); } catch {}
          delete ST.sprint;
          ST.tab = 'sba'; ST.qbView = 'hub'; setSummaryOpen = false; ST.qbSummaryOpen = false;
          toast('Exam Sprint ended · Back in QBank');
        } else {
          a.all = true;
          ST.tab = 'sba'; ST.qbView = 'hub'; setSummaryOpen = false; ST.qbSummaryOpen = false;
          toast('Paused Sprint · Resume anytime in QBank');
        }
        closeModal(); saveState(); render(false); resume();
      } else if (act === 'back') {
        if (ST.mock && !ST.mock.done) { toast('Finish the mock exam before returning to Sprint.'); return true; }
        bookmark(); a.all = false; spEnsureTrail(a); spRefresh();
        const curTrail = (a.cursor >= 0 && a.trail[a.cursor]) ? a.trail[a.cursor] : null;
        if(!a.current && !spPlan.length){a.all=true;spList('redrill');return true;}
        if(curTrail && a.current){spGo(curTrail,{trailIdx:a.cursor,reviewing:true});return true;}
        const x = spPlan.find(r => r.key === a.current) || spPlan[0];
        if (x) spGo(x); else { ST.tab = 'sba'; ST.qbView = 'hub'; saveState(); render(false); }
      } else if (act === 'list' || act.startsWith('list-')) spList(act.slice(5) || 'all');
      else if (act === 'next') spGo(spPlan[0]);
      else if (/^go\d+$/.test(act)) spGo(spPlan[+act.slice(2)]);
      else if (/^rd\d+$/.test(act)) {
        const qid = Number(act.slice(2));
        const q = DATA.qbank[qid - 1];
        if (q) {
          const l = getLesson(q.ch);
          const rd = (a.redrill || []).find(r => r.q === qid); if(!rd)return true;
          spGo({ tab: 'sba', key: retryKey(rd), ch: q.ch, q: qid, title: l.title, redrill: true, misses: rd?.misses || 1, why: 'Re-drill · Missed earlier' });
        }
      } else if (act === 'cover') { ST.rrCover = !ST.rrCover; rrRevealed.clear(); saveState(); render(false); }
      else if (['skip', 'done', 'weak'].includes(act)) spAdvance(act);
      return true;
    }

    if (!spMode()) return false;
    if (t.closest('[data-cmd-ch],[data-cmd-rr],[data-cmd-crq],#drawerFullBtn')) {
      bookmark(); saveState(); return false;
    }
    if (t.closest('[data-cmd-q]')) {
      bookmark(); spState().all = true; saveState(); render(false); return false;
    }
    const hlJumpEl = t.closest('[data-cmd-hl],[data-hl-jump]');
    if (hlJumpEl) {
      const sc = hlJumpEl.dataset.cmdHlScope || hlJumpEl.dataset.hlJscope || '';
      bookmark();
      if (sc.startsWith('Q:')) spState().all = true;
      saveState();
      return false;
    }
    const x = spNow(), a = spState();
    if (!x?.q || !t.closest('.q-card')) return false;
    const q = DATA.qbank[x.q - 1], id = q.id;
    if (a.peek) {
      const pk = t.closest('[data-ans]')?.dataset.ans;
      if (pk) {
        const set = openOpts[id] ||= new Set();
        if (set.has(pk)) set.delete(pk); else set.add(pk);
        t.closest('.orow').classList.toggle('open', set.has(pk));
        const btn = $('toggleAllOexpBtn');
        if (btn) btn.textContent = Object.keys(q.options).every(o => set.has(o)) ? 'Collapse choices' : 'Expand choices';
        return true;
      }
      if (t.closest('#toggleAllOexpBtn')) {
        const keys = Object.keys(q.options);
        openOpts[id] = new Set(keys.every(o => openOpts[id]?.has(o)) ? [] : keys);
      } else if (t.closest('#saveQBtn')) ST.saved[id] = !ST.saved[id];
      else if (t.closest('#copyQBtn')) {
        copyText(buildAiMcqPrompt(q, a.picks[id] || ST.ans[id]), 'Copied');
        return true;
      } else if (t.closest('#idkBtn,#revealExpBtn,[data-strike],#toggleHintBtn')) {
        return true;
      } else return false;
      const y = $('viewRoot').scrollTop; saveState(); render(false); $('viewRoot').scrollTop = y;
      return true;
    }
    const lockedDone = !spAtTip() && !!a.done[x.key];
    if (lockedDone && !a.tries[id] && t.closest('#idkBtn,#revealExpBtn,[data-strike]')) return true;
    if (lockedDone && !a.done[x.key]?.pick && !a.tries[id] && t.closest('[data-ans]')) return true;
    if (a.done[x.key]?.pick && !spAtTip() && t.closest('[data-ans]')) {
      t.closest('.orow').classList.toggle('open'); return true;
    }
    const k = t.closest('[data-ans]')?.dataset.ans;
    const strike = t.closest('[data-strike]')?.dataset.strike;
    if (strike) {
      x.crossed ||= {}; x.crossed[strike] = !x.crossed[strike];
      t.closest('.orow').classList.toggle('struck', x.crossed[strike]); saveState(); return true;
    }
    if (t.closest('#idkBtn')) {
      // "Don't know · Reveal" — show full explanation immediately without forcing a random guess!
      a.picks[id] = '?';
      delete a.tries[id];
      delete openOpts[id];
      ST.wrongEver[id] = (ST.wrongEver[id] || 0) + 1;
      const y = $('viewRoot').scrollTop; saveState(); render(false); $('viewRoot').scrollTop = y;
      return true;
    }
    if (k) {
      if (a.picks[id] && !a.tries[id]) {
        const set = openOpts[id] ||= new Set();
        if (set.has(k)) set.delete(k); else set.add(k);
        t.closest('.orow').classList.toggle('open', set.has(k));
        const btn = $('toggleAllOexpBtn');
        if (btn) btn.textContent = Object.keys(q.options).every(o => set.has(o)) ? 'Collapse choices' : 'Expand choices';
        return true;
      }
      if (!a.picks[id]) {
        a.picks[id] = k;
        if (!ST.ans[id]) ST.ans[id] = k;
        if (k !== q.answer) ST.wrongEver[id] = (ST.wrongEver[id] || 0) + 1;
        delete openOpts[id];
      }
      if (ST.qbRetry && k !== q.answer) { a.tries[id] ||= {}; a.tries[id][k] = true; }
      else delete a.tries[id];
    } else if (t.closest('#revealExpBtn')) delete a.tries[id];
    else if (t.closest('#toggleAllOexpBtn')) {
      const keys = Object.keys(q.options);
      openOpts[id] = new Set(keys.every(o => openOpts[id]?.has(o)) ? [] : keys);
    } else if (t.closest('#toggleHintBtn')) { spAid(); x.showHint = !x.showHint; }
    else if (t.closest('#saveQBtn')) ST.saved[id] = !ST.saved[id];
    else if (t.closest('#copyQBtn')) {
      copyText(buildAiMcqPrompt(q, a.picks[id] || ST.ans[id]), 'Copied');
      return true;
    } else return false;
    const y = $('viewRoot').scrollTop; saveState(); render(false); $('viewRoot').scrollTop = y;
    return true;
  }

  function spContext() {
    const x = spNow(); if (!x) return null;
    const scope = x.q ? 'Q:' + x.q : x.c ? 'C:' + x.c : x.ids ? 'RR' : 'L:' + x.ch;
    const root = document.querySelector('.sp-work .q-card,.sp-work .crq-card,.sp-work #rrWrap,.sp-work .lesson-inner');
    return root ? { scope, label: spLabel(x) + ' · Ch ' + x.ch, root } : null;
  }

  if (ST.mock && !ST.mock.done && spState()?.on) spState().all = true;

  function openStatsGuide() {
    if (location.hash !== '#choose-a-test') return false;
    openChapter(8, true);
    return true;
  }
  window.addEventListener('hashchange', openStatsGuide);
  if (!openStatsGuide()) render(true);
  startCountdownLoop();
  syncNow(false);
})();
