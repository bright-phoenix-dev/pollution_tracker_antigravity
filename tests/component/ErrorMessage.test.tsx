import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBoundary } from '../../src/components/common/ErrorBoundary';
import { ErrorMessage } from '../../src/components/common/ErrorMessage';
import {
  AqiHeroSkeleton,
  DashboardSkeleton,
  ForecastSkeleton,
  OnboardingSkeleton,
  PollutantGridSkeleton,
  Skeleton,
  TodaySectionSkeleton,
} from '../../src/components/common/Skeleton';
import { AppShell } from '../../src/components/layout/AppShell';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

describe('Common Error, Skeleton & AppShell states', () => {
  it('renders error state with retry button and invokes callback', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ErrorMessage
        title="Air quality data unavailable"
        message="Unable to reach Open-Meteo."
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to reach Open-Meteo',
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders accessible loading skeleton and footer Open-Meteo CC BY 4.0 attribution', () => {
    render(
      <MemoryRouter>
        <AppShell
          city="Delhi"
          theme="light"
          onToggleTheme={vi.fn()}
          hasProfile={true}
        >
          <Skeleton label="Loading forecast…" />
        </AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading forecast…');
    expect(screen.getByText(/CC BY 4.0/)).toBeInTheDocument();
    expect(screen.getByText(/General Guidance Only:/)).toBeInTheDocument();
  });

  it('catches rendering errors in ErrorBoundary and recovers on Reload view', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let shouldThrow = true;
    function BrokenChild() {
      if (shouldThrow) throw new Error('boom');
      return <div>Recovered</div>;
    }

    render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: 'Reload view' }));
    expect(screen.getByText('Recovered')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('has zero axe violations in light and dark mode on AppShell', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <MemoryRouter>
        <AppShell
          city="Delhi"
          theme="light"
          onToggleTheme={vi.fn()}
          onClearData={vi.fn().mockResolvedValue(undefined)}
          hasProfile={true}
        >
          <h1>Clear Air Test</h1>
        </AppShell>
      </MemoryRouter>,
    );
  });

  it('renders accessible dimension-reserved skeletons with zero axe violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <div>
        <DashboardSkeleton label="Fetching air quality…" />
        <OnboardingSkeleton label="Loading setup…" />
        <TodaySectionSkeleton label="Loading breakdown…" />
        <AqiHeroSkeleton label="Loading hero…" />
        <PollutantGridSkeleton label="Loading pollutants…" />
        <ForecastSkeleton label="Loading forecast…" />
      </div>,
    );
    const statuses = screen.getAllByRole('status');
    expect(statuses.length).toBeGreaterThanOrEqual(6);
    for (const el of statuses) {
      expect(el).toHaveAttribute('aria-busy', 'true');
    }
  });
});
