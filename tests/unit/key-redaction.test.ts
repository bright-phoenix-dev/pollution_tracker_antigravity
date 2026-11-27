import { describe, it, expect } from 'vitest';
import { redactKeys } from '../../src/shared/key-redaction';

describe('redactKeys', () => {
  it('redacts Google-shaped keys', () => {
    // Build a fake key at runtime to avoid tripping secret scanners
    const fakeKey = ['AI', 'za', 'Sy'].join('') + 'F'.repeat(32);
    const input = `Error with key ${fakeKey} in request`;
    const result = redactKeys(input);
    expect(result).toContain('[REDACTED]');
    expect(result).not.toContain(fakeKey);
  });

  it('redacts long alphanumeric tokens (40+ chars)', () => {
    const longToken = 'a'.repeat(45);
    expect(redactKeys(`token=${longToken}`)).toContain('[REDACTED]');
    expect(redactKeys(`token=${longToken}`)).not.toContain(longToken);
  });

  it('does not redact short strings', () => {
    const short = 'hello-world';
    expect(redactKeys(short)).toBe(short);
  });

  it('does not redact normal text', () => {
    const text = 'The air quality is 150 AQI today in Delhi.';
    expect(redactKeys(text)).toBe(text);
  });

  it('handles empty string', () => {
    expect(redactKeys('')).toBe('');
  });

  it('redacts multiple keys in one string', () => {
    const k1 = ['AI', 'za', 'Sy'].join('') + 'A'.repeat(32);
    const k2 = 'B'.repeat(45);
    const input = `key1=${k1} key2=${k2}`;
    const result = redactKeys(input);
    expect(result).not.toContain(k1);
    expect(result).not.toContain(k2);
    expect(result.match(/\[REDACTED\]/g)?.length).toBe(2);
  });
});
