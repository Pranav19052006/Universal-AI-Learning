import type { DocumentExportOptions, MindMapNode } from '@universal-ai-learning/shared';
import { formatStudentPlainText, latexToUnicode } from '@universal-ai-learning/shared';
import PDFDocument from 'pdfkit';
import type { BuiltDocumentBundle } from './documentBuilderService';

const PDF_WINANSI_REPLACEMENTS: Array<[RegExp, string]> = [
  [/[→⟶]/g, '->'],
  [/←/g, '<-'],
  [/↔/g, '<->'],
  [/⇌/g, '<=>'],
  [/⇒/g, '=>'],
  [/⇐/g, '<='],
  [/⇔/g, '<=>'],
  [/≤/g, '<='],
  [/≥/g, '>='],
  [/≠/g, '!='],
  [/[≈≃≅]/g, '~'],
  [/≡/g, '==='],
  [/∝/g, 'proportional to'],
  [/∞/g, 'infinity'],
  [/√/g, 'sqrt'],
  [/∑/g, 'Sum'],
  [/∏/g, 'Product'],
  [/∫/g, 'Integral'],
  [/∂/g, 'd'],
  [/∇/g, 'del'],
  [/α/g, 'alpha'],
  [/β/g, 'beta'],
  [/γ/g, 'gamma'],
  [/δ/g, 'delta'],
  [/ε/g, 'epsilon'],
  [/ζ/g, 'zeta'],
  [/η/g, 'eta'],
  [/θ/g, 'theta'],
  [/λ/g, 'lambda'],
  [/ν/g, 'nu'],
  [/ξ/g, 'xi'],
  [/π/g, 'pi'],
  [/ρ/g, 'rho'],
  [/σ/g, 'sigma'],
  [/τ/g, 'tau'],
  [/φ/g, 'phi'],
  [/χ/g, 'chi'],
  [/ψ/g, 'psi'],
  [/ω/g, 'omega'],
  [/Δ/g, 'Delta'],
  [/Σ/g, 'Sigma'],
  [/Ω/g, 'Omega'],
  [/₀/g, '0'],
  [/₁/g, '1'],
  [/₂/g, '2'],
  [/₃/g, '3'],
  [/₄/g, '4'],
  [/₅/g, '5'],
  [/₆/g, '6'],
  [/₇/g, '7'],
  [/₈/g, '8'],
  [/₉/g, '9'],
  [/₊/g, '+'],
  [/₋/g, '-'],
  [/₀/g, '0'],
  [/⁰/g, '^0'],
  [/⁴/g, '^4'],
  [/⁵/g, '^5'],
  [/⁶/g, '^6'],
  [/⁷/g, '^7'],
  [/⁸/g, '^8'],
  [/⁹/g, '^9'],
  [/⁺/g, '+'],
  [/⁻/g, '-'],
  [/ⁿ/g, '^n'],
  [/∈/g, ' in '],
  [/∉/g, ' not in '],
  [/⊂/g, ' subset '],
  [/∪/g, ' U '],
  [/∩/g, ' intersect '],
  [/∅/g, '{}'],
  [/∀/g, 'for all '],
  [/∃/g, 'exists '],
  [/∴/g, 'therefore '],
  [/∵/g, 'because '],
  [/′/g, "'"],
  [/−/g, '-'],
];

function toPdfSafeText(input: string): string {
  let out = formatStudentPlainText(input);
  for (const [pattern, replacement] of PDF_WINANSI_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function drawMindMapBranchVector(
  doc: PDFKit.PDFDocument,
  node: MindMapNode,
  x: number,
  yRef: { y: number },
  depth: number,
  maxWidth: number,
): void {
  if (yRef.y > doc.page.height - 80) {
    doc.addPage();
    yRef.y = 56;
  }

  const indent = depth * 18;
  const boxX = x + indent;
  const boxW = Math.max(180, maxWidth - indent);
  const labelText = toPdfSafeText(node.label);
  const detailText = toPdfSafeText(
    [
      node.summary ?? '',
      node.formula ? `Formula: ${latexToUnicode(node.formula)}` : '',
      node.example ? `Example: ${node.example}` : '',
    ]
      .filter(Boolean)
      .join(' — '),
  );

  if (depth > 0) {
    doc
      .save()
      .strokeColor('#3B82F6')
      .lineWidth(1)
      .moveTo(boxX - 10, yRef.y - 6)
      .lineTo(boxX - 10, yRef.y + 10)
      .lineTo(boxX, yRef.y + 10)
      .stroke()
      .restore();
  }

  doc
    .save()
    .fillColor(depth === 0 ? '#071B45' : depth === 1 ? '#102C5C' : '#EFF6FF')
    .roundedRect(boxX, yRef.y, boxW, detailText ? 34 : 20, 4)
    .fill()
    .restore();

  doc
    .fillColor(depth <= 1 ? '#FFFFFF' : '#071B45')
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text(labelText, boxX + 8, yRef.y + 4, { width: boxW - 16 });

  if (detailText) {
    doc
      .fillColor(depth <= 1 ? '#C5D7FF' : '#1E3A8A')
      .font('Helvetica')
      .fontSize(8)
      .text(detailText, boxX + 8, yRef.y + 17, {
        width: boxW - 16,
        ellipsis: true,
        lineBreak: false,
      });
  }

  yRef.y += detailText ? 40 : 25;

  for (const child of (node.children ?? []).slice(0, 12)) {
    drawMindMapBranchVector(doc, child, x, yRef, depth + 1, maxWidth);
  }
}

export async function generatePdfBuffer(
  bundle: BuiltDocumentBundle,
  opts: DocumentExportOptions,
): Promise<Buffer> {
  const { preview, mindMapRoot } = bundle;
  const isCompact = preview.layoutMode === 'COMPACT';
  const includePageNumbers = opts.includePageNumbers !== false;
  const includeDiagrams = opts.includeDiagrams !== false;
  const includeTables = opts.includeTables !== false;
  const includeFormulas = opts.includeFormulas !== false;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: preview.pageOrientation === 'LANDSCAPE' ? 'landscape' : 'portrait',
      margin: isCompact ? 34 : 46,
      bufferPages: true,
      info: {
        Title: preview.title,
        Author: 'UNIVERSAL AI LEARNING — Powered by VIDYA x VIGYAN',
        Subject: `${preview.subjectName} — ${preview.chapterTitle}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Cover / Document Header Banner
    doc
      .save()
      .fillColor('#071B45')
      .roundedRect(doc.page.margins.left, doc.y, usableWidth, 74, 8)
      .fill()
      .restore();

    const startY = doc.y;
    doc
      .fillColor('#93C5FD')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('UNIVERSAL AI LEARNING  •  Powered by VIDYA x VIGYAN', doc.page.margins.left + 14, startY + 10);

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(isCompact ? 15 : 17)
      .text(toPdfSafeText(preview.title), doc.page.margins.left + 14, startY + 24, {
        width: usableWidth - 28,
      });

    doc
      .fillColor('#C5D7FF')
      .font('Helvetica')
      .fontSize(9)
      .text(
        toPdfSafeText(
          `Subject: ${preview.subjectName}  |  Chapter: ${preview.chapterTitle}  |  Date: ${preview.exportDate}`,
        ),
        doc.page.margins.left + 14,
        startY + 52,
        { width: usableWidth - 28 },
      );

    doc.y = startY + 88;
    doc
      .fillColor('#1E3A8A')
      .font('Helvetica-Oblique')
      .fontSize(9)
      .text(toPdfSafeText(preview.subtitle));
    doc.moveDown(0.7);

    // Table of Contents
    if (preview.toc.length > 0) {
      doc
        .fillColor('#071B45')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text('Table of Contents');
      doc.moveDown(0.3);
      for (const entry of preview.toc) {
        doc.fillColor('#1E293B').font('Helvetica').fontSize(9.5).text(entry);
      }
      if (preview.sections.length > 3 && !isCompact) {
        doc.addPage();
      } else {
        doc.moveDown(0.8);
      }
    }

    // Visual Mind Map Vector Tree (if applicable)
    if (mindMapRoot && includeDiagrams) {
      doc
        .fillColor('#071B45')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text('Visual Mind Map Hierarchy');
      doc.moveDown(0.4);
      const yRef = { y: doc.y };
      drawMindMapBranchVector(doc, mindMapRoot, doc.page.margins.left, yRef, 0, usableWidth);
      doc.y = Math.min(yRef.y + 8, doc.page.height - doc.page.margins.bottom);
    }

    // Main Sections
    for (const sec of preview.sections) {
      if (doc.y > doc.page.height - 120) {
        doc.addPage();
      }

      doc
        .fillColor('#071B45')
        .font('Helvetica-Bold')
        .fontSize(isCompact ? 11.5 : 13)
        .text(toPdfSafeText(sec.heading));
      doc.moveDown(0.25);

      for (const para of sec.paragraphs) {
        doc
          .fillColor('#0F172A')
          .font('Helvetica')
          .fontSize(isCompact ? 9 : 10)
          .text(toPdfSafeText(para), { lineGap: isCompact ? 1.5 : 3 });
        doc.moveDown(0.25);
      }

      if (includeFormulas && sec.formulas && sec.formulas.length > 0) {
        for (const f of sec.formulas) {
          if (doc.y > doc.page.height - 70) doc.addPage();
          const boxY = doc.y;
          doc
            .save()
            .fillColor('#EFF6FF')
            .strokeColor('#3B82F6')
            .lineWidth(0.75)
            .roundedRect(doc.page.margins.left, boxY, usableWidth, 22, 4)
            .fillAndStroke()
            .restore();
          doc
            .fillColor('#1E3A8A')
            .font('Courier-Bold')
            .fontSize(9)
            .text(toPdfSafeText(f), doc.page.margins.left + 8, boxY + 6, {
              width: usableWidth - 16,
              ellipsis: true,
            });
          doc.y = boxY + 26;
        }
      }

      if (includeTables && sec.tableHeaders && sec.tableRows && sec.tableRows.length > 0) {
        doc.moveDown(0.2);
        const colCount = sec.tableHeaders.length;
        const colW = usableWidth / colCount;
        const headerY = doc.y;
        doc
          .save()
          .fillColor('#102C5C')
          .rect(doc.page.margins.left, headerY, usableWidth, 18)
          .fill()
          .restore();
        sec.tableHeaders.forEach((h, i) => {
          doc
            .fillColor('#FFFFFF')
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .text(h, doc.page.margins.left + i * colW + 4, headerY + 5, {
              width: colW - 8,
              lineBreak: false,
              ellipsis: true,
            });
        });
        doc.y = headerY + 20;

        for (const row of sec.tableRows.slice(0, 60)) {
          if (doc.y > doc.page.height - 60) doc.addPage();
          const ry = doc.y;
          row.forEach((cell, i) => {
            doc
              .fillColor('#0F172A')
              .font('Helvetica')
              .fontSize(8)
              .text(toPdfSafeText(cell), doc.page.margins.left + i * colW + 4, ry + 2, {
                width: colW - 8,
                height: 16,
                ellipsis: true,
              });
          });
          doc
            .save()
            .strokeColor('#CBD5E1')
            .lineWidth(0.5)
            .moveTo(doc.page.margins.left, ry + 18)
            .lineTo(doc.page.margins.left + usableWidth, ry + 18)
            .stroke()
            .restore();
          doc.y = ry + 20;
        }
      }

      doc.moveDown(0.5);
    }

    // Stamp page numbers & brand footer across all buffered pages
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      const footerText = includePageNumbers
        ? `UNIVERSAL AI LEARNING — VIDYA x VIGYAN   |   Page ${i + 1} of ${range.count}`
        : 'UNIVERSAL AI LEARNING — Powered by VIDYA x VIGYAN';
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text(footerText, doc.page.margins.left, doc.page.height - 28, {
          width: usableWidth,
          align: 'center',
        });
    }

    doc.end();
  });
}
