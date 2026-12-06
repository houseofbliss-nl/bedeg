# CAHIER DES CHARGES — Refonte « style AUVAPER » sur Vapor Lane
Site : puffstorea420.shop (repo `D:\bedeg` → houseofbliss-nl/bedeg)
Dernière mise à jour : 2026-12-06

---

## 🎯 Objectif du projet
Quand quelqu'un entre sur puffstorea, il doit avoir **l'impression d'être sur auvaper.com** :
on reproduit la **mise en scène** (disposition, place des éléments, couleurs, polices,
effets, structure des sections) — **PAS le contenu**.

Règle d'or : on imite la **déco**, chacune avec **ses meubles à soi**.
→ ni les images, ni les textes, ni les logos, ni les marques d'auvaper. Tout est à nous.

## ✅ Décisions validées (utilisatrice)
- **Accent conservé : JAUNE OR `#FFC72C`** (au lieu de l'orange `#FFA113` d'auvaper).
  Fond noir `#0B0B0F` (déjà en place, étape couleurs validée et déployée).
- Polices à adopter : **Poppins** (corps) + **Montserrat** (titres) — celles d'auvaper.
- **Visuels / bannières / héros : fabriqués en PUR CODE** (fond noir + gros textes or,
  effet promo), zéro image importée. Claude s'occupe de les rendre propres.
- **Processus de travail** : 1 étape = 1 validation utilisatrice sur localhost.
  **AUCUN push avant la validation de la DERNIÈRE étape.** Mémoire mise à jour à
  chaque étape validée.

## ❌ Ce qu'on ne copie JAMAIS depuis auvaper
- Leurs images, bannières, photos produits
- Leurs textes publicitaires exacts
- Leur logo / nom de marque
- Les faux avis clients (pas de « What Others Say » inventé)
- Leurs produits / prix

---

## 📋 LES 10 ÉTAPES

| # | Étape | Contenu | Statut |
|---|-------|---------|--------|
| 1 | **Base graphique + Header** | Polices Poppins + Montserrat chargées partout, boutons carrés, header façon auvaper : bande d'annonce défilante en haut + logo + icônes user/panier/burger + menu top | ⏳ à faire |
| 2 | **Héro carrousel plein écran** | Grande bannière qui défile en haut, fabriquée en code (noir + or), titre Poppins 600 + sous-titre espacé + bouton or | ⏳ à faire |
| 3 | **Carrousel de catégories** | Tes catégories/marques en carrousel 4 par ligne, zoom au survol | ⏳ à faire |
| 4 | **Bannière promo (deal)** | Bloc promo Vapor Lane (ex. : min A$100, -10% crypto, livraison 30 min) avec liens | ⏳ à faire |
| 5 | **Blocs avantages** | Icône + titre + texte (Courier Delivery, Secure Payments, 100 % Authentic, Telegram Support) | ⏳ à faire |
| 6 | **Bannières CTA** | 2-3 grandes bannières d'appel façon auvaper (packages, marques…) | ⏳ à faire |
| 7 | **Bandeau défilant (ticker)** | Bande qui défile entre les sections | ⏳ à faire |
| 8 | **Cartes produit façon auvaper** | Zoom image au survol, boutons carrés, badges, prix, fond neutre | ⏳ à faire |
| 9 | **Page produit façon auvaper** | Disposition galerie + infos + bouton commander (à caler sur notre commande Telegram) | ⏳ à faire |
| 10 | **Footer façon auvaper + finitions** | Contact, newsletter, réseaux, warning ; espaces/grid, mobile, derniers détails | ⏳ à faire |

> 🔎 Avant les étapes 8 et 9, on ré-analyse d'abord les pages **liste produit** et
> **détail produit** d'auvaper pour en reproduire la disposition.

## 📦 DÉTAIL IMPORTANT — ÉTAPES 8 et 9 (cartes produit + page produit)

> Analysé sur les vraies pages auvaper.com (28/11). On reproduit la **disposition**,
> avec **nos produits, nos photos, nos prix, nos textes** à nous.

### Étape 8 — Les cartes produit (grille accueil et catalogue)
Structure d'une carte auvaper, qu'on reproduit à l'identique :
1. **Carte carrée** (image 1:1, `contain` — la photo tient entière sans être coupée)
2. Au survol → **zoom doux de l'image**
3. **Badge en bas à gauche** de la photo (ex. "Sold out", "-X%", "Promo")
4. **Titre produit** dessous
5. **Prix** : prix en **gras** + ancien prix **barré** (ex. `$69.00 AUD` + `$93.00 AUD`)
6. Bouton d'ajout discret (carré)

### Étape 9 — La page produit
Reproduction de la disposition d'auvaper (avec notre bouton Commander Telegram) :
1. **Fil d'Ariane** en haut : Accueil / Catégorie / Nom du produit
2. **Gauche : galerie de photos** (image principale + vignettes, agrandissable)
3. **Droite : colonne d'infos** collante :
   - **Titre** produit (gros)
   - **Prix** : prix actuel en gras + ancien prix barré + **« Save $XX »**
   - Ligne de séparation
   - **Quantité** (boutons − / +)
   - **Bouton Commander** (plein, façon auvaper) — relié à notre processus Telegram
   - **Description** produit dessous
4. Page responsive : la galerie passe au-dessus sur mobile

### ⭐ QUESTION STRUCTURANTE — regroupement des saveurs (décision pour l'étape 9)
**Constat à la source (06/12)** : chez nous chaque **saveur = une page produit** (~3052 pages :
marque → série → saveur). Chez auvaper : les jetables (IGET…) ont aussi **une page par saveur**
(`/products/strawberry-iget-one`…), mais leur thème possède le **système variantes/swatch**
(dans leur code : `productVariantImageURL`, `swatch-size`) : **une même page produit qui propose
plusieurs saveurs/options, avec les photos qui changent selon l'option choisie** —
c'est ce pattern-là que l'utilisatrice veut reproduire.

**Données chez nous (vérifié 06/12)** : nos 3052 variantes ont toutes `brand`, `series`, `specs.flavor`
et **une image par saveur** → regroupables en **671 familles** (marque+série) :
- 255 familles à 1 seule saveur (inchangées)
- ~416 familles à 2+ saveurs (une famille peut avoir jusqu'à 76 saveurs)

**Modèle retenu (provisoire, à valider à l'étape 9 AVANT de coder)** : **1 page produit par
famille** (marque+série) avec un **sélecteur de saveur** → la photo, le prix et le nom changent
selon la saveur choisie. Script de regroupement à la construction (aucune modif de la source).
➡️ Avant de coder l'étape 9 : **retourner sur auvaper**, repérer un produit à variantes réel
et relever à la source la forme exacte de son sélecteur (boutons, vignettes, comportement).

## 🚦 Déroulé
- Étape actuelle : **étape 0 — le cahier des charges lui-même** (validation utilisatrice).
- Une fois l'étape N validée → mettre la mémoire `bedeg-vaporlane-cahier-charges` à jour
  (statut ✓) → passer à l'étape N+1.
- Dernière étape validée → **push unique** sur GitHub main (auto-deploy Cloudflare).
