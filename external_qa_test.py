#!/usr/bin/env python3
"""
External QA Suite for Anna Modeling Next.js Conversion
Tests the 10 acceptance criteria via curl against the preview URL
"""

import subprocess
import json
import re
import sys
from typing import Tuple, Dict, Any

BASE_URL = "https://anna-full-stack.preview.emergentagent.com"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    RESET = '\033[0m'

def run_curl(url: str, method: str = "GET", headers: Dict[str, str] = None, 
             data: Any = None, follow_redirects: bool = False, 
             show_headers_only: bool = False) -> Tuple[int, str, Dict[str, str]]:
    """Execute curl and return status code, body, and headers"""
    cmd = ["curl", "-s"]
    
    if show_headers_only:
        cmd.append("-I")
    elif follow_redirects:
        cmd.extend(["-L", "-i"])
    else:
        cmd.append("-i")
    
    cmd.extend(["-X", method])
    
    if headers:
        for key, value in headers.items():
            cmd.extend(["-H", f"{key}: {value}"])
    
    if data:
        if isinstance(data, dict):
            cmd.extend(["-H", "Content-Type: application/json"])
            cmd.extend(["-d", json.dumps(data)])
        else:
            cmd.extend(["-d", data])
    
    cmd.append(url)
    
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        output = result.stdout
        
        # Handle both HTTP/1.1 (\r\n) and HTTP/2 (\n) line endings
        # Try HTTP/2 format first (more common with modern servers)
        if '\r\n\r\n' in output:
            parts = output.split('\r\n\r\n', 1)
            line_sep = '\r\n'
        else:
            parts = output.split('\n\n', 1)
            line_sep = '\n'
        
        header_text = parts[0]
        body = parts[1] if len(parts) > 1 else ""
        
        # Extract status code from first line
        status_line = header_text.split(line_sep)[0]
        status_match = re.search(r'HTTP/[\d.]+ (\d+)', status_line)
        status_code = int(status_match.group(1)) if status_match else 0
        
        # Parse headers into dict
        headers_dict = {}
        for line in header_text.split(line_sep)[1:]:
            if ':' in line:
                key, value = line.split(':', 1)
                headers_dict[key.strip().lower()] = value.strip()
        
        return status_code, body, headers_dict
    except Exception as e:
        print(f"{Colors.RED}Error executing curl: {e}{Colors.RESET}")
        return 0, "", {}

def check_required_tags(body: str, tags: list) -> Tuple[bool, list]:
    """Check if all required tags are present in the body"""
    missing = []
    for tag in tags:
        if tag not in body:
            missing.append(tag)
    return len(missing) == 0, missing

def count_redirects(url: str) -> Tuple[int, int, str]:
    """Count redirect hops and return final status"""
    cmd = ["curl", "-sIL", url]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    # Count HTTP status lines
    status_lines = re.findall(r'HTTP/[\d.]+ (\d+)', result.stdout)
    hops = len(status_lines) - 1  # Subtract 1 for final response
    final_status = int(status_lines[-1]) if status_lines else 0
    
    # Get final location
    location_match = re.search(r'location: (.+)', result.stdout, re.IGNORECASE)
    final_location = location_match.group(1).strip() if location_match else ""
    
    return hops, final_status, final_location

def print_test_header(test_num: int, description: str):
    """Print a formatted test header"""
    print(f"\n{Colors.BLUE}{'='*80}{Colors.RESET}")
    print(f"{Colors.BLUE}TEST {test_num}: {description}{Colors.RESET}")
    print(f"{Colors.BLUE}{'='*80}{Colors.RESET}")

def print_result(passed: bool, message: str):
    """Print test result"""
    if passed:
        print(f"{Colors.GREEN}✅ PASS: {message}{Colors.RESET}")
    else:
        print(f"{Colors.RED}❌ FAIL: {message}{Colors.RESET}")

def main():
    print(f"\n{Colors.YELLOW}{'='*80}{Colors.RESET}")
    print(f"{Colors.YELLOW}ANNA MODELING - EXTERNAL QA SUITE{Colors.RESET}")
    print(f"{Colors.YELLOW}Base URL: {BASE_URL}{Colors.RESET}")
    print(f"{Colors.YELLOW}{'='*80}{Colors.RESET}")
    
    results = []
    
    # Step 0: Seed test data
    print_test_header(0, "SEED TEST DATA")
    print(f"Running POST {BASE_URL}/api/_test/seed...")
    status, body, headers = run_curl(f"{BASE_URL}/api/_test/seed", method="POST")
    print(f"Status: {status}")
    if status == 200:
        print_result(True, "Test data seeded successfully")
        try:
            data = json.loads(body)
            print(f"Created articles: {data.get('articles_created', 0)}")
            print(f"Created redirects: {data.get('redirects_created', 0)}")
        except:
            pass
    else:
        print_result(False, f"Failed to seed test data: {status}")
        print(f"Body: {body[:400]}")
    
    # Test 1: GET /blog
    print_test_header(1, "GET /blog → HTTP 200 with SSR list")
    url = f"{BASE_URL}/blog"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body size: {len(body)} bytes")
    
    passed = (
        status == 200 and
        'text/html' in headers.get('content-type', '') and
        '<h1' in body.lower() and
        'alt=' in body.lower()
    )
    
    if passed:
        print_result(True, "Blog list page returns 200 with HTML, H1, and images with alt")
    else:
        print_result(False, f"Expected 200 text/html with H1 and alt attributes")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 1: /blog", passed))
    
    # Test 2: GET /en/blog
    print_test_header(2, "GET /en/blog → HTTP 200 with SSR list")
    url = f"{BASE_URL}/en/blog"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body size: {len(body)} bytes")
    
    passed = (
        status == 200 and
        'text/html' in headers.get('content-type', '') and
        '<h1' in body.lower() and
        'alt=' in body.lower()
    )
    
    if passed:
        print_result(True, "English blog list page returns 200 with HTML, H1, and images with alt")
    else:
        print_result(False, f"Expected 200 text/html with H1 and alt attributes")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 2: /en/blog", passed))
    
    # Test 3: GET /blog/der-weg-in-die-anna-modeling-welt
    print_test_header(3, "GET /blog/der-weg-in-die-anna-modeling-welt → HTTP 200 with all SEO tags")
    url = f"{BASE_URL}/blog/der-weg-in-die-anna-modeling-welt"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body size: {len(body)} bytes")
    
    required_tags = [
        '<title>',
        '<meta name="description"',
        '<link rel="canonical"',
        '<link rel="alternate" hreflang="de"',
        '<link rel="alternate" hreflang="en"',
        '<link rel="alternate" hreflang="x-default"',
        '<meta name="robots"',
        'og:type',
        'og:title',
        'og:description',
        'og:image',
        'og:url',
        'twitter:card',
        'article:published_time',
        'article:author',
        '<h1',
        '<h2',
        '<figure class="cover"',
        'alt="',
        '<details class="faq-item"',
        '"@type":"BlogPosting"',
        '"@type":"BreadcrumbList"',
        '"@type":"FAQPage"'
    ]
    
    all_present, missing = check_required_tags(body, required_tags)
    
    if status == 200 and 'text/html' in headers.get('content-type', '') and all_present:
        print_result(True, "Article page has all required SEO tags and content")
        print(f"✓ All {len(required_tags)} required tags present")
    else:
        print_result(False, f"Missing required tags or wrong status")
        if status != 200:
            print(f"  Status: {status} (expected 200)")
        if 'text/html' not in headers.get('content-type', ''):
            print(f"  Content-Type: {headers.get('content-type')} (expected text/html)")
        if missing:
            print(f"  Missing tags ({len(missing)}): {missing[:5]}")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 3: DE article with SEO", status == 200 and all_present))
    
    # Test 4: GET /en/blog/your-path-into-the-anna-modeling-world
    print_test_header(4, "GET /en/blog/your-path-into-the-anna-modeling-world → HTTP 200 with all SEO tags")
    url = f"{BASE_URL}/en/blog/your-path-into-the-anna-modeling-world"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body size: {len(body)} bytes")
    
    all_present, missing = check_required_tags(body, required_tags)
    
    if status == 200 and 'text/html' in headers.get('content-type', '') and all_present:
        print_result(True, "English article page has all required SEO tags and content")
        print(f"✓ All {len(required_tags)} required tags present")
    else:
        print_result(False, f"Missing required tags or wrong status")
        if status != 200:
            print(f"  Status: {status} (expected 200)")
        if 'text/html' not in headers.get('content-type', ''):
            print(f"  Content-Type: {headers.get('content-type')} (expected text/html)")
        if missing:
            print(f"  Missing tags ({len(missing)}): {missing[:5]}")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 4: EN article with SEO", status == 200 and all_present))
    
    # Test 5: GET /blog/alter-pfad → HTTP 301 with absolute Location
    print_test_header(5, "GET /blog/alter-pfad → HTTP 301 with absolute Location (single hop)")
    url = f"{BASE_URL}/blog/alter-pfad"
    
    # First, get redirect without following
    status, body, headers = run_curl(url, show_headers_only=True)
    print(f"URL: {url}")
    print(f"Status: {status}")
    location = headers.get('location', '')
    print(f"Location: {location}")
    
    # Count hops
    hops, final_status, final_location = count_redirects(url)
    print(f"Redirect hops: {hops}")
    print(f"Final status: {final_status}")
    
    # Check if location is absolute and doesn't point to itself
    is_absolute = location.startswith('https://')
    no_query = '?' not in location
    not_self = 'alter-pfad' not in location
    single_hop = hops == 1
    
    passed = (
        status == 301 and
        is_absolute and
        no_query and
        not_self and
        single_hop and
        final_status == 200
    )
    
    if passed:
        print_result(True, "Redirect is 301 with absolute URL, no query, single hop to 200")
    else:
        print_result(False, "Redirect validation failed")
        if status != 301:
            print(f"  Status: {status} (expected 301)")
        if not is_absolute:
            print(f"  Location is not absolute: {location}")
        if not no_query:
            print(f"  Location contains query string: {location}")
        if not not_self:
            print(f"  Location points to itself: {location}")
        if not single_hop:
            print(f"  Multiple hops detected: {hops}")
        if final_status != 200:
            print(f"  Final status: {final_status} (expected 200)")
    results.append(("Test 5: 301 redirect", passed))
    
    # Test 6: GET /blog/does-not-exist → HTTP 404
    print_test_header(6, "GET /blog/does-not-exist → HTTP 404")
    url = f"{BASE_URL}/blog/does-not-exist"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    
    passed = status == 404 and 'text/html' in headers.get('content-type', '')
    
    if passed:
        print_result(True, "Unknown slug returns 404 text/html")
    else:
        print_result(False, f"Expected 404 text/html, got {status} {headers.get('content-type')}")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 6: 404 for unknown slug", passed))
    
    # Test 7: GET /blog/qa-draft-slug → HTTP 404 (draft without token)
    print_test_header(7, "GET /blog/qa-draft-slug → HTTP 404 (draft without token)")
    url = f"{BASE_URL}/blog/qa-draft-slug"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    
    passed = status == 404 and 'text/html' in headers.get('content-type', '')
    
    if passed:
        print_result(True, "Draft without token returns 404 text/html")
    else:
        print_result(False, f"Expected 404 text/html, got {status} {headers.get('content-type')}")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 7: 404 for draft without token", passed))
    
    # Test 8: GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE → HTTP 401
    print_test_header(8, "GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE → HTTP 401")
    url = f"{BASE_URL}/blog/qa-draft-slug?preview=INVALID.TOKEN.HERE"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    
    passed = status == 401 and 'text/html' in headers.get('content-type', '')
    
    if passed:
        print_result(True, "Invalid preview token returns 401 text/html")
    else:
        print_result(False, f"Expected 401 text/html, got {status} {headers.get('content-type')}")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 8: 401 for invalid preview token", passed))
    
    # Test 9: GET /sitemap.xml → HTTP 200 application/xml
    print_test_header(9, "GET /sitemap.xml → HTTP 200 application/xml")
    url = f"{BASE_URL}/sitemap.xml"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body size: {len(body)} bytes")
    
    has_urlset = '<urlset' in body
    has_hreflang = 'hreflang=' in body
    
    passed = (
        status == 200 and
        'xml' in headers.get('content-type', '').lower() and
        has_urlset and
        has_hreflang
    )
    
    if passed:
        print_result(True, "Sitemap returns 200 application/xml with urlset and hreflang")
    else:
        print_result(False, "Sitemap validation failed")
        if status != 200:
            print(f"  Status: {status} (expected 200)")
        if 'xml' not in headers.get('content-type', '').lower():
            print(f"  Content-Type: {headers.get('content-type')} (expected xml)")
        if not has_urlset:
            print(f"  Missing <urlset> tag")
        if not has_hreflang:
            print(f"  Missing hreflang attributes")
        print(f"Body preview: {body[:400]}")
    results.append(("Test 9: sitemap.xml", passed))
    
    # Test 10: GET /robots.txt → HTTP 200 text/plain
    print_test_header(10, "GET /robots.txt → HTTP 200 text/plain")
    url = f"{BASE_URL}/robots.txt"
    status, body, headers = run_curl(url)
    print(f"URL: {url}")
    print(f"Status: {status}")
    print(f"Content-Type: {headers.get('content-type', 'N/A')}")
    print(f"Body:\n{body}")
    
    has_disallow_admin = 'Disallow: /admin' in body
    has_disallow_preview = 'Disallow: /blog/preview' in body
    has_sitemap = 'Sitemap:' in body
    
    passed = (
        status == 200 and
        'text/plain' in headers.get('content-type', '') and
        has_disallow_admin and
        has_disallow_preview and
        has_sitemap
    )
    
    if passed:
        print_result(True, "robots.txt returns 200 text/plain with required directives")
    else:
        print_result(False, "robots.txt validation failed")
        if status != 200:
            print(f"  Status: {status} (expected 200)")
        if 'text/plain' not in headers.get('content-type', ''):
            print(f"  Content-Type: {headers.get('content-type')} (expected text/plain)")
        if not has_disallow_admin:
            print(f"  Missing 'Disallow: /admin'")
        if not has_disallow_preview:
            print(f"  Missing 'Disallow: /blog/preview'")
        if not has_sitemap:
            print(f"  Missing 'Sitemap:' directive")
    results.append(("Test 10: robots.txt", passed))
    
    # Additional Test C: Preview flow
    print_test_header(11, "PREVIEW FLOW TEST")
    
    # C1: Login
    print("\nC1: POST /api/auth/login")
    login_data = {
        "email": "admin@annamodels.de",
        "password": "AnnaAdmin2026!"
    }
    status, body, headers = run_curl(f"{BASE_URL}/api/auth/login", method="POST", data=login_data)
    print(f"Status: {status}")
    
    jwt_token = None
    if status == 200:
        try:
            data = json.loads(body)
            jwt_token = data.get('token')
            print(f"✓ Login successful, JWT obtained")
        except:
            print(f"✗ Failed to parse login response")
    else:
        print(f"✗ Login failed: {status}")
        print(f"Body: {body[:400]}")
    
    preview_token = None
    if jwt_token:
        # C2: Get preview token
        print("\nC2: POST /api/admin/blog/preview-token/qa-draft-1")
        auth_headers = {"Authorization": f"Bearer {jwt_token}"}
        status, body, headers = run_curl(
            f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1",
            method="POST",
            headers=auth_headers
        )
        print(f"Status: {status}")
        
        if status == 200:
            try:
                data = json.loads(body)
                preview_token = data.get('token')  # API returns 'token' not 'preview_token'
                if preview_token:
                    print(f"✓ Preview token obtained")
                else:
                    print(f"✗ No token in response")
            except Exception as e:
                print(f"✗ Failed to parse preview token response: {e}")
        else:
            print(f"✗ Failed to get preview token: {status}")
            print(f"Body: {body[:400]}")
    
    if preview_token:
        # C3: Access draft with preview token
        print("\nC3: GET /blog/qa-draft-slug?preview={token}")
        url = f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"
        status, body, headers = run_curl(url)
        print(f"Status: {status}")
        
        has_draft_banner = 'draft' in body.lower() and 'preview' in body.lower()
        
        if status == 200 and has_draft_banner:
            print(f"✓ Draft accessible with preview token, banner present")
        else:
            print(f"✗ Draft preview failed")
            if status != 200:
                print(f"  Status: {status} (expected 200)")
            if not has_draft_banner:
                print(f"  Missing 'Draft Preview' banner")
            print(f"Body preview: {body[:400]}")
        
        # C4: Revoke preview token
        print("\nC4: POST /api/admin/blog/preview-token/qa-draft-1/revoke")
        status, body, headers = run_curl(
            f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1/revoke",
            method="POST",
            headers=auth_headers
        )
        print(f"Status: {status}")
        
        if status == 200:
            print(f"✓ Preview token revoked")
        else:
            print(f"✗ Failed to revoke token: {status}")
            print(f"Body: {body[:400]}")
        
        # C5: Try to access with revoked token
        print("\nC5: GET /blog/qa-draft-slug?preview={revoked_token}")
        url = f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"
        status, body, headers = run_curl(url)
        print(f"Status: {status}")
        
        if status == 401:
            print(f"✓ Revoked token returns 401")
            results.append(("Test 11: Preview flow", True))
        else:
            print(f"✗ Expected 401, got {status}")
            print(f"Body preview: {body[:400]}")
            results.append(("Test 11: Preview flow", False))
    else:
        print(f"\n✗ Preview flow test skipped (no preview token)")
        results.append(("Test 11: Preview flow", False))
    
    # Final Summary
    print(f"\n{Colors.YELLOW}{'='*80}{Colors.RESET}")
    print(f"{Colors.YELLOW}FINAL SUMMARY{Colors.RESET}")
    print(f"{Colors.YELLOW}{'='*80}{Colors.RESET}")
    
    passed_count = sum(1 for _, passed in results if passed)
    total_count = len(results)
    
    for test_name, passed in results:
        status_icon = f"{Colors.GREEN}✅" if passed else f"{Colors.RED}❌"
        print(f"{status_icon} {test_name}{Colors.RESET}")
    
    print(f"\n{Colors.YELLOW}Total: {passed_count}/{total_count} tests passed{Colors.RESET}")
    
    if passed_count == total_count:
        print(f"\n{Colors.GREEN}{'='*80}")
        print(f"ALL TESTS PASSED - EXTERNAL QA SUITE COMPLETE")
        print(f"{'='*80}{Colors.RESET}\n")
        return 0
    else:
        print(f"\n{Colors.RED}{'='*80}")
        print(f"SOME TESTS FAILED - REVIEW REQUIRED")
        print(f"{'='*80}{Colors.RESET}\n")
        return 1

if __name__ == "__main__":
    sys.exit(main())
