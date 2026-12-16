"""Génère les brochures commerciales Base Immo (HTML A4) puis les PDF via Chrome headless.
Usage : python3 brochures/build.py"""
import os, subprocess, html

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = open(os.path.join(HERE, '..', 'assets', 'logo.svg'), encoding='utf-8').read()
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

CSS = """
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font:10.5pt/1.5 'Noto Sans',sans-serif;color:#152238;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always}
.cover{background:#152238;color:#f6f2ea;padding:22mm 18mm}
.cover::before{content:'';position:absolute;width:160mm;height:160mm;right:-50mm;top:-40mm;border-radius:50%;background:radial-gradient(circle,rgba(138,28,43,.55),transparent 65%)}
.cover::after{content:'';position:absolute;width:140mm;height:140mm;left:-50mm;bottom:20mm;border-radius:50%;background:radial-gradient(circle,rgba(184,135,58,.25),transparent 65%)}
.cover>*{position:relative;z-index:1}
.brand{display:flex;align-items:center;gap:4mm;font:500 17pt 'Cormorant Garamond';letter-spacing:.24em}
.brand svg{width:13mm;height:15mm}
.brand b{color:#c9475a;font-weight:500}
.kicker{margin-top:38mm;font:600 9pt 'Noto Sans';letter-spacing:.25em;color:#d9b77e;text-transform:uppercase}
h1{font:600 38pt/1.05 'Cormorant Garamond';letter-spacing:-.03em;margin:5mm 0 6mm;max-width:150mm}
h1 em{font-style:italic;color:#e6c48f}
.lead{font-size:13pt;color:#b8bfd3;max-width:135mm}
.sky{position:absolute;left:18mm;right:18mm;bottom:58mm;height:62mm;display:flex;align-items:flex-end;gap:2.2mm}
.sky i{flex:1;border-radius:1.6mm 1.6mm 0 0;opacity:.95}
.stats{position:absolute;left:18mm;right:18mm;bottom:24mm;display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}
.stat{border:1px solid rgba(255,255,255,.16);border-radius:4mm;padding:5mm;background:rgba(255,255,255,.04)}
.stat b{display:block;font:600 24pt 'Cormorant Garamond';color:#e6c48f}
.stat span{font-size:8.5pt;color:#9aa1b6}
.foot{position:absolute;left:18mm;right:18mm;bottom:10mm;font-size:7.5pt;color:#7d849a;display:flex;justify-content:space-between}
.inner{padding:16mm 18mm}
.hdr{display:flex;justify-content:space-between;align-items:center;padding-bottom:5mm;border-bottom:1px solid #e6e8f0;margin-bottom:8mm}
.hdr .brand{font-size:12pt;color:#152238}.hdr .brand svg{width:9mm;height:9mm}
.hdr>span{font:600 8pt 'Noto Sans';letter-spacing:.18em;color:#8a1c2b;text-transform:uppercase}
h2{font:600 22pt/1.15 'Cormorant Garamond';letter-spacing:-.02em;margin-bottom:4mm}
h3{font:600 13pt 'Cormorant Garamond';margin-bottom:1.5mm}
.prob{display:grid;grid-template-columns:1.1fr 1fr;gap:7mm;margin-bottom:8mm}
.quote{background:#f4f2ff;border-left:1.5mm solid #7c5cff;border-radius:2mm;padding:5mm 6mm;font-size:10.5pt}
.quote b{font:700 22pt 'Space Grotesk';color:#7c5cff;display:block;line-height:1.1}
.promise{background:#07080d;color:#fff;border-radius:4mm;padding:6mm}
.promise small{font:700 7.5pt 'Space Grotesk';letter-spacing:.2em;color:#22d3ee}
.promise p{font:600 13pt/1.35 'Space Grotesk';margin-top:2mm}
.feats{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin-bottom:8mm}
.feat{border:1px solid #e6e8f0;border-radius:3.5mm;padding:5mm}
.feat .ic{width:9mm;height:9mm;border-radius:2.5mm;display:grid;place-items:center;font-size:13pt;margin-bottom:3mm;background:linear-gradient(135deg,#ece8ff,#dff9fd)}
.feat p{font-size:9.5pt;color:#535a70}
.price{display:grid;grid-template-columns:1fr 1.4fr;gap:6mm;align-items:stretch}
.pbox{border-radius:4mm;padding:6mm;color:#fff;background:linear-gradient(140deg,#7c5cff,#22d3ee)}
.pbox .v{font:700 34pt 'Space Grotesk';line-height:1}
.pbox .v small{font-size:11pt;font-weight:500}
.pbox p{margin-top:2mm;font-size:9.5pt;opacity:.92}
.opts{border:1px solid #e6e8f0;border-radius:4mm;padding:5mm 6mm}
.opts li{list-style:none;display:flex;justify-content:space-between;padding:2.2mm 0;border-bottom:1px solid #eef0f5;font-size:9.5pt}
.opts li:last-child{border:0}
.opts li b{font-family:'Space Grotesk'}
.cta{margin-top:8mm;display:flex;justify-content:space-between;align-items:center;background:#07080d;color:#fff;border-radius:4mm;padding:6mm 7mm}
.cta b{font:700 13pt 'Space Grotesk'}
.cta div{font-size:9pt;color:#b8bfd3;text-align:right}
.src{margin-top:4mm;font-size:7pt;color:#8a90a3}
.tbl{width:100%;border-collapse:collapse;font-size:9.5pt;margin:2mm 0 7mm}
.tbl th{text-align:left;font:600 8pt 'Noto Sans';color:#8a1c2b;letter-spacing:.1em;text-transform:uppercase;padding:2mm;border-bottom:1.5px solid #141826}
.tbl td{padding:2.4mm 2mm;border-bottom:1px solid #eef0f5}
.tbl td:not(:first-child),.tbl th:not(:first-child){text-align:right}
.circle{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-bottom:7mm}
.circle div{border-radius:3.5mm;padding:5mm;background:#f6f2ea;border-left:1.2mm solid #8a1c2b}
.circle b{font:600 9pt 'Noto Sans';letter-spacing:.16em;color:#8a1c2b}
.team{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;font-size:9pt}
.team div{border:1px solid #e6e8f0;border-radius:3mm;padding:3mm 4mm}
.team b{display:block;font:600 12pt 'Cormorant Garamond'}
.ask{display:flex;gap:5mm;margin-bottom:7mm}
.ask div{flex:1;border-radius:4mm;padding:5mm;background:#152238;color:#f6f2ea}
.ask b{display:block;font:600 26pt 'Cormorant Garamond';color:#e6c48f}
.ask span{font-size:8.5pt;color:#b8bfd3}
"""

FONTS = '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,600&family=Noto+Sans:wght@400;500;600&display=block" rel="stylesheet">'
CONTACT = '8 avenue de Messine, 75008 Paris · Baseimmo.sc@outlook.fr · 06 98 75 29 18'
SRC = 'Sources : DVF 2024 (DGFiP, data.gouv.fr), base DPE ADEME, enquête terrain Base Immo novembre 2026 (18 répondants). Document de projet d’école, KEDGE Business School Paris.'
SKY = [38,62,45,80,55,92,70,48,100,66,84,52,74,58,88,42,68,95,60,50,78,46]
COLS = ['#f1dfb8','#e3b46e','#d4823f','#c0473a','#9c1f36','#6d1240']

def brand(): return f'<div class="brand">{LOGO}<span>BASE <b>IMMO</b></span></div>'
def sky(): return '<div class="sky">' + ''.join(f'<i style="height:{h}%;background:linear-gradient(180deg,{COLS[i%6]},{COLS[(i+2)%6]}55)"></i>' for i,h in enumerate(SKY)) + '</div>'

def cover(kicker, title, lead, stats):
    st = ''.join(f'<div class="stat"><b>{v}</b><span>{l}</span></div>' for v,l in stats)
    return f'''<section class="page cover">{brand()}<div class="kicker">{kicker}</div><h1>{title}</h1><p class="lead">{lead}</p>{sky()}
    <div class="stats">{st}</div><div class="foot"><span>{CONTACT}</span><span>baseimmo.fr · démo</span></div></section>'''

def inner(tag, body):
    return f'<section class="page"><div class="inner"><div class="hdr">{brand()}<span>{tag}</span></div>{body}<p class="src">{SRC}</p></div></section>'

def segment(key, kicker, title, lead, stats, prob_stat, prob_txt, promise, feats, price, price_note, opts):
    f = ''.join(f'<div class="feat"><div class="ic">{ic}</div><h3>{h}</h3><p>{p}</p></div>' for ic,h,p in feats)
    o = ''.join(f'<li><span>{n}<br><small style="color:#8a90a3">{d}</small></span><b>9 €</b></li>' for n,d in opts)
    body = f'''<h2>Ce que le terrain nous a dit</h2>
      <div class="prob"><div class="quote"><b>{prob_stat}</b>{prob_txt}</div><div class="promise"><small>NOTRE PROMESSE</small><p>{promise}</p></div></div>
      <h2>Ce que Base Immo vous apporte</h2><div class="feats">{f}</div>
      <h2>Une offre simple</h2>
      <div class="price"><div class="pbox"><div class="v">{price}<small> /mois</small></div><p>{price_note}</p></div><ul class="opts">{o}</ul></div>
      <div class="cta"><b>Testez la carte 3D et votre première fiche.</b><div>{CONTACT}</div></div>'''
    return cover(kicker, title, lead, stats) + inner(kicker, body)

DOCS = {
 'base-immo-agences': ('Brochure Agences', segment('agence', 'Brochure Agences immobilières',
    'Des mandats mieux préparés, <em>des clients rassurés</em>.',
    'Une fiche complète et vérifiée pour chaque bien parisien, à montrer et à envoyer à vos clients. Vous gardez le conseil et la visite, nous apportons la donnée.',
    [('24 340','ventes DVF 2024 analysées à Paris'),('9 638 €','prix médian au m² à Paris'),('6 sur 7','agents butent sur des infos manquantes')],
    '3 sur 7', 'agents passent plus de 3 heures par bien à réunir les documents. Ils perdent du temps à chercher des informations qui devraient être disponibles.',
    'Un dossier complet et à jour pour chaque bien, avec les justificatifs consultables.',
    [('🗂️','Fiche prête à envoyer','Prix passés, DPE, diagnostics, travaux et charges réunis sur une seule page.'),('📍','Étude de prix du quartier','Les ventes réelles autour du bien pour estimer au juste prix et rentrer des mandats.'),('✅','Badge « bien vérifié »','Un indicateur de confiance qui rassure vendeurs et acheteurs.'),('🧊','Carte 3D de Paris','Une vitrine moderne pour vos rendez-vous vendeurs.')],
    '100 €', 'Par agence, sans engagement. Fiches illimitées pour toute l’équipe.',
    [('Fiche personnalisée','Aux couleurs de l’agence'),('Étude de prix du quartier','Ventes passées autour du bien'),('Vérification express','Fiche certifiée en 48 h')])),
 'base-immo-bailleurs': ('Brochure Bailleurs pro', segment('bailleur', 'Brochure Bailleurs professionnels',
    'Tout votre parc, <em>un dossier par logement</em>.',
    'Diagnostics, échéances DPE, travaux et documents locataires centralisés et sécurisés. Fini les dossiers éparpillés entre Excel et papier.',
    [('18 %','des DPE parisiens classés F ou G'),('2025','G interdit à la location (F en 2028)'),('3 sur 5','y passent plus de 10 h par mois')],
    '0 sur 5', 'bailleurs interrogés n’utilisent de logiciel de gestion : tout est éparpillé entre dossiers numériques, Excel et papier.',
    'Un dossier sécurisé par logement, avec le suivi des diagnostics et des échéances.',
    [('⚡','Alertes d’échéances DPE','Anticipez 2028 : chaque logement F ou G est repéré avec ses travaux à prévoir.'),('🔐','Documents sécurisés','Hébergement en France, accès contrôlé, conforme RGPD.'),('📑','Dossier locataire prêt','Tous les diagnostics réunis pour un nouveau bail en un clic.'),('📈','Valeur de votre parc','Estimation de chaque bien à partir des ventes réelles DVF.')],
    '170 €', 'Logements illimités, alertes d’échéances incluses.',
    [('Point DPE et travaux','Rester louable : G interdit, F en 2028'),('Dossier locataire','Diagnostics prêts pour un bail'),('Point sur les lois','DPE, encadrement des loyers')])),
 'base-immo-particuliers': ('Brochure Particuliers', segment('part', 'Guide Acheteurs et locataires',
    'Connaître l’histoire du logement <em>avant de visiter</em>.',
    'Prix réellement payés, DPE, travaux, charges : la carte d’identité du logement, pour décider en confiance et éviter les mauvaises surprises.',
    [('9 638 €','prix médian au m² à Paris'),('5 sur 6','font confiance au badge vérifié'),('20 €','par mois, sans engagement')],
    '3 sur 6', 'particuliers interrogés ont déjà eu peur de se faire avoir. Il leur manque surtout les travaux et l’historique des prix.',
    'Le passé du logement avant de visiter, avec le badge « bien vérifié ».',
    [('🔎','Recherche par adresse','Tapez une adresse, obtenez la fiche du logement en quelques secondes.'),('💶','Le juste prix','Estimation à partir des ventes réelles autour du bien.'),('🌡️','DPE en clair','L’étiquette, la consommation et ce qu’elle implique pour louer.'),('🔔','Alertes','Prévenu si le prix change ou si le bien revient en vente.')],
    '20 €', 'Fiches illimitées. Rapport complet d’un bien : 9 €.',
    [('Rapport complet','Travaux, historique des prix et charges'),('Comparateur de 3 biens','Prix au m², DPE, travaux côte à côte'),('Alerte sur un bien','Prix qui change, retour en vente')])),
}

def overview():
    body = '''<h2>Le cercle d’or de Base Immo</h2>
    <div class="circle"><div><b>POURQUOI</b><p>Connaître l’histoire du logement avant de s’engager. L’information est éparpillée entre syndics, notaires, agences et diagnostiqueurs.</p></div>
    <div><b>COMMENT</b><p>Une fiche unique par logement, vérifiée par les pros, qui reste après la vente. Les portails gardent l’audience, nous apportons la confiance.</p></div>
    <div><b>QUOI</b><p>La carte d’identité de chaque bien parisien : prix passés, DPE, diagnostics, travaux. Dès 20 €/mois.</p></div></div>
    <h2>Plan financier sur 3 ans</h2>
    <table class="tbl"><tr><th>k€</th><th>Année 1</th><th>Année 2</th><th>Année 3</th></tr>
    <tr><td>Chiffre d’affaires</td><td>203</td><td>497</td><td>929</td></tr><tr><td>Charges totales</td><td>196</td><td>491</td><td>596</td></tr>
    <tr><td><b>Résultat</b></td><td><b>+7</b></td><td><b>+5</b></td><td><b>+332</b></td></tr><tr><td>Clients payants (moyenne)</td><td>370</td><td>960</td><td>1 880</td></tr></table>
    <div class="ask"><div><span>Nous demandons</span><b>120 000 €</b><span>pour 10 à 15 % du capital</span></div><div><span>Seuil de rentabilité</span><b>195 k€</b><span>de CA annuel, atteint dès l’année 1</span></div><div><span>Marge sur coûts variables</span><b>92 %</b><span>modèle par abonnement</span></div></div>
    <h2>L’équipe</h2><div class="team">
    <div><b>Victoire de Cavel</b>Direction générale</div><div><b>Clémence Coisnon</b>Commercial et marketing</div><div><b>Jawad Assimbra Zekri</b>Finance, administration, conformité</div>
    <div><b>Alec Djikpa</b>Technique, CTO</div><div><b>Alexis De Oliveira Asslouni</b>Partenariats professionnels</div><div><b>Paul de Tournemire</b>Produit et vérification des données</div></div>'''
    return cover('Dossier de présentation', 'La carte d’identité de <em>chaque logement parisien</em>.',
      'Base Immo centralise en un seul endroit l’information aujourd’hui dispersée : historique des prix, DPE, diagnostics, travaux et statut de chaque bien.',
      [('949 000','ventes de logements anciens en France sur 12 mois'),('9 560 €','prix au m² à Paris (T2 2026)'),('0','acteur avec une fiche par logement')]) + inner('Dossier investisseurs', body)

DOCS['base-immo-presentation'] = ('Dossier de présentation', overview())

os.makedirs(os.path.join(HERE, 'src'), exist_ok=True)
# Les plaquettes Particuliers, Agences et Bailleurs sont celles de l'équipe (PDF fournis) : seul le dossier de présentation est généré ici.
for slug, (title, content) in [(k, v) for k, v in DOCS.items() if k == 'base-immo-presentation']:
    src = os.path.join(HERE, 'src', slug + '.html')
    open(src, 'w', encoding='utf-8').write(f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{html.escape(title)} · Base Immo</title>{FONTS}<style>{CSS}</style></head><body>{content}</body></html>')
    pdf = os.path.join(HERE, slug + '.pdf')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=6000', f'--print-to-pdf={pdf}', 'file://' + src], check=True, capture_output=True)
    print(slug, os.path.getsize(pdf) // 1024, 'Ko')
