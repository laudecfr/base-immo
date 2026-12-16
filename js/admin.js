/* Base Immo · console admin : KPI de vente en direct pilotés par le scénario */
(function(){
const BI = window.BI, $ = BI.$, $$ = BI.$$;
const SEGC = {part:'#c9973f', agence:'#b3263d', bailleur:'#4f74b3'};
const SEGN = {part:'Particulier', agence:'Agence', bailleur:'Bailleur pro'};
const GOAL = 7500;
let prevKpi = {}, built = false, seen = new Set();
const hhmm = t => { const m = 14 * 60 + Math.floor(t / 60), s = Math.floor(t % 60); return String(Math.floor(m / 60)).padStart(2,'0') + ':' + String(m % 60).padStart(2,'0') + ':' + String(s).padStart(2,'0'); };
const mmss = t => String(Math.floor(t / 60)).padStart(2,'0') + ':' + String(Math.floor(t % 60)).padStart(2,'0');

/* ---------- carte SVG de Paris ---------- */
let proj, centers = {};
function buildMap(){
  const fs = BI.D.geo.features; let x0 = 9, x1 = 0, y0 = 99, y1 = 0;
  fs.forEach(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(1).flat(1).forEach(([x,y]) => { x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y); }));
  const W = 400, H = 260, k = Math.min(W / ((x1 - x0) * .66), H / (y1 - y0)) * .95, ox = (W - (x1 - x0) * .66 * k) / 2, oy = (H - (y1 - y0) * k) / 2;
  proj = ([x,y]) => [ox + (x - x0) * .66 * k, oy + (y1 - y) * k];
  const paths = fs.map(f => { const rings = f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map(p => p[0]);
    let cx = 0, cy = 0, n = 0; rings[0].forEach(p => { cx += p[0]; cy += p[1]; n++; }); centers[f.properties.ar] = proj([cx / n, cy / n]);
    return `<path data-ar="${f.properties.ar}" d="${rings.map(r => 'M' + r.map(p => proj(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join('')}"/>`; }).join('');
  $('#livemap').innerHTML = `<svg viewBox="0 0 ${W} ${H}">${paths}<g id="pings"></g></svg>`;
}
function ping(ar, color){
  const c = centers[ar]; if(!c) return;
  const g = $('#pings'); if(!g) return;
  const ns = 'http://www.w3.org/2000/svg';
  [0, 400].forEach(d => setTimeout(() => { const ci = document.createElementNS(ns, 'circle'); ci.setAttribute('cx', c[0]); ci.setAttribute('cy', c[1]); ci.setAttribute('r', 3); ci.setAttribute('fill', 'none'); ci.setAttribute('stroke', color); ci.setAttribute('stroke-width', 2); ci.classList.add('ping'); g.appendChild(ci); setTimeout(() => ci.remove(), 2300); }, d));
  const dot = document.createElementNS(ns, 'circle'); dot.setAttribute('cx', c[0]); dot.setAttribute('cy', c[1]); dot.setAttribute('r', 4); dot.setAttribute('fill', color); g.appendChild(dot); setTimeout(() => dot.remove(), 2600);
  const p = $(`#livemap path[data-ar="${ar}"]`); if(p){ p.classList.add('hot'); setTimeout(() => p.classList.remove('hot'), 1600); }
}

/* ---------- graphiques ---------- */
function spark(vals, color){
  if(vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const d = vals.map((v,i) => (i ? 'L' : 'M') + (i / (vals.length - 1) * 200).toFixed(1) + ' ' + (38 - (v - mn) / r * 30).toFixed(1)).join(' ');
  return `<svg class="sp" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="${d} L200 40 L0 40Z" fill="${color}" opacity=".18"/><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`;
}
function mrrChart(t){
  const pts = BI.sc.mrrSeries(t, 15), W = 700, H = 230, L = 1800;
  const s0 = BI.sc.stateAt(0).mrr, mx = Math.max(s0 * 1.28, ...pts.map(p => p[1])) * 1.01, mn = s0 * .97;
  const X = x => 40 + x / L * (W - 50), Y = v => H - 24 - (v - mn) / (mx - mn) * (H - 40);
  const d = pts.map((p,i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
  const last = pts[pts.length - 1];
  const grid = [0,1,2,3].map(i => { const v = mn + (mx - mn) * i / 3; return `<line x1="40" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="0" y="${Y(v) + 4}" fill="currentColor" font-size="11">${(v / 1000).toFixed(1).replace('.', ',')} k€</text>`; }).join('');
  const xl = [0,5,10,15,20,25,30].map(m => `<text x="${X(m * 60)}" y="${H - 4}" fill="currentColor" font-size="11" text-anchor="middle">${hhmm(m * 60).slice(0,5)}</text>`).join('');
  $('#mrr-chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.3"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>${grid}${xl}
    <line x1="${X(0)}" x2="${X(L)}" y1="${Y(s0)}" y2="${Y(s0 * 1.25)}" style="stroke:var(--gold)" stroke-dasharray="5 5" opacity=".8"/><text x="${X(L) - 4}" y="${Y(s0 * 1.25) - 6}" style="fill:var(--gold)" font-size="11" text-anchor="end">objectif +25 %</text>
    <path d="${d} L${X(last[0])} ${H - 24} L${X(0)} ${H - 24}Z" fill="url(#mg)"/><path d="${d}" fill="none" style="stroke:var(--acc)" stroke-width="2.5"/>
    <circle cx="${X(last[0])}" cy="${Y(last[1])}" r="5" style="fill:var(--acc)"><animate attributeName="r" values="5;9;5" dur="1.6s" repeatCount="indefinite"/></circle></svg>`;
  const delta = last[1] - s0; $('#mrr-delta').innerHTML = `<b style="color:var(--ok)">${delta >= 0 ? '+' : ''}${BI.eur(delta)}</b> depuis 14:00`;
}
function goal(ca){
  const p = Math.min(1, ca / GOAL), r = 66, c = 2 * Math.PI * r;
  $('#goal').innerHTML = `<svg viewBox="0 0 160 160"><defs><linearGradient id="gg"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--gold)"/></linearGradient></defs><circle cx="80" cy="80" r="${r}" style="stroke:var(--line2)" stroke-width="14" fill="none"/><circle cx="80" cy="80" r="${r}" stroke="url(#gg)" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 80 80)" style="transition:stroke-dashoffset 1s"/><text x="80" y="78" text-anchor="middle" fill="currentColor" font-size="34" font-weight="600" font-family="Cormorant Garamond, serif">${Math.round(p * 100)} %</text><text x="80" y="100" text-anchor="middle" fill="currentColor" font-size="12">${BI.eur(ca)} / ${BI.fmt(GOAL)} €</text></svg>
    <div class="dl"><div>CA du jour</div><div><b style="margin:0;font:600 30px var(--f1)">${BI.eur(ca)}</b></div><div class="muted" style="font-size:12px">${p >= 1 ? '🏆 Objectif atteint' : 'Reste ' + BI.eur(GOAL - ca)}</div></div>`;
}
function donut(subs){
  const tot = subs.part + subs.agence + subs.bailleur, r = 56, c = 2 * Math.PI * r; let off = 0;
  const arcs = ['part','agence','bailleur'].map(k => { const l = subs[k] / tot * c, a = `<circle cx="75" cy="75" r="${r}" fill="none" stroke="${SEGC[k]}" stroke-width="18" stroke-dasharray="${l - 2} ${c - l + 2}" stroke-dashoffset="${-off}" transform="rotate(-90 75 75)" style="transition:.8s"/>`; off += l; return a; }).join('');
  const mrr = {part:20, agence:100, bailleur:170};
  $('#donut').innerHTML = `<svg viewBox="0 0 150 150">${arcs}<text x="75" y="74" text-anchor="middle" fill="currentColor" font-size="32" font-weight="600" font-family="Cormorant Garamond, serif">${tot}</text><text x="75" y="93" text-anchor="middle" fill="currentColor" font-size="11">abonnés</text></svg>
    <div class="dl">${['part','agence','bailleur'].map(k => `<div><i style="background:${SEGC[k]}"></i>${SEGN[k]}<b>${subs[k]}</b></div><div class="muted" style="font-size:11.5px;margin:-6px 0 0 18px">${BI.eur(subs[k] * mrr[k])} MRR</div>`).join('')}</div>`;
}
function funnel(s){
  const rows = [['Visites', s.visits], ['Fiches consultées', s.fiches], ['Essais démarrés', s.trials], ['Abonnés aujourd’hui', s.newSubs + 9]];
  $('#funnel').innerHTML = rows.map(([n,v]) => `<div class="fn"><div><span>${n}</span><b>${BI.fmt(v)}</b></div><i style="width:${Math.max(3, v / rows[0][1] * 100)}%"></i></div>`).join('') +
    `<div class="muted" style="font-size:12.5px;margin-top:4px">Conversion visite → abonné : <b style="color:var(--txt)">${((s.newSubs + 9) / s.visits * 100).toFixed(2).replace('.', ',')} %</b></div>`;
}
function txRow(e, fresh){
  const prod = e.type === 'option' ? 'Option · ' + e.opt : (e.type === 'bulk' ? 'Offre Pro ×' + e.n : 'Abonnement ' + SEGN[e.seg] + (e.annual ? ' annuel' : ''));
  return `<tr class="${fresh ? 'new' : ''}"><td class="muted">${e.real ? '<b style="color:var(--acc2)">LIVE</b>' : hhmm(e.t)}</td><td>${BI.esc(e.who)}</td><td><span class="seg-tag" style="background:${SEGC[e.seg]}22;color:${SEGC[e.seg]}">${SEGN[e.seg]}</span></td><td>${prod}</td><td class="muted">Paris ${BI.sc.ord(e.ar)}</td><td><b>${BI.eur(e.amount)}</b></td><td><span style="color:var(--ok)">● Payé</span></td></tr>`;
}
function table(s){
  $('#tx').innerHTML = `<tr><th>Heure</th><th>Client</th><th>Segment</th><th>Produit</th><th>Lieu</th><th>Montant</th><th>Statut</th></tr>` +
    s.tx.slice(0, 40).map(e => { const k = e.real ? 'r' + e.at : 'e' + e.t; const fresh = built && !seen.has(k); seen.add(k); return txRow(e, fresh); }).join('');
}
function feedItem(e){
  const t = e.t != null ? hhmm(e.t) : 'LIVE';
  switch(e.type){
    case 'sale': return ['💳', `<b>${BI.esc(e.who)}</b> s’abonne (${SEGN[e.seg]}) · <b>${BI.eur(e.amount)}</b>`, t];
    case 'bulk': return ['🚀', `<b>${BI.esc(e.who)}</b> signe l’offre Pro · <b>+${BI.eur(e.mrr)} MRR</b>`, t];
    case 'option': return ['➕', `${BI.esc(e.who)} achète « ${e.opt} » · 9 €`, t];
    case 'churn': return ['↩️', `Résiliation : ${BI.esc(e.who)} (${SEGN[e.seg]})`, t];
    case 'fail': return ['⚠️', `${e.msg} · ${BI.esc(e.who)}`, t];
    case 'verif': return ['✅', `Fiche ${e.id} certifiée « bien vérifié »`, t];
    case 'news': return ['📰', `<b>${e.cat}</b> · ${e.txt}`, t];
    case 'aalert': return [e.ic, e.txt, t];
    default: return null;
  }
}
function feed(t){
  const items = BI.sc.EV.filter(e => e.t <= t && e.type !== 'crowd' && e.type !== 'ualert').slice(-30).reverse();
  const leads = BI.LS.get('bi-leads', []).map(x => `<li><div class="ic">📬</div><div><b>Lead</b> · ${BI.esc(x.nom)}${x.org ? ' · ' + BI.esc(x.org) : ''} (${SEGN[x.seg]})<small>LIVE · demande de démo</small></div></li>`).join('');
  $('#feed').innerHTML = leads + items.map(e => { const f = feedItem(e); return f ? `<li><div class="ic">${f[0]}</div><div>${f[1]}<small>${f[2]}</small></div></li>` : ''; }).join('');
}

/* ---------- KPI ---------- */
function kpis(s, t){
  const s0 = BI.sc.stateAt(0);
  const hist = k => [0,.2,.4,.6,.8,1].map(f => BI.sc.stateAt(t * f)[k]);
  const conv = ((s.newSubs + 9) / s.visits * 100).toFixed(2).replace('.', ',');
  const K = [
    ['mrr','MRR', BI.eur(s.mrr), `+${BI.eur(s.mrr - s0.mrr)} depuis 14:00`, s.mrr, hist('mrr'), '#8a1c2b'],
    ['ca','CA du jour', BI.eur(s.ca), `${s.newSubs} abonnements · ${s.opts} options`, s.ca, hist('ca'), '#2f7d55'],
    ['total','Abonnés actifs', BI.fmt(s.total), `+${s.newSubs} aujourd’hui · ${s.churn} résiliation${s.churn > 1 ? 's' : ''}`, s.total, hist('total'), '#3d5a8a'],
    ['arr','ARR projeté', BI.keur(s.mrr * 12), `objectif an 1 : 203 k€`, s.mrr, hist('mrr'), '#b8873a'],
    ['live','Visiteurs en direct', BI.fmt(s.live), `${BI.fmt(s.visits)} visites aujourd’hui`, s.live, [0,.2,.4,.6,.8,1].map(f => BI.sc.visitors(t * f)), '#b8873a'],
    ['verif','Fiches vérifiées', BI.fmt(s.verif), `conversion ${conv} %`, s.verif, hist('verif'), '#2f7d55'],
  ];
  $('#adm-kpis').innerHTML = K.map(([k,l,v,d,raw,h,c]) => `<div class="ak ${built && prevKpi[k] != null && raw > prevKpi[k] && k !== 'live' ? 'bump' : ''}"><small>${l}</small><b>${v}</b><span class="d">${d}</span>${spark(h, c)}</div>`).join('');
  K.forEach(([k,,,,raw]) => prevKpi[k] = raw);
}

/* ---------- rendu ---------- */
let lastFull = -1;
function render(force){
  if(document.body.dataset.view !== 'admin') return;
  const t = BI.sc.now(), s = BI.sc.stateAt(t);
  $('#clk').textContent = mmss(t); $('#clk-bar').style.width = (t / BI.sc.LOOP * 100) + '%';
  const sig = s.tx.length + ':' + s.verif + ':' + s.churn + ':' + Math.floor(t / 5);
  if(!force && sig === lastFull) return; lastFull = sig;
  kpis(s, t); mrrChart(t); goal(s.ca); donut(s.subs); funnel(s); table(s); feed(t);
  built = true;
}
BI.adminInit = function(){
  buildMap();
  $$('#speed button').forEach(b => b.onclick = () => { BI.sc.setSpeed(+b.dataset.x); syncSpeed(); });
  $('#restart').onclick = () => { seen.clear(); built = false; BI.sc.restart(); render(true); BI.toast({ic:'⏮️', html:'<b>Scénario relancé</b>', sub:'30 minutes de démo, mêmes évènements à chaque boucle'}); };
  syncSpeed();
};
function syncSpeed(){ const x = BI.sc.clock().speed; $$('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.x === x)); }
BI.on('view', v => { if(v === 'admin'){ s0seen(); render(true); } });
function s0seen(){ const s = BI.sc.stateAt(BI.sc.now()); s.tx.forEach(e => seen.add(e.real ? 'r' + e.at : 'e' + e.t)); built = true; }
BI.on('tick', () => render(false));
BI.on('clock', () => { syncSpeed(); s0seen(); render(true); });
BI.on('loop', () => { seen.clear(); built = false; render(true); });
BI.on('ev', ({e, loud}) => { if(document.body.dataset.view !== 'admin' || !loud) return; if(['sale','bulk','option'].includes(e.type)) ping(e.ar, SEGC[e.seg]); if(e.type === 'bulk') BI.confetti(); render(true); });
BI.on('remote:lead', () => render(true));
BI.on('remote:purchase', x => { if(document.body.dataset.view !== 'admin') return; ping(x.ar, SEGC[x.seg]); BI.confetti(); render(true); });
BI.adminHelpers = {feedItem, SEGN};
})();
