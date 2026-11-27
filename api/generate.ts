import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Serverless function for AI-powered plan generation.
 * Accepts a household profile + air quality data, calls Gemini,
 * and returns a personalised plan.
 *
 * Stub implementation — will be completed in Step 8.
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json({
    ok: true,
    message: 'Clear Air API stub — not yet implemented',
  });
}
