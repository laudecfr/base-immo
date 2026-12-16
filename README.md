# Base Immo · démo (Groupe 8, KEDGE Paris)

Un « Zillow à la française » : la carte d'identité de chaque logement parisien, construite sur l'open data.

## Lancer la démo

```bash
cd base-immo-demo && python3 -m http.server 4370
```

Puis ouvrir http://localhost:4370 (une connexion internet est nécessaire pour le fond de carte, les polices, la recherche d'adresse et les DPE).

## Les 4 vues

| Vue | Adresse | Ce qu'on montre |
|---|---|---|
| Visiteur | `#/` | Carte 3D, recherche d'adresse, fiche logement, comment ça marche, classement, passoires DPE, comparatif, avis terrain, offres, plaquettes |
| Qui sommes-nous | `#/qui-sommes-nous` | Histoire, cercle d'or, équipe avec photos, valeurs, contact |
| Abonnement | `#/abonnement` | Tunnel en 4 étapes jusqu'au paiement **simulé** (aucun moyen de paiement demandé) |
| Abonné | `#/compte` | Biens suivis, alertes de prix et de DPE qui arrivent en direct |
| Admin | `#/admin` | MRR, CA du jour, abonnés, ventes en direct, carte des ventes, entonnoir, fil d'activité |

## Scénario de 30 minutes

Le même scénario tourne en boucle (graine fixe) : environ 65 abonnements, 36 options à 9 €, un gros contrat à 12:04 (5 agences, confettis), 3 résiliations, 2 paiements refusés, 11 actualités, 8 alertes abonné.

- L'horloge est partagée entre les onglets : ouvrez **la carte dans un onglet et l'admin dans un autre**, tout reste synchronisé.
- Un vrai passage par le tunnel d'abonnement apparaît instantanément dans l'admin (ligne « LIVE » + confettis).
- Une demande de démo (section Espace pro) arrive comme lead dans l'admin.
- Dans l'admin : vitesse ×1 / ×5 / ×20 et bouton pour relancer le scénario.

Déroulé conseillé pour la soutenance : Visite guidée → recherche « 14 rue Amelot » → fiche → abonnement → admin.

## Données réelles

- **DVF 2022 à 2025** (DGFiP, data.gouv.fr) : 113 119 ventes d'appartements à Paris (`data.js`) et 135 531 en petite couronne 92, 93, 94 (`data-banlieue.js`, chargé quand on coche « Proche banlieue »). Préparation : `python3 -I raw/prep2.py .`
- **Filtre de période** sur la carte (curseur double, raccourcis par année, bouton Lecture qui fait défiler une fenêtre de 6 mois) ; le relief des quartiers et communes se recalcule sur la période choisie
- **DPE ADEME** : répartition par arrondissement + interrogation **en direct** autour de chaque adresse
- **Base Adresse Nationale** : recherche et géocodage inverse en direct
- **Contours des arrondissements** (Ville de Paris), fond OpenFreeMap / OpenStreetMap

Les clients, ventes, actualités du scénario et les données « travaux / charges » de la fiche sont fictifs.

## Charte et thèmes

Charte « Identifié · Vérifié · Paris » (bordeaux #8a1c2b, marine #152238, crème), blason `assets/logo.svg`. Bouton lune/soleil dans l'en-tête : mode clair (par défaut) ou sombre, mémorisé dans le navigateur.

## Brochures

`brochures/` : plaquettes de l'équipe (Particuliers, Agences, Bailleurs), cartes de visite, et le dossier de présentation généré par `python3 brochures/build.py` (seul ce dernier est régénéré).

## Fichiers

`index.html`, `style.css`, `js/` (core, scenario, map, checkout, account, admin, main), `data.js`, `assets/logo.svg`, `raw/` (CSV sources DVF et DPE).
