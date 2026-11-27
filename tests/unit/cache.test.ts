import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  TtlCache,
  roundCoordinate,
  buildLocationKey,
} from '../../src/data/cache';

describe('roundCoordinate', () => {
  it('rounds coordinates to 2 decimal places', () => {
    expect(roundCoordinate(28.6139)).toBe(28.61);
    expect(roundCoordinate(77.209)).toBe(77.21);
    expect(roundCoordinate(-33.8688)).toBe(-33.87);
  });
});

describe('buildLocationKey', () => {
  it('formats coarse coordinates consistently', () => {
    expect(buildLocationKey(28.6139, 77.2)).toBe('28.61,77.20');
  });
});

describe('TtlCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores and retrieves values before expiry', () => {
    const cache = new TtlCache<string>(1_000);
    cache.set('k1', 'hello');
    expect(cache.get('k1')).toBe('hello');
    expect(cache.size()).toBe(1);
  });

  it('expires entries after TTL', () => {
    const cache = new TtlCache<string>(1_000);
    cache.set('k1', 'hello');
    vi.advanceTimersByTime(1_001);
    expect(cache.get('k1')).toBeNull();
    expect(cache.size()).toBe(0);
  });

  it('supports custom per-entry TTL', () => {
    const cache = new TtlCache<string>(10_000);
    cache.set('short', 'val', 500);
    vi.advanceTimersByTime(501);
    expect(cache.get('short')).toBeNull();
  });

  it('deletes and clears entries', () => {
    const cache = new TtlCache<number>(1_000);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.delete('a');
    expect(cache.get('a')).toBeNull();
    expect(cache.get('b')).toBe(2);
    cache.clear();
    expect(cache.size()).toBe(0);
  });
});

