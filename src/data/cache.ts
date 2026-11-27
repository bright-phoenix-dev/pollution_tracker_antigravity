import { AQ_CACHE_TTL_MS } from '../shared/config.js';
import type { AirQualityData, GeocodingResult } from '../schemas/index.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Round a latitude or longitude to 2 decimal places (~1.1 km precision).
 * Enforces coarse location privacy and improves cache hit rate.
 *
 * @param coord - Raw coordinate in decimal degrees.
 * @returns Coordinate rounded to 2 decimal places.
 */
export function roundCoordinate(coord: number): number {
  return Math.round(coord * 100) / 100;
}

/**
 * Build a normalised cache key from coarse coordinates.
 *
 * @param latitude - Latitude in decimal degrees.
 * @param longitude - Longitude in decimal degrees.
 * @returns Key string formatted as `lat,lon` with 2 decimal places.
 */
export function buildLocationKey(latitude: number, longitude: number): string {
  return `${roundCoordinate(latitude).toFixed(2)},${roundCoordinate(longitude).toFixed(2)}`;
}

/**
 * Simple in-memory TTL cache.
 * Entries expire lazily on read and can be cleared on demand.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs: number = AQ_CACHE_TTL_MS) {
    this.defaultTtlMs = defaultTtlMs;
  }

  /**
   * Retrieve a cached value if present and not expired.
   *
   * @param key - Cache lookup key.
   * @returns Cached value or `null` if missing or expired.
   */
  get(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Store a value in the cache with an optional custom TTL.
   *
   * @param key - Cache lookup key.
   * @param value - Value to cache.
   * @param ttlMs - Optional TTL override in milliseconds.
   */
  set(key: string, value: T, ttlMs?: number): void {
    const ttl = ttlMs ?? this.defaultTtlMs;
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl,
    });
  }

  /**
   * Remove a single key from the cache.
   *
   * @param key - Cache key to delete.
   */
  delete(key: string): void {
    this.store.delete(key);
  }

  /**
   * Remove all entries from the cache.
   */
  clear(): void {
    this.store.clear();
  }

  /**
   * Return the current number of entries (including unpruned expired ones).
   */
  size(): number {
    return this.store.size;
  }
}

/** Shared 15-minute cache for air quality responses. */
export const aqCache = new TtlCache<AirQualityData>(AQ_CACHE_TTL_MS);

/** Shared 1-hour cache for city geocoding lookups. */
export const geocodeCache = new TtlCache<GeocodingResult[]>(
  AQ_CACHE_TTL_MS * 4,
);

