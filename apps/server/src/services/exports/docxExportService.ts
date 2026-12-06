import type { DocumentExportOptions } from '@universal-ai-learning/shared';
import { formatStudentPlainText } from '@universal-ai-learning/shared';
import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { BuiltDocumentBundle } from './documentBuilderService';

export async function generateDocxBuffer(
  bundle: BuiltDocumentBundle,
  opts: DocumentExportOptions,
): Promise<Buffer> {
  const { preview } = bundle;
  const includeFormulas = opts.includeFormulas !== false;
  const includeTables = opts.includeTables !== false;

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      text: 'UNIVERSAL AI LEARNING — Powered by VIDYA × VIGYAN',
      heading: HeadingLevel.HEADING_3,
    }),
    new Paragraph({
      text: formatStudentPlainText(preview.title),
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: formatStudentPlainText(
            `Subject: ${preview.subjectName}   |   Chapter: ${preview.chapterTitle}   |   Date: ${preview.exportDate}`,
          ),
          bold: true,
          color: '1E3A8A',
        }),
      ],
    }),
    new Paragraph({ text: formatStudentPlainText(preview.subtitle) }),
  ];

  if (preview.toc.length > 0) {
    children.push(
      new Paragraph({
        text: 'Table of Contents',
        heading: HeadingLevel.HEADING_1,
      }),
    );
    for (const entry of preview.toc) {
      children.push(new Paragraph({ text: entry }));
    }
  }

  for (const sec of preview.sections) {
    children.push(
      new Paragraph({
        text: formatStudentPlainText(sec.heading),
        heading: HeadingLevel.HEADING_1,
      }),
    );

    for (const para of sec.paragraphs) {
      children.push(new Paragraph({ text: formatStudentPlainText(para) }));
    }

    if (includeFormulas && sec.formulas && sec.formulas.length > 0) {
      for (const f of sec.formulas) {
        children.push(
          new Paragraph({
            shading: {
              type: ShadingType.CLEAR,
              fill: 'EFF6FF',
            },
            border: {
              left: { style: BorderStyle.SINGLE, size: 12, color: '3B82F6' },
            },
            children: [
              new TextRun({
                text: `Formula: ${formatStudentPlainText(f)}`,
                bold: true,
                color: '1E3A8A',
              }),
            ],
          }),
        );
      }
    }

    if (includeTables && sec.tableHeaders && sec.tableRows && sec.tableRows.length > 0) {
      const headerRow = new TableRow({
        children: sec.tableHeaders.map(
          (h) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: '102C5C' },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: h, bold: true, color: 'FFFFFF' })],
                }),
              ],
            }),
        ),
      });

      const dataRows = sec.tableRows.slice(0, 80).map(
        (r) =>
          new TableRow({
            children: r.map(
              (cell) =>
                new TableCell({
                  children: [new Paragraph({ text: formatStudentPlainText(cell) })],
                }),
            ),
          }),
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...dataRows],
        }),
      );
    }
  }

  const doc = new Document({
    creator: 'UNIVERSAL AI LEARNING — VIDYA x VIGYAN',
    title: preview.title,
    sections: [
      {
        properties: {
          page: {
            size:
              preview.pageOrientation === 'LANDSCAPE'
                ? { orientation: 'landscape' }
                : { orientation: 'portrait' },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
