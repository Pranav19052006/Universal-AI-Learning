import type { NextFunction, Request, Response } from 'express';
import { catalogService } from '../services/catalog.service';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse';

export async function listPublicExamsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as {
      search?: string;
      category?: string;
      domainGroup?: string;
      page: number;
      limit: number;
    };

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 24;

    const { items, total } = await catalogService.listPublicExams({
      search: query.search,
      category: query.category as never,
      domainGroup: query.domainGroup as never,
      page,
      limit,
    });

    sendSuccess(
      req,
      res,
      items,
      200,
      buildPaginationMeta(page, limit, total),
    );
  } catch (error) {
    next(error);
  }
}
