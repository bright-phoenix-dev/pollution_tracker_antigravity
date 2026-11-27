/**
 * Parse the body from a Vercel serverless request.
 *
 * Vercel may deliver `req.body` as a parsed object, a JSON string,
 * a Buffer, or undefined. This helper normalises all cases to a
 * plain object (or `null` on failure).
 */
export function parseBody(body: unknown): Record<string, unknown> | null {
  if (body === null || body === undefined) {
    return null;
  }

  /* Already parsed as an object by Vercel */
  if (typeof body === 'object' && !Buffer.isBuffer(body)) {
    return body as Record<string, unknown>;
  }

  /* JSON string */
  if (typeof body === 'string') {
    if (body.trim().length === 0) return null;
    try {
      const parsed: unknown = JSON.parse(body);
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  /* Buffer */
  if (Buffer.isBuffer(body)) {
    if (body.length === 0) return null;
    try {
      const parsed: unknown = JSON.parse(body.toString('utf-8'));
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  return null;
}
