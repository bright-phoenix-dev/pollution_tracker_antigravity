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

  it('supports adding/removing household members, toggling conditions, lifestyle options, and geolocation', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const getCurrentPosition = vi.fn(
      (success: (pos: GeolocationPosition) => void) => {
        success({
          coords: { latitude: 28.6139, longitude: 77.209 },
        } as GeolocationPosition);
      },
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    render(<OnboardingWizard onSave={onSave} />);

    await user.click(
      screen.getByRole('button', { name: /Use approximate location/i }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('28.61, 77.21');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await user.click(
      screen.getByRole('button', { name: /\+ Add another family member/i }),
    );
    expect(screen.getAllByLabelText(/Name or nickname/i)).toHaveLength(2);
    const asthmaBoxes = screen.getAllByLabelText('Asthma');
    if (asthmaBoxes[1]) {
      await user.click(asthmaBoxes[1]);
    }
    const removeButtons = screen.getAllByRole('button', { name: 'Remove' });
    if (removeButtons[0]) {
      await user.click(removeButtons[0]);
    }
    expect(screen.getAllByLabelText(/Name or nickname/i)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await user.selectOptions(
      screen.getByLabelText(/Usual commute mode/i),
      'motorcycle',
    );
    await user.selectOptions(screen.getByLabelText(/Home type/i), 'house');
    await user.selectOptions(
      screen.getByLabelText(/Budget preference/i),
      'high',
    );
    await user.click(
      screen.getByLabelText(/We already own a HEPA air purifier/i),
    );

    await user.click(
      screen.getByRole('button', { name: /Save & view air quality/i }),
    );
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0];
    expect(saved.commuteMode).toBe('motorcycle');
    expect(saved.homeType).toBe('house');
    expect(saved.budget).toBe('high');
    expect(saved.hasPurifier).toBe(true);
  });

  it('has zero axe accessibility violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <OnboardingWizard onSave={vi.fn()} />,
    );
  });
});
