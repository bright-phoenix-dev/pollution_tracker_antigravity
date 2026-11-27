import axe from 'axe-core';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { expect } from 'vitest';

/**
 * Render a component in both `light` and `dark` theme attributes and run
 * `axe-core` structural accessibility checks (ARIA, labels, headings, roles).
 * Note: colour contrast is additionally audited in real Chromium via Playwright.
 */
export async function expectNoAxeViolationsInLightAndDark(
  ui: ReactElement,
): Promise<RenderResult> {
  for (const theme of ['light', 'dark'] as const) {
    document.documentElement.setAttribute('data-theme', theme);
    const view = render(ui);
    const results = await axe.run(view.container, {
      rules: {
        // jsdom does not compute CSS custom property colours; tested in Chromium
        'color-contrast': { enabled: false },
      },
    });
    expect(
      results.violations,
      `axe violations in ${theme} mode: ${JSON.stringify(results.violations)}`,
    ).toHaveLength(0);
    if (theme === 'light') {
      view.unmount();
    } else {
      return view;
    }
  }
  return render(ui);
}
