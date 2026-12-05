import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { en } from '../src/i18n/en';
import { sv } from '../src/i18n/sv';
import { collectErrors, fakeSpotify, loggedIn } from './fakeSpotify';

/** WCAG 2.1 nivå A och AA, inklusive kontrast som inte kan mätas i jsdom (#93). */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function accessibilityViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);
}

const LOGGED_IN_AS = sv['spotify.loggedInAs'].replace('{name}', 'Anna');

const pauses = (page: Page) => page.evaluate(() => (window as { __pauses?: number }).__pauses);

test.describe('#94 röktest av det byggda bygget', () => {
  test('#94 sidan laddar utan konsolfel och utan anrop till Spotify', async ({ page }) => {
    const errors = collectErrors(page);
    const net = await fakeSpotify(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['app.title'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
    expect(net.spotify).toEqual([]);
  });

  test('#94 språkbyte växlar mellan svenska och engelska', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
    await page.getByRole('button', { name: sv['lang.switchTo'] }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: en['spotify.connect'] })).toBeVisible();
    await page.getByRole('button', { name: en['lang.switchTo'] }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  });

  test('#94 STOPP svarar på klick, mellanslag och Esc', async ({ page }) => {
    const errors = collectErrors(page);
    const net = await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    await expect.poll(() => pauses(page)).toBe(0);

    await page.getByRole('button', { name: new RegExp(sv['stop.label']) }).click();
    await expect.poll(() => pauses(page)).toBe(1);
    await page.keyboard.press('Space');
    await expect.poll(() => pauses(page)).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => pauses(page)).toBe(3);

    expect(errors).toEqual([]);
    expect(net.unexpected).toEqual([]);
  });

  test('#93 sidan klarar WCAG AA, även kontrast, utan inloggning', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('#93 sidan klarar WCAG AA, även kontrast, inloggad', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});
