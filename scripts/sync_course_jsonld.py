#!/usr/bin/env python3
"""Keep each course page's Course JSON-LD in step with course-data.js.

Rewrites only the "hasCourseInstance" list inside the single-line
{"@type":"Course"} JSON-LD block of every active course page, using the
upcoming scheduled sessions in data/lpa-course-data.json (the export of
course-data.js). Sessions that have already started are left out, matching
the course-page booking UI, which hides past sessions.

It runs automatically: .github/workflows/sync-course-jsonld.yml runs it on
every push to main that touches course data or course pages, and daily, then
commits any change. To run it by hand:

    python3 scripts/sync_course_jsonld.py           # rewrite pages + sitemap lastmod
    python3 scripts/sync_course_jsonld.py --check   # exit 1 if anything is wrong
    python3 scripts/sync_course_jsonld.py --today 2027-01-15   # pin the date

--check fails when, on any active course page:
  - hasCourseInstance differs from the upcoming sessions in course-data.js
    (a session missing, added, moved or stale);
  - an instance starts before today;
  - an Offer price (with its currency symbol) is not shown on the page itself,
    as text or in a data-lpa-fee attribute.

A course with no upcoming sessions is reported as a warning only (the page
then shows "Contact us for upcoming dates"). When a page is rewritten, its
<lastmod> in sitemap.xml is set to today.
Standard library only. Nothing outside the Course JSON-LD block is touched.
"""
import argparse
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "lpa-course-data.json")
SITEMAP = os.path.join(ROOT, "sitemap.xml")
SITE = "https://www.londonpetroacademy.co.uk"
CURRENCY_SYMBOL = {"GBP": "\u00a3", "USD": "$", "EUR": "\u20ac"}

COUNTRY_ISO = {
    "Argentina": "AR", "Canada": "CA", "Chile": "CL", "Egypt": "EG", "India": "IN",
    "Indonesia": "ID", "Kenya": "KE", "Malaysia": "MY", "Namibia": "NA",
    "Netherlands": "NL", "Nigeria": "NG", "Norway": "NO", "Philippines": "PH",
    "Qatar": "QA", "Saudi Arabia": "SA", "Singapore": "SG", "South Africa": "ZA",
    "South Korea": "KR", "Spain": "ES", "Thailand": "TH", "Turkey": "TR",
    "United Arab Emirates": "AE", "United Kingdom": "GB", "United States": "US",
    "Brazil": "BR",
}

BLOCK = re.compile(r'(<script type="application/ld\+json">\s*)(\{"@context":"https://schema.org","@type":"Course",.*?\})(\s*</script>)', re.S)


def instance(session):
    virtual = session["delivery_format"] == "virtual"
    inst = {
        "@type": "CourseInstance",
        "courseMode": "online" if virtual else "onsite",
        "startDate": session["course_start_date"],
        "endDate": session["course_end_date"],
    }
    if not virtual:
        country = session.get("course_country")
        if country not in COUNTRY_ISO:
            raise SystemExit("No ISO code for country %r (session %s): add it to COUNTRY_ISO" % (country, session["course_session_id"]))
        inst["location"] = {
            "@type": "Place",
            "name": "Five-Star Hotel Venue",
            "address": {"@type": "PostalAddress", "addressLocality": session["course_location"], "addressCountry": COUNTRY_ISO[country]},
        }
    if session.get("session_duration_days"):
        inst["courseWorkload"] = "P%dD" % int(session["session_duration_days"])
    return inst


def visible_prices(src):
    """(symbol, digits) pairs shown to visitors: page text and data-lpa-fee."""
    text = re.sub(r"(?is)<(script|style)\b.*?</\1>", " ", src)
    fees = re.findall(r'data-lpa-fee="([^"]*)"', src)
    text = re.sub(r"<[^>]+>", " ", text) + " " + " ".join(fees)
    text = text.replace("&pound;", "\u00a3").replace("&#163;", "\u00a3").replace("&euro;", "\u20ac")
    return {(m.group(1), m.group(2).replace(",", "")) for m in re.finditer(r"([\u00a3$\u20ac])\s?(\d{1,3}(?:,\d{3})+|\d+)", text)}


def problems(ld, src, today):
    out = []
    for inst in ld.get("hasCourseInstance") or []:
        if inst.get("startDate") and inst["startDate"] < today:
            out.append("instance starts in the past: %s" % inst["startDate"])
    shown = visible_prices(src)
    for offer in ld.get("offers") or []:
        sym = CURRENCY_SYMBOL.get(offer.get("priceCurrency"))
        price = str(offer.get("price", "")).split(".")[0]
        if not sym or (sym, price) not in shown:
            out.append("offer %r %s %s is not shown on the page" % (offer.get("name"), offer.get("priceCurrency"), offer.get("price")))
    return out


def touch_sitemap(page_paths, today):
    xml = open(SITEMAP, encoding="utf-8").read()
    for path in page_paths:
        # A short-URL page is listed in the sitemap without ".html".
        loc = re.escape(SITE + path[:-len(".html")]) + r"(?:\.html)?"
        xml, n = re.subn(r"(<loc>%s</loc>\s*<lastmod>)[^<]*(</lastmod>)" % loc, r"\g<1>%s\g<2>" % today, xml)
        if n != 1:
            raise SystemExit("sitemap.xml: expected one <lastmod> for %s, found %d" % (path, n))
    open(SITEMAP, "w", encoding="utf-8").write(xml)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--today", default=datetime.date.today().isoformat())
    args = ap.parse_args()

    data = json.load(open(DATA, encoding="utf-8"))
    stale = []
    errors = []
    warnings = []
    for course in data["courses"]:
        if course.get("status") != "active":
            continue
        path = os.path.join(ROOT, course["page_path"].lstrip("/"))
        src = open(path, encoding="utf-8").read()
        matches = list(BLOCK.finditer(src))
        if len(matches) != 1:
            raise SystemExit("%s: expected exactly one Course JSON-LD block, found %d" % (path, len(matches)))
        m = matches[0]
        ld = json.loads(m.group(2))
        sessions = sorted(
            (s for s in data["sessions"]
             if s["course_id"] == course["course_id"]
             and s.get("session_status") == "scheduled"
             and s["course_start_date"] >= args.today),
            key=lambda s: (s["course_start_date"], s["course_session_id"]))
        instances = [instance(s) for s in sessions]
        if instances:
            ld["hasCourseInstance"] = instances
            modes = list(ld.get("courseMode") or [])
            for i in instances:
                if i["courseMode"] not in modes:
                    modes.append(i["courseMode"])
            ld["courseMode"] = modes
        else:
            ld.pop("hasCourseInstance", None)
            warnings.append("%s: no upcoming sessions in course-data.js (page shows 'Contact us for upcoming dates')" % course["page_path"])
        new_block = json.dumps(ld, ensure_ascii=False, separators=(",", ":"))
        if new_block != m.group(2):
            stale.append(course["page_path"])
            if not args.check:
                src = src[:m.start(2)] + new_block + src[m.end(2):]
                open(path, "w", encoding="utf-8").write(src)
        errors += ["%s: %s" % (course["page_path"], p) for p in problems(ld, src, args.today)]

    if stale and not args.check:
        touch_sitemap(stale, args.today)
    verb = "stale" if args.check else "updated"
    print("%d course page(s) %s%s" % (len(stale), verb, (": " + ", ".join(stale)) if stale else ""))
    gha = os.environ.get("GITHUB_ACTIONS") == "true"
    for w in warnings:
        print(("::warning::" if gha else "WARNING ") + w)
    for e in errors:
        print(("::error::" if gha else "ERROR ") + e)
    # Writing mode never fails on content problems, so the fix it made can be
    # committed; --check is the gate.
    if args.check and (errors or stale):
        sys.exit(1)


if __name__ == "__main__":
    main()
