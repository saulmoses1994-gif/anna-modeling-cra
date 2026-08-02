"""Phase 2 backend tests: scheduled publish/unpublish, revisions, snippets, SSR CSS, regressions."""
import os
import time
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
if not BASE_URL:
    # Fall back to reading from frontend/.env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().strip('"').rstrip("/")
                break

ADMIN_EMAIL = "admin@annamodels.de"
with open("/app/backend/.env") as f:
    ADMIN_PASSWORD = None
    for line in f:
        if line.startswith("ADMIN_PASSWORD"):
            ADMIN_PASSWORD = line.split("=", 1)[1].strip().strip('"')
            break

DEMO_PUBLISHED_ID = "7b4796b8-bcd0-4dcf-8109-8b695c857358"  # ein-tag-im-leben
SCHEDULE_TEST_ID = "b55575aa-387b-4ef2-81ef-b73caba4c5a1"    # verdienst-erklaert


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="module")
def h(token):
    return {"Authorization": f"Bearer {token}"}


def _get_article(h, aid):
    r = requests.get(f"{BASE_URL}/api/admin/blog/articles/{aid}", headers=h, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()


def _put_article(h, aid, body):
    body.pop("_id", None)
    body.pop("created_at", None)
    body.pop("updated_at", None)
    return requests.put(f"{BASE_URL}/api/admin/blog/articles/{aid}", headers=h, json=body, timeout=15)


class TestSchedulerPublish:
    """Scheduled publish flow using verdienst-erklaert draft article."""

    def test_scheduled_publish_flow(self, h):
        # Read current article & get slug
        art = _get_article(h, SCHEDULE_TEST_ID)
        de_slug = art["de"]["slug"]
        assert de_slug, "expected DE slug for schedule test article"

        # Set status=scheduled with scheduled_at in past
        past = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
        payload = {**art, "status": "scheduled", "scheduled_at": past, "unpublish_at": None, "published_at": None}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 200, r.text

        # Trigger scheduler manually
        r = requests.post(f"{BASE_URL}/api/admin/blog/scheduler/tick", headers=h, timeout=15)
        assert r.status_code == 200, r.text
        # Should have promoted at least 1
        data = r.json()
        assert isinstance(data, dict)

        # Verify article is now published
        art2 = _get_article(h, SCHEDULE_TEST_ID)
        assert art2["status"] == "published", f"expected published, got {art2['status']}"
        assert art2.get("published_at"), "published_at should be set"

        # SSR page returns 200
        ssr = requests.get(f"{BASE_URL}/blog/{de_slug}", timeout=15)
        assert ssr.status_code == 200, f"SSR expected 200 got {ssr.status_code}"
        assert de_slug in ssr.text or (art2["de"].get("title") or "") in ssr.text

    def test_scheduled_validation_missing_scheduled_at(self, h):
        art = _get_article(h, SCHEDULE_TEST_ID)
        payload = {**art, "status": "scheduled", "scheduled_at": None}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"
        assert "scheduled_at" in r.text.lower()

    def test_scheduled_unpublish_flow(self, h):
        # Article should be published now; set unpublish_at in past
        art = _get_article(h, SCHEDULE_TEST_ID)
        de_slug = art["de"]["slug"]
        if art["status"] != "published":
            # ensure published first
            payload = {**art, "status": "published", "scheduled_at": None, "unpublish_at": None}
            _put_article(h, SCHEDULE_TEST_ID, payload)
            art = _get_article(h, SCHEDULE_TEST_ID)

        past = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
        payload = {**art, "unpublish_at": past}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 200, r.text

        r = requests.post(f"{BASE_URL}/api/admin/blog/scheduler/tick", headers=h, timeout=15)
        assert r.status_code == 200

        art2 = _get_article(h, SCHEDULE_TEST_ID)
        assert art2["status"] == "archived", f"expected archived, got {art2['status']}"

        # SSR should now be 404
        ssr = requests.get(f"{BASE_URL}/blog/{de_slug}", timeout=15, allow_redirects=False)
        assert ssr.status_code == 404, f"expected 404 got {ssr.status_code}"

    def test_scheduler_upcoming(self, h):
        # Put article back in scheduled state with future date, and add unpublish for demo published article
        art = _get_article(h, SCHEDULE_TEST_ID)
        future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        payload = {**art, "status": "scheduled", "scheduled_at": future, "unpublish_at": None}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 200

        r = requests.get(f"{BASE_URL}/api/admin/blog/scheduler/upcoming", headers=h, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "scheduled_to_publish" in data
        assert "scheduled_to_unpublish" in data
        # Our scheduled article should be in scheduled_to_publish
        ids = [x["id"] for x in data["scheduled_to_publish"]]
        assert SCHEDULE_TEST_ID in ids
        for item in data["scheduled_to_publish"]:
            assert item["status"] == "scheduled"
            assert item.get("scheduled_at")


class TestRevisions:
    def test_revision_snapshot_on_put(self, h):
        # Get current revisions
        r = requests.get(f"{BASE_URL}/api/admin/blog/articles/{SCHEDULE_TEST_ID}/revisions", headers=h, timeout=15)
        assert r.status_code == 200, r.text
        before = r.json()
        before_count = len(before)

        # Do a PUT (no-op safe): tweak scheduled_at with future
        art = _get_article(h, SCHEDULE_TEST_ID)
        future = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        payload = {**art, "status": "scheduled", "scheduled_at": future}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 200

        r = requests.get(f"{BASE_URL}/api/admin/blog/articles/{SCHEDULE_TEST_ID}/revisions", headers=h, timeout=15)
        assert r.status_code == 200
        after = r.json()
        assert len(after) >= before_count + 1
        assert after[0]["kind"] == "update", f"top revision kind = {after[0].get('kind')}"

    def test_revision_restore_creates_pre_restore(self, h):
        r = requests.get(f"{BASE_URL}/api/admin/blog/articles/{SCHEDULE_TEST_ID}/revisions", headers=h, timeout=15)
        revs = r.json()
        assert revs, "need revisions to test restore"
        target = revs[0]["id"]

        rr = requests.post(
            f"{BASE_URL}/api/admin/blog/articles/{SCHEDULE_TEST_ID}/revisions/{target}/restore",
            headers=h, timeout=15,
        )
        assert rr.status_code == 200, rr.text

        r = requests.get(f"{BASE_URL}/api/admin/blog/articles/{SCHEDULE_TEST_ID}/revisions", headers=h, timeout=15)
        revs2 = r.json()
        kinds = [x.get("kind") for x in revs2[:5]]
        assert "pre-restore" in kinds, f"expected pre-restore in top revisions, got {kinds}"


class TestSnippets:
    _created_id = None

    def test_snippets_require_auth(self):
        for method, url in [
            ("get", f"{BASE_URL}/api/admin/blog/snippets"),
            ("post", f"{BASE_URL}/api/admin/blog/snippets"),
        ]:
            r = requests.request(method, url, json={"title": "x", "html": "<p>x</p>"} if method == "post" else None, timeout=15)
            assert r.status_code == 401, f"{method} {url} expected 401 got {r.status_code}"

    def test_snippets_crud(self, h):
        # list
        r = requests.get(f"{BASE_URL}/api/admin/blog/snippets", headers=h, timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

        # create
        payload = {"title": "TEST_snippet", "html": "<p>hello</p>"}
        r = requests.post(f"{BASE_URL}/api/admin/blog/snippets", headers=h, json=payload, timeout=15)
        assert r.status_code == 201, r.text
        obj = r.json()
        assert obj["title"] == "TEST_snippet"
        assert obj["html"] == "<p>hello</p>"
        assert "id" in obj
        TestSnippets._created_id = obj["id"]

        # list includes it
        r = requests.get(f"{BASE_URL}/api/admin/blog/snippets", headers=h, timeout=15)
        assert any(s["id"] == TestSnippets._created_id for s in r.json())

        # delete
        r = requests.delete(f"{BASE_URL}/api/admin/blog/snippets/{TestSnippets._created_id}", headers=h, timeout=15)
        assert r.status_code == 200, r.text

        # verify removed
        r = requests.get(f"{BASE_URL}/api/admin/blog/snippets", headers=h, timeout=15)
        assert not any(s["id"] == TestSnippets._created_id for s in r.json())

    def test_snippets_validation(self, h):
        for bad in [{"title": "", "html": "<p>x</p>"}, {"title": "ok", "html": ""}]:
            r = requests.post(f"{BASE_URL}/api/admin/blog/snippets", headers=h, json=bad, timeout=15)
            assert r.status_code in (400, 422), f"expected 400/422, got {r.status_code}: {r.text}"


class TestSSRCss:
    def test_ssr_has_table_and_callout_css(self):
        # published demo article ein-tag-im-leben
        ssr = requests.get(f"{BASE_URL}/blog/ein-tag-im-leben", timeout=15)
        assert ssr.status_code == 200
        # regardless of content, the style block should now always include these rules
        assert "article table" in ssr.text, "SSR CSS missing 'article table' rule"
        assert "article .callout" in ssr.text, "SSR CSS missing 'article .callout' rule"


class TestRegressionSSR:
    def test_ssr_list_pages(self):
        for path in ["/blog", "/en/blog", "/blog/ein-tag-im-leben", "/en/blog/a-day-in-the-life"]:
            r = requests.get(f"{BASE_URL}{path}", timeout=15, allow_redirects=False)
            assert r.status_code == 200, f"{path} -> {r.status_code}"
            assert "<!doctype html>" in r.text.lower()
            # not the CRA shell
            assert 'id="root"' not in r.text, f"{path} looks like CRA shell"

    def test_ssr_301_redirect(self):
        r = requests.get(f"{BASE_URL}/blog/ein-tag-neu", timeout=15, allow_redirects=False)
        assert r.status_code == 301, f"expected 301 got {r.status_code}"
        loc = r.headers.get("Location", "")
        assert loc.startswith("http"), f"Location not absolute: {loc}"

    def test_ssr_unknown_slug_404(self):
        r = requests.get(f"{BASE_URL}/blog/definitely-not-a-real-slug-xyz", timeout=15, allow_redirects=False)
        assert r.status_code == 404

    def test_api_blog_list_json(self):
        r = requests.get(f"{BASE_URL}/api/blog/list?lang=de", timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_login_is_spa(self):
        r = requests.get(f"{BASE_URL}/admin/login", timeout=15)
        assert r.status_code == 200
        assert 'id="root"' in r.text or "<div id=\"root\"" in r.text

    def test_home_is_spa(self):
        r = requests.get(f"{BASE_URL}/", timeout=15)
        assert r.status_code == 200
        assert 'id="root"' in r.text


class TestPreviewToken:
    def test_preview_flow(self, h):
        # Use published demo article
        r = requests.post(f"{BASE_URL}/api/admin/blog/preview-token/{DEMO_PUBLISHED_ID}", headers=h, timeout=15)
        assert r.status_code == 200
        tok = r.json()["token"]
        assert tok

        ssr = requests.get(f"{BASE_URL}/blog/ein-tag-im-leben?preview={tok}", timeout=15)
        assert ssr.status_code == 200
        assert "noindex" in ssr.text.lower()

        # Invalid token -> 401
        bad = requests.get(f"{BASE_URL}/blog/ein-tag-im-leben?preview=not.a.jwt", timeout=15)
        assert bad.status_code == 401


class TestCleanup:
    def test_zzz_revert_schedule_article_to_draft(self, h):
        """Run last: revert verdienst-erklaert back to draft."""
        art = _get_article(h, SCHEDULE_TEST_ID)
        payload = {**art, "status": "draft", "scheduled_at": None, "unpublish_at": None, "published_at": None}
        r = _put_article(h, SCHEDULE_TEST_ID, payload)
        assert r.status_code == 200, r.text
        art2 = _get_article(h, SCHEDULE_TEST_ID)
        assert art2["status"] == "draft"
        assert not art2.get("scheduled_at")
        assert not art2.get("unpublish_at")

    def test_zzz_demo_article_still_published(self, h):
        art = _get_article(h, DEMO_PUBLISHED_ID)
        assert art["status"] == "published"
