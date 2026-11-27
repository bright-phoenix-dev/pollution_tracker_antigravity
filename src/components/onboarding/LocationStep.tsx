import { useState } from 'react';
import { roundCoordinate } from '../../data/index.js';
import { useGeocoding } from '../../hooks/index.js';
import type { GeocodingResult } from '../../schemas/index.js';
import { ErrorMessage } from '../common/index.js';

interface LocationStepProps {
  city: string;
  latitude: number | null;
  longitude: number | null;
  onSelectLocation: (city: string, lat: number, lon: number) => void;
}

/**
 * Onboarding Step 1: city search via Open-Meteo Geocoding or coarse browser geolocation.
 */
export function LocationStep({
  city,
  latitude,
  longitude,
  onSelectLocation,
}: LocationStepProps) {
  const [query, setQuery] = useState(city);
  const [geoError, setGeoError] = useState<string | null>(null);
  const { results, loading, error } = useGeocoding(query);

  const handleSelectCity = (item: GeocodingResult): void => {
    const label = [item.name, item.admin1, item.country]
      .filter(Boolean)
      .join(', ');
    setQuery(item.name);
    setGeoError(null);
    onSelectLocation(label, item.latitude, item.longitude);
  };

  const handleGeolocate = (): void => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(
        'Browser geolocation is unavailable. Search for your city above.',
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coarseLat = roundCoordinate(pos.coords.latitude);
        const coarseLon = roundCoordinate(pos.coords.longitude);
        const label =
          city.trim() ||
          `Near ${coarseLat.toFixed(2)}, ${coarseLon.toFixed(2)}`;
        onSelectLocation(label, coarseLat, coarseLon);
      },
      () => {
        setGeoError('Location permission denied. Please search for your city.');
      },
      { enableHighAccuracy: false, timeout: 8_000 },
    );
  };

  return (
    <fieldset className="section-stack" style={{ border: 'none' }}>
      <legend className="form-label" style={{ fontSize: '1.125rem' }}>
        Step 1 of 3: Your city or area
      </legend>
      <p className="muted">
        Only your city name and coarse coordinates (~1 km) are saved on your
        device.
      </p>

      <div className="form-field">
        <label htmlFor="city-search-input" className="form-label">
          Search city
        </label>
        <input
          id="city-search-input"
          type="text"
          className="form-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Delhi, Lucknow, London"
          autoComplete="address-level2"
        />
      </div>

      {loading ? (
        <p className="muted" role="status" aria-live="polite">
          Searching cities…
        </p>
      ) : null}

      {error ? <ErrorMessage title="City lookup" message={error} /> : null}
      {geoError ? <ErrorMessage title="Location" message={geoError} /> : null}

      {results.length > 0 ? (
        <ul className="pill-list" aria-label="Matching cities">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'space-between' }}
                onClick={() => handleSelectCity(item)}
              >
                <span>
                  {item.name}
                  {item.admin1 ? `, ${item.admin1}` : ''}
                  {item.country ? ` (${item.country})` : ''}
                </span>
                <span className="muted">
                  {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="row-between">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleGeolocate}
        >
          Use approximate location
        </button>
        {latitude !== null && longitude !== null ? (
          <p className="muted" role="status">
            Selected: <strong>{city}</strong> ({latitude.toFixed(2)},{' '}
            {longitude.toFixed(2)})
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
