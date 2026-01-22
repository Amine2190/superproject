import os
import json
import uuid
import datetime as dt
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import jwt

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(APP_DIR,"data")
UPLOADS_DIR = os.path.join(DATA_DIR, "uploads")
DIAGRAMS_DIR = os.path.join(DATA_DIR,"diagrams")
STORE_PATH = os.path.join(DATA_DIR,"store.json")
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(DIAGRAMS_DIR, exist_ok=True)

JWT_SECRET = "CHANGE_ME_SECRET"
JWT_ALG = "HS256"
TOKEN_HOURS = 24

def save_store(store):
    with open(STORE_PATH,"w",encoding="utf-8") as f:
        json.dump(store ,f ,indent=2,ensure_ascii=False)

def load_store():
    if not os.path.exists(STORE_PATH):
        store = {
            "users": [
                {"username": "admin", "password": "admin123", "role": "admin"},
                {"username": "manager", "password": "manager123", "role": "manager"},
            ],
            "shares": {}
        }
        save_store(store)
        return store
    with open(STORE_PATH,"r",encoding="utf-8") as f:
        return json.load(f)
STORE = load_store()

def make_token(username, role):
    exp = dt.datetime.utcnow() + dt.timedelta(hours=TOKEN_HOURS)
    payload = {"sub": username, "role": role, "exp": exp}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)
def get_bearer_token():
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer"):
        return auth[7:]
    return None

def require_auth():
    token = get_bearer_token()
    if not token:
        return None, (jsonify({"error": "Missing token"}), 401)
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        return payload, None
    except jwt.ExpiredSignatureError:
        return None, (jsonify({"error": "Token expired"}), 401)
    except Exception:
        return None, (jsonify({"error": "Invalid token"}), 401)
def require_role(role):
    payload, err = require_auth()
    if err:
        return None, err
    if payload.get("role") != role:
        return None,(jsonify({"error":"Forbidden"}), 403)
    return payload, None
def generate_charts(df: pd.DataFrame, out_dir : str):
    os.makedirs(out_dir, exist_ok=True)
    required = ["Mois", "Produit", "Total Vente", "Prix Unitaire", "Remise (%)", "Satisfaction Client"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(f"Missing columns in Excel:{missing}")
    df = df.copy()
    df["vente Nette"]= df["Total Vente"] * (1-(df["Remise (%)"]/100.0))

    month_order = df["Mois"].dropna().unique().tolist()
    df["Mois"] = pd.Categorical(df["Mois"], categories=month_order, ordered=True)

    metrics = [
        ("Total Vente", "sum"),
        ("Vente Nette", "sum"),
        ("Prix Unitaire", "mean"),
        ("Remise (%)", "mean"),
        ("Satisfaction Client", "mean"),
    ]

    files = []

    def save_bar(series, title, filename):
        plt.figure()
        series.plot(kind="bar")
        plt.title(title)
        plt.tight_layout()
        plt.savefig(os.path.join(out_dir, filename), dpi=160)
        plt.close()
        files.append(filename)
    for col, agg in metrics:
        grouped = getattr(df.groupby("Mois")[col], agg)()
        save_bar(grouped, f"{col} par Mois ({agg})", f"mois_{col}.png")
    for col, agg in metrics:
        grouped = getattr(df.groupby("Produit")[col], agg)().sort_values(ascending=False)
        save_bar(grouped, f"{col} par Produit ({agg})", f"produit_{col}.png")

    return files

app = Flask(__name__)
CORS(app)

@app.get("/api/health")
def health():
    return jsonify({"ok": True})

@app.post("/api/auth/login")
def login():
    data = request.get_json(force=True)
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    user = next((u for u in STORE["users"] if u["username"] == username and u["password"] == password), None)
    if not user:
        return jsonify({"error": "Invalid credentials"}), 401

    token = make_token(user["username"], user["role"])
    return jsonify({"token": token, "role": user["role"], "username": user["username"]})

@app.post("/api/admin/upload")
def admin_upload():
    payload, err = require_role("admin")
    if err:
        return err
    if "file" not in request.files:
        return jsonify({"error":"Missing file field: file"}), 400
    f= request.files["file"]
    if not f.filename.lower().endswith((".xlsx",".xls")):
        return jsonify({"error":"Only .xlsx or .xls files"}), 400
    share_id = str(uuid.uuid4())
    upload_id = str(uuid.uuid4())
    
    upload_path = os.path.join(UPLOADS_DIR, f"{upload_id}_{f.filename}")
    f.save(upload_path)
    df = pd.read_excel(upload_path)
    out_dir = os.path.join(DIAGRAMS_DIR, share_id)
    try:
        diagrams_files = generate_charts(df , out_dir)
    except Exception as e:
        return jsonify({"error":f"Diagrm generation failed : {str(e)}"}), 400
    STORE["shares"][share_id] = {
        "created_at": dt.datetime.utcnow().isoformat() + "Z",
        "admin": payload["sub"],
        "upload_path": upload_path,
        "diagrams": diagrams_files
    }
    save_store(STORE)

    return jsonify({
        "share_id": share_id,
        "diagrams": diagrams_files,
        "viewer_path": f"/viewer/{share_id}"
    })
@app.get("/api/share/<share_id>")
def get_share(share_id):
    payload, err = require_auth()
    if err:
        return err

    if payload.get("role") not in ("admin", "manager"):
        return jsonify({"error": "Forbidden"}), 403

    share = STORE["shares"].get(share_id)
    if not share:
        return jsonify({"error": "Share not found"}), 404

    diagram_urls = [f"/api/diagrams/{share_id}/{name}" for name in share["diagrams"]]
    return jsonify({
        "share_id": share_id,
        "created_at": share["created_at"],
        "diagrams": diagram_urls
    })
@app.get("/api/diagrams/<share_id>/<filename>")
def serve_diagram(share_id, filename):
    folder = os.path.join(DIAGRAMS_DIR, share_id)
    return send_from_directory(folder, filename)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)