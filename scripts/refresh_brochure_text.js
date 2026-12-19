#!/usr/bin/env node
"use strict";

// Keeps data/brochure-text/<name>.txt in step with brochures/<name>.pdf.
//
//   node scripts/refresh_brochure_text.js               extract text for new or changed PDFs (needs `pdftotext`)
//   node scripts/refresh_brochure_text.js --record-only record the hash of each PDF against the text already there
//
// Each <name>.txt has a <name>.sha256 next to it holding the hash of the PDF it came from. A PDF whose hash
// no longer matches (or that has no text yet) is extracted again; text for a PDF that was deleted is removed.
// Unchanged brochures are never re-extracted, so the knowledge file only changes where a brochure changed.
// The chatbot knowledge builder (build_chatbot_knowledge.js) reads this folder.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const PDF_DIR = path.join(ROOT, "brochures");
const TXT_DIR = path.join(ROOT, "data", "brochure-text");
const recordOnly = process.argv.includes("--record-only");

fs.mkdirSync(TXT_DIR, { recursive: true });
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

const pdfs = fs.readdirSync(PDF_DIR).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
const changed = [];
for (const f of pdfs) {
  const name = f.replace(/\.pdf$/i, "");
  const pdf = path.join(PDF_DIR, f);
  const txt = path.join(TXT_DIR, name + ".txt");
  const sha = path.join(TXT_DIR, name + ".sha256");
  const h = hash(pdf);
  const have = fs.existsSync(sha) ? fs.readFileSync(sha, "utf8").trim() : "";
  if (recordOnly) {
    if (!fs.existsSync(txt)) { console.warn("no text yet for " + f + " (extracted on the next normal run)"); continue; }
    fs.writeFileSync(sha, h + "\n");
    continue;
  }
  if (have === h && fs.existsSync(txt)) continue;
  const r = spawnSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) {
    console.error(`FAIL: could not extract ${f}: ${r.error ? r.error.message : r.stderr}`);
    process.exit(1);
  }
  if (r.stdout.trim().length < 200) {
    console.error(`FAIL: ${f} gave almost no text (scanned images?). Not updating the chatbot knowledge from it.`);
    process.exit(1);
  }
  fs.writeFileSync(txt, r.stdout);
  fs.writeFileSync(sha, h + "\n");
  changed.push(f);
}

// Remove text for brochures that no longer exist.
const names = new Set(pdfs.map((f) => f.replace(/\.pdf$/i, "")));
for (const f of fs.readdirSync(TXT_DIR)) {
  const m = /^(.*)\.(txt|sha256)$/.exec(f);
  if (m && !names.has(m[1])) { fs.unlinkSync(path.join(TXT_DIR, f)); changed.push("(removed) " + f); }
}
console.log(recordOnly ? `recorded ${pdfs.length} brochure hashes` : changed.length ? "refreshed: " + changed.join(", ") : "brochure text already up to date");
