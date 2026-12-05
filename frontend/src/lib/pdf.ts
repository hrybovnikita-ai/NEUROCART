/** Minimal PDF 1.4 writer (no paid dependencies). */

function escapePdfText(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

export function buildSimplePdf(options: {
  title: string;
  lines: string[];
  subtitle?: string;
}): Uint8Array {
  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 48;
  const maxChars = 90;
  const contentLines: string[] = [];
  contentLines.push(options.title.slice(0, 80));
  if (options.subtitle) contentLines.push(options.subtitle.slice(0, 100));
  contentLines.push(`Generated ${new Date().toISOString()}`);
  contentLines.push("");
  for (const line of options.lines) {
    const text = line.replace(/\s+/g, " ").trim();
    if (!text) {
      contentLines.push("");
      continue;
    }
    for (let i = 0; i < text.length; i += maxChars) {
      contentLines.push(text.slice(i, i + maxChars));
    }
  }

  const textOps: string[] = ["BT", "/F1 11 Tf", `${margin} ${pageHeight - margin} Td`, "14 TL"];
  for (const [index, line] of contentLines.entries()) {
    if (index === 0) {
      textOps.push(`/F1 16 Tf (${escapePdfText(line)}) Tj`, "/F1 11 Tf", "T*");
    } else {
      textOps.push(`(${escapePdfText(line)}) Tj`, "T*");
    }
    if (index > 48) break;
  }
  textOps.push("ET");
  const stream = textOps.join("\n");

  const objects: string[] = [];
  objects.push("1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj");
  objects.push("2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj");
  objects.push(
    `3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj`,
  );
  objects.push(`4 0 obj<< /Length ${Buffer.byteLength(stream, "utf8")} >>stream\n${stream}\nendstream endobj`);
  objects.push("5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj");

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${object}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf, "utf8"));
}
