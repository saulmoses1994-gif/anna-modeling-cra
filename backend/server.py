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
    site_url: str = "https://anna-modeling.com"


class ArticleBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    slug: str = Field(..., min_length=2, max_length=200, pattern=r"^[a-z0-9\-]+$")
    excerpt: Optional[str] = Field(None, max_length=500)
    content_html: str = Field(..., min_length=1)
    cover_image: Optional[str] = None  # data URL or external URL
    cover_alt: Optional[str] = Field(None, max_length=200)
    meta_title: Optional[str] = Field(None, max_length=200)
    meta_description: Optional[str] = Field(None, max_length=300)
    language: str = Field("de", pattern=r"^(de|en|ru|es|pt|pl)$")
    status: str = Field("draft", pattern=r"^(draft|published)$")
    published_at: Optional[str] = None  # ISO string
    author: Optional[str] = Field("Anna Modeling", max_length=100)
    category: Optional[str] = Field(None, max_length=100)


class ArticleCreate(ArticleBase):
    pass


class ArticleUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = Field(None, pattern=r"^[a-z0-9\-]+$")
    excerpt: Optional[str] = None
    content_html: Optional[str] = None
    cover_image: Optional[str] = None
    cover_alt: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    language: Optional[str] = Field(None, pattern=r"^(de|en|ru|es|pt|pl)$")
    status: Optional[str] = Field(None, pattern=r"^(draft|published)$")
    published_at: Optional[str] = None
    author: Optional[str] = None
    category: Optional[str] = None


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
# Routes - Articles (Blog)
# ------------------------------------------------------------------
@api.get("/articles")
async def list_articles(language: Optional[str] = None, limit: int = 100):
    query = {"status": "published"}
    if language:
        query["language"] = language
    docs = await db.articles.find(query, {"_id": 0, "content_html": 0}).sort("published_at", -1).to_list(limit)
    return docs


@api.get("/articles/{slug}")
async def get_article(slug: str):
    doc = await db.articles.find_one({"slug": slug, "status": "published"}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    return doc


@api.get("/admin/articles")
async def list_admin_articles(admin: dict = Depends(get_current_admin), language: Optional[str] = None):
    query = {}
    if language:
        query["language"] = language
    docs = await db.articles.find(query, {"_id": 0, "content_html": 0}).sort("created_at", -1).to_list(500)
    return docs


@api.get("/admin/articles/{article_id}")
async def get_admin_article(article_id: str, admin: dict = Depends(get_current_admin)):
    doc = await db.articles.find_one({"id": article_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    return doc


@api.post("/admin/articles", status_code=201)
async def create_article(payload: ArticleCreate, admin: dict = Depends(get_current_admin)):
    existing = await db.articles.find_one({"slug": payload.slug})
    if existing:
        raise HTTPException(status_code=409, detail="Slug already exists")
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    doc["created_at"] = now
    doc["updated_at"] = now
    if payload.status == "published" and not payload.published_at:
        doc["published_at"] = now
    await db.articles.insert_one(doc)
    return {"ok": True, "id": doc["id"], "slug": doc["slug"]}


@api.put("/admin/articles/{article_id}")
async def update_article(article_id: str, payload: ArticleUpdate, admin: dict = Depends(get_current_admin)):
    existing = await db.articles.find_one({"id": article_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Article not found")
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if updates.get("slug") and updates["slug"] != existing["slug"]:
        clash = await db.articles.find_one({"slug": updates["slug"]})
        if clash:
            raise HTTPException(status_code=409, detail="Slug already exists")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    if updates.get("status") == "published" and not existing.get("published_at") and not updates.get("published_at"):
        updates["published_at"] = updates["updated_at"]
    await db.articles.update_one({"id": article_id}, {"$set": updates})
    return {"ok": True}


@api.delete("/admin/articles/{article_id}")
async def delete_article(article_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.articles.delete_one({"id": article_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Article not found")
    return {"ok": True}


# ------------------------------------------------------------------
# Sitemap & Robots
# ------------------------------------------------------------------
from fastapi.responses import Response


@api.get("/sitemap.xml")
async def sitemap():
    settings_doc = await db.settings.find_one({"id": "global"}, {"_id": 0})
    site_url = (settings_doc or {}).get("site_url") or "https://anna-modeling.com"
    site_url = site_url.rstrip("/")

    langs = ["de", "en", "ru", "es", "pt", "pl"]
    urls = [
        {"loc": f"{site_url}/", "priority": "1.0", "changefreq": "weekly"},
        {"loc": f"{site_url}/blog", "priority": "0.8", "changefreq": "daily"},
    ]

    articles = await db.articles.find(
        {"status": "published"}, {"_id": 0, "slug": 1, "updated_at": 1, "language": 1}
    ).to_list(5000)
    for a in articles:
        urls.append({
            "loc": f"{site_url}/blog/{a['slug']}",
            "lastmod": a.get("updated_at"),
            "priority": "0.7",
            "changefreq": "monthly",
        })

    parts = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        parts.append("<url>")
        parts.append(f"<loc>{u['loc']}</loc>")
        if u.get("lastmod"):
            parts.append(f"<lastmod>{u['lastmod']}</lastmod>")
        parts.append(f"<changefreq>{u['changefreq']}</changefreq>")
        parts.append(f"<priority>{u['priority']}</priority>")
        parts.append("</url>")
    parts.append("</urlset>")
    return Response(content="".join(parts), media_type="application/xml")


@api.get("/robots.txt")
async def robots():
    settings_doc = await db.settings.find_one({"id": "global"}, {"_id": 0})
    site_url = (settings_doc or {}).get("site_url") or "https://anna-modeling.com"
    body = f"User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: {site_url.rstrip('/')}/api/sitemap.xml\n"
    return Response(content=body, media_type="text/plain")


# ------------------------------------------------------------------
# Startup
# ------------------------------------------------------------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.applications.create_index("created_at")
    await db.applications.create_index("status")
    await db.articles.create_index("slug", unique=True)
    await db.articles.create_index([("status", 1), ("published_at", -1)])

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
