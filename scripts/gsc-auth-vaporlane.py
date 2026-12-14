# Autorisation Google Search Console pour Vapor Lane (puffstorea420.shop).
# App desktop "vaporlane-api". Flux OAuth local :
# n'ouvre PAS le navigateur -> affiche l'URL, on l'ouvre dans Chrome existant.
# Cree gsc-token-vaporlane.json (a cote du client_secret).
#
# Usage :  python gsc-auth-vaporlane.py
import json, os, sys, glob, time

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = os.path.dirname(os.path.abspath(__file__))
SCOPES = ["https://www.googleapis.com/auth/webmasters"]  # complet : permet inspect + soumettre sitemap
TOKEN_FILE = os.path.join(HERE, "gsc-token-vaporlane.json")

cands = sorted(glob.glob(os.path.join(HERE, "client_secret_*.json")), key=os.path.getmtime)
if not cands:
    print("ERREUR : aucun client_secret_*.json dans " + HERE)
    print("-> depose ici le fichier JSON telecharge depuis console.cloud.google.com")
    sys.exit(1)
CLIENT_FILE = cands[-1]
print("client_secret utilise :", os.path.basename(CLIENT_FILE))

if os.path.exists(TOKEN_FILE):
    try:
        with open(TOKEN_FILE, "r", encoding="utf-8") as f:
            cred_data = json.load(f)
        if cred_data.get("refresh_token"):
            print("Token deja present (" + os.path.basename(TOKEN_FILE) + ") — rien a faire.")
            sys.exit(0)
    except Exception:
        pass

from google_auth_oauthlib.flow import InstalledAppFlow

flow = InstalledAppFlow.from_client_secrets_file(CLIENT_FILE, SCOPES)

print("FLOW_START")
# run_local_server affiche l'URL d'autorisation dans la sortie -> on la relit pour l'ouvrir dans Chrome.
flow.run_local_server(port=0, prompt="consent", open_browser=False,
                      authorization_prompt_message="AUTHORIZE_URL:{url}")

with open(CLIENT_FILE, "r", encoding="utf-8") as f:
    ccfg = json.load(f)
cinfo = ccfg.get("installed") or ccfg.get("web") or ccfg
with open(TOKEN_FILE, "w", encoding="utf-8") as f:
    json.dump(
        {
            "client_id": cinfo["client_id"],
            "client_secret": cinfo["client_secret"],
            "refresh_token": flow.credentials.refresh_token,
            "token_uri": cinfo["token_uri"],
            "scopes": list(flow.credentials.scopes),
        },
        f,
        indent=2,
    )
print("OK — Autorisation reussie. Token enregistre : " + os.path.basename(TOKEN_FILE))

# Verification : lister les proprietes Search Console accessibles avec ce compte
try:
    import google.auth.transport.requests
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    tok = json.load(open(TOKEN_FILE, encoding="utf-8"))
    creds = Credentials(None, refresh_token=tok["refresh_token"], token_uri=tok["token_uri"],
                        client_id=tok["client_id"], client_secret=tok["client_secret"], scopes=tok["scopes"])
    creds.refresh(google.auth.transport.requests.Request())
    svc = build("searchconsole", "v1", credentials=creds)
    sites = svc.sites().list().execute().get("siteEntry", [])
    print("Proprietes Search Console accessibles avec ce compte :")
    for s in sites:
        flag = "  <<< VAPOR LANE" if "puffstorea420" in s.get("siteUrl", "") else ""
        print("  -", s.get("siteUrl"), flag)
except Exception as e:
    print("(liste des proprietes indisponible:", e, ")")
