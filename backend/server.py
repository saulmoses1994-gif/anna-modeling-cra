from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# ------------------------------------------------------------------
# Config
# ------------------------------------------------------------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
ADMIN_EMAIL = os.environ["ADMIN_EMAIL"]
ADMIN_PASSWORD = os.environ["ADMIN_PASSWORD"]
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRES_HOURS = 24

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Anna Models API")
api = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger("anna-models")


# ------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------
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
        "exp": datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRES_HOURS),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0, "password_hash": 0})
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=401, detail="Admin not found")
    return user


# ------------------------------------------------------------------
# Models
# ------------------------------------------------------------------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class LoginResponse(BaseModel):
    token: str
    user: dict


class ApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = Field(..., min_length=2, max_length=80)
    age: int = Field(..., ge=18, le=70)
    email: EmailStr
    phone: str = Field(..., min_length=5, max_length=30)
    city: str = Field(..., min_length=2, max_length=80)
    height_cm: Optional[int] = Field(None, ge=140, le=210)
    weight_kg: Optional[int] = Field(None, ge=40, le=150)
    dress_size: Optional[str] = Field(None, max_length=20)
    languages: Optional[str] = Field(None, max_length=200)
    availability: Optional[str] = Field(None, max_length=200)
    message: Optional[str] = Field(None, max_length=1000)
    photos: List[str] = Field(default_factory=list)  # base64 data URLs
    consent: bool = True


class ApplicationOut(BaseModel):
    id: str
    name: str
    age: int
    email: str
    phone: str
    city: str
    height_cm: Optional[int] = None
    weight_kg: Optional[int] = None
    dress_size: Optional[str] = None
    languages: Optional[str] = None
    availability: Optional[str] = None
    message: Optional[str] = None
    photos: List[str] = Field(default_factory=list)
    status: str = "new"
    is_read: bool = False
    created_at: str


class StatusUpdate(BaseModel):
    status: str  # new | shortlisted | rejected | hired


class SettingsModel(BaseModel):
    whatsapp: str = "+49 151 0000 0000"
    telegram: str = "annamodels"
    email: str = "contact@annamodels.de"
    hourly_rate_eur: int = 500
    max_monthly_eur: int = 20000


# ------------------------------------------------------------------
# Routes - Public
# ------------------------------------------------------------------
@api.get("/")
async def root():
    return {"status": "ok", "service": "Anna Models API"}


@api.get("/settings", response_model=SettingsModel)
async def get_settings():
    doc = await db.settings.find_one({"id": "global"}, {"_id": 0})
    if not doc:
        return SettingsModel()
    return SettingsModel(**{k: v for k, v in doc.items() if k != "id"})


@api.post("/applications", status_code=201)
async def submit_application(payload: ApplicationCreate):
    # Soft-limit photos size to ~6 MB total base64
    total = sum(len(p) for p in payload.photos)
    if total > 8_000_000:
        raise HTTPException(status_code=413, detail="Photos exceed allowed size (max ~6MB total).")

    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["status"] = "new"
    doc["is_read"] = False
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.applications.insert_one(doc)
    logger.info("New application from %s (%s)", payload.name, payload.email)
    return {"ok": True, "id": doc["id"]}


# ------------------------------------------------------------------
# Routes - Auth
# ------------------------------------------------------------------
@api.post("/auth/login", response_model=LoginResponse)
async def login(payload: LoginRequest):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    return {
        "token": token,
        "user": {"id": user["id"], "email": user["email"], "name": user.get("name"), "role": user.get("role")},
    }


@api.get("/auth/me")
async def me(admin: dict = Depends(get_current_admin)):
    return admin


# ------------------------------------------------------------------
# Routes - Admin
# ------------------------------------------------------------------
@api.get("/admin/stats")
async def admin_stats(admin: dict = Depends(get_current_admin)):
    total = await db.applications.count_documents({})
    unread = await db.applications.count_documents({"is_read": False})
    new = await db.applications.count_documents({"status": "new"})
    shortlisted = await db.applications.count_documents({"status": "shortlisted"})
    hired = await db.applications.count_documents({"status": "hired"})
    rejected = await db.applications.count_documents({"status": "rejected"})
    return {
        "total": total,
        "unread": unread,
        "new": new,
        "shortlisted": shortlisted,
        "hired": hired,
        "rejected": rejected,
    }


@api.get("/admin/applications")
async def list_applications(
    admin: dict = Depends(get_current_admin),
    status: Optional[str] = None,
    limit: int = 200,
):
    query = {}
    if status and status != "all":
        query["status"] = status
    docs = await db.applications.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    # Strip photos from list view for performance
    for d in docs:
        d["photo_count"] = len(d.get("photos", []))
        d["photos"] = []
    return docs


@api.get("/admin/applications/{app_id}")
async def get_application(app_id: str, admin: dict = Depends(get_current_admin)):
    doc = await db.applications.find_one({"id": app_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
    if not doc.get("is_read"):
        await db.applications.update_one({"id": app_id}, {"$set": {"is_read": True}})
        doc["is_read"] = True
    return doc


@api.patch("/admin/applications/{app_id}/status")
async def update_status(app_id: str, payload: StatusUpdate, admin: dict = Depends(get_current_admin)):
    if payload.status not in {"new", "shortlisted", "rejected", "hired"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    result = await db.applications.update_one(
        {"id": app_id}, {"$set": {"status": payload.status}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"ok": True}


@api.delete("/admin/applications/{app_id}")
async def delete_application(app_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.applications.delete_one({"id": app_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"ok": True}


@api.put("/admin/settings", response_model=SettingsModel)
async def update_settings(payload: SettingsModel, admin: dict = Depends(get_current_admin)):
    doc = payload.model_dump()
    doc["id"] = "global"
    await db.settings.update_one({"id": "global"}, {"$set": doc}, upsert=True)
    return payload


# ------------------------------------------------------------------
# Startup
# ------------------------------------------------------------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.applications.create_index("created_at")
    await db.applications.create_index("status")

    existing = await db.users.find_one({"email": ADMIN_EMAIL.lower()})
    if existing is None:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": ADMIN_EMAIL.lower(),
            "password_hash": hash_password(ADMIN_PASSWORD),
            "name": "Administrator",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin user: %s", ADMIN_EMAIL)
    elif not verify_password(ADMIN_PASSWORD, existing.get("password_hash", "")):
        await db.users.update_one(
            {"email": ADMIN_EMAIL.lower()},
            {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}},
        )
        logger.info("Refreshed admin password for: %s", ADMIN_EMAIL)

    # Seed default settings if missing
    if await db.settings.find_one({"id": "global"}) is None:
        defaults = SettingsModel().model_dump()
        defaults["id"] = "global"
        await db.settings.insert_one(defaults)


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
