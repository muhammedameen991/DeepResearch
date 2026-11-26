import type { Request, Response } from 'express';
import { handleDiscover } from '../server/apiHandlers.ts';
import { checkRateLimit } from '../server/security.ts';

export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown');
  if (!checkRateLimit(ip, 40, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const result = await handleDiscover(req.body ?? {});
  res.status(result.status).json(result.body);
}
