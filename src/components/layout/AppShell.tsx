import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ThemeMode } from '../../hooks/index.js';
import { AccessibleIcon, Disclaimer } from '../common/index.js';
import { TabBar } from './TabBar.js';

interface AppShellProps {
  city?: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onClearData?: () => Promise<void>;
  hasProfile: boolean;
  children: ReactNode;
}

/**
 * Application shell providing skip link, header controls, dashboard tab bar,
 * general guidance disclaimer, and Open-Meteo CC BY 4.0 footer attribution.
 */
export function AppShell({
  city,
  theme,
  onToggleTheme,
  onClearData,
  hasProfile,
  children,
}: AppShellProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleConfirmClear = async (): Promise<void> => {
    if (!onClearData) return;
    await onClearData();
    setConfirmClear(false);
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="app-header no-print">
        <div className="header-inner">
          <div className="brand-group">
            <Link
              to={hasProfile ? '/today' : '/onboarding'}
              className="brand-link"
            >
              <AccessibleIcon name="wind" size={22} />
              <span className="brand-title">Clear Air</span>
            </Link>
            {city ? (
              <span className="city-pill" aria-label={`Selected city: ${city}`}>
                {city}
              </span>
            ) : null}
          </div>

          <div className="header-actions">
            {hasProfile ? (
              <Link to="/onboarding" className="btn btn-secondary btn-sm">
                Edit profile
              </Link>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onToggleTheme}
              aria-label={
                theme === 'light'
                  ? 'Switch to dark mode'
                  : 'Switch to light mode'
              }
            >
              <AccessibleIcon
                name={theme === 'light' ? 'moon' : 'sun'}
                size={16}
              />
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>

            {hasProfile && onClearData ? (
              confirmClear ? (
                <div
                  className="confirm-group"
                  role="group"
                  aria-label="Confirm clearing data"
                >
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleConfirmClear}
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmClear(true)}
                >
                  <AccessibleIcon name="trash" size={16} />
                  <span>Clear all my data</span>
                </button>
              )
            ) : null}
          </div>
        </div>
        {hasProfile ? <TabBar /> : null}
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        <div className="route-stage">{children}</div>
        <Disclaimer />
      </main>

      <footer className="app-footer no-print">
        <p>
          Air quality &amp; geocoding data by{' '}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open-Meteo
          </a>{' '}
          (CC BY 4.0). All profile data stays on your device.
        </p>
      </footer>
    </div>
  );
}
