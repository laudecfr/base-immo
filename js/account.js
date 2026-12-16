/* Base Immo · espace abonné */
(function(){
const BI = window.BI, $ = BI.$, $$ = BI.$$;
const DEFAULT_FOLLOWS = [
  {id:BI.idFor('75011','14 rue amelot'), label:'14 Rue Amelot', cp:'75011', ar:11, est:412000, surf:38, dpe:'E', base:true},
  {id:BI.idFor('75018','20 rue lepic'), label:'20 Rue Lepic', cp:'75018', ar:18, est:356000, surf:41, dpe:'D', base:true},
  {id:BI.idFor('75004','10 rue de rivoli'), label:'10 Rue de Rivoli', cp:'75004', ar:4, est:735000, surf:58, dpe:'F', base:true},
];
let alerts = [];

const follows = () => { const f = BI.follows(); return f.length ? f.concat(DEFAULT_FOLLOWS.filter(d => !f.some(x => x.id === d.id))).slice(0,6) : DEFAULT_FOLLOWS; };

/* variation de prix pilotée par le scénario : même valeur dans tous les onglets */
function drift(id, t){
  let pct = 0;
  for(const e of BI.sc.EV){ if(e.t > t) break; if(e.type === 'ualert' && e.kind === 'price') pct += e.v * ((BI.hash(id) % 3) === 0 ? 1 : .5); }
  return pct;
}

function render(){
  const u = BI.user(), box = $('#acc');
  if(!u){
    box.innerHTML = `<div class="card empty-st"><div style="font-size:46px">🔐</div><h2>Votre espace Base Immo</h2><p>Suivez vos biens, recevez les alertes de prix et de DPE, téléchargez vos rapports.</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn" href="#/abonnement">S’abonner dès 20 €/mois</a><button class="btn alt" id="demo-login">Entrer en tant que Camille (démo)</button></div></div>`;
    $('#demo-login').onclick = () => BI.setUser({prenom:'Camille', nom:'Berger', email:'camille.berger@demo.baseimmo.fr', ar:11, plan:'part', annual:false, opts:['rapport'], since:Date.now() - 864e5 * 12, cid:'CLI-DEMO11'});
    return;
  }
  const p = BI.PLANS[u.plan], t = BI.sc.now(), F = follows();
  box.innerHTML = `
    <div class="acc-head"><div class="av">${(u.prenom[0] || '') + (u.nom[0] || '')}</div><div><span class="eyebrow">Mon espace · ${u.cid}</span><h2>Bonjour ${BI.esc(u.prenom)}</h2><div class="muted">${u.org ? BI.esc(u.org) + ' · ' : ''}${BI.esc(u.email)}</div></div>
      <span class="pl">${p.ic} ${p.nom} · ${p.prix} €/mois · actif</span></div>
    <div class="usage">
      <div class="cell"><small>Biens suivis</small><b>${F.length}</b></div>
      <div class="cell"><small>Fiches consultées ce mois</small><b id="u-views">${18 + Math.floor(t / 140)}</b></div>
      <div class="cell"><small>Options actives</small><b>${u.opts.length ? u.opts.map(k => p.opts.find(o => o[0] === k)[1]).join(', ') : 'Aucune'}</b></div>
    </div>
    <div class="acc-grid">
      <div class="card"><div class="card-h"><b>Mes biens suivis</b><a class="muted" href="#/">+ ajouter depuis la carte</a></div>
        <div class="props">${F.map(f => { const d = drift(f.id, t), v = f.est * (1 + d / 100);
          return `<div class="prop" data-id="${f.id}"><div class="pid">${f.id}</div><h4>${BI.esc(f.label)}</h4><div class="muted" style="font-size:12.5px">${BI.sc.ord(f.ar)} arr. · ${f.surf} m² ${f.dpe ? `· <span class="dpe-pill" style="background:${BI.DPEC[f.dpe]}">${f.dpe}</span>` : ''}</div>
          <div class="pm"><b>${BI.keur(v)}</b>${d ? `<span class="chg ${d < 0 ? 'dn' : 'up'}">${d > 0 ? '+' : ''}${d.toFixed(1).replace('.', ',')} %</span>` : '<span class="muted" style="font-size:12px">stable</span>'}</div>
          <span class="badge-v" style="margin-top:10px;font-size:11.5px">${t > 650 || !f.base ? '✓ bien vérifié' : '◐ vérification en cours'}</span></div>`; }).join('')}</div>
      </div>
      <div class="card"><div class="card-h"><b>Mes alertes</b><span class="pulse"></span></div><ul class="alist" id="alist">${alertsHtml()}</ul></div>
    </div>`;
  $$('.prop', box).forEach(el => el.onclick = () => { location.hash = '#/'; });
}
function alertsHtml(){
  const t = BI.sc.now();
  const past = BI.sc.EV.filter(e => e.type === 'ualert' && e.t <= t).slice(-6).reverse();
  if(!past.length) return '<li class="muted">Vos premières alertes arrivent dans quelques instants…</li>';
  return past.map(e => `<li><div class="ic">${e.ic}</div><div><b>${e.title}</b> · ${e.txt}<small>il y a ${ago(t - e.t)}</small></div></li>`).join('');
}
const ago = s => s < 60 ? Math.max(1, Math.round(s)) + ' s' : Math.round(s / 60) + ' min';

BI.on('view', v => v === 'compte' && render());
BI.on('user', () => document.body.dataset.view === 'compte' && render());
BI.on('follows', () => document.body.dataset.view === 'compte' && render());
BI.on('ev', ({e}) => {
  if(e.type === 'ualert' && document.body.dataset.view === 'compte'){ render(); const el = $('#alist li'); el && el.classList.add('flash'); $$('.prop').forEach(p => p.classList.add('flash')); }
});
let lastMin = -1;
BI.on('tick', t => { if(document.body.dataset.view !== 'compte') return; const m = Math.floor(t / 30); if(m !== lastMin){ lastMin = m; const a = $('#alist'); if(a) a.innerHTML = alertsHtml(); } });
BI.on('loop', () => document.body.dataset.view === 'compte' && render());
})();
