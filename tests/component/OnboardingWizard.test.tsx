import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OnboardingWizard } from '../../src/components/onboarding/OnboardingWizard';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

describe('OnboardingWizard', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 1273294,
              name: 'Delhi',
              latitude: 28.65195,
              longitude: 77.23149,
              country: 'India',
              admin1: 'Delhi',
            },
          ],
        }),
        { status: 200 },
      ),
    );
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('validates location before advancing and saves complete profile across 3 steps', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingWizard onSave={onSave} />);

    // Step 1 validation error when no city selected
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('choose a city');

    // Search and select Delhi
    await user.type(screen.getByLabelText('Search city'), 'Delhi');
    const cityBtn = await screen.findByRole('button', { name: /Delhi/i });
    await user.click(cityBtn);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 2: household member
    expect(screen.getByText(/Who is in your household/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 3: lifestyle & save
    expect(screen.getByText(/Daily commute/i)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Save & view air quality/i }),
    );

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0];
    expect(saved.city).toContain('Delhi');
    expect(saved.latitude).toBe(28.65);
    expect(saved.longitude).toBe(77.23);
  });

  it('has zero axe accessibility violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <OnboardingWizard onSave={vi.fn()} />,
    );
  });
});
