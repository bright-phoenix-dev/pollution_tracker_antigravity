/**
 * Redact strings that look like API keys from log messages.
 *
 * Matches patterns like AIzaSy… (Google key prefix) and long
 * alphanumeric tokens (40+ characters). Never writes actual keys
 * to stdout/stderr.
 */

/** Pattern matching common API key shapes. */
const KEY_PATTERN = /\b(AIza[A-Za-z0-9_-]{30,}|[A-Za-z0-9_-]{40,})\b/g;

/**
 * Replace key-shaped substrings with a redacted placeholder.
 *
 * @param text - Raw text that might contain API keys.
 * @returns Text with keys replaced by `[REDACTED]`.
 */
export function redactKeys(text: string): string {
  return text.replace(KEY_PATTERN, '[REDACTED]');
}

/**
 * Safe logger that redacts key-shaped strings.
 * Drop-in replacement for console.error on the server side.
 *
 * @param args - Values to log (each is stringified and redacted).
 */
export function safeLog(...args: unknown[]): void {
  const redacted = args.map((a) =>
    typeof a === 'string' ? redactKeys(a) : redactKeys(String(a)),
  );
  console.error('[clear-air]', ...redacted);
}
