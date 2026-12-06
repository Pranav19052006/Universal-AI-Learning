import type { DocumentExportOptions } from '@universal-ai-learning/shared';
import { formatStudentPlainText } from '@universal-ai-learning/shared';
import PptxGenJS from 'pptxgenjs';
import type { BuiltDocumentBundle } from './documentBuilderService';

export async function generatePptxBuffer(
  bundle: BuiltDocumentBundle,
  opts: DocumentExportOptions,
): Promise<Buffer> {
  const { preview } = bundle;
  const isCompact = preview.layoutMode === 'COMPACT';
  const includePageNumbers = opts.includePageNumbers !== false;
  const includeFormulas = opts.includeFormulas !== false;
  const includeTables = opts.includeTables !== false;

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'UNIVERSAL AI LEARNING — Powered by VIDYA x VIGYAN';
  pptx.subject = `${preview.subjectName} — ${preview.chapterTitle}`;
  pptx.title = preview.title;

  // Slide 1: Cover Slide
  const cover = pptx.addSlide();
  cover.background = { color: '071B45' };
  cover.addText('UNIVERSAL AI LEARNING • POWERED BY VIDYA × VIGYAN', {
    x: 0.6,
    y: 0.8,
    w: 12.1,
    h: 0.4,
    fontSize: 12,
    bold: true,
    color: '3B82F6',
  });
  cover.addText(formatStudentPlainText(preview.title), {
    x: 0.6,
    y: 1.5,
    w: 12.1,
    h: 1.6,
    fontSize: 30,
    bold: true,
    color: 'FFFFFF',
  });
  cover.addText(
    formatStudentPlainText(
      `Subject: ${preview.subjectName}\nChapter: ${preview.chapterTitle}\nDate: ${preview.exportDate}\n${preview.subtitle}`,
    ),
    {
      x: 0.6,
      y: 3.4,
      w: 12.1,
      h: 1.8,
      fontSize: 15,
      color: 'C5D7FF',
    },
  );

  let slideNumber = 2;

  // Optional TOC slide
  if (preview.toc.length > 0) {
    const tocSlide = pptx.addSlide();
    tocSlide.background = { color: '0A2150' };
    tocSlide.addText('Table of Contents', {
      x: 0.6,
      y: 0.4,
      w: 12,
      h: 0.5,
      fontSize: 22,
      bold: true,
      color: 'FFFFFF',
    });
    tocSlide.addText(preview.toc.slice(0, 14).join('\n'), {
      x: 0.6,
      y: 1.1,
      w: 12,
      h: 5.5,
      fontSize: 14,
      color: 'E2E8F0',
    });
    if (includePageNumbers) {
      tocSlide.addText(`Slide ${slideNumber} • VIDYA × VIGYAN`, {
        x: 0.6,
        y: 6.95,
        w: 12,
        h: 0.3,
        fontSize: 9,
        color: '93C5FD',
        align: 'right',
      });
    }
    slideNumber += 1;
  }

  // Content slides
  for (const sec of preview.sections) {
    const slide = pptx.addSlide();
    slide.background = { color: '071B45' };

    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.85,
      fill: { color: '102C5C' },
    });
    slide.addText(formatStudentPlainText(sec.heading), {
      x: 0.5,
      y: 0.18,
      w: 12.3,
      h: 0.5,
      fontSize: 20,
      bold: true,
      color: 'FFFFFF',
    });

    const maxLines = isCompact ? 5 : 8;
    const bodyText = sec.paragraphs
      .slice(0, maxLines)
      .map((p) => formatStudentPlainText(p))
      .join('\n\n')
      .slice(0, 1400);

    slide.addText(bodyText || 'Summary section.', {
      x: 0.5,
      y: 1.05,
      w: 12.3,
      h: includeFormulas && sec.formulas?.length ? 3.5 : 4.8,
      fontSize: isCompact ? 13 : 12,
      color: 'E2E8F0',
      valign: 'top',
    });

    if (includeFormulas && sec.formulas && sec.formulas.length > 0) {
      slide.addShape('roundRect', {
        x: 0.5,
        y: 4.8,
        w: 12.3,
        h: 1.35,
        fill: { color: '102C5C' },
        line: { color: '3B82F6', pt: 1.5 },
      });
      slide.addText(
        `Key Formulas:\n${sec.formulas.slice(0, 4).map((f) => formatStudentPlainText(f)).join('   |   ')}`,
        {
        x: 0.65,
        y: 4.9,
        w: 12,
        h: 1.15,
        fontSize: 12,
        bold: true,
        color: '93C5FD',
      });
    }

    if (includeTables && sec.tableHeaders && sec.tableRows && sec.tableRows.length > 0) {
      const tableSlide = pptx.addSlide();
      tableSlide.background = { color: '071B45' };
      tableSlide.addText(`${formatStudentPlainText(sec.heading)} — Structured Table`, {
        x: 0.5,
        y: 0.35,
        w: 12.3,
        h: 0.5,
        fontSize: 18,
        bold: true,
        color: 'FFFFFF',
      });
      const rows = [
        sec.tableHeaders.map((h) => ({
          text: h,
          options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF' },
        })),
        ...sec.tableRows.slice(0, 12).map((r) =>
          r.map((c) => ({
            text: formatStudentPlainText(c).slice(0, 140),
            options: { fill: { color: '102C5C' }, color: 'E2E8F0' },
          })),
        ),
      ];
      tableSlide.addTable(rows, {
        x: 0.5,
        y: 1.0,
        w: 12.3,
        fontSize: 10,
        border: { pt: 1, color: '334E8C' },
      });
      slideNumber += 1;
    }

    if (includePageNumbers) {
      slide.addText(
        `${preview.subjectName} • Slide ${slideNumber} • UNIVERSAL AI LEARNING`,
        {
          x: 0.5,
          y: 6.95,
          w: 12.3,
          h: 0.3,
          fontSize: 9,
          color: '93C5FD',
          align: 'right',
        },
      );
    }
    slideNumber += 1;
  }

  const out = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
