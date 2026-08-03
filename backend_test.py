#!/usr/bin/env python3
"""
Comprehensive backend API test suite for Anna Modeling Next.js API
Tests all 35 endpoints with happy path + negative/edge cases
"""
import requests
import json
import time
from typing import Dict, Any, Optional

# Base URL from environment
BASE_URL = "https://anna-full-stack.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

# Admin credentials
ADMIN_EMAIL = "admin@annamodels.de"
ADMIN_PASSWORD = "AnnaAdmin2026!"

# Global state
admin_token = None
test_article_id = None
test_application_id = None
test_snippet_id = None
test_revision_id = None

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    END = '\033[0m'

def log_test(name: str, status: str, details: str = ""):
    """Log test result with color"""
    color = Colors.GREEN if status == "PASS" else Colors.RED if status == "FAIL" else Colors.YELLOW
    print(f"{color}[{status}]{Colors.END} {name}")
    if details:
        print(f"  → {details}")

def check_detail_format(response: requests.Response, expected_status: int) -> bool:
    """Verify error responses have FastAPI shape: {"detail": "..."}"""
    if response.status_code != expected_status:
        return False
    if response.status_code >= 400:
        try:
            data = response.json()
            if "detail" not in data:
                log_test("Error format check", "FAIL", f"Missing 'detail' key in error response: {data}")
                return False
        except:
            log_test("Error format check", "FAIL", "Response is not valid JSON")
            return False
    return True

def test_seed_data():
    """Test 0: Seed test data (run first)"""
    print(f"\n{Colors.BLUE}=== Test 0: Seed Test Data ==={Colors.END}")
    try:
        response = requests.post(f"{API_BASE}/_test/seed", timeout=10)
        if response.status_code == 200:
            data = response.json()
            log_test("POST /api/_test/seed", "PASS", f"Seeded: {data.get('seeded', [])} + redirects")
            return True
        else:
            log_test("POST /api/_test/seed", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("POST /api/_test/seed", "FAIL", str(e))
        return False

def test_auth():
    """Test 1-2: Authentication endpoints"""
    global admin_token
    print(f"\n{Colors.BLUE}=== Test 1-2: Authentication ==={Colors.END}")
    
    # Test 1: POST /api/auth/login - Happy path
    try:
        response = requests.post(
            f"{API_BASE}/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "token" in data and "user" in data:
                admin_token = data["token"]
                # Verify JWT format (should be HS256)
                parts = admin_token.split(".")
                if len(parts) == 3:
                    log_test("POST /api/auth/login (correct creds)", "PASS", f"Got JWT token with {len(parts)} parts")
                else:
                    log_test("POST /api/auth/login (correct creds)", "FAIL", "Token is not valid JWT format")
                    return False
            else:
                log_test("POST /api/auth/login (correct creds)", "FAIL", "Missing token or user in response")
                return False
        else:
            log_test("POST /api/auth/login (correct creds)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/auth/login (correct creds)", "FAIL", str(e))
        return False
    
    # Test 1b: POST /api/auth/login - Wrong password
    try:
        response = requests.post(
            f"{API_BASE}/auth/login",
            json={"email": ADMIN_EMAIL, "password": "WrongPassword123!"},
            timeout=10
        )
        if response.status_code == 401 and check_detail_format(response, 401):
            log_test("POST /api/auth/login (wrong password)", "PASS", "Got 401 as expected")
        else:
            log_test("POST /api/auth/login (wrong password)", "FAIL", f"Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/auth/login (wrong password)", "FAIL", str(e))
        return False
    
    # Test 2: GET /api/auth/me - With valid token
    try:
        response = requests.get(
            f"{API_BASE}/auth/me",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "id" in data and "email" in data:
                # Verify UUID format (not Mongo ObjectId)
                if len(data["id"]) == 36 and data["id"].count("-") == 4:
                    log_test("GET /api/auth/me (valid token)", "PASS", f"User: {data.get('email')}, UUID format OK")
                else:
                    log_test("GET /api/auth/me (valid token)", "FAIL", f"ID is not UUID format: {data['id']}")
                    return False
            else:
                log_test("GET /api/auth/me (valid token)", "FAIL", "Missing id or email in response")
                return False
        else:
            log_test("GET /api/auth/me (valid token)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/auth/me (valid token)", "FAIL", str(e))
        return False
    
    # Test 2b: GET /api/auth/me - Without Bearer token
    try:
        response = requests.get(f"{API_BASE}/auth/me", timeout=10)
        if response.status_code == 401 and check_detail_format(response, 401):
            log_test("GET /api/auth/me (no token)", "PASS", "Got 401 as expected")
        else:
            log_test("GET /api/auth/me (no token)", "FAIL", f"Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/auth/me (no token)", "FAIL", str(e))
        return False
    
    # Test 2c: GET /api/auth/me - Tampered token
    try:
        tampered_token = admin_token[:-5] + "XXXXX"
        response = requests.get(
            f"{API_BASE}/auth/me",
            headers={"Authorization": f"Bearer {tampered_token}"},
            timeout=10
        )
        if response.status_code == 401 and check_detail_format(response, 401):
            log_test("GET /api/auth/me (tampered token)", "PASS", "Got 401 as expected")
        else:
            log_test("GET /api/auth/me (tampered token)", "FAIL", f"Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/auth/me (tampered token)", "FAIL", str(e))
        return False
    
    return True

def test_public_endpoints():
    """Test 3-9: Public endpoints"""
    print(f"\n{Colors.BLUE}=== Test 3-9: Public Endpoints ==={Colors.END}")
    
    # Test 3: GET /api/settings
    try:
        response = requests.get(f"{API_BASE}/settings", timeout=10)
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            required_fields = ["whatsapp", "telegram", "email", "site_url"]
            missing = [f for f in required_fields if f not in data]
            if not missing:
                log_test("GET /api/settings", "PASS", f"Got settings with all required fields")
            else:
                log_test("GET /api/settings", "FAIL", f"Missing fields: {missing}")
                return False
        else:
            log_test("GET /api/settings", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/settings", "FAIL", str(e))
        return False
    
    # Test 4: POST /api/applications - Happy path
    global test_application_id
    try:
        app_data = {
            "name": "Sofia Martinez",
            "email": "sofia.martinez@example.com",
            "phone": "+34 612 345 678",
            "city": "Barcelona",
            "age": 24,
            "height_cm": 175,
            "weight_kg": 58,
            "dress_size": "36",
            "languages": "Spanish, English, Catalan",
            "availability": "Weekends and evenings",
            "message": "I am very interested in joining your agency.",
            "photos": ["data:image/jpeg;base64,/9j/4AAQSkZJRg=="],  # Small base64
            "consent": True
        }
        response = requests.post(f"{API_BASE}/applications", json=app_data, timeout=10)
        if response.status_code == 201 and check_detail_format(response, 201):
            data = response.json()
            if "id" in data:
                test_application_id = data["id"]
                log_test("POST /api/applications (valid)", "PASS", f"Created application: {test_application_id}")
            else:
                log_test("POST /api/applications (valid)", "FAIL", "Missing id in response")
                return False
        else:
            log_test("POST /api/applications (valid)", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("POST /api/applications (valid)", "FAIL", str(e))
        return False
    
    # Test 4b: POST /api/applications - Missing required fields
    try:
        response = requests.post(
            f"{API_BASE}/applications",
            json={"name": "Test", "email": "test@example.com"},  # Missing phone, city, age
            timeout=10
        )
        if response.status_code == 422 and check_detail_format(response, 422):
            log_test("POST /api/applications (missing fields)", "PASS", "Got 422 as expected")
        else:
            log_test("POST /api/applications (missing fields)", "FAIL", f"Expected 422, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/applications (missing fields)", "FAIL", str(e))
        return False
    
    # Test 4c: POST /api/applications - Photos too large
    try:
        large_photo = "x" * 9_000_000  # 9MB
        response = requests.post(
            f"{API_BASE}/applications",
            json={
                "name": "Test", "email": "test@example.com", "phone": "+1234567890",
                "city": "Test City", "age": 25, "photos": [large_photo]
            },
            timeout=10
        )
        if response.status_code == 413 and check_detail_format(response, 413):
            log_test("POST /api/applications (photos too large)", "PASS", "Got 413 as expected")
        else:
            log_test("POST /api/applications (photos too large)", "FAIL", f"Expected 413, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/applications (photos too large)", "FAIL", str(e))
        return False
    
    # Test 5: GET /api/blog/list
    try:
        for lang in ["de", "en"]:
            response = requests.get(f"{API_BASE}/blog/list?lang={lang}", timeout=10)
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if isinstance(data, list):
                    log_test(f"GET /api/blog/list?lang={lang}", "PASS", f"Got {len(data)} articles")
                else:
                    log_test(f"GET /api/blog/list?lang={lang}", "FAIL", "Response is not a list")
                    return False
            else:
                log_test(f"GET /api/blog/list?lang={lang}", "FAIL", f"Status {response.status_code}")
                return False
    except Exception as e:
        log_test("GET /api/blog/list", "FAIL", str(e))
        return False
    
    # Test 6: GET /api/blog/article - Published article
    try:
        response = requests.get(
            f"{API_BASE}/blog/article?slug=der-weg-in-die-anna-modeling-welt&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "id" in data and "de" in data:
                log_test("GET /api/blog/article (published)", "PASS", f"Got article: {data.get('id')}")
            else:
                log_test("GET /api/blog/article (published)", "FAIL", "Missing id or de in response")
                return False
        else:
            log_test("GET /api/blog/article (published)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/article (published)", "FAIL", str(e))
        return False
    
    # Test 6b: GET /api/blog/article - Redirect
    try:
        response = requests.get(
            f"{API_BASE}/blog/article?slug=alter-pfad&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "redirect_to" in data:
                log_test("GET /api/blog/article (redirect)", "PASS", f"Redirect to: {data['redirect_to']}")
            else:
                log_test("GET /api/blog/article (redirect)", "FAIL", "Missing redirect_to in response")
                return False
        else:
            log_test("GET /api/blog/article (redirect)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/article (redirect)", "FAIL", str(e))
        return False
    
    # Test 6c: GET /api/blog/article - Unknown slug
    try:
        response = requests.get(
            f"{API_BASE}/blog/article?slug=does-not-exist-xyz&lang=de",
            timeout=10
        )
        if response.status_code == 404 and check_detail_format(response, 404):
            log_test("GET /api/blog/article (unknown slug)", "PASS", "Got 404 as expected")
        else:
            log_test("GET /api/blog/article (unknown slug)", "FAIL", f"Expected 404, got {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/article (unknown slug)", "FAIL", str(e))
        return False
    
    # Test 7: GET /api/blog/related
    try:
        response = requests.get(
            f"{API_BASE}/blog/related?id=qa-published-1&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list):
                log_test("GET /api/blog/related", "PASS", f"Got {len(data)} related articles")
            else:
                log_test("GET /api/blog/related", "FAIL", "Response is not a list")
                return False
        else:
            log_test("GET /api/blog/related", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/related", "FAIL", str(e))
        return False
    
    # Test 8: GET /api/blog/redirect
    try:
        response = requests.get(
            f"{API_BASE}/blog/redirect?slug=alter-pfad&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "redirect" in data and data["redirect"] is not None:
                log_test("GET /api/blog/redirect (exists)", "PASS", f"Redirect: {data['redirect']}")
            else:
                log_test("GET /api/blog/redirect (exists)", "FAIL", "Missing or null redirect")
                return False
        else:
            log_test("GET /api/blog/redirect (exists)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/redirect (exists)", "FAIL", str(e))
        return False
    
    # Test 8b: GET /api/blog/redirect - Non-existent
    try:
        response = requests.get(
            f"{API_BASE}/blog/redirect?slug=no-such-redirect&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "redirect" in data and data["redirect"] is None:
                log_test("GET /api/blog/redirect (not exists)", "PASS", "Got null redirect as expected")
            else:
                log_test("GET /api/blog/redirect (not exists)", "FAIL", f"Unexpected response: {data}")
                return False
        else:
            log_test("GET /api/blog/redirect (not exists)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/redirect (not exists)", "FAIL", str(e))
        return False
    
    return True

def test_blog_preview():
    """Test 9: Blog preview with token"""
    print(f"\n{Colors.BLUE}=== Test 9: Blog Preview ==={Colors.END}")
    
    # First, get a preview token
    preview_token = None
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/preview-token/qa-published-1",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            preview_token = data.get("token")
            log_test("POST /api/admin/blog/preview-token/{id}", "PASS", "Got preview token")
        else:
            log_test("POST /api/admin/blog/preview-token/{id}", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/preview-token/{id}", "FAIL", str(e))
        return False
    
    # Test 9a: GET /api/blog/preview - Valid token
    try:
        response = requests.get(
            f"{API_BASE}/blog/preview?id=qa-published-1&token={preview_token}&lang=de",
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "id" in data:
                log_test("GET /api/blog/preview (valid token)", "PASS", f"Got article: {data.get('id')}")
            else:
                log_test("GET /api/blog/preview (valid token)", "FAIL", "Missing id in response")
                return False
        else:
            log_test("GET /api/blog/preview (valid token)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/preview (valid token)", "FAIL", str(e))
        return False
    
    # Test 9b: GET /api/blog/preview - Tampered token
    try:
        tampered = preview_token[:-5] + "XXXXX"
        response = requests.get(
            f"{API_BASE}/blog/preview?id=qa-published-1&token={tampered}&lang=de",
            timeout=10
        )
        if response.status_code == 401 and check_detail_format(response, 401):
            log_test("GET /api/blog/preview (tampered token)", "PASS", "Got 401 as expected")
        else:
            log_test("GET /api/blog/preview (tampered token)", "FAIL", f"Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/preview (tampered token)", "FAIL", str(e))
        return False
    
    # Test 9c: GET /api/blog/preview - Mismatched URL
    try:
        response = requests.get(
            f"{API_BASE}/blog/preview?id=wrong-article-id&token={preview_token}&lang=de",
            timeout=10
        )
        if response.status_code == 401 and check_detail_format(response, 401):
            log_test("GET /api/blog/preview (mismatched URL)", "PASS", "Got 401 as expected")
        else:
            log_test("GET /api/blog/preview (mismatched URL)", "FAIL", f"Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/blog/preview (mismatched URL)", "FAIL", str(e))
        return False
    
    return True

def test_admin_stats_and_applications():
    """Test 10-14: Admin stats and applications"""
    print(f"\n{Colors.BLUE}=== Test 10-14: Admin Stats & Applications ==={Colors.END}")
    
    # Test 10: GET /api/admin/stats
    try:
        response = requests.get(
            f"{API_BASE}/admin/stats",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            required = ["total", "unread", "new", "shortlisted", "hired", "rejected"]
            missing = [f for f in required if f not in data]
            if not missing:
                log_test("GET /api/admin/stats", "PASS", f"Stats: {data}")
            else:
                log_test("GET /api/admin/stats", "FAIL", f"Missing fields: {missing}")
                return False
        else:
            log_test("GET /api/admin/stats", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/stats", "FAIL", str(e))
        return False
    
    # Test 11: GET /api/admin/applications
    try:
        response = requests.get(
            f"{API_BASE}/admin/applications?status=all&limit=50",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list):
                log_test("GET /api/admin/applications", "PASS", f"Got {len(data)} applications")
            else:
                log_test("GET /api/admin/applications", "FAIL", "Response is not a list")
                return False
        else:
            log_test("GET /api/admin/applications", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/applications", "FAIL", str(e))
        return False
    
    # Test 12: GET /api/admin/applications/{id}
    if test_application_id:
        try:
            response = requests.get(
                f"{API_BASE}/admin/applications/{test_application_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if "id" in data and data["is_read"] == True:
                    log_test("GET /api/admin/applications/{id}", "PASS", f"Got application, is_read=true")
                else:
                    log_test("GET /api/admin/applications/{id}", "FAIL", "Missing id or is_read not set")
                    return False
            else:
                log_test("GET /api/admin/applications/{id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("GET /api/admin/applications/{id}", "FAIL", str(e))
            return False
    
    # Test 13: PATCH /api/admin/applications/{id}/status
    if test_application_id:
        try:
            response = requests.patch(
                f"{API_BASE}/admin/applications/{test_application_id}/status",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={"status": "shortlisted"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                log_test("PATCH /api/admin/applications/{id}/status", "PASS", "Status updated to shortlisted")
            else:
                log_test("PATCH /api/admin/applications/{id}/status", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("PATCH /api/admin/applications/{id}/status", "FAIL", str(e))
            return False
        
        # Test 13b: Invalid status
        try:
            response = requests.patch(
                f"{API_BASE}/admin/applications/{test_application_id}/status",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={"status": "invalid_status"},
                timeout=10
            )
            if response.status_code == 400 and check_detail_format(response, 400):
                log_test("PATCH /api/admin/applications/{id}/status (invalid)", "PASS", "Got 400 as expected")
            else:
                log_test("PATCH /api/admin/applications/{id}/status (invalid)", "FAIL", f"Expected 400, got {response.status_code}")
                return False
        except Exception as e:
            log_test("PATCH /api/admin/applications/{id}/status (invalid)", "FAIL", str(e))
            return False
    
    # Test 14: DELETE /api/admin/applications/{id} - will be tested at the end
    
    return True

def test_admin_settings():
    """Test 15: Admin settings"""
    print(f"\n{Colors.BLUE}=== Test 15: Admin Settings ==={Colors.END}")
    
    # Test 15: PUT /api/admin/settings
    try:
        settings_data = {
            "whatsapp": "+49 151 1234 5678",
            "telegram": "annamodels_test",
            "email": "test@annamodels.de",
            "hourly_rate_eur": 600,
            "max_monthly_eur": 25000,
            "site_url": "https://anna-modeling.com"
        }
        response = requests.put(
            f"{API_BASE}/admin/settings",
            headers={"Authorization": f"Bearer {admin_token}"},
            json=settings_data,
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if data.get("whatsapp") == settings_data["whatsapp"]:
                log_test("PUT /api/admin/settings", "PASS", "Settings updated successfully")
            else:
                log_test("PUT /api/admin/settings", "FAIL", "Settings not updated correctly")
                return False
        else:
            log_test("PUT /api/admin/settings", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("PUT /api/admin/settings", "FAIL", str(e))
        return False
    
    return True

def test_admin_blog_articles():
    """Test 16-21: Admin blog articles CRUD"""
    global test_article_id
    print(f"\n{Colors.BLUE}=== Test 16-21: Admin Blog Articles CRUD ==={Colors.END}")
    
    # Test 16: GET /api/admin/blog/articles
    try:
        response = requests.get(
            f"{API_BASE}/admin/blog/articles?status=all",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list):
                log_test("GET /api/admin/blog/articles", "PASS", f"Got {len(data)} articles")
            else:
                log_test("GET /api/admin/blog/articles", "FAIL", "Response is not a list")
                return False
        else:
            log_test("GET /api/admin/blog/articles", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/blog/articles", "FAIL", str(e))
        return False
    
    # Test 17: POST /api/admin/blog/articles
    try:
        article_data = {
            "de": {
                "title": "Test Artikel",
                "slug": "test-artikel-unique-123",
                "h1": "Test Artikel H1",
                "excerpt": "Dies ist ein Test-Artikel",
                "content_html": "<p>Test content in German</p>",
                "meta_title": "Test Artikel Meta",
                "meta_description": "Test description",
                "category": "Test",
                "tags": ["test", "artikel"]
            },
            "en": {
                "title": "Test Article",
                "slug": "test-article-unique-123",
                "h1": "Test Article H1",
                "excerpt": "This is a test article",
                "content_html": "<p>Test content in English</p>",
                "meta_title": "Test Article Meta",
                "meta_description": "Test description",
                "category": "Test",
                "tags": ["test", "article"]
            },
            "status": "draft",
            "author": "Test Author"
        }
        response = requests.post(
            f"{API_BASE}/admin/blog/articles",
            headers={"Authorization": f"Bearer {admin_token}"},
            json=article_data,
            timeout=10
        )
        if response.status_code == 201 and check_detail_format(response, 201):
            data = response.json()
            if "id" in data:
                test_article_id = data["id"]
                log_test("POST /api/admin/blog/articles", "PASS", f"Created article: {test_article_id}")
            else:
                log_test("POST /api/admin/blog/articles", "FAIL", "Missing id in response")
                return False
        else:
            log_test("POST /api/admin/blog/articles", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/articles", "FAIL", str(e))
        return False
    
    # Test 17b: POST /api/admin/blog/articles - Duplicate slug
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/articles",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "de": {"title": "Duplicate", "slug": "test-artikel-unique-123", "content_html": "<p>Test</p>"},
                "en": {"title": "Duplicate", "slug": "test-duplicate", "content_html": "<p>Test</p>"},
                "status": "draft"
            },
            timeout=10
        )
        if response.status_code == 409 and check_detail_format(response, 409):
            log_test("POST /api/admin/blog/articles (duplicate slug)", "PASS", "Got 409 as expected")
        else:
            log_test("POST /api/admin/blog/articles (duplicate slug)", "FAIL", f"Expected 409, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/articles (duplicate slug)", "FAIL", str(e))
        return False
    
    # Test 17c: POST /api/admin/blog/articles - Scheduled without scheduled_at
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/articles",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "de": {"title": "Scheduled", "slug": "scheduled-test", "content_html": "<p>Test</p>"},
                "en": {"title": "Scheduled", "slug": "scheduled-test-en", "content_html": "<p>Test</p>"},
                "status": "scheduled"  # Missing scheduled_at
            },
            timeout=10
        )
        if response.status_code == 400 and check_detail_format(response, 400):
            log_test("POST /api/admin/blog/articles (scheduled without date)", "PASS", "Got 400 as expected")
        else:
            log_test("POST /api/admin/blog/articles (scheduled without date)", "FAIL", f"Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/articles (scheduled without date)", "FAIL", str(e))
        return False
    
    # Test 18: GET /api/admin/blog/articles/{id}
    if test_article_id:
        try:
            response = requests.get(
                f"{API_BASE}/admin/blog/articles/{test_article_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if "id" in data and data["id"] == test_article_id:
                    log_test("GET /api/admin/blog/articles/{id}", "PASS", f"Got article: {test_article_id}")
                else:
                    log_test("GET /api/admin/blog/articles/{id}", "FAIL", "Article ID mismatch")
                    return False
            else:
                log_test("GET /api/admin/blog/articles/{id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("GET /api/admin/blog/articles/{id}", "FAIL", str(e))
            return False
    
    # Test 19: PUT /api/admin/blog/articles/{id} - including slug change on published article
    if test_article_id:
        # First, publish the article
        try:
            response = requests.put(
                f"{API_BASE}/admin/blog/articles/{test_article_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={
                    "de": {"slug": "test-artikel-unique-123"},
                    "en": {"slug": "test-article-unique-123"},
                    "status": "published"
                },
                timeout=10
            )
            if response.status_code == 200:
                log_test("PUT /api/admin/blog/articles/{id} (publish)", "PASS", "Article published")
            else:
                log_test("PUT /api/admin/blog/articles/{id} (publish)", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("PUT /api/admin/blog/articles/{id} (publish)", "FAIL", str(e))
            return False
        
        # Now change the slug (should create redirect)
        try:
            response = requests.put(
                f"{API_BASE}/admin/blog/articles/{test_article_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={
                    "de": {"slug": "test-artikel-new-slug-456"},
                    "en": {"slug": "test-article-new-slug-456"}
                },
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                log_test("PUT /api/admin/blog/articles/{id} (slug change)", "PASS", "Slug changed")
                
                # Verify redirect was created
                time.sleep(0.5)  # Small delay
                redirect_response = requests.get(
                    f"{API_BASE}/admin/blog/redirects",
                    headers={"Authorization": f"Bearer {admin_token}"},
                    timeout=10
                )
                if redirect_response.status_code == 200:
                    redirects = redirect_response.json()
                    found = any(r.get("from_slug") == "test-artikel-unique-123" and 
                              r.get("to_slug") == "test-artikel-new-slug-456" for r in redirects)
                    if found:
                        log_test("Redirect creation verification", "PASS", "Redirect created for slug change")
                    else:
                        log_test("Redirect creation verification", "FAIL", "Redirect not found in redirects list")
                        return False
            else:
                log_test("PUT /api/admin/blog/articles/{id} (slug change)", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("PUT /api/admin/blog/articles/{id} (slug change)", "FAIL", str(e))
            return False
    
    # Test 21: POST /api/admin/blog/articles/{id}/duplicate
    if test_article_id:
        try:
            response = requests.post(
                f"{API_BASE}/admin/blog/articles/{test_article_id}/duplicate",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 201 and check_detail_format(response, 201):
                data = response.json()
                if "id" in data:
                    duplicate_id = data["id"]
                    log_test("POST /api/admin/blog/articles/{id}/duplicate", "PASS", f"Duplicated to: {duplicate_id}")
                    
                    # Verify the duplicate has -copy suffix
                    dup_response = requests.get(
                        f"{API_BASE}/admin/blog/articles/{duplicate_id}",
                        headers={"Authorization": f"Bearer {admin_token}"},
                        timeout=10
                    )
                    if dup_response.status_code == 200:
                        dup_data = dup_response.json()
                        if "-copy" in dup_data.get("de", {}).get("slug", ""):
                            log_test("Duplicate verification", "PASS", "Duplicate has -copy suffix")
                        else:
                            log_test("Duplicate verification", "FAIL", "Duplicate missing -copy suffix")
                            return False
                else:
                    log_test("POST /api/admin/blog/articles/{id}/duplicate", "FAIL", "Missing id in response")
                    return False
            else:
                log_test("POST /api/admin/blog/articles/{id}/duplicate", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("POST /api/admin/blog/articles/{id}/duplicate", "FAIL", str(e))
            return False
    
    return True

def test_admin_blog_revisions():
    """Test 22-24: Admin blog revisions"""
    global test_revision_id
    print(f"\n{Colors.BLUE}=== Test 22-24: Admin Blog Revisions ==={Colors.END}")
    
    if not test_article_id:
        log_test("Revisions tests", "SKIP", "No test article ID available")
        return True
    
    # Test 22: GET /api/admin/blog/articles/{id}/revisions
    try:
        response = requests.get(
            f"{API_BASE}/admin/blog/articles/{test_article_id}/revisions",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list) and len(data) > 0:
                test_revision_id = data[0]["id"]
                log_test("GET /api/admin/blog/articles/{id}/revisions", "PASS", f"Got {len(data)} revisions")
            else:
                log_test("GET /api/admin/blog/articles/{id}/revisions", "FAIL", "No revisions found")
                return False
        else:
            log_test("GET /api/admin/blog/articles/{id}/revisions", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/blog/articles/{id}/revisions", "FAIL", str(e))
        return False
    
    # Test 23: GET /api/admin/blog/articles/{id}/revisions/{rev_id}
    if test_revision_id:
        try:
            response = requests.get(
                f"{API_BASE}/admin/blog/articles/{test_article_id}/revisions/{test_revision_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if "snapshot" in data:
                    log_test("GET /api/admin/blog/articles/{id}/revisions/{rev_id}", "PASS", "Got revision with snapshot")
                else:
                    log_test("GET /api/admin/blog/articles/{id}/revisions/{rev_id}", "FAIL", "Missing snapshot")
                    return False
            else:
                log_test("GET /api/admin/blog/articles/{id}/revisions/{rev_id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("GET /api/admin/blog/articles/{id}/revisions/{rev_id}", "FAIL", str(e))
            return False
    
    # Test 24: POST /api/admin/blog/articles/{id}/revisions/{rev_id}/restore
    if test_revision_id:
        try:
            response = requests.post(
                f"{API_BASE}/admin/blog/articles/{test_article_id}/revisions/{test_revision_id}/restore",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if "restored_from" in data:
                    log_test("POST /api/admin/blog/articles/{id}/revisions/{rev_id}/restore", "PASS", f"Restored from: {data['restored_from']}")
                    
                    # Verify pre-restore snapshot was created
                    time.sleep(0.5)
                    rev_response = requests.get(
                        f"{API_BASE}/admin/blog/articles/{test_article_id}/revisions",
                        headers={"Authorization": f"Bearer {admin_token}"},
                        timeout=10
                    )
                    if rev_response.status_code == 200:
                        revisions = rev_response.json()
                        pre_restore = any(r.get("kind") == "pre-restore" for r in revisions)
                        if pre_restore:
                            log_test("Pre-restore snapshot verification", "PASS", "Pre-restore snapshot created")
                        else:
                            log_test("Pre-restore snapshot verification", "FAIL", "No pre-restore snapshot found")
                            return False
                else:
                    log_test("POST /api/admin/blog/articles/{id}/revisions/{rev_id}/restore", "FAIL", "Missing restored_from")
                    return False
            else:
                log_test("POST /api/admin/blog/articles/{id}/revisions/{rev_id}/restore", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("POST /api/admin/blog/articles/{id}/revisions/{rev_id}/restore", "FAIL", str(e))
            return False
    
    return True

def test_admin_blog_scheduler():
    """Test 25-26: Admin blog scheduler"""
    print(f"\n{Colors.BLUE}=== Test 25-26: Admin Blog Scheduler ==={Colors.END}")
    
    # Test 26: GET /api/admin/blog/scheduler/upcoming (test this first)
    try:
        response = requests.get(
            f"{API_BASE}/admin/blog/scheduler/upcoming",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "scheduled_to_publish" in data and "scheduled_to_unpublish" in data:
                log_test("GET /api/admin/blog/scheduler/upcoming", "PASS", 
                        f"Scheduled: {len(data['scheduled_to_publish'])} to publish, {len(data['scheduled_to_unpublish'])} to unpublish")
            else:
                log_test("GET /api/admin/blog/scheduler/upcoming", "FAIL", "Missing required fields")
                return False
        else:
            log_test("GET /api/admin/blog/scheduler/upcoming", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/blog/scheduler/upcoming", "FAIL", str(e))
        return False
    
    # Test 25: POST /api/admin/blog/scheduler/tick
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/scheduler/tick",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if "published" in data and "archived" in data:
                log_test("POST /api/admin/blog/scheduler/tick", "PASS", 
                        f"Published: {len(data['published'])}, Archived: {len(data['archived'])}")
            else:
                log_test("POST /api/admin/blog/scheduler/tick", "FAIL", "Missing required fields")
                return False
        else:
            log_test("POST /api/admin/blog/scheduler/tick", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/scheduler/tick", "FAIL", str(e))
        return False
    
    return True

def test_admin_blog_preview_token():
    """Test 27-28: Admin blog preview token"""
    print(f"\n{Colors.BLUE}=== Test 27-28: Admin Blog Preview Token ==={Colors.END}")
    
    # Test 27 was already tested in test_blog_preview()
    # Test 28: POST /api/admin/blog/preview-token/{id}/revoke
    
    # First get a new token
    preview_token = None
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/preview-token/qa-published-1",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200:
            preview_token = response.json().get("token")
            log_test("POST /api/admin/blog/preview-token/{id} (for revoke test)", "PASS", "Got token")
        else:
            log_test("POST /api/admin/blog/preview-token/{id} (for revoke test)", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/preview-token/{id} (for revoke test)", "FAIL", str(e))
        return False
    
    # Revoke the token
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/preview-token/qa-published-1/revoke",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            log_test("POST /api/admin/blog/preview-token/{id}/revoke", "PASS", "Token revoked")
            
            # Verify old token now returns 401
            time.sleep(0.5)
            preview_response = requests.get(
                f"{API_BASE}/blog/preview?id=qa-published-1&token={preview_token}&lang=de",
                timeout=10
            )
            if preview_response.status_code == 401:
                log_test("Revoked token verification", "PASS", "Old token returns 401 as expected")
            else:
                log_test("Revoked token verification", "FAIL", f"Expected 401, got {preview_response.status_code}")
                return False
        else:
            log_test("POST /api/admin/blog/preview-token/{id}/revoke", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/preview-token/{id}/revoke", "FAIL", str(e))
        return False
    
    return True

def test_admin_blog_redirects():
    """Test 29-30: Admin blog redirects"""
    print(f"\n{Colors.BLUE}=== Test 29-30: Admin Blog Redirects ==={Colors.END}")
    
    # Test 29: GET /api/admin/blog/redirects
    try:
        response = requests.get(
            f"{API_BASE}/admin/blog/redirects",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list):
                log_test("GET /api/admin/blog/redirects", "PASS", f"Got {len(data)} redirects")
            else:
                log_test("GET /api/admin/blog/redirects", "FAIL", "Response is not a list")
                return False
        else:
            log_test("GET /api/admin/blog/redirects", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/blog/redirects", "FAIL", str(e))
        return False
    
    # Test 30: DELETE /api/admin/blog/redirects/{from_slug}/{lang}
    # We'll delete one of the test redirects we created
    try:
        response = requests.delete(
            f"{API_BASE}/admin/blog/redirects/alter-pfad/de",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            log_test("DELETE /api/admin/blog/redirects/{from_slug}/{lang}", "PASS", "Redirect deleted")
            
            # Verify it's gone
            time.sleep(0.5)
            verify_response = requests.get(
                f"{API_BASE}/blog/redirect?slug=alter-pfad&lang=de",
                timeout=10
            )
            if verify_response.status_code == 200:
                verify_data = verify_response.json()
                if verify_data.get("redirect") is None:
                    log_test("Redirect deletion verification", "PASS", "Redirect no longer exists")
                else:
                    log_test("Redirect deletion verification", "FAIL", "Redirect still exists")
                    return False
        else:
            log_test("DELETE /api/admin/blog/redirects/{from_slug}/{lang}", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("DELETE /api/admin/blog/redirects/{from_slug}/{lang}", "FAIL", str(e))
        return False
    
    return True

def test_admin_blog_internal_links():
    """Test 31: Admin blog internal links"""
    print(f"\n{Colors.BLUE}=== Test 31: Admin Blog Internal Links ==={Colors.END}")
    
    # Test 31: GET /api/admin/blog/internal-links
    for lang in ["de", "en"]:
        try:
            response = requests.get(
                f"{API_BASE}/admin/blog/internal-links?lang={lang}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                data = response.json()
                if "articles" in data and "landmarks" in data:
                    log_test(f"GET /api/admin/blog/internal-links?lang={lang}", "PASS", 
                            f"Got {len(data['articles'])} articles, {len(data['landmarks'])} landmarks")
                else:
                    log_test(f"GET /api/admin/blog/internal-links?lang={lang}", "FAIL", "Missing articles or landmarks")
                    return False
            else:
                log_test(f"GET /api/admin/blog/internal-links?lang={lang}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test(f"GET /api/admin/blog/internal-links?lang={lang}", "FAIL", str(e))
            return False
    
    return True

def test_admin_blog_snippets():
    """Test 32-34: Admin blog snippets"""
    global test_snippet_id
    print(f"\n{Colors.BLUE}=== Test 32-34: Admin Blog Snippets ==={Colors.END}")
    
    # Test 32: GET /api/admin/blog/snippets
    try:
        response = requests.get(
            f"{API_BASE}/admin/blog/snippets",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=10
        )
        if response.status_code == 200 and check_detail_format(response, 200):
            data = response.json()
            if isinstance(data, list):
                log_test("GET /api/admin/blog/snippets", "PASS", f"Got {len(data)} snippets")
            else:
                log_test("GET /api/admin/blog/snippets", "FAIL", "Response is not a list")
                return False
        else:
            log_test("GET /api/admin/blog/snippets", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("GET /api/admin/blog/snippets", "FAIL", str(e))
        return False
    
    # Test 33: POST /api/admin/blog/snippets
    try:
        snippet_data = {
            "title": "Test Snippet",
            "html": "<div class='test-snippet'><p>This is a test snippet</p></div>"
        }
        response = requests.post(
            f"{API_BASE}/admin/blog/snippets",
            headers={"Authorization": f"Bearer {admin_token}"},
            json=snippet_data,
            timeout=10
        )
        if response.status_code == 201 and check_detail_format(response, 201):
            data = response.json()
            if "id" in data:
                test_snippet_id = data["id"]
                log_test("POST /api/admin/blog/snippets", "PASS", f"Created snippet: {test_snippet_id}")
            else:
                log_test("POST /api/admin/blog/snippets", "FAIL", "Missing id in response")
                return False
        else:
            log_test("POST /api/admin/blog/snippets", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/snippets", "FAIL", str(e))
        return False
    
    # Test 33b: POST /api/admin/blog/snippets - Missing required fields
    try:
        response = requests.post(
            f"{API_BASE}/admin/blog/snippets",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"title": "Only Title"},  # Missing html
            timeout=10
        )
        if response.status_code == 422 and check_detail_format(response, 422):
            log_test("POST /api/admin/blog/snippets (missing fields)", "PASS", "Got 422 as expected")
        else:
            log_test("POST /api/admin/blog/snippets (missing fields)", "FAIL", f"Expected 422, got {response.status_code}")
            return False
    except Exception as e:
        log_test("POST /api/admin/blog/snippets (missing fields)", "FAIL", str(e))
        return False
    
    # Test 34: DELETE /api/admin/blog/snippets/{id}
    if test_snippet_id:
        try:
            response = requests.delete(
                f"{API_BASE}/admin/blog/snippets/{test_snippet_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                log_test("DELETE /api/admin/blog/snippets/{id}", "PASS", "Snippet deleted")
            else:
                log_test("DELETE /api/admin/blog/snippets/{id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("DELETE /api/admin/blog/snippets/{id}", "FAIL", str(e))
            return False
    
    return True

def test_cleanup():
    """Cleanup: Delete test article and application"""
    print(f"\n{Colors.BLUE}=== Cleanup: Delete Test Data ==={Colors.END}")
    
    # Test 20: DELETE /api/admin/blog/articles/{id}
    if test_article_id:
        try:
            response = requests.delete(
                f"{API_BASE}/admin/blog/articles/{test_article_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                log_test("DELETE /api/admin/blog/articles/{id}", "PASS", "Test article deleted")
                
                # Verify revisions were also deleted
                time.sleep(0.5)
                rev_response = requests.get(
                    f"{API_BASE}/admin/blog/articles/{test_article_id}/revisions",
                    headers={"Authorization": f"Bearer {admin_token}"},
                    timeout=10
                )
                if rev_response.status_code == 404:
                    log_test("Article revisions cleanup verification", "PASS", "Revisions also deleted")
                else:
                    log_test("Article revisions cleanup verification", "FAIL", "Revisions still exist")
                    return False
            else:
                log_test("DELETE /api/admin/blog/articles/{id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("DELETE /api/admin/blog/articles/{id}", "FAIL", str(e))
            return False
    
    # Test 14: DELETE /api/admin/applications/{id}
    if test_application_id:
        try:
            response = requests.delete(
                f"{API_BASE}/admin/applications/{test_application_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                timeout=10
            )
            if response.status_code == 200 and check_detail_format(response, 200):
                log_test("DELETE /api/admin/applications/{id}", "PASS", "Test application deleted")
            else:
                log_test("DELETE /api/admin/applications/{id}", "FAIL", f"Status {response.status_code}")
                return False
        except Exception as e:
            log_test("DELETE /api/admin/applications/{id}", "FAIL", str(e))
            return False
    
    return True

def main():
    """Run all tests"""
    print(f"\n{Colors.BLUE}{'='*70}{Colors.END}")
    print(f"{Colors.BLUE}Anna Modeling API Test Suite - All 35 Endpoints{Colors.END}")
    print(f"{Colors.BLUE}Base URL: {BASE_URL}{Colors.END}")
    print(f"{Colors.BLUE}{'='*70}{Colors.END}")
    
    results = []
    
    # Run tests in order
    results.append(("Seed Data", test_seed_data()))
    results.append(("Authentication", test_auth()))
    results.append(("Public Endpoints", test_public_endpoints()))
    results.append(("Blog Preview", test_blog_preview()))
    results.append(("Admin Stats & Applications", test_admin_stats_and_applications()))
    results.append(("Admin Settings", test_admin_settings()))
    results.append(("Admin Blog Articles", test_admin_blog_articles()))
    results.append(("Admin Blog Revisions", test_admin_blog_revisions()))
    results.append(("Admin Blog Scheduler", test_admin_blog_scheduler()))
    results.append(("Admin Blog Preview Token", test_admin_blog_preview_token()))
    results.append(("Admin Blog Redirects", test_admin_blog_redirects()))
    results.append(("Admin Blog Internal Links", test_admin_blog_internal_links()))
    results.append(("Admin Blog Snippets", test_admin_blog_snippets()))
    results.append(("Cleanup", test_cleanup()))
    
    # Summary
    print(f"\n{Colors.BLUE}{'='*70}{Colors.END}")
    print(f"{Colors.BLUE}Test Summary{Colors.END}")
    print(f"{Colors.BLUE}{'='*70}{Colors.END}")
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for name, result in results:
        status = f"{Colors.GREEN}PASS{Colors.END}" if result else f"{Colors.RED}FAIL{Colors.END}"
        print(f"{status} - {name}")
    
    print(f"\n{Colors.BLUE}Total: {passed}/{total} test groups passed{Colors.END}")
    
    if passed == total:
        print(f"{Colors.GREEN}✓ All tests passed!{Colors.END}\n")
        return 0
    else:
        print(f"{Colors.RED}✗ Some tests failed{Colors.END}\n")
        return 1

if __name__ == "__main__":
    exit(main())
