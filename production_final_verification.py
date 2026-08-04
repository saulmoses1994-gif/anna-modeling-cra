#!/usr/bin/env python3
"""
FINAL Production Verification Test Suite for Anna Modeling Next.js App
Base URL: https://anna-full-stack.emergent.host

Tests the EXACT 18 items specified in the review request.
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

def main():
    print(f"\n{'='*80}")
    print(f"{Colors.BLUE}FINAL PRODUCTION VERIFICATION TEST SUITE{Colors.RESET}")
    print(f"Base URL: {BASE_URL}")
    print(f"Testing the EXACT 18 items from the review request")
    print(f"{'='*80}")
    
    results = {}
    failed_details = []
    
    # Test 1: GET /blog
    print(f"\n{Colors.BLUE}Test 1: GET /blog{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'text/html' in ct:
        # Check body
        cmd = ["curl", "-s", f"{BASE_URL}/blog"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        has_h1 = '<h1>' in body or '<h1 ' in body
        has_article = '<article' in body
        
        if has_h1 and has_article:
            print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 1"] = True
        else:
            print(f"  {Colors.RED}❌ FAIL - Missing H1 or article cards{Colors.RESET}")
            results["Test 1"] = False
            failed_details.append(("Test 1", f"curl -sI {BASE_URL}/blog", f"Missing H1 or article cards"))
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 1"] = False
        failed_details.append(("Test 1", f"curl -sI {BASE_URL}/blog", result.stdout[:500]))
    
    # Test 2: GET /en/blog
    print(f"\n{Colors.BLUE}Test 2: GET /en/blog{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/en/blog"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'text/html' in ct:
        cmd = ["curl", "-s", f"{BASE_URL}/en/blog"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        has_h1 = '<h1>' in body or '<h1 ' in body
        has_article = '<article' in body
        
        if has_h1 and has_article:
            print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 2"] = True
        else:
            print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
            results["Test 2"] = False
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 2"] = False
    
    # Test 3: GET /blog/ein-tag-im-leben (as specified in review request)
    print(f"\n{Colors.BLUE}Test 3: GET /blog/ein-tag-im-leben (Full SEO audit){Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/ein-tag-im-leben"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'text/html' in ct:
        cmd = ["curl", "-s", f"{BASE_URL}/blog/ein-tag-im-leben"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        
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
        missing_tags = []
        for tag, min_count in required_tags.items():
            count = body.count(tag)
            if count >= min_count:
                print(f"    {Colors.GREEN}✓{Colors.RESET} {tag}: {count}")
            else:
                print(f"    {Colors.RED}✗{Colors.RESET} {tag}: {count} (expected: {min_count})")
                all_pass = False
                missing_tags.append(tag)
        
        if all_pass:
            print(f"\n  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 3"] = True
        else:
            print(f"\n  {Colors.RED}❌ FAIL - Missing tags: {', '.join(missing_tags)}{Colors.RESET}")
            print(f"  {Colors.YELLOW}NOTE: Production data shows cover_image=null for this article{Colors.RESET}")
            results["Test 3"] = False
            failed_details.append(("Test 3", f"curl -s {BASE_URL}/blog/ein-tag-im-leben", f"Missing: {', '.join(missing_tags)}. Production data has cover_image=null"))
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 3"] = False
    
    # Test 4: GET /en/blog/a-day-in-the-life
    print(f"\n{Colors.BLUE}Test 4: GET /en/blog/a-day-in-the-life (Full SEO audit){Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/en/blog/a-day-in-the-life"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'text/html' in ct:
        cmd = ["curl", "-s", f"{BASE_URL}/en/blog/a-day-in-the-life"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        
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
        missing_tags = []
        for tag, min_count in required_tags.items():
            count = body.count(tag)
            if count >= min_count:
                print(f"    {Colors.GREEN}✓{Colors.RESET} {tag}: {count}")
            else:
                print(f"    {Colors.RED}✗{Colors.RESET} {tag}: {count} (expected: {min_count})")
                all_pass = False
                missing_tags.append(tag)
        
        if all_pass:
            print(f"\n  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 4"] = True
        else:
            print(f"\n  {Colors.RED}❌ FAIL - Missing tags: {', '.join(missing_tags)}{Colors.RESET}")
            print(f"  {Colors.YELLOW}NOTE: Production data shows cover_image=null for this article{Colors.RESET}")
            results["Test 4"] = False
            failed_details.append(("Test 4", f"curl -s {BASE_URL}/en/blog/a-day-in-the-life", f"Missing: {', '.join(missing_tags)}. Production data has cover_image=null"))
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 4"] = False
    
    # Test 5: GET /blog/ein-tag-neu (redirect)
    print(f"\n{Colors.BLUE}Test 5: GET /blog/ein-tag-neu (301 redirect){Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/ein-tag-neu"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    location_match = re.search(r'[Ll]ocation: (.+)', result.stdout)
    location = location_match.group(1).strip() if location_match else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Location: {location}")
    
    expected_location = f"{BASE_URL}/blog/ein-tag-im-leben"
    if status == 301 and location == expected_location:
        # Verify single hop
        cmd = ["curl", "-sI", location]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
        status2 = int(status_match.group(1)) if status_match else 0
        
        if status2 == 200:
            print(f"  {Colors.GREEN}✅ PASS - Single hop 301 to absolute URL{Colors.RESET}")
            results["Test 5"] = True
        else:
            print(f"  {Colors.RED}❌ FAIL - Target returned {status2}{Colors.RESET}")
            results["Test 5"] = False
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 5"] = False
        failed_details.append(("Test 5", f"curl -sI {BASE_URL}/blog/ein-tag-neu", result.stdout[:500]))
    
    # Test 6: GET /blog/does-not-exist
    print(f"\n{Colors.BLUE}Test 6: GET /blog/does-not-exist{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/does-not-exist"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 404 and 'text/html' in ct:
        print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
        results["Test 6"] = True
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 6"] = False
    
    # Test 7: GET /blog/qa-draft-slug
    print(f"\n{Colors.BLUE}Test 7: GET /blog/qa-draft-slug{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/qa-draft-slug"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 404 and 'text/html' in ct:
        print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
        results["Test 7"] = True
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 7"] = False
    
    # Test 8: GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE
    print(f"\n{Colors.BLUE}Test 8: GET /blog/qa-draft-slug?preview=INVALID.TOKEN.HERE{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/qa-draft-slug?preview=INVALID.TOKEN.HERE"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 401 and 'text/html' in ct:
        print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
        results["Test 8"] = True
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 8"] = False
    
    # Test 9: GET /sitemap.xml
    print(f"\n{Colors.BLUE}Test 9: GET /sitemap.xml{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/sitemap.xml"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'xml' in ct:
        cmd = ["curl", "-s", f"{BASE_URL}/sitemap.xml"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        has_urlset = '<urlset' in body
        has_hreflang = 'hreflang=' in body
        
        if has_urlset and has_hreflang:
            print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 9"] = True
        else:
            print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
            results["Test 9"] = False
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 9"] = False
    
    # Test 10: GET /robots.txt
    print(f"\n{Colors.BLUE}Test 10: GET /robots.txt{Colors.RESET}")
    cmd = ["curl", "-sI", f"{BASE_URL}/robots.txt"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    content_type = re.search(r'[Cc]ontent-[Tt]ype: (.+)', result.stdout)
    ct = content_type.group(1).strip() if content_type else ''
    
    print(f"  HTTP Status: {status}")
    print(f"  Content-Type: {ct}")
    
    if status == 200 and 'text/plain' in ct:
        cmd = ["curl", "-s", f"{BASE_URL}/robots.txt"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        has_disallow_admin = 'Disallow: /admin' in body
        has_disallow_preview = 'Disallow: /blog/preview' in body
        has_sitemap = 'Sitemap:' in body
        
        print(f"    Disallow: /admin - {'✓' if has_disallow_admin else '✗'}")
        print(f"    Disallow: /blog/preview - {'✓' if has_disallow_preview else '✗'}")
        print(f"    Sitemap: - {'✓' if has_sitemap else '✗'}")
        
        if has_disallow_admin and has_disallow_preview and has_sitemap:
            print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
            results["Test 10"] = True
        else:
            print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
            results["Test 10"] = False
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Test 10"] = False
    
    # Tests 11-13: URL shape checks
    print(f"\n{Colors.BLUE}Tests 11-13: URL Shape Checks{Colors.RESET}")
    routes = ["/Landing", "/AdminDashboard", "/BlogList", "/BlogArticle", "/AdminLogin", "/AdminArticleEditor", "/AdminArticleList"]
    all_404 = True
    for route in routes:
        cmd = ["curl", "-sI", f"{BASE_URL}{route}"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
        status = int(status_match.group(1)) if status_match else 0
        
        if status == 404:
            print(f"  {Colors.GREEN}✓{Colors.RESET} {route} → 404")
        else:
            print(f"  {Colors.RED}✗{Colors.RESET} {route} → {status}")
            all_404 = False
    
    if all_404:
        print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
        results["Tests 11-13"] = True
    else:
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Tests 11-13"] = False
    
    # Tests 14-18: Preview flow
    print(f"\n{Colors.BLUE}Tests 14-18: Preview Flow{Colors.RESET}")
    
    # Step 14: Login
    print(f"\n  Step 14: POST /api/auth/login")
    cmd = ["curl", "-s", "-X", "POST", "-H", "Content-Type: application/json",
           "-d", json.dumps({"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}),
           f"{BASE_URL}/api/auth/login"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    try:
        login_data = json.loads(result.stdout)
        jwt_token = login_data.get("token")
        if jwt_token:
            print(f"    {Colors.GREEN}✓{Colors.RESET} JWT obtained")
        else:
            print(f"    {Colors.RED}✗{Colors.RESET} No JWT")
            results["Tests 14-18"] = False
            print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
            
            # Summary
            print(f"\n{'='*80}")
            print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
            print(f"{'='*80}")
            passed = sum(1 for v in results.values() if v)
            total = len(results)
            print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}\n")
            return 1
    except Exception as e:
        print(f"    {Colors.RED}✗{Colors.RESET} Login failed: {e}")
        results["Tests 14-18"] = False
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        
        # Summary
        print(f"\n{'='*80}")
        print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
        print(f"{'='*80}")
        passed = sum(1 for v in results.values() if v)
        total = len(results)
        print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}\n")
        return 1
    
    # Step 15: Generate preview token
    print(f"\n  Step 15: POST /api/admin/blog/preview-token/qa-draft-1")
    cmd = ["curl", "-s", "-X", "POST", "-H", f"Authorization: Bearer {jwt_token}",
           f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    
    try:
        token_data = json.loads(result.stdout)
        preview_token = token_data.get("token")
        if preview_token:
            print(f"    {Colors.GREEN}✓{Colors.RESET} Preview token obtained")
        else:
            print(f"    {Colors.RED}✗{Colors.RESET} No preview token")
            results["Tests 14-18"] = False
            print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
            
            # Summary
            print(f"\n{'='*80}")
            print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
            print(f"{'='*80}")
            passed = sum(1 for v in results.values() if v)
            total = len(results)
            print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}\n")
            return 1
    except Exception as e:
        print(f"    {Colors.RED}✗{Colors.RESET} Preview token failed: {e}")
        results["Tests 14-18"] = False
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        
        # Summary
        print(f"\n{'='*80}")
        print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
        print(f"{'='*80}")
        passed = sum(1 for v in results.values() if v)
        total = len(results)
        print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}\n")
        return 1
    
    # Step 16: Access draft with token
    print(f"\n  Step 16: GET /blog/qa-draft-slug?preview={{token}}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    
    if status == 200:
        # Check for preview banner
        cmd = ["curl", "-s", f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        body = result.stdout
        has_banner = 'Draft Preview' in body or 'noindex' in body
        print(f"    {Colors.GREEN}✓{Colors.RESET} Draft accessible (status 200, banner: {has_banner})")
    else:
        print(f"    {Colors.RED}✗{Colors.RESET} Draft not accessible (status {status})")
        results["Tests 14-18"] = False
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        
        # Summary
        print(f"\n{'='*80}")
        print(f"{Colors.BLUE}SUMMARY{Colors.RESET}")
        print(f"{'='*80}")
        passed = sum(1 for v in results.values() if v)
        total = len(results)
        print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}\n")
        return 1
    
    # Step 17: Revoke token
    print(f"\n  Step 17: POST /api/admin/blog/preview-token/qa-draft-1/revoke")
    cmd = ["curl", "-s", "-X", "POST", "-H", f"Authorization: Bearer {jwt_token}",
           f"{BASE_URL}/api/admin/blog/preview-token/qa-draft-1/revoke"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    print(f"    {Colors.GREEN}✓{Colors.RESET} Token revoked")
    
    # Step 18: Try revoked token
    print(f"\n  Step 18: GET /blog/qa-draft-slug?preview={{revoked_token}}")
    cmd = ["curl", "-sI", f"{BASE_URL}/blog/qa-draft-slug?preview={preview_token}"]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    status_match = re.search(r'HTTP/[\d.]+ (\d+)', result.stdout)
    status = int(status_match.group(1)) if status_match else 0
    
    if status == 401:
        print(f"    {Colors.GREEN}✓{Colors.RESET} Revoked token rejected (401)")
        print(f"  {Colors.GREEN}✅ PASS{Colors.RESET}")
        results["Tests 14-18"] = True
    else:
        print(f"    {Colors.RED}✗{Colors.RESET} Expected 401, got {status}")
        print(f"  {Colors.RED}❌ FAIL{Colors.RESET}")
        results["Tests 14-18"] = False
    
    # Summary
    print(f"\n{'='*80}")
    print(f"{Colors.BLUE}PASS/FAIL SUMMARY{Colors.RESET}")
    print(f"{'='*80}")
    
    for test_name, passed in results.items():
        status_str = f"{Colors.GREEN}✅ PASS{Colors.RESET}" if passed else f"{Colors.RED}❌ FAIL{Colors.RESET}"
        print(f"{status_str} - {test_name}")
    
    passed = sum(1 for v in results.values() if v)
    total = len(results)
    
    print(f"\n{Colors.BLUE}Total: {passed}/{total} tests passed{Colors.RESET}")
    
    # Failed details
    if failed_details:
        print(f"\n{'='*80}")
        print(f"{Colors.RED}FAILED TEST DETAILS{Colors.RESET}")
        print(f"{'='*80}")
        for test_name, curl_cmd, details in failed_details:
            print(f"\n{Colors.YELLOW}{test_name}:{Colors.RESET}")
            print(f"  Command: {curl_cmd}")
            print(f"  Details: {details[:500]}")
    
    if passed == total:
        print(f"\n{Colors.GREEN}🎉 ALL TESTS PASSED{Colors.RESET}\n")
        return 0
    else:
        print(f"\n{Colors.RED}⚠️  SOME TESTS FAILED{Colors.RESET}\n")
        return 1

if __name__ == "__main__":
    sys.exit(main())
