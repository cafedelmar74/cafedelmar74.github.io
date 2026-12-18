#!/usr/bin/env node
"use strict";

// Builds chatbot-knowledge.json: the ONLY data the website chatbot may answer from.
//
//   node scripts/build_chatbot_knowledge.js --brochure-text <dir>      (write)
//   node scripts/build_chatbot_knowledge.js --brochure-text <dir> --check
//
// Sources
//   data/lpa-course-data.json   courses + sessions (single source of truth for dates/locations;
//                               kept current by scripts/export_course_data.js)
//   course pages                meta description, overview, "Who should attend"
//   <dir>/<brochure>.txt        text extracted from brochures/*.pdf
//                               (scripts/extract_brochure_text.sh, macOS PDFKit)
//   inhouse.html                in-house training description
//
// Deliberately NOT included: fees, prices, VAT. Course fees live only in the course
// pages' "Sessions & Fees" table and are never read here. As a second line of defence
// the build FAILS if any currency amount or VAT wording reaches the output.
//
// Dates/locations come only from the session records. Brochure lines that list venues
// are dropped because brochures go stale; the chatbot is told to use session data only.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "chatbot-knowledge.json");

const BROCHURE_FILE_FOR = {
  // brochure file name (without .pdf) -> course_id, where it is not simply the id or "course-"+id
  "financial-fiscal-aspects-brazil": "financial-fiscal-aspects-oil-gas-projects-brazil",
  "indonesia-jv-fiscal": "commercial-economic-jv-oil-gas",
};

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1] || true;
}

function decode(s) {
  return s
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&ndash;/g, "-")
    .replace(/&mdash;/g, " - ").replace(/&middot;/g, "·").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}
function text(html) {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
function between(html, startRe, endRe) {
  const m = startRe.exec(html);
  if (!m) return "";
  const rest = html.slice(m.index + m[0].length);
  const e = endRe.exec(rest);
  return e ? rest.slice(0, e.index) : rest;
}

const MONEY_RE = /[£€$]\s?\d|\b(?:USD|GBP|EUR)\s?\d|\d\s?(?:USD|GBP|EUR)\b|\bVAT\b/i;
// Drop any sentence/line that carries a price, e.g. "From £3,300." in a meta description.
function dropMoney(s) {
  return s.split("\n").map((line) =>
    (line.match(/[^.!?]+[.!?]*\s*/g) || [line]).filter((sent) => !MONEY_RE.test(sent)).join("").trim()
  ).filter(Boolean).join("\n");
}

function pageFacts(file) {
  const p = path.join(ROOT, file.replace(/^\//, ""));
  if (!fs.existsSync(p)) return { summary: "", overview: "", audience: "" };
  const html = fs.readFileSync(p, "utf8");
  const summary = decode((/<meta name="description" content="([^"]*)"/i.exec(html) || [])[1] || "");
  const overview = text(between(html, /<article[^>]*id="overview"[^>]*>/i, /<\/article>/i)
    .replace(/<span class="sec-label">[\s\S]*?<\/span>/i, "").replace(/<h2[\s\S]*?<\/h2>/i, ""));
  const audHtml = between(html, /<article[^>]*id="audience"[^>]*>/i, /<\/article>/i);
  const intro = text((/<p class="body-text">([\s\S]*?)<\/p>/i.exec(audHtml) || [])[1] || "");
  const items = [...audHtml.matchAll(/<div class="aud-title">([\s\S]*?)<\/div><div class="aud-desc">([\s\S]*?)<\/div>/gi)]
    .map((m) => `${text(m[1])}: ${text(m[2])}`);
  return { summary: dropMoney(summary), overview: dropMoney(overview), audience: dropMoney([intro, ...items].filter(Boolean).join("\n")) };
}

function cleanBrochure(raw) {
  const lines = raw.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const out = [];
  for (const l of lines) {
    if (!l) continue;
    if (/^(contact us|www\.londonpetroacademy|info@|\+44 |3rd floor|registered in england|company vat)/i.test(l)) continue;
    if (/vat/i.test(l)) continue;
    if (/^([A-Z] ){3,}[A-Z]?\b/.test(l)) continue; // spaced-out venue headings, e.g. "L O N D O N"
    out.push(l);
  }
  return out.join("\n");
}

function main() {
  const brochureDir = arg("--brochure-text");
  if (!brochureDir || brochureDir === true) {
    console.error("usage: build_chatbot_knowledge.js --brochure-text <dir> [--check]");
    process.exit(2);
  }
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "lpa-course-data.json"), "utf8"));
  const brochures = {};
  for (const f of fs.readdirSync(brochureDir).filter((f) => f.endsWith(".txt"))) {
    const base = f.replace(/\.txt$/, "");
    const id = BROCHURE_FILE_FOR[base] || base.replace(/^course-/, "");
    brochures[id] = cleanBrochure(fs.readFileSync(path.join(brochureDir, f), "utf8"));
  }

  const warnings = [];
  const courses = [];
  for (const c of data.courses.filter((c) => c.status === "active")) {
    const facts = pageFacts(c.page_path);
    const sessions = data.sessions
      .filter((s) => s.course_id === c.course_id && s.session_status === "scheduled")
      .sort((a, b) => a.course_start_date.localeCompare(b.course_start_date))
      .map((s) => ({
        start: s.course_start_date, end: s.course_end_date, city: s.course_location,
        country: s.course_country, format: s.delivery_format === "virtual" ? "virtual" : "classroom",
        tz: s.virtual_timezone || undefined,
      }));
    const days = sessions[0]
      ? Math.round((Date.parse(sessions[0].end) - Date.parse(sessions[0].start)) / 864e5) + 1 : null;
    if (!brochures[c.course_id]) warnings.push(`no brochure for ${c.course_id} (page text only)`);
    if (!facts.overview) warnings.push(`no overview text found for ${c.course_id}`);
    courses.push({
      id: c.course_id, name: c.course_name, category: c.course_category, stream: c.calendar_category,
      url: "https://www.londonpetroacademy.co.uk" + c.page_path, days,
      summary: facts.summary, overview: facts.overview, audience: facts.audience,
      brochure: brochures[c.course_id] || "", sessions,
    });
  }
  const used = new Set(courses.map((c) => c.id));
  for (const id of Object.keys(brochures)) if (!used.has(id)) warnings.push(`brochure for unknown course: ${id}`);

  const ih = fs.existsSync(path.join(ROOT, "inhouse.html")) ? pageFacts("/inhouse.html") : { summary: "" };
  const knowledge = {
    schema_version: "1.0",
    generated_at: new Date().toISOString(),
    inhouse: {
      url: "https://www.londonpetroacademy.co.uk/inhouse.html",
      summary: ih.summary || "Tailored in-house training delivered for your team, on-site or online.",
    },
    courses,
  };
  const json = JSON.stringify(knowledge);

  // Second line of defence: no money may reach the chatbot.
  const money = MONEY_RE.exec(json);
  if (money) {
    const ctx = json.slice(Math.max(0, money.index - 60), money.index + 60);
    console.error("FAIL: currency/VAT wording found in knowledge output: ..." + ctx + "...");
    process.exit(1);
  }

  warnings.forEach((w) => console.warn("WARN " + w));
  if (arg("--check")) {
    const cur = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : null;
    const same = cur && JSON.stringify({ ...cur, generated_at: 0 }) === JSON.stringify({ ...knowledge, generated_at: 0 });
    console.log(same ? "OK: chatbot-knowledge.json is up to date" : "STALE: re-run without --check");
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, json + "\n");
  console.log(`wrote chatbot-knowledge.json: ${courses.length} courses, ` +
    `${courses.reduce((n, c) => n + c.sessions.length, 0)} sessions, ${(json.length / 1024).toFixed(0)} KB`);
}
main();
