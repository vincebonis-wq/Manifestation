/* =====================================================================
   MANIFESTATION — app logic (vanilla JS, no build step)
   State in localStorage. Hash router. Everything offline-first.
   ===================================================================== */
(() => {
'use strict';

/* ------------------------------------------------------------- helpers */
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const app = $('#app');

const pad = n => String(n).padStart(2,'0');
const dateKey = (d=new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const TODAY = dateKey();

const FR_DAYS = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
const FR_MON  = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const prettyDate = (d=new Date()) => `${FR_DAYS[d.getDay()]} ${d.getDate()} ${FR_MON[d.getMonth()]}`;

const esc = s => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rot = (arr, seed) => arr[Math.abs(seed) % arr.length];
// Taille de police adaptée à la longueur (évite le re-wrap disgracieux des visions longues)
function fitSize(t, sizes){ // sizes = [max, l1, l2, l3, l4]
  const n=(t||'').length;
  if(n>240) return sizes[4]; if(n>170) return sizes[3];
  if(n>110) return sizes[2]; if(n>60) return sizes[1]; return sizes[0];
}
const vScale = () => Math.min(1.8, Math.max(0.6, S.visionScale || 1));
const daySeed = (() => { const d=new Date(); return d.getFullYear()*372 + d.getMonth()*31 + d.getDate(); })();

/* ------------------------------------------------------------- store */
const KEY = 'manifest.v1';
const DEFAULT = {
  version: 3,
  vision: '',
  identity: '',      // loi de l'assumption : "je suis déjà..."
  pillars: {},
  affirmation369: '',
  favorites: [],
  customAffirmations: [],
  desires: [],       // {id, ts, desire, belief, expectancy, action, released, done}  (formule 4 étapes · Trudeau)
  teachability: null,// {learn, change, ts}  (Teachability Index · Trudeau)
  visionScale: 1,    // taille du texte de la vision, réglée par l'utilisateur (0.6–1.8)
  days: {},          // dateKey -> { rituals:{}, gratitude:[], scripting:'', action:'', m369:0, frequency:null }
  blocks: [],        // {id, ts, belief, reframe, before, after}
  cycles: [],        // {id, start, closed?, intention?, days:{dateKey:{m, theme, action, e, done, proof}}}
  bank: null,        // {hide, accounts:[{id,name,amount}], moves:[{id,label,amount,every:'month'|'once',day,date,acc,since}]}  (fictif)
  onboarded: false,
  mute: false,
  createdAt: Date.now(),
  updatedAt: 0,      // horloge pour la synchro (dernier changement local)
};

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT);
    return Object.assign(structuredClone(DEFAULT), JSON.parse(raw));
  } catch { return structuredClone(DEFAULT); }
}
function save(sync=true) {
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (sync && window.Sync && window.Sync.isOnline()) window.Sync.push(S, S.updatedAt);
}
function day(k=TODAY) {
  if (!S.days[k]) S.days[k] = { rituals:{}, gratitude:['','',''], scripting:'', action:'', m369:0, frequency:null };
  return S.days[k];
}

/* day completion metrics */
const RITUAL_IDS = CONTENT.rituals.map(r=>r.id);
function doneCount(k=TODAY){ const d=S.days[k]; if(!d) return 0; return RITUAL_IDS.filter(id=>d.rituals[id]).length; }
function dayComplete(k){ return doneCount(k) >= 3; } // streak counts when ≥3 rituals

function streak() {
  let n = 0; const d = new Date();
  // Today may be incomplete without breaking the streak; count back from yesterday then.
  if (!dayComplete(dateKey(d))) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 400; i++) {
    if (!dayComplete(dateKey(d))) break;
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}

/* ------------------------------------------------------------- UI utils */
let toastT;
function toast(msg){
  const t=$('#toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'), 1900);
}
function haptic(){ if (navigator.vibrate) try{navigator.vibrate(12);}catch{} }

function openSheet(html){
  $('#sheet-content').innerHTML = html;
  $('#sheet-backdrop').classList.add('open');
}
function closeSheet(){ clearInterval(eftInt); $('#sheet-backdrop').classList.remove('open'); }
$('#sheet-backdrop').addEventListener('click', e => { if (e.target.id==='sheet-backdrop') closeSheet(); });

/* ------------------------------------------------------------- ring */
function ring(pct){
  const r=32, c=2*Math.PI*r, off=c*(1-pct/100);
  return `<div class="ring"><svg width="78" height="78" viewBox="0 0 78 78">
    <g transform="rotate(-90 39 39)">
      <circle class="bg" cx="39" cy="39" r="${r}" fill="none" stroke-width="7"/>
      <circle class="fg" cx="39" cy="39" r="${r}" fill="none" stroke-width="7"
        stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
    </g>
    <text class="pct" x="39" y="40" text-anchor="middle" dominant-baseline="central">${Math.round(pct)}%</text>
  </svg></div>`;
}

/* ===================================================================== */
/* VIEWS                                                                  */
/* ===================================================================== */

const SYNC_LABEL = { off:'Local', connecting:'Connexion…', online:'Synchronisé', 'signed-out':'Non connecté', error:'Erreur sync' };
function header(){
  const hash=location.hash.replace(/^#/,'')||'/', root=['/','/intention','/chemin','/banque'].includes(hash);
  return `<div class="topbar">
    ${root?`<a class="brand" href="#/">${LOGO()}<div class="name">Manifestation</div></a>`:`<a class="back" href="${hash.startsWith('/ritual/')||['/affirmations','/desires','/vision','/progress'].includes(hash)?'#/plus':'#/'}">‹ Retour</a>`}
    <button class="menu-btn" data-menu aria-label="Menu"><span></span><span></span></button>
  </div>`;
}
function paintSync(){
  const el = $('.sync-dot'); if(!el || !window.Sync) return;
  const st = window.Sync.status;
  el.className = 'sync-dot ' + st;
  el.title = 'Synchro : ' + (SYNC_LABEL[st]||st);
}

/* -------------------------------------------------- CYCLE DE 21 JOURS
   Un cycle avance quand un rituel est vécu, jamais à cause du calendrier :
   un jour manqué ne fait rien perdre. */
const LEN = 21;
function cycle(){
  let c = S.cycles[S.cycles.length-1];
  if (!c || c.closed) { c = { id:'c'+Date.now(), start:TODAY, days:{} }; S.cycles.push(c); }
  return c;
}
const peekCycle = () => { const c = S.cycles[S.cycles.length-1]; return c && !c.closed ? c : { start:TODAY, days:{} }; };
const doneKeys  = c => Object.keys(c.days).filter(k=>c.days[k].m).sort();
const proofsOf  = c => doneKeys(c).filter(k=>c.days[k].proof).map(k=>({ k, ...c.days[k] }));
// n° du jour affiché : celui d'aujourd'hui s'il est vécu, sinon le prochain
function today(){
  const c = peekCycle(), keys = doneKeys(c), rec = c.days[TODAY] || {};
  const n = rec.m ? keys.indexOf(TODAY)+1 : keys.length+1;
  return { c, rec, done:keys.length, n:Math.min(n,LEN), theme:PARCOURS.days[Math.min(n,LEN)-1], over: keys.length>=LEN && !!(rec.e || !rec.m) };
}
const weekName = n => PARCOURS.weeks[Math.floor((n-1)/7)];
const keyDate = k => { const [y,m,d]=k.split('-').map(Number); return new Date(y,m-1,d); };
const shortDate = k => { const d=keyDate(k); return `${d.getDate()} ${FR_MON[d.getMonth()]}`; };

// chaque ligne écrite par la personne tient sur une ligne quand c'est possible
function wheelSize(t){
  const long=Math.max(...t.split('\n').map(l=>l.length)), one=205/(long*.52);
  return (one>=13.5 ? Math.min(20,one) : fitSize(t,[17.5,15.5,14.5,13.5,12.5])).toFixed(1);
}
/* anneau de 21 segments */
function wheel(done, current){
  const R=138, C=150, gap=3.2, step=360/LEN;
  const pt = a => { const r=(a-90)*Math.PI/180; return `${(C+R*Math.cos(r)).toFixed(2)} ${(C+R*Math.sin(r)).toFixed(2)}`; };
  return `<img class="eclipse" src="img/occult.webp" alt="" style="--p:${(done/LEN).toFixed(2)}"><svg viewBox="0 0 300 300" aria-hidden="true">${Array.from({length:LEN},(_,i)=>
    `<path class="seg ${i<done?'on':''} ${i===current?'now':''}" style="--i:${i}" d="M${pt(i*step+gap/2)} A${R} ${R} 0 0 1 ${pt((i+1)*step-gap/2)}"/>`).join('')}</svg>`;
}

/* -------------------------------------------------- AUJOURD'HUI */
function viewHome(){
  const T = today(), evening = new Date().getHours() >= 17;
  let cta, note, inner, below='';
  const intention = S.vision
    ? `<div class="wheel-text" style="--vmax:${wheelSize(S.vision)}px">${esc(S.vision.length>170 ? S.vision.slice(0,165).replace(/\s+\S*$/,'')+'…' : S.vision)}</div>`
    : `<div class="wheel-text">Pose ton intention</div>`;

  if (T.over) {
    inner = `<div class="eyebrow">Cycle accompli</div>${intention}`;
    cta = ['book','Découvrir mon livre des preuves']; note = '21 jours vécus. Regarde le chemin parcouru.';
  } else if (!T.rec.m) {
    inner = `<div class="eyebrow">Jour ${T.n} sur ${LEN}</div>${intention}`;
    cta = ['morning', T.done||S.cycles.some(x=>x.closed) ? 'Commencer mon rituel' : 'Vivre mon premier rituel']; note = `5 minutes · ${T.theme.t}`;
  } else if (!T.rec.e) {
    inner = `<div class="eyebrow">Jour ${T.n} · Rituel vécu</div>${intention}`;
    cta = ['evening', evening ? 'Clore ma journée' : 'Noter une preuve']; note = evening ? '1 minute, avant de dormir' : 'Maintenant, ou ce soir';
    below = `<div class="today-act"><div class="eyebrow">Mon action du jour</div><p>${esc(T.rec.action)}</p></div>`;
  } else {
    const next = PARCOURS.days[Math.min(T.n,LEN-1)];
    inner = `<div class="eyebrow">Jour ${T.n} accompli</div>${intention}`;
    below = `<div class="today-act center"><div class="eyebrow">Demain</div><p class="serif">${next.t}</p><span class="muted">À demain. Tu as fait ce qu'il fallait.</span></div>`;
  }
  app.innerHTML = `${header()}
    <main class="today fade-in">
      <div class="today-date">${prettyDate()}</div>
      <button class="wheel" style="--p:${(T.done/LEN).toFixed(2)}" data-go="intention" aria-label="Relire mon intention en plein écran">${wheel(T.done, T.rec.m||T.over?-1:T.n-1)}<span class="wheel-in">${inner}</span></button>
      ${cta?`<button class="btn btn-gold btn-block btn-main" data-go="${cta[0]}">${cta[1]}</button><div class="today-note">${note}</div>`:''}
      ${below}
      ${T.done||T.rec.m?`<a class="unblock" href="#/blocks"><span><b>Quelque chose te bloque ?</b><small>Libère-le en deux minutes</small></span><i>›</i></a>`:''}
    </main>`;
  const go = { morning:()=>S.vision?ritualMorning():tuto(1), evening:ritualEvening, book:proofBook, intention:()=>S.vision?immerse():tuto(1) };
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>go[b.dataset.go]()));
}

/* -------------------------------------------------- LECTEUR PLEIN ÉCRAN */
let player = null;
function openPlayer(onQuit){
  closePlayer();
  const el = document.createElement('div'); el.id='player'; el.className='night'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true');
  el.innerHTML = `<div class="pl-top"><div class="pl-steps"></div><button class="pl-x" aria-label="Quitter">✕</button></div><div class="pl-body"></div>`;
  document.body.appendChild(el); document.body.classList.add('locked');
  player = { el, timers:[], body:$('.pl-body',el) };
  $('.pl-x',el).addEventListener('click',()=>{ closePlayer(); if(onQuit) onQuit(); });
  return player;
}
function clearPlayer(){ if(player){ player.timers.forEach(t=>{clearTimeout(t);clearInterval(t);}); player.timers=[]; } }
function closePlayer(){ if(!player) return; clearPlayer(); player.el.remove(); player=null; document.body.classList.remove('locked'); }
function scene(html, step, total){
  clearPlayer();
  $('.pl-steps',player.el).innerHTML = Array.from({length:total},(_,i)=>`<i class="${i<step?'on':i===step?'now':''}"></i>`).join('');
  player.body.innerHTML = `<div class="pl-scene">${html}</div>`; player.body.scrollTop=0;
  return player.body;
}
const later = (f,ms) => { const t=setTimeout(f,ms); if(player) player.timers.push(t); };

/* un son doux signale chaque nouvelle image : on peut garder les yeux fermés */
let ac;
function chime(f=528){
  if (S.mute) return;
  try {
    ac = ac || new (window.AudioContext||window.webkitAudioContext)(); ac.resume();
    [[1,.10],[2.01,.035],[3.02,.014]].forEach(([m,g])=>{
      const o=ac.createOscillator(), v=ac.createGain(), t=ac.currentTime;
      o.frequency.value=f*m; v.gain.setValueAtTime(0,t); v.gain.linearRampToValueAtTime(g,t+.03); v.gain.exponentialRampToValueAtTime(.0001,t+3.2);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t+3.3);
    });
  } catch {}
}

/* -------------------------------------------------- RITUEL DU MATIN */
function ritualMorning(){
  const T = today(), th = T.theme, N = 4;
  openPlayer(render);

  const intro = () => {
    const b = scene(`<div class="eyebrow">Jour ${T.n} · ${weekName(T.n)}</div>
      <h1 class="pl-title">${th.t}</h1><p class="pl-lead">${th.p}</p>
      <button class="btn btn-gold btn-block btn-main" data-n>Entrer dans mon rituel</button>
      <button class="pl-link" data-mute>${S.mute?'Activer les sons':'Couper les sons'}</button>`,0,N);
    $('[data-n]',b).addEventListener('click',()=>{ chime(); voir(); });
    $('[data-mute]',b).addEventListener('click',e=>{ S.mute=!S.mute; save(); e.target.textContent=S.mute?'Activer les sons':'Couper les sons'; chime(); });
  };

  const voir = () => {
    const seq = [
      [0,  "Installe-toi. Suis le cercle avec ton souffle."],
      [30, S.vision, 'big'],
      [52, th.v],
      [84, "Où le ressens-tu dans ton corps ? Reste avec cette sensation."],
      [106,"Maintenant, relâche. Garde juste le calme."],
    ], END = 122;
    const b = scene(`<div class="eyebrow">Voir</div>
      <div class="breath"><div class="breath-ring"></div><div class="breath-core"></div><span id="bw"></span></div>
      <div class="pl-prompt" id="pp" aria-live="polite"></div>
      <div class="pl-line"><i id="pl"></i></div>
      <div class="pl-foot"><button class="pl-link" id="ppause">Pause</button><button class="pl-link" id="pskip">Passer</button></div>`,1,N);
    let t=0, on=true, i=-1; const core=$('.breath',b);
    const paint = () => {
      const k = seq.filter(s=>s[0]<=t).length-1;
      if (k!==i) { i=k; const p=$('#pp',b); p.className='pl-prompt '+(seq[k][2]||''); p.textContent=seq[k][1]; void p.offsetWidth; p.classList.add('in'); if(k) chime(k===seq.length-1?396:528); }
      const inhale = t%10<5; core.classList.toggle('in',inhale); $('#bw',b).textContent = inhale?'Inspire':'Expire';
      $('#pl',b).style.width=(100*t/END)+'%';
    };
    paint();
    player.timers.push(setInterval(()=>{ if(!on) return; t++; if(t>=END){ chime(); affirmer(); } else paint(); },1000));
    $('#ppause',b).addEventListener('click',e=>{ on=!on; e.target.textContent=on?'Pause':'Reprendre'; core.classList.toggle('hold',!on); });
    $('#pskip',b).addEventListener('click',affirmer);
  };

  const affirmer = () => {
    const phrase = S.affirmation369 || PARCOURS.domains[0].af[0];
    const b = scene(`<div class="eyebrow">Affirmer</div>
      <p class="pl-affirm">« ${esc(phrase)} »</p>
      <button class="hold" id="hold" aria-label="Maintenir appuyé en disant la phrase"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" pathLength="100"/></svg><span id="hc">1 / 3</span></button>
      <p class="pl-help" id="hh">Maintiens le cercle et dis la phrase à voix haute</p>
      <div class="pl-foot"><button class="pl-link" id="askip">Passer</button></div>`,2,N);
    const h=$('#hold',b); let n=0, tm=null;
    const down = e => { if(e.type==='keydown'&&(e.repeat||![' ','Enter'].includes(e.key))) return; e.preventDefault(); if(tm||n>=3) return; h.classList.add('go');
      tm=setTimeout(()=>{ tm=null; n++; haptic(); chime(396+n*66); h.classList.remove('go');
        if(n>=3){ $('#hc',b).textContent='✓'; h.classList.add('ok'); $('#hh',b).textContent='Elle est posée.'; later(agir,1100); }
        else { $('#hc',b).textContent=`${n+1} / 3`; $('#hh',b).textContent=n===1?'Encore, plus lentement':'Une dernière fois, en souriant'; } },3500);
      player.timers.push(tm); };
    const up = () => { if(tm){ clearTimeout(tm); tm=null; h.classList.remove('go'); } };
    h.addEventListener('pointerdown',down); ['pointerup','pointerleave','pointercancel'].forEach(x=>h.addEventListener(x,up));
    h.addEventListener('keydown',down); h.addEventListener('keyup',up); h.addEventListener('contextmenu',e=>e.preventDefault());
    $('#askip',b).addEventListener('click',agir);
  };

  const agir = () => {
    const b = scene(`<div class="eyebrow">Agir</div>
      <h2 class="pl-h2">Quel geste <span style="white-space:nowrap">fais-tu</span> aujourd'hui&nbsp;?</h2>
      <p class="pl-help">Petit, concret, faisable avant ce soir.</p>
      <textarea id="act" class="pl-input" rows="3" placeholder="J'envoie un message à…" aria-label="Mon action du jour"></textarea>
      <button class="sugg" id="sg"><small>Idée du jour</small>${th.a}</button>
      <button class="btn btn-gold btn-block btn-main" id="ago" disabled>Je m'y engage</button>`,3,N);
    const i=$('#act',b), g=$('#ago',b); const up=()=>g.disabled=!i.value.trim();
    i.addEventListener('input',up);
    $('#sg',b).addEventListener('click',()=>{ i.value=th.a; up(); $('#sg',b).hidden=true; });
    g.addEventListener('click',()=>{
      const c=cycle(); c.days[TODAY]={ ...(c.days[TODAY]||{}), m:Date.now(), theme:T.n, action:i.value.trim() }; save(); haptic(); chime(660); fin();
    });
  };

  const fin = () => {
    const n=doneKeys(cycle()).length;
    const b = scene(`<div class="wheel done" style="--p:${(n/LEN).toFixed(2)}">${wheel(n,n-1)}<span class="wheel-in"><span class="eyebrow">Jour</span><span class="big-n">${n}</span></span></div>
      <h2 class="pl-h2">${n===1?'Le cercle est ouvert':n===LEN?'Le cercle se referme':n%7===0?`Semaine « ${weekName(n)} » accomplie`:"C'est posé"}</h2>
      <p class="pl-lead">Va vivre ta journée. Ce soir, tu noteras une preuve, même minuscule, que ça avance.</p>
      <button class="btn btn-gold btn-block btn-main" data-end>À ce soir</button>
      ${n===1?`<button class="pl-link" data-rem>Me le rappeler chaque matin</button>`:''}`,N,N);
    $('[data-end]',b).addEventListener('click',()=>{ closePlayer(); render(); });
    const r=$('[data-rem]',b); if(r) r.addEventListener('click',reminder);
  };
  intro();
}

/* -------------------------------------------------- RITUEL DU SOIR */
function ritualEvening(){
  const T=today(), c=cycle(), rec=c.days[TODAY], N=2;
  openPlayer(render);
  const geste = () => {
    const b=scene(`<div class="eyebrow">Ce soir</div><h2 class="pl-h2">Ton geste du jour</h2>
      <p class="pl-affirm small">« ${esc(rec.action)} »</p>
      <button class="btn btn-gold btn-block btn-main" data-v="1">C'est fait</button>
      <button class="btn btn-ghost btn-block" data-v="0">Pas aujourd'hui</button>`,0,N);
    $$('[data-v]',b).forEach(x=>x.addEventListener('click',()=>{ rec.done=x.dataset.v==='1'; save(); haptic(); preuve(); }));
  };
  const preuve = () => {
    const b=scene(`<div class="eyebrow">Ma preuve du jour</div><h2 class="pl-h2">${T.theme.s}</h2>
      <p class="pl-help">${rec.done?'Un fait, une phrase, un sentiment. Tu la retrouveras au jour 21.':"Ce n'est pas grave. Il y a quand même eu quelque chose de vrai aujourd'hui."}</p>
      <textarea id="pf" class="pl-input" rows="4" placeholder="Aujourd'hui, j'ai remarqué que…" aria-label="Ma preuve du jour">${esc(rec.proof||'')}</textarea>
      <button class="btn btn-gold btn-block btn-main" id="pgo" disabled>Garder cette preuve</button>
      <button class="pl-link" id="pno">Terminer sans écrire</button>`,1,N);
    const i=$('#pf',b), g=$('#pgo',b), up=()=>g.disabled=!i.value.trim(); up(); i.addEventListener('input',up);
    const end=()=>{ rec.proof=i.value.trim(); rec.e=Date.now(); save(); haptic(); chime(396); fin(); };
    g.addEventListener('click',end); $('#pno',b).addEventListener('click',end);
  };
  const fin = () => {
    const last=doneKeys(c).length>=LEN, p=proofsOf(c).length;
    const b=scene(`<div class="moon">☾</div><h2 class="pl-h2">${last?'21 jours':'Belle nuit'}</h2>
      <p class="pl-lead">${last?'Te voilà au bout du cercle. Ton livre des preuves est prêt.':rot(PARCOURS.release,T.n)}</p>
      ${p&&!last?`<p class="pl-help">${p} preuve${p>1?'s':''} dans ton livre</p>`:''}
      <button class="btn btn-gold btn-block btn-main" data-end>${last?'Ouvrir mon livre':'Terminer'}</button>`,N,N);
    $('[data-end]',b).addEventListener('click',()=>{ closePlayer(); render(); if(last) proofBook(); });
  };
  geste();
}

/* -------------------------------------------------- LIVRE DES PREUVES */
function proofBook(){
  const c=peekCycle(), ps=proofsOf(c), kept=doneKeys(c).filter(k=>c.days[k].done).length;
  openPlayer(render);
  const b=scene(`<div class="eyebrow">Mon livre des preuves</div>
    <h1 class="pl-title">21 jours</h1>
    <p class="pl-affirm small">« ${esc(S.vision)} »</p>
    <div class="book-stats"><span><b>${kept}</b>geste${kept>1?'s':''} tenu${kept>1?'s':''}</span><span><b>${ps.length}</b>preuve${ps.length>1?'s':''}</span></div>
    ${ps.map(p=>`<div class="proof"><small>${shortDate(p.k)} · ${PARCOURS.days[(p.theme||1)-1].t}</small><p>${esc(p.proof)}</p></div>`).join('')}
    <h2 class="pl-h2" style="margin-top:34px">Et maintenant ?</h2>
    <button class="btn btn-gold btn-block btn-main" data-k="same">Continuer avec cette intention</button>
    <button class="btn btn-ghost btn-block" data-k="new">Poser une nouvelle intention</button>`,2,2);
  $$('[data-k]',b).forEach(x=>x.addEventListener('click',()=>{
    const cc=cycle(); cc.closed=TODAY; cc.intention=S.vision; save(); closePlayer();
    if(x.dataset.k==='new') tuto(1); else { render(); toast('Un nouveau cycle commence'); }
  }));
}

/* -------------------------------------------------- PREMIÈRE OUVERTURE */
function tuto(from=0){
  const D=PARCOURS.domains; let dom=D[0], N=4;
  openPlayer(()=>{ S.onboarded=true; save(); render(); });
  const go = n => {
    if (n===0) {
      const b=scene(`<div class="tuto-mark">${LOGO(1)}</div><h1 class="pl-title">Manifestation</h1>
        <p class="pl-lead">Une seule intention.<br>5 minutes par jour.<br>21 jours pour la rendre réelle dans ta vie.</p>
        <button class="btn btn-gold btn-block btn-main" data-n>Commencer</button>`,0,N);
      $('[data-n]',b).addEventListener('click',()=>go(1));
    }
    if (n===1) {
      const b=scene(`<div class="eyebrow">Mon intention</div><h2 class="pl-h2">Qu'est-ce que tu veux voir arriver&nbsp;?</h2>
        <p class="pl-help">Une seule chose. Écris-la au présent, comme si c'était déjà là.</p>
        <div class="chips center-chips">${D.map(d=>`<button class="chip ${d===dom?'on':''}" data-d="${d.id}">${d.l}</button>`).join('')}</div>
        <textarea id="ti" class="pl-input" rows="4" aria-label="Mon intention" placeholder="${esc(dom.ex)}">${esc(S.vision)}</textarea>
        <button class="btn btn-gold btn-block btn-main" id="tn" disabled>Continuer</button>`,1,N);
      const i=$('#ti',b), g=$('#tn',b), up=()=>g.disabled=!i.value.trim(); up(); i.addEventListener('input',up);
      $$('[data-d]',b).forEach(x=>x.addEventListener('click',()=>{ dom=D.find(d=>d.id===x.dataset.d); $$('[data-d]',b).forEach(y=>y.classList.toggle('on',y===x)); i.placeholder=dom.ex; }));
      g.addEventListener('click',()=>{ S.vision=i.value.trim(); save(); go(2); });
    }
    if (n===2) {
      const own=S.affirmation369&&!D.some(d=>d.af.includes(S.affirmation369))?S.affirmation369:'';
      const b=scene(`<div class="eyebrow">Ma phrase</div><h2 class="pl-h2">Laquelle te fait du bien&nbsp;?</h2>
        <p class="pl-help">Tu la diras trois fois chaque matin.</p>
        <div class="picks">${dom.af.map(a=>`<button class="pick ${a===S.affirmation369?'on':''}">${a}</button>`).join('')}</div>
        <textarea id="ta" class="pl-input" rows="2" aria-label="Ma propre phrase" placeholder="Ou écris la tienne…">${esc(own)}</textarea>
        <button class="btn btn-gold btn-block btn-main" id="tn">Continuer</button>`,2,N);
      let pick=dom.af.includes(S.affirmation369)?S.affirmation369:''; const i=$('#ta',b), g=$('#tn',b), up=()=>g.disabled=!(i.value.trim()||pick); up();
      $$('.pick',b).forEach(x=>x.addEventListener('click',()=>{ pick=x.textContent; i.value=''; $$('.pick',b).forEach(y=>y.classList.toggle('on',y===x)); up(); }));
      i.addEventListener('input',()=>{ if(i.value.trim()){ pick=''; $$('.pick',b).forEach(y=>y.classList.remove('on')); } up(); });
      g.addEventListener('click',()=>{ S.affirmation369=i.value.trim()||pick; save(); go(3); });
    }
    if (n===3) {
      const b=scene(`<div class="eyebrow">Comment ça marche</div><h2 class="pl-h2">Un bouton par jour</h2>
        <div class="how"><div><i>☼</i><p><b>Le matin, 5 minutes</b>Tu vois ton intention, tu l'affirmes, tu choisis un geste.</p></div>
        <div><i>☾</i><p><b>Le soir, 1 minute</b>Tu notes une preuve que ça avance.</p></div>
        <div><i>◯</i><p><b>Au bout de 21 jours</b>Le cercle se referme et tu découvres ton livre des preuves. Un jour manqué ne fait rien perdre.</p></div></div>
        <button class="btn btn-gold btn-block btn-main" data-n>${doneKeys(peekCycle()).length?"C'est compris":'Vivre mon premier rituel'}</button>
        <button class="pl-link" data-l>Plus tard</button>`,3,N);
      const fin=start=>{ const first=!doneKeys(peekCycle()).length; S.onboarded=true; save(); closePlayer(); render(); if(start&&first) ritualMorning(); };
      $('[data-n]',b).addEventListener('click',()=>fin(true)); $('[data-l]',b).addEventListener('click',()=>fin(false));
    }
  };
  go(from);
}

/* -------------------------------------------------- RAPPEL (calendrier de l'appareil) */
async function reminder(){
  const d=new Date(); d.setDate(d.getDate()+1);
  const day=`${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OCCULT//Manifestation//FR','BEGIN:VEVENT',`UID:rituel-${Date.now()}@manifestation`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART:${day}T080000`,`DTEND:${day}T080500`,'RRULE:FREQ=DAILY;COUNT=21',
    'SUMMARY:Mon rituel (5 minutes)',`URL:${location.href.split('#')[0]}`,'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Mon rituel','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const f=new File([ics],'mon-rituel.ics',{type:'text/calendar'});
  try { if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia('(pointer:coarse)').matches){ await navigator.share({files:[f]}); return; } } catch(e){ if(e.name==='AbortError') return; }
  const a=document.createElement('a'); a.href=URL.createObjectURL(f); a.download=f.name; a.click(); toast('Ouvre le fichier pour ajouter le rappel de 8 h');
}

/* -------------------------------------------------- MON INTENTION */
function viewIntention(){
  const row=(id,l,h,v,ph)=>`<label class="intent"><span class="eyebrow">${l}</span><small>${h}</small><textarea id="${id}" rows="${id==='i-v'?4:2}" placeholder="${esc(ph)}">${esc(v)}</textarea></label>`;
  app.innerHTML=`${header()}<main class="page fade-in"><h1 class="page-t">Mon intention</h1>
    ${row('i-v','Ce que je veux',"Au présent, comme si c'était là.",S.vision,PARCOURS.domains[0].ex)}
    ${row('i-a','Ma phrase','Celle que tu dis chaque matin.',S.affirmation369,PARCOURS.domains[0].af[0])}
    ${row('i-i','Qui je deviens','La personne pour qui c\'est naturel.',S.identity,"Je suis quelqu'un qui tient ses promesses.")}
    <button class="btn btn-gold btn-block btn-main" id="i-s">Enregistrer</button>
    <button class="btn btn-ghost btn-block" id="i-m" style="margin-top:10px">Lire en plein écran</button></main>`;
  const keep=()=>{ S.vision=$('#i-v').value.trim(); S.affirmation369=$('#i-a').value.trim(); S.identity=$('#i-i').value.trim(); save(); };
  $('#i-s').addEventListener('click',()=>{ keep(); haptic(); toast('Enregistré'); });
  $('#i-m').addEventListener('click',()=>{ keep(); if(S.vision) immerse(); else toast('Écris d\'abord ton intention'); });
}

/* -------------------------------------------------- MON CHEMIN */
function viewChemin(){
  const T=today(), c=T.c, keys=doneKeys(c), ps=proofsOf(c).reverse(), past=S.cycles.filter(x=>x.closed).reverse();
  app.innerHTML=`${header()}<main class="page fade-in"><h1 class="page-t">Mon chemin</h1>
    <div class="path">${PARCOURS.weeks.map((w,wi)=>`<div class="week"><span>${w}</span><div>${PARCOURS.days.slice(wi*7,wi*7+7).map((d,j)=>{ const i=wi*7+j, k=keys[i];
      return `<button class="${k?'on':i===keys.length&&!T.rec.m?'now':''}" data-i="${i}" aria-label="Jour ${i+1}${k?' : '+d.t:''}">${i+1}</button>`; }).join('')}</div></div>`).join('')}</div>
    <h2 class="page-h">Mes preuves</h2>
    ${ps.length?ps.map(p=>`<div class="proof"><small>${shortDate(p.k)} · ${PARCOURS.days[(p.theme||1)-1].t}</small><p>${esc(p.proof)}</p></div>`).join(''):`<p class="empty">Ta première preuve apparaîtra ici ce soir, après ton rituel.</p>`}
    ${past.length?`<h2 class="page-h">Cycles accomplis</h2>${past.map(x=>`<details class="proof"><summary>${esc(x.intention||'Cycle')}<small>${shortDate(x.start)} au ${shortDate(x.closed)}</small></summary>${proofsOf(x).map(p=>`<p>${esc(p.proof)}</p>`).join('')||'<p>Aucune preuve notée.</p>'}</details>`).join('')}`:''}
  </main>`;
  $$('[data-i]').forEach(b=>b.addEventListener('click',()=>{ const i=+b.dataset.i, k=keys[i], d=PARCOURS.days[i];
    if(!k){ toast(i===keys.length&&!T.rec.m?`Aujourd'hui : ${d.t}`:'Ce jour s\'ouvrira en son temps'); return; }
    const r=c.days[k]; openSheet(`<div class="eyebrow">Jour ${i+1} · ${shortDate(k)}</div><h2 class="pl-h2" style="text-align:left">${d.t}</h2><p class="soft">${d.p}</p>
      <div class="proof"><small>Mon geste${r.done?' · tenu':''}</small><p>${esc(r.action)}</p></div>${r.proof?`<div class="proof"><small>Ma preuve</small><p>${esc(r.proof)}</p></div>`:''}`); }));
}

/* -------------------------------------------------- MA BANQUE (support de visualisation, fictif)
   Solde affiché = montant saisi + rentrées tombées depuis. m.since = dernier jour déjà compris dans le montant saisi. */
const BANK_TYPES = ['Compte courant','Compte pro','Livret A','LDDS','Assurance vie','PEA','PEL','Épargne','Immobilier'];
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const eur = (n,dec=2) => new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:dec,maximumFractionDigits:dec}).format(n);
const parseEur = s => { const n=parseFloat(String(s).replace(/[^\d,.]/g,'').replace(',','.')); return isFinite(n)?Math.min(Math.round(n*100)/100, 1e12):0; };
const groupEur = s => { let [a,...b]=String(s).replace(/[^\d,.]/g,'').replace(/\./g,',').split(','); a=a.replace(/^0+(?=\d)/,'').slice(0,12).replace(/\B(?=(\d{3})+$)/g,' '); return b.length?`${a||0},${b.join('').slice(0,2)}`:a; };
const inputEur = n => n?groupEur(String(n)):'';
const addDays = (k,n) => { const d=keyDate(k); d.setDate(d.getDate()+n); return dateKey(d); };
const monthEnd = i => { const d=new Date(); return dateKey(new Date(d.getFullYear(), d.getMonth()+i+1, 0)); };

// dates d'une rentrée dans ]from, to]
function occurs(m, from, to){
  if (m.start && addDays(m.start,-1)>from) from=addDays(m.start,-1); // une rentrée mensuelle n'existe pas avant sa création
  if (m.every!=='month') return m.date>from && m.date<=to ? [m.date] : [];
  const out=[], a=keyDate(from), b=keyDate(to);
  for (let d=new Date(a.getFullYear(),a.getMonth(),1); d<=b; d.setMonth(d.getMonth()+1)) {
    const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(), k=dateKey(new Date(d.getFullYear(),d.getMonth(),Math.min(m.day,last)));
    if (k>from && k<=to) out.push(k);
  }
  return out;
}
const credited = m => m.amount*occurs(m, m.since||'0000-01-01', TODAY).length;
const accMoves = a => S.bank.moves.filter(m=>m.acc===a.id);
const balance  = a => a.amount + accMoves(a).reduce((t,m)=>t+credited(m),0);
const bankTotal = () => S.bank.accounts.reduce((t,a)=>t+balance(a),0);
const totalAt = k => S.bank.accounts.reduce((t,a)=>t+Math.max(0, balance(a)-accMoves(a).reduce((s,m)=>s+m.amount*occurs(m,k,TODAY).length,0)),0);
const bankFlow = (from,to) => S.bank.moves.flatMap(m=>occurs(m,from,to).map(k=>({k,m}))).sort((x,y)=>x.k<y.k?-1:1);
// fige un nouveau solde : ce qui est déjà tombé est compris dedans
function setBalance(a, v){ a.amount=v; accMoves(a).forEach(m=>{ if(m.every==='month') m.since=TODAY; else if(m.date<=TODAY) m.since=m.date; else m.since=''; }); }

function bindMoney(root){ $$('[data-eur]',root).forEach(i=>i.addEventListener('input',()=>{ i.value=groupEur(i.value); })); }
const eurField = (id,l,v,ph) => `<label class="field"><span class="lbl">${l}</span><span class="eur"><input type="text" inputmode="decimal" autocomplete="off" data-eur id="${id}" value="${inputEur(v)}" placeholder="${ph}"><i>€</i></span></label>`;
// suppression en deux touches
function bindDelete(b, f){ let armed; b.addEventListener('click',()=>{ if(armed) return f(); armed=true; b.textContent='Toucher encore pour supprimer'; }); }

function viewBank(){
  if (!S.bank) return bankSetup();
  if (!S.bank.opened) { // banques créées avant l'ajout de la date d'ouverture
    const d=S.bank.moves.filter(m=>m.every==='month'&&m.since).map(m=>addDays(m.since,1)).sort()[0];
    S.bank.opened = d&&d<TODAY ? d : TODAY; S.bank.moves.forEach(m=>{ if(m.every==='month') m.start=S.bank.opened; }); save();
  }
  const B=S.bank, tot=bankTotal(), hid=B.hide, m=(n,d)=>hid?'••••••':eur(n,d);
  const done=bankFlow(addDays(TODAY,-366),TODAY).reverse(), next=bankFlow(TODAY,addDays(TODAY,31)), month=bankFlow(monthEnd(-1),TODAY).reduce((t,x)=>t+x.m.amount,0);
  const [main,...rest]=B.accounts, whole=hid?'••••••':eur(tot).replace(/,\d\d/,''), cents=hid?'':eur(tot).match(/,\d\d/)[0];
  const row=(x,soon)=>`<button class="b-row" data-m="${x.m.id}"><span><b>${esc(x.m.label)}</b><small>${x.k===TODAY?"Aujourd'hui":shortDate(x.k)} · ${esc(B.accounts.find(a=>a.id===x.m.acc).name)}</small></span><em class="${soon?'soon':'in'}">${hid?'••••':'+'+eur(x.m.amount)}</em></button>`;
  app.innerHTML=`${header()}<main class="page bank fade-in">
    <div class="b-hero"><div class="eyebrow">Mon patrimoine</div>
      <h1 class="b-total" aria-label="${hid?'Montant masqué':eur(tot)}" style="--n:${whole.length+2}"><span id="b-n">${whole.replace(/\s?€/,'')}</span><small>${cents}${hid?'':' €'}</small></h1>
      <p class="b-month">${month?`<b>+${m(month,0)}</b> reçus ce mois-ci`:'Ta prochaine rentrée arrive'}</p>
      <button class="b-eye" id="b-h">${hid?'Afficher':'Masquer'} les montants</button></div>
    ${hid?'':bankChart()}
    <button class="b-card" data-a="${main.id}"><span class="b-card-t"><b>${esc(main.name)}</b>${LOGO()}</span><span><small>Solde disponible</small><strong>${m(balance(main))}</strong></span></button>
    ${rest.length?`<h2 class="page-h">Épargne et placements</h2><div class="b-list">${rest.map(a=>`<button class="b-row" data-a="${a.id}"><span><b>${esc(a.name)}</b>${balance(a)/tot>=.005?`<small>${Math.round(balance(a)/tot*100)} % du total</small>`:''}</span><em>${m(balance(a))}</em></button>`).join('')}</div>`:''}
    <button class="pl-link b-add" id="b-a">Ajouter un compte</button>
    <button class="btn btn-gold btn-block btn-main" id="b-m">Ajouter une rentrée d'argent</button>
    ${next.length?`<h2 class="page-h">À venir</h2><div class="b-list">${next.slice(0,6).map(x=>row(x,1)).join('')}</div>`:''}
    <h2 class="page-h">Dernières rentrées</h2>${done.length?`<div class="b-list">${done.slice(0,10).map(x=>row(x)).join('')}</div>`:'<p class="empty">Ajoute une rentrée : elle s\'affichera ici à sa date.</p>'}
    <p class="b-note">Banque imaginaire, créée par toi pour visualiser.</p></main>`;
  $('#b-h').addEventListener('click',()=>{ B.hide=!B.hide; save(); viewBank(); });
  $('#b-a').addEventListener('click',()=>accountSheet()); $('#b-m').addEventListener('click',()=>moveSheet());
  $$('[data-a]').forEach(b=>b.addEventListener('click',()=>accountSheet(b.dataset.a)));
  $$('[data-m]').forEach(b=>b.addEventListener('click',()=>moveSheet(b.dataset.m)));
  if(!hid){ bindBankChart(); countUp($('#b-n'), tot); }
}
let bankSeen=0; // le total ne se recompte que lorsqu'il a changé
function countUp(el, to){
  const from=bankSeen; bankSeen=to;
  if (from===to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const f=n=>eur(Math.floor(n)).replace(/,\d\d.*/,''), t0=performance.now();
  const step=t=>{ if(!el.isConnected) return; const p=Math.min(1,Math.max(0,(t-t0)/1100)); el.textContent=f(from+(to-from)*(1-Math.pow(1-p,4))); if(p<1) requestAnimationFrame(step); };
  el.textContent=f(from); requestAnimationFrame(step);
}

// de l'ouverture à aujourd'hui (12 mois au plus)
const bankPoints = () => { const y=addDays(TODAY,-365), from=S.bank.opened>y?S.bank.opened:y, days=Math.round((keyDate(TODAY)-keyDate(from))/864e5), n=Math.min(days,60);
  return n<1?[]:Array.from({length:n+1},(_,i)=>{ const k=addDays(from,Math.round(days*i/n)); return { k, v:totalAt(k) }; }); };
function bankChart(){
  const P=bankPoints(), N=P.length-1, hi=Math.max(...P.map(p=>p.v)); if(N<1 || P.every(p=>p.v===P[0].v)) return '';
  const lo=Math.min(...P.map(p=>p.v)), xy=P.map((p,i)=>[i/N*100, 92-(p.v-lo)/(hi-lo)*80]), line=xy.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' L');
    return `<figure class="b-chart"><figcaption id="b-tip">Évolution de mon patrimoine</figcaption>
    <div class="b-plot" id="b-plot" tabindex="0" role="img" aria-label="Évolution de mon patrimoine, de ${eur(P[0].v,0)} à ${eur(P[N].v,0)}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d2ad66" stop-opacity=".34"/><stop offset="1" stop-color="#d2ad66" stop-opacity="0"/></linearGradient></defs>
      <path d="M${line} L100,100 L0,100Z" fill="url(#bg1)"/><path d="M${line}" fill="none" stroke="#d2ad66" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
    <i class="b-x" id="b-x" hidden></i><i class="b-dot" id="b-d" style="left:100%;top:${xy[N][1]}%"></i></div>
    <div class="b-axis"><span>${shortDate(P[0].k)}</span><span>aujourd'hui</span></div></figure>`;
}
function bindBankChart(){
  const plot=$('#b-plot'); if(!plot) return;
  const P=bankPoints(), N=P.length-1, hi=Math.max(...P.map(p=>p.v)), lo=Math.min(...P.map(p=>p.v)); let cur=N;
  const show=i=>{ cur=i; const p=P[i], y=92-(p.v-lo)/(hi-lo)*80; $('#b-d').style.cssText=`left:${i/N*100}%;top:${y}%`; $('#b-x').hidden=false; $('#b-x').style.left=i/N*100+'%';
    $('#b-tip').innerHTML=`${i===N?"Aujourd'hui":shortDate(p.k)+' '+p.k.slice(0,4)} : <b>${eur(p.v,0)}</b>`; };
  const off=()=>{ show(N); $('#b-x').hidden=true; $('#b-tip').textContent='Évolution de mon patrimoine'; };
  const at=e=>{ const r=plot.getBoundingClientRect(); show(Math.max(0,Math.min(N,Math.round((e.clientX-r.left)/r.width*N)))); };
  plot.addEventListener('pointerdown',at); plot.addEventListener('pointermove',at);
  ['pointerleave','pointercancel','blur'].forEach(n=>plot.addEventListener(n,off));
  plot.addEventListener('keydown',e=>{ const d={ArrowLeft:-1,ArrowRight:1}[e.key]; if(d){ e.preventDefault(); show(Math.max(0,Math.min(N,cur+d))); } });
}

function bankSetup(){
  const names=['Compte courant','Livret A','LDDS','Assurance vie'], ph=['25 000','22 950','12 000','150 000'];
  app.innerHTML=`${header()}<main class="page bank fade-in"><h1 class="page-t" style="margin-bottom:12px">Ma banque</h1>
    <p class="empty">Écris les montants que tu veux voir sur tes comptes. Tout est imaginaire et modifiable à tout moment.</p>
    ${names.map((n,i)=>eurField('s-'+i,n,0,ph[i])).join('')}
    <h2 class="page-h">Chaque mois, je reçois</h2>${eurField('s-m','Montant',0,'20 000')}
    <label class="field"><span class="lbl">Le jour du mois</span><input type="number" id="s-d" min="1" max="31" value="5" inputmode="numeric"></label>
    <button class="btn btn-gold btn-block btn-main" id="s-ok" style="margin-top:28px">Ouvrir ma banque</button></main>`;
  bindMoney(app);
  $('#s-ok').addEventListener('click',()=>{
    const v=names.map((_,i)=>parseEur($('#s-'+i).value)), inc=parseEur($('#s-m').value);
    if(!inc && !v.some(Boolean)){ toast('Écris au moins un montant'); $('#s-0').focus(); return; }
    const accounts=names.map((name,i)=>({ id:uid(), name, amount:v[i] })).filter((a,i)=>!i||a.amount);
    S.bank={ hide:false, opened:TODAY, accounts, moves: inc?[{ id:uid(), label:'Mes revenus', amount:inc, every:'month', day:dayOf($('#s-d').value), acc:accounts[0].id, start:addDays(TODAY,1), since:TODAY }]:[] };
    save(); haptic(); window.scrollTo(0,0); viewBank();
  });
}
const dayOf = v => Math.min(31, Math.max(1, parseInt(v,10)||1));

function accountSheet(id){
  const a=S.bank.accounts.find(x=>x.id===id);
  openSheet(`<h2 class="pl-h2">${a?esc(a.name):'Nouveau compte'}</h2>
    ${a?'':`<div class="chips" style="margin-top:14px">${BANK_TYPES.map(t=>`<button class="chip" data-t="${t}">${t}</button>`).join('')}</div>`}
    <label class="field"><span class="lbl">Nom</span><input type="text" id="a-n" maxlength="40" value="${esc(a?a.name:'')}" placeholder="Livret A"></label>
    ${eurField('a-v',"Solde aujourd'hui",a?Math.round(balance(a)*100)/100:0,'10 000')}
    <button class="btn btn-gold btn-block btn-main" id="a-ok" style="margin-top:24px">Enregistrer</button>
    ${a&&S.bank.accounts.length>1?`<div class="center"><button class="pl-link" id="a-del">Supprimer ce compte${accMoves(a).length?' et ses rentrées':''}</button></div>`:''}`);
  const r=$('#sheet-content'); bindMoney(r);
  $$('[data-t]',r).forEach(b=>b.addEventListener('click',()=>{ $('#a-n').value=b.dataset.t; $$('[data-t]',r).forEach(x=>x.classList.toggle('on',x===b)); $('#a-v').focus(); }));
  $('#a-ok').addEventListener('click',()=>{ const name=$('#a-n').value.trim(), v=parseEur($('#a-v').value);
    if(!name){ toast('Donne un nom à ce compte'); $('#a-n').focus(); return; }
    if(a){ a.name=name; if(Math.abs(v-balance(a))>=.005) setBalance(a,v); } else S.bank.accounts.push({ id:uid(), name, amount:v });
    save(); haptic(); closeSheet(); viewBank(); });
  if($('#a-del')) bindDelete($('#a-del'),()=>{ S.bank.moves=S.bank.moves.filter(m=>m.acc!==id); S.bank.accounts=S.bank.accounts.filter(x=>x!==a); save(); closeSheet(); viewBank(); });
}

function moveSheet(id){
  const B=S.bank, m=B.moves.find(x=>x.id===id); let every=m?m.every:'month';
  openSheet(`<h2 class="pl-h2">${m?'Modifier la rentrée':"Une rentrée d'argent"}</h2>
    <label class="field"><span class="lbl">D'où vient-elle</span><input type="text" id="m-l" maxlength="60" value="${esc(m?m.label:'')}" placeholder="Vente de formation"></label>
    ${eurField('m-v','Montant',m?m.amount:0,'5 000')}
    <div class="chips" style="margin-top:18px"><button class="chip" data-e="month">Chaque mois</button><button class="chip" data-e="once">Une seule fois</button></div>
    <label class="field" id="m-day"><span class="lbl">Le jour du mois</span><input type="number" id="m-d" min="1" max="31" inputmode="numeric" value="${m&&m.day||keyDate(TODAY).getDate()}"></label>
    <label class="field" id="m-date"><span class="lbl">Date</span><input type="date" id="m-k" value="${m&&m.date||TODAY}"></label>
    <label class="field"><span class="lbl">Sur le compte</span><select id="m-a">${B.accounts.map(a=>`<option value="${a.id}" ${m&&m.acc===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></label>
    <button class="btn btn-gold btn-block btn-main" id="m-ok" style="margin-top:24px">Enregistrer</button>
    ${m?'<div class="center"><button class="pl-link" id="m-del">Supprimer cette rentrée</button></div>':''}`);
  const r=$('#sheet-content'); bindMoney(r);
  const paint=()=>{ $$('[data-e]',r).forEach(b=>{ b.classList.toggle('on',b.dataset.e===every); b.setAttribute('aria-pressed',b.dataset.e===every); }); $('#m-day').hidden=every!=='month'; $('#m-date').hidden=every==='month'; }; paint();
  $$('[data-e]',r).forEach(b=>b.addEventListener('click',()=>{ every=b.dataset.e; paint(); }));
  // une rentrée mensuelle modifiée ou retirée ne reprend jamais ce qu'elle a déjà versé
  const settle=()=>{ if(m.every==='month'){ const a=B.accounts.find(x=>x.id===m.acc); a.amount+=credited(m); m.since=TODAY; } };
  $('#m-ok').addEventListener('click',()=>{
    const v={ label:$('#m-l').value.trim()||"Rentrée d'argent", amount:parseEur($('#m-v').value), every, day:dayOf($('#m-d').value), date:$('#m-k').value||TODAY, acc:$('#m-a').value };
    if(!v.amount){ toast('Écris un montant'); $('#m-v').focus(); return; }
    if(m){ const was=m.every, paid=was==='month'&&credited(m)>0; settle(); if(every!==was){ m.since=every==='month'?addDays(TODAY,-1):''; m.start=every==='month'?TODAY:''; } else if(was==='month'&&!paid&&m.day!==v.day){ m.since=addDays(TODAY,-1); m.start=TODAY; } else if(was==='once'&&(m.date!==v.date||m.acc!==v.acc)) m.since=''; Object.assign(m,v); }
    else B.moves.push({ id:uid(), ...v, start: every==='month'?TODAY:'', since: every==='month'?addDays(TODAY,-1):'' });
    const nx=occurs(v,TODAY,addDays(TODAY,366))[0], now=occurs(v,addDays(TODAY,-1),TODAY).length||(every==='once'&&v.date<=TODAY);
    save(); haptic(); closeSheet(); viewBank(); toast(m?'Modifié':now?`+${eur(v.amount,0)} sur ton compte`:nx?`Arrive le ${shortDate(nx)}`:'Enregistré');
  });
  if(m) bindDelete($('#m-del'),()=>{ settle(); B.moves=B.moves.filter(x=>x!==m); save(); closeSheet(); viewBank(); });
}

/* -------------------------------------------------- MENU ET BIBLIOTHÈQUE */
function menuSheet(){
  const it=(h,i,t,s)=>`<a class="menu-i" href="${h}"><i>${i}</i><span><b>${t}</b><small>${s}</small></span></a>`;
  openSheet(`<nav class="menu">${it('#/blocks','⟡','Libérer un blocage','Séance d\'EFT guidée')}${it('#/plus','❖','Bibliothèque','369, écriture, affirmations, gratitude')}${it('emotion/','☾','Émotion','Bonus : l\'espace de travail émotionnel')}${it('#/compte','◯','Mes données','Synchronisation et sauvegarde')}
    <button class="menu-i" id="m-r"><i>☼</i><span><b>Rappel quotidien</b><small>À 8 h, dans ton calendrier</small></span></button>
    <button class="menu-i" id="m-t"><i>?</i><span><b>Revoir la présentation</b><small>Comment fonctionne l'app</small></span></button></nav>`);
  $('#m-t').addEventListener('click',()=>{ closeSheet(); tuto(0); }); $('#m-r').addEventListener('click',reminder);
}
function viewPlus(){
  const it=(h,i,t,s)=>`<a class="menu-i" href="${h}"><i>${i}</i><span><b>${t}</b><small>${s}</small></span></a>`;
  app.innerHTML=`${header()}<main class="page fade-in"><h1 class="page-t">Bibliothèque</h1><p class="empty" style="margin-top:-8px">Des pratiques en plus, quand tu en as envie. Ton rituel suffit.</p><div class="menu">
    ${CONTENT.rituals.filter(r=>r.id!=='action').map(r=>it(r.route,r.icon,r.title,r.sub)).join('')}
    ${it('#/affirmations','❝','Affirmations','La collection complète')}${it('#/desires','✦','Mes désirs','La formule en 4 étapes')}${it('#/vision','❂','Mes piliers de vie','Une vision par domaine')}${it('#/progress','▲','Historique','Statistiques et fréquence')}</div></main>`;
}
function viewCompte(){
  app.innerHTML=`${header()}<main class="page fade-in"><h1 class="page-t">Mes données</h1>${syncSection()}
    <button class="btn btn-ghost btn-block" id="export" style="margin-top:18px">Télécharger une sauvegarde</button>
    <label class="btn btn-ghost btn-block" style="margin-top:10px">Restaurer une sauvegarde<input type="file" id="import" accept="application/json,.json" class="hidden"></label>
    <button class="pl-link" id="reset" style="color:var(--warn);display:block;margin:20px auto">Tout effacer</button></main>`;
  bindSync(); bindData();
}

function immerse(){
  if (!S.vision) { editVisionSheet(); return; }
  const el = document.createElement('div'); el.id='immersion'; el.className='night';
  el.innerHTML = `
    <div class="imm-glyph">${LOGO(1)}</div>
    <button class="imm-close" aria-label="Fermer">✕</button>
    <div class="imm-inner">
      <div class="altar-orn"><span class="l"></span><i>❖</i><span class="r"></span></div>
      <div class="eyebrow" style="text-align:center;margin-bottom:20px">Ma vision</div>
      <div class="imm-vision" style="--vmax:${fitSize(S.vision,[42,38,32,27,23])}px;--vscale:${vScale()}">${esc(S.vision)}</div>
      ${S.identity?`<div class="imm-identity">« ${esc(S.identity)} »</div>`:''}
      <div class="imm-hint">Lis-la lentement · Ressens-la déjà réelle</div>
    </div>
    <div class="imm-size">
      <button class="a1" data-sz="-1" aria-label="Réduire">A−</button>
      <button class="a2" data-sz="1" aria-label="Agrandir">A+</button>
    </div>`;
  document.body.appendChild(el);
  const nav=$('#nav'); if(nav) nav.hidden=true;
  // le cercle est mesuré sur le texte réel, pour toujours passer autour et jamais dessus
  const fitRing=()=>{
    const g=$('.imm-glyph',el), o=g.getBoundingClientRect(), R=document.createRange(); R.selectNodeContents($('.imm-inner',el));
    const q=[...R.getClientRects()].filter(b=>b.width&&b.height); if(!q.length) return;
    const top=Math.min(...q.map(b=>b.top)), bot=Math.max(...q.map(b=>b.bottom)), cx=o.left+o.width/2, cy=(top+bot)/2;
    const rad=Math.max(...q.flatMap(b=>[b.left,b.right].flatMap(x=>[b.top,b.bottom].map(y=>Math.hypot(x-cx,y-cy)))));
    g.style.setProperty('--cx',cx-o.left+'px'); g.style.setProperty('--cy',cy-o.top+'px'); g.style.setProperty('--w',(rad+34)/.21875+'px');
  };
  fitRing(); addEventListener('resize',fitRing); document.fonts?.ready.then(()=>el.isConnected&&fitRing());
  const close=()=>{ removeEventListener('resize',fitRing); el.remove(); if(nav) nav.hidden=false; };
  el.querySelector('.imm-close').addEventListener('click', close);
  el.addEventListener('click', e=>{ if(e.target===el || e.target.classList.contains('imm-inner')) close(); });
  el.querySelectorAll('[data-sz]').forEach(b=> b.addEventListener('click', ()=>{
    S.visionScale = Math.min(1.8, Math.max(0.6, (+((S.visionScale||1).toFixed(2))) + (+b.dataset.sz)*0.1));
    save(); haptic();
    el.querySelector('.imm-vision').style.setProperty('--vscale', vScale()); fitRing();
  }));
  haptic();
}

function editVisionSheet(){
  openSheet(`
    <h2 style="font-size:22px;margin-bottom:6px">Ta vision</h2>
    <p class="muted" style="font-size:13.5px;margin-bottom:8px">Une phrase claire, au présent, chargée d'émotion. C'est ton étoile polaire.</p>
    <textarea id="v-in" placeholder="Ex : Je vis de mon business qui génère 20k€/mois, libre, en pleine santé, entouré des bonnes personnes.">${esc(S.vision)}</textarea>
    <div class="size-row" style="margin-top:14px">
      <span class="muted" style="font-size:13px">Taille du texte · <b class="gold" id="sz-val">${Math.round(vScale()*100)}%</b></span>
      <div class="st"><button data-sz="-1" aria-label="Réduire">A−</button><button data-sz="1" aria-label="Agrandir">A+</button></div>
    </div>
    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn-ghost" data-close>Annuler</button>
      <button class="btn btn-gold" id="v-save">Enregistrer</button>
    </div>`);
  $('#v-save').addEventListener('click', ()=>{
    S.vision = $('#v-in').value.trim(); save(); closeSheet(); toast('Vision enregistrée ✦'); render();
  });
  $$('[data-sz]').forEach(b=> b.addEventListener('click', ()=>{
    S.visionScale = Math.min(1.8, Math.max(0.6, (+((S.visionScale||1).toFixed(2))) + (+b.dataset.sz)*0.1));
    save(); haptic(); $('#sz-val').textContent = Math.round(vScale()*100)+'%';
  }));
  $('[data-close]').addEventListener('click', closeSheet);
}

/* -------------------------------------------------- VISION */
function viewVision(){
  const pillars = CONTENT.pillars.map(p=>{
    const val = S.pillars[p.id] || '';
    return `<div class="card">
      <div class="card-hd"><div class="row" style="gap:10px"><span class="gold" style="font-size:20px">${p.icon}</span><b>${p.label}</b></div></div>
      <textarea data-pillar="${p.id}" placeholder="Que veux-tu vraiment dans ce domaine ? Décris-le au présent...">${esc(val)}</textarea>
    </div>`;
  }).join('');

  app.innerHTML = `
    ${header(streak())}
    <div class="section-title"><h2>Ma Vision</h2></div>

    <div class="vision-hero">
      <div class="eyebrow">Vision principale</div>
      <textarea id="main-vision" style="background:transparent;border:none;padding:0;font-family:var(--sans);font-weight:300;font-size:21px;line-height:1.4;min-height:90px"
        placeholder="Écris la vie que tu crées, au présent...">${esc(S.vision)}</textarea>
    </div>
    <button class="btn-immersion btn-block" id="immerse2" style="margin-top:14px">✦&nbsp; Entrer en immersion</button>

    <div class="section-title" style="margin-top:26px"><h2 style="font-size:19px">Mon identité</h2></div>
    <p class="muted" style="font-size:13px;margin:0 4px 12px">Loi de l'assumption : tu ne manifestes pas ce que tu <i>veux</i>, mais ce que tu <b>assumes être</b>. Décris la personne que tu es déjà.</p>
    <div class="card">
      <div class="eyebrow" style="margin-bottom:8px">Je suis…</div>
      <textarea id="identity" placeholder="Je suis quelqu'un qui crée sa réalité, agit avec certitude, et pour qui l'argent circule avec facilité...">${esc(S.identity)}</textarea>
      <div class="chips" style="margin-top:12px" id="idstart">
        ${CONTENT.identityStarters.map(s=>`<button class="chip" data-start="${esc(s)}">${esc(s)}</button>`).join('')}
      </div>
    </div>

    <div class="section-title" style="margin-top:26px"><h2 style="font-size:19px">Les piliers</h2></div>
    <p class="muted" style="font-size:13px;margin:0 4px 12px">Détaille ta vision par domaine. Plus c'est précis et incarné, plus ton attention se recalibre.</p>
    ${pillars}

    <button class="btn btn-gold btn-block" id="save-vision" style="margin-top:18px">Enregistrer ma vision</button>
    <div style="height:8px"></div>
  `;
  $('#save-vision').addEventListener('click', ()=>{
    S.vision = $('#main-vision').value.trim();
    S.identity = $('#identity').value.trim();
    $$('[data-pillar]').forEach(t=> S.pillars[t.dataset.pillar]= t.value.trim());
    save(); toast('Vision enregistrée ✦'); haptic();
  });
  $('#immerse2').addEventListener('click', immerse);
  $$('#idstart .chip').forEach(c=> c.addEventListener('click', ()=>{
    const ta=$('#identity'); const s=c.dataset.start;
    ta.value = (ta.value.trim() ? ta.value.trim()+'\n' : '') + s + ' ';
    ta.focus();
  }));
}

/* -------------------------------------------------- DÉSIRS · formule 4 étapes (Trudeau) */
let chargedDesireId = null;
function desireById(id){ return S.desires.find(d=>d.id===id); }
function desireProgress(d){ return CONTENT.desireSteps.filter(s=>(d[s.key]||'').trim()).length; }

function viewDesires(){
  const items = S.desires.slice().sort((a,b)=>(a.done-b.done)||(b.ts-a.ts));
  const list = items.length ? items.map(d=>{
    const prog = desireProgress(d);
    const steps = CONTENT.desireSteps.map(s=>`<span class="dstep ${ (d[s.key]||'').trim()?'on':''}" title="${s.label}">${s.n}</span>`).join('');
    return `<div class="card desire ${d.done?'is-done':''}">
      <div class="card-hd">
        <div class="desire-title">${d.done?'✓ ':''}${esc(d.desire||'Désir sans titre')}</div>
        <button class="icon-btn" data-edit="${d.id}" aria-label="Modifier">✎</button>
      </div>
      <div class="desire-steps">${steps}<span class="desire-prog">${prog}/4</span></div>
      ${d.expectancy?`<div class="desire-line"><span class="k">Attente</span>${esc(d.expectancy)}</div>`:''}
      ${d.action?`<div class="desire-line"><span class="k">Action</span>${esc(d.action)}</div>`:''}
      <div class="btn-row" style="margin-top:14px">
        <button class="btn btn-ghost" data-charge="${d.id}">◉ Charger</button>
        <button class="btn ${d.done?'btn-ghost':'btn-gold'}" data-done="${d.id}">${d.done?'Réactiver':'C\'est réalisé ✦'}</button>
      </div>
    </div>`;
  }).join('') : `<div class="card center"><p class="muted" style="font-size:14px;padding:8px 0">Aucun désir pour l'instant. Formule ton premier avec les 4 étapes.</p></div>`;

  app.innerHTML = `
    ${header(streak())}
    <div class="section-title" style="margin-top:6px"><h2>Mes Désirs</h2></div>
    <p class="muted" style="font-size:13.5px;margin:-6px 4px 16px">La formule de Kevin Trudeau : <b>Désir</b> → <b>Croyance</b> → <b>Attente</b> → <b>Action</b>. Sois précis, crois-y, attends-le avec certitude, puis agis.</p>
    <button class="btn btn-gold btn-block" id="new-desire">✦ Formuler un nouveau désir</button>
    <div class="stack" style="margin-top:16px">${list}</div>
    <div style="height:8px"></div>
  `;
  $('#new-desire').addEventListener('click', ()=>desireSheet());
  $$('[data-edit]').forEach(b=>b.addEventListener('click',()=>desireSheet(b.dataset.edit)));
  $$('[data-charge]').forEach(b=>b.addEventListener('click',()=>{ chargedDesireId=b.dataset.charge; location.hash='#/ritual/viz'; }));
  $$('[data-done]').forEach(b=>b.addEventListener('click',()=>{
    const d=desireById(b.dataset.done); if(!d) return; d.done=!d.done; save(); haptic();
    if(d.done) toast('Désir marqué réalisé ✦'); viewDesires();
  }));
}

function desireSheet(id){
  const d = id ? desireById(id) : null;
  const fields = CONTENT.desireSteps.map(s=>`
    <div class="dfield">
      <div class="dfield-hd"><span class="dnum">${s.n}</span><span class="dfield-label">${s.label}</span></div>
      <p class="dfield-hint">${s.hint}</p>
      <textarea data-k="${s.key}" style="min-height:${s.key==='desire'?90:70}px" placeholder="${esc(s.ph)}">${d?esc(d[s.key]||''):''}</textarea>
    </div>`).join('');
  openSheet(`
    <div class="eyebrow">Formule de manifestation · 4 étapes</div>
    <h2 style="font-size:22px;margin:6px 0 14px">${d?'Modifier le désir':'Nouveau désir'}</h2>
    ${fields}
    <div class="btn-row" style="margin-top:18px">
      ${d?`<button class="btn btn-ghost" id="d-del" style="flex:0 0 auto;color:var(--warn)">Supprimer</button>`:'<button class="btn btn-ghost" data-close>Annuler</button>'}
      <button class="btn btn-gold" id="d-save">Enregistrer</button>
    </div>`);
  const closeBtn=$('[data-close]'); if(closeBtn) closeBtn.addEventListener('click', closeSheet);
  $('#d-save').addEventListener('click', ()=>{
    const vals={}; $$('[data-k]').forEach(t=> vals[t.dataset.k]=t.value.trim());
    if(!vals.desire){ toast('Décris au moins ton désir (étape 1)'); return; }
    if(d){ Object.assign(d, vals); }
    else { S.desires.push({ id:'dz'+Date.now(), ts:Date.now(), released:false, done:false, ...vals }); }
    save(); closeSheet(); toast('Désir enregistré ✦'); haptic(); viewDesires();
  });
  const del=$('#d-del'); if(del) del.addEventListener('click', ()=>{
    S.desires = S.desires.filter(x=>x.id!==id); save(); closeSheet(); toast('Désir supprimé'); viewDesires();
  });
}

/* -------------------------------------------------- RITUALS dispatcher */
function viewRitual(id){
  const map = { gratitude:ritGratitude, m369:rit369, viz:ritViz, scripting:ritScripting, action:ritAction };
  (map[id] || viewPlus)();
}
function ritualShell(title, sub, inner){
  return `${header(streak())}
    <div class="section-title" style="margin-top:6px"><h2>${title}</h2></div>
    <p class="muted" style="font-size:13.5px;margin:-6px 4px 16px">${sub}</p>
    ${inner}`;
}
function markDone(id){ day().rituals[id]=true; save(); }

/* --- Gratitude --- */
function ritGratitude(){
  const d=day();
  app.innerHTML = ritualShell('Gratitude','La gratitude accorde ton cerveau à l\'abondance et ouvre le filtre attentionnel.',`
    <div class="card">
      ${[0,1,2].map(i=>`<label class="field"><span class="lbl">Je suis reconnaissant pour…</span>
        <input type="text" data-g="${i}" value="${esc(d.gratitude[i]||'')}" placeholder="${['Une personne','Une chose que j\'ai','Un progrès récent'][i]}"></label>`).join('')}
    </div>
    <button class="btn btn-gold btn-block" id="save" style="margin-top:16px">Valider ma gratitude</button>`);
  $('#save').addEventListener('click', ()=>{
    d.gratitude = $$('[data-g]').map(i=>i.value.trim());
    if (d.gratitude.some(x=>x)) markDone('gratitude');
    save(); toast('Gratitude ancrée ☼'); haptic(); location.hash='#/plus';
  });
}

/* --- 369 method --- */
function rit369(){
  const d=day();
  const aff = S.affirmation369 || '';
  const total = 18; // 3+6+9
  app.innerHTML = ritualShell('Méthode 369','Écris ton affirmation 3× le matin, 6× le midi, 9× le soir. La répétition grave de nouveaux circuits.',`
    <label class="field"><span class="lbl">Mon affirmation clé</span>
      <input type="text" id="aff369" value="${esc(aff)}" placeholder="Ex : Je suis riche, libre et aligné."></label>
    <div class="card" style="margin-top:16px">
      <div class="count369"><div class="num" id="cnum">${d.m369||0}</div><div class="of">sur ${total} répétitions aujourd'hui</div></div>
      <div class="tap-target" id="tap">Appuie<br>à chaque répétition<br>écrite / dite</div>
      <div class="progress-dots" id="dots"></div>
    </div>
    <button class="btn btn-ghost btn-block" id="reset" style="margin-top:12px">Réinitialiser le compteur du jour</button>`);

  const drawDots=()=>{ $('#dots').innerHTML = Array.from({length:total},(_,i)=>`<span class="d ${i<(d.m369||0)?'on':''}"></span>`).join(''); };
  drawDots();
  $('#aff369').addEventListener('change', e=>{ S.affirmation369=e.target.value.trim(); save(); });
  $('#tap').addEventListener('click', ()=>{
    if ((d.m369||0)>=total) return;
    d.m369=(d.m369||0)+1; $('#cnum').textContent=d.m369; drawDots(); haptic();
    if (d.m369>=total){ markDone('m369'); toast('369 complété ! ❸'); }
    save();
  });
  $('#reset').addEventListener('click', ()=>{ d.m369=0; d.rituals.m369=false; save(); rit369(); });
}

/* --- Visualization : induction thêta + fréquence/puissance/durée + lâcher-prise (Trudeau) --- */
let vizTimer, vizBreathI;
function ritViz(){
  const THETA = 24, VIZ = 90, TOTAL = THETA + VIZ;   // secondes
  const charged = chargedDesireId ? desireById(chargedDesireId) : null;
  const target = charged ? charged.desire : (S.vision || 'ta vision');

  const chargedBanner = charged
    ? `<div class="viz-charge">◉ Tu charges : <b>${esc(charged.desire)}</b></div>` : '';

  app.innerHTML = ritualShell('Visualisation','Descends en onde thêta — la « fréquence de l\'abondance » — puis vis ton désir comme déjà réel, avec puissance et durée.',`
    ${chargedBanner}
    <div class="card">
      <div class="row spread" style="margin-bottom:6px">
        <span class="viz-phase eyebrow" id="phase">Préparation</span>
        <span class="timer-big" id="timer" style="font-size:26px">${fmtT(TOTAL)}</span>
      </div>
      <div class="breath-stage" style="min-height:280px">
        <div class="breath-orb" id="orb"></div>
        <div class="breath-word" id="bword">Prêt ?</div>
      </div>
      <div class="viz-prompt" id="vprompt">Installe-toi confortablement. Quand tu es prêt, commence la descente.</div>
    </div>
    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn-ghost" id="stop">Quitter</button>
      <button class="btn btn-gold" id="start">Commencer</button>
    </div>`);

  let elapsed=0, running=false, breathIn=true;
  const orb=$('#orb'), bword=$('#bword'), vp=$('#vprompt'), tmr=$('#timer'), phase=$('#phase');
  function setPrompt(txt){ vp.textContent=txt; vp.classList.remove('fade-in'); void vp.offsetWidth; vp.classList.add('fade-in'); }

  function breathe(slow){
    if(!running) return;
    breathIn=!breathIn;
    orb.classList.toggle('in', breathIn); orb.classList.toggle('out', !breathIn);
    bword.textContent = breathIn ? 'Inspire…' : 'Expire…';
  }
  function tick(){
    if(!running) return;
    elapsed++; tmr.textContent = fmtT(Math.max(TOTAL-elapsed,0));
    if (elapsed <= THETA){
      phase.textContent = 'Onde thêta';
      if (elapsed % 4 === 1) setPrompt(rot(CONTENT.thetaScript, Math.floor(elapsed/4)));
    } else if (elapsed <= TOTAL){
      const t = elapsed - THETA;
      phase.textContent = 'Vis ton désir';
      if (t === 1) setPrompt(`Vois-le : ${esc0(target)}. C'est déjà réel.`);
      else if (t % 13 === 0) setPrompt(rot(CONTENT.vizPromptsPlus, Math.floor(t/13)));
    }
    if (elapsed >= TOTAL) release();
  }
  function release(){
    running=false; clearInterval(vizTimer); clearInterval(vizBreathI);
    orb.className='breath-orb'; orb.classList.add('in'); bword.textContent='✦';
    phase.textContent='Lâcher-prise';
    setPrompt(rot(CONTENT.releaseLines, daySeed));
    $('#start').textContent='C\'est confié ✓'; $('#start').disabled=false; $('#start').onclick=finish;
    $('#start').classList.remove('btn-gold'); $('#start').classList.add('btn-gold');
    haptic();
  }
  function finish(){
    markDone('viz'); toast('Visualisation ancrée ◉'); haptic();
    chargedDesireId=null; location.hash='#/plus';
  }
  $('#start').addEventListener('click', ()=>{
    if(running) return; running=true;
    $('#start').textContent='En cours…'; $('#start').disabled=true;
    setPrompt(CONTENT.thetaScript[0]);
    breathe(); vizBreathI=setInterval(breathe, 5000);   // respiration lente (5s) = thêta
    vizTimer=setInterval(tick, 1000);
  });
  $('#stop').addEventListener('click', ()=>{ running=false; clearInterval(vizTimer); clearInterval(vizBreathI); chargedDesireId=null; location.hash='#/plus'; });
}
function fmtT(s){ return `${Math.floor(s/60)}:${pad(s%60)}`; }
function esc0(s){ return esc(String(s).replace(/\.$/,'')); }

/* --- Scripting --- */
function ritScripting(){
  const d=day();
  const prompt = rot(CONTENT.scriptingPrompts, daySeed);
  app.innerHTML = ritualShell('Scripting','Écris ta réalité au présent, comme si elle était déjà là. Ressens-la en écrivant.',`
    <div class="card" style="margin-bottom:14px"><div class="quote" style="font-size:16px">${prompt}</div></div>
    <textarea id="script" placeholder="Aujourd'hui, je me réveille dans...">${esc(d.scripting||'')}</textarea>
    <button class="btn btn-gold btn-block" id="save" style="margin-top:16px">Enregistrer mon scripting</button>`);
  $('#save').addEventListener('click', ()=>{
    d.scripting=$('#script').value.trim();
    if (d.scripting) markDone('scripting');
    save(); toast('Scripting enregistré ✎'); haptic(); location.hash='#/plus';
  });
}

/* --- Aligned action --- */
function ritAction(){
  const d=day();
  app.innerHTML = ritualShell('Action identitaire','Le subconscient ne croit que ce qu\'il te voit faire. Prouve-lui qui tu deviens : UNE action que ferait ton futur moi, aujourd\'hui.',`
    <div class="card" style="margin-bottom:14px"><div class="quote" style="font-size:15px">« Que ferait aujourd'hui la personne que je suis déjà en train de devenir ? »</div></div>
    <label class="field"><span class="lbl">Mon action du jour</span>
      <input type="text" id="act" value="${esc(d.action||'')}" placeholder="Ex : Envoyer 3 propositions à des clients."></label>
    <div class="card" style="margin-top:16px">
      <label class="ritual ${d.rituals.action?'done':''}" id="doneRow" style="cursor:pointer">
        <div class="ico">➤</div>
        <div class="body"><div class="t">Je l'ai accomplie</div><div class="s">Coche une fois l'action réalisée</div></div>
        <div class="chk">✓</div>
      </label>
    </div>
    <button class="btn btn-gold btn-block" id="save" style="margin-top:16px">Enregistrer</button>`);
  $('#act').addEventListener('input', e=>{ d.action=e.target.value.trim(); save(); });
  $('#doneRow').addEventListener('click', ()=>{
    d.rituals.action=!d.rituals.action; save(); haptic();
    $('#doneRow').classList.toggle('done', d.rituals.action);
    if (d.rituals.action) toast('Action accomplie ➤');
  });
  $('#save').addEventListener('click', ()=>{ save(); location.hash='#/plus'; });
}

/* -------------------------------------------------- BLOCKS (limiting beliefs + EFT) */
function viewBlocks(){
  const list = S.blocks.slice().reverse().map(b=>`
    <div class="entry">
      <div class="meta"><span class="tag">${b.before!=null?`${b.before} → ${b.after}`:'EFT'}</span>${new Date(b.ts).toLocaleDateString('fr-FR')}</div>
      <div class="body-txt"><s style="color:var(--text-mut)">${esc(b.belief)}</s><br>→ <b class="gold">${esc(b.reframe)}</b></div>
    </div>`).join('') || `<p class="muted" style="font-size:14px">Aucune séance pour l'instant.</p>`;

  app.innerHTML = `
    ${header(streak())}
    <div class="section-title"><h2>Libérer les blocages</h2></div>
    <p class="muted" style="font-size:13.5px;margin:-6px 4px 16px">Choisis la pensée qui te freine. On la travaille ensemble, point par point.</p>

    <button class="btn btn-gold btn-block" id="new-block">Écrire ce qui me bloque</button>

    <div class="section-title" style="margin-top:26px"><h2 style="font-size:19px">Blocages fréquents</h2></div>
    <div class="stack">
      ${CONTENT.commonBlocks.map((c,i)=>`<button class="ritual" data-common="${i}" style="text-align:left">
        <div class="ico">⟡</div><div class="body"><div class="t" style="font-size:14px">${esc(c.b)}</div><div class="s">Travailler cette pensée</div></div><div class="chk" style="border:none">›</div>
      </button>`).join('')}
    </div>

    <div class="section-title" style="margin-top:26px"><h2 style="font-size:19px">Mes séances</h2></div>
    <div class="card">${list}</div>
  `;
  $('#new-block').addEventListener('click', ()=>blockFlow());
  $$('[data-common]').forEach(b=> b.addEventListener('click', ()=>{
    const c=CONTENT.commonBlocks[+b.dataset.common];
    blockFlow(c.b, c.r);
  }));
}

function blockFlow(belief='', reframe=''){
  // Step 1: identify + reframe
  openSheet(`
    <div class="eyebrow">Libérer un blocage</div>
    <h2 style="font-size:22px;margin:6px 0 4px">Le blocage</h2>
    <label class="field"><span class="lbl">La croyance / peur qui te freine</span>
      <input type="text" id="b-belief" value="${esc(belief)}" placeholder="Ex : Je n'y arriverai jamais."></label>
    <label class="field"><span class="lbl">Le recadrage puissant (au présent)</span>
      <input type="text" id="b-reframe" value="${esc(reframe)}" placeholder="Ex : Je suis capable et j'apprends vite."></label>
    <div class="pill-note" style="margin-top:14px">Demande-toi : est-ce factuellement vrai à 100% ? Que dirais-je à un ami ? Qui serais-je sans cette croyance ?</div>
    <label class="field"><span class="lbl">Son intensité maintenant · <b id="b-iv">6</b>/10</span><input type="range" id="b-int" min="0" max="10" value="6"></label>
    <button class="btn btn-gold btn-block" id="to-eft" style="margin-top:16px">Commencer la séance</button>`);
  $('#b-int').addEventListener('input',e=>$('#b-iv').textContent=e.target.value);
  CONTENT.eftPoints.forEach(p=>{ new Image().src=EFT.src(p.key); });
  $('#to-eft').addEventListener('click', ()=>{
    const bl=$('#b-belief').value.trim(), rf=$('#b-reframe').value.trim();
    if(!bl){ toast('Décris d\'abord le blocage'); return; }
    eftFlow(bl, rf||'Je choisis de me libérer de cette pensée.', +$('#b-int').value);
  });
}

let eftInt;
function eftFlow(belief, reframe, before){
  const start=before; let idx=0, paused=false, s=0; const pts=CONTENT.eftPoints; const SECS=8;
  const setup = `Même si une part de moi pense « ${belief.replace(/\.$/,'')} », je m'accepte profondément et complètement.`;

  function renderPoint(){
    const p=pts[idx];
    const phrase = idx===0 ? setup : reframe;
    openSheet(`
      <div class="eyebrow center">Point ${idx+1} sur ${pts.length}</div>
      <div class="eft-body">
        ${eftFigure(p.key)}
        <div class="eft-point">${p.name}</div>
        <div class="muted center" style="font-size:12.5px;max-width:260px">${p.hint}</div>
      </div>
      <div class="card"><div class="eft-phrase">« ${esc(phrase)} »</div></div>
      <div class="eft-timerbar"><div class="eft-timerfill" id="ebar"></div></div>
      <div class="row spread" style="margin-top:8px">
        <span class="muted" style="font-size:12px">Suite dans <span id="etimer">${SECS}</span>s</span>
        <span class="muted" style="font-size:12px">Tapote en répétant à voix haute</span>
      </div>
      <div class="btn-row" style="margin-top:14px">
        <button class="btn btn-ghost" id="epause">Pause</button>
        <button class="btn btn-gold" id="enext">${idx<pts.length-1?'Point suivant ›':'Terminer'}</button>
      </div>
      <div class="center"><button class="pl-link" data-close>Arrêter la séance</button></div>`);
    $('[data-close]').addEventListener('click', ()=>{ clearInterval(eftInt); closeSheet(); });
    $('#enext').addEventListener('click', advance);
    $('#epause').addEventListener('click', ()=>{ paused=!paused; $('#epause').textContent = paused?'Reprendre':'Pause'; });
    startTimer();
  }
  function startTimer(){
    s=SECS; paint();
    clearInterval(eftInt);
    eftInt=setInterval(()=>{
      if(paused) return;
      s--; paint();
      if(s<=0){ advance(); }
    },1000);
  }
  function paint(){
    const t=$('#etimer'); if(t) t.textContent=Math.max(s,0);
    const bar=$('#ebar'); if(bar) bar.style.width = (100*(SECS-s)/SECS)+'%';
  }
  function advance(){
    clearInterval(eftInt); haptic();
    if (idx<pts.length-1){ idx++; renderPoint(); }
    else finish();
  }
  function finish(){
    clearInterval(eftInt);
    openSheet(`<div class="center" style="padding:14px 0">
      <h2 class="pl-h2">Respire</h2>
      <p class="soft">La pensée du début, à combien est-elle maintenant ?</p>
      <div class="after"><b id="a-v">${before}</b><span>/10</span></div>
      <input type="range" id="a-i" min="0" max="10" value="${before}" aria-label="Intensité après la séance">
      <button class="btn btn-gold btn-block" id="done" style="margin-top:22px">Terminer</button>
      <button class="pl-link" id="again">Refaire un tour</button></div>`);
    $('#a-i').addEventListener('input',e=>$('#a-v').textContent=e.target.value);
    $('#again').addEventListener('click',()=>{ before=+$('#a-i').value; idx=0; renderPoint(); });
    $('#done').addEventListener('click',()=>{ const after=+$('#a-i').value; S.blocks.push({ id:Date.now(), ts:Date.now(), belief, reframe, before:start, after }); save(); closeSheet(); toast(after<start?`De ${start} à ${after}. Bien joué.`:'Séance enregistrée'); render(); });
  }
  renderPoint();
}

/* -------------------------------------------------- AFFIRMATIONS */
function viewAffirmations(){
  // pool = favorites + all + custom
  const all = [];
  CONTENT.pillars.forEach(p => (CONTENT.affirmations[p.id]||[]).forEach(a=> all.push({t:a, p:p.id})));
  S.customAffirmations.forEach(a=> all.push({t:a, p:'self', custom:true}));
  const featured = rot(all.map(a=>a.t), daySeed + (new Date().getHours()));

  const isFav = t => S.favorites.includes(t);
  const listFor = pid => (pid==='fav' ? S.favorites.map(t=>({t})) : all.filter(a=>a.p===pid))
    .map(a=>`<div class="item"><div class="txt">${esc(a.t)}</div>
      <button class="fav-btn ${isFav(a.t)?'on':''}" data-fav="${esc(a.t)}">${isFav(a.t)?'★':'☆'}</button></div>`).join('')
    || `<p class="muted" style="font-size:14px;padding:8px 0">Aucune affirmation ici.</p>`;

  app.innerHTML = `
    ${header(streak())}
    <div class="section-title"><h2>Affirmations</h2></div>

    <div class="affirm-card fade-in" id="fcard"><div class="q">« ${esc(featured)} »</div></div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn btn-ghost" id="shuffle">↻ Autre</button>
      <button class="btn btn-gold" id="favf">${isFav(featured)?'★ Favori':'☆ Ajouter aux favoris'}</button>
    </div>

    <div class="section-title" style="margin-top:24px"><h2 style="font-size:19px">Créer la mienne</h2></div>
    <div class="row"><input type="text" id="custom" placeholder="Mon affirmation au présent…"><button class="btn btn-gold" id="addc">Ajouter</button></div>

    <div class="section-title" style="margin-top:24px"><h2 style="font-size:19px">Bibliothèque</h2></div>
    <div class="chips" id="tabs">
      <button class="chip on" data-tab="fav">★ Favoris</button>
      ${CONTENT.pillars.map(p=>`<button class="chip" data-tab="${p.id}">${p.icon} ${p.label.split(' ')[0]}</button>`).join('')}
    </div>
    <div class="card affirm-list" id="alist" style="margin-top:12px">${listFor('fav')}</div>
  `;

  let current = featured;
  const pool = all.map(a=>a.t);
  const setFeatured = t => { current=t; $('#fcard').innerHTML=`<div class="q">« ${esc(t)} »</div>`; $('#fcard').classList.remove('fade-in'); void $('#fcard').offsetWidth; $('#fcard').classList.add('fade-in'); $('#favf').textContent = isFav(t)?'★ Favori':'☆ Ajouter aux favoris'; };

  $('#shuffle').addEventListener('click', ()=> setFeatured(pool[Math.floor(Math.random()*pool.length)]));
  $('#favf').addEventListener('click', ()=>{ toggleFav(current); $('#favf').textContent=isFav(current)?'★ Favori':'☆ Ajouter aux favoris'; });
  $('#addc').addEventListener('click', ()=>{
    const v=$('#custom').value.trim(); if(!v) return;
    S.customAffirmations.push(v); S.favorites.push(v); save(); toast('Affirmation créée ★'); viewAffirmations();
  });
  bindFav();
  $$('#tabs .chip').forEach(c=> c.addEventListener('click', ()=>{
    $$('#tabs .chip').forEach(x=>x.classList.remove('on')); c.classList.add('on');
    $('#alist').innerHTML = listFor(c.dataset.tab); bindFav();
  }));

  function toggleFav(t){
    const i=S.favorites.indexOf(t);
    if(i>=0) S.favorites.splice(i,1); else S.favorites.push(t);
    save();
  }
  function bindFav(){ $$('[data-fav]').forEach(b=> b.addEventListener('click', ()=>{ toggleFav(b.dataset.fav); viewAffirmations(); })); }
}

/* -------------------------------------------------- PROGRESS */
function viewProgress(){
  const st=streak();
  const totalDays = Object.keys(S.days).filter(k=>doneCount(k)>0).length;
  const totalRituals = Object.keys(S.days).reduce((s,k)=>s+doneCount(k),0);
  const blocks = S.blocks.length;

  // last 5 weeks calendar — columns aligned Mon..Sun
  const cells=[];
  const now=new Date();
  const dow=(now.getDay()+6)%7;               // 0=Mon .. 6=Sun
  const sunday=new Date(now); sunday.setDate(now.getDate()+(6-dow)); // Sunday of current week
  const start=new Date(sunday); start.setDate(sunday.getDate()-34);  // 5 weeks back, a Monday
  for(let i=0;i<35;i++){ const d=new Date(start); d.setDate(start.getDate()+i); const k=dateKey(d);
    const future = d> now;
    const c=doneCount(k); let lvl= c>=5?'l3':c>=3?'l2':c>=1?'l1':'';
    cells.push(`<div class="cell ${future?'':lvl} ${k===TODAY?'today':''}" style="${future?'opacity:.35':''}" title="${k}: ${c} rituels"></div>`);
  }

  // frequency chart — 14 derniers jours
  const fq=CONTENT.frequency; const fdays=[]; let fsum=0,fn=0;
  for(let i=13;i>=0;i--){ const dd=new Date(); dd.setDate(dd.getDate()-i); const k=dateKey(dd);
    const v=S.days[k]?S.days[k].frequency:null;
    if(v!=null){ fsum+=v; fn++; }
    fdays.push({k,v,d:dd});
  }
  const favg = fn? Math.round(fsum/fn) : null;
  const freqChart = `
    <div class="card" style="margin-top:14px">
      <div class="card-hd"><b>Ma fréquence</b>${favg!=null?`<span class="gold" style="font-size:13px">${fq[favg].emoji} moy. ${fq[favg].label.split(' ')[0]}</span>`:'<span class="muted" style="font-size:12px">14 jours</span>'}</div>
      <div class="freq-chart">
        ${fdays.map(x=>`<div class="fbar" title="${x.k}"><div class="fill" style="height:${x.v!=null?((x.v+1)/8*100):3}%;background:${x.v!=null?fq[x.v].color:'var(--surface-2)'}"></div></div>`).join('')}
      </div>
    </div>`;

  app.innerHTML = `
    ${header(st)}
    <div class="section-title"><h2>Progrès</h2></div>

    <div class="stat-grid">
      <div class="stat"><div class="v">${st}</div><div class="l">Série</div></div>
      <div class="stat"><div class="v">${totalDays}</div><div class="l">Jours actifs</div></div>
      <div class="stat"><div class="v">${blocks}</div><div class="l">Blocages libérés</div></div>
    </div>
    <div class="stat-grid" style="margin-top:12px">
      <div class="stat" style="grid-column:span 3"><div class="v">${totalRituals}</div><div class="l">Rituels accomplis au total</div></div>
    </div>

    <div class="card" style="margin-top:18px">
      <div class="card-hd"><b>5 dernières semaines</b><span class="muted" style="font-size:12px">intensité = rituels/jour</span></div>
      <div class="cal-labels"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
      <div class="cal">${cells.join('')}</div>
    </div>

    ${freqChart}

    <div class="card" style="margin-top:14px">
      <div class="card-hd"><b>Constance</b></div>
      <p class="muted" style="font-size:13.5px">La neuroplasticité récompense la répétition. Vise la régularité plutôt que la perfection : 3 rituels par jour suffisent à faire compter ta journée.</p>
    </div>

    <div class="section-title" style="margin-top:26px"><h2 style="font-size:19px">Teachability Index</h2></div>
    ${teachabilityCard()}

    <div style="height:6px"></div>
  `;

  bindTeachability();
}

function bindData(){
  $('#export').addEventListener('click', ()=>{
    const blob=new Blob([JSON.stringify(S,null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download=`manifestation-sauvegarde-${TODAY}.json`; a.click();
    toast('Sauvegarde exportée');
  });
  $('#import').addEventListener('change', e=>{
    const f=e.target.files[0]; if(!f) return; const r=new FileReader();
    r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d||typeof d!=='object'||!('vision' in d)) throw 0; S=Object.assign(structuredClone(DEFAULT), d); save(); toast('Sauvegarde restaurée'); render(); }catch{ toast('Fichier invalide'); } };
    r.readAsText(f);
  });
  $('#reset').addEventListener('click', ()=>{
    openSheet(`<h2 style="font-size:22px">Tout réinitialiser ?</h2>
      <p class="muted" style="font-size:14px;margin:8px 0">Cette action efface définitivement ta vision, tes rituels et ton historique.</p>
      <div class="btn-row" style="margin-top:12px"><button class="btn btn-ghost" data-close>Annuler</button>
      <button class="btn btn-gold" id="confirm" style="background:var(--warn)">Effacer tout</button></div>`);
    $('[data-close]').addEventListener('click', closeSheet);
    $('#confirm').addEventListener('click', ()=>{ S=structuredClone(DEFAULT); save(); closeSheet(); toast('Réinitialisé'); location.hash='#/'; tuto(0); });
  });
}

/* -------------------------------------------------- TEACHABILITY INDEX (Trudeau) */
function teachabilityCard(){
  const t = S.teachability || { learn:50, change:50 };
  const score = Math.round((t.learn + t.change)/2);
  const T = CONTENT.teachability;
  const sliders = T.axes.map(a=>`
    <div class="ti-axis">
      <div class="row spread"><span class="ti-label">${a.label}</span><span class="ti-val gold" id="tiv-${a.key}">${t[a.key]}</span></div>
      <input type="range" min="0" max="100" step="5" value="${t[a.key]}" data-ti="${a.key}">
      <p class="ti-hint">${a.hint}</p>
    </div>`).join('');
  return `<div class="card">
    <p class="muted" style="font-size:13px;margin-bottom:6px">${T.intro}</p>
    <div class="ti-score"><span class="ti-score-v" id="ti-score">${score}</span><span class="ti-score-l">/100</span></div>
    ${sliders}
    <p class="pill-note" style="margin-top:12px">${T.note}</p>
    <button class="btn btn-gold btn-block" id="ti-save" style="margin-top:14px">Enregistrer mon index</button>
  </div>`;
}
function bindTeachability(){
  const upd=()=>{
    const learn=+($('[data-ti="learn"]').value), change=+($('[data-ti="change"]').value);
    $('#tiv-learn').textContent=learn; $('#tiv-change').textContent=change;
    $('#ti-score').textContent=Math.round((learn+change)/2);
  };
  $$('[data-ti]').forEach(r=> r.addEventListener('input', upd));
  const sv=$('#ti-save'); if(sv) sv.addEventListener('click', ()=>{
    S.teachability={ learn:+($('[data-ti="learn"]').value), change:+($('[data-ti="change"]').value), ts:Date.now() };
    save(); haptic(); toast('Teachability Index enregistré ✦');
  });
}

/* -------------------------------------------------- SYNC UI */
function syncSection(){
  if (!window.Sync) return `<div class="card"><p class="muted" style="font-size:14px">Synchro indisponible.</p></div>`;
  const st = window.Sync.status, u = window.Sync.user;
  const dot = `<span class="sync-dot ${st}" style="display:inline-flex"><span class="d"></span></span>`;

  if (!window.Sync.isConfigured()) {
    return `<div class="card"><b>Sur cet appareil</b>
      <p class="soft" style="font-size:14px;margin-top:8px">Ton chemin est enregistré ici, et nulle part ailleurs. Les comptes, pour le retrouver sur ton téléphone et ton ordinateur, arrivent bientôt. D'ici là, garde une sauvegarde.</p></div>`;
  }
  if (st === 'online' && u) {
    return `<div class="card">
      <div class="card-hd"><b>Synchronisé</b>${dot}</div>
      <p class="soft" style="font-size:14px">Connecté en tant que <b class="gold">${esc(u.email||'compte')}</b>. Tes rituels se synchronisent en temps réel sur tous tes appareils.</p>
      <div class="btn-row" style="margin-top:14px">
        <button class="btn btn-ghost" id="sy-signout">Se déconnecter</button>
      </div>
    </div>`;
  }
  // configured but signed-out / connecting / error → login form
  return `<div class="card">
    <div class="card-hd"><b>Se connecter pour synchroniser</b>${dot}</div>
    ${st==='error'?`<div class="pill-note" style="margin-bottom:10px;border-color:var(--warn)">${esc(window.Sync.statusMsg||'Erreur')}</div>`:''}
    <p class="muted" style="font-size:13px;margin-bottom:4px">Le même compte sur ton Mac et ton iPhone = mêmes données, en direct.</p>
    <label class="field"><span class="lbl">Email</span><input type="text" id="sy-email" placeholder="toi@exemple.com"></label>
    <label class="field"><span class="lbl">Mot de passe</span><input type="password" id="sy-pw" placeholder="••••••••" autocomplete="off"></label>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn btn-ghost" id="sy-create">Créer un compte</button>
      <button class="btn btn-gold" id="sy-signin">Se connecter</button>
    </div>
  </div>`;
}

function bindSync(){
  if (!window.Sync) return;
  const on = (id, ev, fn) => { const el=$('#'+id); if(el) el.addEventListener(ev, fn); };

  on('sy-signout','click', async ()=>{ try{ await window.Sync.signOut(); toast('Déconnecté'); }catch(e){ toast('Erreur'); } });

  const doAuth = async (create) => {
    const email=$('#sy-email').value.trim(), pw=$('#sy-pw').value;
    if(!email||!pw){ toast('Email + mot de passe requis'); return; }
    try { await window.Sync.signIn(email, pw, create); toast(create?'Compte créé ✦':'Connecté ✦'); }
    catch(e){ toast(traduireErreur(e)); }
  };
  on('sy-signin','click', ()=>doAuth(false));
  on('sy-create','click', ()=>doAuth(true));
}

function traduireErreur(e){
  const c = (e && e.code) || '';
  if (c.includes('invalid-credential')||c.includes('wrong-password')) return 'Identifiants incorrects';
  if (c.includes('email-already-in-use')) return 'Compte déjà existant — connecte-toi';
  if (c.includes('weak-password')) return 'Mot de passe trop court (min. 6)';
  if (c.includes('invalid-email')) return 'Email invalide';
  if (c.includes('network')) return 'Pas de réseau';
  return (e && e.message) ? e.message.replace('Firebase:','').trim() : 'Erreur';
}

/* -------------------------------------------------- AUTH GATE (comptes partagés) */
let gateMode = 'signin';   // 'signin' | 'signup'
const LOGO = big => `<img src="img/occult${big?'':'-s'}.webp" alt="" width="${big?640:140}" height="${big?590:129}">`;
function gateShell(inner){
  return `<div class="gate-card fade-in">
    <div class="gate-mark">${LOGO(1)}</div>
    <h1 class="gate-title">Manifestation</h1>
    <div class="gate-sub">Crée ta réalité. Chaque compte est privé.</div>
    ${inner}
  </div>`;
}
function paintGate(){
  const configured = window.Sync && window.Sync.isConfigured();
  const st = window.Sync ? window.Sync.status : 'off';
  const show = configured && st !== 'online';
  let gate = $('#gate'), nav = $('#nav');
  if (!show) { if (gate) gate.remove(); if (nav) nav.hidden = false; return; }
  if (nav) nav.hidden = true;
  if (!gate) { gate = document.createElement('div'); gate.id = 'gate'; gate.className = 'night'; document.body.appendChild(gate); }

  if (st === 'connecting') { gate.innerHTML = gateShell(`<div class="gate-load">Connexion…</div>`); return; }

  const isUp = gateMode === 'signup';
  gate.innerHTML = gateShell(`
    <div class="gate-tabs">
      <button class="gate-tab ${!isUp?'on':''}" data-m="signin">Connexion</button>
      <button class="gate-tab ${isUp?'on':''}" data-m="signup">Créer un compte</button>
    </div>
    ${st==='error' ? `<div class="gate-err">${esc(window.Sync.statusMsg||'Erreur')}</div>`:''}
    <label class="field"><span class="lbl">Email</span><input type="email" id="g-email" placeholder="toi@exemple.com" autocomplete="email"></label>
    <label class="field"><span class="lbl">Mot de passe</span><input type="password" id="g-pw" placeholder="••••••••" autocomplete="${isUp?'new-password':'current-password'}"></label>
    <button class="btn btn-gold btn-block" id="g-go" style="margin-top:18px">${isUp?'Créer mon compte ✦':'Entrer'}</button>
    <div class="gate-note">${isUp?'Ton espace est privé. Personne d\'autre n\'y a accès.':'Ravi de te revoir.'}</div>
  `);
  bindGate();
}
function bindGate(){
  $$('#gate .gate-tab').forEach(t => t.addEventListener('click', () => { gateMode = t.dataset.m; paintGate(); }));
  const go = $('#g-go'); if (!go) return;
  const submit = async () => {
    const email = $('#g-email').value.trim(), pw = $('#g-pw').value;
    if (!email || !pw) { toast('Email + mot de passe requis'); return; }
    if (gateMode==='signup' && pw.length < 6) { toast('Mot de passe : 6 caractères min.'); return; }
    go.disabled = true; go.textContent = '…';
    try { await window.Sync.signIn(email, pw, gateMode==='signup'); }
    catch(e){ go.disabled=false; go.textContent = gateMode==='signup'?'Créer mon compte ✦':'Entrer'; toast(traduireErreur(e)); }
  };
  go.addEventListener('click', submit);
  $('#g-pw').addEventListener('keydown', e => { if (e.key==='Enter') submit(); });
}

/* ===================================================================== */
/* ROUTER                                                                 */
/* ===================================================================== */
function render(){
  const hash = location.hash.replace(/^#/,'') || '/';
  const [ , seg1, seg2 ] = hash.split('/'); // e.g. /ritual/viz
  window.scrollTo(0,0);
  closeSheet(); clearInterval(vizTimer); clearInterval(vizBreathI);

  if (hash.startsWith('/ritual/')) viewRitual(seg2);
  else switch('/'+ (seg1||'')) {
    case '/':             viewHome(); break;
    case '/intention':    viewIntention(); break;
    case '/chemin':       viewChemin(); break;
    case '/banque':       viewBank(); break;
    case '/plus':         viewPlus(); break;
    case '/compte':       viewCompte(); break;
    case '/desires':      viewDesires(); break;
    case '/vision':       viewVision(); break;
    case '/blocks':       viewBlocks(); break;
    case '/affirmations': viewAffirmations(); break;
    case '/progress':     viewProgress(); break;
    default:              viewHome();
  }
  const tab = '/'+(seg1||''), night = ['/','/banque'].includes(tab);
  document.body.classList.toggle('on-night', night);
  $('meta[name=theme-color]').content = night ? '#1d1914' : '#faf7f2';
  $$('#nav a').forEach(a=>{ const on=a.dataset.tab===tab; a.classList.toggle('active',on); on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'); });
}

window.addEventListener('hashchange', () => { closePlayer(); const im=$('#immersion'); if(im){ im.remove(); $('#nav').hidden=false; } render(); });
document.addEventListener('click', e => { if (e.target.closest('[data-menu]')) menuSheet(); else if (e.target.closest('#sheet a')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key!=='Escape') return; if ($('#immersion')) $('.imm-close').click(); else if ($('#sheet-backdrop').classList.contains('open')) closeSheet(); else if (player) $('.pl-x',player.el).click(); });
// l'app reste souvent ouverte la nuit : on repart sur le bon jour
document.addEventListener('visibilitychange', () => { if (!document.hidden && dateKey()!==TODAY && !player) location.reload(); });
render();

/* ---------------------------------------------------------- SYNC bootstrap */
if (window.Sync) {
  let wasOnline = false;
  window.Sync.onStatus((st) => {
    paintSync(); paintGate();
    if (st === 'online' && !wasOnline) { wasOnline = true; render(); setTimeout(()=>{ if(!S.onboarded && !player) tuto(0); },1500); }
    else if (st !== 'online') wasOnline = false;
    if (['signed-out','error'].includes(st) && (location.hash.replace(/^#/,'')||'/')==='/compte') render();
  });
  window.Sync.onRemote((remote, ts) => {
    // adopte l'état distant s'il est plus récent que le local
    if (!remote || (ts||0) <= (S.updatedAt||0)) return;
    S = Object.assign(structuredClone(DEFAULT), remote);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
    render(); toast('Synchronisé ✦');
  });
  if (window.Sync.isConfigured()) window.Sync.init();
  paintGate();
}

// première ouverture : présentation (sauf si l'écran de connexion est affiché)
if (!S.onboarded && !$('#gate')) tuto(0);

})();
