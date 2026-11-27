import { describe, it, expect } from 'vitest';
import { parseBody } from '../../src/shared/body-parser';

describe('parseBody', () => {
  it('returns null for null input', () => {
    expect(parseBody(null)).toBeNull();
  });

  it('returns null for undefined input', () => {
    expect(parseBody(undefined)).toBeNull();
  });

  it('returns the object directly when already parsed', () => {
    const obj = { city: 'Delhi' };
    expect(parseBody(obj)).toEqual(obj);
  });

  it('parses a valid JSON string', () => {
    const result = parseBody('{"city":"Delhi"}');
    expect(result).toEqual({ city: 'Delhi' });
  });

  it('returns null for empty string', () => {
    expect(parseBody('')).toBeNull();
  });

  it('returns null for whitespace-only string', () => {
    expect(parseBody('   ')).toBeNull();
  });

  it('returns null for invalid JSON string', () => {
    expect(parseBody('{not json}')).toBeNull();
  });

  it('returns null for JSON string that is not an object', () => {
    expect(parseBody('"just a string"')).toBeNull();
    expect(parseBody('42')).toBeNull();
    expect(parseBody('true')).toBeNull();
  });

  it('parses a Buffer containing valid JSON', () => {
    const buf = Buffer.from('{"city":"Delhi"}', 'utf-8');
    expect(parseBody(buf)).toEqual({ city: 'Delhi' });
  });

  it('returns null for empty Buffer', () => {
    expect(parseBody(Buffer.alloc(0))).toBeNull();
  });

  it('returns null for Buffer with invalid JSON', () => {
    const buf = Buffer.from('not json', 'utf-8');
    expect(parseBody(buf)).toBeNull();
  });

  it('returns null for Buffer with non-object JSON', () => {
    const buf = Buffer.from('"string"', 'utf-8');
    expect(parseBody(buf)).toBeNull();
  });
});
