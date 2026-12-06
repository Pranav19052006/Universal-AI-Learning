import type { DocumentExportHistoryDTO, DocumentExportOptions } from '@universal-ai-learning/shared';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database';
import { documentBuilderService } from '../services/exports/documentBuilderService';
import { generateDocxBuffer } from '../services/exports/docxExportService';
import { generatePdfBuffer } from '../services/exports/pdfExportService';
import { generatePptxBuffer } from '../services/exports/pptxExportService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Workspace identity missing');
  }
  return req.auth.userId;
}

function safeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 70) || 'study-export'
  );
}

async function renderFormatBuffer(
  userId: string,
  opts: DocumentExportOptions,
): Promise<{
  buffer: Buffer;
  contentType: string;
  extension: string;
  title: string;
  chapterTitle: string;
  subjectName: string;
}> {
  const bundle = await documentBuilderService.buildForUser(userId, opts);
  let buffer: Buffer;
  let contentType: string;
  let extension: string;

  if (opts.format === 'PPTX') {
    buffer = await generatePptxBuffer(bundle, opts);
    contentType =
      'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    extension = 'pptx';
  } else if (opts.format === 'DOCX') {
    buffer = await generateDocxBuffer(bundle, opts);
    contentType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    extension = 'docx';
  } else {
    buffer = await generatePdfBuffer(bundle, opts);
    contentType = 'application/pdf';
    extension = 'pdf';
  }

  return {
    buffer,
    contentType,
    extension,
    title: bundle.preview.title,
    chapterTitle: bundle.preview.chapterTitle,
    subjectName: bundle.preview.subjectName,
  };
}

export async function previewExportController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const bundle = await documentBuilderService.buildForUser(
      userId,
      req.body as DocumentExportOptions,
    );
    sendSuccess(req, res, { preview: bundle.preview }, 200);
  } catch (error) {
    next(error);
  }
}

export async function generateExportController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const opts = req.body as DocumentExportOptions;
    const rendered = await renderFormatBuffer(userId, opts);

    await prisma.documentExportHistory.create({
      data: {
        userId,
        sourceId: opts.sourceId ?? null,
        exportType: opts.exportType,
        format: opts.format,
        title: rendered.title,
        chapterTitle: rendered.chapterTitle,
        subjectName: rendered.subjectName,
        layoutMode: opts.layoutMode ?? 'DETAILED',
        pageOrientation: opts.pageOrientation ?? 'PORTRAIT',
        fileSizeBytes: rendered.buffer.length,
        configJson: opts as unknown as object,
      },
    });

    res.setHeader('Content-Type', rendered.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeSlug(rendered.title)}.${rendered.extension}"`,
    );
    res.setHeader('Content-Length', String(rendered.buffer.length));
    res.status(200).send(rendered.buffer);
  } catch (error) {
    next(error);
  }
}

export async function listExportHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const rows = await prisma.documentExportHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    const history: DocumentExportHistoryDTO[] = rows.map((r) => ({
      id: r.id,
      sourceId: r.sourceId,
      exportType: r.exportType as DocumentExportHistoryDTO['exportType'],
      format: r.format as DocumentExportHistoryDTO['format'],
      title: r.title,
      chapterTitle: r.chapterTitle,
      subjectName: r.subjectName,
      layoutMode: r.layoutMode as DocumentExportHistoryDTO['layoutMode'],
      pageOrientation: r.pageOrientation as DocumentExportHistoryDTO['pageOrientation'],
      fileSizeBytes: r.fileSizeBytes,
      createdAt: r.createdAt.toISOString(),
    }));
    sendSuccess(req, res, { history }, 200);
  } catch (error) {
    next(error);
  }
}

export async function redownloadExportController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const row = await prisma.documentExportHistory.findFirst({
      where: { id: String(req.params.id), userId },
    });
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Export history record not found');
    }

    const opts = row.configJson as unknown as DocumentExportOptions;
    const rendered = await renderFormatBuffer(userId, opts);
    res.setHeader('Content-Type', rendered.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeSlug(rendered.title)}.${rendered.extension}"`,
    );
    res.setHeader('Content-Length', String(rendered.buffer.length));
    res.status(200).send(rendered.buffer);
  } catch (error) {
    next(error);
  }
}
