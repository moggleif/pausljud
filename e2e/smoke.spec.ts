import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { en } from '../src/i18n/en';
import { sv } from '../src/i18n/sv';
import { withDefaultButtons } from '../src/app/buttons';
import { createShare } from '../src/io/share';
import { encodeShareLink, shareCodeIn } from '../src/io/shareLink';
import { parseAppData, SCHEMA_VERSION } from '../src/model/model';
import { CONTENT_SECURITY_POLICY } from '../src/security/csp';
import { collectErrors, fakeSpotify, loggedIn } from './fakeSpotify';

/** WCAG 2.1 nivå A och AA, inklusive kontrast som inte kan mätas i jsdom (#93). */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** En Android-telefon, där Installera erbjuds (#284). */
const ANDROID = {
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};

/** Som när webbläsaren erbjuder installation. Räknar hur många gånger frågan visas. */
async function offerInstall(page: Page) {
  await page.evaluate(() => {
    const w = window as { __prompts?: number };
    w.__prompts ??= 0;
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => {
        w.__prompts! += 1;
        return Promise.resolve();
      },
    });
    window.dispatchEvent(event);
  });
}

/** Den gröna knappen Installera i toppraden, som ersatte raden (#290). */
const installButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: sv['install.button'], exact: true });

async function accessibilityViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);
}

const LOGGED_IN_AS = sv['spotify.loggedInAs'].replace('{name}', 'Anna');

/** Byter vy som en användare gör: ✕ tillbaka till matchen och därifrån menyn (#218). */
async function openView(page: Page, view: 'settings') {
  const close = page.getByRole('button', { name: sv['nav.close'], exact: true });
  if (await close.isVisible()) await close.click();
  await page.getByRole('button', { name: sv['nav.menu'], exact: true }).click();
  await page.getByRole('button', { name: sv[`nav.${view}`], exact: true }).click();
}

/** Med sparad inloggning öppnas matchvyn först (#81). Spotify finns under Inställningar. */
const openSettings = (page: Page) => openView(page, 'settings');

/** Överkanten på STOPP-fältet när det visas. Knapparna ska ligga ovanför (#183, #218). */
const stopTop = (page: Page) =>
  page.evaluate(
    () =>
      window.innerHeight -
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stopbar-height')),
  );

/** Hemmalagets målknapp i matchvyn. */
const homeGoal = (page: Page) =>
  page
    .getByRole('region', { name: new RegExp(`^${sv['match.group.home']}`) })
    .getByRole('button', { name: new RegExp(sv['button.builtIn.goal']) });

const pauses = (page: Page) => page.evaluate(() => (window as { __pauses?: number }).__pauses);

test.describe('#94 röktest av det byggda bygget', () => {
  test('#94 sidan laddar utan konsolfel och utan anrop till Spotify', async ({ page }) => {
    const errors = collectErrors(page);
    const net = await fakeSpotify(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['app.title'] })).toBeVisible();
    // Appen öppnas i matchvyn, och Spotify finns under Inställningar (#243).
    await openSettings(page);
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
    expect(net.spotify).toEqual([]);
  });

  // Språket väljs i Inställningar sedan #265, inte med en knapp i toppraden.
  test('#94 språkbyte växlar mellan svenska och engelska', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
    await openSettings(page);
    await page.getByRole('combobox', { name: sv['settings.language'] }).selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: en['spotify.connect'] })).toBeVisible();
    await page.getByRole('combobox', { name: en['settings.language'] }).selectOption('sv');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  });

  test('#94 STOPP svarar på klick, mellanslag och Esc', async ({ page }) => {
    const errors = collectErrors(page);
    const net = await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    await expect.poll(() => pauses(page)).toBe(0);
    await page.getByRole('button', { name: sv['nav.close'], exact: true }).click();

    // STOPP-fältet syns när något spelar (#218), så en knapp startar ett ljud först.
    await homeGoal(page).click();
    const stop = page.getByRole('button', { name: new RegExp(sv['stop.label']) });
    await expect(stop).toBeVisible();
    const before = (await pauses(page)) ?? 0;
    await stop.click();
    await expect.poll(() => pauses(page)).toBe(before + 1);
    await page.keyboard.press('Space');
    await expect.poll(() => pauses(page)).toBe(before + 2);
    await page.keyboard.press('Escape');
    await expect.poll(() => pauses(page)).toBe(before + 3);

    expect(errors).toEqual([]);
    expect(net.unexpected).toEqual([]);
  });

  test('#93 sidan klarar WCAG AA, även kontrast, utan inloggning', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('#93 sidan klarar WCAG AA, även kontrast, inloggad', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';

/** Spotify-delens egen fil i bygget (#105). */
const isSpotifyChunk = (url: string) => /\/assets\/spotifyParts-[^/]+\.js$/.test(url);

function localScripts(page: Page) {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') urls.push(request.url());
  });
  return urls;
}

test.describe('#105 Spotify-delen laddas först när den behövs', () => {
  test('#105 utan inloggning hämtas inte Spotify-delen', async ({ page }) => {
    await fakeSpotify(page);
    const scripts = localScripts(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(scripts.filter(isSpotifyChunk)).toEqual([]);
  });

  test('#105 Anslut hämtar Spotify-delen och går vidare till Spotify', async ({ page }) => {
    const net = await fakeSpotify(page);
    const scripts = localScripts(page);
    await page.goto('./');
    await openSettings(page);
    await page.getByLabel(sv['spotify.clientId.label']).fill('0123456789abcdef0123456789abcdef');
    await page.getByRole('button', { name: sv['spotify.connect'] }).click();
    await expect
      .poll(() => net.unexpected.some((u) => u.startsWith(`GET ${AUTHORIZE_URL}?`)))
      .toBe(true);
    expect(scripts.filter(isSpotifyChunk)).toHaveLength(1);
  });

  test('#105 med sparad inloggning hämtas Spotify-delen direkt', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    const scripts = localScripts(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    expect(scripts.filter(isSpotifyChunk)).toHaveLength(1);
  });
});

test.describe('#28 säkerhet', () => {
  test('#28 den byggda sidan har en Content-Security-Policy', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
      'content',
      CONTENT_SECURITY_POLICY,
    );
  });

  test('#28 inloggad sida laddar utan fel från policyn', async ({ page }) => {
    const errors = collectErrors(page);
    await loggedIn(page);
    await fakeSpotify(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByText(LOGGED_IN_AS)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });
});

test.describe('#81 vyerna', () => {
  test('#81 med sparad inloggning öppnas matchvyn, som klarar WCAG AA', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['spotify.connect'] })).toHaveCount(0);
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('#243 utan inloggning öppnas också matchvyn', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['matchMode.openSettings'] })).toBeVisible();
  });
});

/** Knappredigerarens egen fil i bygget (#146). */
const isEditorChunk = (url: string) => /\/assets\/ButtonEditor-[^/]+\.js$/.test(url);

test.describe('#146 knappredigeraren laddas först när den behövs', () => {
  test('#146 redigeraren hämtas först när pennan öppnar en knapp', async ({ page }) => {
    await fakeSpotify(page);
    const scripts = localScripts(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(scripts.filter(isEditorChunk)).toEqual([]);
    // Knappar-vyn togs bort i #350, så redigeraren hämtas när pennan öppnar en knapp.
    await page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] }).click();
    await homeGoal(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(scripts.filter(isEditorChunk)).toHaveLength(1);
  });
});

test.describe('#34 installera och använd offline', () => {
  test('#34 sidan har ett manifest', async ({ page }) => {
    await fakeSpotify(page);
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('./manifest.webmanifest');
    const manifest = (await (await page.request.get(href!)).json()) as { display: string };
    expect(manifest.display).toBe('standalone');
  });
  test('#278 manifestets PNG-ikoner går att hämta och har rätt storlek', async ({ page }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = (await (await page.request.get(href!)).json()) as {
      icons: { src: string; sizes: string; type: string }[];
    };
    const png = manifest.icons.filter((icon) => icon.type === 'image/png');
    expect(png.length).toBeGreaterThanOrEqual(3);
    for (const icon of png) {
      const response = await page.request.get(icon.src);
      expect(response.ok()).toBe(true);
      const bytes = await response.body();
      // PNG-signaturen, och bredd och höjd i IHDR-blocket.
      expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes);
    }
  });

  test('#34 appen startar utan internet efter första besöket', async ({ page, context }) => {
    await fakeSpotify(page);
    await page.goto('./');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await context.setOffline(false);
  });
});

test.describe('#183 kompakt matchvy', () => {
  test('#183 på 1280×800 ligger alla standardknappar ovanför STOPP-fältet', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    const bottoms = await page
      .locator('.match-button')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
    expect(bottoms.length).toBeGreaterThan(0);
    expect(Math.max(...bottoms)).toBeLessThanOrEqual(await stopTop(page));
  });

  // Språkknappen i toppraden togs bort i #265: språket finns bara i Inställningar.
  test('#265 språket finns i inställningarna, men ingen språkknapp i någon vy', async ({
    page,
  }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['lang.switchTo'] })).toHaveCount(0);
    await openSettings(page);
    await expect(page.getByRole('combobox', { name: sv['settings.language'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['lang.switchTo'] })).toHaveCount(0);
  });
});

test.describe('#365 Allmänt under lagen på datorn', () => {
  test('#365 på 1280×800 är mitten tom och Allmänt ligger under Hemma och Borta', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    const box = (group: string) =>
      page
        .getByRole('region', { name: new RegExp(`^${group}`) })
        .evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
    const home = await box(sv['match.group.home']);
    const away = await box(sv['match.group.away']);
    const general = await box(sv['match.group.general']);
    expect(away.top).toBe(home.top);
    // En hel kolumn är tom mellan lagen.
    expect(away.left - home.right).toBeGreaterThanOrEqual(home.width);
    expect(general.top).toBeGreaterThanOrEqual(Math.max(home.bottom, away.bottom));
    expect(general.left).toBe(home.left);
    expect(general.right).toBe(away.right);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#372 Oavgjort mellan Seger, och ordningen under lagen', () => {
  const places = async (page: Page, size: { width: number; height: number }) => {
    await page.setViewportSize(size);
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    const box = (
      key: 'win' | 'draw' | 'beforeMatch' | 'timeout' | 'warmup' | 'break' | 'afterMatch',
    ) =>
      page
        .locator('.match-button', { hasText: sv[`button.builtIn.${key}`] })
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    const [homeWin, awayWin] = await box('win');
    const one = async (key: Parameters<typeof box>[0]) => (await box(key))[0]!;
    return { homeWin: homeWin!, awayWin: awayWin!, one };
  };

  test('#372 på datorn står knapparna på sina platser', async ({ page }) => {
    const { homeWin, awayWin, one } = await places(page, { width: 1280, height: 800 });
    const draw = await one('draw');
    expect(draw.top).toBeCloseTo(homeWin.top, 0);
    expect(draw.bottom).toBeCloseTo(homeWin.bottom, 0);
    expect(draw.left).toBeGreaterThan(homeWin.right);
    expect(draw.right).toBeLessThan(awayWin.left);
    const [before, timeout] = [await one('beforeMatch'), await one('timeout')];
    expect(before.left).toBeCloseTo(homeWin.left, 0);
    expect(timeout.left).toBeCloseTo(awayWin.left, 0);
    expect(timeout.top).toBe(before.top);
    const row = [await one('warmup'), await one('break'), await one('afterMatch')];
    expect(row[0]!.top).toBeGreaterThan(before.top);
    expect(new Set(row.map((b) => b.top)).size).toBe(1);
    expect(row.map((b) => Math.round(b.left))).toEqual(
      [homeWin, draw, awayWin].map((b) => Math.round(b.left)),
    );
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('#372 på telefonen har Oavgjort en egen rad under Seger', async ({ page }) => {
    const { homeWin, awayWin, one } = await places(page, { width: 412, height: 915 });
    const draw = await one('draw');
    expect(draw.top).toBeGreaterThan(homeWin.bottom);
    expect(draw.left).toBeCloseTo(homeWin.left, 0);
    expect(draw.right).toBeCloseTo(awayWin.right, 0);
    const [before, timeout] = [await one('beforeMatch'), await one('timeout')];
    expect(before.top).toBeGreaterThan(draw.bottom);
    expect(timeout.top).toBe(before.top);
  });
});

test.describe('#185 hemma och borta bredvid varandra på mobilen', () => {
  test('#185 på en telefon står samma knapp på samma rad och allt ryms ovanför STOPP', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    const boxes = (group: string) =>
      page
        .getByRole('region', { name: new RegExp(`^${group}`) })
        .locator('.match-button')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    const home = await boxes(sv['match.group.home']);
    const away = await boxes(sv['match.group.away']);
    const general = await boxes(sv['match.group.general']);
    expect(home.length).toBeGreaterThan(0);
    expect(away.map((b) => b.top)).toEqual(home.map((b) => b.top));
    expect(Math.min(...away.map((b) => b.left))).toBeGreaterThan(
      Math.max(...home.map((b) => b.left)),
    );
    expect(Math.min(...general.map((b) => b.top))).toBeGreaterThan(
      Math.max(...home.map((b) => b.top)),
    );
    const bottoms = [...home, ...away, ...general].map((b) => b.bottom);
    expect(Math.max(...bottoms)).toBeLessThanOrEqual(await stopTop(page));
  });
});

test.describe('#257 Hemma och Borta i jämnhöjd', () => {
  test('#257 med ett långt hemmalag ligger Hemmas och Bortas knappar på samma höjd', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    await page.getByLabel(sv['settings.homeTeam']).fill('Frillesås-Sunvära IF Ungdom');
    await page.getByRole('button', { name: sv['nav.close'] }).click();
    await expect(page.getByRole('heading', { name: /Frillesås/ })).toBeVisible();
    const tops = (group: string) =>
      page
        .getByRole('region', { name: new RegExp(`^${group}`) })
        .locator('.match-button')
        .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    const home = await tops(sv['match.group.home']);
    expect(home.length).toBeGreaterThan(0);
    expect(await tops(sv['match.group.away'])).toEqual(home);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#272 lagnamnen på egen rad', () => {
  test('#272 ett långt lagnamn syns helt på en egen rad, och den andra sidan får en tom rad', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    const long = 'Frillesås-Sunvära IF Ungdom Pojkar 2014 Blå';
    await page.getByLabel(sv['settings.homeTeam']).fill(long);
    await page.getByRole('button', { name: sv['nav.close'] }).click();
    const home = page.getByRole('region', { name: new RegExp(`^${sv['match.group.home']}`) });
    const away = page.getByRole('region', { name: new RegExp(`^${sv['match.group.away']}`) });
    const name = home.locator('.team-name');
    await expect(name).toHaveText(new RegExp(long));
    // Hela namnet syns: inget kortas av, och raden står under Hemma.
    const box = await name.evaluate((el) => ({
      clipped:
        el.scrollWidth > el.clientWidth ||
        el.closest('h2')!.scrollWidth > el.closest('h2')!.clientWidth,
      below: el.getBoundingClientRect().top >= el.closest('h2')!.getBoundingClientRect().top + 8,
    }));
    expect(box).toEqual({ clipped: false, below: true });
    // Borta har en tom rad, så att knapparna står i jämnhöjd.
    await expect(away.locator('.team-name')).toHaveText('');
    const top = async (region: typeof home) =>
      Math.round(
        await region
          .locator('.match-button')
          .first()
          .evaluate((el) => el.getBoundingClientRect().top),
      );
    expect(await top(away)).toBe(await top(home));
  });
});

test.describe('#280 dela Pausljud', () => {
  test('#280 dela-knappen finns i alla vyer och kopierar appens adress', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      // Som en dator utan delningsmeny, så att adressen kopieras.
      Object.defineProperty(navigator, 'share', { value: undefined });
    });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    // Dela-ikonen öppnar en meny med vad man vill dela (#324).
    const menu = (sv as Record<string, string>)['share.menu'] ?? '—';
    const share = page.getByRole('button', { name: menu, exact: true });
    await expect(share).toBeVisible();
    await share.click();
    await page.getByRole('button', { name: sv['share.app'] }).click();
    await expect(page.getByText(sv['share.copied'])).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL('./', baseURL).href,
    );
    await openSettings(page);
    await expect(page.getByRole('button', { name: menu, exact: true })).toBeVisible();
  });
});

test.describe('#260 avsluta matchläge', () => {
  test('#260 matchläget startas och avslutas i matchvyn', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    const start = page.getByRole('button', { name: sv['matchMode.start'], exact: true });
    await start.click();
    await expect(page.getByText(sv['matchMode.active'])).toBeVisible();
    const stop = page.getByRole('button', { name: sv['matchMode.stop'], exact: true });
    await stop.click();
    await expect(start).toBeVisible();
    await expect(stop).toHaveCount(0);
  });
});

/** Inställningsvyns egen fil i bygget (#171). */
const isSettingsChunk = (url: string) => /\/assets\/SettingsPage-[^/]+\.js$/.test(url);

test.describe('#171 inställningarna laddas först när de öppnas', () => {
  test('#171 med matchvyn först hämtas inställningarna när vyn öppnas', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    const scripts = localScripts(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(scripts.filter(isSettingsChunk)).toEqual([]);
    await openSettings(page);
    await expect(page.getByLabel(sv['settings.fade'])).toBeVisible();
    expect(scripts.filter(isSettingsChunk)).toHaveLength(1);
  });
});

test.describe('#218 knapparna först', () => {
  test('#218 menyn ersätter flikraden och ✕ stänger tillbaka till matchen', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('button', { name: sv['nav.match'], exact: true })).toHaveCount(0);
    await openSettings(page);
    await expect(page.getByLabel(sv['settings.fade'])).toBeVisible();
    await expect(page.getByLabel(sv['settings.fullscreen'])).toBeVisible();
    await page.getByRole('button', { name: sv['nav.close'], exact: true }).click();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
  });

  test('#218 menyn stängs med Esc och fokus går tillbaka till menyknappen', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    const menu = page.getByRole('button', { name: sv['nav.menu'], exact: true });
    await menu.click();
    await page.getByRole('button', { name: sv['nav.settings'], exact: true }).focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: sv['nav.settings'], exact: true })).toHaveCount(
      0,
    );
    await expect(menu).toBeFocused();
  });

  test('#218 när inget spelar syns varken Inget spelas eller STOPP', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByText(sv['match.nothingPlaying'])).toHaveCount(0);
    await expect(page.getByRole('button', { name: new RegExp(sv['stop.label']) })).toHaveCount(0);
  });

  test('#218 när något spelar syns STOPP som overlay i det reserverade fältet', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await homeGoal(page).click();
    const bar = page.locator('.stopbar');
    await expect(page.getByRole('button', { name: new RegExp(sv['stop.label']) })).toBeVisible();
    expect((await bar.boundingBox())!.y).toBeGreaterThanOrEqual((await stopTop(page)) - 1);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#220 pennan i matchvyn', () => {
  test('#220 i ändra-läget öppnar en knapp sitt formulär över matchvyn', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const errors = collectErrors(page);
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    const pencil = page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] });
    await pencil.click();
    await expect(pencil).toHaveAttribute('aria-pressed', 'true');
    await homeGoal(page).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('heading', { name: sv['button.builtIn.goal'] })).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(sv['stop.label']) })).toHaveCount(0);
    expect(await accessibilityViolations(page)).toEqual([]);
    await sheet.getByRole('button', { name: sv['editor.done'], exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(pencil).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });
});

test.describe('#343 knappens blad med färg och form', () => {
  test('#343 bladet visar knappen i sin färg, delarna är kort med ikon och kant, och klarar WCAG AA', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] }).click();
    await homeGoal(page).click();
    const sheet = page.getByRole('dialog');
    const heading = sheet.getByRole('heading', { name: sv['button.builtIn.goal'] });
    await expect(heading).toBeVisible();
    const look = await sheet.evaluate((el) => {
      const style = (q: string, pseudo?: string) => getComputedStyle(el.querySelector(q)!, pseudo);
      return {
        heading: style('h3').backgroundColor,
        soundBorder: style('fieldset.sound').borderLeftColor,
        soundIcon: style('fieldset.sound > legend', '::before').content,
        clipsBorder: parseFloat(style('fieldset.clips').borderTopWidth),
        looksBorder: parseFloat(style('details.looks').borderLeftWidth),
        looksIcon: style('details.looks > summary', '::before').content,
      };
    });
    expect(look.heading).not.toBe('rgba(0, 0, 0, 0)');
    expect(look.soundBorder).toBe(look.heading);
    expect(look.soundIcon).not.toBe('none');
    expect(look.clipsBorder).toBe(0);
    expect(look.looksBorder).toBeGreaterThanOrEqual(3);
    expect(look.looksIcon).not.toBe('none');
    await sheet.getByText(sv['editor.looks']).click();
    await expect(sheet.getByRole('radio', { name: sv['editor.colors.1'] })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#313 STOPP över knappens blad', () => {
  test('#313 med bladet öppet går STOPP att trycka på medan något spelar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await homeGoal(page).click();
    const stop = page.getByRole('button', { name: new RegExp(sv['stop.label']) });
    await expect(stop).toBeVisible();
    await page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] }).click();
    await homeGoal(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // Det som ligger överst mitt i STOPP är STOPP själv, inte bladet.
    const box = (await stop.boundingBox())!;
    const onTop = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('.stopbar') !== null,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(onTop).toBe(true);
    await stop.click({ timeout: 2_000 });
    await expect
      .poll(() => page.evaluate(() => (window as { __pauses?: number }).__pauses))
      .toBe(1);
  });
});

test.describe('#315 start och slut med färg', () => {
  test('#315 start är grön och slut röd, på tidslinjen och på knapparna', async ({ page }) => {
    const text = sv as Record<string, string>;
    await page.setViewportSize({ width: 390, height: 844 });
    await fakeSpotify(page);
    await page.goto('./');
    await page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] }).click();
    await homeGoal(page).click();
    const sheet = page.getByRole('dialog');
    await sheet.locator('.clip-times summary').first().click();
    const color = (selector: string) =>
      sheet
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    const startHere = sheet.getByRole('button', { name: text['clip.startHere'] ?? '—' }).first();
    await expect(startHere).toBeVisible();
    expect(await color('.timeline-start')).not.toBe(await color('.timeline-end'));
    expect(await color('.edge-start')).not.toBe(await color('.edge-end'));
    expect(await color('.edge-start')).toBe(await color('.timeline-start'));
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#321 färg och form i Inställningar', () => {
  test('#321 korten har var sin färg och ikon, och sidan klarar WCAG AA', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    await expect(page.getByRole('heading', { name: sv['data.title'] })).toBeVisible();
    const looks = await page.locator('section.card[data-card]').evaluateAll((cards) =>
      cards.map((card) => ({
        border: getComputedStyle(card).borderLeftColor,
        icon: getComputedStyle(card.querySelector('h2')!, '::before').content,
      })),
    );
    expect(looks).toHaveLength(6);
    expect(new Set(looks.map((l) => l.border)).size).toBe(6);
    for (const look of looks) expect(look.icon).not.toBe('none');
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#337 versionen och sidfoten', () => {
  test('#337 namnet har inget luftigt radavstånd, så versionen står tätt under', async ({
    page,
  }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    const name = page.getByRole('banner').locator('.name');
    const tight = await name.evaluate((el) => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      return el.getBoundingClientRect().height / size;
    });
    expect(tight).toBeLessThanOrEqual(1.25);
  });

  test('#337 sidfoten ligger längst ner, liten, centrerad och med en linje ovanför', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 1600 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: sv['app.github'] })).toBeVisible();
    const look = await footer.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        gap: window.innerHeight - el.getBoundingClientRect().bottom,
        align: style.textAlign,
        size: parseFloat(style.fontSize),
        line: parseFloat(style.borderTopWidth),
      };
    });
    expect(look.gap).toBeGreaterThanOrEqual(0);
    expect(look.gap).toBeLessThanOrEqual(40);
    expect(look.align).toBe('center');
    expect(look.size).toBeLessThan(15);
    expect(look.line).toBeGreaterThanOrEqual(1);
  });

  test('#337 med långt innehåll kommer sidfoten efter innehållet', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    const after = await page.evaluate(
      () =>
        document.querySelector('footer')!.getBoundingClientRect().top >=
        document.querySelector('main')!.getBoundingClientRect().bottom,
    );
    expect(after).toBe(true);
  });
});

test.describe('#339 av/på-rader', () => {
  test('#339 helskärm är en stor brytare som blir grön när den är på, och sidan klarar WCAG AA', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await openSettings(page);
    const toggle = page.getByRole('switch', { name: sv['settings.fullscreen'] });
    await expect(toggle).toBeChecked();
    const box = await toggle.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    const color = () => toggle.evaluate((el) => getComputedStyle(el).backgroundColor);
    const on = await color();
    // Grönt som de andra gröna knapparna (--accent).
    expect(on).toBe('rgb(29, 185, 84)');
    await page.getByText(sv['settings.fullscreen']).click();
    await expect(toggle).not.toBeChecked();
    expect(await color()).not.toBe(on);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#350 pennan är enda stället att ändra knappar', () => {
  test('#350 menyn har inte Knappar, och pennan kan flytta och ta bort', async ({ page }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await page.getByRole('button', { name: sv['nav.menu'], exact: true }).click();
    await expect(page.getByRole('button', { name: sv['nav.settings'], exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Knappar', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('banner').getByRole('button', { name: sv['match.editMode'] }).click();
    await homeGoal(page).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button', { name: sv['editor.moveDown'] })).toBeVisible();
    await expect(sheet.getByRole('button', { name: sv['editor.removeButton'] })).toBeVisible();
  });
});

test.describe('#222 Om Pausljud', () => {
  test('#222 Om-sidan nås från menyn, hämtar inget utifrån och stängs med ✕', async ({ page }) => {
    const errors = collectErrors(page);
    const net = await fakeSpotify(page);
    await page.goto('./');
    await page.getByRole('button', { name: sv['nav.menu'], exact: true }).click();
    await page.getByRole('button', { name: sv['nav.about'], exact: true }).click();
    await expect(page.getByRole('heading', { name: sv['nav.about'] })).toBeVisible();
    const link = page.getByRole('link', { name: sv['about.source.link'] });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await page.waitForLoadState('networkidle');
    expect(await accessibilityViolations(page)).toEqual([]);
    expect(net.spotify).toEqual([]);
    expect(errors).toEqual([]);
    await page.getByRole('button', { name: sv['nav.close'], exact: true }).click();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
  });
});

test.describe('#224 installera som app', () => {
  // Installera erbjuds bara på mobilen sedan #284.
  test.use(ANDROID);

  test('#224 när webbläsaren erbjuder installation visas raden, och Installera visar frågan', async ({
    page,
  }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(installButton(page)).toHaveCount(0);
    await page.evaluate(() => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => {
          (window as { __prompted?: boolean }).__prompted = true;
          return Promise.resolve();
        },
      });
      window.dispatchEvent(event);
    });
    await expect(installButton(page)).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await page.getByRole('button', { name: sv['install.button'], exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => (window as { __prompted?: boolean }).__prompted))
      .toBe(true);
    await expect(installButton(page)).toHaveCount(0);
  });
});

test.describe('#290 Installera som liten grön knapp i toppraden', () => {
  test.use(ANDROID);

  test('#290 knappen är grön och står mellan dela och menyn, och raden finns inte', async ({
    page,
  }) => {
    await fakeSpotify(page);
    await loggedIn(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await offerInstall(page);
    const install = installButton(page);
    await expect(install).toBeVisible();
    await expect(page.getByText(sv['install.text'])).toHaveCount(0);
    const left = async (name: string) =>
      (await page.getByRole('button', { name, exact: true }).boundingBox())!.x;
    // Dela-ikonen heter Dela sedan den öppnar en meny (#324).
    const share = await left((sv as Record<string, string>)['share.menu'] ?? '—');
    const menu = await left(sv['nav.menu']);
    const own = (await install.boundingBox())!;
    expect(own.x).toBeGreaterThan(share);
    expect(own.x).toBeLessThan(menu);
    const banner = (await page.getByRole('banner').boundingBox())!;
    expect(own.y + own.height).toBeLessThanOrEqual(banner.y + banner.height);
    const green = await install.evaluate((el) => getComputedStyle(el).backgroundColor);
    const accent = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.backgroundColor = 'var(--accent)';
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(green).toBe(accent);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('#284 Installera bara på mobilen, vid varje besök', () => {
  test('#284 på datorn visas ingen rad och inget Installera i introt', async ({ page }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    const dialog = page.getByRole('dialog', { name: sv['intro.title'] });
    await expect(dialog).toBeVisible();
    await offerInstall(page);
    await page.waitForTimeout(300);
    await expect(
      dialog.getByRole('button', { name: sv['install.button'], exact: true }),
    ).toHaveCount(0);
    await dialog.getByRole('button', { name: sv['intro.later'] }).click();
    await offerInstall(page);
    await page.waitForTimeout(300);
    await expect(installButton(page)).toHaveCount(0);
  });

  test.describe('på mobilen', () => {
    test.use(ANDROID);

    test('#284 raden syns inte bakom introt, saknar kryss och kommer tillbaka vid nästa besök', async ({
      page,
    }) => {
      await fakeSpotify(page, { firstVisit: true });
      await page.goto('./');
      const dialog = page.getByRole('dialog', { name: sv['intro.title'] });
      await expect(dialog).toBeVisible();
      await offerInstall(page);
      await expect(
        dialog.getByRole('button', { name: sv['install.button'], exact: true }),
      ).toBeVisible();
      await expect(installButton(page)).toHaveCount(0);
      await dialog.getByRole('button', { name: sv['intro.later'] }).click();
      await expect(installButton(page)).toBeVisible();
      await expect(page.getByRole('button', { name: sv['install.dismiss'] })).toHaveCount(0);
      await page.reload();
      await offerInstall(page);
      await expect(installButton(page)).toBeVisible();
    });
  });
});

test.describe('#249 dela med en länk', () => {
  async function sharedCode() {
    const data = withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }));
    const profile = { ...data.profiles[0]!, name: 'P13', homeTeam: 'Tigrarna' };
    const file = createShare({ data: { ...data, profiles: [profile] }, now: new Date() });
    return shareCodeIn(await encodeShareLink('https://pausljud.se/', file))!;
  }

  test('#249 länken visar förhandsvisningen utan intro, och Använd ger knapparna', async ({
    page,
  }) => {
    // Inloggad stängs dialogen direkt efter Använd. Utan Spotify visas nästa steg (#295).
    await fakeSpotify(page, { firstVisit: true });
    await loggedIn(page);
    await page.goto(`./#dela=${await sharedCode()}`);
    const preview = page.getByRole('dialog', { name: sv['share.incoming.title'] });
    await expect(preview).toBeVisible();
    await expect(preview.getByText('P13')).toBeVisible();
    await expect(page.getByRole('dialog', { name: sv['intro.title'] })).toHaveCount(0);
    await expect(page).not.toHaveURL(/#dela=/);
    expect(await accessibilityViolations(page)).toEqual([]);
    await preview.getByRole('button', { name: sv['share.incoming.use'], exact: true }).click();
    await expect(preview).toHaveCount(0);
    await openSettings(page);
    await expect(page.getByLabel(sv['settings.homeTeam'])).toHaveValue('Tigrarna');
  });

  test('#295 utan Spotify förklarar länken Pausljud, och Koppla Spotify öppnar Inställningar', async ({
    page,
  }) => {
    const text = sv as Record<string, string>;
    await fakeSpotify(page, { firstVisit: true });
    await page.goto(`./#dela=${await sharedCode()}`);
    const preview = page.getByRole('dialog', { name: sv['share.incoming.title'] });
    await expect(preview.getByText(sv['about.text'])).toBeVisible();
    await preview.getByRole('button', { name: sv['share.incoming.use'], exact: true }).click();
    const next = page.getByRole('dialog', { name: text['share.incoming.next.title'] ?? '—' });
    await expect(next).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await next.getByRole('button', { name: text['share.incoming.next.spotify'] ?? '—' }).click();
    await expect(next).toHaveCount(0);
    await expect(page.getByRole('heading', { name: sv['spotify.title'] })).toBeVisible();
  });

  test('#249 en trasig länk ger ett meddelande och inget intro', async ({ page }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./#dela=trasig');
    const preview = page.getByRole('dialog', { name: sv['share.incoming.title'] });
    await expect(preview.getByText(sv['share.incoming.invalid'])).toBeVisible();
    await expect(page.getByRole('dialog', { name: sv['intro.title'] })).toHaveCount(0);
  });
});

test.describe('#247 inget intro när något redan är sparat', () => {
  test('#247 med sparade inställningar visas inget intro, även utan inloggning', async ({
    page,
  }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    const intro = page.getByRole('dialog', { name: sv['intro.title'] });
    await intro.getByRole('button', { name: sv['intro.later'] }).click();
    await openSettings(page);
    await page.getByLabel(sv['settings.homeTeam']).fill('Tigrarna');
    // Sparandet sker med en kort fördröjning.
    await page.waitForTimeout(1000);
    await page.evaluate(() => localStorage.removeItem('pausljud.intro.seen'));
    await page.reload();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await page.waitForTimeout(300);
    await expect(intro).toHaveCount(0);
  });
});

test.describe('#239 intro vid första besöket', () => {
  test('#239 första besöket visar introt, och efter Titta runt först kommer det inte igen', async ({
    page,
  }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    const dialog = page.getByRole('dialog', { name: sv['intro.title'] });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: sv['intro.start'] })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    await dialog.getByRole('button', { name: sv['intro.later'] }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  // Installera erbjuds bara på mobilen sedan #284.
  test.describe('på mobilen', () => {
    test.use(ANDROID);
    test('#239 Installera i introt visar webbläsarens fråga, och raden visar den inte igen', async ({
      page,
    }) => {
      await fakeSpotify(page, { firstVisit: true });
      await page.goto('./');
      const dialog = page.getByRole('dialog', { name: sv['intro.title'] });
      await expect(dialog).toBeVisible();
      await page.evaluate(() => {
        (window as { __prompts?: number }).__prompts = 0;
        const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: () => {
            (window as { __prompts?: number }).__prompts! += 1;
            return Promise.resolve();
          },
        });
        window.dispatchEvent(event);
      });
      await dialog.getByRole('button', { name: sv['install.button'], exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => (window as { __prompts?: number }).__prompts))
        .toBe(1);
      await dialog.getByRole('button', { name: sv['intro.later'] }).click();
      await expect(installButton(page)).toHaveCount(0);
    });
  });
});

test.describe('#241 guiden steg för steg', () => {
  test('#241 Kom igång öppnar guiden, och på en liten telefon syns räknaren och knapparna i varje steg', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 553 });
    const errors = collectErrors(page);
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    await page
      .getByRole('dialog', { name: sv['intro.title'] })
      .getByRole('button', { name: sv['intro.start'] })
      .click();
    const guide = page.getByRole('dialog', { name: sv['guide.title'] });
    await expect(guide).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    const inView = async (name: string) => {
      const box = (await guide.getByRole('button', { name, exact: true }).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(553);
    };
    for (let step = 1; step < 8; step += 1) {
      await expect(guide.getByText(`${step} / 8`)).toBeVisible();
      await inView(sv['guide.close']);
      await inView(sv['guide.next']);
      await guide.getByRole('button', { name: sv['guide.next'], exact: true }).click();
    }
    await expect(guide.getByText('8 / 8')).toBeVisible();
    await guide.getByRole('button', { name: sv['matchMode.start'], exact: true }).click();
    await expect(guide).toHaveCount(0);
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('#241 guiden fortsätter på samma steg efter en omladdning, som efter Spotify-inloggningen', async ({
    page,
  }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    await page
      .getByRole('dialog', { name: sv['intro.title'] })
      .getByRole('button', { name: sv['intro.start'] })
      .click();
    const guide = page.getByRole('dialog', { name: sv['guide.title'] });
    await guide.getByRole('button', { name: sv['guide.next'], exact: true }).click();
    await guide.getByRole('button', { name: sv['guide.next'], exact: true }).click();
    await expect(guide.getByText('3 / 8')).toBeVisible();
    await page.reload();
    await expect(guide.getByText('3 / 8')).toBeVisible();
    await expect(guide.getByRole('heading', { name: sv['guide.step.spotify'] })).toBeVisible();
  });
});

test.describe('#243 Visa introduktionen', () => {
  test('#243 första besöket visar introt över matchvyn, och menyn öppnar guiden igen', async ({
    page,
  }) => {
    await fakeSpotify(page, { firstVisit: true });
    await page.goto('./');
    const intro = page.getByRole('dialog', { name: sv['intro.title'] });
    await intro.getByRole('button', { name: sv['intro.later'] }).click();
    await expect(page.getByRole('heading', { name: sv['match.group.general'] })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Kom igång' })).toHaveCount(0);
    await page.getByRole('button', { name: sv['nav.menu'], exact: true }).click();
    await page.getByRole('button', { name: sv['nav.intro'], exact: true }).click();
    const guide = page.getByRole('dialog', { name: sv['guide.title'] });
    await expect(guide.getByText('1 / 8')).toBeVisible();
  });
});
