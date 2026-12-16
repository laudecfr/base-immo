/* Base Immo · tunnel d'abonnement simulé (aucun paiement réel) */
(function(){
const BI = window.BI, $ = BI.$, $$ = BI.$$;
const st = {step:1, plan:'part', annual:false, opts:new Set(), acc:{prenom:'', nom:'', email:'', org:'', ar:'11'}};

function params(){ const q = location.hash.split('?')[1] || ''; return Object.fromEntries(new URLSearchParams(q)); }
const plan = () => BI.PLANS[st.plan];
const subPrice = () => st.annual ? plan().prix * 10 : plan().prix;
const total = () => subPrice() + st.opts.size * 9;

function steps(){ $$('#co-steps div').forEach(d => { const s = +d.dataset.s; d.classList.toggle('on', s === st.step); d.classList.toggle('done', s < st.step); }); }

function summary(){
  const p = plan();
  $('#co-sum').innerHTML = `<h3>Récapitulatif</h3>
    <div class="sum-l"><span>${p.ic} Offre ${p.nom}</span><b>${BI.eur(subPrice())}</b></div>
    <div class="sum-l"><span>Facturation</span><b>${st.annual ? 'Annuelle (2 mois offerts)' : 'Mensuelle'}</b></div>
    ${[...st.opts].map(k => `<div class="sum-l"><span>+ ${p.opts.find(o => o[0] === k)[1]}</span><b>9 €</b></div>`).join('')}
    <div class="sum-t"><span>À payer aujourd’hui</span><b>${BI.eur(total())}</b></div>
    <div class="muted" style="font-size:12.5px;margin-top:4px">puis ${BI.eur(subPrice())} ${st.annual ? 'par an' : 'par mois'}, TTC</div>
    <div class="trust">
      <div><svg viewBox="0 0 24 24"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/></svg>Données hébergées en France, conformes RGPD</div>
      <div><svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>Sans engagement, résiliable en 1 clic</div>
      <div><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Accès immédiat à toutes les fiches</div>
    </div>`;
}

function render(){
  steps(); summary();
  const m = $('#co-main'); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = '';
  if(st.step === 1) s1(m); else if(st.step === 2) s2(m); else if(st.step === 3) s3(m); else s4(m);
}
function s1(m){
  const p = plan();
  m.innerHTML = `<h2>Choisissez votre offre</h2><p>Une fiche vérifiée pour chaque logement parisien, adaptée à votre profil.</p>
    <div class="plans">${Object.values(BI.PLANS).map(x => `<button class="plan ${x.k === st.plan ? 'on' : ''}" data-p="${x.k}"><div class="pi">${x.ic}</div><b>${x.nom}</b><div class="pp">${x.prix} €<small>/mois</small></div><span>${x.desc}</span></button>`).join('')}</div>
    <div class="bill"><button class="sw ${st.annual ? 'on' : ''}" id="sw"></button> Paiement annuel <span class="save">2 mois offerts</span></div>
    <div class="opts">${p.opts.map(o => `<div class="opt ${st.opts.has(o[0]) ? 'on' : ''}" data-o="${o[0]}"><span class="ck"></span><div>${o[1]}<small>${o[2]}</small></div><em>+9 €</em></div>`).join('')}</div>
    <div class="co-nav"><a class="btn alt" href="#/">← Retour à la carte</a><button class="btn" id="n1">Continuer →</button></div>`;
  $$('.plan', m).forEach(b => b.onclick = () => { if(st.plan !== b.dataset.p){ st.plan = b.dataset.p; st.opts.clear(); } render(); });
  $('#sw', m).onclick = () => { st.annual = !st.annual; render(); };
  $$('.opt', m).forEach(o => o.onclick = () => { const k = o.dataset.o; st.opts.has(k) ? st.opts.delete(k) : st.opts.add(k); render(); });
  $('#n1', m).onclick = () => { st.step = 2; render(); };
}
function s2(m){
  const a = st.acc, pro = st.plan !== 'part';
  m.innerHTML = `<h2>Créez votre compte</h2><p>Quelques informations pour personnaliser vos fiches et vos alertes.</p>
    <button class="demo-fill" id="fill">⚡ Remplir avec le profil de démo</button>
    <div class="f2"><div class="fld"><label>Prénom</label><input id="a-prenom" value="${BI.esc(a.prenom)}"></div><div class="fld"><label>Nom</label><input id="a-nom" value="${BI.esc(a.nom)}"></div></div>
    ${pro ? `<div class="fld"><label>${st.plan === 'agence' ? 'Nom de l’agence' : 'Société ou SCI'}</label><input id="a-org" value="${BI.esc(a.org)}"></div>` : ''}
    <div class="fld"><label>E-mail</label><input id="a-email" type="email" value="${BI.esc(a.email)}" placeholder="vous@exemple.fr"></div>
    <div class="fld"><label>Arrondissement qui vous intéresse</label><input id="a-ar" value="${BI.esc(a.ar)}" inputmode="numeric"></div>
    <div class="co-nav"><button class="btn alt" id="b2">← Offre</button><button class="btn" id="n2">Continuer vers le paiement →</button></div>`;
  const read = () => { ['prenom','nom','email','org','ar'].forEach(k => { const el = $('#a-' + k, m); if(el) a[k] = el.value.trim(); }); };
  $('#fill', m).onclick = () => {
    const demo = {part:['Camille','Berger','','11'], agence:['Julien','Moreau','Agence Moreau Immobilier','17'], bailleur:['Philippe','Durand','SCI Durand Patrimoine','15']}[st.plan];
    Object.assign(a, {prenom:demo[0], nom:demo[1], org:demo[2], ar:demo[3], email:(demo[0] + '.' + demo[1]).toLowerCase() + '@demo.baseimmo.fr'}); render();
  };
  $('#b2', m).onclick = () => { read(); st.step = 1; render(); };
  $('#n2', m).onclick = () => { read(); if(!a.prenom || !/.+@.+\..+/.test(a.email)){ BI.toast({ic:'✍️', html:'Prénom et e-mail requis', sub:'ou utilisez le profil de démo', kind:'warn'}); return; } st.step = 3; render(); };
}
function s3(m){
  const a = st.acc;
  m.innerHTML = `<h2>Paiement</h2><p>Dernière étape avant d’accéder à toutes les fiches vérifiées.</p>
    <div class="ccard"><div style="display:flex;justify-content:space-between;align-items:center"><span class="chip"></span><b style="font:700 16px var(--f1)">Base<span style="opacity:.7">Immo</span></b></div><div class="num">DÉMO •••• •••• 2026</div><div class="bot"><span>${BI.esc((a.prenom + ' ' + a.nom).trim() || 'Titulaire')}</span><span>12/29</span></div></div>
    <div class="demo-pay">🧪 <b>Mode démonstration.</b> Aucun moyen de paiement n’est demandé ni enregistré : le paiement est entièrement simulé pour la présentation.</div>
    <ul class="pay-steps" id="ps" style="display:none">
      <li><i></i>Connexion au prestataire de paiement</li><li><i></i>Authentification 3-D Secure</li><li><i></i>Création de votre fiche abonné</li><li><i></i>Activation des options et des alertes</li>
    </ul>
    <div class="co-nav"><button class="btn alt" id="b3">← Compte</button><button class="btn" id="pay">🔒 Payer ${BI.eur(total())} (simulation)</button></div>`;
  $('#b3', m).onclick = () => { st.step = 2; render(); };
  $('#pay', m).onclick = async () => {
    $('#pay', m).disabled = true; $('#b3', m).disabled = true; $('#ps', m).style.display = 'block';
    const lis = $$('#ps li', m);
    for(const li of lis){ li.className = 'run'; await new Promise(r => setTimeout(r, 750 + Math.random() * 500)); li.className = 'ok'; }
    complete(); st.step = 4; render(); confetti();
  };
}
function complete(){
  const a = st.acc, p = plan();
  const user = {prenom:a.prenom, nom:a.nom, email:a.email, org:a.org, ar:+a.ar || 11, plan:st.plan, annual:st.annual, opts:[...st.opts], since:Date.now(),
    cid: 'CLI-' + (BI.hash(a.email + Date.now()).toString(36).toUpperCase().slice(0,7))};
  BI.setUser(user);
  const sale = {type:'sale', seg:st.plan, annual:st.annual, ar:user.ar, who:(st.plan === 'part' ? a.prenom + ' ' + (a.nom[0] || '') + '.' : a.org || a.prenom), amount:total(), nOpts:st.opts.size, mrr:p.prix, at:Date.now()};
  const ex = BI.LS.get('bi-extra', []); ex.push(sale); BI.LS.set('bi-extra', ex);
  BI.broadcast('purchase', sale);
}
function s4(m){
  const u = BI.user(), p = plan();
  m.innerHTML = `<div class="success"><div class="big"><svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg></div>
    <h2>Bienvenue ${BI.esc(u.prenom)} !</h2><p class="muted">Votre abonnement ${p.nom} est actif (simulation, aucun débit).</p>
    <div class="idc">N° client ${u.cid}</div>
    <p class="muted" style="max-width:420px;margin:0 auto 22px">Ouvrez la console admin dans un autre onglet : votre vente vient d’y apparaître en direct.</p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn" href="#/compte">Accéder à mon espace →</a><a class="btn alt" href="#/admin">Voir la console admin</a></div></div>`;
}
function confetti(){
  const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const x = c.getContext('2d'), cols = ['#8a1c2b','#152238','#b8873a','#e6c48f','#f6f2ea'];
  const P = [...Array(160)].map(() => ({x:innerWidth / 2, y:innerHeight / 2.4, vx:(Math.random() - .5) * 16, vy:-Math.random() * 15 - 4, r:Math.random() * 6 + 3, c:cols[Math.random() * 5 | 0], a:Math.random() * 6}));
  let f = 0; const loop = () => { x.clearRect(0,0,c.width,c.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .4; p.vx *= .99; p.a += .2; x.save(); x.translate(p.x,p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r/2,-p.r/2,p.r,p.r*.6); x.restore(); }); if(++f < 150) requestAnimationFrame(loop); else c.remove(); };
  loop();
}
BI.confetti = confetti;

BI.on('view', v => {
  if(v !== 'checkout') return;
  const pr = params();
  if(pr.plan && BI.PLANS[pr.plan]){ if(st.plan !== pr.plan) st.opts.clear(); st.plan = pr.plan; }
  if(pr.opt && plan().opts.some(o => o[0] === pr.opt)) st.opts.add(pr.opt);
  if(st.step === 4) st.step = 1;
  render();
});
})();
