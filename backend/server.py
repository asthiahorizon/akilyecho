from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
import uuid
import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any

import bcrypt
import jwt
import requests
import qrcode
from io import BytesIO

from fastapi import FastAPI, APIRouter, Request, Response, HTTPException, Depends, UploadFile, File, Header, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

from emergentintegrations.llm.openai import OpenAITextToSpeech
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
import stripe

# ============== Config ==============
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
APP_NAME = os.environ.get("APP_NAME", "auralia")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"

PLAN_LIMITS = {
    "free": {"max_projects": 1, "max_points": 5, "max_languages": 1},
    "premium": {"max_projects": 999, "max_points": 999, "max_languages": 20},
}

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_BUCKET = "auralia"

STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "")

# Server-side authoritative price catalog (NEVER trust frontend)
PRICING_PACKAGES = {
    "pro_monthly": {"amount": 19.00, "currency": "chf", "label": "Akily Echo Pro · 30 jours", "plan": "premium", "days": 30},
}

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Akily Echo API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("auralia")

# ============== Storage ==============
storage_key: Optional[str] = None

def init_storage() -> Optional[str]:
    global storage_key
    if storage_key:
        return storage_key
    if not EMERGENT_LLM_KEY:
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        return storage_key
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        return None

def put_object(path: str, data: bytes, content_type: str) -> Dict[str, Any]:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage unavailable")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage unavailable")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key},
        timeout=60,
    )
    if resp.status_code == 404:
        raise HTTPException(status_code=404, detail="File not found")
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# ============== Auth helpers ==============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60 * 24),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=60 * 60 * 24, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none", max_age=60 * 60 * 24 * 7, path="/")

def clear_auth_cookies(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")

async def get_current_user(request: Request) -> Dict[str, Any]:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============== Models ==============
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: Optional[str] = ""

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class ForgotIn(BaseModel):
    email: EmailStr

class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=6)

class TranslationIn(BaseModel):
    language: str
    name: Optional[str] = ""
    description: Optional[str] = ""

class ProjectIn(BaseModel):
    name: str
    description: Optional[str] = ""
    cover_image: Optional[str] = ""
    ambiance_audio: Optional[str] = ""
    languages: List[str] = ["fr"]
    translations: Optional[List[TranslationIn]] = []

class PointTranslationIn(BaseModel):
    language: str
    title: Optional[str] = ""
    description: Optional[str] = ""
    audio_url: Optional[str] = ""

class PointIn(BaseModel):
    latitude: float
    longitude: float
    trigger_radius: int = 20
    point_order: int = 0
    translations: List[PointTranslationIn] = []

# ============== Helpers ==============
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def slugify(name: str) -> str:
    base = "".join(c.lower() if c.isalnum() else "-" for c in name).strip("-")
    return f"{base}-{secrets.token_hex(3)}" if base else secrets.token_hex(6)

async def require_user(request: Request) -> Dict[str, Any]:
    return await get_current_user(request)

async def get_project_or_404(project_id: str, user_id: str) -> Dict[str, Any]:
    project = await db.projects.find_one({"id": project_id, "user_id": user_id}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project

# ============== Auth Endpoints ==============
@api_router.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": payload.name or email.split("@")[0],
        "password_hash": hash_password(payload.password),
        "plan": "free",
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user_safe = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    return user_safe

@api_router.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("_id", None)
    user.pop("password_hash", None)
    return user

@api_router.post("/auth/logout")
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"ok": True}

@api_router.get("/auth/me")
async def me(user=Depends(require_user)):
    return user

@api_router.post("/auth/forgot-password")
async def forgot_password(payload: ForgotIn):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if user:
        token = secrets.token_urlsafe(32)
        await db.password_reset_tokens.insert_one({
            "token": token,
            "user_id": user["id"],
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
            "used": False,
        })
        link = f"{FRONTEND_URL}/reset-password?token={token}"
        logger.info(f"Password reset link for {email}: {link}")
    return {"ok": True}

@api_router.post("/auth/reset-password")
async def reset_password(payload: ResetIn):
    record = await db.password_reset_tokens.find_one({"token": payload.token, "used": False})
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    expires = datetime.fromisoformat(record["expires_at"])
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")
    await db.users.update_one({"id": record["user_id"]}, {"$set": {"password_hash": hash_password(payload.password)}})
    await db.password_reset_tokens.update_one({"token": payload.token}, {"$set": {"used": True}})
    return {"ok": True}

# ============== Projects ==============
@api_router.get("/projects")
async def list_projects(user=Depends(require_user)):
    items = await db.projects.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    for p in items:
        count = await db.points.count_documents({"project_id": p["id"]})
        p["points_count"] = count
    return items

@api_router.post("/projects")
async def create_project(payload: ProjectIn, user=Depends(require_user)):
    plan = user.get("plan", "free")
    limits = PLAN_LIMITS[plan]
    existing = await db.projects.count_documents({"user_id": user["id"]})
    if existing >= limits["max_projects"]:
        raise HTTPException(status_code=403, detail=f"Plan limit reached: {limits['max_projects']} project(s). Upgrade to Premium.")
    if len(payload.languages) > limits["max_languages"]:
        raise HTTPException(status_code=403, detail=f"Plan limit: {limits['max_languages']} language(s). Upgrade to Premium.")
    project = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "slug": slugify(payload.name),
        "name": payload.name,
        "description": payload.description or "",
        "cover_image": payload.cover_image or "",
        "ambiance_audio": payload.ambiance_audio or "",
        "languages": payload.languages,
        "translations": [t.model_dump() for t in (payload.translations or [])],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.projects.insert_one(project)
    project.pop("_id", None)
    project["points_count"] = 0
    return project

@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user=Depends(require_user)):
    project = await get_project_or_404(project_id, user["id"])
    points = await db.points.find({"project_id": project_id}, {"_id": 0}).sort("point_order", 1).to_list(500)
    project["points"] = points
    return project

@api_router.put("/projects/{project_id}")
async def update_project(project_id: str, payload: ProjectIn, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    plan = user.get("plan", "free")
    limits = PLAN_LIMITS[plan]
    if len(payload.languages) > limits["max_languages"]:
        raise HTTPException(status_code=403, detail=f"Plan limit: {limits['max_languages']} language(s). Upgrade to Premium.")
    update = {
        "name": payload.name,
        "description": payload.description or "",
        "cover_image": payload.cover_image or "",
        "ambiance_audio": payload.ambiance_audio or "",
        "languages": payload.languages,
        "translations": [t.model_dump() for t in (payload.translations or [])],
        "updated_at": now_iso(),
    }
    await db.projects.update_one({"id": project_id}, {"$set": update})
    return {"ok": True}

@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    await db.projects.delete_one({"id": project_id})
    await db.points.delete_many({"project_id": project_id})
    return {"ok": True}

# ============== Points ==============
@api_router.get("/projects/{project_id}/points")
async def list_points(project_id: str, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    points = await db.points.find({"project_id": project_id}, {"_id": 0}).sort("point_order", 1).to_list(500)
    return points

@api_router.post("/projects/{project_id}/points")
async def create_point(project_id: str, payload: PointIn, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    plan = user.get("plan", "free")
    limits = PLAN_LIMITS[plan]
    existing = await db.points.count_documents({"project_id": project_id})
    if existing >= limits["max_points"]:
        raise HTTPException(status_code=403, detail=f"Plan limit: {limits['max_points']} points. Upgrade to Premium.")
    point = {
        "id": str(uuid.uuid4()),
        "project_id": project_id,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "trigger_radius": payload.trigger_radius,
        "point_order": payload.point_order if payload.point_order else existing,
        "translations": [t.model_dump() for t in payload.translations],
        "created_at": now_iso(),
    }
    await db.points.insert_one(point)
    point.pop("_id", None)
    return point

@api_router.put("/projects/{project_id}/points/{point_id}")
async def update_point(project_id: str, point_id: str, payload: PointIn, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    point = await db.points.find_one({"id": point_id, "project_id": project_id})
    if not point:
        raise HTTPException(status_code=404, detail="Point not found")
    update = {
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "trigger_radius": payload.trigger_radius,
        "point_order": payload.point_order,
        "translations": [t.model_dump() for t in payload.translations],
    }
    await db.points.update_one({"id": point_id}, {"$set": update})
    return {"ok": True}

@api_router.delete("/projects/{project_id}/points/{point_id}")
async def delete_point(project_id: str, point_id: str, user=Depends(require_user)):
    await get_project_or_404(project_id, user["id"])
    await db.points.delete_one({"id": point_id, "project_id": project_id})
    return {"ok": True}

# ============== Upload ==============
ALLOWED_AUDIO = {"audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg", "audio/webm", "audio/x-m4a", "audio/mp4"}
ALLOWED_IMAGE = {"image/jpeg", "image/png", "image/webp", "image/gif"}

@api_router.post("/upload/audio")
async def upload_audio(file: UploadFile = File(...), user=Depends(require_user)):
    ct = file.content_type or "application/octet-stream"
    if ct not in ALLOWED_AUDIO:
        raise HTTPException(status_code=400, detail=f"Unsupported audio type: {ct}")
    ext = (file.filename or "audio.mp3").split(".")[-1].lower()
    path = f"{APP_NAME}/audio/{user['id']}/{uuid.uuid4()}.{ext}"
    data = await file.read()
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 25MB)")
    result = put_object(path, data, ct)
    await db.files.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "storage_path": result["path"],
        "type": "audio",
        "content_type": ct,
        "size": result.get("size", len(data)),
        "original_filename": file.filename,
        "created_at": now_iso(),
    })
    return {"path": result["path"], "url": f"/api/files/{result['path']}"}

@api_router.post("/upload/image")
async def upload_image(file: UploadFile = File(...), user=Depends(require_user)):
    ct = file.content_type or "application/octet-stream"
    if ct not in ALLOWED_IMAGE:
        raise HTTPException(status_code=400, detail=f"Unsupported image type: {ct}")
    ext = (file.filename or "image.jpg").split(".")[-1].lower()
    path = f"{APP_NAME}/images/{user['id']}/{uuid.uuid4()}.{ext}"
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 10MB)")
    result = put_object(path, data, ct)
    await db.files.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "storage_path": result["path"],
        "type": "image",
        "content_type": ct,
        "size": result.get("size", len(data)),
        "original_filename": file.filename,
        "created_at": now_iso(),
    })
    return {"path": result["path"], "url": f"/api/files/{result['path']}"}

@api_router.get("/files/{path:path}")
async def download_file(path: str):
    # Public file access (audios and covers used in shared visitor experience)
    record = await db.files.find_one({"storage_path": path}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    data, content_type = get_object(path)
    return Response(content=data, media_type=record.get("content_type", content_type))

# ============== Public Visitor ==============
@api_router.get("/public/projects/{slug}")
async def public_project(slug: str):
    project = await db.projects.find_one({"slug": slug}, {"_id": 0, "user_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Experience not found")
    points = await db.points.find({"project_id": project["id"]}, {"_id": 0}).sort("point_order", 1).to_list(500)
    project["points"] = points
    return project

@api_router.get("/projects/{project_id}/qr")
async def project_qr(project_id: str, user=Depends(require_user)):
    project = await get_project_or_404(project_id, user["id"])
    public_url = f"{FRONTEND_URL}/e/{project['slug']}"
    qr = qrcode.QRCode(version=1, box_size=10, border=2)
    qr.add_data(public_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#111111", back_color="#F5F5F0")
    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png", headers={"X-Public-URL": public_url})

@api_router.get("/projects/{project_id}/share")
async def project_share(project_id: str, user=Depends(require_user)):
    project = await get_project_or_404(project_id, user["id"])
    return {"slug": project["slug"], "url": f"{FRONTEND_URL}/e/{project['slug']}"}

# ============== Akily Echo · Supabase-backed TTS ==============

class TTSIn(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    voice: str = "nova"
    language: str = "fr"
    model: str = "tts-1-hd"

def _supabase_user_from_token(authorization: Optional[str]) -> Dict[str, Any]:
    """Validate a Supabase JWT (forwarded by frontend) and return the user dict."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        raise HTTPException(status_code=500, detail="Supabase not configured")
    token = authorization[7:]
    resp = requests.get(
        f"{SUPABASE_URL}/auth/v1/user",
        headers={"Authorization": f"Bearer {token}", "apikey": SUPABASE_SERVICE_KEY},
        timeout=15,
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Supabase token")
    return resp.json()

def _supabase_user_plan(user_id: str) -> str:
    resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/profiles",
        headers={"apikey": SUPABASE_SERVICE_KEY, "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"},
        params={"id": f"eq.{user_id}", "select": "plan"},
        timeout=15,
    )
    if resp.status_code != 200:
        return "free"
    data = resp.json()
    if not data:
        return "free"
    return data[0].get("plan", "free")

def _supabase_storage_upload(path: str, data: bytes, content_type: str) -> None:
    resp = requests.post(
        f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_BUCKET}/{path}",
        headers={
            "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
            "apikey": SUPABASE_SERVICE_KEY,
            "Content-Type": content_type,
            "x-upsert": "true",
        },
        data=data,
        timeout=60,
    )
    if resp.status_code >= 400:
        raise HTTPException(status_code=500, detail=f"Storage upload failed: {resp.status_code} {resp.text[:200]}")

@api_router.post("/tts/generate")
async def tts_generate(payload: TTSIn, authorization: Optional[str] = Header(default=None)):
    """Generate TTS audio from text, upload to Supabase storage, return public path. Pro plan only."""
    user = _supabase_user_from_token(authorization)
    user_id = user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid user")

    plan = _supabase_user_plan(user_id)
    if plan != "premium":
        raise HTTPException(status_code=403, detail="TTS generation requires the Pro plan.")

    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    allowed_voices = {"alloy", "ash", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer"}
    voice = payload.voice if payload.voice in allowed_voices else "nova"
    model = payload.model if payload.model in {"tts-1", "tts-1-hd"} else "tts-1-hd"

    tts = OpenAITextToSpeech(api_key=EMERGENT_LLM_KEY)
    try:
        audio_bytes = await tts.generate_speech(text=payload.text, model=model, voice=voice)
    except Exception as e:
        logger.exception("TTS generation failed")
        raise HTTPException(status_code=502, detail=f"TTS provider error: {str(e)[:200]}")

    if not audio_bytes:
        raise HTTPException(status_code=502, detail="Empty audio from TTS provider")

    path = f"{user_id}/audio/tts-{uuid.uuid4()}.mp3"
    _supabase_storage_upload(path, audio_bytes, "audio/mpeg")

    return {"path": path, "voice": voice, "model": model, "size": len(audio_bytes)}

# ============== Akily Echo · Stripe Checkout (Pro 19 CHF / 30 days) ==============

class CheckoutIn(BaseModel):
    package_id: str = "pro_monthly"
    origin_url: str

def _supabase_set_plan(user_id: str, plan: str) -> None:
    resp = requests.patch(
        f"{SUPABASE_URL}/rest/v1/profiles",
        headers={
            "apikey": SUPABASE_SERVICE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
        params={"id": f"eq.{user_id}"},
        json={"plan": plan},
        timeout=15,
    )
    if resp.status_code >= 400:
        logger.error(f"Supabase plan update failed: {resp.status_code} {resp.text[:200]}")

@api_router.post("/payments/checkout")
async def create_checkout(payload: CheckoutIn, request: Request, authorization: Optional[str] = Header(default=None)):
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    user = _supabase_user_from_token(authorization)
    user_id = user.get("id")
    user_email = user.get("email", "")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid user")

    pkg = PRICING_PACKAGES.get(payload.package_id)
    if not pkg:
        raise HTTPException(status_code=400, detail="Unknown package")

    origin = payload.origin_url.rstrip("/")
    success_url = f"{origin}/dashboard?checkout=success&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/dashboard?checkout=cancel"

    _stripe_configure()
    try:
        session = stripe.checkout.Session.create(
            mode="payment",
            payment_method_types=["card"],
            line_items=[{
                "price_data": {
                    "currency": pkg["currency"],
                    "product_data": {"name": pkg["label"]},
                    "unit_amount": int(float(pkg["amount"]) * 100),
                },
                "quantity": 1,
            }],
            success_url=success_url,
            cancel_url=cancel_url,
            customer_email=user_email or None,
            metadata={
                "user_id": user_id,
                "user_email": user_email,
                "package_id": payload.package_id,
                "plan": pkg["plan"],
                "days": str(pkg["days"]),
                "source": "akily_echo_web",
            },
        )
    except Exception as e:
        logger.exception("Stripe checkout creation failed")
        raise HTTPException(status_code=502, detail=f"Stripe error: {str(e)[:200]}")

    session_id = session["id"] if hasattr(session, "__getitem__") and "id" in session else getattr(session, "id", None)
    session_url = getattr(session, "url", None) or session["url"]

    await db.payment_transactions.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": session_id,
        "user_id": user_id,
        "user_email": user_email,
        "package_id": payload.package_id,
        "amount": pkg["amount"],
        "currency": pkg["currency"],
        "payment_status": "pending",
        "status": "open",
        "plan_applied": False,
        "created_at": now_iso(),
    })

    return {"url": session_url, "session_id": session_id}

def _stripe_configure():
    """Configure stripe SDK with the right api_key and base URL."""
    stripe.api_key = STRIPE_API_KEY
    if "sk_test_emergent" in (STRIPE_API_KEY or ""):
        stripe.api_base = "https://integrations.emergentagent.com/stripe"

async def _stripe_retrieve_with_retry(session_id: str, max_attempts: int = 20, sleep_s: float = 0.3):
    """The Emergent Stripe proxy is load-balanced across multiple test accounts,
    so a single retrieve-by-id call has ~20% success rate. Retry on 'resource_missing'.
    Uses asyncio.to_thread so we don't block the event loop."""
    import asyncio as _aio
    last_err = None
    for i in range(max_attempts):
        try:
            return await _aio.to_thread(stripe.checkout.Session.retrieve, session_id)
        except stripe.error.InvalidRequestError as e:
            last_err = e
            code = getattr(e, "code", "") or ""
            if code == "resource_missing":
                await _aio.sleep(sleep_s)
                continue
            raise
        except Exception as e:
            last_err = e
            raise
    raise last_err or RuntimeError("Stripe retrieve failed after retries")

async def _apply_plan_if_paid(session_id: str) -> Dict[str, Any]:
    """Idempotent: marks transaction paid and upgrades the user plan exactly once."""
    record = await db.payment_transactions.find_one({"session_id": session_id})
    if not record:
        return {"payment_status": "unknown", "status": "unknown"}
    if record.get("plan_applied"):
        return {"payment_status": record.get("payment_status"), "status": record.get("status"), "already_applied": True}

    _stripe_configure()
    try:
        session = await _stripe_retrieve_with_retry(session_id)
    except Exception as e:
        logger.exception("Stripe status check failed")
        return {"payment_status": "error", "error": str(e)[:200]}

    # StripeObject supports attribute access on present fields. Use getattr with defaults.
    payment_status = getattr(session, "payment_status", "unpaid") or "unpaid"
    status = getattr(session, "status", "open") or "open"
    metadata_raw = getattr(session, "metadata", None)
    if metadata_raw is None:
        metadata = {}
    elif hasattr(metadata_raw, "to_dict_recursive"):
        metadata = {str(k): str(v) for k, v in metadata_raw.to_dict_recursive().items()}
    elif hasattr(metadata_raw, "items"):
        metadata = {str(k): str(v) for k, v in metadata_raw.items()}
    else:
        metadata = {}
    amount_total_cents = getattr(session, "amount_total", None)
    amount_total = (amount_total_cents / 100.0) if amount_total_cents is not None else None
    currency = getattr(session, "currency", None)

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {"payment_status": payment_status, "status": status, "updated_at": now_iso()}},
    )

    if payment_status == "paid":
        user_id = metadata.get("user_id") or record.get("user_id")
        plan = metadata.get("plan", "premium")
        if user_id:
            _supabase_set_plan(user_id, plan)
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {"plan_applied": True, "plan_applied_at": now_iso()}},
            )

    return {"payment_status": payment_status, "status": status, "amount": amount_total, "currency": currency}

@api_router.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    return await _apply_plan_if_paid(session_id)

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Stripe webhook handler. Uses raw stripe SDK to avoid emergentintegrations Pydantic bug
    on StripeObject metadata. Signature verification optional (STRIPE_WEBHOOK_SECRET env)."""
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    body = await request.body()
    signature = request.headers.get("Stripe-Signature", "")
    secret = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
    stripe.api_key = STRIPE_API_KEY

    try:
        if secret:
            event = stripe.Webhook.construct_event(body, signature, secret)
        else:
            # No secret configured (e.g. dev) — parse without verification
            import json as _json
            event = _json.loads(body.decode("utf-8"))
    except Exception as e:
        logger.exception("Stripe webhook parse failed")
        raise HTTPException(status_code=400, detail=f"Webhook error: {str(e)[:200]}")

    obj = (event.get("data") or {}).get("object") or {}
    session_id = obj.get("id") if obj.get("object") == "checkout.session" else None
    event_type = event.get("type", "")
    if session_id and event_type.startswith("checkout.session"):
        await _apply_plan_if_paid(session_id)
    return {"received": True, "event_id": event.get("id")}

# ============== Health ==============
@api_router.get("/")
async def root():
    return {"service": "Auralia API", "status": "ok"}

# ============== Startup ==============
@app.on_event("startup")
async def startup():
    init_storage()
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.projects.create_index("id", unique=True)
    await db.projects.create_index("slug", unique=True)
    await db.projects.create_index("user_id")
    await db.points.create_index("project_id")
    await db.points.create_index("id", unique=True)
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@auralia.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "Auralia2025!")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "name": "Admin",
            "password_hash": hash_password(admin_password),
            "plan": "premium",
            "role": "admin",
            "created_at": now_iso(),
        })
        logger.info(f"Admin user seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

@app.on_event("shutdown")
async def shutdown():
    client.close()

# ============== Mount ==============
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
