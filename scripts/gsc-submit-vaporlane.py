# Demande d'indexation URL par URL pour Vapor Lane (equivalent inspecteur GSC "Demander l'indexation").
# Chaque appel inspect() = demande de crawl/indexation pour cette URL.
# Rege T9 : on saute les URLs DEJA INDEXEES (verdict PASS) -> pas de re-demande.
# Quota API ~2000 appels/jour ; rythme conseille ~20/jour -> 1.2s entre appels.
#
# Usage :
#   python gsc-submit-vaporlane.py                # jour 1 (par defaut) : se lit dans le fichier 50 URLs
#   python gsc-submit-vaporlane.py --day 2        # jour 2
#   python gsc-submit-vaporlane.py --max 10       # au max 10 URLs, quel que soit le jour
import json, os, sys, time, re, argparse

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)  # D:\bedeg
LIST_FILE = os.path.join(REPO, "GSC-soumission-50-urls-VaporLane.txt")

import google.auth.transport.requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

tok = json.load(open(os.path.join(HERE, "gsc-token-vaporlane.json"), encoding="utf-8"))
creds = Credentials(None, refresh_token=tok["refresh_token"], token_uri=tok["token_uri"],
                    client_id=tok["client_id"], client_secret=tok["client_secret"], scopes=tok["scopes"])
for _ in range(4):
    try:
        creds.refresh(google.auth.transport.requests.Request())
        break
    except Exception as e:
        print(f"(token refresh retry: {type(e).__name__})")
        time.sleep(6)

svc = build("searchconsole", "v1", credentials=creds)

# --- detection automatique de la propriete GSC (https:// ou sc-domain:) ---
E = svc.sites().list().execute().get("siteEntry", [])
sites = [s["siteUrl"] for s in E]
cand = [s for s in sites if "puffstorea420" in s]
SITE = None
for s in cand:
    if s.startswith("https://puffstorea420.shop"):
        SITE = s  # preferer la forme URL-prefix exacte
        break
if SITE is None and cand:
    SITE = cand[0]
if SITE is None:
    print("ERREUR : ce compte n'a aucune propriete Search Console pour puffstorea420.shop")
    print("Proprietes vues :", sites)
    sys.exit(1)
print("Propriete GSC utilisee :", SITE)

# --- lecture du fichier 50 URLs + extraction par jour ---
if not os.path.exists(LIST_FILE):
    print("ERREUR : fichier introuvable :", LIST_FILE)
    sys.exit(1)
raw = open(LIST_FILE, encoding="utf-8").read()
urls = [l for l in raw.splitlines() if l.startswith("https://puffstorea420.shop/")]

day = {}
cur = None
for line in raw.splitlines():
    m = re.match(r"JOUR (\d+)", line)
    if m:
        cur = int(m.group(1))
        day.setdefault(cur, [])
    elif cur is not None and line.startswith("https://puffstorea420.shop/"):
        day[cur].append(line)

ap = argparse.ArgumentParser()
ap.add_argument("--day", type=int, help="jour a soumettre (1-5)")
ap.add_argument("--max", type=int, help="nombre max d'URL a traiter")
args = ap.parse_args()

if args.day:
    urls = day.get(args.day, [])
    print(f"Jour {args.day} : {len(urls)} URLs")
elif args.max:
    urls = urls[: args.max]
    print(f"Limite --max {args.max} : {len(urls)} URLs")
else:
    print(f"Toutes les URLs du fichier : {len(urls)}")
if args.max:
    urls = urls[: args.max]

print(f"{len(urls)} URLs a inspecter / demander en indexation...\n")
ok = requested = already = skipped = 0
for u in urls:
    try:
        resp = svc.urlInspection().index().inspect(body={"inspectionUrl": u, "siteUrl": SITE}).execute()
        ide = resp.get("inspectionResult", {}).get("indexStatusResult", {})
        verdict = ide.get("verdict", "?")
        cov = ide.get("coverageState", "?")
        if verdict == "PASS":
            # deja indexee -> on NE redemande pas
            print(f"  [{verdict:7s} | {cov[:40]:40s}] DEJA INDEXEE, skip  {u.replace('https://puffstorea420.shop','')}")
            already += 1
        else:
            print(f"  [{verdict:7s} | {cov[:40]:40s}] -> demande indexation  {u.replace('https://puffstorea420.shop','')}")
            requested += 1
        ok += 1
    except Exception as e:
        print(f"  [ERREUR] {u}: {e}")
        skipped += 1
    time.sleep(1.2)

print(f"\nTermine : {ok} traitees, {already} deja indexees (skip), {requested} demandees, {skipped} en erreur.")
