# Rapport GSC Vapor Lane (puffstorea420.shop) — suivi T9 a J+3.
# Importe le rapport 90 jours : aggregate, top requetes, top pages.
#
# Usage :  python gsc-report-vaporlane.py [--days 90] [--top 10]
import json, os, sys, time, argparse
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = os.path.dirname(os.path.abspath(__file__))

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

sites = [s["siteUrl"] for s in json.loads(svc.sites().list().execute().to_json()).get("siteEntry", [])]
cand = [s for s in sites if "puffstorea420" in s]
SITE = next((s for s in cand if s.startswith("https://puffstorea420.shop")), cand[0] if cand else None)
if not SITE:
    print("ERREUR : aucune propriete puffstorea420 sur ce compte"); sys.exit(1)
print("Propriete :", SITE)

import datetime
ap = argparse.ArgumentParser()
ap.add_argument("--days", type=int, default=90)
ap.add_argument("--top", type=int, default=10)
args = ap.parse_args()

end = datetime.date.today() - datetime.timedelta(days=0)
start = end - datetime.timedelta(days=args.days - 1)
body = {
    "startDate": start.isoformat(), "endDate": end.isoformat(),
    "dimensions": [], "rowLimit": 1,
}
r = svc.searchanalytics().query(siteUrl=SITE, body=body).execute()
rows = r.get("rows", [])
if rows:
    k = rows[0].get("keys", [])
    print(f"\n=== AGREGAT {start} -> {end} ===")
    print(f"  Clics : {rows[0]['clicks']}   Impressions : {rows[0]['impressions']}   "
          f"CTR : {rows[0]['ctr']*100:.2f}%   Position moy. : {rows[0]['position']:.1f}")

body2 = {"startDate": start.isoformat(), "endDate": end.isoformat(),
         "dimensions": ["query"], "rowLimit": args.top}
rq = svc.searchanalytics().query(siteUrl=SITE, body=body2).execute()
print(f"\n=== TOP {args.top} REQUETES ===")
print(f"{'Requete':<42}{'Clics':>6}{'Imp':>7}{'Pos':>6}")
for row in rq.get("rows", []):
    print(f"{row['keys'][0][:42]:<42}{int(row['clicks']):>6}{int(row['impressions']):>7}{row['position']:>6.1f}")

body3 = {"startDate": start.isoformat(), "endDate": end.isoformat(),
         "dimensions": ["page"], "rowLimit": args.top}
rp = svc.searchanalytics().query(siteUrl=SITE, body=body3).execute()
print(f"\n=== TOP {args.top} PAGES ===")
print(f"{'Page':<60}{'Clics':>6}{'Imp':>7}")
for row in rp.get("rows", []):
    print(f"{row['keys'][0][:60]:<60}{int(row['clicks']):>6}{int(row['impressions']):>7}")
