"""Comprehensive backend tests for Anna Models recruitment API."""
import os
import base64
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://model-recruit.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@annamodels.de"
ADMIN_PASSWORD = "Anna2025!"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(session):
    r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"Admin login failed: {r.status_code} {r.text}")
    return r.json()["token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


# ---------- Public endpoints ----------
class TestPublic:
    def test_root_health(self, session):
        r = session.get(f"{API}/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert data.get("service") == "Anna Models API"

    def test_settings_defaults(self, session):
        r = session.get(f"{API}/settings")
        assert r.status_code == 200
        data = r.json()
        for key in ["whatsapp", "telegram", "email", "hourly_rate_eur", "max_monthly_eur"]:
            assert key in data
        assert isinstance(data["hourly_rate_eur"], int)
        assert isinstance(data["max_monthly_eur"], int)


# ---------- Application submission ----------
def _photo_data_url(size_kb=10):
    # Create base64 data URL of given approximate size
    raw = b"A" * (size_kb * 1024)
    return "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")


class TestApplications:
    def test_create_valid_application(self, session):
        payload = {
            "name": "TEST Maria Schmidt",
            "age": 24,
            "email": "test_maria@example.com",
            "phone": "+49 151 1234 5678",
            "city": "Berlin",
            "height_cm": 172,
            "weight_kg": 58,
            "dress_size": "36",
            "languages": "German, English",
            "availability": "Weekends",
            "message": "Hello",
            "photos": [_photo_data_url(20)],
            "consent": True,
        }
        r = session.post(f"{API}/applications", json=payload)
        assert r.status_code == 201, r.text
        data = r.json()
        assert data.get("ok") is True
        assert "id" in data and isinstance(data["id"], str)
        # store for later use
        pytest.test_application_id = data["id"]

    def test_reject_under_age(self, session):
        payload = {
            "name": "TEST Young",
            "age": 17,
            "email": "test_young@example.com",
            "phone": "+49 151 0000",
            "city": "Berlin",
            "photos": [_photo_data_url(5)],
            "consent": True,
        }
        r = session.post(f"{API}/applications", json=payload)
        assert r.status_code == 422

    def test_reject_missing_required(self, session):
        r = session.post(f"{API}/applications", json={"name": "X"})
        assert r.status_code == 422

    def test_reject_oversized_payload(self, session):
        # 5 photos ~ 2MB each => > 8MB
        photos = [_photo_data_url(2048) for _ in range(5)]
        payload = {
            "name": "TEST Big",
            "age": 25,
            "email": "test_big@example.com",
            "phone": "+49 151 0000",
            "city": "Berlin",
            "photos": photos,
            "consent": True,
        }
        r = session.post(f"{API}/applications", json=payload)
        assert r.status_code == 413, f"Expected 413 got {r.status_code}"


# ---------- Authentication ----------
class TestAuth:
    def test_login_success(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and isinstance(data["token"], str) and len(data["token"]) > 20
        assert data["user"]["email"] == ADMIN_EMAIL
        assert data["user"]["role"] == "admin"

    def test_login_wrong_password(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_token(self, session):
        r = session.get(f"{API}/auth/me")
        assert r.status_code in (401, 403)

    def test_me_with_token(self, session, auth_headers):
        r = session.get(f"{API}/auth/me", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        assert "password_hash" not in data


# ---------- Admin endpoints ----------
class TestAdmin:
    def test_stats_requires_auth(self, session):
        r = session.get(f"{API}/admin/stats")
        assert r.status_code in (401, 403)

    def test_stats_authenticated(self, session, auth_headers):
        r = session.get(f"{API}/admin/stats", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        for key in ["total", "unread", "new", "shortlisted", "hired", "rejected"]:
            assert key in data
            assert isinstance(data[key], int)
        assert data["total"] >= 1

    def test_list_applications_strips_photos(self, session, auth_headers):
        r = session.get(f"{API}/admin/applications", headers=auth_headers)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert len(items) >= 1
        for item in items:
            assert item.get("photos") == []
            assert "photo_count" in item

    def test_list_with_status_filter(self, session, auth_headers):
        r = session.get(f"{API}/admin/applications?status=new", headers=auth_headers)
        assert r.status_code == 200
        for item in r.json():
            assert item.get("status") == "new"

    def test_get_application_detail_and_mark_read(self, session, auth_headers):
        app_id = getattr(pytest, "test_application_id", None)
        assert app_id, "Application must be created first"
        r = session.get(f"{API}/admin/applications/{app_id}", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == app_id
        assert len(data.get("photos", [])) >= 1
        assert data.get("is_read") is True

    def test_update_status_valid(self, session, auth_headers):
        app_id = pytest.test_application_id
        r = session.patch(
            f"{API}/admin/applications/{app_id}/status",
            headers=auth_headers,
            json={"status": "shortlisted"},
        )
        assert r.status_code == 200
        # Verify persistence via GET
        g = session.get(f"{API}/admin/applications/{app_id}", headers=auth_headers)
        assert g.json()["status"] == "shortlisted"

    def test_update_status_invalid(self, session, auth_headers):
        app_id = pytest.test_application_id
        r = session.patch(
            f"{API}/admin/applications/{app_id}/status",
            headers=auth_headers,
            json={"status": "garbage"},
        )
        assert r.status_code == 400

    def test_update_settings(self, session, auth_headers):
        new_settings = {
            "whatsapp": "+49 151 9999 8888",
            "telegram": "annamodels_test",
            "email": "test@annamodels.de",
            "hourly_rate_eur": 500,
            "max_monthly_eur": 20000,
        }
        r = session.put(f"{API}/admin/settings", headers=auth_headers, json=new_settings)
        assert r.status_code == 200
        # verify via public GET
        g = session.get(f"{API}/settings")
        assert g.json()["whatsapp"] == new_settings["whatsapp"]
        assert g.json()["telegram"] == new_settings["telegram"]
        # restore defaults
        defaults = {
            "whatsapp": "+49 151 0000 0000",
            "telegram": "annamodels",
            "email": "contact@annamodels.de",
            "hourly_rate_eur": 500,
            "max_monthly_eur": 20000,
        }
        session.put(f"{API}/admin/settings", headers=auth_headers, json=defaults)

    def test_delete_application(self, session, auth_headers):
        app_id = pytest.test_application_id
        r = session.delete(f"{API}/admin/applications/{app_id}", headers=auth_headers)
        assert r.status_code == 200
        # Verify gone
        g = session.get(f"{API}/admin/applications/{app_id}", headers=auth_headers)
        assert g.status_code == 404

    def test_delete_nonexistent(self, session, auth_headers):
        r = session.delete(f"{API}/admin/applications/does-not-exist", headers=auth_headers)
        assert r.status_code == 404
