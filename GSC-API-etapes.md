# API Google Search Console — Vapor Lane (puffstorea420.shop)
Étapes pour créer l'app OAuth et me donner l'accès (soumission d'indexation automatique ~20 URL/jour).

**3 fichiers dans `D:\bedeg\scripts\` déjà prêts :**
- `gsc-auth-vaporlane.py` — autorisation (1 seule fois)
- `gsc-submit-vaporlane.py` — inspect + demande d'indexation (saute les URL déjà indexées)
- `gsc-report-vaporlane.py` — rapport 90 j (suivi J+3)

---

## ÉTAPE 1 — Créer l'app Google OAuth (10 min, à faire par vous)

1. Ouvrir **https://console.cloud.google.com** (connecté avec le compte qui a accès à la Search Console).
2. **Créer un projet** : nom = `vaporlane-api` → Create.
3. **Activer l'API** : menu ☰ → APIs & Services → **Library** → chercher **Search Console API** (alias « Webmaster Tools API ») → **Enable**.
4. **Écran de consentement** : APIs & Services → **OAuth consent screen** :
   - User type : **External** → Create.
   - *App name* : `vaporlane-api`  ·  *User support email* : votre email  ·  *Developer contact email* : votre email → Save.
   - (Si demandé) onglet **Test users** → **ADD USERS** → votre email GSC.
5. **Créer l'identifiant OAuth** : APIs & Services → **Credentials** → **+ Create credentials** → **OAuth client ID** :
   - Application type : **Desktop app**
   - Name : `vaporlane-api`
   - **Create** → une fenêtre affiche l'ID client → **Download JSON**.
6. **Le fichier téléchargé** s'appelle `client_secret_XXXXXXXX-xxx.apps.googleusercontent.com.json`.

## ÉTAPE 2 — Me donner le fichier (sans le poster publiquement)

- Déplacer / copier le JSON dans **`D:\bedeg\scripts\`** (n'importe quel nom commençant par `client_secret_`).
- ⚠️ Jamais committé : `.gitignore` de D:\bedeg l'exclut déjà (`client_secret_*.json`, `gsc-token*.json`).

## ÉTAPE 3 — Autorisation (1 seule fois, interactive)

Dans cette session, dites-moi « **lance l'auth GSC** » :
- Je lance `python scripts\gsc-auth-vaporlane.py`.
- Il faut **autoriser dans Chrome avec le compte GSC qui possède puffstorea420.shop** :
  soit vous tapez `! <URL>` (je vous la copie), soit je lance Chrome pour vous.
- Le script crée automatiquement `gsc-token-vaporlane.json` et affiche les propriétés accessibles.

Astuce si le login ne s'ouvre pas : ouvrir l'URL dans un onglet incognito ou fenêtre normale **déjà connectée** au bon compte Google.

## ÉTAPE 4 — On soumet

- Vérification 1 URL : `python scripts\gsc-submit-vaporlane.py --max 3`
- Jour 1 au complet : `python scripts\gsc-submit-vaporlane.py --day 1`
- Suivi : `python scripts\gsc-report-vaporlane.py`

**Règles T9 respectées par le script** : ne redemande pas les URL déjà indexées (verdict PASS → skip), ~20/jour max, resoumission sitemap 1× à faire manuellement dans GSC après le jour 1.
