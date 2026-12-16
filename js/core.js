/* Base Immo · noyau : utilitaires, état partagé, notifications, routeur */
(function(){
const BI = window.BI = {};
const D = window.BASE_DATA;
BI.D = D;

BI.$ = (s, r=document) => r.querySelector(s);
BI.$$ = (s, r=document) => [...r.querySelectorAll(s)];
BI.fmt = n => Math.round(n).toLocaleString('fr-FR');
BI.eur = n => BI.fmt(n) + ' €';
BI.keur = n => n >= 1e6 ? (n/1e6).toLocaleString('fr-FR',{maximumFractionDigits:2}) + ' M€' : n >= 1e4 ? BI.fmt(n/1000) + ' k€' : BI.eur(n);
BI.esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
BI.median = a => { if(!a.length) return 0; const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; };
BI.dist = (x1,y1,x2,y2) => { const k=Math.PI/180, dx=(x2-x1)*k*Math.cos((y1+y2)/2*k), dy=(y2-y1)*k; return Math.sqrt(dx*dx+dy*dy)*6371000; };
BI.hash = s => { let h=2166136261; for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);} return h>>>0; };
BI.idFor = (cp, key) => 'BI-' + cp + '-' + (BI.hash(key).toString(36).toUpperCase().padStart(6,'0').slice(-6));
BI.date = d => new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
BI.DPEC = {A:'#009c6d',B:'#52b153',C:'#a5cc74',D:'#f4e70f',E:'#f0b40f',F:'#eb8235',G:'#d7221f'};
BI.PLANS = {
  part:{k:'part', nom:'Particulier', ic:'🏠', prix:20, desc:'Acheteurs, locataires, vendeurs', color:'#b8873a',
    opts:[['rapport','Rapport complet','Travaux, historique des prix et charges du bien'],['comp','Comparateur de 3 biens','Les fiches côte à côte'],['alerte','Alerte sur un bien','Prévenu si le prix change']]},
  agence:{k:'agence', nom:'Agence', ic:'🏢', prix:100, desc:'Par agence, sans engagement', color:'#8a1c2b',
    opts:[['perso','Fiche personnalisée','Aux couleurs de l’agence'],['etude','Étude de prix du quartier','Ventes passées autour du bien'],['express','Vérification express','Fiche certifiée en 48 h']]},
  bailleur:{k:'bailleur', nom:'Bailleur pro', ic:'🔑', prix:170, desc:'Logements illimités', color:'#3d5a8a',
    opts:[['dpe','Point DPE et travaux','Rester louable (G interdit, F en 2028)'],['dossier','Dossier locataire','Diagnostics prêts pour un bail'],['lois','Point sur les lois','DPE, encadrement des loyers']]}
};
BI.colorScale = v => {
  const st=[[7500,[241,223,184]],[8800,[227,180,110]],[10000,[212,130,63]],[11500,[192,71,58]],[13000,[156,31,54]],[14500,[109,18,64]]];
  if(v<=st[0][0]) return st[0][1]; if(v>=st[st.length-1][0]) return st[st.length-1][1];
  for(let i=1;i<st.length;i++) if(v<=st[i][0]){ const [a,ca]=st[i-1],[b,cb]=st[i],t=(v-a)/(b-a); return ca.map((c,j)=>Math.round(c+(cb[j]-c)*t)); }
};
BI.rgb = a => `rgb(${a.join(',')})`;
BI.dark = () => document.documentElement.dataset.theme === 'dark';
BI.setTheme = t => { document.documentElement.dataset.theme = t; try{ localStorage.setItem('bi-theme', t); }catch(e){} BI.emit('theme', t); };

/* ---- état utilisateur (localStorage, partagé entre onglets) ---- */
const LS = {get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}}, set:(k,v)=>localStorage.setItem(k,JSON.stringify(v))};
BI.LS = LS;
BI.user = () => LS.get('bi-user', null);
BI.setUser = u => { LS.set('bi-user', u); BI.emit('user', u); };
BI.follows = () => LS.get('bi-follows', []);
BI.follow = f => { const l=BI.follows().filter(x=>x.id!==f.id); l.unshift(f); LS.set('bi-follows', l.slice(0,12)); BI.emit('follows'); };

/* ---- bus d'évènements + canal entre onglets ---- */
const subs = {};
BI.on = (e, f) => (subs[e] = subs[e] || []).push(f);
BI.emit = (e, d) => (subs[e] || []).forEach(f => f(d));
BI.chan = ('BroadcastChannel' in window) ? new BroadcastChannel('base-immo') : null;
if(BI.chan) BI.chan.onmessage = ev => BI.emit('remote:' + ev.data.type, ev.data.payload);
BI.broadcast = (type, payload) => { BI.chan && BI.chan.postMessage({type, payload}); BI.emit('remote:' + type, payload); };
window.addEventListener('storage', e => { if(e.key==='bi-user') BI.emit('user', BI.user()); if(e.key==='bi-follows') BI.emit('follows'); if(e.key==='bi-clock') BI.emit('clock'); });

/* ---- toasts ---- */
BI.toast = (o) => {
  const box = BI.$('#toasts'); if(!box) return;
  const el = document.createElement('div');
  el.className = 'toast t-' + (o.kind || 'info');
  el.innerHTML = `<div class="ic">${o.ic||'🔔'}</div><div>${o.html}${o.sub?`<small>${o.sub}</small>`:''}</div>`;
  box.appendChild(el);
  while(box.children.length > 3) box.firstChild.remove();
  setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>el.remove(), 400); }, 5500);
};

/* ---- centre de notifications (par rôle) ---- */
const notifs = {visiteur:[], abonne:[], admin:[]};
let unread = 0;
BI.role = () => ({admin:'admin', compte:'abonne'})[document.body.dataset.view] || (BI.user() ? 'abonne' : 'visiteur');
BI.notify = (role, n) => {
  notifs[role].unshift({...n, t: Date.now(), unread:true});
  notifs[role] = notifs[role].slice(0, 40);
  if(role === BI.role()){
    unread++; renderBell(); BI.toast(n);
    const b = BI.$('#bell'); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring');
  }
};
function renderBell(){
  const s = BI.$('#bell-n'); s.textContent = unread > 9 ? '9+' : unread; s.classList.toggle('on', unread > 0);
  const role = BI.role();
  BI.$('#np-title').textContent = {visiteur:'Activité en direct', abonne:'Mes alertes', admin:'Alertes admin'}[role];
  const l = notifs[role];
  BI.$('#np-list').innerHTML = l.length ? l.map(n => `<li class="${n.unread?'unread':''}"><div class="ic">${n.ic||'🔔'}</div><div>${n.html}<small>${n.sub||''}</small></div></li>`).join('') : '<li class="empty">Rien pour l’instant… ça arrive.</li>';
}
BI.renderBell = renderBell;
BI.resetUnread = () => { unread = 0; Object.values(notifs).flat().forEach(n=>n.unread=false); renderBell(); };

/* ---- routeur ---- */
const views = {'':'site', 'qui-sommes-nous':'about', 'abonnement':'checkout', 'compte':'compte', 'admin':'admin'};
BI.route = () => {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0];
  let anchor = null;
  if(!(h in views)){ // ancre interne de la page visiteur (#classement, #pro...)
    const el = document.getElementById(h);
    if(!el || !el.closest('#v-site')) return;
    anchor = el;
  }
  const v = anchor ? 'site' : views[h];
  const prev = document.body.dataset.view;
  document.body.dataset.view = v;
  BI.$$('.main-nav a').forEach(a => a.classList.toggle('on', a.dataset.v === (anchor && h === 'pro' ? 'pro' : v)));
  unread = 0; renderBell();
  if(anchor) setTimeout(() => anchor.scrollIntoView({behavior:'smooth'}), prev !== v ? 80 : 0);
  else if(prev !== v) window.scrollTo(0, 0);
  BI.emit('view', v);
};
})();
