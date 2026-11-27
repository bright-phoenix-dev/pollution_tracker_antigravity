import { z } from 'zod';

/**
 * Schema for the current air quality snapshot from Open-Meteo.
 * All pollutant concentrations are in µg/m³.
 */
export const CurrentAqSchema = z.object({
  time: z.string(),
  us_aqi: z.number().min(0).max(500),
  pm2_5: z.number().min(0),
  pm10: z.number().min(0),
  nitrogen_dioxide: z.number().min(0),
  ozone: z.number().min(0),
});

/** Inferred type for a current air quality snapshot. */
export type CurrentAq = z.infer<typeof CurrentAqSchema>;

/**
 * Schema for hourly forecast arrays from Open-Meteo.
 * Arrays are parallel (same index = same hour).
 */
export const HourlyAqSchema = z.object({
  time: z.array(z.string()),
  us_aqi: z.array(z.number()),
  pm2_5: z.array(z.number()),
  pm10: z.array(z.number()),
  nitrogen_dioxide: z.array(z.number()),
  ozone: z.array(z.number()),
});

/** Inferred type for hourly air quality arrays. */
export type HourlyAq = z.infer<typeof HourlyAqSchema>;

/**
 * Full air quality response from Open-Meteo, with a cache timestamp.
 */
export const AirQualityDataSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: CurrentAqSchema,
  hourly: HourlyAqSchema,
  fetchedAt: z.number(),
});

/** Inferred type for a complete air quality data payload. */
export type AirQualityData = z.infer<typeof AirQualityDataSchema>;

/**
 * Schema for a geocoding search result from Open-Meteo.
 */
export const GeocodingResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country: z.string().optional(),
  admin1: z.string().optional(),
});

/** Inferred type for a geocoding result. */
export type GeocodingResult = z.infer<typeof GeocodingResultSchema>;
