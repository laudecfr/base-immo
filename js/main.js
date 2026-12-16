/* Base Immo · démarrage et diffusion des évènements du scénario aux trois publics */
(function(){
const BI = window.BI, $ = BI.$;
const SEGN = {part:'Particulier', agence:'Agence', bailleur:'Bailleur pro'};
const PLANN = {part:'l’abonnement Particulier', agence:'l’offre Pro Agence', bailleur:'l’offre Bailleur pro'};
let saleN = 0;

function dispatch({e, loud}){
  const ord = BI.sc.ord;
  switch(e.type){
    case 'sale':
      BI.notify('admin', {ic:'💳', kind:'sale', html:`<b>+${BI.eur(e.amount)}</b> · ${BI.esc(e.who)}`, sub:`${SEGN[e.seg]}${e.annual ? ' annuel' : ''} · Paris ${ord(e.ar)}`, loud});
      if(e.seg !== 'bailleur' && (saleN++ % 2 === 0)) BI.notify('visiteur', {ic:'🔥', kind:'sale', html:`<b>${BI.esc(e.who)}</b> vient de souscrire ${PLANN[e.seg]}`, sub:`Paris ${ord(e.ar)} · à l’instant`, loud});
      break;
    case 'bulk':
      BI.notify('admin', {ic:'🚀', kind:'sale', html:`<b>Gros contrat !</b> ${BI.esc(e.who)}`, sub:`+${BI.eur(e.mrr)} de MRR d’un coup`, loud});
      BI.notify('visiteur', {ic:'🏢', kind:'sale', html:`<b>5 agences du 9e</b> rejoignent Base Immo`, sub:'Réseau Clé de Voûte', loud});
      break;
    case 'option': BI.notify('admin', {ic:'➕', kind:'sale', html:`<b>+9 €</b> · ${e.opt}`, sub:`${BI.esc(e.who)} · ${SEGN[e.seg]}`, loud}); break;
    case 'churn': BI.notify('admin', {ic:'↩️', kind:'warn', html:`Résiliation · ${BI.esc(e.who)}`, sub:`${SEGN[e.seg]} · ${BI.eur(e.mrr)} de MRR`, loud}); break;
    case 'fail': BI.notify('admin', {ic:'⚠️', kind:'warn', html:e.msg, sub:BI.esc(e.who), loud}); break;
    case 'aalert': BI.notify('admin', {ic:e.ic, kind:'news', html:e.txt, sub:'Alerte système', loud}); break;
    case 'ualert': BI.notify('abonne', {ic:e.ic, kind:'info', html:`<b>${e.title}</b>`, sub:e.txt, loud}); break;
    case 'crowd': BI.notify('visiteur', {ic:'👀', kind:'info', html:`<b>${e.n} personnes</b> consultent le ${ord(e.ar)} en ce moment`, sub:'Carte 3D Base Immo', loud}); break;
    case 'news':
      BI.notify('abonne', {ic:'📰', kind:'news', html:`<b>${e.cat}</b> · ${e.txt}`, sub:'Actualité Base Immo', loud});
      BI.notify('admin', {ic:'📰', kind:'news', html:`<b>${e.cat}</b> publiée`, sub:e.txt, loud});
      ticker(); break;
  }
}
/* notify ne déclenche un toast que pour le rôle affiché et seulement si l'évènement est « en direct » */
const _notify = BI.notify;
BI.notify = (role, n) => { if(n.loud === false){ return; } _notify(role, n); };

function ticker(){
  const t = BI.sc.now();
  const news = BI.sc.EV.filter(e => e.type === 'news' && e.t <= t).reverse().map(e => `<span><b>${e.cat}</b>${e.txt}</span>`);
  const base = [`<span><b>DVF</b>113 119 ventes d’appartements à Paris depuis 2022</span>`, `<span><b>Prix</b>${BI.fmt(BI.median(BI.D.sales.map(s => s.p / s.s)))} €/m² médian à Paris</span>`, `<span><b>DPE</b>${BI.PARIS_FG || 19} % des logements diagnostiqués à Paris sont classés F ou G</span>`, `<span><b>Base Immo</b>Une fiche unique et vérifiée pour chaque logement</span>`];
  const items = news.concat(base).join('');
  $('#ticker-track').innerHTML = items + items;
}

BI.on('ev', dispatch);
BI.on('remote:purchase', x => _notify('admin', {ic:'🎉', kind:'sale', html:`<b>Vente LIVE +${BI.eur(x.amount)}</b> · ${BI.esc(x.who)}`, sub:`${SEGN[x.seg]} · réalisée pendant la démo`}));
BI.on('remote:lead', x => _notify('admin', {ic:'📬', kind:'news', html:`<b>Nouveau lead</b> · ${BI.esc(x.nom)}${x.org ? ' (' + BI.esc(x.org) + ')' : ''}`, sub:`${SEGN[x.seg]} · demande de démo`}));
BI.on('user', u => { $('#cta-top').textContent = u ? 'Mon espace' : 'S’abonner'; $('#cta-top').href = u ? '#/compte' : '#/abonnement'; });
BI.on('loop', () => { ticker(); BI.toast({ic:'🔁', html:'<b>Nouvelle boucle du scénario</b>', sub:'Les 30 minutes de démo recommencent'}); });
BI.on('restart', ticker);

document.addEventListener('DOMContentLoaded', () => {
  BI.mapInit(); BI.adminInit();
  $('#bell').onclick = e => { e.stopPropagation(); $('#notif-panel').classList.toggle('open'); BI.renderBell(); };
  $('#np-clear').onclick = () => BI.resetUnread();
  $('#theme').onclick = () => BI.setTheme(BI.dark() ? 'light' : 'dark');
  $('#lead-form').onsubmit = ev => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    const lead = {nom:f.nom, org:f.org, seg:f.seg, at:Date.now()};
    const l = BI.LS.get('bi-leads', []); l.unshift(lead); BI.LS.set('bi-leads', l.slice(0, 20));
    BI.broadcast('lead', lead);
    ev.target.reset();
    BI.toast({ic:'📬', kind:'sale', html:'<b>Demande envoyée</b>', sub:'Un conseiller Base Immo vous rappelle sous 24 h'});
  };
  document.addEventListener('click', e => { if(!e.target.closest('#notif-panel')) $('#notif-panel').classList.remove('open'); });
  window.addEventListener('hashchange', BI.route);
  // le logo et « Accueil » ramènent toujours au début de la page d'accueil, même si l'on y est déjà
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#/"]'); if(!a) return; setTimeout(BI.goHome, 30); });
  window.addEventListener('error', e => console.warn('BI erreur', e.message, e.filename, e.lineno));
  BI.emit('user', BI.user());
  BI.route(); ticker(); BI.sc.start();
});
})();
