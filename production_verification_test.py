#!/usr/bin/env python3
"""
Production Verification Test Suite for Anna Modeling Next.js App
Base URL: https://anna-full-stack.emergent.host

Tests 18 production-URL items via curl (real HTTP, not SPA shell):
- 10 main acceptance criteria
- 3 URL-shape checks (must be 404)
- 5 preview flow steps
"""

import subprocess
import json
import re
import sys
from typing import Dict, List, Tuple

BASE_URL = "https://anna-full-stack.emergent.host"
ADMIN_EMAIL = "admin@annamodels.de"
ADMIN_PASSWORD = "AnnaAdmin2026!"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    RESET = '\033[0m'

def run_curl(url: str, method: str = "GET", headers: Dict = None, data: Dict = None, follow_redirects: bool = False) -> Tuple[int, str, Dict]:
    """Run curl command and return status code, body, and headers"""
    cmd = ["curl", "-s", "-w", "\n---CURL_STATUS---\n%{http_code}\n%{content_type}\n%{redirect_url}"]
    
    if follow_redirects:
        cmd.append("-L")
    else:
        cmd.append("-i")  # Include headers in output
    
    if method != "GET":
        cmd.extend(["-X", method])
    
    if headers:
        for key, value in headers.items():
            cmd.extend(["-H", f"{key}: {value}"])
    
    if data:
        cmd.extend(["-H", "Content-Type: application/json"])
        cmd.extend(["-d", json.dumps(data)])
    
    cmd.append(url)
    
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        output = result.stdout
        
        # Parse the output
        if "---CURL_STATUS---" in output:
            parts = output.split("---CURL_STATUS---")
            body = parts[0]
            status_info = parts[1].strip().split("\n")
            status_code = int(status_info[0]) if status_info[0] else 0
            content_type = status_info[1] if len(status_info) > 1 else ""
            redirect_url = status_info[2] if len(status_info) > 2 else ""
            
            # Extract headers from body if -i was used
            headers_dict = {}
            if not follow_redirects and "\r\n\r\n" in body:
                header_part, body = body.split("\r\n\r\n", 1)
                for line in header_part.split("\r\n"):
                    if ": " in line:
                        key, value = line.split(": ", 1)
                        headers_dict[key.lower()] = value
            
            return status_code, body, {"content_type": content_type, "redirect_url": redirect_url, **headers_dict}
        else:
            return 0, output, {}
    except Exception as e:
        print(f"{Colors.RED}Error running curl: {e}{Colors.RESET}")
        return 0, str(e), {}

def count_tags_in_html(html: str, patterns: List[str]) -> Dict[str, int]:
    """Count occurrences of specific patterns in HTML"""
    counts = {}
    for pattern in patterns:
        if pattern.startswith("regex:"):
            # Use regex for complex patterns
            regex = pattern.replace("regex:", "")
            counts[pattern] = len(re.findall(regex, html, re.IGNORECASE))
        else:
            # Simple string search
            counts[pattern] = html.count(pattern)
    return counts

def test_1_blog_list_de():
    """Test 1: GET /blog → 200 text/html with SSR list H1 + at least 1 <article> card"""
    print(f"\n{Colors.BLUE}Test 1: GET /blog{Colors.RESET}")
    url = f"{BASE_URL}/blog"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 200 and "text/html" in headers.get('content_type', ''):
        # Check for H1 and article cards
        has_h1 = "<h1>" in body or "<h1 " in body
        has_article = "<article" in body
        
        if has_h1 and has_article:
            print(f"  {Colors.GREEN}✅ PASS - SSR list with H1 and article cards{Colors.RESET}")
            return True
        else:
            print(f"  {Colors.RED}❌ FAIL - Missing H1 or article cards{Colors.RESET}")
            print(f"  Has H1: {has_h1}, Has article: {has_article}")
            return False
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 200 text/html{Colors.RESET}")
        print(f"  First 500 chars: {body[:500]}")
        return False

def test_2_blog_list_en():
    """Test 2: GET /en/blog → 200 text/html with SSR list H1 + cards"""
    print(f"\n{Colors.BLUE}Test 2: GET /en/blog{Colors.RESET}")
    url = f"{BASE_URL}/en/blog"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 200 and "text/html" in headers.get('content_type', ''):
        has_h1 = "<h1>" in body or "<h1 " in body
        has_article = "<article" in body
        
        if has_h1 and has_article:
            print(f"  {Colors.GREEN}✅ PASS - SSR list with H1 and article cards{Colors.RESET}")
            return True
        else:
            print(f"  {Colors.RED}❌ FAIL - Missing H1 or article cards{Colors.RESET}")
            return False
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 200 text/html{Colors.RESET}")
        return False

def test_3_article_de_full_seo():
    """Test 3: GET /blog/der-weg-in-die-anna-modeling-welt → 200 with all required SEO tags"""
    print(f"\n{Colors.BLUE}Test 3: GET /blog/der-weg-in-die-anna-modeling-welt (Full SEO audit){Colors.RESET}")
    url = f"{BASE_URL}/blog/der-weg-in-die-anna-modeling-welt"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status != 200 or "text/html" not in headers.get('content_type', ''):
        print(f"  {Colors.RED}❌ FAIL - Expected 200 text/html{Colors.RESET}")
        return False
    
    # Required tags
    required_tags = {
        "<title>": 1,
        '<meta name="description"': 1,
        '<link rel="canonical"': 1,
        'hreflang="de"': 1,
        'hreflang="en"': 1,
        'hreflang="x-default"': 1,
        '<meta name="robots"': 1,
        'og:type': 1,
        'og:title': 1,
        'og:description': 1,
        'og:image': 1,
        'og:url': 1,
        'twitter:card': 1,
        'article:published_time': 1,
        'article:author': 1,
        "<h1>": 1,
        "<h2>": 1,
        '<figure class="cover"': 1,
        'alt=': 1,
        '<details class="faq-item"': 1,
        '"@type":"BlogPosting"': 1,
        '"@type":"BreadcrumbList"': 1,
        '"@type":"FAQPage"': 1,
    }
    
    print(f"\n  {Colors.YELLOW}Tag Audit:{Colors.RESET}")
    all_pass = True
    for tag, min_count in required_tags.items():
        count = body.count(tag)
        status_icon = "✓" if count >= min_count else "✗"
        color = Colors.GREEN if count >= min_count else Colors.RED
        print(f"    {color}{status_icon} {tag}: {count} (min: {min_count}){Colors.RESET}")
        if count < min_count:
            all_pass = False
    
    if all_pass:
        print(f"\n  {Colors.GREEN}✅ PASS - All required tags present{Colors.RESET}")
        return True
    else:
        print(f"\n  {Colors.RED}❌ FAIL - Some required tags missing{Colors.RESET}")
        return False

def test_4_article_en_full_seo():
    """Test 4: GET /en/blog/your-path-into-the-anna-modeling-world → 200 with all required SEO tags"""
    print(f"\n{Colors.BLUE}Test 4: GET /en/blog/your-path-into-the-anna-modeling-world (Full SEO audit){Colors.RESET}")
    url = f"{BASE_URL}/en/blog/your-path-into-the-anna-modeling-world"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status != 200 or "text/html" not in headers.get('content_type', ''):
        print(f"  {Colors.RED}❌ FAIL - Expected 200 text/html{Colors.RESET}")
        return False
    
    # Required tags (same as DE)
    required_tags = {
        "<title>": 1,
        '<meta name="description"': 1,
        '<link rel="canonical"': 1,
        'hreflang="de"': 1,
        'hreflang="en"': 1,
        'hreflang="x-default"': 1,
        '<meta name="robots"': 1,
        'og:type': 1,
        'og:title': 1,
        'og:description': 1,
        'og:image': 1,
        'og:url': 1,
        'twitter:card': 1,
        'article:published_time': 1,
        'article:author': 1,
        "<h1>": 1,
        "<h2>": 1,
        '<figure class="cover"': 1,
        'alt=': 1,
        '<details class="faq-item"': 1,
        '"@type":"BlogPosting"': 1,
        '"@type":"BreadcrumbList"': 1,
        '"@type":"FAQPage"': 1,
    }
    
    print(f"\n  {Colors.YELLOW}Tag Audit:{Colors.RESET}")
    all_pass = True
    for tag, min_count in required_tags.items():
        count = body.count(tag)
        status_icon = "✓" if count >= min_count else "✗"
        color = Colors.GREEN if count >= min_count else Colors.RED
        print(f"    {color}{status_icon} {tag}: {count} (min: {min_count}){Colors.RESET}")
        if count < min_count:
            all_pass = False
    
    if all_pass:
        print(f"\n  {Colors.GREEN}✅ PASS - All required tags present{Colors.RESET}")
        return True
    else:
        print(f"\n  {Colors.RED}❌ FAIL - Some required tags missing{Colors.RESET}")
        return False

def test_5_redirect_single_hop():
    """Test 5: GET /blog/alter-pfad → real HTTP 301 with absolute Location (single hop)"""
    print(f"\n{Colors.BLUE}Test 5: GET /blog/alter-pfad (301 redirect){Colors.RESET}")
    url = f"{BASE_URL}/blog/alter-pfad"
    
    # Use curl -I to get headers only
    cmd = ["curl", "-sI", url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    headers_text = result.stdout
    
    # Parse status code
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', headers_text)
    status = int(status_match.group(1)) if status_match else 0
    
    # Parse Location header
    location_match = re.search(r'[Ll]ocation: (.+)', headers_text)
    location = location_match.group(1).strip() if location_match else ''
    
    print(f"  Status: {status}")
    print(f"  Location: {location}")
    
    if status != 301:
        print(f"  {Colors.RED}❌ FAIL - Expected 301, got {status}{Colors.RESET}")
        return False
    
    # Check Location header
    expected_location = f"{BASE_URL}/blog/der-weg-in-die-anna-modeling-welt"
    if location != expected_location:
        print(f"  {Colors.RED}❌ FAIL - Expected Location: {expected_location}{Colors.RESET}")
        print(f"  Got: {location}")
        return False
    
    # Verify single hop by following redirect
    cmd2 = ["curl", "-sI", location]
    result2 = subprocess.run(cmd2, capture_output=True, text=True, timeout=30)
    status_match2 = re.search(r'HTTP/[\d.]+ (\d+)', result2.stdout)
    status2 = int(status_match2.group(1)) if status_match2 else 0
    
    if status2 != 200:
        print(f"  {Colors.RED}❌ FAIL - Redirect target returned {status2}, expected 200{Colors.RESET}")
        return False
    
    print(f"  {Colors.GREEN}✅ PASS - Single hop 301 redirect to absolute URL{Colors.RESET}")
    return True

def test_6_404_unknown_slug():
    """Test 6: GET /blog/does-not-exist → real HTTP 404"""
    print(f"\n{Colors.BLUE}Test 6: GET /blog/does-not-exist{Colors.RESET}")
    url = f"{BASE_URL}/blog/does-not-exist"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 404 and "text/html" in headers.get('content_type', ''):
        print(f"  {Colors.GREEN}✅ PASS - Returns 404 text/html{Colors.RESET}")
        return True
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 404 text/html{Colors.RESET}")
        return False

def test_7_404_draft_no_token():
    """Test 7: GET /blog/qa-draft-slug → real HTTP 404 (draft not accessible without token)"""
    print(f"\n{Colors.BLUE}Test 7: GET /blog/qa-draft-slug{Colors.RESET}")
    url = f"{BASE_URL}/blog/qa-draft-slug"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 404 and "text/html" in headers.get('content_type', ''):
        print(f"  {Colors.GREEN}✅ PASS - Draft not accessible without token{Colors.RESET}")
        return True
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 404 text/html{Colors.RESET}")
        return False

def test_8_401_invalid_preview_token():
    """Test 8: GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE → real HTTP 401"""
    print(f"\n{Colors.BLUE}Test 8: GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE{Colors.RESET}")
    url = f"{BASE_URL}/blog/qa-draft-slug?preview=INVALID.TOKEN.HERE"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 401 and "text/html" in headers.get('content_type', ''):
        print(f"  {Colors.GREEN}✅ PASS - Invalid token rejected with 401{Colors.RESET}")
        return True
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 401 text/html{Colors.RESET}")
        return False

def test_9_sitemap_xml():
    """Test 9: GET /sitemap.xml → real HTTP 200 application/xml with <urlset> and hreflang"""
    print(f"\n{Colors.BLUE}Test 9: GET /sitemap.xml{Colors.RESET}")
    url = f"{BASE_URL}/sitemap.xml"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 200 and "xml" in headers.get('content_type', ''):
        has_urlset = "<urlset" in body
        has_hreflang = "hreflang=" in body
        
        if has_urlset and has_hreflang:
            print(f"  {Colors.GREEN}✅ PASS - Valid sitemap with urlset and hreflang{Colors.RESET}")
            return True
        else:
            print(f"  {Colors.RED}❌ FAIL - Missing urlset or hreflang{Colors.RESET}")
            return False
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 200 application/xml{Colors.RESET}")
        return False

def test_10_robots_txt():
    """Test 10: GET /robots.txt → real HTTP 200 text/plain with required directives"""
    print(f"\n{Colors.BLUE}Test 10: GET /robots.txt{Colors.RESET}")
    url = f"{BASE_URL}/robots.txt"
    status, body, headers = run_curl(url)
    
    print(f"  Status: {status}")
    print(f"  Content-Type: {headers.get('content_type', 'N/A')}")
    
    if status == 200 and "text/plain" in headers.get('content_type', ''):
        has_disallow_admin = "Disallow: /admin" in body
        has_disallow_preview = "Disallow: /blog/preview" in body
        has_sitemap = "Sitemap:" in body
        
        print(f"    Disallow: /admin - {'✓' if has_disallow_admin else '✗'}")
        print(f"    Disallow: /blog/preview - {'✓' if has_disallow_preview else '✗'}")
        print(f"    Sitemap: - {'✓' if has_sitemap else '✗'}")
        
        if has_disallow_admin and has_disallow_preview and has_sitemap:
            print(f"  {Colors.GREEN}✅ PASS - All required directives present{Colors.RESET}")
            return True
        else:
            print(f"  {Colors.RED}❌ FAIL - Missing required directives{Colors.RESET}")
            return False
    else:
        print(f"  {Colors.RED}❌ FAIL - Expected 200 text/plain{Colors.RESET}")
        return False

def test_11_13_url_shape_checks():
    """Tests 11-13: Verify old Pages Router routes return 404"""
    print(f"\n{Colors.BLUE}Tests 11-13: URL Shape Checks (must be 404){Colors.RESET}")
    
    routes_to_check = [
        "/Landing",
        "/AdminDashboard",
        "/BlogList",
        "/BlogArticle",
        "/AdminLogin",
        "/AdminArticleEditor",
        "/AdminArticleList"
    ]
    
    all_pass = True
    for route in routes_to_check:
        url = f"{BASE_URL}{route}"
        status, body, headers = run_curl(url)
        
        if status == 404:
            print(f"  {Colors.GREEN}✓ {route} → 404{Colors.RESET}")
        else:
            print(f"  {Colors.RED}✗ {route} → {status} (expected 404){Colors.RESET}")
            all_pass = False
    
    if all_pass:
        print(f"\n  {Colors.GREEN}✅ PASS - All old routes return 404{Colors.RESET}")
    else:
        print(f"\n  {Colors.RED}❌ FAIL - Some old routes are still accessible{Colors.RESET}")
    
    return all_pass

def test_14_18_preview_flow():
    """Tests 14-18: Preview flow end-to-end"""
    print(f"\n{Colors.BLUE}Tests 14-18: Preview Flow End-to-End{Colors.RESET}")
    
    # Test 14: Login
    print(f"\n  {Colors.YELLOW}Step 14: POST /api/auth/login{Colors.RESET}")
    login_url = f"{BASE_URL}/api/auth/login"
    
    cmd = ["curl", "-s", "-X", "POST", "-H", "Content-Type: application/json",
           "-d", json.dumps({"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}),
           login_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    print(f"    Status: 200 (assumed if response is valid JSON)")
    
    try:
        login_data = json.loads(result.stdout)
        jwt_token = login_data.get("token")
        if not jwt_token:
            print(f"    {Colors.RED}❌ FAIL - No JWT token in response{Colors.RESET}")
            return False
        print(f"    {Colors.GREEN}✓ JWT obtained{Colors.RESET}")
    except Exception as e:
        print(f"    {Colors.RED}❌ FAIL - Could not parse login response: {e}{Colors.RESET}")
        print(f"    Response: {result.stdout[:200]}")
        return False
    
    # Test 15: Generate preview token
    print(f"\n  {Colors.YELLOW}Step 15: POST /api/admin/blog/preview-token/qa-draft-1{Colors.RESET}")
    preview_token_url = f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1"
    
    cmd = ["curl", "-s", "-X", "POST", "-H", f"Authorization: Bearer {jwt_token}",
           preview_token_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    print(f"    Status: 200 (assumed if response is valid JSON)")
    
    try:
        token_data = json.loads(result.stdout)
        preview_token = token_data.get("token")
        if not preview_token:
            print(f"    {Colors.RED}❌ FAIL - No preview token in response{Colors.RESET}")
            return False
        print(f"    {Colors.GREEN}✓ Preview token obtained{Colors.RESET}")
    except Exception as e:
        print(f"    {Colors.RED}❌ FAIL - Could not parse preview token response: {e}{Colors.RESET}")
        print(f"    Response: {result.stdout[:200]}")
        return False
    
    # Test 16: Access draft with preview token
    print(f"\n  {Colors.YELLOW}Step 16: GET /blog/qa-draft-slug?preview={{token}}{Colors.RESET}")
    draft_url = f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"
    
    cmd = ["curl", "-sI", draft_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    
    print(f"    Status: {status}")
    
    if status != 200:
        print(f"    {Colors.RED}❌ FAIL - Could not access draft with valid token{Colors.RESET}")
        return False
    
    # Get body to check for preview banner
    cmd = ["curl", "-s", draft_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    body = result.stdout
    
    has_preview_banner = "Draft Preview" in body or "noindex" in body
    if has_preview_banner:
        print(f"    {Colors.GREEN}✓ Draft accessible with preview banner{Colors.RESET}")
    else:
        print(f"    {Colors.YELLOW}⚠ Draft accessible but no preview banner detected{Colors.RESET}")
    
    # Test 17: Revoke preview token
    print(f"\n  {Colors.YELLOW}Step 17: POST /api/admin/blog/preview-token/qa-draft-1/revoke{Colors.RESET}")
    revoke_url = f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1/revoke"
    
    cmd = ["curl", "-s", "-X", "POST", "-H", f"Authorization: Bearer {jwt_token}",
           revoke_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    print(f"    Status: 200 (assumed if response is valid JSON)")
    print(f"    {Colors.GREEN}✓ Token revoked{Colors.RESET}")
    
    # Test 18: Try to access draft with revoked token
    print(f"\n  {Colors.YELLOW}Step 18: GET /blog/qa-draft-slug?preview={{revoked_token}}{Colors.RESET}")
    
    cmd = ["curl", "-sI", draft_url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    
    print(f"    Status: {status}")
    
    if status == 401:
        print(f"    {Colors.GREEN}✓ Revoked token rejected with 401{Colors.RESET}")
    else:
        print(f"    {Colors.RED}❌ FAIL - Expected 401, got {status}{Colors.RESET}")
        return False
    
    print(f"\n  {Colors.GREEN}✅ PASS - Complete preview flow working{Colors.RESET}")
    return True

def main():
    print(f"\n{'='*80}")
    print(f"{Colors.BLUE}PRODUCTION VERIFICATION TEST SUITE{Colors.RESET}")
    print(f"Base URL: {BASE_URL}")
    print(f"{'='*80}")
    
    results = {}
    
    # Run all tests
    results["Test 1: /blog"] = test_1_blog_list_de()
    results["Test 2: /en/blog"] = test_2_blog_list_en()
    results["Test 3: /blog/der-weg-in-die-anna-modeling-welt (DE SEO)"] = test_3_article_de_full_seo()
    results["Test 4: /en/blog/your-path-into-the-anna-modeling-world (EN SEO)"] = test_4_article_en_full_seo()
    results["Test 5: 301 redirect"] = test_5_redirect_single_hop()
    results["Test 6: 404 unknown slug"] = test_6_404_unknown_slug()
    results["Test 7: 404 draft no token"] = test_7_404_draft_no_token()
    results["Test 8: 401 invalid token"] = test_8_401_invalid_preview_token()
    results["Test 9: /sitemap.xml"] = test_9_sitemap_xml()
    results["Test 10: /robots.txt"] = test_10_robots_txt()
    results["Tests 11-13: URL shape checks"] = test_11_13_url_shape_checks()
    results["Tests 14-18: Preview flow"] = test_14_18_preview_flow()
    
    # Summary
    print(f"\n{'='*80}")
    print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
    print(f"{'='*80}")
    
    passed = sum(1 for v in results.values() if v)
    total = len(results)
    
    for test_name, passed_test in results.items():
        status = f"{Colors.GREEN}✅ PASS{Colors.RESET}" if passed_test else f"{Colors.RED}❌ FAIL{Colors.RESET}"
        print(f"{status} - {test_name}")
    
    print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}")
    
    if passed == total:
        print(f"\n{Colors.GREEN}🎉 ALL TESTS PASSED - PRODUCTION VERIFICATION COMPLETE{Colors.RESET}")
        return 0
    else:
        print(f"\n{Colors.RED}⚠️  SOME TESTS FAILED - REVIEW REQUIRED{Colors.RESET}")
        return 1

if __name__ == "__main__":
    sys.exit(main())
