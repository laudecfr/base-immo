/* Base Immo · vue visiteur : carte 3D, filtres (pièces, budget, période), proche banlieue, recherche, fiche logement, sections */
(function(){
const BI = window.BI, D = BI.D, $ = BI.$, $$ = BI.$$;
const HOME = {center:[2.3415, 48.8566], zoom:12.15, pitch:58, bearing:-17};
const WIDE = {center:[2.355, 48.856], zoom:10.75, pitch:55, bearing:-12};
const T0 = new Date(D.meta.d0 + 'T00:00:00'), MONTHS = D.meta.months;
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const RANGE = [[241,223,184],[227,180,110],[212,130,63],[192,71,58],[156,31,54],[109,18,64]];

/* ---------- décodage des fichiers compacts ---------- */
const dayISO = t => { const d = new Date(T0); d.setDate(d.getDate() + t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const monthStart = m => Math.round((new Date(2022, m, 1) - T0) / 864e5);
const monthLabel = m => MOIS[m % 12] + ' ' + (2022 + Math.floor(m / 12));
function decode(pk, names){
  const c = pk.cols, out = new Array(c.x.length);
  for(let i = 0; i < c.x.length; i++){
    const code = pk.communes[c.c[i]], cp = pk.cp[c.c[i]];
    out[i] = {x:(c.x[i] + 200000) / 1e5, y:(c.y[i] + 4800000) / 1e5, t:c.t[i], p:c.p[i], s:c.s[i], r:c.r[i],
      a:((c.n[i] ? c.n[i] + ' ' : '') + pk.streets[c.v[i]]), cp, c:code, ar: code.startsWith('751') ? +code.slice(3) : 0};
  }
  return out;
}
const PARIS = decode(D.paris);
D.sales = PARIS;
let ALL = PARIS, BAN = null, banOn = false, banLoading = false;

/* ---------- état des filtres ---------- */
let autoBat = false, map, overlay, mode = 'hex', rooms = 0, budget = Infinity, m0 = 0, m1 = MONTHS - 1;
let touring = false, orbit = true, hoverBld = null, pinMarker = null, playing = null, started = false;
let hexScale = 0, hexR = 180;
const radiusFor = z => z < 11.5 ? 300 : z < 12.3 ? 180 : z < 13 ? 120 : z < 13.7 ? 80 : z < 14.4 ? 55 : 38;
let cache = null;
function filtered(){
  if(cache) return cache;
  const t0 = monthStart(m0), t1 = monthStart(m1 + 1);
  return cache = ALL.filter(s => s.t >= t0 && s.t < t1 && (!rooms || (rooms === 4 ? s.r >= 4 : s.r === rooms)) && s.p <= budget);
}
const styleUrl = () => 'https://tiles.openfreemap.org/styles/' + (BI.dark() ? 'dark' : 'positron');
const dom = () => BI.domain;
const colorExpr = () => { const [lo, hi] = dom(), st = RANGE.map((c, i) => [lo + (hi - lo) * i / 5, `rgb(${c.join(',')})`]); return ['interpolate', ['linear'], ['get','med'], ...st.flat()]; };

/* ---------- couches deck.gl ---------- */
function layers(){
  const data = filtered(), L = [];
  if(mode === 'hex') L.push(new deck.HexagonLayer({
    id:'hex', data, gpuAggregation:false, pickable:true, extruded:true,
    radius:hexR, coverage:.86, elevationScale:hexScale, elevationRange:[0, hexR * 3.6], upperPercentile:100,
    getPosition: d => [d.x, d.y], getColorWeight: d => d.p / d.s, colorAggregation:'MEAN',
    getElevationWeight: () => 1, elevationAggregation:'SUM',
    colorDomain:dom(), colorRange:RANGE, opacity:.9, material:{ambient:.55, diffuse:.6, shininess:40},
    transitions:{elevationScale:{duration:1600}},
    updateTriggers:{getColorWeight:[rooms, budget, m0, m1, banOn]},
    onHover: hexHover, onClick: info => { if(info.object){ const p = info.coordinate; flyFiche(p[0], p[1]); } }
  }));
  if(mode === 'bat') L.push(new deck.ColumnLayer({
    id:'cols', data, diskResolution:16, radius:6.5, extruded:true, pickable:true,
    elevationScale:1, getPosition: d => [d.x, d.y], getElevation: d => 6 + Math.sqrt(d.p) / 15,
    getFillColor: d => [...BI.colorScale(d.p / d.s), 235], material:{ambient:.7},
    updateTriggers:{getFillColor:[banOn]},
    onHover: colHover, onClick: info => info.object && openFiche({lon:info.object.x, lat:info.object.y, label:info.object.a + ' ' + info.object.cp + ' ' + zoneName(info.object.c), cp:info.object.cp})
  }));
  return L;
}
function refresh(){ cache = null; overlay && overlay.setProps({layers: layers()}); updateKpis(); updateZones(); }

/* ---------- zones : arrondissements et communes, relief recalculé sur la période ---------- */
function zoneFeatures(){ return banOn && BAN ? D.geo.features.concat(BAN.geo.features) : D.geo.features; }
function zoneName(code){ if(code && code.startsWith('751')) return BI.sc.ord(+code.slice(3)) + ' arr.'; return (BAN && BAN.zones[code] && BAN.zones[code].nom) || 'Paris'; }
function updateZones(){
  if(!map || !map.getSource('zones')) return;
  const by = {}; for(const s of filtered()) (by[s.c] = by[s.c] || []).push(s.p / s.s);
  const feats = zoneFeatures().map(f => { const l = by[f.properties.code]; return {...f, properties:{...f.properties, med: l && l.length >= 5 ? Math.round(BI.median(l)) : f.properties.med, n: l ? l.length : 0}}; });
  map.getSource('zones').setData({type:'FeatureCollection', features:feats});
  map.getSource('zones-pt').setData({type:'FeatureCollection', features:feats.map(f => ({type:'Feature', properties:{lbl:(f.properties.ar ? BI.sc.ord(f.properties.ar) : f.properties.nom) + '\n' + BI.fmt(f.properties.med) + ' €', big: f.properties.ar ? 1 : 0}, geometry:{type:'Point', coordinates:centroid(f)}}))});
  map.setPaintProperty('zones-ext', 'fill-extrusion-color', colorExpr());
  map.setPaintProperty('zones-ext', 'fill-extrusion-height', ['*', ['-', ['get','med'], dom()[0] - 1500], .3]);
}

function hexHover(info){
  const tip = $('#tip');
  if(!info.object){ tip.style.display = 'none'; return; }
  const o = info.object, n = o.count ?? o.elevationValue ?? (o.points||[]).length, v = o.colorValue;
  tip.innerHTML = `<b>${BI.fmt(v)} €/m²</b><span class="muted">${n} vente${n>1?'s':''} · ${perLabel()} · cliquez pour la fiche</span>`;
  place(tip, info);
}
function colHover(info){
  const tip = $('#tip');
  if(!info.object){ tip.style.display = 'none'; return; }
  const d = info.object;
  tip.innerHTML = `<b>${BI.eur(d.p)}</b>${BI.esc(d.a)}, ${BI.esc(zoneName(d.c))}<br><span class="muted">${d.s} m² · ${d.r} p. · ${BI.fmt(d.p/d.s)} €/m² · ${BI.date(dayISO(d.t))}</span>`;
  place(tip, info);
}
function place(tip, info){ tip.style.display = 'block'; tip.style.left = info.x + 'px'; tip.style.top = info.y + 'px'; }

/* ---------- carte ---------- */
function initMap(){
  map = new maplibregl.Map({container:'map', style:styleUrl(), center:[2.3488,48.8534], zoom:10.6, pitch:0, bearing:0, antialias:true, attributionControl:{compact:true}, maxPitch:75});
  BI._map = map;
  map.on('style.load', () => {
    const dk = BI.dark();
    try{ map.setSky && map.setSky(dk ? {'sky-color':'#0d1320','horizon-color':'#1d2945','fog-color':'#0d1320','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.4}
                                     : {'sky-color':'#cfdcec','horizon-color':'#f6f2ea','fog-color':'#f6f2ea','sky-horizon-blend':.5,'horizon-fog-blend':.6,'fog-ground-blend':.4}); }catch(e){}
    map.setLight({anchor:'map', color: dk ? '#d6dcf0' : '#ffffff', intensity: dk ? .42 : .38, position:[1.4, 200, 40]});
    const src = Object.keys(map.getStyle().sources).find(k => map.getStyle().sources[k].type === 'vector') || 'openmaptiles';
    map.getStyle().layers.filter(l => l['source-layer'] === 'building').forEach(l => map.setLayoutProperty(l.id, 'visibility', 'none'));
    map.addLayer({id:'bi-bld', type:'fill-extrusion', source:src, 'source-layer':'building', minzoom:13,
      paint:{'fill-extrusion-color':['interpolate',['linear'],['coalesce',['get','render_height'],10],...(dk ? [0,'#283247',25,'#334060',60,'#43527c'] : [0,'#d8cdb9',25,'#c6b79d',60,'#b2a183'])],
        'fill-extrusion-height':['interpolate',['linear'],['zoom'],13,0,14.2,['coalesce',['get','render_height'],10]],
        'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.75}});
    map.addLayer({id:'bi-bld-hl', type:'fill-extrusion', source:src, 'source-layer':'building', minzoom:13, filter:['==',['id'],-1],
      paint:{'fill-extrusion-color':dk ? '#d0596b' : '#8a1c2b','fill-extrusion-height':['coalesce',['get','render_height'],10],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.95}});
    map.addSource('zones', {type:'geojson', data:{type:'FeatureCollection', features:zoneFeatures()}});
    map.addLayer({id:'zones-ext', type:'fill-extrusion', source:'zones', layout:{visibility:'none'},
      paint:{'fill-extrusion-color':colorExpr(), 'fill-extrusion-height':['*',['-',['get','med'], dom()[0] - 1500], .3], 'fill-extrusion-opacity':.84}});
    map.addLayer({id:'zones-line', type:'line', source:'zones', paint:{'line-color':dk ? 'rgba(243,238,228,.3)' : 'rgba(21,34,56,.35)','line-width':1}});
    map.addSource('zones-pt', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
    map.addLayer({id:'zones-lbl', type:'symbol', source:'zones-pt', layout:{visibility:'none','text-field':['get','lbl'],'text-size':['case',['==',['get','big'],1],13,11],'text-font':['Noto Sans Bold'],'text-allow-overlap':false},
      paint:{'text-color':dk ? '#f3eee4' : '#152238','text-halo-color':dk ? 'rgba(0,0,0,.8)' : 'rgba(255,255,255,.92)','text-halo-width':1.6}});
    if(overlay) try{ map.removeControl(overlay); }catch(e){}
    overlay = new deck.MapboxOverlay({interleaved:true, layers:layers()});
    map.addControl(overlay);
    updateZones();
    if(!started){ started = true; intro(); } else setMode(mode, true);
  });
  map.on('mousemove', 'bi-bld', e => { if(mode !== 'bat') return; const f = e.features && e.features[0]; if(f && f.id != null && f.id !== hoverBld){ hoverBld = f.id; map.setFilter('bi-bld-hl', ['==',['id'], f.id]); } map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'bi-bld', () => { map.setFilter('bi-bld-hl', ['==',['id'],-1]); hoverBld = null; map.getCanvas().style.cursor = ''; });
  map.on('click', 'bi-bld', e => { if(mode !== 'bat') return; const {lng, lat} = e.lngLat;
    setTimeout(() => { if(!fiche.isOpen || Date.now() - fiche.at > 300) reverse(lng, lat); }, 30); });
  map.on('click', 'zones-ext', e => { if(mode !== 'arr') return; flyZone(e.features[0].properties.code); });
  map.on('zoom', () => {
    const z = map.getZoom();
    if(mode === 'hex' && z > 15.2){ autoBat = true; setMode('bat', true); }
    else if(mode === 'bat' && autoBat && z < 14.6){ autoBat = false; setMode('hex', true); }
  });
  map.on('zoomend', () => { const r = radiusFor(map.getZoom()); if(r !== hexR){ hexR = r; if(mode === 'hex') overlay.setProps({layers: layers()}); } });
  ['dragstart','wheel','touchstart','mousedown'].forEach(ev => map.on(ev, () => { orbit = false; if(touring && ev !== 'wheel') stopTour(); }));
}
function centroid(f){ const c = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]; let x=0,y=0; c.forEach(p=>{x+=p[0];y+=p[1]}); return [x/c.length, y/c.length]; }

function intro(){
  map.flyTo({...HOME, duration:4200, curve:1.2, essential:true});
  setTimeout(() => { hexScale = 1.6; overlay.setProps({layers: layers()}); }, 900);
  const rot = () => { if(!orbit || touring) return; map.rotateTo(map.getBearing() + 12, {duration:6000, easing:t=>t}); };
  map.once('moveend', () => { rot(); map.on('moveend', () => orbit && !touring && rot()); });
}

function setMode(m, noFly){
  mode = m;
  $$('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  vis('zones-ext', m === 'arr'); vis('zones-lbl', m === 'arr');
  map.setPaintProperty('bi-bld', 'fill-extrusion-opacity', m === 'bat' ? .9 : m === 'arr' ? 0 : .7);
  $('#tip').style.display = 'none';
  if(!noFly && m === 'bat' && map.getZoom() < 15) map.flyTo({center:map.getCenter(), zoom:16, pitch:62, duration:2200});
  if(!noFly && m !== 'bat' && map.getZoom() > 14.5) map.flyTo({...(banOn ? WIDE : HOME), bearing:map.getBearing(), duration:2200});
  if(m === 'hex'){ hexScale = 0; overlay.setProps({layers: layers()}); setTimeout(() => { hexScale = 1.6; overlay.setProps({layers: layers()}); }, 60); } else overlay.setProps({layers: layers()});
}

const pctFG = ar => { const d = D.arr[ar].dpe, t = Object.values(d).reduce((a,b)=>a+b,0); return Math.round(((d.F||0)+(d.G||0)) / t * 100); };
function zoneStats(code){
  const l = filtered().filter(s => s.c === code).map(s => s.p / s.s);
  return {med: l.length >= 5 ? Math.round(BI.median(l)) : (code.startsWith('751') ? D.arr[+code.slice(3)].med : (BAN && BAN.zones[code] ? BAN.zones[code].med : 0)), n: l.length};
}
function flyZone(code){
  const f = zoneFeatures().find(x => x.properties.code === code); if(!f) return;
  const st = zoneStats(code), ar = f.properties.ar;
  map.flyTo({center:centroid(f), zoom:ar ? 14 : 13.4, pitch:60, bearing:map.getBearing() - 40, duration:3000});
  BI.toast({ic:'📍', html:`<b>${ar ? BI.sc.ord(ar) + ' arrondissement' : BI.esc(f.properties.nom)}</b> · ${BI.fmt(st.med)} €/m²`, sub:`${BI.fmt(st.n)} ventes · ${perLabel()}${ar ? ' · ' + pctFG(ar) + ' % de DPE F ou G' : ''}`, kind:'news'});
}
const flyArr = ar => flyZone('751' + String(ar).padStart(2,'0'));

/* ---------- période ---------- */
const perLabel = () => m0 === 0 && m1 === MONTHS - 1 ? '2022 à 2025' : (m0 === m1 ? monthLabel(m0) : monthLabel(m0) + ' → ' + monthLabel(m1));
let perTimer;
function setPeriod(a, b, now){
  m0 = Math.max(0, Math.min(a, b)); m1 = Math.min(MONTHS - 1, Math.max(a, b));
  $('#d0').value = m0; $('#d1').value = m1;
  $('#per-v').textContent = perLabel();
  $('#dual').style.setProperty('--a', (m0 / (MONTHS - 1) * 100) + '%'); $('#dual').style.setProperty('--b', (m1 / (MONTHS - 1) * 100) + '%');
  $$('#per-presets button[data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === presetOf()));
  clearTimeout(perTimer); perTimer = setTimeout(refresh, now ? 0 : 160);
}
function presetOf(){ if(m0 === 0 && m1 === MONTHS - 1) return 'all'; if(m0 === 36 && m1 === 47) return '2025'; if(m0 === 24 && m1 === 35) return '2024'; if(m0 === 12 && m1 === 23) return '2023'; return ''; }
function togglePlay(){
  const btn = $('#play');
  if(playing){ clearInterval(playing); playing = null; btn.classList.remove('on'); btn.textContent = '▶ Lecture'; return; }
  btn.classList.add('on'); btn.textContent = '❚❚ Pause';
  let a = 0; setPeriod(0, 5, true);
  playing = setInterval(() => { a += 1; if(a + 5 > MONTHS - 1){ togglePlay(); setPeriod(0, MONTHS - 1, true); return; } setPeriod(a, a + 5, true); }, 850);
}

/* ---------- proche banlieue (92, 93, 94) ---------- */
function loadBanlieue(){
  if(BAN) return Promise.resolve();
  if(banLoading) return banLoading;
  BI.toast({ic:'⏳', html:'<b>Chargement de la proche banlieue</b>', sub:'135 531 ventes DVF dans 122 communes'});
  return banLoading = new Promise((ok, ko) => {
    const sc = document.createElement('script'); sc.src = 'data-banlieue.js?v=4';
    sc.onload = () => { const B = window.BASE_BANLIEUE; BAN = {rows: decode(B.data), zones: B.zones, geo: B.geo}; ok(); };
    sc.onerror = ko; document.body.appendChild(sc);
  });
}
async function setBanlieue(on){
  $('#ban').checked = on;
  if(on){ try{ await loadBanlieue(); }catch(e){ BI.toast({ic:'⚠️', html:'Impossible de charger la banlieue', kind:'warn'}); $('#ban').checked = false; return; } }
  banOn = on; ALL = on ? PARIS.concat(BAN.rows) : PARIS;
  BI.domain = on ? [4000, 14500] : [7500, 14500];
  $('.legend .lbl').innerHTML = `<span>${BI.fmt(dom()[0])} €</span><span>€/m²</span><span>${BI.fmt(dom()[1])} €</span>`;
  refresh();
  if(map && !fiche.isOpen) map.flyTo({...(on ? WIDE : HOME), duration:2600});
  if(on) BI.toast({ic:'🗺️', html:'<b>Paris et petite couronne</b>', sub:'Hauts-de-Seine, Seine-Saint-Denis, Val-de-Marne', kind:'news'});
}

/* ---------- visite guidée ---------- */
const STOPS = [
  {c:[2.2945,48.8584], z:16.1, b:-30, p:66, t:'Champ-de-Mars, 7e', ar:7},
  {c:[2.3376,48.8606], z:16, b:30, p:64, t:'Louvre, 1er', ar:1},
  {c:[2.3622,48.8573], z:16.3, b:80, p:66, t:'Le Marais, 3e et 4e', ar:4},
  {c:[2.3700,48.8530], z:16.2, b:140, p:64, t:'Bastille, 11e', ar:11},
  {c:[2.3431,48.8867], z:16.1, b:200, p:68, t:'Montmartre, 18e', ar:18},
  {c:[2.3826,48.8807], z:15.8, b:250, p:64, t:'Buttes-Chaumont, 19e', ar:19},
  {...HOME, c:HOME.center, z:12.3, b:-17, p:58, t:'Tout Paris', ar:0},
];
let tourTimer = null, tourI = 0;
function startTour(){
  touring = true; orbit = false; tourI = 0; $('#tour').classList.add('on'); $('#tour span').textContent = 'Arrêter';
  $('#hero').classList.add('min'); if(mode === 'arr') setMode('hex');
  const step = () => {
    if(!touring) return;
    const s = STOPS[tourI % STOPS.length];
    map.flyTo({center:s.c, zoom:s.z, bearing:s.b, pitch:s.p, duration:5200, curve:1.5, essential:true});
    if(s.ar){ const st = zoneStats('751' + String(s.ar).padStart(2,'0')); BI.toast({ic:'🎬', html:`<b>${s.t}</b> · ${BI.fmt(st.med)} €/m² médian`, sub:`${BI.fmt(st.n)} ventes · ${perLabel()} · ${pctFG(s.ar)} % de passoires F/G`, kind:'news'}); }
    tourI++;
    if(tourI > STOPS.length){ stopTour(); return; }
    tourTimer = setTimeout(step, 7600);
  };
  step();
}
function stopTour(){ touring = false; clearTimeout(tourTimer); $('#tour').classList.remove('on'); $('#tour span').textContent = 'Visite guidée'; }

/* ---------- recherche adresse (BAN) ---------- */
let sugg = [], si = -1, qTimer;
const inZone = code => /^(751|92|93|94)/.test(String(code));
async function geocode(q){
  const urls = [`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=10&lat=48.8566&lon=2.3522`, `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q)}&limit=10&lat=48.8566&lon=2.3522`];
  for(const u of urls){ try{ const r = await fetch(u); if(r.ok){ const j = await r.json(); return j.features.filter(f => inZone(f.properties.citycode)).slice(0,5); } }catch(e){} }
  return [];
}
async function reverse(lon, lat){
  let label = 'Immeuble', cp = nearest(lon, lat).cp;
  for(const u of [`https://api-adresse.data.gouv.fr/reverse/?lon=${lon}&lat=${lat}`, `https://data.geopf.fr/geocodage/reverse?lon=${lon}&lat=${lat}`]){
    try{ const r = await fetch(u); if(r.ok){ const j = await r.json(); const f = j.features[0]; if(f){ label = f.properties.label; cp = f.properties.postcode || cp; lon = f.geometry.coordinates[0]; lat = f.geometry.coordinates[1]; } break; } }catch(e){}
  }
  openFiche({lon, lat, label, cp});
}
function nearest(lon, lat){ let b = null, bd = 1e9; for(let i = 0; i < ALL.length; i += 5){ const d = BI.dist(lon, lat, ALL[i].x, ALL[i].y); if(d < bd){ bd = d; b = ALL[i]; } } return b || {cp:'75001', c:'75101'}; }
function showSugg(){
  const ul = $('#sugg');
  ul.innerHTML = sugg.map((f,i) => `<li class="${i===si?'act':''}" data-i="${i}">${BI.esc(f.properties.name)}<small>${BI.esc(f.properties.postcode)} ${BI.esc(f.properties.city)}</small></li>`).join('');
  ul.classList.toggle('on', sugg.length > 0);
}
async function chooseSugg(f){
  $('#sugg').classList.remove('on'); $('#q').value = f.properties.label;
  if(!String(f.properties.citycode).startsWith('75') && !banOn) await setBanlieue(true);
  flyFiche(f.geometry.coordinates[0], f.geometry.coordinates[1], f.properties.label, f.properties.postcode);
}
async function searchText(q){ const r = await geocode(q); if(r[0]) chooseSugg(r[0]); else BI.toast({ic:'🤔', html:'Adresse introuvable à Paris ou en petite couronne', kind:'warn'}); }
function flyFiche(lon, lat, label, cp){
  stopTour(); orbit = false; if(mode !== 'bat') setMode('bat', true);
  map.flyTo({center:[lon, lat], zoom:17, pitch:64, bearing:map.getBearing() + 25, duration:2600, offset: innerWidth > 820 ? [-180, 0] : [0, -140]});
  if(label) openFiche({lon, lat, label, cp}); else reverse(lon, lat);
}

/* ---------- fiche logement ---------- */
const fiche = {isOpen:false, at:0, cur:null};
async function openFiche(o){
  fiche.isOpen = true; fiche.at = Date.now(); fiche.cur = o;
  $('#hero').classList.add('min');
  if(pinMarker) pinMarker.remove();
  const el = document.createElement('div'); el.style.cssText = 'width:18px;height:18px;border-radius:50%;background:#8a1c2b;border:3px solid #fff;box-shadow:0 0 0 6px rgba(138,28,43,.3),0 6px 20px rgba(0,0,0,.4)';
  pinMarker = new maplibregl.Marker({element:el}).setLngLat([o.lon, o.lat]).addTo(map);
  const nb = nearest(o.lon, o.lat), cp = o.cp || nb.cp, code = nb.c, isParis = code.startsWith('751'), ar = isParis ? +code.slice(3) : 0;
  const zLong = isParis ? BI.sc.ord(ar) + ' arrondissement' : zoneName(code), zShort = isParis ? BI.sc.ord(ar) + ' arr.' : zoneName(code);
  const id = BI.idFor(cp, o.label.toLowerCase().replace(/\s+/g,' '));
  const bld = ALL.filter(s => BI.dist(o.lon, o.lat, s.x, s.y) < 32).sort((a,b) => b.t - a.t);
  const recent = s => s.t >= monthStart(MONTHS - 24);
  const near = ALL.filter(s => recent(s) && BI.dist(o.lon, o.lat, s.x, s.y) < 320);
  const zmed = isParis ? D.arr[ar].med : ((BAN && BAN.zones[code]) ? BAN.zones[code].med : BI.median(near.map(s => s.p / s.s)));
  const pmNear = BI.median(near.map(s => s.p / s.s)) || zmed;
  const pmBld = bld.length ? BI.median(bld.slice(0, 6).map(s => s.p / s.s)) : 0;
  const pm = pmBld ? (pmBld * .5 + pmNear * .5) : pmNear;
  const name = o.label.replace(/\s\d{5}\s.*$/, '');
  $('#fiche-body').innerHTML = `
    <span class="f-id">◆ ${id}</span>
    <div class="f-addr">${BI.esc(name)}</div>
    <div class="f-sub">${BI.esc(zLong)} · ${bld.length} vente${bld.length>1?'s':''} DVF dans l’immeuble depuis 2022 · <span id="dpe-count">DPE…</span></div>
    <div id="badge"></div>
    <div class="est">
      <small>Estimation Base Immo</small>
      <div class="v" id="est-v">…</div>
      <div class="rg" id="est-rg"></div>
      <div class="surf"><span>Surface</span><input type="range" id="surf" min="12" max="160" value="45" aria-label="Surface"><b id="surf-v">45 m²</b></div>
    </div>
    <div class="grid2">
      <div class="cell"><small>€/m² immeuble</small><b>${pmBld ? BI.fmt(pmBld) + ' €' : 'n.c.'}</b></div>
      <div class="cell"><small>€/m² rayon 300 m</small><b>${BI.fmt(pmNear)} €</b></div>
      <div class="cell"><small>€/m² ${BI.esc(zShort)} (2025)</small><b>${BI.fmt(zmed)} €</b></div>
      <div class="cell"><small>Écart au secteur</small><b style="color:${pm > zmed ? 'var(--warn)' : 'var(--ok)'}">${pm > zmed ? '+' : ''}${Math.round((pm / zmed - 1) * 100)} %</b></div>
    </div>
    <div class="blk"><h4>Diagnostic de performance énergétique <span>ADEME, en direct</span></h4><div id="dpe-blk"><div class="loading"><i></i><i></i><i></i> Interrogation de la base DPE…</div></div></div>
    <div class="blk"><h4>Historique des ventes <span>DVF 2022 à 2025</span></h4>${histHtml(bld)}</div>
    <div class="blk"><h4>Travaux, charges et diagnostics <span>Abonnés</span></h4>${lockHtml(id)}</div>
    <div class="src">Sources : DVF 2022 à 2025 (DGFiP), DPE ADEME, Base Adresse Nationale. Estimation indicative sur les ventes des deux dernières années.</div>
    <div class="f-actions"><button class="btn alt" id="f-follow">☆ Suivre</button><a class="btn" href="#/abonnement?plan=part&opt=rapport">Rapport complet 9 €</a></div>`;
  $('#fiche').classList.add('open');
  const surf = $('#surf');
  let dpeAdj = 1;
  const upd = () => { const s = +surf.value, v = pm * s * dpeAdj; $('#surf-v').textContent = s + ' m²'; $('#est-v').textContent = BI.eur(Math.round(v / 1000) * 1000); $('#est-rg').textContent = `Fourchette ${BI.keur(v * .93)} à ${BI.keur(v * 1.07)} · ${BI.fmt(pm * dpeAdj)} €/m²`; };
  surf.oninput = upd;
  if(bld.length) surf.value = Math.round(BI.median(bld.map(s => s.s)));
  upd();
  $('#f-follow').onclick = () => {
    BI.follow({id, label:name, cp, ar, lon:o.lon, lat:o.lat, est: Math.round(pm * +surf.value * dpeAdj), surf:+surf.value, dpe: fiche.dpe || null, t: Date.now()});
    $('#f-follow').textContent = '★ Suivi';
    BI.user() ? BI.toast({ic:'⭐', html:'<b>Bien ajouté à votre espace</b>', sub:'Vous recevrez les alertes de prix et de DPE', kind:'sale'})
             : BI.toast({ic:'⭐', html:'<b>Bien enregistré</b>', sub:'Abonnez-vous pour recevoir les alertes de prix', kind:'info'});
  };
  const dpe = await fetchDpe(o.lon, o.lat);
  if(fiche.cur !== o) return;
  fiche.dpe = dpe[0] ? dpe[0].etiquette_dpe : null;
  $('#dpe-count').textContent = dpe.length + ' DPE';
  if(dpe[0]){
    dpeAdj = {A:1.06,B:1.04,C:1.02,D:1,E:.98,F:.95,G:.91}[dpe[0].etiquette_dpe] || 1;
    if(!bld.length && dpe[0].surface_habitable_logement) surf.value = Math.round(dpe[0].surface_habitable_logement);
    upd();
  }
  $('#dpe-blk').innerHTML = dpeHtml(dpe);
  $('#badge').innerHTML = bld.length && dpe.length ? '<span class="badge-v">✓ Fiche croisée DVF + DPE</span>' : '<span class="badge-v part">◐ Fiche partielle, vérification à demander</span>';
}
async function fetchDpe(lon, lat){
  const base = 'https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?size=40&select=etiquette_dpe,etiquette_ges,adresse_ban,annee_construction,surface_habitable_logement,conso_5_usages_par_m2_ep,date_etablissement_dpe,type_batiment';
  for(const extra of ['&sort=-date_etablissement_dpe', '']){
    try{ const r = await fetch(`${base}&geo_distance=${lon},${lat},40m${extra}`); if(r.ok){ const j = await r.json(); return j.results.sort((a,b) => a.date_etablissement_dpe < b.date_etablissement_dpe ? 1 : -1); } }catch(e){}
  }
  return [];
}
function dpeHtml(l){
  if(!l.length) return '<div class="dpe-info">Aucun DPE trouvé à cette adresse dans la base ADEME. Base Immo peut le demander au diagnostiqueur.</div>';
  const d = l[0], cnt = {}; l.forEach(x => cnt[x.etiquette_dpe] = (cnt[x.etiquette_dpe] || 0) + 1);
  const w = {A:38,B:48,C:58,D:68,E:78,F:88,G:98};
  const scale = 'ABCDEFG'.split('').map(k => `<div style="width:${w[k]}%;background:${BI.DPEC[k]}" class="${k===d.etiquette_dpe?'on':''}" data-v="${k===d.etiquette_dpe ? Math.round(d.conso_5_usages_par_m2_ep||0)+' kWh/m²' : ''}">${k}</div>`).join('');
  const alert = d.etiquette_dpe === 'G' ? '<div class="alert">⚠️ Classé G : interdit à la location depuis le 1er janvier 2025.</div>'
    : d.etiquette_dpe === 'F' ? '<div class="alert">⚠️ Classé F : interdit à la location à partir de 2028.</div>'
    : '<div class="alert ok">✓ Louable sans contrainte DPE à ce jour.</div>';
  return `<div class="dpe-wrap"><div class="dpe-scale">${scale}</div>
    <div class="dpe-info">Dernier DPE<br><b>${BI.date(d.date_etablissement_dpe)}</b><br><br>Construit en <b>${d.annee_construction || 'n.c.'}</b><br>Surface <b>${d.surface_habitable_logement ? Math.round(d.surface_habitable_logement) + ' m²' : 'n.c.'}</b><br>GES <b>${d.etiquette_ges || 'n.c.'}</b></div></div>
    <div class="dpe-info" style="margin-top:12px">${l.length} DPE dans l’immeuble : ${'ABCDEFG'.split('').filter(k=>cnt[k]).map(k => `<span class="dpe-pill" style="background:${BI.DPEC[k]}">${k}</span> ${cnt[k]}`).join(' &nbsp;')}</div>${alert}`;
}
function histHtml(l){
  if(!l.length) return '<div class="dpe-info">Aucune vente d’appartement enregistrée depuis 2022 dans cet immeuble.</div>';
  const pts = [...l].reverse().map(s => s.p / s.s), mn = Math.min(...pts) * .97, mx = Math.max(...pts) * 1.03;
  const xy = pts.map((v,i) => [pts.length === 1 ? 150 : i / (pts.length - 1) * 300, 64 - (v - mn) / (mx - mn || 1) * 56]);
  const path = xy.map((p,i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const spark = `<svg class="spark" viewBox="0 0 300 70" preserveAspectRatio="none"><defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>${pts.length > 1 ? `<path d="${path} L300 70 L0 70Z" fill="url(#sg)"/><path d="${path}" style="stroke:var(--acc)" stroke-width="2" fill="none"/>` : ''}${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" style="fill:var(--card);stroke:var(--acc)" stroke-width="2"/>`).join('')}</svg>`;
  return spark + '<ul class="hist">' + l.slice(0,10).map(s => `<li><span>${BI.date(dayISO(s.t))} · ${s.r} p. · ${s.s} m²</span><b>${BI.eur(s.p)}</b></li>`).join('') + '</ul>';
}
function lockHtml(id){
  const h = BI.hash(id), y = 2008 + h % 15;
  const inner = `<ul class="hist"><li><span>Ravalement de façade</span><b>${y}</b></li><li><span>Charges de copropriété</span><b>${180 + h % 260} €/mois</b></li><li><span>Amiante / plomb</span><b>${h % 3 ? 'Négatif' : 'Repérage fait'}</b></li><li><span>Statut du logement</span><b>${['Occupé','Loué','En vente'][h % 3]}</b></li></ul>`;
  return BI.user() ? inner + '<div class="src">Valeurs d’exemple pour la démo.</div>'
    : `<div class="lock"><div class="blur">${inner}</div><div class="lk"><div>🔒 Réservé aux abonnés<br><a class="btn" style="margin-top:10px;padding:9px 14px" href="#/abonnement">Débloquer dès 20 €/mois</a></div></div></div>`;
}
function closeFiche(){ $('#fiche').classList.remove('open'); fiche.isOpen = false; fiche.cur = null; if(pinMarker){ pinMarker.remove(); pinMarker = null; } }

/* ---------- KPI et sections ---------- */
function count(el, to, dur = 900){
  const from = +(el.dataset.v || 0); el.dataset.v = to; const t0 = performance.now();
  const f = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = BI.fmt(from + (to - from) * e); if(k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function updateKpis(){ const f = filtered(); count($('#k-n'), f.length); count($('#k-med'), BI.median(f.map(s => s.p / s.s))); }

function sections(){
  const arr = Object.entries(D.arr).map(([a,v]) => ({a:+a, ...v})).sort((x,y) => y.med - x.med), max = arr[0].med;
  $('#rank').innerHTML = arr.map(r => `<div class="rk" data-ar="${r.a}" data-reveal><span class="n">${BI.sc.ord(r.a)}</span><div><div class="b" data-w="${(r.med / max * 100).toFixed(1)}" style="background:linear-gradient(90deg,${BI.rgb(BI.colorScale(r.med - 1200))},${BI.rgb(BI.colorScale(r.med))})"><span>${BI.fmt(r.n)} ventes</span></div></div><span class="v">${BI.fmt(r.med)} €</span></div>`).join('');
  $$('.rk').forEach(el => el.onclick = () => { location.hash = '#/'; document.getElementById('carte').scrollIntoView({behavior:'smooth'}); if(mode === 'bat') setMode('hex'); setTimeout(() => flyArr(+el.dataset.ar), 500); });
  const order = Object.entries(D.arr).map(([a,v]) => ({a:+a, ...v, fg:pctFG(+a)})).sort((x,y) => y.fg - x.fg);
  $('#dpe-grid').innerHTML = order.map(r => { const t = Object.values(r.dpe).reduce((a,b)=>a+b,0);
    return `<div class="dg" data-reveal><div class="dg-h"><b>${BI.sc.ord(r.a)}</b><span><span class="fg">${r.fg} %</span> F ou G · ${BI.fmt(t)} DPE</span></div><div class="dg-bar">${'ABCDEFG'.split('').map(k => `<i style="background:${BI.DPEC[k]}" data-w="${((r.dpe[k]||0)/t*100).toFixed(2)}"></i>`).join('')}</div></div>`; }).join('');
  $('#offers').innerHTML = Object.values(BI.PLANS).map(p => `<div class="offer ${p.k==='agence'?'feat':''}" data-reveal>${p.k==='agence'?'<span class="tag">Le plus choisi</span>':''}<h3>${p.nom}</h3><div class="price">${p.prix} €<small>/mois</small></div><ul><li>${p.desc}</li>${p.opts.map(o => `<li>${o[1]} : option 9 €</li>`).join('')}</ul><a class="btn" href="#/abonnement?plan=${p.k}">Choisir cette offre</a></div>`).join('');
  const team = [['victoire','Victoire de Cavel','Direction générale'],['clemence','Clémence Coisnon','Responsable commercial et marketing'],['jawad','Jawad Assimbra Zekri','Finance, administration et conformité'],['alec','Alec Djikpa','Responsable technique, CTO'],['alexis','Alexis De Oliveira Asslouni','Partenariats professionnels'],['paul','Paul de Tournemire','Produit et vérification des données']];
  $('#team').innerHTML = team.map(([f,n,r]) => `<div class="mb" data-reveal><img src="assets/team/${f}.jpg" alt="${n}" loading="lazy"><div><b>${n}</b><span>${r}</span></div></div>`).join('');
  const values = [['Communication et respect','Des échanges clairs, bienveillants et sans discrimination.'],['Engagement et assiduité','Présence, ponctualité et implication constante.'],['Esprit d’équipe','Une collaboration harmonieuse et une répartition équitable des tâches.'],['Confidentialité','La protection des données et le respect des informations sensibles.'],['Professionnalisme','Un langage adapté, une tenue soignée et le respect des attentes.'],['Responsabilité','Des sanctions en cas de manquement aux règles établies.']];
  $('#values').innerHTML = values.map(([h,p]) => `<div class="value" data-reveal><h3>${h}</h3><p>${p}</p></div>`).join('');
  const Y = '<span class="y">Oui</span>', P = '<span class="p">En partie</span>', N = '<span class="n">Non</span>';
  const cmp = [['Une fiche par logement',Y,P,N,N,N],['Historique des prix',Y,Y,N,N,P],['DPE et diagnostics',Y,P,P,P,N],['Historique des travaux',Y,N,N,N,N],['Informations vérifiées',Y,P,N,N,N]];
  $('#cmp').innerHTML = '<tr><th></th><th class="us">Base Immo</th><th>Pappers Immo</th><th>Leboncoin</th><th>SeLoger</th><th>MeilleursAgents</th></tr>' + cmp.map(r => `<tr>${r.map((c,i) => `<td class="${i===1?'us':''}">${c}</td>`).join('')}</tr>`).join('');
  const personas = [['JM','Julien Moreau','Agent immobilier indépendant, 38 ans','Je montre la fiche Base Immo dès le rendez-vous vendeur : mon estimation est argumentée et le mandat se signe plus vite.'],['PD','Philippe Durand','Bailleur, 54 ans','Les alertes DPE m’ont évité de découvrir trop tard qu’un de mes logements allait sortir du marché locatif.'],['CB','Camille Berger','Primo-accédante, 29 ans','J’ai vu l’historique des prix et le DPE avant la visite : j’ai pu négocier sereinement, sans mauvaise surprise.']];
  $('#personas').innerHTML = personas.map(([i,n,r,q]) => `<div class="persona" data-reveal><div class="st">★★★★★</div><p>${q}</p><div class="who"><span class="av">${i}</span><span><b>${n}</b><small>${r} · persona illustratif</small></span></div></div>`).join('');
  const bros = [['base-immo-particuliers','facade-1','Particuliers','L’étude d’un bien, avant toute décision.','Plaquette Particuliers'],['base-immo-agences','facade-2','Agents immobiliers','L’étude du bien, au service du mandat.','Plaquette Agences'],['base-immo-bailleurs','facade-3','Bailleurs et SCI','Votre patrimoine, documenté et suivi.','Plaquette Bailleurs'],['base-immo-presentation','facade-2','Partenaires et investisseurs','Marché, modèle et plan financier.','Dossier de présentation'],['base-immo-cartes','facade-1','L’équipe','Nos cartes de visite, prêtes à imprimer.','Cartes de visite']];
  $('#brochures').innerHTML = bros.map(([f,ph,k,t,l]) => `<a class="bro" href="brochures/${f}.pdf" download data-reveal><div class="bro-cv"><img class="bl" src="assets/logo.svg" alt=""><div class="ph" style="background-image:url(assets/photos/${ph}.jpg)"></div><small>${k}</small><b>${t}</b></div><div class="bro-ft"><span>${l} · PDF</span><em>↓</em></div></a>`).join('');
  const total = Object.values(D.arr).reduce((a,r) => a + Object.values(r.dpe).reduce((x,y)=>x+y,0), 0);
  const fg = Object.values(D.arr).reduce((a,r) => a + (r.dpe.F||0) + (r.dpe.G||0), 0);
  BI.PARIS_FG = Math.round(fg / total * 100);
  const io = new IntersectionObserver(es => es.forEach(e => { if(!e.isIntersecting) return; const el = e.target; el.classList.add('in'); $$('[data-w]', el).forEach(b => b.style.width = b.dataset.w + '%'); io.unobserve(el); }), {threshold:.15});
  $$('[data-reveal]').forEach(el => io.observe(el));
}

/* ---------- init ---------- */
BI.goHome = function(){
  stopTour(); closeFiche(); $('#hero').classList.remove('min'); $('#controls').classList.remove('open');
  window.scrollTo({top:0, behavior:'smooth'});
  if(map){ autoBat = false; if(mode !== 'hex') setMode('hex', true); map.flyTo({...(banOn ? WIDE : HOME), duration:2200}); }
};
BI.mapInit = function(){
  BI.domain = [7500, 14500];
  sections(); updateKpis();
  try{ initMap(); }catch(e){ console.error(e); $('#map').innerHTML = '<div style="display:grid;place-items:center;height:100%;color:#8c93a8">Carte 3D indisponible (WebGL ou réseau).</div>'; }
  $$('#mode button').forEach(b => b.onclick = () => { autoBat = false; setMode(b.dataset.m); });
  $$('#rooms button').forEach(b => b.onclick = () => { rooms = +b.dataset.r; $$('#rooms button').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  const bud = $('#budget');
  bud.oninput = () => { const v = +bud.value; budget = v >= 2000000 ? Infinity : v; $('#budget-v').textContent = budget === Infinity ? 'Illimité' : BI.keur(v); };
  bud.onchange = refresh;
  $('#d0').oninput = () => setPeriod(+$('#d0').value, +$('#d1').value);
  $('#d1').oninput = () => setPeriod(+$('#d0').value, +$('#d1').value);
  $$('#per-presets button[data-p]').forEach(b => b.onclick = () => { if(playing) togglePlay(); const p = b.dataset.p;
    if(p === 'all') setPeriod(0, MONTHS - 1, true); else if(p === '12') setPeriod(MONTHS - 12, MONTHS - 1, true); else { const y = +p - 2022; setPeriod(y * 12, y * 12 + 11, true); } });
  $('#play').onclick = togglePlay;
  $('#ban').onchange = e => setBanlieue(e.target.checked);
  setPeriod(0, MONTHS - 1, true);
  $('#tour').onclick = () => touring ? stopTour() : startTour();
  $('#reset').onclick = () => { stopTour(); closeFiche(); map.flyTo({...(banOn ? WIDE : HOME), duration:2400}); $('#hero').classList.remove('min'); };
  $('#close').onclick = closeFiche;
  $('#hero-min').onclick = () => $('#hero').classList.add('min');
  $('#ctrl-toggle').onclick = () => $('#controls').classList.toggle('open');
  const q = $('#q');
  q.oninput = () => { clearTimeout(qTimer); const v = q.value.trim(); if(v.length < 3){ sugg = []; showSugg(); return; } qTimer = setTimeout(async () => { sugg = await geocode(v); si = -1; showSugg(); }, 220); };
  q.onkeydown = e => {
    if(e.key === 'ArrowDown'){ si = Math.min(sugg.length - 1, si + 1); showSugg(); e.preventDefault(); }
    else if(e.key === 'ArrowUp'){ si = Math.max(0, si - 1); showSugg(); e.preventDefault(); }
    else if(e.key === 'Enter'){ if(sugg[si] || sugg[0]) chooseSugg(sugg[si] || sugg[0]); else searchText(q.value); }
    else if(e.key === 'Escape'){ sugg = []; showSugg(); }
  };
  $('#sugg').onclick = e => { const li = e.target.closest('li'); if(li) chooseSugg(sugg[+li.dataset.i]); };
  $$('.try button').forEach(b => b.onclick = () => { q.value = b.dataset.q; searchText(b.dataset.q); });
  BI.on('view', v => { if(v === 'site' && map) setTimeout(() => map.resize(), 50); });
  BI.on('theme', () => { if(map) map.setStyle(styleUrl(), {diff:false}); });
  BI.on('tick', t => { const el = $('#k-live'); if(el) el.textContent = BI.fmt(BI.sc.visitors(t)); });
  BI.on('user', () => { if(fiche.cur){ const o = fiche.cur; openFiche(o); } });
};
})();
