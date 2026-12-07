#!/usr/bin/env python3
"""Keep each course page's Course JSON-LD in step with course-data.js.

Rewrites only the "hasCourseInstance" list inside the single-line
{"@type":"Course"} JSON-LD block of every active course page, using the
upcoming scheduled sessions in data/lpa-course-data.json (the export of
course-data.js). Sessions that have already started are left out, matching
the course-page booking UI, which hides past sessions.

Run after editing course-data.js and running scripts/export_course_data.js,
and about once a month so past sessions drop out of the markup:

    python3 scripts/sync_course_jsonld.py           # rewrite pages
    python3 scripts/sync_course_jsonld.py --check   # exit 1 if any page is stale
    python3 scripts/sync_course_jsonld.py --today 2027-01-15   # pin the date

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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--today", default=datetime.date.today().isoformat())
    args = ap.parse_args()

    data = json.load(open(DATA, encoding="utf-8"))
    stale = []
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
        new_block = json.dumps(ld, ensure_ascii=False, separators=(",", ":"))
        if new_block != m.group(2):
            stale.append(course["page_path"])
            if not args.check:
                src = src[:m.start(2)] + new_block + src[m.end(2):]
                open(path, "w", encoding="utf-8").write(src)

    verb = "stale" if args.check else "updated"
    print("%d course page(s) %s%s" % (len(stale), verb, (": " + ", ".join(stale)) if stale else ""))
    if args.check and stale:
        sys.exit(1)


if __name__ == "__main__":
    main()
