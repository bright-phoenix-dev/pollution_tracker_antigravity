import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ErrorMessage } from '../../src/components/common/ErrorMessage';
import { Skeleton } from '../../src/components/common/Skeleton';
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
});
