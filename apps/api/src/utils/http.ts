import type { NextFunction, Request, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { HttpError } from '../middlewares/error.js';

export const wrap =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

export function oid(value: string | undefined) {
  if (!value || !isValidObjectId(value)) throw new HttpError(404, 'Not found');
  return value;
}
