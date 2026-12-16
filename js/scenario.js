/* Base Immo · scénario de démo déterministe de 30 minutes.
   Même graine = mêmes évènements à chaque boucle, synchronisés entre onglets via l'horloge partagée. */
(function(){
const BI = window.BI;
const LOOP = 1800; // secondes

/* ---------- horloge partagée ---------- */
function clock(){ let c = BI.LS.get('bi-clock', null); if(!c){ c = {epoch: Date.now(), speed: 1}; BI.LS.set('bi-clock', c); } return c; }
function now(){ const c = clock(); return (((Date.now() - c.epoch) * c.speed / 1000) % LOOP + LOOP) % LOOP; }
function setSpeed(x){ const t = now(); BI.LS.set('bi-clock', {epoch: Date.now() - t * 1000 / x, speed: x}); BI.emit('clock'); }
function restart(){ BI.LS.set('bi-clock', {epoch: Date.now(), speed: clock().speed}); BI.LS.set('bi-extra', []); BI.emit('clock'); BI.emit('restart'); }

/* ---------- générateur pseudo-aléatoire à graine ---------- */
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(2026);
const pick = a => a[Math.floor(R() * a.length)];
const wpick = (items, w) => { let s = w.reduce((a,b)=>a+b), r = R()*s; for(let i=0;i<items.length;i++){ r -= w[i]; if(r <= 0) return items[i]; } return items[items.length-1]; };

const PRENOMS = ['Léa','Hugo','Inès','Lucas','Chloé','Nathan','Manon','Yanis','Sarah','Thomas','Jade','Adam','Emma','Rayan','Louise','Mehdi','Zoé','Théo','Anaïs','Karim','Clara','Malik','Juliette','Samuel','Alice','Ibrahim','Margaux','Paul','Nora','Victor'];
const NOMS = ['M.','D.','B.','L.','R.','K.','P.','G.','T.','S.','F.','A.','N.','C.'];
const AGENCES = ['Agence du Canal','Square Habitat Est','Pierre & Toits','Maison Haussmann','L’Adresse Bastille','Clé de Voûte Immo','Atelier Immobilier','Quartier Libre Immo','Les Toits de Paris','Immo Butte','Rive Gauche Conseil','Côté Square'];
const BAILLEURS = ['SCI Les Tilleuls','SCI Belleville','Patrimoine Lefort','SCI Rue Oberkampf','Foncière Montsouris','SCI Les Deux Rives','Gestion Martel'];
const ARR_W = [3,3,4,4,5,5,5,5,7,9,12,9,8,8,12,9,10,11,7,8];
const OPTS = {part:['Rapport complet','Comparateur de 3 biens','Alerte sur un bien'], agence:['Fiche personnalisée','Étude de prix du quartier','Vérification express'], bailleur:['Point DPE et travaux','Dossier locataire','Point sur les lois']};
const ord = a => a === 1 ? '1er' : a + 'e';

/* ---------- construction de la timeline ---------- */
const EV = [];
const add = (t, o) => EV.push({t: Math.round(t * 10) / 10, ...o});
// abonnements
for(let i=0;i<64;i++){
  const seg = wpick(['part','agence','bailleur'], [60,25,15]);
  const annual = seg === 'part' && R() < .3;
  const ar = wpick([...Array(20)].map((_,j)=>j+1), ARR_W);
  const who = seg === 'part' ? pick(PRENOMS) + ' ' + pick(NOMS) : seg === 'agence' ? pick(AGENCES) : pick(BAILLEURS);
  const prix = BI.PLANS[seg].prix;
  add(20 + i * 27 + R() * 18, {type:'sale', seg, annual, ar, who, mrr: prix, amount: annual ? prix * 10 : prix});
}
// moment fort : un réseau signe 5 agences d'un coup
add(724, {type:'bulk', seg:'agence', n:5, ar:9, who:'Réseau Clé de Voûte (5 agences)', mrr:500, amount:500, annual:false});
// options à 9 €
for(let i=0;i<36;i++){
  const seg = wpick(['part','agence','bailleur'], [55,28,17]);
  add(35 + i * 49 + R() * 25, {type:'option', seg, opt: pick(OPTS[seg]), who: seg==='part' ? pick(PRENOMS)+' '+pick(NOMS) : seg==='agence' ? pick(AGENCES) : pick(BAILLEURS), amount: 9, ar: wpick([...Array(20)].map((_,j)=>j+1), ARR_W)});
}
// résiliations et incidents
[[410,'part'],[1090,'part'],[1530,'agence']].forEach(([t,seg]) => add(t, {type:'churn', seg, who: seg==='part' ? pick(PRENOMS)+' '+pick(NOMS) : pick(AGENCES), mrr: -BI.PLANS[seg].prix}));
[[505,'Paiement refusé (carte expirée)'],[1380,'Paiement refusé, nouvelle tentative J+2']].forEach(([t,m]) => add(t, {type:'fail', msg:m, who: pick(PRENOMS)+' '+pick(NOMS)}));
// fiches certifiées
for(let i=0;i<26;i++){ const ar = wpick([...Array(20)].map((_,j)=>j+1), ARR_W); add(60 + i * 68 + R()*30, {type:'verif', ar, id: BI.idFor('750'+String(ar).padStart(2,'0'), 'v'+i)}); }
// actualités (fil d'info Base Immo)
[
  [8,'Données','Mise à jour DVF 2025 intégrée : 28 448 ventes d’appartements parisiens sur l’année'],
  [150,'Réglementation','Rappel : les logements classés G sont interdits à la location depuis le 1er janvier 2025'],
  [330,'Marché','Le 6e reste l’arrondissement le plus cher, à 14 136 €/m² médian (DVF 2025)'],
  [520,'Produit','Nouveau : le comparateur de 3 biens est disponible pour tous les abonnés'],
  [700,'Réglementation','Échéance 2028 : les logements F sortiront à leur tour du marché locatif'],
  [880,'Données','Nouveau : la proche banlieue (92, 93, 94) rejoint la carte, 135 531 ventes depuis 2022'],
  [1040,'Marché','Le 19e, arrondissement le plus accessible : 8 043 €/m² médian en 2025'],
  [1210,'Produit','Badge « bien vérifié » : 5 particuliers sur 6 lui font confiance (enquête terrain)'],
  [1390,'Données','Les DPE de l’ADEME sont désormais rattachés automatiquement aux fiches'],
  [1560,'Marché','Le 15e totalise le plus grand nombre de ventes en 2025 : 3 020 appartements'],
  [1720,'Équipe','Merci d’avoir suivi la démo Base Immo, Groupe 8 KEDGE Paris'],
].forEach(([t,cat,txt]) => add(t, {type:'news', cat, txt}));
// alertes de l'abonné (sur son bien suivi)
[
  [45,'📉','Baisse de prix','Le bien que vous suivez a baissé de 3,2 %','price', -3.2],
  [240,'🏷️','Nouvelle vente','2 ventes signées dans votre immeuble suivi ces derniers mois','info'],
  [470,'⚡','DPE déposé','Un nouveau DPE a été rattaché à votre bien suivi','dpe'],
  [650,'✅','Badge vérifié','La fiche de votre bien vient d’obtenir le badge « bien vérifié »','badge'],
  [860,'📉','Baisse de prix','Nouveau recul de 1,4 % sur votre bien suivi','price', -1.4],
  [1100,'🔔','Retour en vente','Un appartement de votre immeuble revient sur le marché','info'],
  [1330,'📈','Hausse du quartier','Le prix médian de votre quartier progresse de 0,8 %','info'],
  [1600,'🧾','Rapport prêt','Votre rapport complet est prêt à télécharger','info'],
].forEach(([t,ic,title,txt,kind,v]) => add(t, {type:'ualert', ic, title, txt, kind, v}));
// alertes admin
[
  [200,'🗂️','12 fiches en attente de vérification par un professionnel'],
  [600,'🚀','Pic de trafic : +38 % de visiteurs sur la carte 3D'],
  [960,'🏆','Objectif de la mi-journée atteint'],
  [1260,'🛡️','Contrôle RGPD hebdomadaire : aucune anomalie'],
  [1650,'📊','Rapport de fin de journée généré'],
].forEach(([t,ic,txt]) => add(t, {type:'aalert', ic, txt}));
// preuve sociale pour les visiteurs
for(let i=0;i<9;i++) add(100 + i * 190, {type:'crowd', ar: wpick([...Array(20)].map((_,j)=>j+1), ARR_W), n: 18 + Math.floor(R()*60)});
EV.sort((a,b) => a.t - b.t);

/* ---------- état calculé à l'instant t (sans mémoire : identique dans tous les onglets) ---------- */
const BASE = {part:300, agence:40, bailleur:30};
const extras = () => BI.LS.get('bi-extra', []);
function visitors(t){ return Math.round(132 + t / 30 + 38 * Math.sin(t / 95) + 14 * Math.sin(t / 23) + (t > 600 && t < 760 ? 55 : 0)); }
function stateAt(t){
  const s = {subs:{...BASE}, mrr:0, ca:1240, opts:18, churn:0, newSubs:0, verif:4812, tx:[], t};
  for(const e of EV){
    if(e.t > t) break;
    if(e.type === 'sale' || e.type === 'bulk'){ s.subs[e.seg] += e.n || 1; s.ca += e.amount; s.newSubs += e.n || 1; s.tx.push(e); }
    else if(e.type === 'option'){ s.ca += 9; s.opts++; s.tx.push(e); }
    else if(e.type === 'churn'){ s.subs[e.seg]--; s.churn++; }
    else if(e.type === 'verif'){ s.verif++; }
  }
  for(const x of extras()){ s.subs[x.seg]++; s.ca += x.amount; s.newSubs++; s.opts += x.nOpts; s.tx.push({...x, real:true}); }
  s.mrr = s.subs.part * 20 + s.subs.agence * 100 + s.subs.bailleur * 170;
  s.total = s.subs.part + s.subs.agence + s.subs.bailleur;
  s.live = visitors(t);
  s.visits = Math.round(2140 + t * 1.9 + 40 * Math.sin(t / 60));
  s.fiches = Math.round(s.visits * .41);
  s.trials = Math.round(s.visits * .072);
  s.tx.sort((a,b) => (b.real?1e9:b.t) - (a.real?1e9:a.t));
  return s;
}
function mrrSeries(t, step = 20){ const pts = []; for(let x = 0; x <= t; x += step) pts.push([x, stateAt(x).mrr]); pts.push([t, stateAt(t).mrr]); return pts; }

/* ---------- boucle : diffuse les évènements franchis ---------- */
let last = null;
function tick(){
  const t = now();
  if(last === null){ last = t; BI.emit('tick', t); return; }
  let crossed = [];
  if(t < last){ crossed = EV.filter(e => e.t > last); BI.emit('loop'); crossed = crossed.concat(EV.filter(e => e.t <= t)); }
  else crossed = EV.filter(e => e.t > last && e.t <= t);
  last = t;
  const loud = crossed.slice(-3); // après un saut (onglet en veille), on ne rejoue que les derniers
  crossed.forEach(e => BI.emit('ev', {e, loud: loud.includes(e)}));
  BI.emit('tick', t);
}
BI.on('clock', () => { last = now(); BI.emit('tick', last); });

BI.sc = {LOOP, now, setSpeed, restart, clock, EV, stateAt, mrrSeries, visitors, ord,
  start(){ tick(); setInterval(tick, 500); }};
})();
