#!/bin/bash
# Extract text from brochures/*.pdf into <outdir>/<name>.txt using macOS PDFKit (no extra installs).
# Usage: scripts/extract_brochure_text.sh <outdir>
set -euo pipefail
OUT="${1:?usage: extract_brochure_text.sh <outdir>}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$OUT"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/pdf2txt.XXXXXX")"
cat > "$TMP/pdf2txt.swift" <<'EOF'
import Foundation
import PDFKit
let a = CommandLine.arguments
guard a.count >= 2, let d = PDFDocument(url: URL(fileURLWithPath: a[1])) else { exit(1) }
FileHandle.standardOutput.write((d.string ?? "").data(using: .utf8)!)
EOF
swiftc -O "$TMP/pdf2txt.swift" -o "$TMP/pdf2txt"
for f in "$HERE"/brochures/*.pdf; do
  "$TMP/pdf2txt" "$f" > "$OUT/$(basename "$f" .pdf).txt"
done
echo "extracted $(ls "$OUT"/*.txt | wc -l | tr -d ' ') brochures to $OUT"
