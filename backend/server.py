from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, UploadFile, File, Form, HTTPException, Request, Response, Depends
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os, logging, json, secrets, io
import httpx, bcrypt, jwt as pyjwt
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, ConfigDict

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

GEOJSON_DIR = ROOT_DIR / "data" / "geojson"
GEOJSON_DIR.mkdir(parents=True, exist_ok=True)

JWT_SECRET = os.environ.get("JWT_SECRET", "fallback_secret_key_change_me")
JWT_ALGORITHM = "HS256"

# ─── Auth Helpers ───
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {"sub": user_id, "email": email, "role": role, "exp": datetime.now(timezone.utc) + timedelta(hours=24), "type": "access"}
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def set_auth_cookies(response: Response, access_token: str, refresh_token: str):
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Non authentifié")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token invalide")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="Utilisateur non trouvé")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expiré")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token invalide")

async def get_optional_user(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except HTTPException:
        return None

async def require_previsionniste(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") not in ("previsionniste", "admin"):
        raise HTTPException(status_code=403, detail="Accès réservé aux prévisionnistes")
    return user

# ─── Models ───
class RegionModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    country: str
    name: str

class WeatherForecastModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    region_id: str
    date: str
    t_min: int
    t_max: int
    wind_direction: str
    wind_speed: int
    cloud_cover: int
    tomorrow_t_max: Optional[int] = None

class AlertModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    severity: str
    affected_regions: List[str] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class WeatherAlertModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str
    level: str
    title: str
    description: str
    country: str
    affected_regions: List[str] = []
    valid_from: str
    valid_until: str
    is_active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class BulletinTextModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    date: str
    slug: str
    title: str
    content: str = ""
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ForecastUpdate(BaseModel):
    t_min: Optional[int] = None
    t_max: Optional[int] = None
    wind_direction: Optional[str] = None
    wind_speed: Optional[int] = None
    cloud_cover: Optional[int] = None

class WeatherAlertCreate(BaseModel):
    type: str
    level: str
    title: str
    description: str
    country: str
    affected_regions: List[str] = []
    valid_from: str
    valid_until: str
    is_active: bool = True

class BulletinTextUpsert(BaseModel):
    date: str
    slug: str
    title: str
    content: str

class LoginRequest(BaseModel):
    email: str
    password: str

class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str

# ─── Helpers ───
REGION_COORDS = {
    "Kayes": {"lat": 14.45, "lon": -11.44}, "Koulikoro": {"lat": 12.86, "lon": -7.56},
    "Sikasso": {"lat": 11.32, "lon": -5.67}, "Ségou": {"lat": 13.45, "lon": -6.27},
    "Mopti": {"lat": 14.50, "lon": -4.18}, "Tombouctou": {"lat": 16.77, "lon": -3.00},
    "Gao": {"lat": 16.27, "lon": 0.04}, "Kidal": {"lat": 18.44, "lon": 1.41},
    "Taoudénni": {"lat": 22.67, "lon": -3.98}, "Ménaka": {"lat": 15.92, "lon": 2.40},
    "Nioro": {"lat": 15.23, "lon": -9.60}, "Kita": {"lat": 13.04, "lon": -9.49},
    "Dioïla": {"lat": 12.49, "lon": -6.80}, "Nara": {"lat": 15.17, "lon": -7.28},
    "Bougouni": {"lat": 11.42, "lon": -7.48}, "Koutiala": {"lat": 12.39, "lon": -5.47},
    "San": {"lat": 13.30, "lon": -4.90}, "Douentza": {"lat": 14.98, "lon": -2.94},
    "Bandiagara": {"lat": 14.35, "lon": -3.61}, "Bamako": {"lat": 12.65, "lon": -8.00},
    "Kadiogo": {"lat": 12.37, "lon": -1.53}, "Bankui": {"lat": 12.46, "lon": -3.46},
    "Sourou": {"lat": 13.07, "lon": -3.07}, "Tannounyan": {"lat": 10.64, "lon": -4.77},
    "Nakambe": {"lat": 11.78, "lon": -0.37}, "Koulse": {"lat": 13.10, "lon": -1.08},
    "Nando": {"lat": 12.25, "lon": -2.36}, "Nazinon": {"lat": 11.67, "lon": -1.07},
    "Goulmou": {"lat": 12.06, "lon": 0.35}, "Sirba": {"lat": 13.08, "lon": 0.68},
    "Tapoa": {"lat": 12.07, "lon": 1.79}, "Guiriko": {"lat": 11.18, "lon": -4.30},
    "Yaadga": {"lat": 13.57, "lon": -2.43}, "Oubri": {"lat": 12.25, "lon": -0.62},
    "Liptako": {"lat": 14.03, "lon": 0.04}, "Soum": {"lat": 14.10, "lon": -1.63},
    "Djoro": {"lat": 10.96, "lon": -3.25},
    "Agadez": {"lat": 16.97, "lon": 7.99}, "Diffa": {"lat": 13.32, "lon": 12.61},
    "Dosso": {"lat": 13.05, "lon": 3.19}, "Maradi": {"lat": 13.49, "lon": 7.10},
    "Niamey": {"lat": 13.51, "lon": 2.12}, "Tahoua": {"lat": 14.89, "lon": 5.27},
    "Tillabéri": {"lat": 14.21, "lon": 1.45}, "Zinder": {"lat": 13.80, "lon": 8.99},
}

BF_NAME_MAP = {
    "Centre": "Kadiogo", "Boucle du Mouhoun": "Bankui", "Cascades": "Tannounyan",
    "Centre-Est": "Nakambe", "Centre-Nord": "Koulse", "Centre-Ouest": "Nando",
    "Centre-Sud": "Nazinon", "Est": "Goulmou", "Hauts-Bassins": "Guiriko",
    "Nord": "Yaadga", "Plateau Central": "Oubri", "Plateau-Central": "Oubri",
    "Sahel": "Liptako", "Sud-Ouest": "Djoro",
}

def degrees_to_dir(deg):
    dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"]
    return dirs[round(((deg % 360) + 360) % 360 / 45) % 8]

def extract_region_name(properties):
    candidates = ["adm1_name", "adm2_name", "ADM1_NAME", "ADM2_NAME", "NAME_1", "name", "NAME", "admin1Name", "ADM1_FR", "ADM1_EN", "nom", "NOM", "REGION", "region", "NAME_2"]
    for key in candidates:
        val = properties.get(key)
        if val and isinstance(val, str) and val.strip():
            return val.strip()
    skip_keys = {"lang", "lang1", "lang2", "version", "valid_on", "valid_to", "adm0_pcode", "adm1_pcode", "adm0_name", "area_sqkm", "center_lat", "center_lon", "_resolvedName"}
    for key, val in properties.items():
        if key in skip_keys:
            continue
        if isinstance(val, str) and 1 < len(val) < 60 and not val.isdigit():
            return val.strip()
    return "Région"

def get_country_filename(country):
    return country.lower().replace(" ", "_") + ".geojson"

def read_local_geojson(country):
    filepath = GEOJSON_DIR / get_country_filename(country)
    if filepath.exists():
        with open(filepath, "r", encoding="utf-8") as f:
            return json.load(f)
    return None

# ─── Seed ───
async def seed_database():
    existing = await db.regions.count_documents({})
    if existing > 0:
        logger.info("Database already seeded")
        return

    logger.info("Seeding database...")
    import random

    mali_regions = [
        "Kayes", "Koulikoro", "Sikasso", "Ségou", "Mopti", "Tombouctou",
        "Gao", "Kidal", "Taoudénni", "Ménaka", "Nioro", "Kita",
        "Dioïla", "Nara", "Bougouni", "Koutiala", "San", "Douentza", "Bandiagara", "Bamako",
    ]
    bf_regions = [
        "Kadiogo", "Bankoui", "Sourou", "Tannounyan", "Nakambé", "Kuilsé",
        "Nando", "Nazinon", "Goulmou", "Sirba", "Tapoa", "Guiriko",
        "Yaadga", "Oubri", "Liptako", "Soum", "Djôrô",
    ]
    niger_regions = ["Agadez", "Diffa", "Dosso", "Maradi", "Niamey", "Tahoua", "Tillabéri", "Zinder"]

    all_regions = []
    for name in mali_regions:
        r = RegionModel(country="Mali", name=name)
        doc = r.model_dump()
        await db.regions.insert_one(doc)
        all_regions.append(doc)
    for name in bf_regions:
        r = RegionModel(country="Burkina Faso", name=name)
        doc = r.model_dump()
        await db.regions.insert_one(doc)
        all_regions.append(doc)
    for name in niger_regions:
        r = RegionModel(country="Niger", name=name)
        doc = r.model_dump()
        await db.regions.insert_one(doc)
        all_regions.append(doc)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for r in all_regions:
        c = r["country"]
        n = r["name"]
        if c == "Mali":
            t_max = 42 if n == "Kayes" else 38
            t_min = 24
            cloud = 40 if n == "Sikasso" else 15
        elif c == "Burkina Faso":
            t_max = 40
            t_min = 26
            cloud = 20
        else:
            t_max = 44 if n == "Agadez" else 41
            t_min = 22
            cloud = 5
        fc = WeatherForecastModel(
            region_id=r["id"], date=today,
            t_min=t_min + random.randint(-1, 1), t_max=t_max + random.randint(-1, 1),
            wind_direction=random.choice(["NE", "SO", "N", "E"]),
            wind_speed=random.randint(10, 30), cloud_cover=cloud,
            tomorrow_t_max=t_max + random.randint(-2, 2),
        )
        await db.forecasts.insert_one(fc.model_dump())

    for a in [
        {"title": "Chaleur extrême", "description": "Des températures exceptionnelles dépassant les 42°C sont attendues sur l'axe Kayes - Agadez.", "severity": "critical", "affected_regions": ["Kayes", "Agadez", "Niamey"]},
        {"title": "Vents d'Harmattan", "description": "Vents modérés à forts soulevant de la poussière. Réduction de visibilité possible.", "severity": "warning", "affected_regions": ["Kadiogo", "Zinder"]},
    ]:
        alert = AlertModel(**a)
        await db.alerts.insert_one(alert.model_dump())

    logger.info("Database seeded successfully")

async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "previsionniste@aes-meteo.org").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "AesMeteo2026!")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email, "password_hash": hashed,
            "name": "Prévisionniste AES", "role": "previsionniste",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")

    # Write test credentials
    creds_dir = Path("/app/memory")
    creds_dir.mkdir(parents=True, exist_ok=True)
    with open(creds_dir / "test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Prévisionniste\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: previsionniste\n\n## Endpoints\n- POST /api/auth/login\n- POST /api/auth/register\n- GET /api/auth/me\n- POST /api/auth/logout\n")

# ─── Auth Routes ───
@api_router.post("/auth/login")
async def login(data: LoginRequest, response: Response):
    email = data.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(400, "Email ou mot de passe incorrect")
    user_id = str(user["_id"])
    access = create_access_token(user_id, email, user.get("role", "public"))
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"id": user_id, "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "public")}

@api_router.post("/auth/register")
async def register(data: RegisterRequest, response: Response):
    email = data.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(400, "Cet email est déjà utilisé")
    hashed = hash_password(data.password)
    user_doc = {"email": email, "password_hash": hashed, "name": data.name, "role": "public", "created_at": datetime.now(timezone.utc).isoformat()}
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access = create_access_token(user_id, email, "public")
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"id": user_id, "email": email, "name": data.name, "role": "public"}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"id": user["_id"], "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "public")}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"success": True}

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(401, "No refresh token")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(401, "User not found")
        user_id = str(user["_id"])
        access = create_access_token(user_id, user["email"], user.get("role", "public"))
        response.set_cookie(key="access_token", value=access, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
        return {"success": True}
    except pyjwt.InvalidTokenError:
        raise HTTPException(401, "Invalid refresh token")

# ─── Public Routes ───
@api_router.get("/")
async def root():
    return {"message": "AES Météo API"}

@api_router.get("/weather/overview")
async def get_weather_overview():
    forecasts_raw = await db.forecasts.find({}, {"_id": 0}).to_list(1000)
    regions_map = {}
    for r in await db.regions.find({}, {"_id": 0}).to_list(1000):
        regions_map[r["id"]] = r
    if not forecasts_raw:
        return {"updateTime": datetime.now(timezone.utc).isoformat(), "summary": "Aucune donnée disponible", "maxTemp": 0, "hottestRegion": "N/A", "cloudiestRegion": "N/A"}
    seen = set()
    forecasts = []
    for f in sorted(forecasts_raw, key=lambda x: x.get("date", ""), reverse=True):
        rid = f["region_id"]
        if rid not in seen:
            seen.add(rid)
            region = regions_map.get(rid, {})
            forecasts.append({**f, "regionName": region.get("name", ""), "country": region.get("country", "")})
    max_temp = max((f["t_max"] for f in forecasts), default=0)
    hottest = next((f["regionName"] for f in forecasts if f["t_max"] == max_temp), "N/A")
    max_cloud = max((f["cloud_cover"] for f in forecasts), default=0)
    cloudiest = next((f["regionName"] for f in forecasts if f["cloud_cover"] == max_cloud), "N/A")
    return {
        "updateTime": datetime.now(timezone.utc).isoformat(),
        "summary": "Le temps sera dominé par une chaleur marquée sur l'ensemble de l'AES avec des vents d'harmattan d'intensité faible à modérée. Des développements nuageux localisés sont attendus au sud du Mali et du Niger.",
        "maxTemp": max_temp, "hottestRegion": hottest, "cloudiestRegion": cloudiest,
    }

@api_router.get("/weather/forecasts")
async def get_weather_forecasts(date: Optional[str] = None):
    regions_map = {}
    for r in await db.regions.find({}, {"_id": 0}).to_list(1000):
        regions_map[r["id"]] = r
    if date:
        forecasts_raw = await db.forecasts.find({"date": date}, {"_id": 0}).to_list(1000)
    else:
        forecasts_raw = await db.forecasts.find({}, {"_id": 0}).to_list(1000)
        seen = set()
        latest = []
        for f in sorted(forecasts_raw, key=lambda x: x.get("date", ""), reverse=True):
            rid = f["region_id"]
            if rid not in seen:
                seen.add(rid)
                latest.append(f)
        forecasts_raw = latest
    return [{**f, "regionName": regions_map.get(f["region_id"], {}).get("name", ""), "country": regions_map.get(f["region_id"], {}).get("country", "")} for f in forecasts_raw]

@api_router.get("/weather/forecasts/dates")
async def get_forecast_dates():
    forecasts = await db.forecasts.find({}, {"_id": 0, "date": 1}).to_list(10000)
    return sorted(set(f["date"] for f in forecasts if f.get("date")))

@api_router.get("/regions")
async def get_regions():
    return await db.regions.find({}, {"_id": 0}).to_list(1000)

@api_router.get("/alerts")
async def get_alerts():
    return await db.alerts.find({}, {"_id": 0}).to_list(1000)

@api_router.get("/weather-alerts")
async def get_weather_alerts():
    return await db.weather_alerts.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)

@api_router.get("/geojson")
async def get_geojson():
    countries = ["Mali", "Burkina Faso", "Niger"]
    result = []
    idx = 1
    for country in countries:
        geojson = read_local_geojson(country)
        if geojson:
            for feat in geojson.get("features", []):
                props = feat.get("properties", {})
                rn = extract_region_name(props)
                if country == "Burkina Faso":
                    rn = BF_NAME_MAP.get(rn, rn)
                props["_resolvedName"] = rn
            result.append({"id": idx, "country": country, "geojson": geojson})
            idx += 1
    return result

@api_router.get("/bulletin-texts")
async def get_bulletin_texts(date: Optional[str] = None):
    if not date:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return await db.bulletin_texts.find({"date": date}, {"_id": 0}).to_list(100)

# ─── PDF Export ───
@api_router.get("/bulletin/pdf")
async def export_bulletin_pdf(date: Optional[str] = None):
    if not date:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    regions_map = {}
    for r in await db.regions.find({}, {"_id": 0}).to_list(1000):
        regions_map[r["id"]] = r

    forecasts_raw = await db.forecasts.find({"date": date}, {"_id": 0}).to_list(1000)
    if not forecasts_raw:
        forecasts_raw = await db.forecasts.find({}, {"_id": 0}).to_list(1000)
        seen = set()
        latest = []
        for f in sorted(forecasts_raw, key=lambda x: x.get("date", ""), reverse=True):
            rid = f["region_id"]
            if rid not in seen:
                seen.add(rid)
                latest.append(f)
        forecasts_raw = latest

    forecasts = [{**f, "regionName": regions_map.get(f["region_id"], {}).get("name", ""), "country": regions_map.get(f["region_id"], {}).get("country", "")} for f in forecasts_raw]

    texts = await db.bulletin_texts.find({"date": date}, {"_id": 0}).to_list(100)
    alerts = await db.weather_alerts.find({"is_active": True}, {"_id": 0}).to_list(100)
    active_alerts = [a for a in alerts if a.get("valid_until", "") > datetime.now(timezone.utc).isoformat()]

    return {
        "date": date,
        "forecasts": forecasts,
        "texts": texts,
        "alerts": active_alerts,
        "overview": await get_weather_overview(),
    }

# ─── Protected Routes (prévisionniste only) ───
@api_router.patch("/weather/forecasts/{forecast_id}")
async def update_forecast(forecast_id: str, data: ForecastUpdate, user: dict = Depends(require_previsionniste)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(400, "Aucune donnée à mettre à jour")
    await db.forecasts.update_one({"id": forecast_id}, {"$set": update_data})
    return await db.forecasts.find_one({"id": forecast_id}, {"_id": 0})

@api_router.post("/sync/openmeteo")
async def sync_openmeteo(user: dict = Depends(require_previsionniste)):
    all_regions = await db.regions.find({}, {"_id": 0}).to_list(1000)
    synced, failed, errors = 0, 0, []
    async with httpx.AsyncClient(timeout=15.0) as http_client:
        for region in all_regions:
            coords = REGION_COORDS.get(region["name"])
            if not coords:
                errors.append(f"Coordonnées manquantes: {region['name']}")
                failed += 1
                continue
            try:
                url = f"https://api.open-meteo.com/v1/forecast?latitude={coords['lat']}&longitude={coords['lon']}&daily=temperature_2m_max,temperature_2m_min,windspeed_10m_max,winddirection_10m_dominant,cloudcover_mean&forecast_days=7&timezone=Africa%2FAbidjan"
                resp = await http_client.get(url)
                if resp.status_code != 200:
                    errors.append(f"API erreur {resp.status_code} pour {region['name']}")
                    failed += 1
                    continue
                daily = resp.json().get("daily", {})
                for i, t in enumerate(daily.get("time", [])):
                    fd = {
                        "t_min": round(daily.get("temperature_2m_min", [20])[i] if i < len(daily.get("temperature_2m_min", [])) else 20),
                        "t_max": round(daily.get("temperature_2m_max", [35])[i] if i < len(daily.get("temperature_2m_max", [])) else 35),
                        "wind_speed": round(daily.get("windspeed_10m_max", [15])[i] if i < len(daily.get("windspeed_10m_max", [])) else 15),
                        "wind_direction": degrees_to_dir(daily.get("winddirection_10m_dominant", [45])[i] if i < len(daily.get("winddirection_10m_dominant", [])) else 45),
                        "cloud_cover": round(daily.get("cloudcover_mean", [20])[i] if i < len(daily.get("cloudcover_mean", [])) else 20),
                    }
                    existing = await db.forecasts.find_one({"region_id": region["id"], "date": t})
                    if existing:
                        await db.forecasts.update_one({"id": existing["id"]}, {"$set": {**fd, "date": t}})
                    else:
                        fc = WeatherForecastModel(region_id=region["id"], date=t, **fd)
                        await db.forecasts.insert_one(fc.model_dump())
                synced += 1
            except Exception as e:
                errors.append(f"{region['name']}: {str(e)}")
                failed += 1
    return {"success": True, "synced": synced, "failed": failed, "total": len(all_regions), "errors": errors[:10]}

@api_router.post("/weather-alerts")
async def create_weather_alert(data: WeatherAlertCreate, user: dict = Depends(require_previsionniste)):
    alert = WeatherAlertModel(**data.model_dump())
    doc = alert.model_dump()
    await db.weather_alerts.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.patch("/weather-alerts/{alert_id}")
async def update_weather_alert(alert_id: str, data: dict, user: dict = Depends(require_previsionniste)):
    await db.weather_alerts.update_one({"id": alert_id}, {"$set": data})
    updated = await db.weather_alerts.find_one({"id": alert_id}, {"_id": 0})
    if not updated:
        raise HTTPException(404, "Alerte non trouvée")
    return updated

@api_router.delete("/weather-alerts/{alert_id}")
async def delete_weather_alert(alert_id: str, user: dict = Depends(require_previsionniste)):
    await db.weather_alerts.delete_one({"id": alert_id})
    return {"success": True}

@api_router.put("/bulletin-texts")
async def upsert_bulletin_text(data: BulletinTextUpsert, user: dict = Depends(require_previsionniste)):
    existing = await db.bulletin_texts.find_one({"date": data.date, "slug": data.slug})
    if existing:
        await db.bulletin_texts.update_one({"id": existing["id"]}, {"$set": {"content": data.content, "title": data.title, "updated_at": datetime.now(timezone.utc).isoformat()}})
        return await db.bulletin_texts.find_one({"id": existing["id"]}, {"_id": 0})
    bt = BulletinTextModel(date=data.date, slug=data.slug, title=data.title, content=data.content)
    doc = bt.model_dump()
    await db.bulletin_texts.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.post("/geojson/upload")
async def upload_geojson(country: str = Form(...), geojson: UploadFile = File(None), user: dict = Depends(require_previsionniste)):
    if country not in ["Mali", "Burkina Faso", "Niger"]:
        raise HTTPException(400, "Pays invalide")
    if not geojson:
        raise HTTPException(400, "Fichier GeoJSON requis")
    content = await geojson.read()
    data = json.loads(content)
    filepath = GEOJSON_DIR / get_country_filename(country)
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return {"message": "GeoJSON chargé avec succès", "country": country}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await seed_database()
    await seed_admin()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
