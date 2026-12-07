import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../test/memoryStore';
import { createInstallOffer, type InstallEnv } from './install';

/** Ett fönster i miniatyr som kan skicka webbläsarens installationshändelser. */
function fakeEnv(over: Partial<Pick<InstallEnv, 'standalone' | 'ios' | 'mobile'>> = {}) {
  const listeners = new Map<string, ((event: Event) => void)[]>();
  const env: InstallEnv = {
    standalone: false,
    ios: false,
    mobile: true,
    ...over,
    addEventListener: (type, listener) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
  };
  const fire = (type: string, event: Event) => listeners.get(type)?.forEach((l) => l(event));
  const offerPrompt = () => {
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
    });
    fire('beforeinstallprompt', event);
    return { prompt, event };
  };
  return { env, offerPrompt, installed: () => fire('appinstalled', new Event('appinstalled')) };
}

describe('#224 installera som app', () => {
  it('#224 raden visas bara när installation går och appen inte redan är installerad', () => {
    const plain = fakeEnv();
    const offer = createInstallOffer(plain.env, memoryStore());
    expect(offer.visible.value).toBe(false);
    const { event } = plain.offerPrompt();
    expect(event.defaultPrevented).toBe(true);
    expect(offer.kind.value).toBe('prompt');
    expect(offer.visible.value).toBe(true);

    const standalone = fakeEnv({ standalone: true, ios: true });
    const installedApp = createInstallOffer(standalone.env, memoryStore());
    standalone.offerPrompt();
    expect(installedApp.kind.value).toBeNull();
    expect(installedApp.visible.value).toBe(false);
  });

  it('#224 Installera visar webbläsarens fråga, och raden försvinner efter installation', () => {
    const fake = fakeEnv();
    const offer = createInstallOffer(fake.env, memoryStore());
    const { prompt } = fake.offerPrompt();
    expect(offer.install()).toBe('prompt');
    expect(prompt).toHaveBeenCalledOnce();
    // Frågan går bara att visa en gång.
    offer.install();
    expect(prompt).toHaveBeenCalledOnce();
    fake.offerPrompt();
    fake.installed();
    expect(offer.visible.value).toBe(false);
  });

  it('#224 på iOS visar knappen hjälpen i stället', () => {
    const offer = createInstallOffer(fakeEnv({ ios: true }).env, memoryStore());
    expect(offer.kind.value).toBe('hint');
    expect(offer.visible.value).toBe(true);
    expect(offer.install()).toBe('hint');
    expect(offer.visible.value).toBe(true);
  });

  // ✕ togs bort i #284: raden visas vid varje besök tills appen är installerad.
  it('#284 raden kan inte döljas och visas igen vid nästa besök', () => {
    const store = memoryStore();
    const offer = createInstallOffer(fakeEnv({ ios: true }).env, store);
    expect('dismiss' in offer).toBe(false);
    expect(offer.visible.value).toBe(true);
    const reloaded = createInstallOffer(fakeEnv({ ios: true }).env, store);
    expect(reloaded.visible.value).toBe(true);
  });

  it('#284 på datorn erbjuds ingen installation, även när webbläsaren erbjuder den', () => {
    const desktop = fakeEnv({ mobile: false });
    const offer = createInstallOffer(desktop.env, memoryStore());
    desktop.offerPrompt();
    expect(offer.kind.value).toBeNull();
    expect(offer.visible.value).toBe(false);
  });
});
