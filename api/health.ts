import type { Request, Response } from 'express';
import { getHealthPayload } from '../server/apiHandlers.ts';

export default function handler(_req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.status(200).json(getHealthPayload());
}
