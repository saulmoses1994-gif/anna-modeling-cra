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


class LangContent(BaseModel):
    """Per-language article content bundle."""
    title: str = ""
    slug: str = ""
    h1: str = ""
    excerpt: str = ""
    content_html: str = ""
    meta_title: str = ""
    meta_description: str = ""
    og_title: str = ""
    og_description: str = ""
    cover_alt: str = ""
    category: str = ""
    tags: List[str] = Field(default_factory=list)


class FaqItem(BaseModel):
    q_de: str = ""
    a_de: str = ""
    q_en: str = ""
    a_en: str = ""


class ArticleModel(BaseModel):
    id: Optional[str] = None
    de: LangContent = Field(default_factory=LangContent)
    en: LangContent = Field(default_factory=LangContent)
    cover_image: Optional[str] = None
    og_image: Optional[str] = None
    author: str = "Anna Modeling"
    status: str = Field("draft", pattern=r"^(draft|scheduled|published|archived)$")
    index_flag: bool = True
    follow_flag: bool = True
    published_at: Optional[str] = None
    scheduled_at: Optional[str] = None
    unpublish_at: Optional[str] = None
    featured: bool = False
    faqs: List[FaqItem] = Field(default_factory=list)
    canonical_de: Optional[str] = None
    canonical_en: Optional[str] = None


# ------------------------------------------------------------------
# Public blog endpoints (bilingual)
# ------------------------------------------------------------------
def _strip_article(a: dict, keep_content: bool = False) -> dict:
    a = dict(a)
    a.pop("_id", None)
    if not keep_content:
        for lang in ("de", "en"):
            if lang in a and isinstance(a[lang], dict):
                a[lang] = {k: v for k, v in a[lang].items() if k != "content_html"}
    return a


def _word_count(html: str) -> int:
    import re
    text = re.sub(r"<[^>]+>", " ", html or "")
    text = re.sub(r"\s+", " ", text).strip()
    return len(text.split()) if text else 0


@api.get("/blog/list")
async def blog_list(lang: str = "de", limit: int = 100):
    if lang not in ("de", "en"):
        raise HTTPException(status_code=400, detail="lang must be 'de' or 'en'")
    query = {"status": "published", f"{lang}.slug": {"$ne": ""}, f"{lang}.title": {"$ne": ""}}
    docs = await db.articles.find(query).sort("published_at", -1).to_list(limit)
    return [_strip_article(d) for d in docs]


@api.get("/blog/article")
async def blog_article(slug: str, lang: str = "de"):
    if lang not in ("de", "en"):
        raise HTTPException(status_code=400, detail="lang must be 'de' or 'en'")
    field = f"{lang}.slug"
    doc = await db.articles.find_one({field: slug, "status": "published"})
    if not doc:
        # Check redirects
        redirect = await db.redirects.find_one({"from_slug": slug, "language": lang})
        if redirect:
            return {"redirect_to": redirect["to_slug"]}
        raise HTTPException(status_code=404, detail="Article not found")
    return _strip_article(doc, keep_content=True)


@api.get("/blog/related")
async def blog_related(id: str, lang: str = "de", limit: int = 3):
    art = await db.articles.find_one({"id": id})
    if not art:
        return []
    lc = art.get(lang, {}) or {}
    category = lc.get("category") or ""
    tags = lc.get("tags") or []
    query = {
        "id": {"$ne": id},
        "status": "published",
        f"{lang}.slug": {"$ne": ""},
    }
    or_conds = []
    if category:
        or_conds.append({f"{lang}.category": category})
    if tags:
        or_conds.append({f"{lang}.tags": {"$in": tags}})
    if or_conds:
        query["$or"] = or_conds
    docs = await db.articles.find(query).sort("published_at", -1).to_list(limit)
    return [_strip_article(d) for d in docs]


# ------------------------------------------------------------------
# Admin blog endpoints
# ------------------------------------------------------------------
@api.get("/admin/blog/articles")
async def admin_list_articles(admin: dict = Depends(get_current_admin), status: Optional[str] = None, q: Optional[str] = None):
    query = {}
    if status and status != "all":
        query["status"] = status
    if q:
        query["$or"] = [
            {"de.title": {"$regex": q, "$options": "i"}},
            {"en.title": {"$regex": q, "$options": "i"}},
            {"de.slug": {"$regex": q, "$options": "i"}},
            {"en.slug": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.articles.find(query).sort("updated_at", -1).to_list(1000)
    result = []
    for d in docs:
        s = _strip_article(d)
        de = d.get("de", {}) or {}
        en = d.get("en", {}) or {}
        s["word_count_de"] = _word_count(de.get("content_html", ""))
        s["word_count_en"] = _word_count(en.get("content_html", ""))
        s["completeness"] = {
            "de": bool(de.get("title") and de.get("slug") and de.get("content_html")),
            "en": bool(en.get("title") and en.get("slug") and en.get("content_html")),
        }
        result.append(s)
    return result


@api.get("/admin/blog/articles/{article_id}")
async def admin_get_article(article_id: str, admin: dict = Depends(get_current_admin)):
    doc = await db.articles.find_one({"id": article_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    return _strip_article(doc, keep_content=True)


async def _check_slug_conflict(slug: str, lang: str, exclude_id: Optional[str] = None):
    if not slug:
        return
    q = {f"{lang}.slug": slug}
    if exclude_id:
        q["id"] = {"$ne": exclude_id}
    if await db.articles.find_one(q):
        raise HTTPException(status_code=409, detail=f"Slug '{slug}' already in use ({lang.upper()})")


@api.post("/admin/blog/articles", status_code=201)
async def admin_create_article(payload: ArticleModel, admin: dict = Depends(get_current_admin)):
    if payload.de.slug:
        await _check_slug_conflict(payload.de.slug, "de")
    if payload.en.slug:
        await _check_slug_conflict(payload.en.slug, "en")
    if payload.status == "scheduled" and not payload.scheduled_at:
        raise HTTPException(status_code=400, detail="scheduled_at is required when status is 'scheduled'.")
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    doc["created_at"] = now
    doc["updated_at"] = now
    if payload.status == "published" and not payload.published_at:
        doc["published_at"] = now
    await db.articles.insert_one(doc)
    await _snapshot_revision(doc, admin, "create")
    return {"ok": True, "id": doc["id"]}


@api.put("/admin/blog/articles/{article_id}")
async def admin_update_article(article_id: str, payload: ArticleModel, admin: dict = Depends(get_current_admin)):
    existing = await db.articles.find_one({"id": article_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Article not found")

    # slug conflict + create 301 redirects if slug changed on a published article
    old_de = (existing.get("de") or {}).get("slug", "")
    old_en = (existing.get("en") or {}).get("slug", "")
    new_de = payload.de.slug
    new_en = payload.en.slug

    if new_de and new_de != old_de:
        await _check_slug_conflict(new_de, "de", exclude_id=article_id)
    if new_en and new_en != old_en:
        await _check_slug_conflict(new_en, "en", exclude_id=article_id)
    if payload.status == "scheduled" and not payload.scheduled_at:
        raise HTTPException(status_code=400, detail="scheduled_at is required when status is 'scheduled'.")

    updates = payload.model_dump()
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    if payload.status == "published" and not existing.get("published_at") and not payload.published_at:
        updates["published_at"] = updates["updated_at"]

    await db.articles.update_one({"id": article_id}, {"$set": updates})

    # Create 301 redirects for changed slugs on previously published articles.
    # Guardrails: skip if new slug is empty; if a redirect for the new slug already
    # exists (would form a chain/loop), remove it to keep chains at length 1.
    if existing.get("status") == "published":
        if old_de and new_de and old_de != new_de:
            await db.redirects.delete_many({"from_slug": new_de, "language": "de"})
            await db.redirects.update_one(
                {"from_slug": old_de, "language": "de"},
                {"$set": {"from_slug": old_de, "to_slug": new_de, "language": "de", "article_id": article_id, "created_at": updates["updated_at"]}},
                upsert=True,
            )
            # Follow-through: any existing redirect that pointed to old_de must now point to new_de
            await db.redirects.update_many(
                {"to_slug": old_de, "language": "de"},
                {"$set": {"to_slug": new_de}},
            )
        if old_en and new_en and old_en != new_en:
            await db.redirects.delete_many({"from_slug": new_en, "language": "en"})
            await db.redirects.update_one(
                {"from_slug": old_en, "language": "en"},
                {"$set": {"from_slug": old_en, "to_slug": new_en, "language": "en", "article_id": article_id, "created_at": updates["updated_at"]}},
                upsert=True,
            )
            await db.redirects.update_many(
                {"to_slug": old_en, "language": "en"},
                {"$set": {"to_slug": new_en}},
            )
    # Snapshot revision (uses the pre-update document to preserve history of what was live)
    await _snapshot_revision(existing, admin, "update")
    return {"ok": True}


@api.delete("/admin/blog/articles/{article_id}")
async def admin_delete_article(article_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.articles.delete_one({"id": article_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Article not found")
    # Also drop the revision history for the deleted article.
    await db.article_revisions.delete_many({"article_id": article_id})
    return {"ok": True}


@api.post("/admin/blog/scheduler/tick")
async def admin_scheduler_tick(admin: dict = Depends(get_current_admin)):
    """Manually trigger the schedule watcher (useful for QA)."""
    return await _run_schedule_transitions()


@api.get("/admin/blog/scheduler/upcoming")
async def admin_scheduler_upcoming(admin: dict = Depends(get_current_admin)):
    """Preview what will transition soon."""
    now_iso = datetime.now(timezone.utc).isoformat()
    scheduled = await db.articles.find(
        {"status": "scheduled", "scheduled_at": {"$ne": None}},
        {"_id": 0, "id": 1, "status": 1, "scheduled_at": 1, "de.title": 1, "en.title": 1},
    ).sort("scheduled_at", 1).to_list(50)
    unpublish = await db.articles.find(
        {"status": "published", "unpublish_at": {"$ne": None}},
        {"_id": 0, "id": 1, "status": 1, "unpublish_at": 1, "de.title": 1, "en.title": 1},
    ).sort("unpublish_at", 1).to_list(50)
    return {"now": now_iso, "scheduled_to_publish": scheduled, "scheduled_to_unpublish": unpublish}


# ------------------------------------------------------------------
# Article revisions (versioning + one-click restore)
# ------------------------------------------------------------------
def _revision_summary(article: dict) -> dict:
    """Short human-readable summary for the revision list UI."""
    de = article.get("de") or {}
    en = article.get("en") or {}
    return {
        "status": article.get("status"),
        "de_title": de.get("title", ""),
        "de_slug": de.get("slug", ""),
        "en_title": en.get("title", ""),
        "en_slug": en.get("slug", ""),
        "word_count_de": _word_count(de.get("content_html", "")),
        "word_count_en": _word_count(en.get("content_html", "")),
        "cover_image": bool(article.get("cover_image")),
    }


async def _snapshot_revision(article: dict, admin: dict, kind: str) -> str:
    """Persist a full snapshot of the article as a revision."""
    aid = article.get("id")
    if not aid:
        return ""
    snap = {k: v for k, v in article.items() if k != "_id"}
    rid = str(uuid.uuid4())
    doc = {
        "id": rid,
        "article_id": aid,
        "kind": kind,  # 'create' | 'update' | 'pre-restore'
        "created_at": datetime.now(timezone.utc).isoformat(),
        "author_id": (admin or {}).get("id"),
        "author_email": (admin or {}).get("email"),
        "author_name": (admin or {}).get("name") or (admin or {}).get("email") or "admin",
        "summary": _revision_summary(snap),
        "snapshot": snap,
    }
    await db.article_revisions.insert_one(doc)
    # Keep the last 50 revisions per article to bound growth.
    old = await db.article_revisions.find(
        {"article_id": aid}, {"_id": 1, "created_at": 1},
    ).sort("created_at", -1).skip(50).to_list(1000)
    if old:
        await db.article_revisions.delete_many({"_id": {"$in": [o["_id"] for o in old]}})
    return rid


@api.get("/admin/blog/articles/{article_id}/revisions")
async def admin_list_revisions(article_id: str, admin: dict = Depends(get_current_admin)):
    art = await db.articles.find_one({"id": article_id})
    if not art:
        raise HTTPException(status_code=404, detail="Article not found")
    docs = await db.article_revisions.find(
        {"article_id": article_id},
        {"_id": 0, "snapshot": 0},
    ).sort("created_at", -1).to_list(200)
    return docs


@api.get("/admin/blog/articles/{article_id}/revisions/{revision_id}")
async def admin_get_revision(article_id: str, revision_id: str, admin: dict = Depends(get_current_admin)):
    doc = await db.article_revisions.find_one(
        {"article_id": article_id, "id": revision_id},
        {"_id": 0},
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Revision not found")
    return doc


@api.post("/admin/blog/articles/{article_id}/revisions/{revision_id}/restore")
async def admin_restore_revision(article_id: str, revision_id: str, admin: dict = Depends(get_current_admin)):
    """Restore an article to a previous revision. Snapshots the current state
    first (as kind='pre-restore') so the restore itself is reversible.
    Note: slug conflicts with OTHER published articles will 409.
    """
    current = await db.articles.find_one({"id": article_id})
    if not current:
        raise HTTPException(status_code=404, detail="Article not found")
    rev = await db.article_revisions.find_one({"article_id": article_id, "id": revision_id})
    if not rev:
        raise HTTPException(status_code=404, detail="Revision not found")

    snap = rev.get("snapshot") or {}
    de_slug = (snap.get("de") or {}).get("slug", "")
    en_slug = (snap.get("en") or {}).get("slug", "")
    cur_de_slug = (current.get("de") or {}).get("slug", "")
    cur_en_slug = (current.get("en") or {}).get("slug", "")

    # If the restored slug is different from current and collides with a
    # different article, reject with 409 (preserves unique-slug guarantee).
    if de_slug and de_slug != cur_de_slug:
        await _check_slug_conflict(de_slug, "de", exclude_id=article_id)
    if en_slug and en_slug != cur_en_slug:
        await _check_slug_conflict(en_slug, "en", exclude_id=article_id)

    # Snapshot current state before overwriting so the admin can undo.
    await _snapshot_revision(current, admin, "pre-restore")

    # Build the restored document. Preserve the article id + created_at;
    # bump updated_at; keep the original published_at if it existed on
    # the snapshot, else fall back to the current article's value.
    now = datetime.now(timezone.utc).isoformat()
    restored = {k: v for k, v in snap.items() if k not in ("_id",)}
    restored["id"] = article_id
    restored["created_at"] = current.get("created_at") or snap.get("created_at") or now
    restored["updated_at"] = now
    if not restored.get("published_at"):
        restored["published_at"] = current.get("published_at")

    # Manage 301 redirects if the current live slug differs from the restored slug.
    if current.get("status") == "published":
        if cur_de_slug and de_slug and cur_de_slug != de_slug:
            await db.redirects.delete_many({"from_slug": de_slug, "language": "de"})
            await db.redirects.update_one(
                {"from_slug": cur_de_slug, "language": "de"},
                {"$set": {"from_slug": cur_de_slug, "to_slug": de_slug, "language": "de", "article_id": article_id, "created_at": now}},
                upsert=True,
            )
            await db.redirects.update_many({"to_slug": cur_de_slug, "language": "de"}, {"$set": {"to_slug": de_slug}})
        if cur_en_slug and en_slug and cur_en_slug != en_slug:
            await db.redirects.delete_many({"from_slug": en_slug, "language": "en"})
            await db.redirects.update_one(
                {"from_slug": cur_en_slug, "language": "en"},
                {"$set": {"from_slug": cur_en_slug, "to_slug": en_slug, "language": "en", "article_id": article_id, "created_at": now}},
                upsert=True,
            )
            await db.redirects.update_many({"to_slug": cur_en_slug, "language": "en"}, {"$set": {"to_slug": en_slug}})

    await db.articles.replace_one({"id": article_id}, restored)
    return {"ok": True, "restored_from": revision_id, "at": now}


@api.post("/admin/blog/articles/{article_id}/duplicate", status_code=201)
async def admin_duplicate_article(article_id: str, admin: dict = Depends(get_current_admin)):
    original = await db.articles.find_one({"id": article_id})
    if not original:
        raise HTTPException(status_code=404, detail="Article not found")
    original.pop("_id", None)
    original["id"] = str(uuid.uuid4())
    original["status"] = "draft"
    original["published_at"] = None
    now = datetime.now(timezone.utc).isoformat()
    original["created_at"] = now
    original["updated_at"] = now
    for lang in ("de", "en"):
        lc = original.get(lang) or {}
        if lc.get("slug"):
            lc["slug"] = f"{lc['slug']}-copy"
        if lc.get("title"):
            lc["title"] = f"{lc['title']} (Copy)"
        original[lang] = lc
    await db.articles.insert_one(original)
    return {"ok": True, "id": original["id"]}


@api.post("/admin/blog/preview-token/{article_id}")
async def admin_preview_token(article_id: str, admin: dict = Depends(get_current_admin)):
    """Return a signed preview token bound to a specific article + random jti."""
    art = await db.articles.find_one({"id": article_id})
    if not art:
        raise HTTPException(status_code=404, detail="Article not found")
    jti = str(uuid.uuid4())
    payload = {
        "purpose": "preview",
        "aid": article_id,
        "jti": jti,
        "sub": admin["id"],
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=2),
    }
    return {"token": jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)}


@api.post("/admin/blog/preview-token/{article_id}/revoke")
async def admin_revoke_preview_tokens(article_id: str, admin: dict = Depends(get_current_admin)):
    """Revoke all outstanding preview tokens for the article by bumping its revocation epoch."""
    await db.articles.update_one(
        {"id": article_id},
        {"$set": {"preview_epoch": datetime.now(timezone.utc).isoformat()}},
    )
    return {"ok": True}


@api.get("/blog/preview")
async def blog_preview(id: str, token: str, lang: str = "de"):
    """Draft preview endpoint. `id` may be the article id or the current slug."""
    try:
        p = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if p.get("purpose") != "preview":
            raise HTTPException(status_code=401, detail="Invalid token")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired preview token")

    article_id = p.get("aid")
    doc = await db.articles.find_one({"id": article_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Article not found")
    # id in query must match either the article_id or its current slug for the requested language
    if id != article_id and id != (doc.get(lang, {}) or {}).get("slug"):
        raise HTTPException(status_code=401, detail="Token is not valid for this URL")

    epoch = doc.get("preview_epoch")
    if epoch:
        try:
            epoch_dt = datetime.fromisoformat(epoch.replace("Z", "+00:00"))
            issued = p.get("iat")
            if issued and datetime.fromtimestamp(issued, tz=timezone.utc) < epoch_dt:
                raise HTTPException(status_code=401, detail="Token revoked")
        except (ValueError, TypeError):
            pass
    return _strip_article(doc, keep_content=True)


# ------------------------------------------------------------------
# Redirects
# ------------------------------------------------------------------
@api.get("/blog/redirect")
async def check_redirect(slug: str, lang: str = "de"):
    r = await db.redirects.find_one({"from_slug": slug, "language": lang}, {"_id": 0})
    if not r:
        return {"redirect": None}
    # Do not redirect if target article is missing or not published
    art = await db.articles.find_one({"id": r.get("article_id"), "status": "published"})
    if not art:
        return {"redirect": None}
    if (art.get(lang, {}) or {}).get("slug") != r["to_slug"]:
        return {"redirect": None}
    return {"redirect": r["to_slug"]}


@api.get("/admin/blog/redirects")
async def admin_list_redirects(admin: dict = Depends(get_current_admin)):
    docs = await db.redirects.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


@api.delete("/admin/blog/redirects/{from_slug}/{language}")
async def admin_delete_redirect(from_slug: str, language: str, admin: dict = Depends(get_current_admin)):
    await db.redirects.delete_one({"from_slug": from_slug, "language": language})
    return {"ok": True}


# ------------------------------------------------------------------
# Internal link suggestions
# ------------------------------------------------------------------
@api.get("/admin/blog/internal-links")
async def admin_internal_links(admin: dict = Depends(get_current_admin), lang: str = "de"):
    """Return list of published articles + site landmarks for the internal-link picker."""
    field = f"{lang}.slug"
    prefix = "/blog/" if lang == "de" else "/en/blog/"
    docs = await db.articles.find({"status": "published", field: {"$ne": ""}}, {"_id": 0}).sort("published_at", -1).to_list(500)
    items = []
    for d in docs:
        lc = d.get(lang, {}) or {}
        if not lc.get("slug"):
            continue
        items.append({
            "type": "article",
            "title": lc.get("title", ""),
            "url": f"{prefix}{lc['slug']}",
            "excerpt": lc.get("excerpt", ""),
        })
    # site landmarks
    root = "/" if lang == "de" else "/"
    landmarks = [
        {"type": "landmark", "title": "Apply / Application form", "url": f"{root}#apply"},
        {"type": "landmark", "title": "Earnings & Compensation", "url": f"{root}#earnings"},
        {"type": "landmark", "title": "Discretion & Privacy", "url": f"{root}#discretion"},
        {"type": "landmark", "title": "FAQ", "url": f"{root}#faq"},
    ]
    return {"articles": items, "landmarks": landmarks}


# ------------------------------------------------------------------
# Reusable content blocks (snippets)
# ------------------------------------------------------------------
class SnippetIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    html: str = Field(..., min_length=1, max_length=20_000)


@api.get("/admin/blog/snippets")
async def admin_list_snippets(admin: dict = Depends(get_current_admin)):
    docs = await db.article_snippets.find({}, {"_id": 0}).sort("updated_at", -1).to_list(500)
    return docs


@api.post("/admin/blog/snippets", status_code=201)
async def admin_create_snippet(payload: SnippetIn, admin: dict = Depends(get_current_admin)):
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "id": str(uuid.uuid4()),
        "title": payload.title.strip(),
        "html": payload.html,
        "created_at": now,
        "updated_at": now,
        "author_id": admin.get("id"),
    }
    await db.article_snippets.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/admin/blog/snippets/{snippet_id}")
async def admin_delete_snippet(snippet_id: str, admin: dict = Depends(get_current_admin)):
    r = await db.article_snippets.delete_one({"id": snippet_id})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Snippet not found")
    return {"ok": True}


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
# Sitemap & Robots (bilingual, hreflang-aware)
# ------------------------------------------------------------------
from fastapi.responses import Response


@api.get("/sitemap.xml")
async def sitemap():
    settings_doc = await db.settings.find_one({"id": "global"}, {"_id": 0})
    site_url = ((settings_doc or {}).get("site_url") or "https://anna-modeling.com").rstrip("/")

    entries = [
        {"loc": f"{site_url}/", "priority": "1.0", "changefreq": "weekly", "alt": [("de", f"{site_url}/"), ("en", f"{site_url}/?lang=en"), ("x-default", f"{site_url}/")]},
        {"loc": f"{site_url}/blog", "priority": "0.8", "changefreq": "daily", "alt": [("de", f"{site_url}/blog"), ("en", f"{site_url}/en/blog"), ("x-default", f"{site_url}/blog")]},
        {"loc": f"{site_url}/en/blog", "priority": "0.8", "changefreq": "daily", "alt": [("de", f"{site_url}/blog"), ("en", f"{site_url}/en/blog"), ("x-default", f"{site_url}/blog")]},
    ]

    docs = await db.articles.find({"status": "published"}).to_list(5000)
    for d in docs:
        de = d.get("de", {}) or {}
        en = d.get("en", {}) or {}
        lastmod = d.get("updated_at") or d.get("published_at")
        de_url = f"{site_url}/blog/{de['slug']}" if de.get("slug") else None
        en_url = f"{site_url}/en/blog/{en['slug']}" if en.get("slug") else None
        alt = []
        if de_url:
            alt.append(("de", de_url))
        if en_url:
            alt.append(("en", en_url))
        alt.append(("x-default", de_url or en_url or site_url))
        if de_url:
            entries.append({"loc": de_url, "lastmod": lastmod, "priority": "0.7", "changefreq": "monthly", "alt": alt})
        if en_url:
            entries.append({"loc": en_url, "lastmod": lastmod, "priority": "0.7", "changefreq": "monthly", "alt": alt})

    parts = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for u in entries:
        parts.append("<url>")
        parts.append(f"<loc>{u['loc']}</loc>")
        if u.get("lastmod"):
            parts.append(f"<lastmod>{u['lastmod']}</lastmod>")
        parts.append(f"<changefreq>{u['changefreq']}</changefreq>")
        parts.append(f"<priority>{u['priority']}</priority>")
        for hreflang, href in u.get("alt", []):
            parts.append(f'<xhtml:link rel="alternate" hreflang="{hreflang}" href="{href}"/>')
        parts.append("</url>")
    parts.append("</urlset>")
    return Response(content="".join(parts), media_type="application/xml")


@api.get("/robots.txt")
async def robots():
    settings_doc = await db.settings.find_one({"id": "global"}, {"_id": 0})
    site_url = ((settings_doc or {}).get("site_url") or "https://anna-modeling.com").rstrip("/")
    body = (
        f"User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /blog/preview\n\n"
        f"Sitemap: {site_url}/sitemap.xml\n"
    )
    return Response(content=body, media_type="text/plain")


# ------------------------------------------------------------------
# Startup
# ------------------------------------------------------------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.applications.create_index("created_at")
    await db.applications.create_index("status")
    # Blog: allow bilingual paired slugs — unique per language (partial)
    try:
        await db.articles.drop_indexes()
    except Exception:
        pass
    await db.articles.create_index("id", unique=True, sparse=True)
    await db.articles.create_index("de.slug", unique=True, partialFilterExpression={"de.slug": {"$type": "string", "$gt": ""}})
    await db.articles.create_index("en.slug", unique=True, partialFilterExpression={"en.slug": {"$type": "string", "$gt": ""}})
    await db.articles.create_index([("status", 1), ("published_at", -1)])
    await db.redirects.create_index([("from_slug", 1), ("language", 1)], unique=True)
    await db.article_revisions.create_index([("article_id", 1), ("created_at", -1)])
    await db.article_revisions.create_index("id", unique=True, sparse=True)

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

    # Kick off the schedule watcher (auto publish / unpublish).
    import asyncio
    asyncio.create_task(_schedule_watcher())


async def _run_schedule_transitions() -> dict:
    """Promote any due scheduled articles and archive any due unpublish articles.
    Returns a small report dict — also used by the admin manual-tick endpoint.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    published = []
    archived = []

    # scheduled -> published when scheduled_at <= now
    async for doc in db.articles.find({
        "status": "scheduled",
        "scheduled_at": {"$ne": None, "$lte": now_iso},
    }):
        aid = doc.get("id")
        await db.articles.update_one(
            {"id": aid},
            {"$set": {
                "status": "published",
                "published_at": doc.get("published_at") or now_iso,
                "updated_at": now_iso,
            }},
        )
        # Snapshot the transition for the revision log
        await _snapshot_revision({**doc, "status": "published"}, {"id": "system", "email": "scheduler@system", "name": "Scheduler"}, "schedule-publish")
        published.append(aid)
        logger.info("Scheduler: published article %s", aid)

    # published -> archived when unpublish_at <= now
    async for doc in db.articles.find({
        "status": "published",
        "unpublish_at": {"$ne": None, "$lte": now_iso},
    }):
        aid = doc.get("id")
        await db.articles.update_one(
            {"id": aid},
            {"$set": {"status": "archived", "updated_at": now_iso}},
        )
        await _snapshot_revision({**doc, "status": "archived"}, {"id": "system", "email": "scheduler@system", "name": "Scheduler"}, "schedule-unpublish")
        archived.append(aid)
        logger.info("Scheduler: archived article %s", aid)

    return {"published": published, "archived": archived, "at": now_iso}


async def _schedule_watcher():
    """Runs forever alongside the app, ticking once per minute."""
    import asyncio
    # Short initial delay so the app finishes booting before we hit Mongo.
    await asyncio.sleep(10)
    while True:
        try:
            await _run_schedule_transitions()
        except Exception as e:  # never let the loop die
            logger.exception("Scheduler tick failed: %s", e)
        await asyncio.sleep(60)


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)


# ======================================================================
# SSR Blog Renderer (Option A per Emergent Support)
# Real server-rendered HTML for /blog, /en/blog, /blog/{slug}, /en/blog/{slug}.
# Returns HTTP 301 for redirected slugs, HTTP 404 for unknown/draft/archived.
# ======================================================================
from fastapi.responses import HTMLResponse, RedirectResponse, PlainTextResponse
import html as _html
import json as _json


def _esc(s):
    return _html.escape(s or "", quote=True)


def _site_url_from_request(request):
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or "anna-modeling.com"
    return f"{proto}://{host}"


def _render_ssr_article(article, lang, site_url, is_preview=False):
    lc = article.get(lang) or {}
    other = "en" if lang == "de" else "de"
    olc = article.get(other) or {}
    path = f"/blog/{lc.get('slug', '')}" if lang == "de" else f"/en/blog/{lc.get('slug', '')}"
    canonical = f"{site_url}{path}"
    de_url = f"{site_url}/blog/{article['de']['slug']}" if article.get('de', {}).get('slug') else None
    en_url = f"{site_url}/en/blog/{article['en']['slug']}" if article.get('en', {}).get('slug') else None
    meta_title = lc.get("meta_title") or lc.get("title") or ""
    meta_desc = lc.get("meta_description") or lc.get("excerpt") or ""
    og_title = lc.get("og_title") or meta_title
    og_desc = lc.get("og_description") or meta_desc
    h1 = lc.get("h1") or lc.get("title") or ""
    cover = article.get("cover_image") or ""
    cover_alt = lc.get("cover_alt") or lc.get("title") or ""
    author = article.get("author") or "Anna Modeling"
    pub_at = article.get("published_at") or ""
    mod_at = article.get("updated_at") or pub_at
    noindex = is_preview or not article.get("index_flag", True)
    robots = "noindex, nofollow" if noindex else "index, follow"

    visible_faqs = [f for f in (article.get("faqs") or []) if (f.get(f"q_{lang}") and f.get(f"a_{lang}"))]

    breadcrumb_label = "Journal" if lang == "de" else "Journal"
    blog_root = "/blog" if lang == "de" else "/en/blog"

    json_ld_article = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": h1,
        "description": meta_desc,
        "image": [cover] if cover else None,
        "datePublished": pub_at,
        "dateModified": mod_at,
        "author": {"@type": "Person", "name": author},
        "publisher": {"@type": "Organization", "name": "Anna Modeling", "logo": {"@type": "ImageObject", "url": f"{site_url}/logo.png"}},
        "mainEntityOfPage": {"@type": "WebPage", "@id": canonical},
        "inLanguage": lang,
        "articleSection": lc.get("category") or None,
        "keywords": ", ".join(lc.get("tags", [])) or None,
    }
    json_ld_bc = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Anna Modeling", "item": site_url},
            {"@type": "ListItem", "position": 2, "name": breadcrumb_label, "item": f"{site_url}{blog_root}"},
            {"@type": "ListItem", "position": 3, "name": lc.get("title", ""), "item": canonical},
        ],
    }
    scripts = [json_ld_article, json_ld_bc]
    if visible_faqs:
        scripts.append({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {"@type": "Question", "name": f[f"q_{lang}"], "acceptedAnswer": {"@type": "Answer", "text": f[f"a_{lang}"]}}
                for f in visible_faqs
            ],
        })

    faqs_html = ""
    if visible_faqs:
        faq_title = "Häufige Fragen" if lang == "de" else "Frequently Asked Questions"
        item_parts = []
        for f in visible_faqs:
            q = _esc(f[f"q_{lang}"])
            a = _esc(f[f"a_{lang}"])
            item_parts.append(
                '<details class="faq-item"><summary class="faq-q">' + q + '</summary>'
                '<p class="faq-a">' + a + '</p></details>'
            )
        items = "".join(item_parts)
        faqs_html = (
            '<section class="faq"><h2 class="faq-title">' + faq_title + '</h2>' + items + '</section>'
        )

    cover_html = ""
    if cover:
        caption = ""
        if cover_alt:
            caption = '<figcaption class="cover-cap">' + _esc(cover_alt) + '</figcaption>'
        cover_html = (
            '<figure class="cover"><img src="' + _esc(cover) + '" alt="' + _esc(cover_alt)
            + '" width="1200" height="750" loading="eager" decoding="async"/>' + caption + '</figure>'
        )

    switcher = ""
    if olc.get("slug"):
        oth_url = f"{site_url}/en/blog/{olc['slug']}" if other == "en" else f"{site_url}/blog/{olc['slug']}"
        lbl = "Read in English →" if other == "en" else "Auf Deutsch lesen →"
        switcher = f'<p style="margin-bottom:1.5rem"><a href="{_esc(oth_url)}" style="color:#B30016">{lbl}</a></p>'

    ld_scripts = "\n".join([f'<script type="application/ld+json">{_json.dumps(s, ensure_ascii=False)}</script>' for s in scripts if s])

    preview_banner = ""
    if is_preview:
        preview_banner = '<div style="background:#F59E0B;color:#000;text-align:center;padding:0.5rem;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.28em;font-weight:600">Draft Preview · noindex</div>'

    body = f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{_esc(meta_title)}</title>
<meta name="description" content="{_esc(meta_desc)}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{_esc(canonical)}">
{'<link rel="alternate" hreflang="de" href="' + _esc(de_url) + '">' if de_url else ''}
{'<link rel="alternate" hreflang="en" href="' + _esc(en_url) + '">' if en_url else ''}
<link rel="alternate" hreflang="x-default" href="{_esc(de_url or en_url or site_url)}">
<meta property="og:type" content="article">
<meta property="og:title" content="{_esc(og_title)}">
<meta property="og:description" content="{_esc(og_desc)}">
<meta property="og:url" content="{_esc(canonical)}">
<meta property="og:locale" content="{'de_DE' if lang == 'de' else 'en_US'}">
{'<meta property="og:image" content="' + _esc(article.get('og_image') or cover) + '">' if cover else ''}
{'<meta property="og:image:alt" content="' + _esc(cover_alt) + '">' if cover_alt else ''}
<meta property="article:published_time" content="{_esc(pub_at)}">
<meta property="article:modified_time" content="{_esc(mod_at)}">
<meta property="article:author" content="{_esc(author)}">
{'<meta property="article:section" content="' + _esc(lc.get('category', '')) + '">' if lc.get('category') else ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{_esc(og_title)}">
<meta name="twitter:description" content="{_esc(og_desc)}">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=Manrope:wght@300;400;500;600;700&display=swap" rel="stylesheet">
{ld_scripts}
<style>
body{{margin:0;background:#FAF6EE;color:#1A1410;font-family:'Manrope',sans-serif;-webkit-font-smoothing:antialiased}}
a{{color:#B30016}}
h1,h2,h3{{font-family:'Cormorant Garamond',serif;color:#1A1410;font-weight:300}}
h1{{font-size:2.5rem;line-height:1.05}}h2{{font-size:1.875rem;margin-top:2.5rem}}h3{{font-size:1.5rem}}
.wrap{{max-width:48rem;margin:0 auto;padding:6rem 1.5rem 4rem}}
.crumbs{{font-size:0.75rem;text-transform:uppercase;letter-spacing:0.22em;color:#7A6E60;margin-bottom:2rem}}
.crumbs a{{color:#7A6E60;text-decoration:none}}.crumbs a:hover{{color:#B30016}}
.meta{{color:#7A6E60;font-size:0.875rem;padding-bottom:1.5rem;border-bottom:1px solid rgba(26,20,16,0.1);margin-bottom:2rem}}
article p{{line-height:1.75;color:#1A1410;margin:1rem 0}}
article ul,article ol{{padding-left:1.5rem;line-height:1.75}}
article blockquote{{border-left:3px solid #B30016;padding-left:1rem;color:#4A3F36;font-style:italic}}
article table{{border-collapse:collapse;width:100%;margin:1.5rem 0;font-size:0.95rem}}
article table td,article table th{{border:1px solid rgba(26,20,16,0.2);padding:0.6rem 0.8rem;text-align:left;vertical-align:top}}
article table th{{background:#F5EFE3;font-weight:600;font-family:'Manrope',sans-serif}}
article .callout{{border-left:3px solid;padding:1rem 1.25rem;margin:1.5rem 0;background:#FAF6EE}}
article .callout > *:first-child{{margin-top:0}}
article .callout > *:last-child{{margin-bottom:0}}
article .callout-info{{border-color:#4A6FA5;background:#EDF2F9}}
article .callout-warn{{border-color:#B58900;background:#FCF6E6}}
article .callout-success{{border-color:#2E7D5B;background:#EAF5EF}}
.excerpt{{color:#4A3F36;font-size:1.125rem;line-height:1.6;margin-bottom:1.5rem}}
.category{{font-size:0.625rem;text-transform:uppercase;letter-spacing:0.28em;color:#B30016;margin-bottom:1rem}}
.back{{margin-top:3rem;padding-top:2rem;border-top:1px solid rgba(26,20,16,0.1)}}
.back a{{color:#B30016;text-transform:uppercase;letter-spacing:0.28em;font-size:0.75rem;text-decoration:none}}
nav.top{{padding:1rem 1.5rem;background:rgba(250,246,238,0.9);position:sticky;top:0;backdrop-filter:blur(8px);border-bottom:1px solid rgba(26,20,16,0.08)}}
nav.top .logo{{font-family:'Cormorant Garamond',serif;font-size:1.5rem}}
nav.top .logo em{{color:#B30016;font-style:italic}}
</style>
</head>
<body>
{preview_banner}
<nav class="top"><a href="/" style="text-decoration:none;color:#1A1410" class="logo">Anna <em>Modeling</em></a></nav>
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Anna Modeling</a> / <a href="{blog_root}">{breadcrumb_label}</a> / <span style="color:#1A1410">{_esc(lc.get('title', ''))}</span></nav>
{switcher}
<article>
{('<div class="category">' + _esc(lc.get('category', '')) + '</div>') if lc.get('category') else ''}
<h1>{_esc(h1)}</h1>
{('<p class="excerpt">' + _esc(lc.get('excerpt', '')) + '</p>') if lc.get('excerpt') else ''}
<div class="meta">{_esc(author)} · {_esc(pub_at[:10])}</div>
{cover_html}
{lc.get('content_html', '')}
{faqs_html}
<div class="back"><a href="{blog_root}">← {'Zurück zum Journal' if lang == 'de' else 'Back to Journal'}</a></div>
</article>
</div>
</body>
</html>"""
    return body


def _render_ssr_list(articles, lang, site_url):
    de_url = f"{site_url}/blog"
    en_url = f"{site_url}/en/blog"
    canonical = de_url if lang == "de" else en_url
    title = ("Journal · Anna Modeling" if lang == "de" else "Journal · Anna Modeling")
    desc = ("Einblicke, Ratschläge und Karrierewege." if lang == "de" else "Insights, advice and career stories.")

    cards = []
    for a in articles:
        lc = a.get(lang) or {}
        if not lc.get("slug"):
            continue
        url = f"/blog/{lc['slug']}" if lang == "de" else f"/en/blog/{lc['slug']}"
        cards.append(f"""
<article style="border:1px solid rgba(26,20,16,0.08);background:#FFFEFB">
{('<img src="' + _esc(a.get("cover_image", "")) + '" alt="' + _esc(lc.get("cover_alt") or lc.get("title", "")) + '" width="800" height="500" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block" loading="lazy">') if a.get("cover_image") else ''}
<div style="padding:1.5rem">
{('<div style="font-size:0.625rem;text-transform:uppercase;letter-spacing:0.28em;color:#B30016;margin-bottom:0.75rem">' + _esc(lc.get("category", "")) + '</div>') if lc.get("category") else ''}
<h2 style="font-family:\'Cormorant Garamond\',serif;font-size:1.5rem;color:#1A1410;margin:0 0 0.75rem"><a href="{url}" style="color:inherit;text-decoration:none">{_esc(lc.get("title", ""))}</a></h2>
{('<p style="color:#4A3F36;font-size:0.875rem;line-height:1.6">' + _esc(lc.get("excerpt", "")) + '</p>') if lc.get("excerpt") else ''}
<div style="margin-top:1rem"><a href="{url}" style="color:#B30016;text-transform:uppercase;letter-spacing:0.2em;font-size:0.75rem">Read →</a></div>
</div>
</article>""")

    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{_esc(title)}</title>
<meta name="description" content="{_esc(desc)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{_esc(canonical)}">
<link rel="alternate" hreflang="de" href="{de_url}">
<link rel="alternate" hreflang="en" href="{en_url}">
<link rel="alternate" hreflang="x-default" href="{de_url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{_esc(title)}">
<meta property="og:description" content="{_esc(desc)}">
<meta property="og:url" content="{_esc(canonical)}">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=Manrope:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
body{{margin:0;background:#FAF6EE;color:#1A1410;font-family:'Manrope',sans-serif}}
a{{color:#B30016}}h1{{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:3rem;line-height:1.05}}
.wrap{{max-width:80rem;margin:0 auto;padding:6rem 1.5rem 4rem}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:1.5rem;margin-top:3rem}}
nav.top{{padding:1rem 1.5rem;background:rgba(250,246,238,0.9);position:sticky;top:0;border-bottom:1px solid rgba(26,20,16,0.08)}}
nav.top .logo{{font-family:'Cormorant Garamond',serif;font-size:1.5rem}}
nav.top .logo em{{color:#B30016;font-style:italic}}
.overline{{font-size:0.7rem;text-transform:uppercase;letter-spacing:0.32em;color:#B30016;margin-bottom:1rem}}
</style>
</head>
<body>
<nav class="top"><a href="/" style="text-decoration:none;color:#1A1410" class="logo">Anna <em>Modeling</em></a></nav>
<div class="wrap">
<nav aria-label="Breadcrumb" style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.22em;color:#7A6E60;margin-bottom:2rem"><a href="/" style="color:#7A6E60;text-decoration:none">Anna Modeling</a> / <span style="color:#1A1410">Journal</span></nav>
<div class="overline">Anna Modeling · Journal</div>
<h1>{('Einblicke, Ratschläge & Karrierewege.' if lang == 'de' else 'Insights, advice & career stories.')}</h1>
<p style="color:#4A3F36;font-size:1.125rem;margin-top:1.5rem;max-width:48rem">{_esc(desc)}</p>
<div class="grid">
{''.join(cards) if cards else '<p style="color:#7A6E60">' + ('Noch keine Artikel.' if lang == 'de' else 'No articles yet.') + '</p>'}
</div>
</div>
</body>
</html>"""


async def _serve_article(request, slug: str, lang: str):
    if slug in ("preview", ""):
        return HTMLResponse(status_code=404, content="<h1>404</h1>")
    # Preview mode
    preview_token = request.query_params.get("preview")
    site_url = _site_url_from_request(request)
    if preview_token:
        try:
            p = jwt.decode(preview_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
            if p.get("purpose") != "preview":
                raise HTTPException(status_code=401, detail="Invalid token")
            aid = p.get("aid")
            doc = await db.articles.find_one({"id": aid})
            if not doc:
                return HTMLResponse(status_code=404, content="<h1>404</h1>")
            if slug != aid and slug != (doc.get(lang, {}) or {}).get("slug"):
                return HTMLResponse(status_code=401, content="<h1>401 Token/URL mismatch</h1>")
            # Enforce revocation: token issued-at (iat) must be >= article.preview_epoch.
            epoch = doc.get("preview_epoch")
            if epoch:
                try:
                    epoch_dt = datetime.fromisoformat(epoch.replace("Z", "+00:00"))
                    issued = p.get("iat")
                    if issued and datetime.fromtimestamp(issued, tz=timezone.utc) < epoch_dt:
                        return HTMLResponse(status_code=401, content="<h1>401 Preview token revoked</h1>")
                except (ValueError, TypeError):
                    pass
            return HTMLResponse(_render_ssr_article(doc, lang, site_url, is_preview=True))
        except jwt.PyJWTError:
            return HTMLResponse(status_code=401, content="<h1>401 Invalid preview token</h1>")

    doc = await db.articles.find_one({f"{lang}.slug": slug, "status": "published"})
    if doc:
        return HTMLResponse(_render_ssr_article(doc, lang, site_url))

    # Redirect lookup
    r = await db.redirects.find_one({"from_slug": slug, "language": lang})
    if r:
        target_article = await db.articles.find_one({"id": r.get("article_id"), "status": "published"})
        target_slug = (target_article or {}).get(lang, {}).get("slug") if target_article else None
        if target_slug and target_slug != slug:
            target_path = f"/blog/{target_slug}" if lang == "de" else f"/en/blog/{target_slug}"
            return RedirectResponse(url=f"{site_url}{target_path}", status_code=301)

    return HTMLResponse(status_code=404, content="<h1>404 Article not found</h1>")


@app.get("/blog", response_class=HTMLResponse)
async def ssr_blog_de(request: Request):
    site = _site_url_from_request(request)
    articles = await db.articles.find({"status": "published", "de.slug": {"$ne": ""}}).sort("published_at", -1).to_list(50)
    return HTMLResponse(_render_ssr_list(articles, "de", site))


@app.get("/en/blog", response_class=HTMLResponse)
async def ssr_blog_en(request: Request):
    site = _site_url_from_request(request)
    articles = await db.articles.find({"status": "published", "en.slug": {"$ne": ""}}).sort("published_at", -1).to_list(50)
    return HTMLResponse(_render_ssr_list(articles, "en", site))


@app.get("/blog/{slug}", response_class=HTMLResponse)
async def ssr_article_de(slug: str, request: Request):
    return await _serve_article(request, slug, "de")


@app.get("/en/blog/{slug}", response_class=HTMLResponse)
async def ssr_article_en(slug: str, request: Request):
    return await _serve_article(request, slug, "en")


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
