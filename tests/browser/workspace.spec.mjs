import { expect, test } from '@playwright/test';
import { DOMAIN_ERROR } from '../../utils/domainValidator.js';
import { CANCELLED } from '../../utils/oauth.js';

for (const [screen, width, height] of [['desktop', 1440, 900], ['phone', 375, 812]]) {
  test(screen + ' login fits the viewport and provides the permitted domain', async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Welcome to your workspace.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Login with Google' })).toBeInViewport();
    await expect(page.getByText('@hbplus.fit', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath(screen + '.png'), fullPage: true });
  });
}

test('direct dashboard entry and refresh return a signed-out visitor to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Login with Google' })).toBeVisible();
  await expect(page.getByText('Account role')).toHaveCount(0);
});

test('offline sign-in stays on the login screen and allows a retry', async ({ page, context }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Login with Google' });
  await expect(button).toBeVisible();
  await context.setOffline(true);
  await button.click();
  await expect(page.getByRole('alert')).toContainText('Check your internet connection');
  await expect(button).toBeEnabled();
});

for (const [name, params, expected] of [
  ['blocked domain', '#' + new URLSearchParams({ error: 'access_denied', error_description: DOMAIN_ERROR }), DOMAIN_ERROR],
  ['cancelled sign-in', '?error=access_denied', CANCELLED],
  ['incomplete callback', '', 'Sign-in could not be completed. Please try again.'],
]) {
  test(name + ' returns to login with a clear message', async ({ page }) => {
    await page.goto('/auth/callback' + params);
    await expect(page.getByRole('alert')).toHaveText(expected);
    await expect(page).toHaveURL(/\/$/);
  });
}

test('the button starts Google OAuth with S256 PKCE and locks while redirecting', async ({ page }) => {
  // Stop at the network boundary. No identity, tokens or session are fabricated.
  const endpoint = 'https://domaingate-test.invalid/auth/v1/authorize*';
  // A 204 ends the navigation while keeping the initiating document visible.
  await page.route(endpoint, route => route.fulfill({ status: 204 }));
  await page.goto('/');
  const request = page.waitForRequest(endpoint);
  await page.getByRole('button', { name: 'Login with Google' }).click();
  const url = new URL((await request).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toBe(new URL('/auth/callback', page.url()).href);
  expect(url.searchParams.get('code_challenge_method')?.toLowerCase()).toBe('s256');
  expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  await expect(page.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
});
